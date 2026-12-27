package com.genesisentertainment.plantrecon.monetization

import org.junit.Assert.assertFalse
import org.junit.Test

class PurchaseSignatureVerifierTest {
    @Test
    fun refusesToUnlockFromAnUnverifiedLocalCache() {
        // CI deliberately has no Play license key. A local Premium flag or plausible JSON
        // must never grant access until the signed purchase can be verified.
        val payload = """{"packageName":"com.genesisentertainment.plantrecon","productId":"plant_recon_premium","purchaseToken":"fake-token"}"""

        assertFalse(
            PurchaseSignatureVerifier.isValidCached(
                originalJson = payload,
                signature = "not-a-real-signature",
                expectedProductId = PremiumManager.PRODUCT_ID,
            ),
        )
    }

    @Test
    fun refusesEmptyOrIncompleteCachedPurchaseData() {
        assertFalse(
            PurchaseSignatureVerifier.isValidCached(
                originalJson = "",
                signature = "",
                expectedProductId = PremiumManager.PRODUCT_ID,
            ),
        )
    }
}
