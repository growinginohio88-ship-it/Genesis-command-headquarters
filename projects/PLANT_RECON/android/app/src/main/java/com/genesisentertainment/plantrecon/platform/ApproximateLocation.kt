package com.genesisentertainment.plantrecon.platform

import android.Manifest
import android.annotation.SuppressLint
import android.content.Context
import android.content.pm.PackageManager
import android.location.Location
import android.location.LocationManager
import android.os.Build
import android.os.CancellationSignal
import androidx.core.content.ContextCompat
import com.genesisentertainment.botanical.recognition.GeoPoint
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlinx.coroutines.withTimeoutOrNull
import kotlin.coroutines.resume

/**
 * Optional, user-approved approximate location for the offline presence prior. Coarse permission only,
 * one-shot, never in the background, never stored or transmitted. Coordinates are rounded to 0.1 degree
 * before use.
 */
class ApproximateLocation(private val context: Context) {
    fun permitted(): Boolean =
        ContextCompat.checkSelfPermission(context, Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED

    // Permission is checked before access and again protected against revocation during a provider call.
    @SuppressLint("MissingPermission")
    suspend fun current(): GeoPoint? {
        if (!permitted()) return null
        val manager = context.getSystemService(Context.LOCATION_SERVICE) as? LocationManager ?: return null
        val providers = listOf(LocationManager.NETWORK_PROVIDER, LocationManager.GPS_PROVIDER, LocationManager.PASSIVE_PROVIDER)
        val now = System.currentTimeMillis()
        val maxAgeMs = 6L * 60 * 60 * 1000
        val recent = providers.mapNotNull { provider -> safe { manager.getLastKnownLocation(provider) } }
            .filter { location ->
                val age = now - location.time
                age in 0..maxAgeMs && location.isValidCoordinate()
            }
            .maxByOrNull { it.time }
        val location = recent ?: fresh(manager)
        return location?.toGeoPoint()
    }

    @SuppressLint("MissingPermission")
    private suspend fun fresh(manager: LocationManager): Location? {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.R) return null
        for (provider in listOf(LocationManager.NETWORK_PROVIDER, LocationManager.GPS_PROVIDER)) {
            if (safe { manager.isProviderEnabled(provider) } != true) continue
            val result = withTimeoutOrNull(8_000) {
                suspendCancellableCoroutine<Location?> { continuation ->
                    val cancellation = CancellationSignal()
                    continuation.invokeOnCancellation { cancellation.cancel() }
                    try {
                        manager.getCurrentLocation(provider, cancellation, ContextCompat.getMainExecutor(context)) { location ->
                            if (continuation.isActive) runCatching { continuation.resume(location) }
                        }
                    } catch (_: SecurityException) {
                        if (continuation.isActive) continuation.resume(null)
                    } catch (_: IllegalArgumentException) {
                        if (continuation.isActive) continuation.resume(null)
                    }
                }
            }
            if (result != null && result.isValidCoordinate()) return result
        }
        return null
    }

    private fun Location.isValidCoordinate(): Boolean =
        latitude.isFinite() && longitude.isFinite() &&
            latitude in -90.0..90.0 && longitude in -180.0..180.0

    private fun Location.toGeoPoint(): GeoPoint? {
        if (!isValidCoordinate()) return null
        return GeoPoint(round1(latitude), round1(longitude))
    }

    private inline fun <T> safe(block: () -> T): T? =
        try {
            block()
        } catch (_: SecurityException) {
            null
        } catch (_: IllegalArgumentException) {
            null
        }

    private fun round1(value: Double) = Math.round(value * 10.0) / 10.0
}
