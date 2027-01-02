package com.genesisentertainment.plantrecon.monetization

import android.util.Base64
import com.android.billingclient.api.Purchase
import com.genesisentertainment.plantrecon.BuildConfig
import java.security.KeyFactory
import java.security.Signature
import java.security.spec.X509EncodedKeySpec
import org.json.JSONObject

/**
 * Verifies the Play-signed purchase payload before a permanent entitlement is granted or cached.
 * The signed JSON and signature are retained so the entitlement can be checked again offline;
 * a plain editable SharedPreferences boolean is never sufficient to unlock Premium.
 */
internal object PurchaseSignatureVerifier {
    fun isValid(purchase: Purchase): Boolean =
        isValidPayload(
            originalJson = purchase.originalJson,
            signature = purchase.signature,
            expectedProductId = PremiumManager.PRODUCT_ID,
            purchaseProducts = purchase.productsList.map { it.productId },
        )

    fun isValidCached(originalJson: String, signature: String, expectedProductId: String): Boolean =
        isValidPayload(
            originalJson = originalJson,
            signature = signature,
            expectedProductId = expectedProductId,
            purchaseProducts = listOf(expectedProductId),
        )

    private fun isValidPayload(
        originalJson: String,
        signature: String,
        expectedProductId: String,
        purchaseProducts: List<String>,
    ): Boolean {
        val encodedPublicKey = BuildConfig.PLAY_LICENSE_KEY.trim()
        if (encodedPublicKey.isEmpty() || originalJson.isBlank() || signature.isBlank() ||
            expectedProductId.isBlank() || expectedProductId !in purchaseProducts
        ) {
            return false
        }

        return runCatching {
            val payload = JSONObject(originalJson)
            if (payload.optString("packageName") != BuildConfig.APPLICATION_ID) return false
            // Google Play purchaseState 0 means PURCHASED; reject signed pending/cancelled
            // payloads even if a local cache is manually edited.
            if (payload.optInt("purchaseState", -1) != 0) return false
            if (payload.optString("purchaseToken").isBlank()) return false

            val signedProducts = mutableSetOf<String>()
            payload.optString("productId").takeIf { it.isNotBlank() }?.let(signedProducts::add)
            payload.optJSONArray("productIds")?.let { products ->
                for (index in 0 until products.length()) {
                    products.optString(index).takeIf { it.isNotBlank() }?.let(signedProducts::add)
                }
            }
            if (expectedProductId !in signedProducts) return false

            val publicKeyBytes = Base64.decode(encodedPublicKey, Base64.DEFAULT)
            val publicKey = KeyFactory.getInstance("RSA")
                .generatePublic(X509EncodedKeySpec(publicKeyBytes))
            val verifier = Signature.getInstance("SHA1withRSA")
            verifier.initVerify(publicKey)
            verifier.update(originalJson.toByteArray(Charsets.UTF_8))
            verifier.verify(Base64.decode(signature, Base64.DEFAULT))
        }.getOrDefault(false)
    }
}
