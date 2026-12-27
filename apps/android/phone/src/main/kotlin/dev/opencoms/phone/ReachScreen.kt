package dev.opencoms.phone

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.PersistableBundle
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import dev.opencoms.protocol.Brands
import dev.opencoms.ui.AiBadge
import kotlinx.coroutines.launch

/**
 * An agent that can write to the person by itself, through the relay's address for agents.
 * The steps use the names in the vendor's own help ([source]).
 */
internal data class Reach(
    val id: String,
    val name: String,
    val brand: String,
    val steps: List<String>,
    val source: String,
    val plan: String? = null,
    /** what to run where the agent lives; [ADDRESS] stands for the address */
    val command: String? = null,
    /** the vendor's own link that opens its form filled in; [ADDRESS] stands for the address, encoded */
    val link: String? = null,
    /** the computer can open the vendor's page with the address copied: the vendor's name in `setup.do` */
    val page: String? = null,
    /** someone got a message from it on a real phone */
    val tested: Boolean = false,
) {
    companion object {
        const val ADDRESS = "ADDRESS"

        val all = listOf(
            Reach(
                "claude", "Claude Duet and scheduled tasks", "claude",
                listOf("Tap Connect. Claude opens in your browser, filled in.", "Choose No sign-in, then Add."),
                "https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp",
                // https://claude.com/docs/connectors/building/directory-vs-custom
                link = "https://claude.ai/customize/connectors?modal=add-custom-connector&connectorName=OpenComs&connectorUrl=$ADDRESS",
                page = "claude",
            ),
            Reach(
                "grok-bot", "Grok Bot", "grok",
                listOf("In Grok on your computer, open Connect apps.", "Choose Add a custom connector, then Remote HTTPS.", "Paste the address as Server URL. Choose Add plugin."),
                "https://docs.grok.com/grok-bot/computer-and-apps",
                page = "grok",
            ),
            Reach(
                "chatgpt", "ChatGPT", "chatgpt",
                listOf("On chatgpt.com, open Plugins.", "Choose +, then Add custom MCP server.", "Paste the address. Choose Create as a plugin."),
                "https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt",
                plan = "Business, Enterprise or Edu",
                page = "chatgpt",
            ),
            Reach(
                "gemini", "Gemini", "gemini",
                listOf("On gemini.google.com, open Settings, then Connected Apps.", "Choose Add a custom app.", "Paste the address. Choose Next."),
                "https://support.google.com/gemini/answer/17209137",
                plan = "US only, personal account",
                page = "gemini",
            ),
            Reach(
                "openclaw", "OpenClaw", "openclaw",
                listOf("Run the command where OpenClaw runs."),
                "https://docs.openclaw.ai/tools/mcp",
                command = "openclaw mcp add opencoms --transport streamable-http --url $ADDRESS",
            ),
            Reach(
                "hermes", "Hermes Agent", "hermes",
                listOf("Run the command where Hermes runs.", "Start a new session."),
                "https://hermesagent.com/docs/user-guide/features/mcp",
                command = "hermes mcp add opencoms --url $ADDRESS",
            ),
        )

        fun byId(id: String) = all.first { it.id == id }
    }
}

/** The paired computer, when it can open a vendor's page by itself. [note]: what didn't work there. */
internal class OnComputer(val name: String, val note: String?, val open: (vendor: String) -> Unit)

/** [address] asks the relay: false shows the address, true replaces it. */
@Composable
internal fun ReachScreen(r: Reach, address: suspend (Boolean) -> Result<String>, onBack: () -> Unit, onComputer: OnComputer? = null, open: (Context, String) -> Unit = ::openInBrowser) {
    val scope = rememberCoroutineScope()
    val context = LocalContext.current
    val onOpen = { url: String -> open(context, url) }
    // Not saved anywhere: it is asked for each time.
    var shown by remember { mutableStateOf<String?>(null) }
    var busy by remember { mutableStateOf(false) }
    var problem by remember { mutableStateOf<String?>(null) }
    var replacing by remember { mutableStateOf(false) }
    var copied by remember { mutableStateOf(false) }
    var sent by remember { mutableStateOf(false) }

    fun ask(renew: Boolean, inBrowser: Boolean = false) {
        if (busy) return
        busy = true
        problem = null
        copied = false
        replacing = false
        scope.launch {
            val got = address(renew)
            // After a failed replacement the old one may be gone already, so it isn't shown any more.
            if (!inBrowser) shown = got.getOrNull()
            else if (r.link != null) got.getOrNull()?.let { onOpen(r.link.replace(Reach.ADDRESS, Uri.encode(it))) }
            problem = got.exceptionOrNull()?.let { it.message ?: "That didn't work. Try again." }
            busy = false
        }
    }

    Page(onBack, title = r.name) {
        Spacer(Modifier.height(12.dp))
        Column(Modifier.fillMaxWidth(), horizontalAlignment = Alignment.CenterHorizontally) {
            AiBadge(Brands.of(r.brand), "idle", Modifier.size(88.dp))
            if (!r.tested) {
                Spacer(Modifier.height(12.dp))
                Pill("Not tested yet", Warn)
            }
            r.plan?.let {
                Spacer(Modifier.height(8.dp))
                Text(it, color = Muted, fontSize = 14.sp, textAlign = TextAlign.Center)
            }
        }
        Spacer(Modifier.height(20.dp))
        (r.steps + "Ask it: send me a test message with OpenComs.").forEachIndexed { i, step -> NumberedStep(i + 1, step) }
        Spacer(Modifier.height(16.dp))
        CardGroup {
            Column(Modifier.fillMaxWidth().padding(16.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                val url = shown
                val there: (@Composable () -> Unit)? = if (onComputer == null || r.page == null) null else ({
                    // Grok Bot's page is in its own app, which can't be opened from outside.
                    val does = if (r.page == "grok") "Copy" else "Open"
                    val label = if (sent) (if (r.page == "grok") "Copied on ${onComputer.name}" else "Opened on ${onComputer.name}") else "$does on ${onComputer.name}"
                    val tap = {
                        sent = true
                        onComputer.open(r.page)
                    }
                    if (r.link != null) QuietButton(label) { tap() } else BigButton(label) { tap() }
                    onComputer.note?.takeIf { sent }?.let {
                        Spacer(Modifier.height(8.dp))
                        Text(it, color = Warn, fontSize = 14.sp, lineHeight = 19.sp, textAlign = TextAlign.Center)
                    }
                    Spacer(Modifier.height(4.dp))
                })
                if (r.link != null && url == null) {
                    BigButton(if (busy) "One moment…" else "Connect", enabled = !busy) { ask(false, inBrowser = true) }
                    Spacer(Modifier.height(4.dp))
                    there?.invoke()
                    QuietButton("Show address") { ask(false) }
                } else if (url == null && there != null) {
                    there()
                    QuietButton("Show address") { ask(false) }
                } else if (url == null) {
                    BigButton(if (busy) "One moment…" else if (r.command != null) "Show command" else "Show address", enabled = !busy) { ask(false) }
                } else {
                    val text = r.command?.replace(Reach.ADDRESS, url) ?: url
                    Text(text, color = Ink, fontFamily = FontFamily.Monospace, fontSize = 14.sp, lineHeight = 20.sp, modifier = Modifier.fillMaxWidth())
                    Spacer(Modifier.height(16.dp))
                    BigButton(if (copied) "Copied" else "Copy", enabled = !busy) {
                        copyPrivately(context, text)
                        copied = true
                    }
                    Spacer(Modifier.height(4.dp))
                    if (!replacing) QuietButton("Replace address") { replacing = true }
                    else {
                        Spacer(Modifier.height(12.dp))
                        Text("Agents with the old address can't message you any more.", color = Warn, fontSize = 14.sp, lineHeight = 19.sp, textAlign = TextAlign.Center)
                        Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                            QuietButton("Cancel") { replacing = false }
                            QuietButton("Replace", Warn) { ask(true) }
                        }
                    }
                }
                problem?.let {
                    Spacer(Modifier.height(12.dp))
                    Text(it, color = Bad, fontSize = 14.sp, lineHeight = 19.sp, textAlign = TextAlign.Center)
                }
            }
        }
        Spacer(Modifier.height(12.dp))
        Text("Keep it private. Anyone who has it can message you.", color = Muted, fontSize = 14.sp, lineHeight = 19.sp, textAlign = TextAlign.Center, modifier = Modifier.fillMaxWidth())
        Column(Modifier.fillMaxWidth(), horizontalAlignment = Alignment.CenterHorizontally) {
            QuietButton("Help from ${Uri.parse(r.source).host}", Brand) { openUrl(context, r.source) }
        }
        Spacer(Modifier.height(24.dp))
    }
}

@Composable
private fun NumberedStep(n: Int, text: String) {
    Row(Modifier.fillMaxWidth().padding(vertical = 7.dp)) {
        Box(Modifier.size(26.dp).clip(CircleShape).background(Card), contentAlignment = Alignment.Center) {
            Text("$n", color = Brand, fontSize = 14.sp, fontWeight = FontWeight.SemiBold)
        }
        Spacer(Modifier.width(12.dp))
        Text(text, color = Ink, fontSize = 16.sp, lineHeight = 22.sp, modifier = Modifier.weight(1f).padding(top = 2.dp))
    }
}

/** Android then doesn't show it in the little preview after copying. */
private fun copyPrivately(context: Context, text: String) {
    val clip = ClipData.newPlainText("OpenComs", text)
    clip.description.extras = PersistableBundle().apply { putBoolean(SENSITIVE, true) }
    context.getSystemService(ClipboardManager::class.java).setPrimaryClip(clip)
}

/** ClipDescription.EXTRA_IS_SENSITIVE, which has a name only since Android 13. */
private const val SENSITIVE = "android.content.extra.IS_SENSITIVE"

/** The vendor's app would take its own links, and only its website has the form. */
private fun openInBrowser(context: Context, url: String) {
    val browser = Intent.makeMainSelectorActivity(Intent.ACTION_MAIN, Intent.CATEGORY_APP_BROWSER).setData(Uri.parse(url)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    runCatching { context.startActivity(browser) }.onFailure { openUrl(context, url) }
}
