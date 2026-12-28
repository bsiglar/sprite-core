package dev.opencoms.phone

import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import java.io.IOException
import java.util.concurrent.AbstractExecutorService
import java.util.concurrent.TimeUnit

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34])
class SpeechPressTest {
    /** Runs everything right away, so the order in the tests is the order that happens. */
    private object Now : AbstractExecutorService() {
        override fun execute(command: Runnable) = command.run()
        override fun shutdown() {}
        override fun shutdownNow() = mutableListOf<Runnable>()
        override fun isShutdown() = false
        override fun isTerminated() = false
        override fun awaitTermination(timeout: Long, unit: TimeUnit) = true
    }

    private inner class Fake(val onPartial: (String) -> Unit, val onFinal: (String) -> Unit, val onError: (String) -> Unit) : Listening {
        var bytes = 0
        var finished = false
        override fun audio(pcm: ByteArray) { bytes += pcm.size }
        override fun finish() { finished = true; if (mute) return; if (deaf) onError("z") else onFinal("heard $bytes") }
        override fun cancel() {}
    }

    private var deaf = false
    private var mute = false
    private val opened = mutableListOf<Fake>()
    private val shown = mutableListOf<String>()
    private fun press() = SpeechPress({ p, f, e -> Fake(p, f, e).also { opened += it } }, { shown += it }, timeoutMs = 200, events = Now)

    @Test fun `a dropped connection hears the whole message again`() = runBlocking {
        val p = press()
        p.audio(ByteArray(3_200)); p.audio(ByteArray(3_200))
        opened[0].onPartial("first words")
        opened[0].onError("connection closed")
        p.audio(ByteArray(3_200))
        assertEquals("heard 9600", p.finish().getOrThrow())
        assertEquals(2, opened.size)
        assertTrue(opened[1].finished)
    }

    @Test fun `half a message isn't taken for all of it, and can be tried again`() = runBlocking {
        val p = press()
        p.audio(ByteArray(3_200))
        opened[0].onPartial("first words")
        opened[0].onError("x"); opened[1].onError("y")
        deaf = true
        assertTrue(p.finish().exceptionOrNull() is SpeechPress.NoSignal)
        deaf = false
        assertEquals("heard 3200", p.finish().getOrThrow())
    }

    @Test fun `after two failures the end hears everything, also what was said since`() = runBlocking {
        val p = press()
        p.audio(ByteArray(3_200))
        opened[0].onPartial("first words")
        opened[0].onError("x"); opened[1].onError("y")
        p.audio(ByteArray(3_200))
        assertEquals("heard 6400", p.finish().getOrThrow())
        assertEquals(3, opened.size)
    }

    @Test fun `says so when nothing is linked`() = runBlocking {
        val p = SpeechPress({ _, _, _ -> null }, {}, timeoutMs = 200, events = Now)
        p.audio(ByteArray(3_200))
        assertEquals("no speech service linked", p.finish().exceptionOrNull()?.message)
    }

    private val whole = mutableListOf<Int>()
    private var trouble: String? = null
    private fun pressWithWhole(onBroken: () -> Unit = {}) = SpeechPress(
        { p, f, e -> Fake(p, f, e).also { opened += it } }, { shown += it }, timeoutMs = 200, events = Now, onBroken = onBroken,
        whole = { pcm -> whole += pcm.size; trouble?.let { throw IOException(it) }; "all ${pcm.size}" },
    )

    @Test fun `the whole recording is only sent when live fails`() = runBlocking {
        val p = pressWithWhole()
        p.audio(ByteArray(3_200))
        assertEquals("heard 3200", p.finish().getOrThrow())
        assertTrue(whole.isEmpty())
    }

    @Test fun `live that broke for good hands over to the whole recording`() = runBlocking {
        var broken = 0
        val p = pressWithWhole { broken++ }
        p.audio(ByteArray(3_200))
        opened[0].onError("x"); opened[1].onError("y")
        assertEquals(1, broken)
        p.audio(ByteArray(3_200))
        assertEquals("all 6400", p.finish().getOrThrow())
        assertEquals(2, opened.size)
    }

    @Test fun `live that goes quiet hands over to the whole recording`() = runBlocking {
        mute = true
        val p = pressWithWhole()
        p.audio(ByteArray(3_200))
        opened[0].onPartial("first words")
        assertEquals("all 3200", p.finish().getOrThrow())
        // Too late: the words are known by now.
        opened[0].onFinal("late")
    }

    @Test fun `a refusal is final and isn't tried again`() = runBlocking {
        deaf = true
        trouble = "error 401: That key was rejected."
        val p = pressWithWhole()
        p.audio(ByteArray(3_200))
        val why = p.finish().exceptionOrNull()
        assertTrue(why != null && why !is SpeechPress.NoSignal)
        assertEquals(1, whole.size)
    }
}
