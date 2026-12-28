package dev.opencoms.phone

import android.content.Intent
import android.provider.Settings
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.selection.toggleable
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.LifecycleResumeEffect
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import dev.opencoms.protocol.Brands
import dev.opencoms.protocol.SetupReach
import dev.opencoms.ui.AiBadge
import kotlinx.coroutines.delay

/** Who may ring, what the watch does with a message, and what each of those needs to reach the person when the computer is off. */
@Composable
internal fun CallsScreen(hub: Hub, onBack: () -> Unit, onReach: (String) -> Unit) {
    val allowed by hub.urgent.allowed.collectAsStateWithLifecycle()
    val agents by hub.agents.collectAsStateWithLifecycle()
    val conns by hub.connections.collectAsStateWithLifecycle()
    val chats by hub.inbox.chats.collectAsStateWithLifecycle()
    val relay by hub.relay.state.collectAsStateWithLifecycle()
    val contacts = remember(agents, conns, chats, relay) { hub.contacts().filter { it.id != Hub.DEMO } }
    val watches by hub.watches.all.collectAsStateWithLifecycle()
    val context = LocalContext.current
    var full by remember { mutableStateOf(hub.urgent.fullScreen) }
    var mayNotify by remember { mutableStateOf(hub.notifier.allowed) }
    LifecycleResumeEffect(Unit) {
        full = hub.urgent.fullScreen
        mayNotify = hub.notifier.allowed
        onPauseOrDispose {}
    }
    LaunchedEffect(Unit) { hub.urgent.questionSeen() }
    val callers = contacts.filter { it.id in allowed }
    val setup by hub.computer.state.collectAsStateWithLifecycle()
    LaunchedEffect(Unit) { if (relay != RelayState.UNPAIRED) hub.computer.refresh() }
    Page(onBack, title = "Calls and messages") {
        Lead("All your agents can leave messages. Who may also ring you?")
        CardGroup {
            contacts.forEachIndexed { i, c ->
                if (i > 0) RowDivider()
                ListRow(c.name, onClick = { hub.urgent.allow(c.id, c.id !in allowed) }, leading = { AiBadge(Brands.of(c.kind), "idle", Modifier.size(44.dp)) }) { Tick(c.id in allowed) }
            }
        }
        Note("Only when it's urgent, at most 3 times a day")
        if (!watches.isNullOrEmpty()) WatchAlertChoices(hub.watchAlerts)
        setup?.takeIf { it.control == "ok" }?.let { s -> s.reach?.let { OtherChats(it, s.computer, hub.computer::reachFromChats) } }
        // They come in through the relay, so it has to be one they can reach.
        val more = if (relay != RelayState.UNPAIRED && hub.relay.relayUrl?.startsWith("http://") != true) Reach.all.filter { r -> callers.any { it.kind == r.brand } } else emptyList()
        if (more.isNotEmpty()) {
            SectionLabel("Also when your computer is off")
            CardGroup {
                more.forEachIndexed { i, r ->
                    if (i > 0) RowDivider()
                    val heard = chats.any { it.askedBy == "mcp:${r.brand}" }
                    ListRow(r.name, if (heard) "Connected" else "Connect", onClick = { onReach(r.id) }, leading = { AiBadge(Brands.of(r.brand), "idle", Modifier.size(44.dp)) }) { RowStatus(heard) }
                }
            }
        }
        if (callers.isNotEmpty()) {
            Spacer(Modifier.height(20.dp))
            when {
                !mayNotify -> BigButton("Allow notifications") {
                    runCatching { context.startActivity(Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, context.packageName)) }
                }
                !full -> BigButton("Show calls on the lock screen") { runCatching { context.startActivity(hub.urgent.fullScreenSettings()) } }
                else -> {
                    var trying by remember { mutableStateOf(false) }
                    LaunchedEffect(trying) {
                        if (trying) {
                            delay(Hub.TRY_CALL_MS + 2_000)
                            trying = false
                        }
                    }
                    BigButton(if (trying) "Lock your phone now" else "Try a call", enabled = !trying) {
                        trying = true
                        hub.tryCall(callers.first())
                    }
                }
            }
        }
        Spacer(Modifier.height(24.dp))
    }
}

@Composable
internal fun Note(text: String) {
    Text(text, color = Muted, fontSize = 14.sp, textAlign = TextAlign.Center, modifier = Modifier.fillMaxWidth().padding(top = 12.dp))
}

/** One switch for every agent's other windows on the computer. */
@Composable
private fun OtherChats(r: SetupReach, computer: String?, onChange: (Boolean) -> Unit) {
    SectionLabel("From your other chats")
    Row(
        Modifier.fillMaxWidth().clip(RoundedCornerShape(20.dp)).background(Card)
            .toggleable(r.on, role = Role.Switch, onValueChange = onChange).padding(20.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Column(Modifier.weight(1f)) {
            Text("Chats on ${computer ?: "your computer"}", color = Ink, fontSize = 16.sp, fontWeight = FontWeight.Medium)
            val detail = r.note ?: when {
                !r.on -> "Claude Code, Codex and others there can message you"
                r.agents.isEmpty() -> "Connecting…"
                else -> r.agents.joinToString(" · ")
            }
            Text(detail, color = if (r.note != null) Warn else Muted, fontSize = 14.sp, lineHeight = 19.sp)
        }
        Spacer(Modifier.width(12.dp))
        Switch(
            r.on, null,
            colors = SwitchDefaults.colors(checkedThumbColor = Bg, checkedTrackColor = Brand, uncheckedThumbColor = Muted, uncheckedTrackColor = Card, uncheckedBorderColor = Muted),
        )
    }
}

/** Asked once, after the first answer from an agent: may they ring? */
@Composable
internal fun CallsQuestion(hub: Hub, onChoose: () -> Unit) {
    val seen by hub.urgent.asked.collectAsStateWithLifecycle()
    val allowed by hub.urgent.allowed.collectAsStateWithLifecycle()
    val items by hub.items.collectAsStateWithLifecycle()
    if (seen || allowed.isNotEmpty() || items.none { !it.fromUser && !it.isPart && it.problem == null && it.agent != Hub.DEMO }) return
    Notice("May your agents ring you?", "When something is urgent", Brand, "Choose", onChoose) { hub.urgent.questionSeen() }
}
