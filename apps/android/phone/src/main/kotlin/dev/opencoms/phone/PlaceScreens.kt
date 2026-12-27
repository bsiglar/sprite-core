package dev.opencoms.phone

import android.Manifest
import android.app.Activity
import android.content.Intent
import android.net.Uri
import android.provider.Settings
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import dev.opencoms.ui.PlaceLog

/** Off until the person wants it, and only then Android asks. The watch asks for itself at its next recording. */
@Composable
internal fun PlacesRow(center: RecorderCenter, onOpen: () -> Unit) {
    val on by center.places.collectAsStateWithLifecycle()
    val exact by center.exactPlaces.collectAsStateWithLifecycle()
    val context = LocalContext.current
    fun flip(to: Boolean) { if (to && !PlaceLog.allowed(context)) onOpen() else center.turnPlaces(to) }
    val detail = if (!on) "Notes where you record" else if (exact && PlaceLog.exactAllowed(context)) "Exact place" else "General area"
    ListRow("Location", detail, onClick = onOpen, leading = { Icon(Glyph.PIN, Ink, 26.dp) }) { OnOff(on, ::flip) }
}

/** Says what for before Android asks, and lets the person choose how closely. The same choice counts for the watch. */
@Composable
internal fun PlacesSetup(center: RecorderCenter, onDone: () -> Unit) {
    val context = LocalContext.current
    val on by center.places.collectAsStateWithLifecycle()
    val wish by center.exactPlaces.collectAsStateWithLifecycle()
    /** what Android gave less of than was asked for */
    var short by remember { mutableStateOf<String?>(null) }
    /** refused for good: Android doesn't ask again, only its settings help */
    var blocked by remember { mutableStateOf(false) }
    var wanted by remember { mutableStateOf(true) }
    fun refused(p: String) = (context as? Activity)?.shouldShowRequestPermissionRationale(p) == false
    val ask = rememberLauncherForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) {
        val any = PlaceLog.allowed(context)
        val exact = PlaceLog.exactAllowed(context)
        // Android's own question offers the general area too, and whoever took that meant it.
        center.setPlaces(any, wanted && exact)
        blocked = if (wanted) !exact && refused(Manifest.permission.ACCESS_FINE_LOCATION) else !any && refused(Manifest.permission.ACCESS_COARSE_LOCATION)
        short = if (!any) "Android doesn't let OpenComs see your location." else if (wanted && !exact) "Android only allows the general area." else null
        if (short == null) onDone()
    }
    fun choose(exact: Boolean) {
        wanted = exact
        if (if (exact) PlaceLog.exactAllowed(context) else PlaceLog.allowed(context)) {
            center.setPlaces(true, exact)
            onDone()
        } else ask.launch(PlaceLog.permissions(exact).toTypedArray())
    }
    BackHandler(onBack = onDone)
    Page(onDone, title = "Location", bottom = {
        if (blocked) BigButton("Open Android settings") {
            runCatching { context.startActivity(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", context.packageName, null))) }
            onDone()
        }
        QuietButton(if (on) "Turn off" else "Not now") { if (on) center.turnPlaces(false); onDone() }
    }) {
        Spacer(Modifier.height(32.dp))
        Box(Modifier.fillMaxWidth(), contentAlignment = Alignment.Center) { Icon(Glyph.PIN, Brand, 72.dp) }
        Spacer(Modifier.height(20.dp))
        Heading("Where it was said", "${PlaceLog.WHY} It stays on your phone unless you share it or ask an agent about the recording.")
        Spacer(Modifier.height(24.dp))
        CardGroup {
            val exactNow = wish && PlaceLog.exactAllowed(context)
            if (remember { PlaceLog.exactOffered(context) }) {
                ListRow("Exact place", "Such as the building you're in", onClick = { choose(true) }, leading = { Icon(Glyph.PIN, Ink, 24.dp) }) { RowStatus(on && exactNow) }
                RowDivider()
            }
            ListRow("General area", "Only which part of town", onClick = { choose(false) }, leading = { Icon(Glyph.PIN, Muted, 24.dp) }) { RowStatus(on && !exactNow) }
        }
        short?.let { Text(it, color = Warn, fontSize = 15.sp, lineHeight = 21.sp, textAlign = TextAlign.Center, modifier = Modifier.fillMaxWidth().padding(top = 16.dp)) }
        Spacer(Modifier.height(24.dp))
    }
}
