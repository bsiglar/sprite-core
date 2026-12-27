package dev.opencoms.phone

import dev.opencoms.protocol.Protocol
import dev.opencoms.protocol.Recording
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/** What the person changes about a recording afterwards. */
class RecordingEditsTest {
    private fun line(from: Int, to: Int, who: Int?, text: String = "x$from") = TranscriptLine(from * 1_000L, text, who, to * 1_000L)
    private fun talk(vararg l: TranscriptLine, marks: List<Long> = emptyList()) = SavedRecording(Recording("x", 0, 60_000, marks), l.toList())
    private val three = talk(line(0, 5, 1), line(5, 10, 2), line(10, 15, 1), line(15, 20, 3))

    @Test fun itIsCalledByItsTitleOrByWhoIsInIt() {
        assertNull(three.heading)
        assertNull("only me says nothing", three.named(1, ME).heading)
        val named = three.named(1, "Dana").named(2, "me").named(3, "Sam")
        assertEquals("Dana and Sam", named.heading); assertEquals("Budget", named.copy(title = "Budget").heading)
        val many = talk(line(0, 1, 1), line(1, 2, 2), line(2, 3, 3), line(3, 4, 4)).named(1, "A").named(2, "B").named(3, "C")
        assertEquals("A, B and C", many.heading); assertEquals("A, B and 2 more", many.named(4, "D").heading)
    }

    @Test fun onePersonHeardAsTwoIsOnePerson() {
        val r = three.named(1, "Dana").named(3, "Dana")
        assertEquals(listOf(listOf(1, 3), listOf(2)), r.people)
        assertEquals("renamed together", mapOf(1 to "Kim", 3 to "Kim"), r.named(3, "Kim").names)
        assertTrue(r.named(1, null).names.isEmpty())
        assertEquals("the voice with fewer lines", setOf(3), r.likelyOthers(1))
        val apart = r.split(r.likelyOthers(1), "Sam")
        assertEquals(listOf("Dana", "Speaker 2", "Dana", "Sam"), apart.lines!!.map { apart.label(it.who) })
    }

    @Test fun aNewPersonNeverGetsAnOldName() {
        val r = three.named(3, "Sam").copy(guesses = mapOf(4 to "Dana")).moved(setOf(3), 1)
        assertEquals(5, r.newSpeaker)
        assertEquals("one voice has no number", 2, talk(line(0, 1, null)).newSpeaker)
    }

    @Test fun someLinesWereSaidBySomebodyElse() {
        val r = three.named(1, "Dana").named(2, "Sam")
        val new = r.split(setOf(2), "Kim")
        assertEquals("Kim", new.known(new.lines!![2].who)); assertEquals(1, new.lines!![2].heard); assertEquals("Dana", new.known(1))
        assertEquals("somebody who is there already", 2, r.split(setOf(2), "sam").lines!![2].who)
        val open = r.split(setOf(2), null)
        assertEquals("Speaker 4", open.label(open.lines!![2].who))
        val mine = r.split(setOf(2), "me")
        assertEquals("Me", mine.label(mine.lines!![2].who))
    }

    @Test fun correctedWordsKeepWhatWasHeard() {
        val r = talk(line(0, 5, 1, "Call Dayna"))
        val new = r.reworded(0, "Call Dayna", " Call\n Dana ")
        assertEquals("Call Dana", new.lines!![0].text); assertEquals("Call Dayna", new.lines!![0].first)
        assertEquals("the first one stays", "Call Dayna", new.reworded(0, "Call Dana", "Call Dana!").lines!![0].first)
        assertEquals("and can come back", r, new.reworded(0, "Call Dana", "Call Dayna"))
        assertEquals("the text was replaced meanwhile", r, r.reworded(0, "Something else", "No"))
        assertEquals("nothing is not a correction", r, r.reworded(0, "Call Dayna", "  "))
    }

    @Test fun highlightsComeAndGo() {
        val r = talk(line(0, 5, 1), line(5, 10, 2), line(10, 15, 1), marks = listOf(8_000, 9_000))
        assertEquals(setOf(1), r.highlighted)
        val off = r.starred(1)
        assertTrue(off.highlighted.isEmpty()); assertEquals("the device's own stay", listOf(8_000L, 9_000L), off.recording.marks)
        assertEquals("back as it was", r, off.starred(1))
        val more = r.starred(2)
        assertEquals(setOf(1, 2), more.highlighted); assertEquals(r, more.starred(2))
        assertEquals(setOf(1), r.without(8_000).highlighted); assertEquals(r, more.without(more.marked.single()))
        // Somebody talks over the middle of the line.
        val over = talk(line(0, 20, 1), line(5, 10, 2)).starred(0)
        assertEquals(setOf(0), over.highlighted)
    }

    @Test fun aNewTextKeepsWhatThePersonSaid() {
        val old = talk(line(0, 5, 1, "Hello."), line(5, 10, 2, "Call Dayna"), line(10, 15, 1, "Yes")).copy(title = "Budget").starred(2).reworded(1, "Call Dayna", "Call Dana")
        assertEquals(listOf(5_000L, 10_000L), old.cutsByHand())
        val new = old.rewritten(WrittenDown(listOf(line(0, 5, 1, "Hello"), TranscriptLine(5_100, "Call Diana", 2, 9_800), line(10, 15, 1, "Yes!"))))
        assertEquals(listOf("Hello", "Call Dana", "Yes!"), new.lines!!.map { it.text }); assertEquals("Call Diana", new.lines!![1].first)
        assertEquals("Budget", new.title); assertEquals(setOf(2), new.highlighted)
        // One long line with more in it than the corrected one.
        val long = old.rewritten(WrittenDown(listOf(line(0, 15, 1, "Hello. Call Dayna. Yes."))))
        assertEquals("Hello. Call Dayna. Yes.", long.lines!!.single().text)
        assertEquals("right by itself", null, old.rewritten(WrittenDown(listOf(line(5, 10, 1, "Call Dana")))).lines!!.single().first)
    }

    @Test fun anOlderPageCanStillBeRead() {
        val r = Protocol.json.decodeFromString(SavedRecording.serializer(), """{"recording":{"id":"old","startedAt":1,"marks":[3000]},"lines":[{"at":0,"text":"Hi"}]}""")
        assertEquals(setOf(0), r.highlighted); assertNull(r.heading); assertEquals("Speaker 1", r.label(1))
        val new = r.copy(title = "T").starred(0).reworded(0, "Hi", "Ho")
        assertEquals(new, Protocol.json.decodeFromString(SavedRecording.serializer(), Protocol.json.encodeToString(SavedRecording.serializer(), new)))
    }

    @Test fun sharedTextAndDataSayWhatWasChanged() {
        val r = talk(line(0, 5, 1, "Hi"), line(5, 10, 2, "Dayna"), marks = listOf(1_000)).copy(title = "Budget").starred(0).starred(1).reworded(1, "Dayna", "Dana")
        val t = r.asText()
        assertTrue(t, t.startsWith("# Recording “Budget”, ") && "corrected the words of 1 line." in t && "★1 (highlight on the next line)\n[0:05 | " in t)
        assertTrue(t, "tapped" !in t)
        val d = r.asData(null).toString()
        assertTrue(d, "\"title\":\"Budget\"" in d && "\"textCorrectedFrom\":\"Dayna\"" in d && "\"addedLater\":true" in d)
    }
}
