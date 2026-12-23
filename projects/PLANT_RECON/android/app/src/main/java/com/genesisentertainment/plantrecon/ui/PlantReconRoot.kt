package com.genesisentertainment.plantrecon.ui

import androidx.compose.foundation.layout.padding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.List
import androidx.compose.material.icons.filled.DateRange
import androidx.compose.material.icons.filled.Favorite
import androidx.compose.material.icons.filled.Home
import androidx.compose.material.icons.filled.Search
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
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.unit.dp
import androidx.navigation.NavGraph.Companion.findStartDestination
import androidx.navigation.NavHostController
import androidx.navigation.NavType
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController
import androidx.navigation.navArgument
import com.genesisentertainment.plantrecon.AppContainer
import com.genesisentertainment.plantrecon.ui.screens.CameraScreen
import com.genesisentertainment.plantrecon.ui.screens.DoctorScreen
import com.genesisentertainment.plantrecon.ui.screens.EncyclopediaScreen
import com.genesisentertainment.plantrecon.ui.screens.HomeScreen
import com.genesisentertainment.plantrecon.ui.screens.IdentifyScreen
import com.genesisentertainment.plantrecon.ui.screens.JournalScreen
import com.genesisentertainment.plantrecon.ui.screens.PremiumScreen
import com.genesisentertainment.plantrecon.ui.screens.ProfileScreen
import com.genesisentertainment.plantrecon.ui.screens.SettingsScreen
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
    const val PROFILE = "profile/{taxonId}"
    fun profile(id: String) = "profile/$id"
    fun encyclopedia(query: String) = "encyclopedia?q=${android.net.Uri.encode(query)}"
}

private data class Tab(val route: String, val label: String, val icon: ImageVector)

// Fixed order. Main destinations do not move (CEO requirement: no unsolicited UI relocation).
private val tabs = listOf(
    Tab(Routes.HOME, "Home", Icons.Filled.Home),
    Tab(Routes.IDENTIFY, "Identify", Icons.Filled.Search),
    Tab(Routes.DOCTOR, "Doctor", Icons.Filled.Favorite),
    Tab(Routes.ENCYCLOPEDIA, "Browse", Icons.AutoMirrored.Filled.List),
    Tab(Routes.JOURNAL, "Journal", Icons.Filled.DateRange),
)

@Composable
fun PlantReconRoot(container: AppContainer) {
    val mode by container.themeMode.collectAsState()
    PlantReconTheme(mode) {
        val nav = rememberNavController()
        val entry by nav.currentBackStackEntryAsState()
        val route = entry?.destination?.route?.substringBefore('?')
        val showBar = tabs.any { it.route == route }
        Scaffold(
            bottomBar = {
                if (showBar) {
                    NavigationBar(modifier = Modifier.testTag("main-bottom-navigation"), containerColor = MaterialTheme.colorScheme.surface, tonalElevation = 3.dp) {
                        tabs.forEach { tab ->
                            NavigationBarItem(
                                selected = route == tab.route,
                                onClick = { nav.goToTab(tab.route) },
                                icon = { Icon(tab.icon, contentDescription = null) },
                                label = { Text(tab.label) },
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
                        onSearch = { q -> nav.navigate(Routes.encyclopedia(q)) { launchSingleTop = true } },
                        onOpen = { nav.goToTab(it) },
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
                composable(Routes.JOURNAL) { JournalScreen(container, onPremium = { nav.navigate(Routes.PREMIUM) }, onOpen = { nav.navigate(Routes.profile(it)) }) }
                composable(Routes.SETTINGS) { SettingsScreen(container, onBack = { nav.popBackStack() }, onPremium = { nav.navigate(Routes.PREMIUM) }) }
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
