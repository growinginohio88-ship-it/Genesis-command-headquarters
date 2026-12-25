package com.genesisentertainment.plantrecon

import android.Manifest
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.isEnabled
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.rules.ExternalResource
import org.junit.runner.RunWith

/** Takes a real picture through the device camera from the opening screen. */
@RunWith(AndroidJUnit4::class)
class LiveCameraTest {
    @get:Rule(order = 0)
    val permission = object : ExternalResource() {
        override fun before() {
            val i = InstrumentationRegistry.getInstrumentation()
            i.uiAutomation.executeShellCommand("pm grant ${i.targetContext.packageName} ${Manifest.permission.CAMERA}").close()
            Thread.sleep(1_000)
        }
    }

    @get:Rule(order = 1)
    val compose = createAndroidComposeRule<MainActivity>()

    @Test
    fun shutterTakesAPhotoAndNewScanReturnsToTheCamera() {
        val session = (compose.activity.application as PlantReconApplication).container.session
        waitFor(hasContentDescription("Capture photo") and isEnabled())
        // The gallery button sits to the left of the shutter.
        val shutter = compose.onNodeWithContentDescription("Capture photo").assertIsDisplayed().fetchSemanticsNode().boundsInRoot
        val gallery = compose.onNodeWithContentDescription("Choose from gallery").assertIsDisplayed().fetchSemanticsNode().boundsInRoot
        assertTrue(gallery.right < shutter.left)

        // The preview needs a moment before the camera can take a picture.
        Thread.sleep(3_000)
        compose.onNodeWithContentDescription("Capture photo").performClick()
        waitFor(hasText("New scan") and isEnabled())
        assertEquals(1, session.photos.value.size)

        compose.onNodeWithText("New scan").performScrollTo().performClick()
        waitFor(hasContentDescription("Capture photo"))
        assertEquals(0, session.photos.value.size)
    }

    private fun waitFor(matcher: SemanticsMatcher) {
        compose.waitUntil(45_000) { compose.onAllNodes(matcher).fetchSemanticsNodes().isNotEmpty() }
        compose.waitForIdle()
    }
}
