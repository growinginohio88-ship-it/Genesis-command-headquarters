package com.genesisentertainment.plantrecon.monetization

import android.os.Handler
import android.os.Looper
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalInspectionMode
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
import androidx.compose.material3.MaterialTheme

/**
 * Bottom-anchored adaptive banner for Lite users. The root only places this on eligible pages;
 * this component independently checks Premium, validated connectivity and consent/SDK readiness.
 * The reserved height is established before the ad loads, so successful loads do not move content.
 */
@Composable
fun PlantReconBanner(container: AppContainer, modifier: Modifier = Modifier) {
    val adsReady by container.ads.adsReady.collectAsState()
    val premium by container.premium.isPremium.collectAsState()
    val online by container.network.isOnline.collectAsState()
    val context = LocalContext.current
    val activity = remember(context) { context.findActivity() }
    val widthDp = LocalConfiguration.current.screenWidthDp
    val isPreview = LocalInspectionMode.current

    if (!adsReady || premium || !online || activity == null || isPreview ||
        BuildConfig.BANNER_AD_UNIT_ID.isBlank()
    ) return

    val adSize = remember(activity, widthDp) {
        AdSize.getLargeAnchoredAdaptiveBannerAdSize(activity, widthDp)
    }
    if (adSize.height <= 0) return

    val adView = remember(activity, adSize) { AdView(activity) }
    val handler = remember { Handler(Looper.getMainLooper()) }
    var loading by remember(adView) { mutableStateOf(true) }
    var loaded by remember(adView) { mutableStateOf(false) }
    var active by remember(adView) { mutableStateOf(true) }

    DisposableEffect(adView) {
        onDispose {
            active = false
            adView.destroy()
        }
    }

    LaunchedEffect(adView, adSize) {
        val request = BannerAdRequest.Builder(BuildConfig.BANNER_AD_UNIT_ID, adSize).build()
        adView.loadAd(request, object : AdLoadCallback<BannerAd> {
            override fun onAdLoaded(ad: BannerAd) {
                handler.post {
                    if (active) {
                        loaded = true
                        loading = false
                    }
                }
            }

            override fun onAdFailedToLoad(adError: LoadAdError) {
                handler.post {
                    if (active) {
                        loaded = false
                        loading = false
                    }
                }
            }
        })
    }

    if (loading || loaded) {
        Box(
            modifier = modifier
                .fillMaxWidth()
                .height(adSize.height.dp)
                .background(MaterialTheme.colorScheme.surface),
            contentAlignment = Alignment.Center,
        ) {
            AndroidView(
                factory = { adView },
                modifier = Modifier.fillMaxWidth().height(adSize.height.dp),
            )
        }
    }
}
