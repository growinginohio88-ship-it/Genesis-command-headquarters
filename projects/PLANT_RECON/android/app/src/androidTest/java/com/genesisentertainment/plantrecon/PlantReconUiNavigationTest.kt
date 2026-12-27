package com.genesisentertainment.plantrecon

import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.assert
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.assertIsEnabled
import androidx.compose.ui.test.assertIsNotEnabled
import androidx.compose.ui.test.assertIsOff
import androidx.compose.ui.test.assertIsOn
import androidx.compose.ui.test.assertIsSelected
import androidx.compose.ui.test.hasAnyAncestor
import androidx.compose.ui.test.hasClickAction
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasScrollAction
import androidx.compose.ui.test.hasSetTextAction
import androidx.compose.ui.test.hasTestTag
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.isDisplayed
import androidx.compose.ui.test.isHeading
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performImeAction
import androidx.compose.ui.test.performScrollTo
import androidx.compose.ui.test.performScrollToNode
import androidx.compose.ui.test.performTextInput
import androidx.compose.ui.test.performTextReplacement
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.test.ext.junit.runners.AndroidJUnit4
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith

/** Real activity-level checks for the first-time closed-beta journeys and contextual help. */
@RunWith(AndroidJUnit4::class)
class PlantReconUiNavigationTest {
    @get:Rule
    val compose = createAndroidComposeRule<MainActivity>()

    private fun tab(label: String) = compose.onNode(hasText(label) and hasAnyAncestor(hasTestTag("main-bottom-navigation")))
    private fun dismissWelcomeIfShown() {
        val continueLite = hasText("Continue with Lite") and hasClickAction()
        compose.waitUntil(10_000L) {
            compose.onAllNodes(continueLite).fetchSemanticsNodes().isNotEmpty() ||
                compose.onAllNodes(hasTestTag("main-bottom-navigation")).fetchSemanticsNodes().isNotEmpty()
        }
        if (compose.onAllNodes(continueLite).fetchSemanticsNodes().isNotEmpty()) {
            compose.onNode(continueLite).performClick()
        }
        compose.waitForIdle()
    }
    private fun openTab(label: String) { dismissWelcomeIfShown(); tab(label).performClick(); compose.waitForIdle() }

    @Test
    fun opensOnTheCameraWithThreeTabs() {
        dismissWelcomeIfShown()
        compose.onNodeWithText("PLANT RECON").assertIsDisplayed()
        listOf("Identify", "Encyclopedia", "Journal").forEach { tab(it).assertIsDisplayed() }
        tab("Identify").assertIsSelected()
        listOf("Home", "Doctor", "Browse").forEach { compose.onNodeWithText(it).assertDoesNotExist() }
        // The gallery button is there with or without camera permission.
        val gallery = hasContentDescription("Choose from gallery") or hasText("Choose from gallery")
        compose.onNode(gallery and hasClickAction()).assertIsDisplayed().assertIsEnabled()
    }

    @Test
    fun freeJournalShowsPremiumUnlock() {
        openTab("Journal")
        compose.onNodeWithText("Plant Recon Premium").assertIsDisplayed()
        compose.onNodeWithText("Unlock for $1.99").assertIsDisplayed()
        compose.onNodeWithText("One-time purchase. No subscription.").assertIsDisplayed()
        compose.onNodeWithText("Write a post").assertDoesNotExist()
    }

    @Test
    fun plantProblemGuideUsesTheSoilAnswer() {
        openTab("Encyclopedia")
        compose.onNodeWithText("What's wrong with my plant?").performScrollTo().performClick()
        waitFor(hasText("Tap everything you see"))
        compose.onNode(hasText("Tap everything you see") and hasClickAction()).assertIsNotEnabled()
        compose.onNodeWithText("Plant").performClick()
        compose.onNodeWithText("Drooping or wilting").performScrollTo().performClick()
        compose.onNodeWithText("Next, 1 sign picked").performClick()
        compose.onNodeWithText("Dry").performScrollTo().performClick()
        waitFor(hasText("Not enough water", substring = true))
        compose.onNodeWithText("Fits best", substring = true).assertIsDisplayed()
        compose.onNodeWithText("Too much water or root rot", substring = true).assertDoesNotExist()
        // Back steps through the soil question to the pictures, which stay picked.
        compose.onNodeWithContentDescription("Back").performClick()
        compose.onNodeWithText("How does the soil feel?").assertIsDisplayed()
        compose.onNodeWithContentDescription("Back").performClick()
        compose.onNodeWithText("Drooping or wilting").performScrollTo().assertIsOn()
    }

    @Test
    fun plantPageShowsGrowingNeedsWithoutInventingThem() {
        openTab("Encyclopedia")
        compose.onNode(hasSetTextAction()).performTextInput("Asclepias tuberosa")
        compose.onNode(hasSetTextAction()).performImeAction()
        val profile = hasContentDescription("(Asclepias tuberosa)", substring = true)
        waitFor(profile)
        compose.onNode(profile).performClick()
        waitFor(hasText("Growing needs"))
        compose.onNodeWithText("Little").performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("Full sun").performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("Soggy soil").performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("Deep shade").performScrollTo().assertIsDisplayed()
    }

    @Test
    fun settingsHoldsPrivacyAndLocationAndReturnsToTheCamera() {
        dismissWelcomeIfShown()
        compose.onNodeWithContentDescription("Settings").performClick()
        compose.onNode(hasText("Settings") and isHeading()).assertIsDisplayed()
        compose.onNodeWithContentDescription("Use my approximate location").performScrollTo().assertIsOff()
        compose.onNodeWithText("Privacy").performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("Unlock Journal + remove ads").performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("Privacy policy").performScrollTo().performClick()
        // The settings page can remain in the semantics tree underneath the policy screen.
        // Match the visible policy node rather than using an unsupported collection helper.
        compose.onNode(
            hasText("Google Mobile Ads may process technical and advertising information", substring = true) and isDisplayed()
        ).performScrollTo().assertIsDisplayed()
        compose.onNodeWithContentDescription("Back").performClick()
        compose.onNodeWithText("PLANT RECON").assertIsDisplayed()
    }

    /** On a slow device the keyboard is still sliding when the next tap lands, and it moves the button away. */
    private fun hideKeyboard() {
        val window = compose.activity.window
        compose.runOnUiThread { WindowCompat.getInsetsController(window, window.decorView).hide(WindowInsetsCompat.Type.ime()) }
        compose.waitUntil(10_000) { ViewCompat.getRootWindowInsets(window.decorView)?.isVisible(WindowInsetsCompat.Type.ime()) != true }
        compose.waitForIdle()
    }

    private fun waitFor(matcher: SemanticsMatcher) {
        compose.waitUntil(20_000) { compose.onAllNodes(matcher).fetchSemanticsNodes().isNotEmpty() }
        compose.waitForIdle()
    }

    @Test
    fun browseHelpExplainsCatalogLimits() {
        openTab("Encyclopedia")
        compose.onNode(hasText("Encyclopedia") and isHeading()).assertIsDisplayed()
        compose.onNodeWithContentDescription("Help about About the field guide").performClick()
        compose.onNodeWithText("About the field guide").assertIsDisplayed()
        compose.onNodeWithText("Got it").performClick()
        compose.onNode(hasText("Encyclopedia") and isHeading()).assertIsDisplayed()
    }

    @Test
    fun exploreTileOpensMatchingPlants() {
        openTab("Encyclopedia")
        compose.onNodeWithText("Poisonous").performScrollTo().performClick()
        compose.onNode(hasText("Encyclopedia") and isHeading()).assertIsDisplayed()
        val hazards = hasContentDescription("Known hazard", substring = true)
        compose.waitUntil(20_000) { compose.onAllNodes(hazards).fetchSemanticsNodes().isNotEmpty() }
    }

    @Test
    fun creditsNameThePhotographersOffline() {
        dismissWelcomeIfShown()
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
        openTab("Encyclopedia")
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
}
