package dev.opencoms.phone

import android.media.MediaPlayer
import dev.opencoms.ui.Log
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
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
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Slider
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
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
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.role
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import dev.opencoms.protocol.clock
import kotlinx.coroutines.delay
import java.io.File

/** What the recording is called. Without a name of its own it goes by who is in it, or by its date. */
@Composable
internal fun TitlePage(r: SavedRecording, date: String, onSave: (String?) -> Unit, onBack: () -> Unit) {
    BackHandler(onBack = onBack)
    var typed by rememberSaveable { mutableStateOf(r.title.orEmpty()) }
    Page(onBack, title = "Name this recording", bottom = {
        BigButton("Save", enabled = typed.isNotBlank()) { onSave(typed) }
        if (r.title != null) QuietButton("Remove this name") { onSave(null) }
    }) {
        Lead(date)
        Field(typed, "Such as Budget talk", 80) { typed = it }
        Spacer(Modifier.height(24.dp))
    }
}

/** The words of one line, with its sound at hand. */
@Composable
internal fun WordsPage(l: TranscriptLine, who: String, sound: SoundOf, onSave: (String) -> Unit, onBack: () -> Unit) {
    val leave = { sound.pause(); onBack() }
    BackHandler(onBack = leave)
    var typed by rememberSaveable { mutableStateOf(l.text) }
    Page(leave, title = "Fix the words", bottom = { BigButton("Save", enabled = typed.isNotBlank() && typed != l.text) { sound.pause(); onSave(typed) } }) {
        Lead(l.first?.let { "First heard: “$it”" } ?: who)
        Listen(sound, l.at)
        Spacer(Modifier.height(16.dp))
        Field(typed, "", 2_000, lines = 4) { typed = it }
        l.first?.let { was -> Box(Modifier.fillMaxWidth(), contentAlignment = Alignment.Center) { QuietButton("Put the first words back") { sound.pause(); onSave(was) } } }
        Spacer(Modifier.height(24.dp))
    }
}

/** One speaker who is really two people: tick what the other one said, then say who that is. */
@Composable
internal fun SplitPage(r: SavedRecording, who: Int, people: List<String>, sound: SoundOf, onSplit: (Set<Int>, String?) -> Unit, onBack: () -> Unit) {
    val mine = remember(r, who) { r.sameAs(who).toSet().let { s -> r.lines.orEmpty().withIndex().filter { it.value.who in s } } }
    // A text that came in meanwhile has other lines.
    var ticked by rememberSaveable(r.by?.time, who) { mutableStateOf(r.likelyOthers(who).toList()) }
    val guessed = remember(r, who) { r.likelyOthers(who).isNotEmpty() }
    var naming by rememberSaveable(r.by?.time, who) { mutableStateOf(false) }
    if (naming) {
        PersonPage("Another person", "Who said these?", if (ticked.size == 1) "1 line" else "${ticked.size} lines", (listOf(ME) + people).distinct().filter { it != r.known(who) }.map { it to null }, onName = { onSplit(ticked.toSet(), it) }, notSure = "Don't know yet", onBack = { naming = false })
        return
    }
    val leave = { sound.pause(); onBack() }
    BackHandler(onBack = leave)
    Column(Modifier.fillMaxSize()) {
        TopBar("Which lines are someone else's?", left = { BackButton(leave) })
        LazyColumn(Modifier.weight(1f).fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(4.dp)) {
            item {
                Lead(if (guessed) "Two voices were heard here. The second one is ticked." else "Tick what somebody else said")
            }
            items(mine, key = { it.index }) { (i, l) ->
                val on = i in ticked
                Row(
                    Modifier.fillMaxWidth().clip(RoundedCornerShape(14.dp)).background(if (on) Brand.copy(alpha = 0.12f) else Card)
                        .clickable { ticked = if (on) ticked - i else ticked + i }.semantics { role = Role.Checkbox; stateDescription = if (on) "Ticked" else "Not ticked" }
                        .heightIn(min = 56.dp).padding(start = 14.dp, top = 6.dp, bottom = 6.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Box(Modifier.size(24.dp).clip(CircleShape).background(if (on) Brand else Card).border(2.dp, if (on) Brand else Muted, CircleShape), contentAlignment = Alignment.Center) { if (on) Icon(Glyph.CHECK, Bg, 16.dp) }
                    Spacer(Modifier.width(14.dp))
                    Column(Modifier.weight(1f)) {
                        Text(clock(l.at), color = Muted, fontSize = 13.sp, lineHeight = 18.sp)
                        Text(l.text, color = Ink, fontSize = 17.sp, lineHeight = 24.sp)
                    }
                    IconButton(Glyph.PLAY, "Play ${clock(l.at)}", onClick = { sound.play(l.at) })
                }
            }
            item { Spacer(Modifier.height(16.dp)) }
        }
        Box(Modifier.padding(vertical = 12.dp)) { BigButton("Next", enabled = ticked.isNotEmpty() && ticked.size < mine.size) { sound.pause(); naming = true } }
    }
}

/** Picks a name, or types one. [offers] come with why they are offered. */
@Composable
internal fun PersonPage(
    title: String, question: String, hint: String?, offers: List<Pair<String, String?>>, onName: (String?) -> Unit, onBack: () -> Unit,
    first: String = "", current: String? = null, notSure: String? = null, below: @Composable () -> Unit = {}, more: @Composable () -> Unit = {},
) {
    BackHandler(onBack = onBack)
    var typed by rememberSaveable(title) { mutableStateOf(first) }
    Page(onBack, title = question, bottom = { BigButton("Save", enabled = typed.isNotBlank()) { onName(typed) } }) {
        Lead(hint ?: title)
        below()
        Spacer(Modifier.height(16.dp))
        OutlinedTextField(
            value = typed, onValueChange = { typed = it.take(60) }, placeholder = { Text("Name", color = Muted) }, singleLine = true, shape = RoundedCornerShape(16.dp),
            keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Words, imeAction = ImeAction.Done),
            keyboardActions = KeyboardActions(onDone = { if (typed.isNotBlank()) onName(typed) }), modifier = Modifier.fillMaxWidth(),
        )
        Spacer(Modifier.height(16.dp))
        CardGroup {
            offers.take(MAX_OFFERS).forEachIndexed { i, (name, why) ->
                if (i > 0) RowDivider()
                ListRow(name, why, onClick = { onName(name) }, leading = { Face(name, true) }) { if (current == name) RowStatus(true) }
            }
        }
        more()
        if (notSure != null) Box(Modifier.fillMaxWidth().padding(vertical = 12.dp), contentAlignment = Alignment.Center) { QuietButton(notSure) { onName(null) } }
        Spacer(Modifier.height(24.dp))
    }
}

@Composable
private fun Field(text: String, hint: String, most: Int, lines: Int = 1, onText: (String) -> Unit) = OutlinedTextField(
    value = text, onValueChange = { onText(it.take(most)) }, placeholder = { Text(hint, color = Muted) }, singleLine = lines == 1, minLines = lines, shape = RoundedCornerShape(16.dp),
    keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Sentences), modifier = Modifier.fillMaxWidth(),
)

@Composable
internal fun Listen(sound: SoundOf, from: Long) = SoftButton(if (sound.playing) "Pause" else "Listen", glyph = if (sound.playing) Glyph.PAUSE else Glyph.PLAY, color = Brand) { if (sound.playing) sound.pause() else sound.play(from) }

/** Always in reach while the text scrolls. */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
internal fun PlayerBar(sound: SoundOf, length: Long) {
    /** where the finger is, before it lets go */
    var pulled by remember { mutableStateOf<Float?>(null) }
    LaunchedEffect(sound.playing) {
        while (sound.playing) {
            sound.look()
            delay(200)
        }
    }
    val at = pulled?.toLong() ?: sound.at.coerceAtMost(length)
    Row(Modifier.fillMaxWidth().padding(vertical = 8.dp).clip(RoundedCornerShape(24.dp)).background(Card).padding(start = 6.dp, end = 18.dp), verticalAlignment = Alignment.CenterVertically) {
        IconButton(if (sound.playing) Glyph.PAUSE else Glyph.PLAY, if (sound.playing) "Pause" else "Play", onClick = { if (sound.playing) sound.pause() else sound.play(sound.at.takeIf { it < length } ?: 0) })
        Slider(
            at.toFloat(), { pulled = it }, Modifier.weight(1f).padding(horizontal = 6.dp).semantics { contentDescription = "Place in the recording"; stateDescription = clock(at) },
            valueRange = 0f..length.coerceAtLeast(1).toFloat(), onValueChangeFinished = { pulled?.let { sound.goTo(it.toLong()) }; pulled = null },
            thumb = { Box(Modifier.size(20.dp), contentAlignment = Alignment.Center) { Box(Modifier.size(14.dp).clip(CircleShape).background(Brand)) } },
            track = { s ->
                val part = (s.value / s.valueRange.endInclusive).coerceIn(0f, 1f)
                Box(Modifier.fillMaxWidth().height(4.dp).clip(CircleShape).background(Hairline)) { Box(Modifier.fillMaxWidth(part).height(4.dp).background(Brand)) }
            },
        )
        Text("${clock(at)} / ${clock(length)}", color = Muted, fontSize = 13.sp, textAlign = TextAlign.End)
    }
}

/** Plays one recording, and stays where it was paused. */
internal class SoundOf(private val file: File) {
    var playing by mutableStateOf(false)
        private set
    /** ms into the sound */
    var at by mutableLongStateOf(0)
        private set
    private var player: MediaPlayer? = null

    fun play(from: Long) {
        try {
            val p = player ?: MediaPlayer().apply {
                setDataSource(file.path)
                setOnCompletionListener { this@SoundOf.playing = false; this@SoundOf.at = 0 }
                prepare()
            }.also { player = it }
            p.seekTo(from, MediaPlayer.SEEK_CLOSEST)
            p.start()
            at = from
            playing = true
        } catch (e: Exception) {
            Log.w(RecorderCenter.TAG, "can't play", e)
            close()
        }
    }

    fun goTo(to: Long) { if (playing) play(to) else at = to }

    /** Reads how far it is. */
    fun look() { if (playing) player?.let { at = it.currentPosition.toLong() } }

    fun pause() {
        if (!playing) return
        look()
        player?.pause()
        playing = false
    }

    fun close() {
        player?.release()
        player = null
        playing = false
    }
}

private const val MAX_OFFERS = 8
