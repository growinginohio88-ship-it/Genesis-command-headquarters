package com.genesisentertainment.plantrecon.monetization

import android.util.Base64
import com.android.billingclient.api.Purchase
import com.genesisentertainment.plantrecon.BuildConfig
import java.security.KeyFactory
import java.security.Signature
import java.security.spec.X509EncodedKeySpec
import org.json.JSONObject

/** Verifies the Play-signed purchase payload before a permanent entitlement is granted. */
internal object PurchaseSignatureVerifier {
    fun isValid(purchase: Purchase): Boolean {
        val encodedPublicKey = BuildConfig.PLAY_LICENSE_KEY.trim()
        if (encodedPublicKey.isEmpty() || purchase.originalJson.isBlank() ||
            purchase.signature.isBlank() || purchase.purchaseToken.isBlank()
        ) {
            return false
        }

        return runCatching {
            val payload = JSONObject(purchase.originalJson)
            if (payload.optString("packageName") != BuildConfig.APPLICATION_ID) return false
            val publicKeyBytes = Base64.decode(encodedPublicKey, Base64.DEFAULT)
            val publicKey = KeyFactory.getInstance("RSA")
                .generatePublic(X509EncodedKeySpec(publicKeyBytes))
            val verifier = Signature.getInstance("SHA1withRSA")
            verifier.initVerify(publicKey)
            verifier.update(purchase.originalJson.toByteArray(Charsets.UTF_8))
            verifier.verify(Base64.decode(purchase.signature, Base64.DEFAULT))
        }.getOrDefault(false)
    }
}
