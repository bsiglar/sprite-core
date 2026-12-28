package dev.opencoms.phone

import android.media.MediaCodec
import android.media.MediaCodecInfo
import android.media.MediaFormat
import dev.opencoms.ui.Log
import java.io.ByteArrayOutputStream

private const val AAC_RATE = 16_000
private const val AAC_BITS = 32_000

/** 16 kHz mono sound at an eighth of its size, which matters on a weak signal. Null if this phone can't. */
internal fun aacOf(pcm: ByteArray): ByteArray? = try {
    encode(pcm)
} catch (e: Exception) {
    Log.w("OpenComsVoice", "can't make the sound smaller", e)
    null
}

private fun encode(pcm: ByteArray): ByteArray {
    val codec = MediaCodec.createEncoderByType(MediaFormat.MIMETYPE_AUDIO_AAC)
    try {
        val format = MediaFormat.createAudioFormat(MediaFormat.MIMETYPE_AUDIO_AAC, AAC_RATE, 1).apply {
            setInteger(MediaFormat.KEY_AAC_PROFILE, MediaCodecInfo.CodecProfileLevel.AACObjectLC)
            setInteger(MediaFormat.KEY_BIT_RATE, AAC_BITS)
        }
        codec.configure(format, null, null, MediaCodec.CONFIGURE_FLAG_ENCODE)
        codec.start()
        val out = ByteArrayOutputStream()
        val info = MediaCodec.BufferInfo()
        val until = System.nanoTime() + 20_000_000_000
        var at = 0
        var fed = false
        while (true) {
            check(System.nanoTime() < until) { "the encoder hangs" }
            if (!fed) {
                val i = codec.dequeueInputBuffer(10_000)
                if (i >= 0) {
                    val room = codec.getInputBuffer(i)!!
                    val n = minOf(room.remaining(), pcm.size - at) and 1.inv()
                    room.put(pcm, at, n)
                    val time = at / 2 * 1_000_000L / AAC_RATE
                    at += n
                    fed = pcm.size - at < 2
                    codec.queueInputBuffer(i, 0, n, time, if (fed) MediaCodec.BUFFER_FLAG_END_OF_STREAM else 0)
                }
            }
            val o = codec.dequeueOutputBuffer(info, 10_000)
            if (o < 0) continue
            if (info.size > 0 && info.flags and MediaCodec.BUFFER_FLAG_CODEC_CONFIG == 0) {
                val frame = ByteArray(info.size)
                codec.getOutputBuffer(o)!!.apply { position(info.offset) }.get(frame)
                out.write(adtsHeader(frame.size))
                out.write(frame)
            }
            codec.releaseOutputBuffer(o, false)
            if (info.flags and MediaCodec.BUFFER_FLAG_END_OF_STREAM != 0) return out.toByteArray()
        }
    } finally {
        codec.release()
    }
}

/** Goes before every AAC frame, so that the frames together are a file: AAC LC, 16 kHz, one channel. */
internal fun adtsHeader(frame: Int): ByteArray {
    val size = frame + 7
    return byteArrayOf(
        0xff.toByte(), 0xf1.toByte(), 0x60,
        (0x40 or (size shr 11)).toByte(), (size shr 3).toByte(), (size and 7 shl 5 or 0x1f).toByte(), 0xfc.toByte(),
    )
}
