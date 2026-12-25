package com.genesisentertainment.plantrecon.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.testTag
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
import com.genesisentertainment.plantrecon.AppContainer
import com.genesisentertainment.plantrecon.R
import com.genesisentertainment.plantrecon.ui.screens.CameraScreen
import com.genesisentertainment.plantrecon.ui.screens.CreditsScreen
import com.genesisentertainment.plantrecon.ui.screens.DoctorScreen
import com.genesisentertainment.plantrecon.ui.screens.EncyclopediaScreen
import com.genesisentertainment.plantrecon.ui.screens.HomeScreen
import com.genesisentertainment.plantrecon.ui.screens.IdentifyScreen
import com.genesisentertainment.plantrecon.ui.screens.JournalScreen
import com.genesisentertainment.plantrecon.ui.screens.PremiumScreen
import com.genesisentertainment.plantrecon.ui.screens.ProfileScreen
import com.genesisentertainment.plantrecon.ui.screens.SettingsScreen
import com.genesisentertainment.plantrecon.ui.theme.Brand
import com.genesisentertainment.plantrecon.ui.theme.PlantReconTheme

object Routes {
    const val HOME = "home"
    const val IDENTIFY = "identify"
    const val DOCTOR = "doctor"
    const val ENCYCLOPEDIA = "encyclopedia"
    const val JOURNAL = "journal"
    const val CAMERA = "camera"
    const val SETTINGS = "settings"
    const val PREMIUM = "premium"
    const val CREDITS = "credits"
    const val PROFILE = "profile/{taxonId}"
    fun profile(id: String) = "profile/$id"
    fun encyclopedia(query: String) = "encyclopedia?q=${android.net.Uri.encode(query)}"
}

private data class Tab(val route: String, val label: String, val icon: Int)

// Fixed order. Main destinations do not move (CEO requirement: no unsolicited UI relocation).
private val tabs = listOf(
    Tab(Routes.HOME, "Home", R.drawable.ic_home),
    Tab(Routes.IDENTIFY, "Identify", R.drawable.ic_camera),
    Tab(Routes.DOCTOR, "Doctor", R.drawable.ic_doctor),
    Tab(Routes.ENCYCLOPEDIA, "Browse", R.drawable.ic_book),
    Tab(Routes.JOURNAL, "Journal", R.drawable.ic_bookmark),
)

@Composable
fun PlantReconRoot(container: AppContainer) {
    val mode by container.themeMode.collectAsState()
    PlantReconTheme(mode) {
        val nav = rememberNavController()
        val entry by nav.currentBackStackEntryAsState()
        val route = entry?.destination?.route?.substringBefore('?')
        val showBar = tabs.any { it.route == route }
        // Five labels must fit side by side: let them grow with the system text size, but only until they would clip.
        val labelSize = 12.sp * (minOf(LocalDensity.current.fontScale, if (LocalConfiguration.current.screenWidthDp < 360) 1f else 1.15f) / LocalDensity.current.fontScale)
        Scaffold(
            modifier = Modifier.background(Brand.page()),
            containerColor = Color.Transparent,
            contentColor = MaterialTheme.colorScheme.onBackground,
            bottomBar = {
                if (showBar) Column {
                    HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
                    NavigationBar(modifier = Modifier.testTag("main-bottom-navigation"), containerColor = MaterialTheme.colorScheme.surfaceContainer, tonalElevation = 0.dp) {
                        tabs.forEach { tab ->
                            NavigationBarItem(
                                selected = route == tab.route,
                                onClick = { nav.goToTab(tab.route) },
                                icon = { Icon(icon(tab.icon), contentDescription = null) },
                                label = { Text(tab.label, maxLines = 1, softWrap = false, fontSize = labelSize, letterSpacing = 0.sp) },
                            )
                        }
                    }
                }
            },
        ) { padding ->
            NavHost(nav, startDestination = Routes.HOME, modifier = Modifier.padding(padding)) {
                composable(Routes.HOME) {
                    HomeScreen(
                        container,
                        onIdentify = { nav.goToTab(Routes.IDENTIFY) },
                        onBrowse = { nav.goToTab(Routes.ENCYCLOPEDIA) },
                        onSearch = { q -> nav.navigate(Routes.encyclopedia(q)) { launchSingleTop = true } },
                        onSettings = { nav.navigate(Routes.SETTINGS) },
                    )
                }
                composable(Routes.IDENTIFY) {
                    IdentifyScreen(
                        container,
                        onOpenCamera = { nav.navigate(Routes.CAMERA) },
                        onOpenProfile = { nav.navigate(Routes.profile(it)) },
                        onPremium = { nav.navigate(Routes.PREMIUM) },
                        onBrowseEvidence = { query -> nav.navigate(Routes.encyclopedia(query)) { launchSingleTop = true } },
                    )
                }
                composable(Routes.CAMERA) { CameraScreen(container, onDone = { nav.popBackStack() }) }
                composable(Routes.DOCTOR) { DoctorScreen(onBrowse = { nav.goToTab(Routes.ENCYCLOPEDIA) }) }
                composable(
                    "${Routes.ENCYCLOPEDIA}?q={q}",
                    arguments = listOf(navArgument("q") { type = NavType.StringType; defaultValue = "" }),
                ) { e ->
                    EncyclopediaScreen(container, initialQuery = e.arguments?.getString("q").orEmpty(), onOpen = { nav.navigate(Routes.profile(it)) })
                }
                composable(Routes.JOURNAL) { JournalScreen(container, onIdentify = { nav.goToTab(Routes.IDENTIFY) }, onPremium = { nav.navigate(Routes.PREMIUM) }, onOpen = { nav.navigate(Routes.profile(it)) }) }
                composable(Routes.SETTINGS) { SettingsScreen(container, onBack = { nav.popBackStack() }, onPremium = { nav.navigate(Routes.PREMIUM) }, onCredits = { nav.navigate(Routes.CREDITS) }) }
                composable(Routes.CREDITS) { CreditsScreen(onBack = { nav.popBackStack() }) }
                composable(Routes.PREMIUM) { PremiumScreen(container, onBack = { nav.popBackStack() }) }
                composable(Routes.PROFILE, arguments = listOf(navArgument("taxonId") { type = NavType.StringType })) { e ->
                    ProfileScreen(container, e.arguments?.getString("taxonId").orEmpty(), onBack = { nav.popBackStack() }, onOpen = { nav.navigate(Routes.profile(it)) })
                }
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
