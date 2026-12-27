package dev.opencoms.ui

import android.Manifest
import android.annotation.SuppressLint
import android.content.Context
import android.content.pm.PackageManager
import android.location.Location
import android.location.LocationListener
import android.location.LocationManager
import android.location.LocationRequest
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.util.Log

/**
 * Notes where a recording is made: the first fix, then every move of [STEP_M] meters, at most once a minute.
 * The first may cost battery: without Wi-Fi or masts around only GPS knows it, and Android leaves GPS off unless asked.
 * With [exact] it looks on until it knows the building, also after a move. Without, only the general area is ever noted.
 */
class PlaceLog(private val context: Context, private val exact: () -> Boolean = { true }, private val onPlace: (lat: Double, lon: Double, accuracy: Float?, time: Long) -> Unit) {
    private val manager = context.getSystemService(LocationManager::class.java)
    private var last: Location? = null
    private var since = 0L
    private var searching = false
    private var precise = true
    private val main = Handler(Looper.getMainLooper())
    private val retry = Runnable { follow(old = false) }
    private val giveUp = Runnable { if (searching) thrifty() }

    private val listener = object : LocationListener {
        override fun onLocationChanged(l: Location) = note(l)
        // Older Androids call these, and crash without them.
        override fun onProviderEnabled(provider: String) {}
        override fun onProviderDisabled(provider: String) {}
        @Deprecated("Deprecated in Java")
        override fun onStatusChanged(provider: String?, status: Int, extras: Bundle?) {}
    }

    /** Never stands in the way of recording: without a place there is just none. */
    fun start() = follow(old = true)

    /** Not during a pause. After it, only a new measurement counts: it may have gone anywhere meanwhile. */
    fun pause(on: Boolean) = if (on) stop() else follow(old = false)

    @SuppressLint("MissingPermission")
    private fun follow(old: Boolean) {
        last = null
        since = SystemClock.elapsedRealtimeNanos() - if (old) FRESH_NS else 0
        if (!allowed(context)) return
        precise = exact() && exactAllowed(context)
        val from = providers()
        // Location is off in Android. The person may switch it on while this runs.
        if (from.isEmpty()) { main.postDelayed(retry, RETRY_MS); return }
        searching = true
        if (old) from.firstOrNull()?.let { runCatching { manager.getLastKnownLocation(it) }.getOrNull()?.let(::note) }
        if (searching) search(SEARCH_MS)
    }

    @SuppressLint("MissingPermission")
    private fun search(ms: Long) {
        stop()
        searching = true
        val from = providers()
        // Android 12's own mix has GPS in it. Before that, whichever answers first.
        if (Build.VERSION.SDK_INT >= 31 && from.firstOrNull() == LocationManager.FUSED_PROVIDER) ask(LocationManager.FUSED_PROVIDER) {
            val how = LocationRequest.Builder(FIRST_EVERY_MS).setQuality(if (precise) LocationRequest.QUALITY_HIGH_ACCURACY else LocationRequest.QUALITY_BALANCED_POWER_ACCURACY).build()
            manager.requestLocationUpdates(it, how, context.mainExecutor, listener)
        } else from.forEach { p -> ask(p) { manager.requestLocationUpdates(it, FIRST_EVERY_MS, 0f, listener, Looper.getMainLooper()) } }
        main.postDelayed(giveUp, ms)
    }

    /** Enough to follow someone around, without GPS all the time. */
    @SuppressLint("MissingPermission")
    private fun thrifty() {
        stop()
        providers().firstOrNull()?.let { p -> ask(p) { manager.requestLocationUpdates(it, EVERY_MS, STEP_M, listener, Looper.getMainLooper()) } }
    }

    private fun ask(provider: String, how: (String) -> Unit) {
        try { how(provider) } catch (e: Exception) { Log.w(RecorderCore.TAG, "can't ask $provider where it is", e) }
    }

    fun stop() {
        searching = false
        main.removeCallbacks(giveUp)
        main.removeCallbacks(retry)
        runCatching { manager.removeUpdates(listener) }
    }

    private fun note(l: Location) {
        // Android may begin with one that it still had from before.
        if (l.elapsedRealtimeNanos < since) return
        val was = last
        // A rough fix a street away isn't a move.
        val moved = was == null || was.distanceTo(l) >= maxOf(STEP_M, if (l.hasAccuracy()) l.accuracy else 0f)
        val closer = precise && searching && was != null && l.hasAccuracy() && (l.accuracy <= was.accuracy / 2 || close(l) && !close(was))
        if (moved || closer) {
            last = l
            if (precise) onPlace(l.latitude, l.longitude, if (l.hasAccuracy()) l.accuracy else null, l.time)
            else if (was == null || area(was) != area(l)) area(l).let { (lat, lon) -> onPlace(lat, lon, AREA_M + if (l.hasAccuracy()) l.accuracy else 0f, l.time) }
        }
        if (searching) { if (!precise || close(l)) thrifty() } else if (moved && precise && !close(l)) search(MOVED_MS)
    }

    /** Close enough to tell a building or a hall. */
    private fun close(l: Location) = l.hasAccuracy() && l.accuracy <= CLOSE_M

    /** The middle of a square of about 2 km. Google calls 3 square kilometers or more approximate. */
    private fun area(l: Location): Pair<Double, Double> {
        val lat = Math.round(l.latitude / AREA) * AREA
        // Lines of longitude come closer towards the poles.
        val step = AREA / Math.cos(Math.toRadians(lat)).coerceAtLeast(0.05)
        fun tidy(d: Double) = Math.round(d * 10_000) / 10_000.0
        return tidy(lat) to tidy(Math.round(l.longitude / step) * step)
    }

    /** Those that exist and are on, the one that saves the most battery first. */
    private fun providers(): List<String> =
        listOfNotNull(LocationManager.FUSED_PROVIDER.takeIf { Build.VERSION.SDK_INT >= 31 }, LocationManager.NETWORK_PROVIDER, LocationManager.GPS_PROVIDER)
            .filter { it in manager.allProviders && manager.isProviderEnabled(it) }
            // The general area is not worth GPS, unless nothing else knows it.
            .let { all -> if (precise) all else (all - LocationManager.GPS_PROVIDER).ifEmpty { all } }

    companion object {
        /** Google Play wants this said, on phone and watch, right before Android asks. */
        const val WHY = "OpenComs notes your location while you record, even when the app is closed or not in use, to show where a recording was made."

        /** Android wants both asked together. The person may give only the rough one. */
        val PERMISSIONS = listOf(Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION)
        fun permissions(exact: Boolean) = if (exact) PERMISSIONS else listOf(Manifest.permission.ACCESS_COARSE_LOCATION)
        /** False in a build whose manifest goes without the exact location. */
        fun exactOffered(context: Context) = context.packageManager.getPackageInfo(context.packageName, PackageManager.GET_PERMISSIONS).requestedPermissions.orEmpty().contains(Manifest.permission.ACCESS_FINE_LOCATION)
        fun exactAllowed(context: Context) = context.checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED
        fun allowed(context: Context) = PERMISSIONS.any { context.checkSelfPermission(it) == PackageManager.PERMISSION_GRANTED }

        private const val FIRST_EVERY_MS = 1_000L
        private const val RETRY_MS = 30_000L
        /** indoors GPS may never find anything */
        private const val SEARCH_MS = 120_000L
        /** after every move, so not for long */
        private const val MOVED_MS = 30_000L
        private const val CLOSE_M = 30f
        /** degrees */
        private const val AREA = 0.02
        private const val AREA_M = 1_600f
        private const val EVERY_MS = 60_000L
        private const val STEP_M = 50f
        private const val FRESH_NS = 120_000_000_000L
    }
}
