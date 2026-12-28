package dev.opencoms.wear

import android.content.Context
import android.graphics.SurfaceTexture
import android.media.AudioAttributes
import android.media.AudioFocusRequest
import android.media.AudioManager
import android.media.MediaPlayer
import dev.opencoms.ui.Log
import android.view.Surface
import android.view.TextureView
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.wear.compose.material.CircularProgressIndicator
import androidx.wear.compose.material.Text
import com.google.android.gms.wearable.Wearable
import dev.opencoms.protocol.VideoWire
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.awaitCancellation
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.launch
import kotlinx.coroutines.tasks.await
import kotlinx.coroutines.withContext
import kotlinx.coroutines.withTimeoutOrNull
import java.io.File
import kotlin.math.hypot

/** A picture in an answer. [film] is the id of the video it's the start of. */
internal class Shown(val image: ImageBitmap, val film: String? = null)

/** Gets the video with this id and says how far it is, 0 to 1. Throws when the phone has none for the watch. */
internal typealias GetFilm = suspend (id: String, onPart: (Float) -> Unit) -> File

internal val LocalGetFilm = staticCompositionLocalOf<GetFilm?> { null }

/** Short videos, copied from the phone when the person taps one (see [VideoWire]). */
internal class Films(private val context: Context, private val node: suspend () -> String?) {
    private val dir = File(context.cacheDir, "videos")

    suspend fun get(id: String, onPart: (Float) -> Unit): File = withContext(Dispatchers.IO) {
        val here = File(dir, "$id.mp4")
        if (here.isFile) return@withContext here
        dir.mkdirs()
        dir.listFiles().orEmpty().sortedByDescending { it.lastModified() }.drop(KEEP).forEach { it.delete() }
        withTimeoutOrNull(MOST_MS) {
            val channels = Wearable.getChannelClient(context)
            val ch = withTimeoutOrNull(OPEN_MS) { node()?.let { channels.openChannel(it, VideoWire.path(id)).await() } } ?: throw PhoneAway()
            coroutineScope {
                // Reads block, so giving up closes the channel to free them.
                val watcher = launch { try { awaitCancellation() } finally { channels.close(ch) } }
                try {
                    channels.getInputStream(ch).await().use { VideoWire.receive(it, here, onPart) }
                } finally {
                    watcher.cancel()
                }
            }
            here
        } ?: throw java.io.IOException("the video took too long")
    }

    private companion object {
        const val KEEP = 4
        const val OPEN_MS = 15_000L
        const val MOST_MS = 120_000L
    }
}

/** Says that a picture is the start of a video. */
@Composable
internal fun PlayMark(d: Dp) {
    Box(
        Modifier.size(d * 0.24f).clip(CircleShape).background(Color(0x99000000)).drawBehind {
            // A little to the right, where a triangle looks centered.
            val u = size.minDimension
            drawPath(
                Path().apply {
                    moveTo(u * 0.39f, u * 0.3f)
                    lineTo(u * 0.39f, u * 0.7f)
                    lineTo(u * 0.72f, u * 0.5f)
                    close()
                },
                Color.White,
            )
        },
    )
}

/** One video, all of it inside the round screen. A tap goes back, and so does the end. */
@Composable
internal fun Film(shown: Shown, accent: Color, d: Dp, onPhone: (() -> Unit)?, onEnd: () -> Unit) {
    val id = shown.film ?: return
    val get = LocalGetFilm.current
    var file by remember(id) { mutableStateOf<File?>(null) }
    var failed by remember(id) { mutableStateOf(false) }
    var part by remember(id) { mutableFloatStateOf(0f) }
    LaunchedEffect(id) {
        try {
            file = (get ?: error("nothing to get it with"))(id) { part = it }
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            Log.w(FILM_TAG, "no video: ${e.message}")
            failed = true
        }
    }
    val p = shown.image
    // The circle around its corners is the size of the screen.
    val round = hypot(p.width.toFloat(), p.height.toFloat())
    Box(Modifier.fillMaxSize().background(Color.Black), contentAlignment = Alignment.Center) {
        val whole = Modifier.fillMaxWidth(p.width / round).height(d * (p.height / round))
        val f = file
        if (f != null && !failed) {
            Player(f, whole.semantics { contentDescription = "Video" }, onEnd) { failed = true }
        } else {
            Image(p, null, whole, contentScale = ContentScale.Fit, alpha = 0.4f)
            if (failed) {
                Text("Can't play here", color = Color.White, fontSize = 16.sp)
                if (onPhone != null) Box(Modifier.align(Alignment.BottomCenter).padding(bottom = d * 0.07f)) { PhoneButton(onPhone) }
            } else {
                // Nothing has come yet while the phone makes the copy.
                val ring = Modifier.size(d * 0.24f).semantics { contentDescription = "Getting the video" }
                if (part > 0f) CircularProgressIndicator(part, ring, indicatorColor = accent, strokeWidth = 4.dp) else CircularProgressIndicator(ring, indicatorColor = accent, strokeWidth = 4.dp)
            }
        }
    }
}

@Composable
private fun Player(file: File, modifier: Modifier, onEnd: () -> Unit, onFail: () -> Unit) {
    val end by rememberUpdatedState(onEnd)
    val fail by rememberUpdatedState(onFail)
    val player = remember(file) { MediaPlayer() }
    AndroidView({ context ->
        TextureView(context).apply {
            // Nobody touches the watch while watching.
            keepScreenOn = true
            surfaceTextureListener = object : TextureView.SurfaceTextureListener {
                private var surface: Surface? = null
                override fun onSurfaceTextureAvailable(texture: SurfaceTexture, width: Int, height: Int) {
                    surface = Surface(texture)
                    try {
                        player.setSurface(surface)
                        player.setAudioAttributes(SOUND)
                        player.setOnPreparedListener { it.start() }
                        player.setOnCompletionListener { end() }
                        player.setOnErrorListener { _, _, _ -> fail(); true }
                        player.setDataSource(file.path)
                        player.prepareAsync()
                    } catch (e: Exception) {
                        Log.w(FILM_TAG, "can't play the video", e)
                        fail()
                    }
                }
                override fun onSurfaceTextureSizeChanged(texture: SurfaceTexture, width: Int, height: Int) = Unit
                override fun onSurfaceTextureUpdated(texture: SurfaceTexture) = Unit
                override fun onSurfaceTextureDestroyed(texture: SurfaceTexture): Boolean {
                    surface?.release()
                    return true
                }
            }
        }
    }, modifier)
    val context = androidx.compose.ui.platform.LocalContext.current
    DisposableEffect(player) {
        // Music on the watch stops for it, and goes on afterwards.
        val audio = context.getSystemService(AudioManager::class.java)
        val focus = AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT).setAudioAttributes(SOUND).build()
        audio.requestAudioFocus(focus)
        onDispose {
            player.release()
            audio.abandonAudioFocusRequest(focus)
        }
    }
}

private const val FILM_TAG = "OpenComsVideo"

private val SOUND = AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_MOVIE).build()
