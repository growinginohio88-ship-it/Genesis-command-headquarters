package com.genesisentertainment.plantrecon.monetization

import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class EveryOtherIdentificationPolicyTest {
    @Test
    fun offersAnInterstitialOnEverySecondEligibleIdentification() {
        val policy = EveryOtherIdentificationPolicy()

        assertFalse(policy.onSuccessfulIdentification(isOnline = true, isPremium = false, canRequestAds = true))
        assertTrue(policy.onSuccessfulIdentification(isOnline = true, isPremium = false, canRequestAds = true))
        assertFalse(policy.onSuccessfulIdentification(isOnline = true, isPremium = false, canRequestAds = true))
        assertTrue(policy.onSuccessfulIdentification(isOnline = true, isPremium = false, canRequestAds = true))
    }

    @Test
    fun offlineIdentificationsDoNotQueueAnAdForLater() {
        val policy = EveryOtherIdentificationPolicy()

        assertFalse(policy.onSuccessfulIdentification(isOnline = true, isPremium = false, canRequestAds = true))
        assertFalse(policy.onSuccessfulIdentification(isOnline = false, isPremium = false, canRequestAds = true))
        assertFalse(policy.onSuccessfulIdentification(isOnline = true, isPremium = false, canRequestAds = true))
        assertTrue(policy.onSuccessfulIdentification(isOnline = true, isPremium = false, canRequestAds = true))
    }

    @Test
    fun premiumAndMissingConsentDoNotBuildAdCredit() {
        val policy = EveryOtherIdentificationPolicy()

        assertFalse(policy.onSuccessfulIdentification(isOnline = true, isPremium = true, canRequestAds = true))
        assertFalse(policy.onSuccessfulIdentification(isOnline = true, isPremium = false, canRequestAds = false))
        assertFalse(policy.onSuccessfulIdentification(isOnline = true, isPremium = false, canRequestAds = true))
        assertTrue(policy.onSuccessfulIdentification(isOnline = true, isPremium = false, canRequestAds = true))
    }
}
