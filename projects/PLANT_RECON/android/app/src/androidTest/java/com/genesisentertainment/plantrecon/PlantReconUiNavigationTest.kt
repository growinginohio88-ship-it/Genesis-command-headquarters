package com.genesisentertainment.plantrecon

import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasSetTextAction
import androidx.compose.ui.test.hasAnyAncestor
import androidx.compose.ui.test.hasTestTag
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performTextInput
import androidx.compose.ui.test.performImeAction
import androidx.compose.ui.test.performScrollTo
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
    fun homeExplainsResearchBuildAndKeepsTheFiveMainTabs() {
        compose.onNodeWithText("Plant Recon").assertIsDisplayed()
        compose.onNodeWithText("Research build").performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("Coverage varies by group", substring = true).performScrollTo().assertIsDisplayed()

        listOf("Home", "Identify", "Doctor", "Browse", "Journal").forEach { label ->
            compose.onNode(hasText(label) and hasAnyAncestor(hasTestTag("main-bottom-navigation"))).assertIsDisplayed()
        }
    }

    @Test
    fun photoToolsHelpOpensAndClosesWithoutLeavingIdentify() {
        compose.onNodeWithText("Identify a plant").performClick()
        compose.onNodeWithText("What does the photo show?").assertIsDisplayed()
        compose.onNodeWithContentDescription("Help about Using photo tools").performClick()
        compose.onNodeWithText("Using photo tools").assertIsDisplayed()
        compose.onNodeWithText("Got it").performClick()
        compose.onNodeWithText("What does the photo show?").assertIsDisplayed()
    }

    @Test
    fun browseHelpExplainsCatalogLimits() {
        compose.onNodeWithText("Browse").performClick()
        compose.onNodeWithText("Encyclopedia").assertIsDisplayed()
        compose.onNodeWithContentDescription("Help about About the field guide").performClick()
        compose.onNodeWithText("About the field guide").assertIsDisplayed()
        compose.onNodeWithText("Got it").performClick()
        compose.onNodeWithText("Encyclopedia").assertIsDisplayed()
    }

    @Test
    fun homeSearchOpensTheOfflineFieldGuide() {
        compose.onNode(hasSetTextAction()).performTextInput("maple")
        compose.onNode(hasSetTextAction()).performImeAction()
        compose.onNodeWithText("Encyclopedia").assertIsDisplayed()
    }

    @Test
    fun doctorAndJournalExplainTheirCurrentBetaStates() {
        compose.onNodeWithText("Doctor").performClick()
        compose.onNodeWithText("Plant Doctor").assertIsDisplayed()
        compose.onNodeWithText("Unavailable in this prototype").assertIsDisplayed()

        compose.onNodeWithText("Browse").performClick()
        compose.onNodeWithText("Journal").performClick()
        compose.onNodeWithText("Premium feature").assertIsDisplayed()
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
        compose.onNodeWithText("Photo ID supported").assertDoesNotExist()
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
