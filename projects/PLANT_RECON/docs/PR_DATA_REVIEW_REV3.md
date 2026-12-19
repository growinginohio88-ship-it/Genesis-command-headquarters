# Plant Recon — DATA-01 / DATA-02 cross-review (Rev 3)
CEO direction, 2026-12-17. M1-AO is Muse, the lead Muse team member, and succeeds Grok in former quality/risk roles. Grok and Gemini are demoted; Gemini assists Muse in review. ChatGPT retains DATA-01 and DATA-02 ownership.

## PR-REVIEW-01 — Gemini (botanical evidence review)
- Independently check source-linked profiles, canonical names, synonyms and authority conflicts. Prioritize the two browse-only disputed taxa, deficient coverage and hazardous/lookalike references.
- Review ordinary development photos against actual source evidence and botanical traits. Do not accept community labels alone. For each reviewed record return immutable photo ID, SHA256, proposed label, evidence URL, reviewer identity, confidence, and pass/hold/reject with reasons. Do not assign new labels without evidence.
- Mark dangerous taxa, fungi/lichens and unresolved identities for qualified specialist review. No medical, edible or toxicity clearance.
- Return corrections to DATA-02 at field level, preserving the previous value and citation.

## PR-REVIEW-02 — Muse (M1-AO, lead; visual dataset review)
- Independently examine development-only photos, especially ordinary-object candidates, ambiguous vegetation, image quality and duplicate/specimen overlap.
- Return a record-level pass/hold/reject ledger with source ID, SHA256, visible subject, quality reason, suspected duplicate IDs and reviewer identity. Distinguish actual photographs from derivatives and illustrations.
- Cross-check catalog reference images against their labels and preserve all existing UI and safety boundaries.
- Do not access restricted final-test photos, encryption keys, or training-time evaluation labels. Do not approve copyright or specialist-level botanical identity.

## Muse (M1-AO) — quality and risk oversight
- Inherits Grok's former oversight roles. Compare the two independent AI review returns against source provenance and the current scope. Escalate disagreements and missing evidence to CEO; report real counts, not assumed approvals.
- Preserve the locked test set and reject attempts to treat AI review as a qualified human signoff. No scope, build or release authorization beyond CEO's explicit decisions.

## Handoff and acceptance
Use CEO-authorized private development packages from the existing Genesis Entertainment Plant Recon archive; provide each reviewer only their relevant files and no restricted final-test material. Actual reviews must be performed independently and returned; this document records assignments, not completed reviews.
CC BY 2.0 eligibility now allowed subject to actual per-image source/license/attribution verification. First-pass reference catalog is complete; only verified ordinary species with sufficient eligible development coverage may enter a limited recognition research tranche. Unsupported species remain encyclopedia-only. All full production, safety, final evaluation, offline and 100 MB requirements remain intact. No build or publication.


## Rev 4 — M1-AO independent review response (2026-12-18)
CEO reassigned the entire cross-review to Muse (M1-AO) after Gemini encountered access issues. Muse independently verified 17/17 package hashes, catalog counts and test segregation; actual ordinary-photo visual review was blocked by missing image shards. Nine replacement development-only photo ZIPs (400 images each, last 399; 15.2–16.2 MB each) now contain all 3,599 exact existing derivatives with per-image manifests; all three original shard hashes and all derivative hashes verified locally. The private Drive folder `Muse Review - Rev 4` contains the nine batches and a corrected main package; listing readback confirms all ten file names and sizes. No public data or test material uploaded. DATA-02 Rev 4 evidence: 712 missing source/publisher metadata fields backfilled from existing catalog URL mappings or URL-host identifiers (not fresh verification); 100 common names match pre-existing provenance, 82 DB display names reconciled while retaining aliases; three stale catalog flags changed to source-cited unreviewed. The previous 95/97 discrepancy is two out-of-priority species, Cicuta maculata and Solanum lycopersicum; new totals 98/100 priority, 100/1566 overall cited-unreviewed. Two disputed taxa stay browse-only. New reproducible ledgers show 202 exact and 100 FTS checks pass; integrity and foreign key checks pass; safety tables unchanged. Updated database is a private candidate, not integrated into Android. No independent photo signoff, qualified specialist review, production approval, new training, APK build or publishing. Muse should review actual individual photos and source facts; CEO retains authority over partial clone cleanup. 


## Rev 7 — controlling CEO scope correction, 2026-12-18
Full North American roster is the minimum product target, not the 100-priority or smaller research roster. See [PR_NORTH_AMERICA_SCOPE_REV7.md](PR_NORTH_AMERICA_SCOPE_REV7.md). Prior limited tranches are historical research only and may not satisfy prototype/product acceptance. The full continental taxonomic inventory, rights-cleared imagery, coverage evidence, encyclopedia, scalable offline recognition and specialist safety validation are open. No current species roster has been validated for production; preserve uncertainty, frozen test and safety gates. Existing 100-species data and review work remain reusable, not a substitute for continental completion. No APK, merge or publication authorization inferred.
