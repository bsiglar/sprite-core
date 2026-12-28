package dev.opencoms.phone

import dev.opencoms.protocol.Problems
import dev.opencoms.protocol.adtsMillis
import kotlinx.coroutines.runBlocking
import okhttp3.mockwebserver.MockResponse
import okhttp3.mockwebserver.MockWebServer
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import java.io.File
import java.io.IOException

/** The way out when live speech to text fails: everything in one piece. */
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34])
class WholeRecordingTest {
    private val server = MockWebServer().apply { start() }
    @After fun stop() = server.shutdown()

    private fun write(small: ByteArray?) = runBlocking { runCatching { ElevenSpeech.write("sk_1", ByteArray(6_400), "en", server.url("/").toString()) { small } } }

    @Test fun `the small sound goes out, and the words come back`() {
        server.enqueue(MockResponse().setBody("""{"language_code":"en","text":" Buy milk. "}"""))
        assertEquals("Buy milk.", write(byteArrayOf(1, 2, 3)).getOrThrow())
        val got = server.takeRequest()
        assertEquals("sk_1", got.getHeader("xi-api-key"))
        val body = got.body.readUtf8()
        assertTrue("message.aac" in body && "scribe_v3" in body && "language_code" in body)
        assertFalse("pcm_s16le_16" in body)
    }

    @Test fun `a phone that can't make it smaller sends it as it is`() {
        server.enqueue(MockResponse().setBody("""{"text":"Hi"}"""))
        assertEquals("Hi", write(null).getOrThrow())
        assertTrue("pcm_s16le_16" in server.takeRequest().body.readUtf8())
    }

    @Test fun `what passes and what doesn't`() {
        server.enqueue(MockResponse().setResponseCode(503))
        server.enqueue(MockResponse().setResponseCode(401).setBody("""{"detail":{"status":"invalid_api_key","message":"x"}}"""))
        server.enqueue(MockResponse().setBody("<html>Sign in to this Wi-Fi</html>"))
        val passes = (1..3).map { write(null).exceptionOrNull().let { e -> assertTrue("$e", e is IOException); Problems.voiceMayPass(e!!.message) } }
        assertEquals(listOf(true, false, true), passes)
    }

    @Test fun `the frames together are a file that plays`() {
        val f = File.createTempFile("frames", ".aac")
        f.writeBytes((1..10).fold(ByteArray(0)) { all, n -> all + adtsHeader(n * 90) + ByteArray(n * 90) })
        assertEquals(640L, adtsMillis(f)) // 10 frames of 1024 samples
        f.delete()
    }
}
