package com.genesisentertainment.plantrecon.monetization

import android.app.Activity
import android.util.Log
import android.os.Handler
import android.os.Looper
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import com.genesisentertainment.plantrecon.AppContainer
import com.genesisentertainment.plantrecon.BuildConfig
import com.google.android.libraries.ads.mobile.sdk.banner.AdSize
import com.google.android.libraries.ads.mobile.sdk.banner.AdView
import com.google.android.libraries.ads.mobile.sdk.banner.BannerAd
import com.google.android.libraries.ads.mobile.sdk.banner.BannerAdRequest
import com.google.android.libraries.ads.mobile.sdk.common.AdLoadCallback
import com.google.android.libraries.ads.mobile.sdk.common.LoadAdError
import kotlinx.coroutines.delay

/** Keeps the ad clear of the page above and the tabs below, so a tap meant for the app does not land on it. */
private val AD_GAP = 6.dp
private const val RETRY_MS = 60_000L

/**
 * Bottom-anchored adaptive banner for free users. The caller decides which pages have one. The full height
 * is held from the start and stays held if no ad arrives, so the page never moves. An ad is requested only
 * while [AdsManager.adsReady] says that the network, consent and ownership checks have all passed.
 */
@Composable
fun PlantReconBanner(container: AppContainer, modifier: Modifier = Modifier) {
    val context = LocalContext.current
    val activity = remember(context) { context.findActivity() } ?: return
    val adsReady by container.ads.adsReady.collectAsState()
    val widthDp = LocalConfiguration.current.screenWidthDp
    // Google's newer "large" size takes about 130 dp on an ordinary phone, too much of a plant page.
    @Suppress("DEPRECATION")
    val adSize = remember(activity, widthDp) { AdSize.getCurrentOrientationAnchoredAdaptiveBannerAdSize(activity, widthDp) }
    if (adSize.height <= 0) return

    Column(modifier.fillMaxWidth()) {
        HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
        Box(Modifier.padding(vertical = AD_GAP).fillMaxWidth().height(adSize.height.dp), contentAlignment = Alignment.Center) {
            if (adsReady) LoadedBanner(activity, adSize)
        }
    }
}

@Composable
private fun LoadedBanner(activity: Activity, adSize: AdSize) {
    val adView = remember(activity, adSize) { AdView(activity) }
    val handler = remember { Handler(Looper.getMainLooper()) }
    var loaded by remember(adView) { mutableStateOf(false) }
    var failures by remember(adView) { mutableIntStateOf(0) }

    DisposableEffect(adView) {
        onDispose {
            handler.removeCallbacksAndMessages(null)
            adView.destroy()
        }
    }
    LaunchedEffect(adView, failures) {
        if (failures > 0) delay(RETRY_MS)
        adView.loadAd(
            BannerAdRequest.Builder(BuildConfig.BANNER_AD_UNIT_ID, adSize).build(),
            object : AdLoadCallback<BannerAd> {
                override fun onAdLoaded(ad: BannerAd) { handler.post { loaded = true } }
                override fun onAdFailedToLoad(adError: LoadAdError) {
                    Log.w("PlantReconAds", "Banner load failed: $adError")
                    handler.post { failures += 1 }
                }
            },
        )
    }
    // The label sits on a wrapper because an embedded Android view replaces its own.
    Box(if (loaded) Modifier.semantics { contentDescription = "Advertisement" } else Modifier) {
        AndroidView(factory = { adView }, modifier = Modifier.fillMaxWidth().height(adSize.height.dp))
    }
}
