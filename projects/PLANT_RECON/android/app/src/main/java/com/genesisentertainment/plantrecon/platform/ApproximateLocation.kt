package com.genesisentertainment.plantrecon.platform

import android.Manifest
import android.annotation.SuppressLint
import android.content.Context
import android.content.pm.PackageManager
import android.location.Location
import android.location.LocationManager
import android.os.Build
import androidx.core.content.ContextCompat
import com.genesisentertainment.botanical.recognition.GeoPoint
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlinx.coroutines.withTimeoutOrNull
import kotlin.coroutines.resume

/**
 * Optional, user-approved approximate location for the offline presence prior. Coarse permission only,
 * one-shot, never in the background, never stored or transmitted. Works without signal when the device
 * has a recent satellite fix. Coordinates are rounded to 0.1 degree before use.
 */
class ApproximateLocation(private val context: Context) {
    fun permitted(): Boolean =
        ContextCompat.checkSelfPermission(context, Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED

    // permitted() is checked first and every call catches SecurityException (permission revoked mid-call).
    @SuppressLint("MissingPermission")
    suspend fun current(): GeoPoint? {
        if (!permitted()) return null
        val lm = context.getSystemService(Context.LOCATION_SERVICE) as? LocationManager ?: return null
        val providers = listOf(LocationManager.NETWORK_PROVIDER, LocationManager.GPS_PROVIDER, LocationManager.PASSIVE_PROVIDER)
        val maxAgeMs = 6L * 60 * 60 * 1000
        val now = System.currentTimeMillis()
        val recent = providers.mapNotNull { p -> safe { lm.getLastKnownLocation(p) } }
            .filter { now - it.time < maxAgeMs }
            .maxByOrNull { it.time }
        val loc = recent ?: fresh(lm)
        return loc?.let { GeoPoint(round1(it.latitude), round1(it.longitude)) }
    }

    @SuppressLint("MissingPermission")
    private suspend fun fresh(lm: LocationManager): Location? {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.R) return null
        for (p in listOf(LocationManager.NETWORK_PROVIDER, LocationManager.GPS_PROVIDER)) {
            if (safe { lm.isProviderEnabled(p) } != true) continue
            val got = withTimeoutOrNull(8_000) {
                suspendCancellableCoroutine<Location?> { cont ->
                    try {
                        lm.getCurrentLocation(p, null, ContextCompat.getMainExecutor(context)) { cont.resume(it) }
                    } catch (_: SecurityException) {
                        cont.resume(null)
                    } catch (_: IllegalArgumentException) {
                        cont.resume(null)
                    }
                }
            }
            if (got != null) return got
        }
        return null
    }

    private inline fun <T> safe(block: () -> T): T? = try { block() } catch (_: SecurityException) { null } catch (_: IllegalArgumentException) { null }

    private fun round1(v: Double) = Math.round(v * 10.0) / 10.0
}
