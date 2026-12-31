package com.genesisentertainment.plantrecon.monetization

import com.genesisentertainment.botanical.safety.NoticeKind
import com.genesisentertainment.botanical.safety.NoticeLevel
import com.genesisentertainment.botanical.safety.SafetyNotice
import com.genesisentertainment.plantrecon.ui.Routes
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class AdPlacementTest {
    private fun notice(level: NoticeLevel, kind: NoticeKind) = SafetyNotice(level, kind, "text")

    @Test
    fun bannersAppearOnEveryPageTheOwnerListed() {
        for (route in listOf(
            "${Routes.ENCYCLOPEDIA}?q={q}", Routes.JOURNAL, Routes.ENTRY, Routes.PREMIUM, Routes.SETTINGS,
        )) assertTrue(route, AdPlacement.bannerAllowed(route, identifyShowsSafeResult = false))
    }

    @Test
    fun profileOnlyAllowsAdsAfterHazardCheck() {
        assertFalse(AdPlacement.bannerAllowed(Routes.PROFILE, false))
        assertFalse(AdPlacement.bannerAllowed(Routes.PROFILE, false, profileAllowsBanner = false))
        assertTrue(AdPlacement.bannerAllowed(Routes.PROFILE, false, profileAllowsBanner = true))
    }

    @Test
    fun theLiveCameraHasNoBannerButAResultDoes() {
        assertFalse(AdPlacement.bannerAllowed(Routes.IDENTIFY, identifyShowsSafeResult = false))
        assertTrue(AdPlacement.bannerAllowed(Routes.IDENTIFY, identifyShowsSafeResult = true))
        assertFalse(AdPlacement.bannerAllowed(null, identifyShowsSafeResult = true))
    }

    @Test
    fun theAdviceOnEveryResultDoesNotBlockAds() {
        val ordinary = listOf(
            notice(NoticeLevel.WARNING, NoticeKind.NO_SAFETY_DATA),
            notice(NoticeLevel.WARNING, NoticeKind.UNCERTAIN_IDENTIFICATION),
            notice(NoticeLevel.CAUTION, NoticeKind.DO_NOT_CONSUME_ON_APP_ID),
        )
        assertFalse(AdPlacement.warnsOfDanger(hazardReviewActive = false, notices = ordinary))
    }

    @Test
    fun dangerWarningsBlockAds() {
        assertTrue(AdPlacement.warnsOfDanger(hazardReviewActive = true, notices = emptyList()))
        for (n in listOf(
            notice(NoticeLevel.CRITICAL, NoticeKind.WILD_MUSHROOM),
            notice(NoticeLevel.WARNING, NoticeKind.DOCUMENTED_HAZARD),
            notice(NoticeLevel.WARNING, NoticeKind.GROUP_HAZARD),
            notice(NoticeLevel.CRITICAL, NoticeKind.DANGEROUS_LOOKALIKE),
            notice(NoticeLevel.WARNING, NoticeKind.POSSIBLE_HAZARD),
        )) assertTrue(n.kind.name, AdPlacement.warnsOfDanger(hazardReviewActive = false, notices = listOf(n)))
    }
}
