package dev.opencoms.ui

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.provider.AlarmClock
import android.util.Log
import dev.opencoms.protocol.AnswerButton

/** What a tap on a button in an answer opens. A reply opens nothing: it's sent. */
fun AnswerButton.intent(): Intent? = when (this) {
    is AnswerButton.Reply -> null
    is AnswerButton.Timer -> Intent(AlarmClock.ACTION_SET_TIMER).putExtra(AlarmClock.EXTRA_LENGTH, seconds).putExtra(AlarmClock.EXTRA_MESSAGE, label).putExtra(AlarmClock.EXTRA_SKIP_UI, false)
    // the dialer with the number in it: calling takes one more tap there
    is AnswerButton.Call -> Intent(Intent.ACTION_DIAL, Uri.parse("tel:" + number.replace(" ", "")))
    is AnswerButton.Place -> Intent(Intent.ACTION_VIEW, Uri.parse("geo:0,0?q=" + Uri.encode(place)))
}?.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)

/** False when no app here can do it. */
fun AnswerButton.open(context: Context): Boolean {
    val intent = intent() ?: return false
    return try {
        context.startActivity(intent)
        true
    } catch (e: Exception) {
        Log.w("OpenComs", "no app for this button", e)
        false
    }
}
