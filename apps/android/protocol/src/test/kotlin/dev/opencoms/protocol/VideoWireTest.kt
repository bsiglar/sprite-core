package dev.opencoms.protocol

import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertThrows
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder
import java.io.ByteArrayOutputStream
import java.io.File
import java.io.IOException

class VideoWireTest {
    @get:Rule val dir = TemporaryFolder()
    private val id = "01JFXABCDEFGHJKMNPQRSTVWXY"

    private fun sent(f: File?) = ByteArrayOutputStream().also { VideoWire.send(f, it) }.toByteArray()

    @Test fun arrivesWhole() {
        val video = dir.newFile("a.mp4").apply { writeBytes(ByteArray(100_000) { it.toByte() }) }
        val to = File(dir.root, "b.mp4")
        val seen = mutableListOf<Float>()
        VideoWire.receive(sent(video).inputStream(), to) { seen += it }
        assertArrayEquals(video.readBytes(), to.readBytes())
        assertEquals(1f, seen.last())
        assertEquals(seen.sorted(), seen)
    }

    @Test fun nothingIsKeptOfAHalfOne() {
        val video = dir.newFile("a.mp4").apply { writeBytes(ByteArray(50_000)) }
        val to = File(dir.root, "b.mp4")
        assertThrows(IOException::class.java) { VideoWire.receive(sent(video).copyOf(20_000).inputStream(), to) }
        assertThrows(IOException::class.java) { VideoWire.receive(sent(null).inputStream(), to) }
        val huge = ByteArrayOutputStream().also { java.io.DataOutputStream(it).writeLong(VideoWire.MAX_BYTES + 1) }.toByteArray()
        assertThrows(IOException::class.java) { VideoWire.receive(huge.inputStream(), to) }
        assertFalse(to.exists())
        assertEquals(listOf("a.mp4"), dir.root.list()!!.toList())
    }

    @Test fun onlyAnIdNamesAVideo() {
        assertEquals(id, VideoWire.idOf(VideoWire.path(id)))
        assertNull(VideoWire.idOf(VideoWire.PATH + "../secrets"))
        assertNull(VideoWire.idOf(VoiceWire.PATH_TTS))
    }
}
