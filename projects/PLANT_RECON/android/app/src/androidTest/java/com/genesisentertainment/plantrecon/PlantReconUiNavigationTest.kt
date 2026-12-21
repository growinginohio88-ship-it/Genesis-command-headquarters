package com.genesisentertainment.plantrecon

import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasSetTextAction
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performTextInput
import androidx.test.ext.junit.runners.AndroidJUnit4
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith

/** Real activity-level checks for the first-time closed-beta journeys and contextual help. */
@RunWith(AndroidJUnit4::class)
class PlantReconUiNavigationTest {
    @get:Rule
    val compose = createAndroidComposeRule<MainActivity>()

    @Test
    fun homeExplainsClosedBetaAndKeepsTheFiveMainTabs() {
        compose.onNodeWithText("Plant Recon").assertIsDisplayed()
        compose.onNodeWithText("CLOSED BETA").assertIsDisplayed()
        compose.onNodeWithText("Coverage varies by group", substring = true).assertIsDisplayed()

        listOf("Home", "Identify", "Doctor", "Browse", "Journal").forEach { label ->
            compose.onNodeWithText(label).assertIsDisplayed()
        }
    }

    @Test
    fun photoToolsHelpOpensAndClosesWithoutLeavingIdentify() {
        compose.onNodeWithText("Explore a photo").performClick()
        compose.onNodeWithText("Photo tools").assertIsDisplayed()
        compose.onNodeWithContentDescription("Help about Using photo tools").performClick()
        compose.onNodeWithText("Using photo tools").assertIsDisplayed()
        compose.onNodeWithText("Got it").performClick()
        compose.onNodeWithText("Photo tools").assertIsDisplayed()
    }

    @Test
    fun browseHelpExplainsCatalogLimits() {
        compose.onNodeWithText("Browse").performClick()
        compose.onNodeWithText("Browse the field guide").assertIsDisplayed()
        compose.onNodeWithContentDescription("Help about About the field guide").performClick()
        compose.onNodeWithText("About the field guide").assertIsDisplayed()
        compose.onNodeWithText("Got it").performClick()
        compose.onNodeWithText("Browse the field guide").assertIsDisplayed()
    }

    @Test
    fun homeSearchOpensTheOfflineFieldGuide() {
        compose.onNode(hasSetTextAction()).performTextInput("maple")
        compose.onNodeWithText("Search offline catalog").performClick()
        compose.onNodeWithText("Browse the field guide").assertIsDisplayed()
    }

    @Test
    fun doctorAndJournalExplainTheirCurrentBetaStates() {
        compose.onNodeWithText("Doctor").performClick()
        compose.onNodeWithText("Plant Doctor").assertIsDisplayed()
        compose.onNodeWithText("Unavailable in this prototype").assertIsDisplayed()

        compose.onNodeWithText("Browse").performClick()
        compose.onNodeWithText("Journal").performClick()
        compose.onNodeWithText("My Journal").assertIsDisplayed()
    }


    @Test
    fun browseResolvesCuratedSynonymToAcceptedTaxon() {
        compose.onNodeWithText("Browse").performClick()
        compose.onNode(hasSetTextAction()).performTextInput("Rhus radicans")
        compose.onNodeWithText("Search").performClick()
        compose.onNodeWithText("Exact name: Rhus radicans").assertIsDisplayed()
        compose.onNode(hasContentDescription("Open profile: Poison ivy", substring = true)).assertIsDisplayed()
        compose.onNode(hasContentDescription("Open profile: Poison ivy", substring = true)).performClick()
        compose.onNodeWithText("Toxicodendron radicans").assertIsDisplayed()
        compose.onNodeWithText("Browse only").assertIsDisplayed()
    }

    @Test
    fun settingsShowsPrivacyAndReturnsToHome() {
        compose.onNodeWithContentDescription("Settings").performClick()
        compose.onNodeWithText("Settings").assertIsDisplayed()
        compose.onNodeWithText("Privacy").assertIsDisplayed()
        compose.onNodeWithContentDescription("Back").performClick()
        compose.onNodeWithText("Plant Recon").assertIsDisplayed()
    }
}
