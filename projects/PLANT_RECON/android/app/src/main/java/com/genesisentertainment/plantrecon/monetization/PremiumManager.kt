package com.genesisentertainment.plantrecon.monetization

import android.app.Activity
import android.content.Context
import android.content.Intent
import com.android.billingclient.api.AcknowledgePurchaseParams
import com.android.billingclient.api.BillingClient
import com.android.billingclient.api.BillingClientStateListener
import com.android.billingclient.api.BillingFlowParams
import com.android.billingclient.api.BillingResult
import com.android.billingclient.api.PendingPurchasesParams
import com.android.billingclient.api.ProductDetails
import com.android.billingclient.api.Purchase
import com.android.billingclient.api.QueryProductDetailsParams
import com.android.billingclient.api.QueryPurchasesParams
import com.android.billingclient.api.PurchasesUpdatedListener
import com.genesisentertainment.plantrecon.BuildConfig
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow

/**
 * Owns the permanent Google Play entitlement. A cached purchase keeps Premium usable offline;
 * a successful Play query refreshes ownership and can revoke a refunded/reversed entitlement.
 */
class PremiumManager(context: Context, private val network: NetworkMonitor) {
    private val app = context.applicationContext
    private val preferences = app.getSharedPreferences("plant_recon_premium", Context.MODE_PRIVATE)

    // Never trust a locally stored Premium boolean by itself. Re-verify the Play-signed
    // purchase payload on every launch so the offline entitlement cache cannot be toggled
    // simply by editing SharedPreferences.
    private val _isPremium = MutableStateFlow(
        preferences.getBoolean(KEY_PREMIUM, false) &&
            PurchaseSignatureVerifier.isValidCached(
                originalJson = preferences.getString(KEY_PURCHASE_JSON, "").orEmpty(),
                signature = preferences.getString(KEY_PURCHASE_SIGNATURE, "").orEmpty(),
                expectedProductId = PRODUCT_ID,
            ),
    )
    val isPremium = _isPremium.asStateFlow()

    private val _price = MutableStateFlow<String?>(null)
    val price = _price.asStateFlow()

    private val _productAvailable = MutableStateFlow(false)
    val productAvailable = _productAvailable.asStateFlow()

    private val _isBusy = MutableStateFlow(false)
    val isBusy = _isBusy.asStateFlow()

    private val _message = MutableStateFlow<String?>(null)
    val message = _message.asStateFlow()

    private val _ownershipCheckComplete = MutableStateFlow(false)
    val ownershipCheckComplete = _ownershipCheckComplete.asStateFlow()

    private var connectionInProgress = false

    private val purchasesUpdatedListener = PurchasesUpdatedListener { result, purchases ->
        _isBusy.value = false
        when (result.responseCode) {
            BillingClient.BillingResponseCode.OK -> {
                purchases.orEmpty().forEach(::processPurchase)
                if (purchases.isNullOrEmpty()) queryOwnedPurchases(showResult = false)
            }
            BillingClient.BillingResponseCode.USER_CANCELED -> _message.value = null
            BillingClient.BillingResponseCode.ITEM_ALREADY_OWNED -> queryOwnedPurchases(showResult = true)
            else -> _message.value = "Google Play could not complete the purchase. Please try again."
        }
    }

    private val billingClient = BillingClient.newBuilder(app)
        .setListener(purchasesUpdatedListener)
        .enablePendingPurchases(
            PendingPurchasesParams.newBuilder().enableOneTimeProducts().build(),
        )
        .enableAutoServiceReconnection()
        .build()

    fun connectAndRefresh() {
        if (!network.isOnline.value) return
        if (!hasPlayBilling()) {
            _ownershipCheckComplete.value = true
            return
        }
        if (billingClient.isReady) {
            queryOwnedPurchases(showResult = false)
            queryProductDetails()
            return
        }
        if (connectionInProgress) return

        connectionInProgress = true
        billingClient.startConnection(object : BillingClientStateListener {
            override fun onBillingSetupFinished(result: BillingResult) {
                connectionInProgress = false
                if (result.responseCode == BillingClient.BillingResponseCode.OK) {
                    queryOwnedPurchases(showResult = false)
                    queryProductDetails()
                } else {
                    ownershipCheckFailed()
                }
            }

            override fun onBillingServiceDisconnected() {
                connectionInProgress = false
            }
        })
    }

    fun purchase(activity: Activity) {
        _message.value = null
        if (!network.isOnline.value) {
            _message.value = "Connect to Google Play to purchase Premium."
            return
        }
        if (BuildConfig.PLAY_LICENSE_KEY.isBlank()) {
            _message.value = "Purchase verification is not configured yet. Premium sales are disabled until it is ready."
            return
        }
        if (!_ownershipCheckComplete.value) {
            connectAndRefresh()
            _message.value = "Checking your Google Play purchases. Try again in a moment."
            return
        }
        if (activity.isFinishing || activity.isDestroyed) return
        if (!billingClient.isReady) {
            connectAndRefresh()
            _message.value = "Connecting to Google Play. Try again in a moment."
            return
        }
        if (_isBusy.value) return

        _isBusy.value = true
        // Play may answer on a background thread, but the purchase sheet has to open from the main one.
        queryProductDetails { details -> activity.runOnUiThread { openPurchaseSheet(activity, details) } }
    }

    private fun openPurchaseSheet(activity: Activity, details: ProductDetails?) {
        if (details == null) {
            _isBusy.value = false
            _message.value = "Plant Recon Premium is not available in Google Play yet."
            return
        }

        val offer = details.oneTimePurchaseOfferDetailsList.orEmpty().firstOrNull()
        if (offer == null) {
            _isBusy.value = false
            _message.value = "Google Play could not load the purchase. Please try again later."
            return
        }

        val offerToken = offer.offerToken
        if (offerToken.isNullOrBlank()) {
            _isBusy.value = false
            _message.value = "Google Play could not load the purchase offer. Please try again later."
            return
        }
        val productParams = BillingFlowParams.ProductDetailsParams.newBuilder()
            .setProductDetails(details)
            .setOfferToken(offerToken)
            .build()
        val flowParams = BillingFlowParams.newBuilder()
            .setProductDetailsParamsList(listOf(productParams))
            .build()
        val result = billingClient.launchBillingFlow(activity, flowParams)
        if (result.responseCode != BillingClient.BillingResponseCode.OK) {
            _isBusy.value = false
            _message.value = "Google Play could not start the purchase. Please try again."
        }
    }

    fun restorePurchases() {
        _message.value = null
        if (!network.isOnline.value) {
            _message.value = "Connect to Google Play to restore your purchase."
            return
        }
        if (BuildConfig.PLAY_LICENSE_KEY.isBlank()) {
            _message.value = "Purchase verification is not configured yet. Please contact support."
            return
        }
        if (!billingClient.isReady) {
            connectAndRefresh()
            _message.value = "Connecting to Google Play. Try again in a moment."
            return
        }
        queryOwnedPurchases(showResult = true)
    }

    private fun queryProductDetails(onResult: (ProductDetails?) -> Unit = {}) {
        if (!billingClient.isReady) {
            onResult(null)
            return
        }

        val product = QueryProductDetailsParams.Product.newBuilder()
            .setProductId(PRODUCT_ID)
            .setProductType(BillingClient.ProductType.INAPP)
            .build()
        val params = QueryProductDetailsParams.newBuilder()
            .setProductList(listOf(product))
            .build()

        billingClient.queryProductDetailsAsync(params) { result, productDetailsResult ->
            if (result.responseCode == BillingClient.BillingResponseCode.OK) {
                val details = productDetailsResult.productDetailsList
                    .firstOrNull { it.productId == PRODUCT_ID }
                val offer = details?.oneTimePurchaseOfferDetailsList.orEmpty().firstOrNull()
                _price.value = offer?.formattedPrice
                _productAvailable.value = details != null && offer != null && BuildConfig.PLAY_LICENSE_KEY.isNotBlank()
                onResult(details)
            } else {
                _price.value = null
                _productAvailable.value = false
                onResult(null)
            }
        }
    }

    /** False on a phone without the Google Play Store, where nobody can own Premium. */
    private fun hasPlayBilling(): Boolean = app.packageManager.resolveService(
        Intent("com.android.vending.billing.InAppBillingService.BIND").setPackage("com.android.vending"), 0,
    ) != null

    /**
     * Google Play answered with an error. Free use, with ads, goes ahead rather than waiting forever: a verified
     * purchase is already saved on this phone, and a new phone gets Premium as soon as Play answers properly.
     */
    private fun ownershipCheckFailed() {
        _ownershipCheckComplete.value = true
    }

    private fun queryOwnedPurchases(showResult: Boolean) {
        if (!billingClient.isReady) return
        if (showResult) _isBusy.value = true

        val params = QueryPurchasesParams.newBuilder()
            .setProductType(BillingClient.ProductType.INAPP)
            .build()
        billingClient.queryPurchasesAsync(params) { result, purchases ->
            if (result.responseCode == BillingClient.BillingResponseCode.OK) {
                val productPurchases = purchases.filter {
                    it.purchaseState == Purchase.PurchaseState.PURCHASED && hasPremiumProduct(it)
                }
                val unverified = productPurchases.any { !PurchaseSignatureVerifier.isValid(it) }
                if (unverified) {
                    // Keep any previously verified local entitlement, but do not grant a new one.
                    _ownershipCheckComplete.value = false
                    _message.value = "A Premium purchase was found but could not be verified. Check the Play license key before unlocking."
                } else {
                    val owned = productPurchases
                    setPremium(owned.isNotEmpty(), owned.firstOrNull())
                    _ownershipCheckComplete.value = true
                    owned.filterNot { it.isAcknowledged }.forEach(::acknowledge)
                    if (showResult) {
                        _message.value = if (owned.isNotEmpty()) {
                            "Premium restored. Your Journal is unlocked and ads are off."
                        } else {
                            "No Premium purchase was found for this Google Play account."
                        }
                    }
                }
            } else {
                ownershipCheckFailed()
                if (showResult) _message.value = "Google Play could not check purchases. Please try again."
            }
            if (showResult) _isBusy.value = false
        }
    }

    private fun processPurchase(purchase: Purchase) {
        if (!hasPremiumProduct(purchase)) return
        when (purchase.purchaseState) {
            Purchase.PurchaseState.PENDING -> {
                _message.value = "Your purchase is pending. Premium unlocks after Google Play confirms it."
            }
            Purchase.PurchaseState.PURCHASED -> {
                if (!PurchaseSignatureVerifier.isValid(purchase)) {
                    _message.value = "Google Play returned a purchase that could not be verified. Premium was not unlocked."
                    return
                }
                setPremium(true, purchase)
                _message.value = "Premium unlocked. Your Journal is ready."
                if (!purchase.isAcknowledged) acknowledge(purchase)
            }
        }
    }

    private fun hasPremiumProduct(purchase: Purchase): Boolean =
        purchase.productsList.any { it.productId == PRODUCT_ID }

    private fun acknowledge(purchase: Purchase) {
        val params = AcknowledgePurchaseParams.newBuilder()
            .setPurchaseToken(purchase.purchaseToken)
            .build()
        billingClient.acknowledgePurchase(params) { result ->
            if (result.responseCode != BillingClient.BillingResponseCode.OK) {
                _message.value = "Premium is unlocked. Google Play will retry purchase confirmation."
            }
        }
    }

    private fun setPremium(enabled: Boolean, purchase: Purchase? = null) {
        if (enabled && purchase == null) return
        val editor = preferences.edit().putBoolean(KEY_PREMIUM, enabled)
        if (enabled && purchase != null) {
            editor.putString(KEY_PURCHASE_JSON, purchase.originalJson)
                .putString(KEY_PURCHASE_SIGNATURE, purchase.signature)
        } else {
            editor.remove(KEY_PURCHASE_JSON)
                .remove(KEY_PURCHASE_SIGNATURE)
        }
        editor.apply()
        _isPremium.value = enabled
    }

    companion object {
        const val PRODUCT_ID = "plant_recon_premium"
        private const val KEY_PREMIUM = "premium_owned"
        private const val KEY_PURCHASE_JSON = "verified_purchase_json"
        private const val KEY_PURCHASE_SIGNATURE = "verified_purchase_signature"
    }
}
