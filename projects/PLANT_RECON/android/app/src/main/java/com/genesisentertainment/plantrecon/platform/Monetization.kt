package com.genesisentertainment.plantrecon.platform

import com.genesisentertainment.plantrecon.policy.Entitlement
import kotlinx.coroutines.flow.StateFlow

/**
 * Premium entitlement boundary. Debug builds use a clearly labelled local override; release builds
 * report FREE until Play Billing verification (purchase, restore, offline cache of the verified
 * result) is implemented in a later work order. Core botanical features never consult this.
 */
interface EntitlementProvider {
    val entitlement: StateFlow<Entitlement>
    /** True only in debug builds. */
    val supportsDebugOverride: Boolean
    fun setDebugPremium(enabled: Boolean)
}

/**
 * Advertising boundary. GF-001 integrates no ad SDK. Contract for later work orders: ads may only
 * receive non-botanical context (no photos, location, searches or diagnostics), must fail closed
 * when offline, and must never block or delay a scan.
 */
interface AdsGateway {
    val enabled: Boolean
}

object NoAds : AdsGateway {
    override val enabled: Boolean = false
}
