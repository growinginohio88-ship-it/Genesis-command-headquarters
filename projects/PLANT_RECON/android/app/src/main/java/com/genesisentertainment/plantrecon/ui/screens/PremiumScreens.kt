package com.genesisentertainment.plantrecon.ui.screens

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import com.genesisentertainment.plantrecon.AppContainer
import com.genesisentertainment.plantrecon.BuildConfig
import com.genesisentertainment.plantrecon.monetization.findActivity
import com.genesisentertainment.plantrecon.ui.BackTopBar
import com.genesisentertainment.plantrecon.ui.Muted
import com.genesisentertainment.plantrecon.ui.Panel
import com.genesisentertainment.plantrecon.ui.PrimaryButton
import com.genesisentertainment.plantrecon.ui.QuietButton
import com.genesisentertainment.plantrecon.ui.ScreenPadding
import com.genesisentertainment.plantrecon.ui.TabHeader

@Composable
fun PremiumScreen(container: AppContainer, onBack: () -> Unit) {
    Column(Modifier.fillMaxSize()) {
        BackTopBar("Plant Recon Premium", onBack)
        PremiumOfferContent(container, Modifier.weight(1f))
    }
}

/** The Journal tab stays in the same place; free users see the unlock offer in that tab. */
@Composable
fun PremiumJournalGate(container: AppContainer, onSettings: () -> Unit) {
    Column(Modifier.fillMaxSize()) {
        Box(Modifier.padding(horizontal = ScreenPadding)) {
            TabHeader("Journal", "Your personal plant journal is part of Premium", onSettings)
        }
        PremiumOfferContent(container, Modifier.weight(1f))
    }
}

@Composable
private fun PremiumOfferContent(container: AppContainer, modifier: Modifier = Modifier) {
    val premium by container.premium.isPremium.collectAsState()
    val price by container.premium.price.collectAsState()
    val productAvailable by container.premium.productAvailable.collectAsState()
    val ownershipChecked by container.premium.ownershipCheckComplete.collectAsState()
    val busy by container.premium.isBusy.collectAsState()
    val message by container.premium.message.collectAsState()
    val online by container.network.isOnline.collectAsState()
    val context = LocalContext.current
    val activity = context.findActivity()

    LaunchedEffect(Unit) {
        container.premium.connectAndRefresh()
    }

    Column(
        modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(ScreenPadding),
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        Panel {
            Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                Icon(Icons.Filled.Lock, contentDescription = null, tint = MaterialTheme.colorScheme.primary)
                Text("Plant Recon Premium", style = MaterialTheme.typography.titleLarge, color = MaterialTheme.colorScheme.primary)
            }
            Text("One payment. Yours forever.", style = MaterialTheme.typography.titleMedium)
            Muted("Unlock your personal plant journal and remove every advertisement.")
            Muted("Lite remains fully usable: identify plants at will with bottom banners and occasional ads between scans.")
            Text("One-time purchase. No subscription.", style = MaterialTheme.typography.labelLarge)
        }

        Panel {
            Text("What you get", style = MaterialTheme.typography.titleMedium, color = MaterialTheme.colorScheme.primary)
            Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                Icon(Icons.Filled.CheckCircle, contentDescription = null, tint = MaterialTheme.colorScheme.primary)
                Text("Save plant identifications, photos and personal notes in your Journal.")
            }
            Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                Icon(Icons.Filled.CheckCircle, contentDescription = null, tint = MaterialTheme.colorScheme.primary)
                Text("Remove all advertisements permanently.")
            }
            Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                Icon(Icons.Filled.CheckCircle, contentDescription = null, tint = MaterialTheme.colorScheme.primary)
                Text("Identification, safety information and offline use stay free.")
            }
        }

        if (premium) {
            Panel {
                Text("Premium is unlocked", style = MaterialTheme.typography.titleMedium, color = MaterialTheme.colorScheme.primary)
                Muted("Your Journal is ready and advertisements are turned off.")
            }
        } else {
            PrimaryButton(
                text = "Unlock for " + (price ?: "$1.99"),
                onClick = { activity?.let { container.premium.purchase(it) } },
                modifier = Modifier.fillMaxWidth(),
                enabled = online && ownershipChecked && productAvailable && BuildConfig.PLAY_LICENSE_KEY.isNotBlank() && !busy && activity != null,
            )
            QuietButton(
                text = if (busy) "Checking Google Play..." else "Restore purchase",
                onClick = { container.premium.restorePurchases() },
                modifier = Modifier.fillMaxWidth(),
                enabled = online && !busy && BuildConfig.PLAY_LICENSE_KEY.isNotBlank(),
            )
            if (BuildConfig.PLAY_LICENSE_KEY.isBlank()) {
                Muted("Purchase verification is not configured yet. Purchases are disabled until the Play Console license key is added.")
            } else if (!online) {
                Muted("Connect to Google Play to purchase or restore. Existing Premium access works offline.")
            } else if (!ownershipChecked) {
                Muted("Checking your Google Play purchases...")
            } else if (!productAvailable) {
                Muted("The Google Play purchase item is not available yet. Try again later.")
            }
        }

        message?.let { Panel { Muted(it) } }
        Muted("Your Journal is stored on this phone. Uninstalling the app or clearing its data removes local entries.")
    }
}
