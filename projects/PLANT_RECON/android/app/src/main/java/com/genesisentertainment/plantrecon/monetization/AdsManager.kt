package com.genesisentertainment.plantrecon.monetization

import android.app.Activity
import android.content.Context
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.util.Log
import com.genesisentertainment.plantrecon.BuildConfig
import com.google.android.libraries.ads.mobile.sdk.MobileAds
import com.google.android.libraries.ads.mobile.sdk.common.AdLoadCallback
import com.google.android.libraries.ads.mobile.sdk.common.AdRequest
import com.google.android.libraries.ads.mobile.sdk.common.FullScreenContentError
import com.google.android.libraries.ads.mobile.sdk.common.LoadAdError
import com.google.android.libraries.ads.mobile.sdk.common.RequestConfiguration
import com.google.android.libraries.ads.mobile.sdk.initialization.InitializationConfig
import com.google.android.libraries.ads.mobile.sdk.interstitial.InterstitialAd
import com.google.android.libraries.ads.mobile.sdk.interstitial.InterstitialAdEventCallback
import com.google.android.ump.ConsentInformation
import com.google.android.ump.ConsentRequestParameters
import com.google.android.ump.UserMessagingPlatform
import java.lang.ref.WeakReference
import java.util.concurrent.atomic.AtomicBoolean
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.collect
import kotlinx.coroutines.launch

/**
 * Consent-aware banner and interstitial ads. The SDK is not initialized and no ad is loaded unless
 * the device has validated internet, the user is not Premium, and UMP permits ad requests.
 */
class AdsManager(
    context: Context,
    private val network: NetworkMonitor,
    private val premium: PremiumManager,
) {
    private val app = context.applicationContext
    private val preferences = app.getSharedPreferences("plant_recon_ads", Context.MODE_PRIVATE)
    private val consentInformation = UserMessagingPlatform.getConsentInformation(app)
    private val mainHandler = Handler(Looper.getMainLooper())
    private val mainScope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)
    private val ioScope = CoroutineScope(SupervisorJob() + Dispatchers.IO)

    private val frequency = EveryOtherIdentificationPolicy(preferences.getInt(KEY_ONLINE_COUNT, 0))

    private val _privacyOptionsRequired = MutableStateFlow(false)
    val privacyOptionsRequired = _privacyOptionsRequired.asStateFlow()

    /** True only after consent, validated connectivity, ownership and SDK initialization pass. */
    private val _adsReady = MutableStateFlow(false)
    val adsReady = _adsReady.asStateFlow()

    /** The user finished the consent step without allowing ads, so no page should hold space for one. */
    private val _consentRefused = MutableStateFlow(false)
    val consentRefused = _consentRefused.asStateFlow()

    private val _pendingInterstitial = MutableStateFlow(false)
    val pendingInterstitial = _pendingInterstitial.asStateFlow()

    private var consentRequestAttempted = false
    private var consentRequestInFlight = false
    private var consentReady = false
    private var sdkInitializing = false
    private var sdkInitialized = false
    private var adLoading = false
    private var loadGeneration = 0
    private var interstitialAd: InterstitialAd? = null
    private var interstitialLoadedAt = 0L
    private var lastActivity: WeakReference<Activity>? = null

    init {
        mainScope.launch {
            network.isOnline.collect { online ->
                if (!online || !network.hasValidatedInternetNow()) {
                    _adsReady.value = false
                    resetAdSequence()
                    clearLoadedAd()
                } else {
                    premium.connectAndRefresh()
                    val activity = lastActivity?.get()
                    if (activity != null && premium.ownershipCheckComplete.value && !premium.isPremium.value) {
                        prepare(activity)
                    }
                    if (sdkInitialized && canServeAdsNow()) {
                        _adsReady.value = true
                        loadInterstitial()
                    }
                }
            }
        }
        mainScope.launch {
            premium.isPremium.collect { isPremium ->
                if (isPremium) {
                    _adsReady.value = false
                    resetAdSequence()
                    clearLoadedAd()
                } else if (sdkInitialized && canServeAdsNow()) {
                    _adsReady.value = true
                    loadInterstitial()
                }
            }
        }
        mainScope.launch {
            premium.ownershipCheckComplete.collect { checked ->
                if (checked) lastActivity?.get()?.let(::prepare) else {
                    _adsReady.value = false
                    discardPendingInterstitial()
                }
            }
        }
    }

    /** Called from the foreground Activity. UMP is refreshed once per app launch. */
    fun prepare(activity: Activity) {
        lastActivity = WeakReference(activity)
        if (activity.isFinishing || activity.isDestroyed) return
        if (premium.isPremium.value || !premium.ownershipCheckComplete.value || !network.isOnline.value ||
            !network.hasValidatedInternetNow() ||
            BuildConfig.ADMOB_APP_ID.isBlank() ||
            (BuildConfig.BANNER_AD_UNIT_ID.isBlank() && BuildConfig.INTERSTITIAL_AD_UNIT_ID.isBlank())
        ) return
        if (consentReady) {
            initializeAds()
            return
        }
        if (consentRequestAttempted || consentRequestInFlight) return

        consentRequestInFlight = true
        val parameters = ConsentRequestParameters.Builder().build()
        consentInformation.requestConsentInfoUpdate(
            activity,
            parameters,
            {
                consentRequestAttempted = true
                UserMessagingPlatform.loadAndShowConsentFormIfRequired(activity) { formError ->
                    consentRequestInFlight = false
                    updatePrivacyOptionsRequirement()
                    consentReady = consentInformation.canRequestAds()
                    // A failed form is not a refusal. Let the next foreground
                    // resume retry instead of disabling ads for this entire launch.
                    _consentRefused.value = formError == null && !consentReady
                    if (formError != null) {
                        Log.w(TAG, "Consent form failed: $formError")
                        if (!consentReady) consentRequestAttempted = false
                    }
                    if (consentReady) initializeAds() else _adsReady.value = false
                }
            },
            { error ->
                Log.w(TAG, "Consent update failed: $error")
                consentRequestInFlight = false
                updatePrivacyOptionsRequirement()
                consentReady = consentInformation.canRequestAds()
                // A temporary network error can be retried on the next foreground resume.
                if (consentReady) {
                    consentRequestAttempted = true
                    initializeAds()
                } else {
                    _adsReady.value = false
                }
            },
        )
    }

    fun showPrivacyOptions(activity: Activity) {
        if (!network.isOnline.value || !network.hasValidatedInternetNow() || activity.isFinishing || activity.isDestroyed) return
        UserMessagingPlatform.showPrivacyOptionsForm(activity) {
            updatePrivacyOptionsRequirement()
            consentReady = consentInformation.canRequestAds()
            _consentRefused.value = !consentReady
            if (consentReady) initializeAds() else {
                _adsReady.value = false
                discardPendingInterstitial()
                clearLoadedAd()
            }
        }
    }

    /** Called once for each successful plant result in the current plant session. */
    fun recordSuccessfulIdentification(): Boolean {
        val showOnNextTransition = frequency.onSuccessfulIdentification(
            isOnline = network.isOnline.value && network.hasValidatedInternetNow(),
            isPremium = premium.isPremium.value,
            canRequestAds = canRequestAdsNow() && premium.ownershipCheckComplete.value,
        )
        if (showOnNextTransition) {
            _pendingInterstitial.value = true
        } else if (!network.isOnline.value || premium.isPremium.value ||
            !premium.ownershipCheckComplete.value || !canRequestAdsNow()
        ) {
            discardPendingInterstitial()
        }
        preferences.edit().putInt(KEY_ONLINE_COUNT, frequency.onlineSuccessesSinceLastAd).apply()
        // An earlier load may have failed or expired; try again while the user reads the result.
        loadInterstitial()
        return showOnNextTransition
    }

    /**
     * Shows only at the user's next natural transition out of a result screen.
     * Returns true only when an ad was actually handed to the SDK; otherwise the caller continues
     * immediately. The caller must not persist a pending ad.
     */
    fun showInterstitial(activity: Activity, onFinished: () -> Unit): Boolean {
        if (!_pendingInterstitial.value) return false
        if (premium.isPremium.value || !premium.ownershipCheckComplete.value || !network.isOnline.value ||
            !network.hasValidatedInternetNow() || !canRequestAdsNow() || activity.isFinishing || activity.isDestroyed
        ) {
            discardPendingInterstitial()
            return false
        }
        val ready = interstitialAd?.takeUnless { interstitialExpired() }
        if (ready == null) {
            discardPendingInterstitial()
            loadInterstitial()
            return false
        }

        discardPendingInterstitial()
        interstitialAd = null
        val completed = AtomicBoolean(false)
        val finish = {
            if (completed.compareAndSet(false, true)) {
                mainHandler.post {
                    onFinished()
                    loadInterstitial()
                }
            }
        }
        ready.adEventCallback = object : InterstitialAdEventCallback {
            override fun onAdShowedFullScreenContent() = Unit
            override fun onAdDismissedFullScreenContent() = finish()
            override fun onAdFailedToShowFullScreenContent(error: FullScreenContentError) = finish()
            override fun onAdImpression() = Unit
            override fun onAdClicked() = Unit
        }

        return try {
            ready.show(activity)
            true
        } catch (_: Exception) {
            loadInterstitial()
            false
        }
    }

    private fun initializeAds() {
        if (!canServeAdsNow()) {
            _adsReady.value = false
            return
        }
        if (sdkInitialized) {
            _adsReady.value = true
            loadInterstitial()
            return
        }
        if (sdkInitializing) return

        sdkInitializing = true
        ioScope.launch {
            try {
                // Plant Recon uses approximate location locally for plant relevance, but
                // does not allow the ad SDK to read or include that permission in ad requests.
                val requestConfiguration = RequestConfiguration.Builder()
                    .setCoarseLocationCollectionEnabled(false)
                    .build()
                MobileAds.initialize(
                    app,
                    InitializationConfig.Builder(BuildConfig.ADMOB_APP_ID)
                        .setRequestConfiguration(requestConfiguration)
                        .build(),
                ) {
                    mainHandler.post {
                        sdkInitializing = false
                        sdkInitialized = true
                        _adsReady.value = canServeAdsNow()
                        if (_adsReady.value) loadInterstitial()
                    }
                }
            } catch (error: Exception) {
                Log.w(TAG, "Ad SDK initialization failed", error)
                mainHandler.post {
                    sdkInitializing = false
                    _adsReady.value = false
                }
            }
        }
    }

    /** Google stops paying for an interstitial an hour after it was loaded. */
    private fun interstitialExpired() = SystemClock.elapsedRealtime() - interstitialLoadedAt >= INTERSTITIAL_LIFETIME_MS

    private fun loadInterstitial() {
        if (interstitialAd != null && interstitialExpired()) interstitialAd = null
        if (!sdkInitialized || premium.isPremium.value || !premium.ownershipCheckComplete.value || !network.isOnline.value ||
            !network.hasValidatedInternetNow() || !canRequestAdsNow() || BuildConfig.INTERSTITIAL_AD_UNIT_ID.isBlank() ||
            adLoading || interstitialAd != null
        ) return

        adLoading = true
        val generation = ++loadGeneration
        InterstitialAd.load(
            AdRequest.Builder(BuildConfig.INTERSTITIAL_AD_UNIT_ID).build(),
            object : AdLoadCallback<InterstitialAd> {
                override fun onAdLoaded(ad: InterstitialAd) {
                    mainHandler.post {
                        if (generation == loadGeneration) {
                            if (network.isOnline.value && network.hasValidatedInternetNow() && !premium.isPremium.value &&
                                premium.ownershipCheckComplete.value && canRequestAdsNow()
                            ) {
                                interstitialAd = ad
                                interstitialLoadedAt = SystemClock.elapsedRealtime()
                            }
                            adLoading = false
                        }
                    }
                }

                override fun onAdFailedToLoad(adError: LoadAdError) {
                    Log.w(TAG, "Interstitial load failed: $adError")
                    mainHandler.post {
                        if (generation == loadGeneration) {
                            interstitialAd = null
                            adLoading = false
                        }
                    }
                }
            },
        )
    }

    private fun canRequestAdsNow(): Boolean =
        consentReady && consentInformation.canRequestAds()

    private fun canServeAdsNow(): Boolean =
        !premium.isPremium.value &&
            premium.ownershipCheckComplete.value &&
            network.isOnline.value &&
            network.hasValidatedInternetNow() &&
            canRequestAdsNow() &&
            BuildConfig.ADMOB_APP_ID.isNotBlank() &&
            (BuildConfig.BANNER_AD_UNIT_ID.isNotBlank() || BuildConfig.INTERSTITIAL_AD_UNIT_ID.isNotBlank())

    private fun updatePrivacyOptionsRequirement() {
        _privacyOptionsRequired.value =
            consentInformation.privacyOptionsRequirementStatus ==
                ConsentInformation.PrivacyOptionsRequirementStatus.REQUIRED
    }

    fun discardPendingInterstitial() {
        _pendingInterstitial.value = false
    }

    private fun resetAdSequence() {
        frequency.reset()
        discardPendingInterstitial()
        preferences.edit().putInt(KEY_ONLINE_COUNT, 0).apply()
    }

    private fun clearLoadedAd() {
        loadGeneration += 1
        interstitialAd = null
        adLoading = false
    }

    companion object {
        private const val TAG = "PlantReconAds"
        private const val KEY_ONLINE_COUNT = "online_identifications_since_ad"
        private const val INTERSTITIAL_LIFETIME_MS = 55 * 60 * 1000L
    }
}
