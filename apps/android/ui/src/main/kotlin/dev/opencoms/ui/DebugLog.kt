package dev.opencoms.ui

import android.annotation.TargetApi
import android.app.ActivityManager
import android.app.ApplicationExitInfo
import android.content.Context
import android.content.SharedPreferences
import android.os.BatteryManager
import android.os.Build
import dev.opencoms.protocol.LogBook
import java.io.File
import java.util.concurrent.Executors
import java.util.concurrent.TimeUnit

/**
 * Android's log, and the debug log ([DebugLog]) while that is on. Use this one everywhere. Never what someone said or
 * wrote, never a key: how many characters, how many ms, and what an error said.
 */
object Log {
    /** Only for a cable: too much of it for the debug log. */
    fun d(tag: String, text: String) { android.util.Log.d(tag, text) }

    fun i(tag: String, text: String, e: Throwable? = null) {
        android.util.Log.i(tag, text, e)
        DebugLog.keep('I', tag, text, e)
    }

    fun w(tag: String, text: String, e: Throwable? = null) {
        android.util.Log.w(tag, text, e)
        DebugLog.keep('W', tag, text, e)
    }
}

/**
 * Off until the person switches it on in the phone app, then a small file on each device that outlives the app.
 * Nothing sends it by itself.
 */
object DebugLog {
    private const val TAG = "OpenComsDebug"
    private const val ON = "on"
    private const val SEEN = "exits_seen"
    private const val MOST_LINES = 40

    // Off the caller's thread: some of what is logged happens while drawing.
    private val writer = Executors.newSingleThreadExecutor { Thread(it, "debug-log").apply { isDaemon = true } }
    @Volatile private var book: LogBook? = null
    private var prefs: SharedPreferences? = null

    @Volatile var on = false
        private set

    /** As early as possible in the app's life. */
    fun start(context: Context) {
        book = LogBook(File(context.filesDir, "debug"))
        prefs = context.getSharedPreferences("opencoms_debug", Context.MODE_PRIVATE).also { on = it.getBoolean(ON, false) }
        val before = Thread.getDefaultUncaughtExceptionHandler()
        Thread.setDefaultUncaughtExceptionHandler { thread, e ->
            keep('E', TAG, "crashed in ${thread.name}", e)
            settle(1_000)
            before?.uncaughtException(thread, e)
        }
        if (on) hello(context)
    }

    val isEmpty: Boolean get() = book?.isEmpty != false

    fun turn(context: Context, now: Boolean) {
        if (now == on) return
        if (!now) Log.i(TAG, "switched off")
        on = now
        prefs?.edit()?.putBoolean(ON, now)?.apply()
        if (now) hello(context)
    }

    fun keep(level: Char, tag: String, text: String, e: Throwable? = null) {
        if (!on) return
        val book = book ?: return
        val time = System.currentTimeMillis()
        // Android's own way to print an error leaves out "no internet", which matters most here.
        writer.execute { book.add(level, tag, if (e == null) text else "$text\n${e.stackTraceToString().lineSequence().take(MOST_LINES).joinToString("\n")}", time) }
    }

    /** Everything so far. Reads the disk. */
    fun read(): String {
        settle()
        return book?.read().orEmpty()
    }

    fun clear() {
        settle()
        book?.clear()
    }

    /** Waits until all of it is on the disk, but not forever. */
    private fun settle(ms: Long = 5_000) { runCatching { writer.submit {}.get(ms, TimeUnit.MILLISECONDS) } }

    /** Percent. */
    fun battery(context: Context): Int = context.getSystemService(BatteryManager::class.java)?.getIntProperty(BatteryManager.BATTERY_PROPERTY_CAPACITY) ?: -1

    fun device(context: Context): String {
        val version = runCatching { context.packageManager.getPackageInfo(context.packageName, 0).versionName }.getOrNull()
        return "${Build.MANUFACTURER} ${Build.MODEL}, Android ${Build.VERSION.RELEASE}, OpenComs $version"
    }

    private fun hello(context: Context) {
        Log.i(TAG, "started: ${device(context)}, battery ${battery(context)}%")
        if (Build.VERSION.SDK_INT >= 30) runCatching { exits(context) }
    }

    /** Why the app was closed before: Android ends it without a word to the app itself. */
    @TargetApi(30)
    private fun exits(context: Context) {
        val p = prefs ?: return
        val seen = p.getLong(SEEN, 0)
        val new = context.getSystemService(ActivityManager::class.java).getHistoricalProcessExitReasons(null, 0, 5).filter { it.timestamp > seen }
        for (x in new) book?.let { b ->
            val text = "the app was closed: ${why(x.reason)}${x.description?.let { ", $it" }.orEmpty()}"
            writer.execute { b.add('W', TAG, text, x.timestamp) }
        }
        new.maxOfOrNull { it.timestamp }?.let { p.edit().putLong(SEEN, it).apply() }
    }

    @TargetApi(30)
    private fun why(reason: Int) = when (reason) {
        ApplicationExitInfo.REASON_LOW_MEMORY -> "low memory"
        ApplicationExitInfo.REASON_CRASH, ApplicationExitInfo.REASON_CRASH_NATIVE -> "crash"
        ApplicationExitInfo.REASON_ANR -> "not responding"
        ApplicationExitInfo.REASON_EXCESSIVE_RESOURCE_USAGE -> "used too much battery or processor"
        ApplicationExitInfo.REASON_USER_REQUESTED, ApplicationExitInfo.REASON_USER_STOPPED -> "by the person or an update"
        ApplicationExitInfo.REASON_SIGNALED -> "ended by Android"
        else -> "reason $reason"
    }
}
