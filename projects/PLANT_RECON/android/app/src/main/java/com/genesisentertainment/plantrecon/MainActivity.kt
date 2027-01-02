package com.genesisentertainment.plantrecon

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.core.splashscreen.SplashScreen.Companion.installSplashScreen
import com.genesisentertainment.plantrecon.ui.PlantReconRoot

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        installSplashScreen()
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        val container = (application as PlantReconApplication).container
        setContent { PlantReconRoot(container) }
    }

    override fun onResume() {
        super.onResume()
        val container = (application as PlantReconApplication).container
        container.premium.connectAndRefresh()
        if (!container.welcomeOfferPending.value) container.ads.prepare(this)
    }
}
