package dev.opencoms.phone

import android.app.Activity
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.SystemClock
import android.provider.Settings
import android.text.format.DateFormat
import android.text.format.DateUtils
import android.util.Log
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.combinedClickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import dev.opencoms.protocol.Place
import dev.opencoms.protocol.RecorderWire
import dev.opencoms.protocol.Recording
import dev.opencoms.protocol.RecordingNow
import dev.opencoms.protocol.clock
import dev.opencoms.ui.PlaceLog
import kotlinx.coroutines.delay
import java.util.Date

private val Gold = Color(0xFFFFD166)
private val Red = Color(0xFFE5484D)

internal fun whenRecorded(context: Context, r: Recording): String = DateUtils.formatDateTime(
    context, r.startedAt, DateUtils.FORMAT_SHOW_DATE or DateUtils.FORMAT_SHOW_WEEKDAY or DateUtils.FORMAT_ABBREV_ALL or DateUtils.FORMAT_SHOW_TIME,
)

private fun stars(n: Int) = if (n == 1) "1 highlight" else "$n highlights"

/** Records with this phone, shows a recording that runs here or on the watch, and lists the finished ones. */
@Composable
internal fun RecorderScreen(center: RecorderCenter, linked: Boolean, agents: List<Hub.Contact> = emptyList(), onAsk: (Hub.Contact, String, List<Pair<String, String>>) -> Unit = { _, _, _ -> }, onVoice: () -> Unit, onBack: () -> Unit) {
    val on by center.on.collectAsStateWithLifecycle()
    val all by center.all.collectAsStateWithLifecycle()
    val watches by center.running.collectAsStateWithLifecycle()
    val here by center.core.now.collectAsStateWithLifecycle()
    val problem by center.core.problem.collectAsStateWithLifecycle()
    val writing by center.writing.collectAsStateWithLifecycle()
    val context = LocalContext.current
    var opened by rememberSaveable { mutableStateOf<String?>(null) }
    var asking by rememberSaveable { mutableStateOf(false) }
    var places by rememberSaveable { mutableStateOf(false) }
    DisposableEffect(center) {
        center.open()
        // One that a full phone couldn't put away has room by now, perhaps.
        center.recover()
        onDispose { center.close() }
    }
    if (asking) {
        BackHandler { asking = false }
        RecorderSetup(onReady = {
            center.explained()
            asking = false
            center.turn(true)
        }, onBack = { asking = false })
        return
    }
    if (places) {
        PlacesSetup(center) { places = false }
        return
    }
    all.firstOrNull { it.id == opened }?.let {
        RecordingPage(center, it, linked, writing == it.id, agents, onAsk, onVoice) { opened = null }
        return
    }
    // A watch doesn't count: it may have run empty in the middle, and the phone can always record by itself.
    val busy = here != null
    fun flip(to: Boolean) { if (to && !center.ready) asking = true else center.turn(to) }
    Page(onBack, title = "Recorder", bottom = if (on && !busy) {
        {
            problem?.let { Text(it, color = Warn, fontSize = 14.sp, lineHeight = 19.sp, textAlign = TextAlign.Center, modifier = Modifier.padding(bottom = 10.dp)) }
            BigButton("Record") { if (center.ready) center.start() else asking = true }
        }
    } else null) {
        Spacer(Modifier.height(12.dp))
        here?.let { n ->
            Running("This phone", n, SystemClock::elapsedRealtime, problem) { center.tell(null, it) }
            Spacer(Modifier.height(12.dp))
        }
        watches.forEach { (watch, n) ->
            Running("Your watch", n, System::currentTimeMillis, null) { center.tell(watch, it) }
            Spacer(Modifier.height(12.dp))
        }
        if (!busy) CardGroup {
            ListRow("Recorder", "On this phone and your watch", onClick = { flip(!on) }, leading = { Icon(Glyph.RECORD, Ink, 26.dp) }) {
                OnOff(on, ::flip)
            }
            if (on) {
                RowDivider()
                PlacesRow(center) { places = true }
            }
            if (!linked) {
                RowDivider()
                ListRow("Link ElevenLabs", "It turns recordings into text", onClick = onVoice, leading = { Icon(Glyph.FILE, Ink, 24.dp) }) { RowStatus(false) }
            }
        }
        if (all.isNotEmpty()) {
            Spacer(Modifier.height(12.dp))
            CardGroup {
                all.forEachIndexed { i, r ->
                    if (i > 0) RowDivider()
                    val marks = r.taps.size + r.marked.size
                    val date = whenRecorded(context, r.recording)
                    val heading = r.heading
                    val detail = listOfNotNull(date.takeIf { heading != null }, clock(r.recording.durationMs), stars(marks).takeIf { marks > 0 }, if (r.id == writing) "Writing…" else r.problem?.let { "No text yet" })
                    ListRow(heading ?: date, detail.joinToString(" · "), onClick = { opened = r.id }, leading = { Icon(Glyph.BARS, Ink, 24.dp) }) { RowStatus(false) }
                }
            }
        } else if (on && !busy) {
            Spacer(Modifier.height(40.dp))
            Heading("Nothing recorded yet", if (linked) "ElevenLabs gets the sound and turns it into text." else null)
            Spacer(Modifier.height(16.dp))
            Text(
                "On the watch, swipe past your agents. Record calls there too, on speaker.", color = Muted, fontSize = 15.sp, lineHeight = 21.sp,
                textAlign = TextAlign.Center, modifier = Modifier.fillMaxWidth(),
            )
        }
        if (!busy && (on || all.isNotEmpty())) Backup(center, all.isNotEmpty())
        Spacer(Modifier.height(24.dp))
    }
}

/** Recordings are only on this phone, and go with the app. A saved file brings them back after a reinstall. */
@Composable
private fun Backup(center: RecorderCenter, any: Boolean) {
    val state by center.saving.collectAsStateWithLifecycle()
    val save = rememberLauncherForActivityResult(ActivityResultContracts.CreateDocument("application/zip")) { to -> if (to != null) center.saveAll(to) }
    val load = rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()) { from -> if (from != null) center.loadAll(from) }
    val left = center.onWatch.collectAsStateWithLifecycle().value.values.sum()
    Column(Modifier.fillMaxWidth().padding(top = 12.dp), horizontalAlignment = Alignment.CenterHorizontally) {
        if (left > 0) Text(
            if (left == 1) "1 recording is still on your watch. Open OpenComs there to get it." else "$left recordings are still on your watch. Open OpenComs there to get them.",
            color = Warn, fontSize = 13.sp, lineHeight = 18.sp, textAlign = TextAlign.Center,
        )
        Row {
            if (any) QuietButton("Save all to a file", Brand) { runCatching { save.launch("OpenComs recordings.zip") } }
            // Some file apps don't know a zip by its type.
            QuietButton(if (any) "Load" else "Load from a file", Brand) { runCatching { load.launch(arrayOf("application/zip", "application/octet-stream")) } }
        }
        state?.let { Text(it, color = Muted, fontSize = 13.sp) }
    }
}

@Composable
private fun OnOff(on: Boolean, onFlip: (Boolean) -> Unit) = Switch(
    on, onFlip,
    colors = SwitchDefaults.colors(checkedThumbColor = Bg, checkedTrackColor = Brand, uncheckedThumbColor = Muted, uncheckedTrackColor = Card, uncheckedBorderColor = Muted),
)

/** Off until the person wants it, and only then Android asks. The watch asks for itself at its next recording. */
@Composable
private fun PlacesRow(center: RecorderCenter, onAsk: () -> Unit) {
    val on by center.places.collectAsStateWithLifecycle()
    val context = LocalContext.current
    fun flip(to: Boolean) { if (to && !PlaceLog.allowed(context)) onAsk() else center.turnPlaces(to) }
    ListRow("Location", "Notes where you record", onClick = { flip(!on) }, leading = { Icon(Glyph.PIN, Ink, 26.dp) }) { OnOff(on, ::flip) }
}

/** Says what for before Android asks. */
@Composable
private fun PlacesSetup(center: RecorderCenter, onDone: () -> Unit) {
    val context = LocalContext.current
    /** refused for good: Android doesn't ask again, only its settings help */
    var blocked by remember { mutableStateOf(false) }
    val ask = rememberLauncherForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) {
        val ok = PlaceLog.allowed(context)
        blocked = !ok && PlaceLog.PERMISSIONS.none { p -> (context as? Activity)?.shouldShowRequestPermissionRationale(p) != false }
        center.turnPlaces(ok)
        if (!blocked) onDone()
    }
    BackHandler(onBack = onDone)
    Page(onDone, title = "Location", bottom = {
        BigButton(if (blocked) "Open Android settings" else "Continue") {
            if (blocked) {
                runCatching { context.startActivity(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", context.packageName, null))) }
                onDone()
            } else ask.launch(PlaceLog.PERMISSIONS.toTypedArray())
        }
        QuietButton("Not now", onClick = onDone)
    }) {
        Spacer(Modifier.height(32.dp))
        Box(Modifier.fillMaxWidth(), contentAlignment = Alignment.Center) { Icon(Glyph.PIN, Brand, 72.dp) }
        Spacer(Modifier.height(20.dp))
        Heading("Where it was said", if (blocked) "Location is turned off for OpenComs in Android's settings." else "${PlaceLog.WHY} It stays on your phone unless you share it or ask an agent about the recording.")
        Spacer(Modifier.height(24.dp))
    }
}

/** [now] on the clock [RecordingNow.since] is on. */
@Composable
private fun countAlong(n: RecordingNow, now: () -> Long): Long {
    var time by remember(n) { mutableLongStateOf(n.at(now())) }
    LaunchedEffect(n) {
        while (!n.paused) {
            delay(500)
            time = n.at(now())
        }
    }
    return time
}

/** A recording that runs, here or on the watch, with the same buttons. */
@Composable
private fun Running(where: String, n: RecordingNow, now: () -> Long, problem: String?, onDo: (String) -> Unit) {
    val marks = n.recording.marks.size
    CardGroup {
        Column(Modifier.fillMaxWidth().padding(horizontal = 20.dp, vertical = 28.dp), horizontalAlignment = Alignment.CenterHorizontally) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Box(Modifier.size(10.dp).clip(CircleShape).background(if (n.paused) Muted else Red))
                Spacer(Modifier.width(8.dp))
                Text(if (n.paused) "$where, paused" else where, color = Muted, fontSize = 15.sp)
            }
            Text(clock(countAlong(n, now)), color = Ink, fontSize = 56.sp, fontWeight = FontWeight.Light, modifier = Modifier.padding(vertical = 8.dp))
            Text(problem ?: if (marks > 0) "★ ${stars(marks)}" else " ", color = if (problem != null) Warn else Gold, fontSize = 15.sp, lineHeight = 21.sp, textAlign = TextAlign.Center)
            Spacer(Modifier.height(20.dp))
            if (n.paused) BigButton("Resume") { onDo(RecorderWire.RESUME) } else BigButton("Highlight") { onDo(RecorderWire.MARK) }
            Row {
                if (!n.paused) QuietButton("Pause", Ink) { onDo(RecorderWire.PAUSE) }
                QuietButton("Stop", Bad) { onDo(RecorderWire.STOP) }
            }
        }
    }
}

/** On the home screen while something records: how long already, and the way back to it. */
@Composable
internal fun RecordingPill(center: RecorderCenter, onOpen: () -> Unit) {
    val n = center.core.now.collectAsStateWithLifecycle().value ?: return
    Row(
        Modifier.fillMaxWidth().padding(top = 8.dp).clip(CircleShape).background(Red.copy(alpha = 0.16f)).clickable(onClickLabel = "Show the recording", onClick = onOpen)
            .heightIn(min = 44.dp).padding(horizontal = 18.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Box(Modifier.size(10.dp).clip(CircleShape).background(if (n.paused) Muted else Red))
        Spacer(Modifier.width(10.dp))
        Text(if (n.paused) "Paused" else "Recording", color = Ink, fontSize = 15.sp, modifier = Modifier.weight(1f))
        Text(clock(countAlong(n, SystemClock::elapsedRealtime)), color = Ink, fontSize = 15.sp)
    }
}

@Composable
private fun RecordingPage(center: RecorderCenter, r: SavedRecording, linked: Boolean, writing: Boolean, agents: List<Hub.Contact>, onAsk: (Hub.Contact, String, List<Pair<String, String>>) -> Unit, onVoice: () -> Unit, onBack: () -> Unit) {
    val context = LocalContext.current
    /** the speaker who gets a name right now */
    var naming by rememberSaveable(r.id) { mutableStateOf<Int?>(null) }
    /** the line whose words are being fixed */
    var fixing by rememberSaveable(r.id) { mutableStateOf<Int?>(null) }
    /** the speaker who is really two people */
    var splitting by rememberSaveable(r.id) { mutableStateOf<Int?>(null) }
    var titling by rememberSaveable(r.id) { mutableStateOf(false) }
    val date = whenRecorded(context, r.recording)
    val sound = remember(r.id) { SoundOf(center.shelf.sound(r.id)) }
    DisposableEffect(sound) { onDispose { sound.close() } }
    var asking by remember { mutableStateOf(false) }
    var analyzing by rememberSaveable(r.id) { mutableStateOf(false) }
    var question by rememberSaveable(r.id) { mutableStateOf(false) }
    // Up here, so that the text is still where it was after one of the pages below.
    val scroll = rememberLazyListState()
    if (analyzing) {
        AnalyzePage(center, r, linked, onSplit = { splitting = it; analyzing = false }) { analyzing = false }
        return
    }
    if (question) {
        AskPage(r, center, agents, onAsk) { question = false }
        return
    }
    if (titling) {
        TitlePage(r, date, onSave = { center.title(r.id, it); titling = false }) { titling = false }
        return
    }
    naming?.let { who ->
        NamePage(r, who, center.people(), sound, onName = { center.name(r.id, who, it); naming = null }, onSplit = { lines, name -> center.split(r.id, lines, name); naming = null }) { naming = null }
        return
    }
    splitting?.let { who ->
        SplitPage(r, who, center.people(), sound, onSplit = { lines, name -> center.split(r.id, lines, name); splitting = null }) { splitting = null }
        return
    }
    fixing?.let { i ->
        r.lines?.getOrNull(i)?.let { l ->
            WordsPage(l, r.label(l.who), sound, onSave = { center.reword(r.id, i, l.text, it); fixing = null }) { fixing = null }
            return
        }
    }
    BackHandler(onBack = onBack)
    fun time(at: Long) = DateFormat.getTimeFormat(context).format(Date(r.recording.timeOf(at)))
    Column(Modifier.fillMaxSize()) {
        val heading = r.heading
        TopBar(heading ?: date, left = { BackButton(onBack) }, right = { ShareMenu(center, r) }, onTitle = { sound.pause(); titling = true })
        val stars = remember(r) { r.highlighted }
        val people = remember(r) { r.people }
        LazyColumn(Modifier.weight(1f).fillMaxWidth(), state = scroll, verticalArrangement = Arrangement.spacedBy(4.dp)) {
            item {
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.Center, verticalAlignment = Alignment.CenterVertically) {
                    if (heading != null) Text(date, color = Muted, fontSize = 13.sp)
                    QuietButton("Rename", Brand) { sound.pause(); titling = true }
                }
            }
            if (!r.lines.isNullOrEmpty()) item {
                CardGroup {
                    ListRow("Ask an agent", "What was promised, what was decided…", onClick = { sound.pause(); question = true }, leading = { Icon(Glyph.SEND, Ink, 24.dp) }) { RowStatus(false) }
                    RowDivider()
                    ListRow("More", "Tone of voice, write it down again…", onClick = { sound.pause(); analyzing = true }, leading = { Icon(Glyph.BARS, Ink, 24.dp) }) { RowStatus(false) }
                }
                Spacer(Modifier.height(12.dp))
            }
            if (people.isNotEmpty()) item {
                CardGroup {
                    people.forEachIndexed { i, person ->
                        if (i > 0) RowDivider()
                        val who = person.first()
                        ListRow(r.label(who), if (r.known(who) == null) "Who is this?" else null, onClick = { sound.pause(); naming = who }, leading = { Face(r.label(who), r.known(who) != null) }) { RowStatus(r.known(who) != null) }
                    }
                }
                Spacer(Modifier.height(12.dp))
            }
            val marks = r.taps + r.marked
            if (marks.isNotEmpty()) item {
                CardGroup {
                    marks.map { m -> m to r.lineOf(m)?.let { r.lines!![it] } }.map { (m, l) -> Triple(m, if (m in r.marked && l != null) l.at else m, l) }.sortedBy { it.second }.forEach { (mark, at, line) ->
                        Line(at, time(at), null, line?.text ?: "Highlight", true, onHold = listOf(Choice("Remove highlight", "The recording stays as it is") { center.unstar(r.id, mark) })) {
                            // A press comes after the words it's about.
                            sound.play(if (mark in r.marked) at else (at - LEAD_MS).coerceAtLeast(0))
                        }
                    }
                }
                Spacer(Modifier.height(12.dp))
            }
            if (!r.lines.isNullOrEmpty()) item {
                Text("Tap a name or hold a line to change it.", color = Muted, fontSize = 13.sp, textAlign = TextAlign.Center, modifier = Modifier.fillMaxWidth().padding(vertical = 6.dp))
            }
            val lines = r.lines
            when {
                lines == null -> item {
                    Spacer(Modifier.height(24.dp))
                    when {
                        writing -> Heading("Writing it down…")
                        r.problem != null -> {
                            Heading("No text yet", r.problem)
                            Box(Modifier.fillMaxWidth(), contentAlignment = Alignment.Center) { QuietButton("Try again", Brand) { center.again(r.id) } }
                        }
                        !linked -> {
                            Heading("No text yet", "ElevenLabs turns recordings into text.")
                            Box(Modifier.fillMaxWidth(), contentAlignment = Alignment.Center) { QuietButton("Link ElevenLabs", Brand, onVoice) }
                        }
                        else -> Heading("No text yet", "Waiting for a connection.")
                    }
                }
                lines.isEmpty() -> item { Heading("Nobody spoke") }
                else -> itemsIndexed(lines) { i, l ->
                    val place = r.recording.placeOf(l.at)
                    if (place != null && (i == 0 || r.recording.placeOf(lines[i - 1].at) != place)) PlaceLine(place)
                    val known = r.known(l.who)
                    val names = listOf(Choice(if (known == null) "Name this person" else "Rename this person", if (known == null) "In all of their lines" else "$known, in all of their lines") { sound.pause(); naming = l.who }) +
                        people.filter { l.who !in it }.map { p -> Choice("Only this line: ${r.label(p.first())}", "They said it") { center.correct(r.id, i, p.first()) } } +
                        Choice("Only this line: someone else", "A new person") { r.newSpeaker.let { sound.pause(); center.correct(r.id, i, it); naming = it } }
                    val change = listOf(
                        Choice("Fix the words", if (l.first == null) "What was heard is kept too" else "You changed this line") { sound.pause(); fixing = i },
                        if (i in stars) Choice("Remove highlight", "The recording stays as it is") { center.star(r.id, i) } else Choice("Highlight", "Adds it to the list above") { center.star(r.id, i) },
                    )
                    Line(l.at, time(l.at), r.label(l.who), l.text, i in stars, names, change, r.tones[i]?.notes.orEmpty()) { sound.play(l.at) }
                }
            }
            item {
                Column(Modifier.fillMaxWidth().padding(vertical = 24.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                    if (asking) {
                        Heading("Delete this recording?", "This can't be undone.")
                        QuietButton("Delete", Bad) {
                            sound.close()
                            center.delete(r.id)
                            onBack()
                        }
                        QuietButton("Keep it") { asking = false }
                    } else QuietButton("Delete recording", Bad) { asking = true }
                }
            }
        }
        // One that came back from a file may only have its text.
        if (remember(r.id) { center.shelf.sound(r.id).exists() }) PlayerBar(sound, r.recording.durationMs)
    }
}

/** The first letter of a name, or a question mark. */
@Composable
internal fun Face(label: String, known: Boolean) {
    val color = if (known) Brand else Muted
    Box(Modifier.size(40.dp).clip(CircleShape).background(color.copy(alpha = 0.16f)), contentAlignment = Alignment.Center) {
        Text(if (known) label.take(1).uppercase() else "?", color = color, fontSize = 17.sp, fontWeight = FontWeight.SemiBold)
    }
}

/** Who a speaker is: heard once more, then picked or typed. */
@Composable
private fun NamePage(r: SavedRecording, who: Int, people: List<String>, sound: SoundOf, onName: (String?) -> Unit, onSplit: (Set<Int>, String?) -> Unit, onBack: () -> Unit) {
    var splitting by rememberSaveable(who) { mutableStateOf(false) }
    if (splitting) {
        SplitPage(r, who, people, sound, onSplit) { splitting = false }
        return
    }
    val lines = remember(r, who) { r.sameAs(who).toSet().let { s -> r.lines.orEmpty().filter { it.who in s } } }
    val sample = lines.maxByOrNull { it.text.length }
    val offers = (listOf(ME) + listOfNotNull(r.voices[who], r.guesses[who]) + people).distinct().map { name ->
        name to if (name == r.voices[who]) "Sounds like them" else if (name == r.guesses[who] && name !in people) "Heard in the talk" else null
    }
    PersonPage(
        r.label(who), "Who is this?", sample?.let { "“${it.text.take(120)}${if (it.text.length > 120) "…" else ""}”" }, offers,
        onName = { sound.pause(); onName(it) }, onBack = { sound.pause(); onBack() },
        first = r.names[who].orEmpty(), current = r.known(who), notSure = "Not sure".takeIf { r.label(who) != "Speaker $who" },
        below = { if (sample != null) Listen(sound, sample.at) },
        more = {
            if (lines.size > 1) {
                Spacer(Modifier.height(12.dp))
                CardGroup { ListRow("Two people?", "Give some of the lines to someone else", onClick = { sound.pause(); splitting = true }, leading = { Face("?", false) }) { RowStatus(false) } }
            }
        },
    )
}

/** From here on it was somewhere else. Tap = the map app. */
@Composable
private fun PlaceLine(p: Place) {
    val context = LocalContext.current
    Row(
        Modifier.fillMaxWidth().clip(RoundedCornerShape(14.dp))
            .clickable(onClickLabel = "Show on the map") { runCatching { context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse("geo:${p.lat},${p.lon}?q=${p.lat},${p.lon}"))) } }
            .heightIn(min = 48.dp).padding(horizontal = 12.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Box(Modifier.width(64.dp)) { Icon(Glyph.PIN, Muted, 20.dp) }
        Text("%.4f, %.4f".format(java.util.Locale.US, p.lat, p.lon), color = Muted, fontSize = 13.sp, modifier = Modifier.weight(1f))
        Text("Map", color = Brand, fontSize = 13.sp)
    }
}

@Composable
private fun ShareMenu(center: RecorderCenter, r: SavedRecording) {
    val context = LocalContext.current
    var open by remember { mutableStateOf(false) }
    fun send(what: () -> Intent) {
        open = false
        runCatching { context.startActivity(Intent.createChooser(what(), null)) }.onFailure { Log.w(RecorderCenter.TAG, "can't share", it) }
    }
    Box {
        IconButton(Glyph.SHARE, "Share", onClick = { open = true })
        DropdownMenu(open, { open = false }, shape = RoundedCornerShape(20.dp), containerColor = Card) {
            ShareItem("Text", "To read, also for an agent") { send { textToShare(context, center.shelf, r) } }
            ShareItem("Sound", "The recording itself") { send { soundToShare(context, center.shelf.sound(r.id), r) } }
            ShareItem("Data", "For a CRM or other software") { send { dataToShare(context, center.shelf, r) } }
        }
    }
}

@Composable
private fun ShareItem(title: String, detail: String, onClick: () -> Unit) = DropdownMenuItem(
    text = {
        Column(Modifier.padding(vertical = 6.dp)) {
            Text(title, color = Ink, fontSize = 16.sp, lineHeight = 21.sp, fontWeight = FontWeight.Medium)
            Text(detail, color = Muted, fontSize = 13.sp, lineHeight = 18.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
        }
    },
    onClick = onClick,
)

/** One thing in a menu. */
private class Choice(val title: String, val detail: String, val onPick: () -> Unit)

@Composable
private fun Choices(open: Boolean, all: List<Choice>, onClose: () -> Unit) = DropdownMenu(open, onClose, shape = RoundedCornerShape(20.dp), containerColor = Card) {
    all.forEach { c -> ShareItem(c.title, c.detail) { onClose(); c.onPick() } }
}

/** Tap = hear it from here. Tap on the name = who that is. Hold = change this line. */
@OptIn(ExperimentalFoundationApi::class)
@Composable
private fun Line(at: Long, time: String, speaker: String?, text: String, star: Boolean, onName: List<Choice> = emptyList(), onHold: List<Choice> = emptyList(), tone: List<String> = emptyList(), onClick: () -> Unit) {
    var choosing by remember { mutableStateOf(false) }
    var changing by remember { mutableStateOf(false) }
    Box {
        Row(
            Modifier.fillMaxWidth().clip(RoundedCornerShape(14.dp)).background(if (star) Gold.copy(alpha = 0.10f) else Color.Transparent)
                .combinedClickable(onClickLabel = "Play from here", onLongClickLabel = "Change this line", onLongClick = { changing = true }, onClick = onClick).heightIn(min = 48.dp).padding(horizontal = 12.dp, vertical = 10.dp),
        ) {
            Column(Modifier.width(64.dp)) {
                Text(clock(at), color = Muted, fontSize = 13.sp, lineHeight = 21.sp)
                Text(time, color = Muted.copy(alpha = 0.7f), fontSize = 11.sp, lineHeight = 16.sp, maxLines = 1)
                if (star) Text("★", color = Gold, fontSize = 15.sp, modifier = Modifier.semantics { contentDescription = "Highlight" })
            }
            Column(Modifier.weight(1f)) {
                if (speaker != null) Box {
                    Text(speaker, color = Brand, fontSize = 13.sp, lineHeight = 21.sp, fontWeight = FontWeight.Medium, modifier = Modifier.clickable(onClickLabel = "Change who said this") { choosing = true })
                    Choices(choosing, onName) { choosing = false }
                }
                Text(text, color = Ink, fontSize = 15.sp, lineHeight = 21.sp)
                if (tone.isNotEmpty()) Text(tone.joinToString(", ") + " than usual", color = Muted, fontSize = 13.sp, lineHeight = 18.sp)
            }
        }
        Choices(changing, onHold) { changing = false }
    }
}

/** A highlight comes after the words it's about. */
private const val LEAD_MS = 10_000L
