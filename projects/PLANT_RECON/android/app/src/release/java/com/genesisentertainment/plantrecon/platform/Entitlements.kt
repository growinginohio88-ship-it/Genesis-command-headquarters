package com.genesisentertainment.plantrecon.platform

import android.content.Context
import com.genesisentertainment.plantrecon.policy.Entitlement
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow

/** Release builds: no purchase path in GF-001, so always FREE. Play Billing is a later work order. */
private object ReleaseEntitlementProvider : EntitlementProvider {
    override val entitlement: StateFlow<Entitlement> = MutableStateFlow(Entitlement.FREE)
    override val supportsDebugOverride: Boolean = false
    override fun setDebugPremium(enabled: Boolean) = Unit
}

@Suppress("UNUSED_PARAMETER")
fun createEntitlementProvider(context: Context): EntitlementProvider = ReleaseEntitlementProvider
