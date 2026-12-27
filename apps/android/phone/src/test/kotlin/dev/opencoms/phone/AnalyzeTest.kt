package dev.opencoms.phone

import android.app.Application
import androidx.test.core.app.ApplicationProvider
import dev.opencoms.protocol.Recording
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.withTimeout
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import java.io.File
import java.nio.file.Files
import kotlin.math.PI
import kotlin.math.sin

/** Looking at a recording once more: what is measured, what is kept, and who may be recognized. */
@RunWith(RobolectricTestRunner::class)
@Config(application = Application::class, sdk = [34])
class AnalyzeTest {
    private val dir = Files.createTempDirectory("analyze").toFile()

    /** One line of a voice: a hum with its overtones. */
    private fun hum(hz: Double, loud: Double, seconds: Double) = ShortArray((seconds * SOUND_RATE).toInt()) { i ->
        ((1..6).sumOf { sin(2 * PI * hz * it * i / SOUND_RATE) / it } * loud * 8_000).toInt().toShort()
    }

    @Test fun namesFollowThePersonNotTheNumber() {
        val old = SavedRecording(
            Recording("x", 0, 20_000), listOf(TranscriptLine(0, "Hello", 1, 4_000), TranscriptLine(4_000, "Hi", 2, 9_000), TranscriptLine(9_000, "So", 1, 12_000)),
            names = mapOf(1 to "Dana"), me = setOf(2),
        )
        // This time an "Mm" of somebody comes first, and there is a third voice.
        val new = old.rewritten(WrittenDown(listOf(TranscriptLine(-300, "Mm", 1, 0), TranscriptLine(0, "Hello", 2, 4_000), TranscriptLine(4_000, "Hi", 3, 9_000), TranscriptLine(9_000, "So", 2, 12_000))))
        assertEquals(mapOf(2 to "Dana"), new.names); assertEquals(setOf(3), new.me)
        assertNull("nobody spoke there before", new.known(1))
    }

    @Test fun twoPeopleInOneVoiceDontBothGetTheName() {
        val old = SavedRecording(Recording("x", 0, 20_000), listOf(TranscriptLine(0, "a", 1, 5_000), TranscriptLine(5_000, "b", 2, 10_000)), names = mapOf(1 to "Dana", 2 to "Sam"))
        val new = old.rewritten(WrittenDown(listOf(TranscriptLine(0, "a b", 1, 10_000))))
        assertTrue("half and half is not clear", new.names.isEmpty())
    }

    private fun line(from: Int, to: Int, who: Int, heard: Int? = null) = TranscriptLine(from * 1_000L, "x", who, to * 1_000L, heard)
    private fun talk(vararg l: TranscriptLine, names: Map<Int, String> = emptyMap(), me: Set<Int> = emptySet()) = SavedRecording(Recording("x", 0, 60_000), l.toList(), names = names, me = me)

    /** The reason to write it down again is often that one name stood for two people. Which of them it was, only the person knows. */
    @Test fun aSpeakerWhoWasTwoPeopleLeavesTheNameOpen() {
        val apart = WrittenDown(listOf(line(0, 20, 1), line(20, 30, 2), line(30, 49, 3)), mapOf(3 to "Danny"))
        val new = talk(line(0, 20, 1), line(20, 30, 2), line(30, 49, 1), names = mapOf(1 to "Dana"), me = setOf(2)).rewritten(apart)
        assertTrue(new.names.isEmpty()); assertEquals(setOf(2), new.me)
        assertEquals(listOf("Dana?", "Me", "Dana?"), (1..3).map(new::label))
        val mine = talk(line(0, 20, 1), line(20, 30, 2), line(30, 49, 1), me = setOf(1)).rewritten(apart)
        assertTrue("a stranger must not become me", mine.me.isEmpty())
        // A short stray bit doesn't take the name away.
        val stray = talk(line(0, 40, 1), names = mapOf(1 to "Dana")).rewritten(WrittenDown(listOf(line(0, 38, 1), line(38, 39, 2))))
        assertEquals(mapOf(1 to "Dana"), stray.names); assertEquals("Dana?", stray.label(2))
    }

    @Test fun onePersonHeardAsTwoKeepsTheName() {
        val new = talk(line(0, 10, 1), line(10, 20, 2), line(20, 30, 3), names = mapOf(1 to "Dana", 3 to "Dana"), me = setOf(2)).rewritten(WrittenDown(listOf(line(0, 10, 1), line(10, 20, 2), line(20, 30, 1))))
        assertEquals(mapOf(1 to "Dana"), new.names); assertEquals(setOf(2), new.me)
    }

    @Test fun linesGivenToSomebodyByHandStayWithThem() {
        val old = talk(line(0, 10, 1), line(10, 20, 2), line(20, 24, 3, heard = 1), line(24, 40, 1), names = mapOf(1 to "Dana", 3 to "Sam"), me = setOf(2))
        val same = old.rewritten(WrittenDown(listOf(line(0, 10, 1), line(10, 20, 2), line(20, 24, 1), line(24, 40, 1))))
        assertEquals(listOf("Dana", "Me", "Sam", "Dana"), same.lines!!.map { same.label(it.who) }); assertEquals(1, same.lines!![2].heard)
        val right = old.rewritten(WrittenDown(listOf(line(0, 10, 1), line(10, 20, 2), line(20, 24, 3), line(24, 40, 1))))
        assertEquals("Sam", right.label(3)); assertNull(right.lines!![2].heard)
        // The new text runs on over the line that was moved.
        assertEquals(listOf(20_000L, 24_000L), old.cutsByHand())
        val words = (0 until 40).joinToString(",") { """{"text":"w$it ","start":$it,"end":${it + 0.9},"type":"word","speaker_id":"${if (it in 10..19) "b" else "a"}"}""" }
        val long = old.rewritten(ElevenTranscriber.read("""{"words":[$words]}""", old.cutsByHand()))
        assertEquals(listOf("Dana", "Me", "Sam", "Dana"), long.lines!!.map { long.label(it.who) })
    }

    @Test fun writingAgainKeepsTheOldText() {
        val c = RecorderCenter(ApplicationProvider.getApplicationContext(), CoroutineScope(Dispatchers.Unconfined))
        c.canTranscribe = { true }
        c.shelf.keep(Recording("again", 1_000, 5_000), File(dir, "p").apply { writeText("s") }); c.reload()
        c.transcribe = { WrittenDown(listOf(TranscriptLine(0, "Helo", 1, 1_000)), raw = "{\"n\":1}") }
        runBlocking { c.writeAll() }
        c.name("again", 1, "Dana")
        var asked: Int? = null
        c.transcribeAgain = { _, people -> asked = people; WrittenDown(listOf(TranscriptLine(0, "Hello", 1, 1_000)), raw = "{\"n\":2}") }
        fun wait() = runBlocking { withTimeout(10_000) { c.working.first { it == null || it.failed } } }.also { assertNull(it) }
        fun text() = c.shelf.page("again")!!.let { "${it.label(1)}: ${it.lines!!.single().text} ${c.shelf.words("again").readText()}" }
        c.writeAgain("again", 4); wait()
        assertEquals(4, asked); assertEquals(mapOf("num_speakers" to "4"), askAgain(4)); assertTrue(askAgain(null).isEmpty()); assertEquals("Dana: Hello {\"n\":2}", text())
        c.goBack("again"); wait(); assertEquals("Dana: Helo {\"n\":1}", text())

        val out = java.io.ByteArrayOutputStream()
        writeAllTo(c.shelf, c.all.value.filter { it.id == "again" }, out)
        c.delete("again"); assertTrue(c.shelf.old("again").all().isEmpty())
        readAllFrom(c.shelf, out.toByteArray().inputStream()); c.reload()
        c.goBack("again"); wait(); assertEquals("both came back from the file", "Dana: Hello {\"n\":2}", text())
        c.transcribeAgain = { _, _ -> WrittenDown(listOf(TranscriptLine(0, "Hallo", 1, 1_000)), raw = "{\"n\":3}") }
        c.writeAgain("again"); wait()
        c.title("again", " Budget "); c.star("again", 0); c.reword("again", 0, "Hallo", "Hello!")
        val seen = (1..3).map { c.goBack("again"); wait(); c.shelf.page("again")!!.let { assertEquals("Budget", it.title); assertEquals(setOf(0), it.highlighted); assertEquals("Hello!", it.lines!!.single().text); it.lines!!.single().let { l -> l.first } } }
        assertEquals("every text can be reached, corrected in the same place", setOf("Helo", "Hello", "Hallo"), seen.toSet())
        c.delete("again")
    }

    @Test fun pitchIsHeard() {
        for (hz in listOf(90.0, 130.0, 220.0, 310.0)) {
            val m = ToneMeter()
            hum(hz, 1.0, 1.0).let { m.hear(it, 0, it.size) }
            assertEquals(hz, m.result()!!.hz!!.toDouble(), hz * 0.05)
        }
    }

    @Test fun aLineIsSetAgainstTheSamePerson() {
        val lines = (0..9).map { TranscriptLine(it * 2_000L, "Some words of a line", 1, it * 2_000L + 1_800) }
        val sound = lines.indices.map { i -> if (i == 7) hum(260.0, 0.9, 2.0) else hum(150.0 + i % 3, 0.2, 2.0) }
        val meters = lines.map { ToneMeter() }
        // In pieces that don't end where lines do.
        val all = sound.flatMap { it.asList() }.toShortArray()
        eachLine(lines, { on -> all.asList().chunked(1_111).forEach { on(it.toShortArray()) } }) { i, pcm, a, b -> meters[i].hear(pcm, a, b) }
        val heard = meters.mapIndexedNotNull { i, m -> m.result()?.let { i to it } }.toMap()
        val tones = Tones.of(lines, heard)
        assertEquals(listOf("louder", "higher"), tones.getValue(7).notes)
        assertTrue(tones.filterKeys { it != 7 }.values.all { it.notes.isEmpty() })
        assertEquals("evened out by Android", listOf("higher"), Tones.of(lines, heard, level = false).getValue(7).notes)
        val text = SavedRecording(Recording("x", 0, 20_000), lines, tones = tones).asText()
        assertTrue(text, "S1 {louder, higher}: Some words" in text && "say nothing about feelings" in text)
    }

    @Test fun onlyAClearVoiceGetsAName() {
        fun v(vararg x: Float) = x.toLengthOne()
        var now = 1_000L
        val file = File(dir, "voices")
        val book = VoiceBook(file, { "w$it" }, { it?.removePrefix("w") }, { now })
        book.remember("Dana", v(1f, 0f, 0f)); book.remember("Sam", v(0f, 1f, 0f))
        assertEquals("Dana", book.who(v(1f, 0.2f, 0.3f)))
        assertNull("could be either", book.who(v(1f, 0.95f, 0f)))
        assertNull("alike, but not enough", book.who(v(0.52f, 0.1f, 0.85f)))
        assertNull("a stranger", book.who(v(0.1f, 0f, 1f)))
        now += 364L * 86_400_000; book.who(v(1f, 0f, 0f))
        now += 2L * 86_400_000
        assertEquals("Sam wasn't used for a year", listOf("Dana"), book.all().map { it.name })
        book.forget(null); assertFalse(file.exists())
    }

    /** Without anyone opening the page of voices: the start of the app is enough. */
    @Test fun voicesNobodyUsesGoByThemselves() {
        val c = RecorderCenter(ApplicationProvider.getApplicationContext(), CoroutineScope(Dispatchers.Unconfined))
        val file = File(dir, "voices")
        var now = 1_000L
        c.book = VoiceBook(file, { "w$it" }, { it.removePrefix("w") }, { now })
        c.book.remember("Dana", floatArrayOf(1f, 0f)); c.book.remember("Sam", floatArrayOf(0f, 1f))
        c.shelf.keep(Recording("guess", 1_000, 5_000), File(dir, "p").apply { writeText("s") })
        fun guess() = c.shelf.save(c.shelf.page("guess")!!.copy(lines = listOf(TranscriptLine(0, "Hi", 1), TranscriptLine(1, "Ho", 2)), names = mapOf(1 to "Dana"), voices = mapOf(1 to "Dana", 2 to "Sam")))
        fun wait(what: () -> Boolean) = runBlocking { withTimeout(10_000) { while (!what()) kotlinx.coroutines.delay(20) } }
        fun voices() = c.shelf.page("guess")!!.voices
        guess()
        c.forgetVoice("Sam"); wait { voices() == mapOf(1 to "Dana") }
        now += 366L * 86_400_000
        c.recover(); wait { !file.exists() && voices().isEmpty() }
        assertEquals("a name the person gave stays", mapOf(1 to "Dana"), c.shelf.page("guess")!!.names)
        c.delete("guess")
    }

    /** The keystore can fail. A deleted voice must be gone all the same, even if the others go with it. */
    @Test fun deletingAVoiceNeverFailsSilently() {
        var works = true
        var now = 1_000L
        val file = File(dir, "voices")
        val book = VoiceBook(file, { t -> "w$t".takeIf { works } }, { it.removePrefix("w") }, { now })
        fun fill() { works = true; book.remember("Dana", floatArrayOf(1f, 0f)); now += 1_000; book.remember("Sam", floatArrayOf(0f, 1f)); works = false }
        fill()
        assertTrue(runCatching { book.remember("Kim", floatArrayOf(1f, 1f)) }.exceptionOrNull() is Told)
        assertEquals("not saved, and nothing lost", setOf("Dana", "Sam"), book.all().map { it.name }.toSet())
        assertEquals("still recognized", "Dana", book.who(floatArrayOf(1f, 0f)))
        book.forget("Dana"); assertFalse(file.exists())
        fill()
        now += 365L * 86_400_000 - 500 // Dana's year is over, Sam's isn't
        assertTrue(book.all().isEmpty()); assertFalse(file.exists())
    }

    @Test fun onlyOurOwnWordsReachTheScreen() {
        assertEquals("Out of credits.", inWords(Told("Out of credits.")))
        assertEquals("No connection. Try again.", inWords(java.net.SocketException("Software caused connection abort")))
        assertNull(inWords(IllegalStateException("codec")))
    }

    @Test fun aLongTextGoesInPartsThatFit() {
        val text = (1..500).joinToString("\n") { "[$it] S1: ${"word ".repeat(20)}" }
        assertEquals(listOf("r.md" to text), inParts(text, "r"))
        val parts = inParts(text, "r", most = 20_000)
        assertEquals("r, part 1 of ${parts.size}.md", parts[0].first)
        assertTrue(parts.all { it.second.length < 20_100 })
        assertEquals((1..500).toList(), parts.flatMap { p -> Regex("(?m)^\\[(\\d+)]").findAll(p.second).map { it.groupValues[1].toInt() } })
    }
}
