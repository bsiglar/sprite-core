package dev.opencoms.phone

import androidx.test.core.app.ApplicationProvider
import dev.opencoms.ui.DebugLog
import dev.opencoms.ui.Log
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import java.io.ByteArrayOutputStream
import java.io.EOFException
import java.net.UnknownHostException
import java.time.ZoneOffset
import java.util.zip.GZIPOutputStream

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34])
class DebugLogTest {
    private val app = ApplicationProvider.getApplicationContext<OpenComsApp>()
    private val debug = app.hub.debug

    @After fun off() {
        DebugLog.turn(app, false)
        DebugLog.clear()
    }

    private fun zipped(text: String) = ByteArrayOutputStream().also { o -> GZIPOutputStream(o).use { it.write(text.toByteArray()) } }.toByteArray()

    @Test fun keepsNothingUntilItIsOn() {
        Log.w("Test", "too early")
        assertTrue(DebugLog.isEmpty)
        debug.turn(true)
        Log.w("Test", "no answer", UnknownHostException("api.example.com"))
        val text = DebugLog.read()
        assertFalse("too early" in text)
        assertTrue(text, "OpenComsDebug: started" in text)
        // Android's own log leaves this one out.
        assertTrue(text, "UnknownHostException: api.example.com" in text)
        debug.turn(false)
        Log.w("Test", "too late")
        assertFalse("too late" in DebugLog.read())
        assertTrue("what is there can still be sent", debug.any.value)
    }

    @Test fun oneFileWithBothDevices() {
        freshFileProvider()
        debug.turn(true)
        Log.i("Test", "on the phone")
        debug.receive("node/1", zipped("1798485678000 I Voice: on the watch\n").inputStream())
        val got = debug.write(listOf("node/1" to "Galaxy Watch8", "n2" to "Old watch"), fresh = setOf("node/1"), ZoneOffset.UTC)
        val text = got.file.readText()
        assertTrue(text, Regex("Galaxy Watch8 +I Voice: on the watch").containsMatchIn(text))
        assertTrue(text, Regex("phone +I Test: on the phone").containsMatchIn(text))
        assertTrue(text, "Old watch: Old watch, not reached, no log" in text)
        assertEquals(listOf("Old watch"), got.missing)
        assertTrue(got.file.name.endsWith(".txt"))
        assertTrue(debug.toShare(got.file).hasExtra(android.content.Intent.EXTRA_STREAM))
    }

    @Test fun aTornCopyDoesNotReplaceTheLastGoodOne() {
        debug.receive("n1", zipped("1798485678000 I Voice: whole\n").inputStream())
        val torn = zipped("1798485679000 I Voice: torn, and long enough to be cut\n").let { it.copyOf(it.size / 2) }
        assertTrue(runCatching { debug.receive("n1", torn.inputStream()) }.exceptionOrNull() is EOFException)
        assertTrue("whole" in debug.write(listOf("n1" to "W"), emptySet(), ZoneOffset.UTC).file.readText())
    }
}
