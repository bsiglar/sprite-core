package dev.opencoms.wear

import android.os.Bundle
import android.view.KeyEvent
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.onClick
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.lifecycleScope
import androidx.wear.ambient.AmbientLifecycleObserver
import androidx.wear.compose.material.MaterialTheme
import androidx.wear.compose.material.Text
import dev.opencoms.protocol.RecordingNow
import dev.opencoms.protocol.clock
import dev.opencoms.ui.PlaceLog
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.launch
import kotlinx.coroutines.withTimeoutOrNull
import kotlin.math.cos
import kotlin.math.sin

private val Red = Color(0xFFE5484D)
private val Gold = Color(0xFFFFD166)
private val Amber = Color(0xFFF6AD55)
private val Button = Color(0xFF20262F)
private val StopInk = Color(0xFFFF8A8E)
private val Resting = Color(0xFF9AA3AF)

/** Either way the recording starts then. */
@Composable
internal fun PlacesNotice(onAnswer: (Boolean) -> Unit) {
    Column(
        Modifier.fillMaxSize().padding(horizontal = 30.dp), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.Center,
    ) {
        Text(PlaceLog.WHY, color = Color.White, fontSize = 12.sp, lineHeight = 15.sp, textAlign = TextAlign.Center)
        Spacer(Modifier.height(6.dp))
        for ((text, ok) in listOf("Continue" to true, "Not now" to false)) {
            Text(
                text, color = if (ok) Color.White else Muted, fontSize = 15.sp, fontWeight = FontWeight.SemiBold, textAlign = TextAlign.Center,
                modifier = Modifier.clip(CircleShape).background(if (ok) Color(0xFF181D25) else Color.Transparent).clickable { onAnswer(ok) }.padding(horizontal = 22.dp, vertical = 9.dp),
            )
        }
    }
}

/** The page between the last agent and settings, once the phone has switched the recorder on. */
@Composable
internal fun RecorderPage(recorder: Recorder, onStart: () -> Unit, onOpen: () -> Unit) {
    val now by recorder.now.collectAsStateWithLifecycle()
    val delivery by recorder.delivery.collectAsStateWithLifecycle()
    val problem by recorder.problem.collectAsStateWithLifecycle()
    var explain by remember { mutableStateOf(false) }
    if (explain) {
        PlacesNotice { ok ->
            recorder.placesOk = ok
            explain = false
            onStart()
        }
        return
    }
    fun start() { if (recorder.explainPlaces) explain = true else onStart() }
    Column(
        Modifier.fillMaxSize().padding(horizontal = 24.dp), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.Center,
    ) {
        Box(
            Modifier.size(92.dp).clip(CircleShape).background(Color(0xFF181D25)).clickable(onClickLabel = if (now == null) "Record" else "Show the recording", onClick = if (now == null) ::start else onOpen)
                .semantics { contentDescription = "Recorder" },
            contentAlignment = Alignment.Center,
        ) { Box(Modifier.size(52.dp).clip(CircleShape).background(Red)) }
        Spacer(Modifier.height(12.dp))
        Text(if (now == null) "Record" else if (now?.paused == true) "Paused" else "Recording", color = Color.White, fontSize = 18.sp, fontWeight = FontWeight.SemiBold)
        val note = problem ?: when (delivery) {
            Delivery.SENDING -> "Sending to phone…"
            Delivery.WAITING -> "Waiting for your phone"
            Delivery.SENT -> "On your phone"
            Delivery.NONE -> if (now == null) "Tap to start" else "Tap for buttons"
        }
        Spacer(Modifier.height(4.dp))
        Text(note, color = if (problem != null) Amber else Muted, fontSize = 13.sp, lineHeight = 16.sp, textAlign = TextAlign.Center)
    }
}

/**
 * Shown while recording: black, dim after a moment, and still there when the watch goes to its always-on screen.
 * Leaving it doesn't stop the recording.
 */
class RecordingActivity : ComponentActivity() {
    private val recorder get() = WatchApp.instance.hub.recorder
    private val ambient = mutableStateOf(false)
    /** goes up once a minute on the always-on screen, the only time it may change */
    private val minute = mutableIntStateOf(0)

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        lifecycle.addObserver(
            AmbientLifecycleObserver(this, object : AmbientLifecycleObserver.AmbientLifecycleCallback {
                override fun onEnterAmbient(ambientDetails: AmbientLifecycleObserver.AmbientDetails) { ambient.value = true }
                override fun onUpdateAmbient() { minute.intValue++ }
                override fun onExitAmbient() { ambient.value = false }
            }),
        )
        setContent {
            MaterialTheme {
                Upright {
                    val now by recorder.now.collectAsStateWithLifecycle()
                    val problem by recorder.problem.collectAsStateWithLifecycle()
                    now?.let { n ->
                        RecordingScreen(n, { recorder.elapsed }, problem, ambient.value, minute.intValue, onMark = recorder::mark, onPause = recorder::pause, onStop = recorder::stop, onDim = ::dim)
                    }
                }
            }
        }
        lifecycleScope.launch {
            // Starting takes a moment. Opened from an old notification there is nothing to show.
            withTimeoutOrNull(START_MS) { recorder.now.first { it != null } }
            recorder.now.first { it == null }
            finish()
        }
    }

    private fun dim(on: Boolean) {
        window.attributes = window.attributes.apply { screenBrightness = if (on) 0.02f else -1f }
    }

    /** A side button is a highlight too, where the watch hands them over. */
    override fun onKeyDown(keyCode: Int, event: KeyEvent): Boolean {
        if (keyCode !in KeyEvent.KEYCODE_STEM_1..KeyEvent.KEYCODE_STEM_3) return super.onKeyDown(keyCode, event)
        if (event.repeatCount == 0) recorder.mark()
        return true
    }

    private companion object {
        const val START_MS = 4_000L
    }
}

/**
 * Time, and three buttons that say what they do. After a moment it dims to just the time. Then the first touch only
 * brings the buttons back, whatever it hits: nobody can aim at what they don't see.
 */
@Composable
internal fun RecordingScreen(
    n: RecordingNow, elapsed: () -> Long, problem: String?, ambient: Boolean, minute: Int, onMark: () -> Unit, onPause: (Boolean) -> Unit, onStop: () -> Unit, onDim: (Boolean) -> Unit = {},
) {
    val marks = n.recording.marks.size
    var time by remember { mutableLongStateOf(elapsed()) }
    var touches by remember { mutableIntStateOf(0) }
    var dim by remember { mutableStateOf(false) }
    var stopping by remember { mutableStateOf(false) }
    /** The touch that ends the always-on screen can reach us only after it has ended. */
    var waking by remember { mutableStateOf(false) }
    LaunchedEffect(ambient, minute, n.paused) {
        time = elapsed()
        while (!ambient && !n.paused) {
            delay(1000 - time % 1000)
            time = elapsed()
        }
    }
    LaunchedEffect(ambient) {
        if (ambient) waking = true else if (waking) {
            delay(WAKING_MS)
            waking = false
        }
    }
    LaunchedEffect(touches, ambient) {
        dim = false
        onDim(false)
        delay(BRIGHT_MS)
        stopping = false
        dim = true
        onDim(true)
    }
    Box(Modifier.fillMaxSize().background(Color.Black), contentAlignment = Alignment.Center) {
        when {
            ambient || dim -> Resting(n, time, marks, problem, ambient, minute)
            stopping -> Column(horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text("Stop recording?", color = Color.White, fontSize = 17.sp, fontWeight = FontWeight.SemiBold)
                Spacer(Modifier.height(2.dp))
                Pill("Stop", Red, Modifier.size(130.dp, 46.dp)) { onStop() }
                Pill("Cancel", Button, Modifier.size(130.dp, 46.dp)) { touches++; stopping = false }
            }
            else -> Column(horizontalAlignment = Alignment.CenterHorizontally) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    if (problem == null) {
                        Box(Modifier.size(8.dp).clip(CircleShape).background(if (n.paused) Muted else Red))
                        Spacer(Modifier.width(6.dp))
                    }
                    Text(
                        problem ?: if (n.paused) "Paused" else "Recording", color = if (problem != null) Amber else Muted,
                        fontSize = 12.sp, lineHeight = 14.sp, textAlign = TextAlign.Center, modifier = Modifier.widthIn(max = 120.dp),
                    )
                }
                Text(clock(time), color = Color.White, fontSize = 32.sp, lineHeight = 36.sp, fontWeight = FontWeight.Light)
                Spacer(Modifier.height(4.dp))
                if (n.paused) Pill("Resume", Button, Modifier.size(150.dp, 44.dp), icon = { Box(Modifier.size(14.dp).clip(CircleShape).background(Red)) }) { touches++; onPause(false) }
                else Pill(if (marks == 0) "Highlight" else "Highlight · $marks", Button, Modifier.size(150.dp, 44.dp), icon = { Star(Gold, 16.dp) }) { touches++; onMark() }
                Spacer(Modifier.height(6.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    if (!n.paused) Pill("Pause", Button, Modifier.size(64.dp, 40.dp)) { touches++; onPause(true) }
                    Pill("Stop", Button, Modifier.size(64.dp, 40.dp), ink = StopInk) { touches++; stopping = true }
                }
            }
        }
        if (ambient || dim || waking) Box(
            Modifier.fillMaxSize().pointerInput(Unit) { detectTapGestures { touches++ } }.semantics { onClick("Show the buttons") { touches++; true } },
        )
    }
}

@Composable
private fun Resting(n: RecordingNow, time: Long, marks: Int, problem: String?, ambient: Boolean, minute: Int) {
    Column(
        // The always-on screen moves a little, so nothing burns in.
        Modifier.offset(x = if (ambient) (minute % 3 * 3 - 3).dp else 0.dp).padding(horizontal = 24.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Box(Modifier.size(10.dp).clip(CircleShape).background(if (n.paused) Muted else Red.copy(alpha = 0.6f)))
        Spacer(Modifier.height(8.dp))
        // Without seconds where it can't keep up with them.
        Text(if (ambient) "${time / 60_000} min" else clock(time), color = Resting, fontSize = 42.sp, fontWeight = FontWeight.Light)
        Spacer(Modifier.height(4.dp))
        when {
            problem != null -> Text(problem, color = Amber, fontSize = 12.sp, lineHeight = 15.sp, textAlign = TextAlign.Center)
            n.paused -> Text("Paused", color = Amber, fontSize = 14.sp)
            marks > 0 -> Row(verticalAlignment = Alignment.CenterVertically) {
                Star(Gold.copy(alpha = 0.6f), 16.dp)
                Spacer(Modifier.width(5.dp))
                Text("$marks", color = Resting, fontSize = 15.sp, modifier = Modifier.semantics { contentDescription = "$marks highlights" })
            }
        }
        Spacer(Modifier.height(10.dp))
        Text("Tap for buttons", color = Muted, fontSize = 12.sp)
    }
}

@Composable
private fun Pill(text: String, color: Color, modifier: Modifier, ink: Color = Color.White, icon: (@Composable () -> Unit)? = null, onClick: () -> Unit) {
    Row(
        modifier.clip(CircleShape).background(color).clickable(onClick = onClick),
        horizontalArrangement = Arrangement.Center, verticalAlignment = Alignment.CenterVertically,
    ) {
        if (icon != null) {
            icon()
            Spacer(Modifier.width(7.dp))
        }
        Text(text, color = ink, fontSize = 15.sp, fontWeight = FontWeight.SemiBold)
    }
}

@Composable
internal fun Star(color: Color, size: Dp) {
    Canvas(Modifier.size(size)) {
        val r = this.size.minDimension / 2
        val p = Path()
        for (i in 0 until 10) {
            val a = Math.toRadians(-90.0 + i * 36)
            val d = if (i % 2 == 0) r else r * 0.45f
            val x = center.x + d * cos(a).toFloat()
            val y = center.y + d * sin(a).toFloat()
            if (i == 0) p.moveTo(x, y) else p.lineTo(x, y)
        }
        p.close()
        drawPath(p, color)
    }
}

private const val BRIGHT_MS = 8_000L
private const val WAKING_MS = 600L
