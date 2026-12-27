package dev.opencoms.phone

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle

private enum class Closer { MENU, VOICES, AGAIN }

/** Everything that can be done with a recording later, as often as wanted. The sound itself never changes. */
@Composable
internal fun AnalyzePage(
    center: RecorderCenter, r: SavedRecording, linked: Boolean, onSplit: (Int) -> Unit, onDelete: () -> Unit, onBack: () -> Unit,
) {
    var at by rememberSaveable { mutableStateOf(Closer.MENU) }
    var deleting by rememberSaveable { mutableStateOf(false) }
    if (deleting) {
        BackHandler { deleting = false }
        Page({ deleting = false }, centered = true, bottom = {
            SoftButton("Delete", Modifier.fillMaxWidth(), color = Bad, onClick = onDelete)
            QuietButton("Keep it") { deleting = false }
        }) { Heading("Delete this recording?", "This can't be undone.") }
        return
    }
    val leave = { center.seen(); if (at == Closer.MENU) onBack() else at = Closer.MENU }
    when (at) {
        Closer.VOICES -> VoicesPage(center, r, leave)
        Closer.AGAIN -> AgainPage(r, leave, onSplit) { people -> at = Closer.MENU; center.writeAgain(r.id, people) }
        Closer.MENU -> {
            BackHandler(onBack = leave)
            val working by center.working.collectAsStateWithLifecycle()
            val idle = working?.failed != false
            val older = remember(r) { center.shelf.old(r.id).all().isNotEmpty() }
            Page(leave, title = "More") {
                Spacer(Modifier.height(12.dp))
                CardGroup {
                    ListRow("Tone of voice", "Who gets louder, faster or higher", onClick = { if (idle) center.measureTone(r.id) }, leading = { Tile(Glyph.BARS) }) { RowStatus(r.tones.isNotEmpty()) }
                    // Not in Google Play's version until the rules for voiceprints are checked.
                    if (!BuildConfig.PLAY) {
                        RowDivider()
                        ListRow("Who is speaking", "Compare with voices you saved", onClick = { at = Closer.VOICES }, leading = { Tile(Glyph.MIC) }) { RowStatus(false) }
                    }
                    if (linked) {
                        RowDivider()
                        ListRow("Write it down again", "When words or speakers are wrong", onClick = { if (idle) at = Closer.AGAIN }, leading = { Tile(Glyph.AGAIN) }) { RowStatus(false) }
                    }
                    if (older) {
                        RowDivider()
                        ListRow("Go back to the text before", "And forth again", onClick = { if (idle) center.goBack(r.id) }, leading = { Tile(Glyph.BACK) }) { RowStatus(false) }
                    }
                }
                State(working, r.id)
                Spacer(Modifier.height(16.dp))
                CardGroup { ListRow("Delete recording", onClick = { deleting = true }, leading = { Tile(Glyph.CLOSE, Bad) }) {} }
            }
        }
    }
}

@Composable
private fun State(working: Working?, id: String) {
    val w = working?.takeIf { it.id == id } ?: return
    Text(w.what, color = if (w.failed) Warn else Muted, fontSize = 15.sp, lineHeight = 21.sp, textAlign = TextAlign.Center, modifier = Modifier.fillMaxWidth().padding(top = 16.dp))
}

/** First the question, then who gets it. That page says what goes along. */
@Composable
internal fun AskPage(r: SavedRecording, center: RecorderCenter, agents: List<Hub.Contact>, onAsk: (Hub.Contact, String, List<Pair<String, String>>) -> Unit, onBack: () -> Unit) {
    var question by rememberSaveable { mutableStateOf<String?>(null) }
    var typed by rememberSaveable { mutableStateOf("") }
    val context = LocalContext.current
    val back = { if (question != null) question = null else onBack() }
    BackHandler(onBack = back)
    val q = question
    if (q == null) Page(back, title = "Ask an agent", bottom = {
        val next = { if (typed.isNotBlank()) question = typed.trim() }
        OutlinedTextField(
            typed, { typed = it }, placeholder = { Text("Ask something else", color = Muted, fontSize = 17.sp) }, shape = RoundedCornerShape(28.dp), modifier = Modifier.fillMaxWidth(),
            colors = OutlinedTextFieldDefaults.colors(focusedContainerColor = Card, unfocusedContainerColor = Card, focusedBorderColor = Card, unfocusedBorderColor = Card),
            trailingIcon = { IconButton(Glyph.SEND, "Next", { next() }) }, keyboardOptions = KeyboardOptions(imeAction = ImeAction.Next), keyboardActions = KeyboardActions(onNext = { next() }), maxLines = 4,
        )
    }) {
        Spacer(Modifier.height(12.dp))
        CardGroup {
            Question.entries.filter { it != Question.HIGHLIGHTS || r.highlighted.isNotEmpty() }.forEachIndexed { i, one ->
                if (i > 0) RowDivider(16.dp)
                ListRow(one.title, one.detail, onClick = { question = one.text }) { RowStatus(false) }
            }
        }
        Spacer(Modifier.height(24.dp))
    } else Page(back, title = "Who do you ask?") {
        Lead(if (agents.isEmpty()) "Connect an agent first." else "It gets the whole text, with names and times" + (if (r.recording.places.isEmpty()) "" else " and places") + ". Not the sound.")
        if (agents.isNotEmpty()) CardGroup {
            agents.forEachIndexed { i, a ->
                if (i > 0) RowDivider()
                ListRow(a.name, a.detail, onClick = { onAsk(a, q, center.textFiles(context, r)) }, leading = { Face(a.name, true) }) { RowStatus(false) }
            }
        }
        Spacer(Modifier.height(24.dp))
    }
}

/** Voices are kept and compared only when the person says that their owners agreed, each time. */
@Composable
private fun VoicesPage(center: RecorderCenter, r: SavedRecording, onBack: () -> Unit) {
    val working by center.working.collectAsStateWithLifecycle()
    val idle = working?.failed != false
    var remembering by rememberSaveable { mutableStateOf<Int?>(null) }
    var checking by rememberSaveable { mutableStateOf(false) }
    var changed by remember { mutableStateOf(0) }
    val saved = remember(working, changed) { center.book.all().map { it.name }.sorted() }
    val who = remembering
    val name = who?.let { r.known(it) }
    if (who != null && name != null) {
        Consent(
            "Remember ${if (name == ME) "your" else "$name's"} voice?",
            "OpenComs makes a voiceprint from this recording to recognize ${if (name == ME) "you" else name} in recordings you check. It stays on this phone until you delete it or don't use it for a year." +
                if (name == ME) "" else " $name must agree first. Some places, such as Illinois, require this in writing.",
            if (name == ME) "Remember" else "$name agreed", { remembering = null },
        ) { center.rememberVoice(r.id, who) }
        return
    }
    if (checking) {
        Consent("Check who is speaking?", "OpenComs compares every voice in this recording with the voices you saved. Everyone in it must have agreed.", "Everyone agreed", { checking = false }) { center.checkVoices(r.id) }
        return
    }
    BackHandler(onBack = onBack)
    Page(onBack, title = "Who is speaking", bottom = { BigButton("Check this recording", enabled = saved.isNotEmpty() && idle) { center.seen(); checking = true } }) {
        Spacer(Modifier.height(12.dp))
        val named = r.speakers.filter { r.known(it) != null }.distinctBy { r.known(it) }
        if (named.isEmpty() && saved.isEmpty()) {
            Spacer(Modifier.height(24.dp))
            Heading("No voices yet", "Say who a speaker is first. Then you can save that voice here.")
        }
        if (named.isNotEmpty()) CardGroup {
            named.forEachIndexed { i, s ->
                if (i > 0) RowDivider()
                val n = r.known(s)!!
                ListRow(n, if (n in saved) "Voice saved. Tap to add this recording" else "Remember this voice", onClick = { if (idle) { center.seen(); remembering = s } }, leading = { Face(n, true) }) { RowStatus(n in saved) }
            }
        }
        State(working, r.id)
        r.voices.values.distinct().takeIf { it.isNotEmpty() }?.let {
            Text("Sounds like ${it.joinToString(" and ")}. Tap the name in the text to confirm.", color = Muted, fontSize = 15.sp, lineHeight = 21.sp, textAlign = TextAlign.Center, modifier = Modifier.fillMaxWidth().padding(top = 16.dp))
        }
        if (saved.isNotEmpty()) {
            Text("Saved voices", color = Muted, fontSize = 14.sp, modifier = Modifier.padding(start = 16.dp, top = 24.dp, bottom = 8.dp))
            CardGroup {
                saved.forEachIndexed { i, n ->
                    if (i > 0) RowDivider()
                    ListRow(n, "Deleted after a year without use", onClick = {}, leading = { Face(n, true) }) { QuietButton("Delete", Bad) { if (idle) { center.forgetVoice(n); changed++ } } }
                }
            }
            Box(Modifier.fillMaxWidth(), contentAlignment = Alignment.Center) { QuietButton("Delete all voices", Bad) { if (idle) { center.forgetVoice(null); changed++ } } }
        }
        Spacer(Modifier.height(24.dp))
    }
}

@Composable
private fun Consent(title: String, text: String, yes: String, onDone: () -> Unit, onYes: () -> Unit) {
    BackHandler(onBack = onDone)
    Page(onDone, title = "Who is speaking", bottom = {
        BigButton(yes) { onYes(); onDone() }
        QuietButton("Not now", onClick = onDone)
    }) {
        Spacer(Modifier.height(48.dp))
        Heading(title, text)
        Spacer(Modifier.height(24.dp))
    }
}

private enum class Wrong { ASK, WHO, COUNT }

/** What is wrong decides what helps. Only what sends the sound again costs anything. */
@Composable
private fun AgainPage(r: SavedRecording, onBack: () -> Unit, onSplit: (Int) -> Unit, onStart: (people: Int?) -> Unit) {
    var at by rememberSaveable { mutableStateOf(Wrong.ASK) }
    /** those who said enough to be two */
    val mixed = remember(r) { r.people.filter { p -> r.lines.orEmpty().count { it.who in p } > 1 }.map { it.first() } }
    val back = { if (at == Wrong.ASK) onBack() else at = Wrong.ASK }
    BackHandler(onBack = back)
    when (at) {
        Wrong.ASK -> Page(back, title = "What is wrong?") {
            Lead("Your names and the text you have now are kept.")
            CardGroup {
                if (mixed.isNotEmpty()) {
                    ListRow("Two people became one", "Tick the wrong lines yourself. Free", onClick = { if (mixed.size == 1) onSplit(mixed[0]) else at = Wrong.WHO }, leading = { Tile(Glyph.CHECK) }) { RowStatus(false) }
                    RowDivider()
                }
                ListRow("Too many people", "Say how many talked", onClick = { at = Wrong.COUNT }, leading = { Tile(Glyph.PLUS) }) { RowStatus(false) }
                RowDivider()
                ListRow("The words are wrong", "Starts at once. $COSTS", onClick = { onStart(null) }, leading = { Tile(Glyph.MIC) }) { RowStatus(false) }
            }
            Spacer(Modifier.height(24.dp))
        }
        Wrong.WHO -> Page(back, title = "Whose lines are mixed up?") {
            Spacer(Modifier.height(12.dp))
            CardGroup {
                mixed.forEachIndexed { i, who ->
                    if (i > 0) RowDivider()
                    ListRow(r.label(who), null, onClick = { onSplit(who) }, leading = { Face(r.label(who), r.known(who) != null) }) { RowStatus(false) }
                }
            }
            Spacer(Modifier.height(24.dp))
        }
        Wrong.COUNT -> {
            var people by rememberSaveable { mutableStateOf((r.people.size - 1).coerceAtLeast(1)) }
            Page(back, title = "How many people talked?", bottom = { BigButton("Write it down again") { onStart(people) } }) {
                Lead("$COSTS.")
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.Center, verticalAlignment = Alignment.CenterVertically) {
                    Step("−", "One less") { people = (people - 1).coerceAtLeast(1) }
                    Text("$people", color = Ink, fontSize = 56.sp, fontWeight = FontWeight.Light, textAlign = TextAlign.Center, modifier = Modifier.width(120.dp))
                    Step("+", "One more") { people = (people + 1).coerceAtMost(MOST_PEOPLE) }
                }
                Spacer(Modifier.height(24.dp))
            }
        }
    }
}

@Composable
private fun Step(sign: String, label: String, onClick: () -> Unit) = Box(
    Modifier.size(56.dp).clip(CircleShape).background(Card).clickable(onClickLabel = label, onClick = onClick).semantics { contentDescription = label },
    contentAlignment = Alignment.Center,
) { Text(sign, color = Ink, fontSize = 26.sp) }

private const val COSTS = "ElevenLabs charges the same as the first time"
/** as many as the speech service can tell apart */
private const val MOST_PEOPLE = 32
