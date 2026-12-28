package dev.opencoms.phone

import android.content.Context
import dev.opencoms.ui.Log
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.google.android.gms.wearable.PutDataMapRequest
import com.google.android.gms.wearable.Wearable
import dev.opencoms.protocol.AlertWire
import dev.opencoms.protocol.Alerts
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import kotlinx.coroutines.tasks.await

/** What the watch does with a new message, one choice for all agents. */
class WatchAlerts(private val context: Context, private val scope: CoroutineScope) {
    private val prefs = context.getSharedPreferences("opencoms_watch_alerts", Context.MODE_PRIVATE)

    private val _how = MutableStateFlow(Alerts.of(prefs.getString(AlertWire.KEY, null)))
    val how: StateFlow<String> = _how.asStateFlow()

    fun choose(new: String) {
        prefs.edit().putString(AlertWire.KEY, new).apply()
        _how.value = new
        scope.launch {
            try {
                val req = PutDataMapRequest.create(AlertWire.PATH)
                req.dataMap.putString(AlertWire.KEY, new)
                Wearable.getDataClient(context).putDataItem(req.asPutDataRequest().setUrgent()).await()
            } catch (e: Exception) {
                Log.w("OpenComsAlerts", "can't tell the watch what to do with messages", e)
            }
        }
    }
}

@Composable
internal fun WatchAlertChoices(alerts: WatchAlerts) {
    val how by alerts.how.collectAsStateWithLifecycle()
    SectionLabel("New message on your watch")
    CardGroup {
        Alerts.all.forEachIndexed { i, a ->
            if (i > 0) RowDivider()
            val (title, detail) = when (a) {
                Alerts.SPEAK -> "Buzz, then speak" to "Even if you don't look. Good for driving."
                Alerts.BUZZ -> "Buzz only" to "Silent until you tap it. Good for meetings."
                else -> "Buzz, then speak when I look" to "Three buzzes, then it waits for you."
            }
            ListRow(title, detail, onClick = { alerts.choose(a) }, leading = { Tick(a == how) }) {}
        }
    }
    Note("Do Not Disturb on the watch keeps all of them quiet")
}
