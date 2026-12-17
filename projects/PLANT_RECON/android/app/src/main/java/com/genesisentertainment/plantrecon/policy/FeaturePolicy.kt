package com.genesisentertainment.plantrecon.policy

/** Pure product policy (no Android imports) so it is unit-testable on the JVM. */
enum class Feature(val core: Boolean) {
    IDENTIFY(true),
    DEEP_SCAN(true),
    ENCYCLOPEDIA(true),
    SAFETY_INFORMATION(true),
    PLANT_DOCTOR(true),
    JOURNAL(false),
    AD_FREE(false),
}

enum class EntitlementSource { NONE, DEBUG_OVERRIDE, PLAY_VERIFIED_CACHED }

data class Entitlement(val premium: Boolean, val source: EntitlementSource) {
    companion object {
        val FREE = Entitlement(false, EntitlementSource.NONE)
    }
}

object FeaturePolicy {
    /** Core botanical features are free and unlimited; only journal and ad removal are premium. */
    fun isAllowed(feature: Feature, entitlement: Entitlement): Boolean = feature.core || entitlement.premium

    /** Ads only for free users, only when an ad SDK exists and the device is online. Offline = no ads. */
    fun shouldRequestAd(entitlement: Entitlement, adsIntegrated: Boolean, online: Boolean): Boolean =
        adsIntegrated && online && !entitlement.premium
}
