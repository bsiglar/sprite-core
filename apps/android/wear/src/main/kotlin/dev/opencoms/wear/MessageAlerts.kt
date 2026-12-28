package dev.opencoms.wear

import android.app.NotificationManager
import android.content.Context
import android.media.AudioManager
import android.os.BatteryManager
import dev.opencoms.ui.Log
import com.google.android.gms.wearable.DataClient
import com.google.android.gms.wearable.DataEvent
import com.google.android.gms.wearable.DataItem
import com.google.android.gms.wearable.DataMapItem
import com.google.android.gms.wearable.Wearable
import dev.opencoms.protocol.AlertWire
import dev.opencoms.protocol.Alerts
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.launch
import kotlinx.coroutines.tasks.await

/** What the person chose on the phone for new messages, and whether the watch may make itself heard at all. */
internal class MessageAlerts(private val context: Context, scope: CoroutineScope) {
    private val prefs = context.getSharedPreferences("opencoms_alerts", Context.MODE_PRIVATE)

    /** One of [Alerts]. Saved, because a message may be what starts the app. */
    @Volatile var how: String = Alerts.of(prefs.getString(AlertWire.KEY, null))
        internal set(new) {
            field = new
            prefs.edit().putString(AlertWire.KEY, new).apply()
        }

    private val onData = DataClient.OnDataChangedListener { events -> events.filter { it.type == DataEvent.TYPE_CHANGED }.forEach { read(it.dataItem) } }

    init {
        val data = Wearable.getDataClient(context)
        data.addListener(onData)
        scope.launch {
            try {
                val items = data.dataItems.await()
                items.forEach(::read)
                items.release()
            } catch (e: Exception) {
                Log.w(WatchHub.TAG, "can't read what to do with messages", e)
            }
        }
    }

    private fun read(item: DataItem) {
        if (item.uri.path == AlertWire.PATH) how = Alerts.of(DataMapItem.fromDataItem(item).dataMap.getString(AlertWire.KEY))
    }

    /** Do Not Disturb (also as part of bedtime or theater mode), or muted. It wins over every choice. */
    val quiet: Boolean
        get() = context.getSystemService(NotificationManager::class.java).currentInterruptionFilter > NotificationManager.INTERRUPTION_FILTER_ALL ||
            context.getSystemService(AudioManager::class.java).ringerMode == AudioManager.RINGER_MODE_SILENT

    /** Most likely off the wrist, with nobody there to hear it. */
    val charging: Boolean get() = context.getSystemService(BatteryManager::class.java).isCharging
}
