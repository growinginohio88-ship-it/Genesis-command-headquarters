package com.genesisentertainment.plantrecon.platform

import android.content.Context
import com.genesisentertainment.plantrecon.policy.Entitlement
import com.genesisentertainment.plantrecon.policy.EntitlementSource
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow

/** DEBUG ONLY: lets testers toggle premium locally. Not compiled into release builds. */
private class DebugEntitlementProvider(context: Context) : EntitlementProvider {
    private val prefs = context.getSharedPreferences("debug_entitlement", Context.MODE_PRIVATE)
    private val state = MutableStateFlow(current())

    private fun current() = if (prefs.getBoolean("premium", false)) {
        Entitlement(premium = true, source = EntitlementSource.DEBUG_OVERRIDE)
    } else {
        Entitlement.FREE
    }

    override val entitlement: StateFlow<Entitlement> = state
    override val supportsDebugOverride: Boolean = true

    override fun setDebugPremium(enabled: Boolean) {
        prefs.edit().putBoolean("premium", enabled).apply()
        state.value = current()
    }
}

fun createEntitlementProvider(context: Context): EntitlementProvider = DebugEntitlementProvider(context)
