package com.genesisentertainment.plantrecon.monetization

/**
 * Counts eligible online identifications in pairs. Going offline, entering Premium, or lacking
 * ad consent resets the sequence so no missed ad is saved for later.
 */
class EveryOtherIdentificationPolicy(initialCount: Int = 0) {
    var onlineSuccessesSinceLastAd: Int = initialCount.coerceIn(0, 1)
        private set

    fun onSuccessfulIdentification(
        isOnline: Boolean,
        isPremium: Boolean,
        canRequestAds: Boolean,
    ): Boolean {
        if (!isOnline || isPremium || !canRequestAds) {
            reset()
            return false
        }

        onlineSuccessesSinceLastAd += 1
        if (onlineSuccessesSinceLastAd < 2) return false

        reset()
        return true
    }

    fun reset() {
        onlineSuccessesSinceLastAd = 0
    }
}
