package dev.opencoms.phone

import android.content.Context
import android.media.MediaMetadataRetriever
import dev.opencoms.ui.Log
import androidx.annotation.OptIn
import androidx.media3.common.MediaItem
import androidx.media3.common.MimeTypes
import androidx.media3.common.util.UnstableApi
import androidx.media3.effect.Presentation
import androidx.media3.transformer.Composition
import androidx.media3.transformer.DefaultEncoderFactory
import androidx.media3.transformer.EditedMediaItem
import androidx.media3.transformer.Effects
import androidx.media3.transformer.ExportException
import androidx.media3.transformer.ExportResult
import androidx.media3.transformer.Transformer
import androidx.media3.transformer.VideoEncoderSettings
import com.google.android.gms.wearable.ChannelClient
import com.google.android.gms.wearable.Wearable
import com.google.android.gms.wearable.WearableListenerService
import dev.opencoms.protocol.VideoWire
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.tasks.await
import kotlinx.coroutines.withContext
import kotlinx.coroutines.withTimeout
import java.io.File
import kotlin.coroutines.resume
import kotlin.coroutines.resumeWithException

/** Small copies of short videos, made when the watch asks for one (see [VideoWire]). */
internal class WatchVideos(private val context: Context) {
    private val dir = File(context.cacheDir, "watch-videos")
    private val one = Mutex()

    /** The copy of [video] for the watch. Throws when this phone can't make one. */
    suspend fun copyOf(id: String, video: File): File = one.withLock {
        val done = File(dir, "$id.mp4")
        if (done.isFile) return@withLock done
        dir.mkdirs()
        // Asking again brings a copy back, so only a few are kept.
        dir.listFiles().orEmpty().sortedByDescending { it.lastModified() }.drop(KEEP).forEach { it.delete() }
        val part = File(dir, "$id.part")
        try {
            withTimeout(MOST_MS) { shrink(video, part) }
            check(part.length() in 1..VideoWire.MAX_BYTES && part.renameTo(done)) { "the copy can't be used" }
        } finally {
            part.delete()
        }
        done
    }

    @OptIn(UnstableApi::class)
    private suspend fun shrink(from: File, to: File) = withContext(Dispatchers.Main) {
        val look = look(from) ?: error("not a video")
        val encoders = DefaultEncoderFactory.Builder(context)
            .setRequestedVideoEncoderSettings(VideoEncoderSettings.Builder().setBitrate(BITS).build()).build()
        val item = EditedMediaItem.Builder(MediaItem.fromUri(android.net.Uri.fromFile(from)))
            .setEffects(Effects(emptyList(), listOf(Presentation.createForHeight(heightFor(look.width, look.height))))).build()
        suspendCancellableCoroutine { going ->
            val t = Transformer.Builder(context).setVideoMimeType(MimeTypes.VIDEO_H264).setAudioMimeType(MimeTypes.AUDIO_AAC).setEncoderFactory(encoders)
                .addListener(object : Transformer.Listener {
                    override fun onCompleted(composition: Composition, exportResult: ExportResult) = going.resume(Unit)
                    override fun onError(composition: Composition, exportResult: ExportResult, exportException: ExportException) = going.resumeWithException(exportException)
                }).build()
            going.invokeOnCancellation { android.os.Handler(android.os.Looper.getMainLooper()).post { t.cancel() } }
            t.start(item, to.path)
        }
    }

    /** What a video looks like upright. */
    internal class Look(val width: Int, val height: Int, val ms: Long)

    companion object {
        const val TAG = "OpenComsVideo"
        private const val KEEP = 4
        private const val MOST_MS = 60_000L
        private const val BITS = 400_000

        /** The longer side on the watch, in pixels: its screen is about that wide. */
        private const val SIDE = 400

        /** Its height once the longer side is [SIDE], never bigger than it was. Encoders want even numbers. */
        fun heightFor(width: Int, height: Int): Int {
            val f = minOf(1f, SIDE.toFloat() / maxOf(width, height))
            return ((height * f).toInt() / 2 * 2).coerceAtLeast(2)
        }

        fun look(video: File): Look? {
            val r = MediaMetadataRetriever()
            return try {
                r.setDataSource(video.path)
                fun number(key: Int) = r.extractMetadata(key)?.toLongOrNull()
                val w = number(MediaMetadataRetriever.METADATA_KEY_VIDEO_WIDTH)?.toInt() ?: return null
                val h = number(MediaMetadataRetriever.METADATA_KEY_VIDEO_HEIGHT)?.toInt() ?: return null
                val ms = number(MediaMetadataRetriever.METADATA_KEY_DURATION) ?: return null
                val lying = (number(MediaMetadataRetriever.METADATA_KEY_VIDEO_ROTATION) ?: 0) % 180 != 0L
                if (lying) Look(h, w, ms) else Look(w, h, ms)
            } catch (e: Exception) {
                null
            } finally {
                r.release()
            }
        }

        fun isShort(video: File) = look(video)?.let { it.ms in 1..VideoWire.MAX_MS } == true
    }
}

/** Hands the watch the video its person tapped. */
class VideoChannelService : WearableListenerService() {
    override fun onChannelOpened(channel: ChannelClient.Channel) {
        val id = VideoWire.idOf(channel.path) ?: return
        val hub = OpenComsApp.instance.hub
        val client = Wearable.getChannelClient(applicationContext)
        // Stays in here until it's done: Android may freeze the app once no service of it is at work.
        runBlocking(Dispatchers.IO) {
            try {
                val copy = try {
                    hub.videoForWatch(id)
                } catch (e: Exception) {
                    Log.w(WatchVideos.TAG, "no copy for the watch", e)
                    null
                }
                client.getOutputStream(channel).await().use { VideoWire.send(copy, it) }
            } catch (e: Exception) {
                Log.i(WatchVideos.TAG, "the watch stopped waiting for a video: ${e.message}")
            }
        }
    }
}
