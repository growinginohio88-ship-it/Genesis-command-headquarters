package com.genesisentertainment.plantrecon

import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasSetTextAction
import androidx.compose.ui.test.hasAnyAncestor
import androidx.compose.ui.test.hasTestTag
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.performScrollToNode
import androidx.compose.ui.test.hasClickAction
import androidx.compose.ui.test.hasScrollAction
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
        compose.onNodeWithText("PLANT RECON").assertIsDisplayed()
        compose.onNodeWithText("Research build").performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("Coverage varies by group", substring = true).performScrollTo().assertIsDisplayed()

        listOf("Home", "Identify", "Doctor", "Browse", "Journal").forEach { label ->
            compose.onNode(hasText(label) and hasAnyAncestor(hasTestTag("main-bottom-navigation"))).assertIsDisplayed()
        }
    }

    @Test
    fun photoToolsHelpOpensAndClosesWithoutLeavingIdentify() {
        compose.onNodeWithText("Identify a plant").performClick()
        compose.onNodeWithText("Photograph one plant").assertIsDisplayed()
        compose.onNodeWithContentDescription("Help about Using photo tools").performClick()
        compose.onNodeWithText("Using photo tools").assertIsDisplayed()
        compose.onNodeWithText("Got it").performClick()
        compose.onNodeWithText("Photograph one plant").assertIsDisplayed()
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
    fun fieldGuideButtonOpensOfflineSearch() {
        compose.onNodeWithText("Field guide").performScrollTo().performClick()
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
    fun poisonousPlantsAreOneTapFromHome() {
        compose.onNodeWithText("Poisonous").performScrollTo().performClick()
        compose.onNodeWithText("Encyclopedia").assertIsDisplayed()
        val hazards = hasContentDescription("Known hazard", substring = true)
        compose.waitUntil(20_000) { compose.onAllNodes(hazards).fetchSemanticsNodes().isNotEmpty() }
    }

    @Test
    fun exploreTileOpensMatchingPlants() {
        compose.onNodeWithText("Browse").performClick()
        compose.onNodeWithText("Poisonous").performScrollTo().performClick()
        compose.onNodeWithText("Encyclopedia").assertIsDisplayed()
        val hazards = hasContentDescription("Known hazard", substring = true)
        compose.waitUntil(20_000) { compose.onAllNodes(hazards).fetchSemanticsNodes().isNotEmpty() }
    }

    @Test
    fun creditsNameThePhotographersOffline() {
        compose.onNodeWithContentDescription("Settings").performClick()
        compose.onNodeWithText("Licenses & Credits").performScrollTo().performClick()
        compose.waitUntil(10_000) { compose.onAllNodes(hasText("Photos behind photo ID")).fetchSemanticsNodes().isNotEmpty() }
        compose.onNode(hasScrollAction()).performScrollToNode(hasText("photographers", substring = true) and hasClickAction())
        compose.onNode(hasText("photographers", substring = true) and hasClickAction()).performClick()
        compose.onNode(hasScrollAction()).performScrollToNode(hasText("Photographers whose CC BY 4.0 photos were used"))
        compose.onNodeWithText("Photographers whose CC BY 4.0 photos were used").assertIsDisplayed()
    }


    @Test
    fun browseResolvesCuratedSynonymToAcceptedTaxon() {
        compose.onNodeWithText("Browse").performClick()
        compose.onNode(hasSetTextAction()).performTextInput("Rhus radicans")
        compose.onNode(hasSetTextAction()).performImeAction()
        // The search runs off the main thread.
        compose.waitUntil(20_000) { compose.onAllNodes(hasText("Exact name: Rhus radicans")).fetchSemanticsNodes().isNotEmpty() }
        compose.waitForIdle()
        compose.onNodeWithText("Exact name: Rhus radicans").assertIsDisplayed()
        compose.onNode(hasContentDescription("Open profile: Poison ivy", substring = true)).assertIsDisplayed()
        compose.onNode(hasContentDescription("Open profile: Poison ivy", substring = true)).performClick()
        // The page loads off the main thread and the list behind it fades out.
        compose.waitUntil(20_000) { compose.onAllNodes(hasText("Safety")).fetchSemanticsNodes().isNotEmpty() }
        compose.waitForIdle()
        compose.onNodeWithText("Toxicodendron radicans").assertIsDisplayed()
        compose.onNodeWithText("Photo ID supported").assertDoesNotExist()
    }

    @Test
    fun settingsShowsPrivacyAndReturnsToHome() {
        compose.onNodeWithContentDescription("Settings").performClick()
        compose.onNodeWithText("Settings").assertIsDisplayed()
        compose.onNodeWithText("Privacy").assertIsDisplayed()
        compose.onNodeWithContentDescription("Back").performClick()
        compose.onNodeWithText("PLANT RECON").assertIsDisplayed()
    }
}
