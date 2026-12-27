package dev.opencoms.protocol

import java.io.DataInputStream
import java.io.DataOutputStream
import java.io.File
import java.io.IOException
import java.io.InputStream
import java.io.OutputStream

/**
 * A short video on the watch. Like [VoiceWire] this stays between watch and phone, outside envelopes.
 * The phone sends a first picture of a video it can hand over, the way it sends pictures. When the person taps that,
 * the watch opens a channel named [path] and the phone answers with [send]: a small copy, made for the watch.
 */
object VideoWire {
    const val PATH = "/opencoms/video/"

    /** Longer ones play on the phone: the link to a watch is slow, and so is holding up an arm. */
    const val MAX_MS = 30_000L

    /** Far more than a small copy of [MAX_MS] needs. */
    const val MAX_BYTES = 8L * 1024 * 1024

    fun path(id: String) = PATH + id

    /** Which video a channel is for, null when it's for something else. */
    fun idOf(path: String): String? = path.takeIf { it.startsWith(PATH) }?.removePrefix(PATH)?.takeIf { Ulid.REGEX.matches(it) }

    /** Its size, then all of it. Null = the phone can't: a size of 0. */
    fun send(video: File?, output: OutputStream) {
        val out = DataOutputStream(output)
        out.writeLong(video?.length() ?: 0)
        video?.inputStream()?.use { it.copyTo(out) }
        out.flush()
    }

    /** Writes it to [to], which is only there once it's whole. [onPart] hears how far it is, 0 to 1. */
    fun receive(input: InputStream, to: File, onPart: (Float) -> Unit = {}) {
        val size = DataInputStream(input).readLong()
        if (size !in 1..MAX_BYTES) throw IOException("no video for the watch")
        val part = File(to.path + ".part")
        try {
            part.outputStream().use { out ->
                val buf = ByteArray(16 * 1024)
                var left = size
                while (left > 0) {
                    val n = input.read(buf, 0, minOf(buf.size.toLong(), left).toInt())
                    if (n < 0) throw IOException("the video stopped halfway")
                    out.write(buf, 0, n)
                    left -= n
                    onPart(1f - left.toFloat() / size)
                }
            }
            if (!part.renameTo(to)) throw IOException("can't keep the video")
        } finally {
            part.delete()
        }
    }
}
