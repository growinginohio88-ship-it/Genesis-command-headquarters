package com.genesisentertainment.plantrecon.monetization

import com.genesisentertainment.botanical.safety.NoticeKind
import com.genesisentertainment.botanical.safety.NoticeLevel
import com.genesisentertainment.botanical.safety.SafetyNotice
import com.genesisentertainment.plantrecon.ui.Routes

/** Where ads may appear (owner requirement, 2026-12-28). Premium, network and consent are checked separately. */
object AdPlacement {
    // Free users only ever reach the upgrade offer on the Journal, entry and Premium pages.
    private val bannerPages = setOf(
        Routes.ENCYCLOPEDIA, Routes.JOURNAL, Routes.ENTRY, Routes.PREMIUM, Routes.SETTINGS, Routes.CREDITS,
    ).mapTo(HashSet()) { it.substringBefore('?') }

    /** [route] is the destination route, with or without its query part. */
    fun bannerAllowed(route: String?, identifyShowsSafeResult: Boolean, profileAllowsBanner: Boolean = false): Boolean =
        when (val page = route?.substringBefore('?')) {
            null -> false
            // The live camera shares this route with the result, so the session decides.
            Routes.IDENTIFY -> identifyShowsSafeResult
            Routes.PROFILE -> profileAllowsBanner
            else -> page in bannerPages
        }

    /**
     * True when a result carries a real danger warning, which must never share the screen with an ad.
     * Every result also carries general advice such as "do not eat this" or "no safety information has
     * been reviewed". Those are not danger warnings: counting them would block every ad after a scan.
     */
    fun warnsOfDanger(hazardReviewActive: Boolean, notices: List<SafetyNotice>): Boolean =
        hazardReviewActive || notices.any { it.level == NoticeLevel.CRITICAL || it.kind in dangerKinds }

    private val dangerKinds = setOf(
        NoticeKind.DOCUMENTED_HAZARD, NoticeKind.GROUP_HAZARD,
        NoticeKind.DANGEROUS_CANDIDATE_POSSIBLE, NoticeKind.DANGEROUS_LOOKALIKE, NoticeKind.POSSIBLE_HAZARD,
    )
}
