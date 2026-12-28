package dev.opencoms.phone

import dev.opencoms.ui.Log
import dev.opencoms.protocol.Problems
import dev.opencoms.protocol.Protocol
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.delay
import kotlinx.coroutines.withTimeoutOrNull
import kotlinx.serialization.json.jsonObject
import okhttp3.Response
import okhttp3.WebSocket
import okhttp3.WebSocketListener
import java.io.IOException
import java.util.concurrent.ExecutorService
import java.util.concurrent.Executors
import java.util.concurrent.RejectedExecutionException
import java.util.concurrent.TimeUnit

/** One connection to a speech service, as [SpeechPress] uses it. */
interface Listening {
    fun audio(pcm: ByteArray)
    fun finish()
    fun cancel()
}

/**
 * One press of the talk button. Keeps the sound, so nothing is lost when the live connection drops out: a new one hears
 * the whole message again. If live doesn't work at the end either, [whole] gets the recording in one piece.
 */
class SpeechPress(
    private val open: (onPartial: (String) -> Unit, onFinal: (String) -> Unit, onError: (String) -> Unit) -> Listening?,
    private val onPartial: (String) -> Unit,
    /** Writes down everything in one go. Null when the service can't. */
    private val whole: (suspend (ByteArray) -> String)? = null,
    /** After release, how long live gets to finish. */
    private val timeoutMs: Long = if (whole == null) 9_000 else 4_000,
    // Connections report while holding their own lock, so their news is handled on another thread.
    private val events: ExecutorService = Executors.newSingleThreadExecutor(),
    /** Live stopped working while the person talks. The words come at the end. */
    private val onBroken: () -> Unit = {},
) {
    /** The signal failed, not the sound: [finish] may work when it's called again later. */
    class NoSignal(why: String?) : IOException(why)

    private val sound = java.io.ByteArrayOutputStream()
    private var result = CompletableDeferred<Result<String>>()
    private var live: Listening? = null
    private var tries = 0
    private var finishing = false
    private var best = ""
    /** Both connections broke while the person still talks: at the end everything is sent once more. */
    private var broken = false

    val millis: Int get() = sound.size() / 32

    init { connect() }

    @Synchronized
    private fun connect() {
        tries++
        val mine = tries
        val l = open(
            { t -> later { partial(mine, t) } },
            { t -> later { final(mine, t) } },
            { why -> later { dropped(mine, why) } },
        )
        if (l == null) {
            result.complete(Result.failure(IOException("no speech service linked")))
            return
        }
        live = l
        val all = sound.toByteArray()
        for (at in all.indices step 3_200) l.audio(all.copyOfRange(at, minOf(at + 3_200, all.size)))
        if (finishing) l.finish()
    }

    @Synchronized
    private fun partial(from: Int, text: String) {
        if (from != tries) return
        // While a second connection catches up, the words already on screen stay.
        if (text.length >= best.length || from == 1) {
            best = text
            onPartial(text)
        }
    }

    @Synchronized
    private fun final(from: Int, text: String) {
        if (from == tries) result.complete(Result.success(text))
    }

    @Synchronized
    private fun dropped(from: Int, why: String) {
        if (from != tries || result.isCompleted) return
        Log.i(TAG, "live connection $from ended after $millis ms of sound, released=$finishing: $why")
        if (tries < 2 && !(finishing && whole != null)) {
            connect()
        } else if (!finishing) {
            broken = true
            onBroken()
        } else {
            result.complete(Result.failure(IOException(why)))
        }
    }

    @Synchronized
    fun audio(pcm: ByteArray) {
        sound.write(pcm)
        live?.audio(pcm)
    }

    /** All the words, or why there are none. After [NoSignal] it can be called again: the sound is still here. */
    suspend fun finish(): Result<String> {
        val hearing = synchronized(this) {
            val anew = broken || finishing
            finishing = true
            when {
                !anew -> live?.finish()
                whole == null -> {
                    result = CompletableDeferred()
                    connect()
                }
            }
            result.takeIf { !anew || whole == null }
        }
        val heard = hearing?.let { withTimeoutOrNull(timeoutMs) { it.await() } }
        if (heard?.isSuccess == true) return heard
        var why = heard?.exceptionOrNull()?.message ?: "the speech service didn't answer"
        if (whole != null && Problems.voiceMayPass(why)) {
            synchronized(this) {
                // Whatever live still says would come too late.
                tries++
                live?.cancel()
            }
            val pcm = synchronized(this) { sound.toByteArray() }
            Log.i(TAG, "live didn't finish ($why), so the whole recording goes out")
            var words: String? = null
            // A longer message takes longer to send.
            withTimeoutOrNull(WHOLE_MS + millis) {
                while (words == null) {
                    try {
                        words = whole.invoke(pcm)
                    } catch (e: IOException) {
                        why = e.message ?: "no connection"
                        Log.w(TAG, "the whole recording failed: $why")
                        if (!Problems.voiceMayPass(why)) break
                        delay(AGAIN_MS)
                    }
                }
            }
            words?.let { return Result.success(it) }
        }
        // Half a message can mean something else, so the words so far only count when there won't be more.
        if (Problems.voiceMayPass(why)) return Result.failure(NoSignal(why))
        return synchronized(this) { if (best.isEmpty()) Result.failure(IOException(why)) else Result.success(best) }
    }

    @Synchronized
    fun cancel() {
        live?.cancel()
        events.shutdown()
    }

    private fun later(f: () -> Unit) {
        // Refused after cancel(), when nobody is listening any more.
        try { events.execute(f) } catch (_: RejectedExecutionException) { }
    }

    private companion object {
        const val TAG = "OpenComsVoice"
        const val WHOLE_MS = 50_000L
        const val AGAIN_MS = 2_000L
    }
}

/**
 * One connection: feed 16 kHz audio with [audio], then call [finish].
 * Exactly one of [onFinal] / [onError] is called, unless it is cancelled first.
 */
class SttSession(
    private val dialect: SttDialect,
    key: String,
    private val onPartial: (String) -> Unit,
    private val onFinal: (String) -> Unit,
    private val onError: (String) -> Unit,
) : Listening {
    private val heard = Transcript()
    private val timer = java.util.concurrent.Executors.newSingleThreadScheduledExecutor()
    private val waiting = ArrayDeque<ByteArray>()
    private var ready = false
    private var finishing = false
    private var over = false
    private var quiet: java.util.concurrent.ScheduledFuture<*>? = null
    private var ws: WebSocket? = null

    // Callbacks take the same lock, so none of them runs before ws is set.
    init { synchronized(this) { ws = connect(key) } }

    private fun connect(key: String): WebSocket = speechHttp.newWebSocket(dialect.request(key), object : WebSocketListener() {
        override fun onOpen(webSocket: WebSocket, response: Response) {
            dialect.hello.forEach { webSocket.send(it) }
            if (dialect.readyType == null) markReady(webSocket)
        }
        override fun onMessage(webSocket: WebSocket, text: String) = message(webSocket, text)
        // Google sends its JSON in binary frames.
        override fun onMessage(webSocket: WebSocket, bytes: okio.ByteString) = message(webSocket, bytes.utf8())
        override fun onFailure(webSocket: WebSocket, t: Throwable, response: Response?) = closed(response?.let { "error ${it.code}" } ?: t.message)
        override fun onClosed(webSocket: WebSocket, code: Int, reason: String) = closed(reason)
        override fun onClosing(webSocket: WebSocket, code: Int, reason: String) { webSocket.close(1000, null) }
    })

    @Synchronized
    override fun audio(pcm: ByteArray) {
        if (over || finishing) return
        if (ready) ws?.let { send(it, pcm) } else waiting += pcm
    }

    @Synchronized
    override fun finish() {
        if (over || finishing) return
        finishing = true
        heard.done = false
        if (ready) dialect.goodbye.forEach { ws?.send(it) }
        timer.schedule({ outOfTime() }, 6, TimeUnit.SECONDS)
    }

    @Synchronized
    override fun cancel() {
        if (over) return
        over = true
        ws?.cancel()
        timer.shutdownNow()
    }

    private fun send(to: WebSocket, pcm: ByteArray) {
        val out = resample(pcm, 16_000, dialect.rate)
        val frame = dialect.audioFrame(out)
        if (frame != null) to.send(frame) else to.send(okio.ByteString.of(*out))
    }

    @Synchronized
    private fun markReady(to: WebSocket) {
        if (ready || over) return
        ready = true
        while (waiting.isNotEmpty()) send(to, waiting.removeFirst())
        if (finishing) dialect.goodbye.forEach { to.send(it) }
    }

    @Synchronized
    private fun message(from: WebSocket, text: String) {
        if (over) return
        val msg = runCatching { Protocol.json.parseToJsonElement(text).jsonObject }.getOrNull() ?: return
        val type = dialect.readyType
        if (type != null && (msg.str("type") == type || msg.str("message_type") == type || type in msg)) {
            markReady(from)
            return
        }
        val before = heard.text
        val hadSettled = heard.hasSettled
        dialect.onMessage(msg, heard)
        val err = heard.error
        when {
            // Mid-message, an error is not the end of what is being said: the caller starts over with the sound it kept.
            err != null && (!finishing || heard.text.isEmpty() || dialect.tellsEnd) -> end { onError(err) }
            err != null -> settle()
            finishing && heard.done -> settle()
            else -> {
                if (heard.text != before) onPartial(heard.text)
                // Services without a "that was all" message: done once they go quiet after the last words.
                if (finishing && (heard.hasSettled || hadSettled)) {
                    quiet?.cancel(false)
                    quiet = timer.schedule({ settle() }, 700, TimeUnit.MILLISECONDS)
                }
            }
        }
    }

    @Synchronized
    private fun closed(why: String?) {
        if (over) return
        if (finishing && !dialect.tellsEnd && (heard.text.isNotEmpty() || ready)) settle() else end { onError(why?.takeIf { it.isNotBlank() } ?: "connection closed") }
    }

    /** What came so far may be only the beginning. */
    @Synchronized
    private fun outOfTime() {
        if (over) return
        if (dialect.tellsEnd && !heard.done) end { onError("no answer in time") } else settle()
    }

    @Synchronized
    private fun settle() {
        if (!over) end { onFinal(heard.text) }
    }

    private fun end(report: () -> Unit) {
        over = true
        ws?.close(1000, null)
        timer.shutdown()
        report()
    }
}
