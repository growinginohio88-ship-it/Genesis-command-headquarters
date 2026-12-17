package com.genesisentertainment.plantrecon.policy

import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class FeaturePolicyTest {
    private val free = Entitlement.FREE
    private val premium = Entitlement(true, EntitlementSource.DEBUG_OVERRIDE)

    @Test fun coreFeaturesAreNeverGated() {
        for (f in Feature.entries.filter { it.core }) {
            assertTrue("$f must be free", FeaturePolicy.isAllowed(f, free))
        }
        val coreNames = Feature.entries.filter { it.core }.map { it.name }.toSet()
        assertTrue(coreNames.containsAll(listOf("IDENTIFY", "DEEP_SCAN", "ENCYCLOPEDIA", "SAFETY_INFORMATION", "PLANT_DOCTOR")))
    }

    @Test fun journalRequiresPremium() {
        assertFalse(FeaturePolicy.isAllowed(Feature.JOURNAL, free))
        assertTrue(FeaturePolicy.isAllowed(Feature.JOURNAL, premium))
    }

    @Test fun adsFailClosedOfflineAndForPremium() {
        assertFalse(FeaturePolicy.shouldRequestAd(free, adsIntegrated = true, online = false))
        assertFalse(FeaturePolicy.shouldRequestAd(premium, adsIntegrated = true, online = true))
        assertFalse(FeaturePolicy.shouldRequestAd(free, adsIntegrated = false, online = true))
        assertTrue(FeaturePolicy.shouldRequestAd(free, adsIntegrated = true, online = true))
    }
}
