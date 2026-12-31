package com.genesisentertainment.plantrecon.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.NavigationBarItemDefaults
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.runtime.produceState
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.ImageShader
import androidx.compose.ui.graphics.ShaderBrush
import androidx.compose.ui.graphics.TileMode
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.imageResource
import androidx.compose.ui.unit.TextUnit
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.navigation.NavGraph.Companion.findStartDestination
import androidx.navigation.NavHostController
import androidx.navigation.NavType
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController
import androidx.navigation.navArgument
import com.genesisentertainment.botanical.taxonomy.TaxonId
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import com.genesisentertainment.plantrecon.AppContainer
import com.genesisentertainment.plantrecon.BuildConfig
import com.genesisentertainment.plantrecon.R
import com.genesisentertainment.plantrecon.monetization.AdPlacement
import com.genesisentertainment.plantrecon.monetization.PlantReconBanner
import com.genesisentertainment.plantrecon.monetization.findActivity
import com.genesisentertainment.plantrecon.ui.screens.CreditsScreen
import com.genesisentertainment.plantrecon.ui.screens.EncyclopediaScreen
import com.genesisentertainment.plantrecon.ui.screens.IdentifyScreen
import com.genesisentertainment.plantrecon.ui.screens.JournalEntryScreen
import com.genesisentertainment.plantrecon.ui.screens.JournalScreen
import com.genesisentertainment.plantrecon.ui.screens.PlantHealthScreen
import com.genesisentertainment.plantrecon.ui.screens.PremiumJournalGate
import com.genesisentertainment.plantrecon.ui.screens.PremiumScreen
import com.genesisentertainment.plantrecon.ui.screens.PremiumWelcomeDialog
import com.genesisentertainment.plantrecon.ui.screens.ProfileScreen
import com.genesisentertainment.plantrecon.ui.screens.SettingsScreen
import com.genesisentertainment.plantrecon.ui.theme.Brand
import com.genesisentertainment.plantrecon.ui.theme.PlantReconTheme

object Routes {
    const val IDENTIFY = "identify"
    const val ENCYCLOPEDIA = "encyclopedia"
    const val JOURNAL = "journal"
    const val ENTRY = "journal/entry?id={id}"
    fun entry(id: Long?) = "journal/entry?id=${id ?: -1L}"
    const val HEALTH = "health?taxonId={taxonId}"
    fun health(id: String?) = "health?taxonId=${android.net.Uri.encode(id.orEmpty())}"
    const val SETTINGS = "settings"
    const val PREMIUM = "premium"
    const val CREDITS = "credits"
    const val PROFILE = "profile/{taxonId}"
    fun profile(id: String) = "profile/$id"
    fun encyclopedia(query: String) = "encyclopedia?q=${android.net.Uri.encode(query)}"
}

private data class Tab(val route: String, val label: String, val icon: Int)

// Three tabs in this order, opening on the live camera (owner decision, 2026-12-25).
private val tabs = listOf(
    Tab(Routes.IDENTIFY, "Identify", R.drawable.ic_camera),
    Tab(Routes.ENCYCLOPEDIA, "Encyclopedia", R.drawable.ic_book),
    Tab(Routes.JOURNAL, "Journal", R.drawable.ic_bookmark),
)

@Composable
fun PlantReconRoot(container: AppContainer) {
    val mode by container.themeMode.collectAsState()
    val premium by container.premium.isPremium.collectAsState()
    val online by container.network.isOnline.collectAsState()
    val consentRefused by container.ads.consentRefused.collectAsState()
    val welcomePending by container.welcomeOfferPending.collectAsState()
    val premiumPrice by container.premium.price.collectAsState()
    val identifyBannerAllowed by container.session.bannerAllowed.collectAsState()
    val context = LocalContext.current
    val activity = remember(context) { context.findActivity() }
    PlantReconTheme(mode) {
        val nav = rememberNavController()
        val entry by nav.currentBackStackEntryAsState()
        val route = entry?.destination?.route?.substringBefore('?')
        val showBar = tabs.any { it.route == route }
        // While the safety data is loading, fail closed. Never reuse a previous profile's ad decision.
        val profileTaxon = if (route == Routes.PROFILE) entry?.arguments?.getString("taxonId") else null
        val checkedProfile by produceState<Pair<String, Boolean>?>(null, entry?.id, profileTaxon) {
            value = null
            if (profileTaxon != null) value = profileTaxon to withContext(Dispatchers.IO) {
                runCatching {
                    val advisor = container.safetyAdvisor ?: return@runCatching false
                    val id = TaxonId(profileTaxon)
                    container.data?.taxon(id) != null && !AdPlacement.warnsOfDanger(false, advisor.forProfile(id))
                }.getOrDefault(false)
            }
        }
        val profileAllowsBanner = profileTaxon != null && checkedProfile == (profileTaxon to true)
        val bannerPage = AdPlacement.bannerAllowed(route, identifyBannerAllowed, profileAllowsBanner)
        // Decided once as the page opens, then kept while it stays open, so an ad that loads, fails or
        // loses its connection never moves the page. Buying Premium removes the space at once.
        val bannerSpace = remember(entry?.id, bannerPage, premium, consentRefused) {
            bannerPage && online && !premium && !consentRefused && BuildConfig.BANNER_AD_UNIT_ID.isNotBlank()
        }
        val showWelcome = welcomePending && !premium
        // Wait until the first-launch choice is dismissed before UMP can open its consent form.
        // This prevents two first-run dialogs from stacking over the camera permission flow.
        LaunchedEffect(route, welcomePending, premium, bannerPage) {
            val adPage = route == Routes.IDENTIFY || bannerPage
            if (!welcomePending && !premium && adPage) activity?.let(container.ads::prepare)
        }
        LaunchedEffect(premium) {
            if (premium) container.markWelcomeOfferSeen()
        }
        // The labels must fit side by side: let them grow with the system text size, but only until they would clip.
        val labelSize = 13.sp * (minOf(LocalDensity.current.fontScale, if (LocalConfiguration.current.screenWidthDp < 360) 1f else 1.15f) / LocalDensity.current.fontScale)
        Scaffold(
            modifier = Modifier.background(Brand.page()),
            containerColor = Color.Transparent,
            contentColor = MaterialTheme.colorScheme.onBackground,
            bottomBar = {
                // Nothing at all when both are absent, so the page keeps its own space above the system buttons.
                if (bannerSpace || showBar) Column {
                    // Pages without tabs need the system buttons kept clear of the ad.
                    if (bannerSpace) PlantReconBanner(
                        container,
                        Modifier.background(MaterialTheme.colorScheme.surface).then(if (showBar) Modifier else Modifier.navigationBarsPadding()),
                    )
                    if (showBar) MainTabs(route, labelSize) { nav.goToTab(it) }
                }
            },
        ) { padding ->
            // Tabs and pages draw behind the status bar; each one keeps its own content clear of it.
            val page = Modifier.fillMaxSize().statusBarsPadding()
            NavHost(nav, startDestination = Routes.IDENTIFY, modifier = Modifier.padding(bottom = padding.calculateBottomPadding())) {
                composable(Routes.IDENTIFY) {
                    IdentifyScreen(
                        container,
                        onOpenProfile = { nav.navigate(Routes.profile(it)) },
                        onHealth = { nav.navigate(Routes.health(it)) },
                        onSettings = { nav.navigate(Routes.SETTINGS) },
                        onPremium = { nav.navigate(Routes.PREMIUM) },
                    )
                }
                composable(
                    "${Routes.ENCYCLOPEDIA}?q={q}",
                    arguments = listOf(navArgument("q") { type = NavType.StringType; defaultValue = "" }),
                ) { e ->
                    Box(page) { EncyclopediaScreen(container, initialQuery = e.arguments?.getString("q").orEmpty(), onOpen = { nav.navigate(Routes.profile(it)) }, onHealth = { nav.navigate(Routes.health(null)) }, onSettings = { nav.navigate(Routes.SETTINGS) }) }
                }
                composable(Routes.JOURNAL) {
                    Box(page) {
                        if (premium) {
                            JournalScreen(
                                container, onIdentify = { nav.goToTab(Routes.IDENTIFY) },
                                onEntry = { nav.navigate(Routes.entry(it)) }, onSettings = { nav.navigate(Routes.SETTINGS) },
                            )
                        } else {
                            PremiumJournalGate(container, onSettings = { nav.navigate(Routes.SETTINGS) })
                        }
                    }
                }
                composable(Routes.ENTRY, arguments = listOf(navArgument("id") { type = NavType.LongType; defaultValue = -1L })) { e ->
                    if (premium) {
                        JournalEntryScreen(container, e.arguments?.getLong("id")?.takeIf { it >= 0 }, onDone = { nav.popBackStack() }, onOpen = { nav.navigate(Routes.profile(it)) })
                    } else {
                        Box(page) { PremiumScreen(container, onBack = { nav.popBackStack() }) }
                    }
                }
                composable(Routes.PREMIUM) { Box(page) { PremiumScreen(container, onBack = { nav.popBackStack() }) } }
                composable(Routes.SETTINGS) { Box(page) { SettingsScreen(container, onBack = { nav.popBackStack() }, onCredits = { nav.navigate(Routes.CREDITS) }, onPremium = { nav.navigate(Routes.PREMIUM) }) } }
                composable(Routes.CREDITS) { Box(page) { CreditsScreen(onBack = { nav.popBackStack() }) } }
                composable(Routes.HEALTH, arguments = listOf(navArgument("taxonId") { type = NavType.StringType; defaultValue = "" })) { e ->
                    Box(page) { PlantHealthScreen(container, e.arguments?.getString("taxonId")?.takeIf { it.isNotEmpty() }, onBack = { nav.popBackStack() }) }
                }
                composable(Routes.PROFILE, arguments = listOf(navArgument("taxonId") { type = NavType.StringType })) { e ->
                    val id = e.arguments?.getString("taxonId").orEmpty()
                    Box(page) { ProfileScreen(container, id, onBack = { nav.popBackStack() }, onOpen = { nav.navigate(Routes.profile(it)) }, onHealth = { nav.navigate(Routes.health(id)) }) }
                }
            }
        }
        if (showWelcome) {
            PremiumWelcomeDialog(
                price = premiumPrice ?: "$1.99",
                onPremium = {
                    container.markWelcomeOfferSeen()
                    nav.navigate(Routes.PREMIUM)
                },
                onContinueLite = { container.markWelcomeOfferSeen() },
                onDismiss = { container.markWelcomeOfferSeen() },
            )
        }
    }
}

/** Deep green bar with the button grain, a gold edge and a gold marker on the current tab. */
@Composable
private fun MainTabs(route: String?, labelSize: TextUnit, onTab: (String) -> Unit) {
    val tile = ImageBitmap.imageResource(R.drawable.texture_leaf)
    val grain = remember(tile) { ShaderBrush(ImageShader(tile, TileMode.Repeated, TileMode.Repeated)) }
    val gold = Color(0xFFF0D68A)
    Column(Modifier.background(Brand.bar).background(Brush.verticalGradient(listOf(Color.White.copy(alpha = 0.10f), Color.Transparent))).background(grain, alpha = 0.08f)) {
        Box(Modifier.fillMaxWidth().height(2.dp).background(Brand.goldRim))
        NavigationBar(modifier = Modifier.testTag("main-bottom-navigation"), containerColor = Color.Transparent, tonalElevation = 0.dp) {
            tabs.forEach { tab ->
                NavigationBarItem(
                    selected = route == tab.route,
                    onClick = { onTab(tab.route) },
                    icon = { Icon(icon(tab.icon), contentDescription = null) },
                    label = { Text(tab.label, maxLines = 1, softWrap = false, fontSize = labelSize, letterSpacing = 0.sp) },
                    colors = NavigationBarItemDefaults.colors(
                        selectedIconColor = Brand.bar, selectedTextColor = gold, indicatorColor = gold,
                        unselectedIconColor = Color.White.copy(alpha = 0.85f), unselectedTextColor = Color.White.copy(alpha = 0.85f),
                    ),
                )
            }
        }
    }
}

private fun NavHostController.goToTab(route: String) {
    val target = if (route == Routes.ENCYCLOPEDIA) "${Routes.ENCYCLOPEDIA}?q=" else route
    navigate(target) {
        popUpTo(graph.findStartDestination().id) { saveState = true }
        launchSingleTop = true
        restoreState = true
    }
}
