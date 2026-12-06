# Honor of Empires — Claude master review handoff
December 5, 2026 | Pre-packaging checkpoint | Internal review only

## Review target
Use current main (the full source under honor-of-empires), not superseded work branches. Latest gameplay/asset-routing baseline: a3b974c4b0510f11e312c78277426b9e7678aaa6. Current status: PROJECT_STATUS/HONOR_OF_EMPIRES.md. Prior passing source: 9819389988b71cf8c8663b085f550332f2260b4d; reliability run 47584131595 and Android/emulator run 47584131505. Newer changes require their own results. Preserve 807 territory frozen world, eight eras, Android landscape/offline orientation, compact user controls and question-mark help. Never simplify the actual strategic options to reduce clutter.

## CEO's acceptance principles
Growth should reward the player and make the realm easier to manage. Every need should have multiple practical alternatives through laws, technology, religion, leaders, infrastructure, diplomacy, trade and national decisions. Influence funds valuable optional improvements, higher-level decisions and aggressive diplomacy; avoid mandatory drains. Uranium and advanced fuels should matter in equipment, reactors and appropriate operations, not as abstract penalties. Different nations and strategies must remain viable. No new systems merely to increase counts, no unauthorized public publication.

## Review sequence
1. Reconcile current branch and all committed work. Review economic flow, passive influence costs, optional remedies, resource pricing, tech/era gates, AI/manual/automation parity, war exhaustion and recovery. Verify the latest new regression tests.
2. Examine four-phase battles, long contested battles, morale/fatigue/withdrawal, siege/raid, air/naval/orbital operations and equipment-accurate audio. CEO-authorized final refinement removes the forced final-phase winner; contested operations repeat while fit and resolve through collapse, morale failure, withdrawal or peace. Population and mobilisation now transition gradually across breakthroughs with historical starts unchanged. Review actual balance and save compatibility rather than reintroducing automatic battle deadlines or abrupt demographic jumps.
3. Check laws, decisions, Great People, government-specific council automation, faith conversion, diplomatic claims and intelligence for meaningful alternatives rather than dominant choices. Check that every actual control is reachable and era-appropriate, with small help popups rather than crowded text.
4. Review asset routing and install WO-026 add-on before the complete art-inclusive build. Retain existing WO-025 fallback art, WO-022 CEO hold and legacy assets pending acceptance. No need to request 30 clips again.
5. Produce an internal review candidate and compare exact APK/AAB size, build revision and native launch result. Existing workflow uses debug APK and unsigned Play AAB; no public release. Compact encoding is optional and has not yet been proven to meet 100 MB.

## WO-026 add-on
Archive Honor-of-Empires-WO026-Complete-Runtime.zip, 22,437,662 bytes, SHA256 7c697c8d08ab4adf231c04615c5899badcdf4a7f9265c059c9999d269aeefea8.
Upload the exact ZIP into honor-of-empires/asset-staging/ on main. The checksum-pinned installer verifies all files and commits the 30 MP4s, 30 WebP posters, manifest and populated registry together, then requests fresh internal artifacts. Alternatively run python3 honor-of-empires/native/tools/install_wo026.py /path/to/Honor-of-Empires-WO026-Complete-Runtime.zip in a checkout and commit the installed files. Native prepare/verify checks every hash. Asset delivery is locally verified, not yet on GitHub; inspect frame quality and historical suitability, not merely file existence. All 30 source clips recovered. No silent substitutions. Fallbacks remain in the baseline.

## Packaging checklist
- Exact source SHA and clean reviewed checkout.
- CI success on that source and fresh native build, with dependency retry only for transient failures.
- Offline media/registry consistency and Android manifest API 36.
- Separate source review archive (no binary art/audio); APK for internal review, unsigned AAB for later signing, reproducible build manifest.
- Device and extended campaign acceptance remain explicitly open under existing hold. Master review is not release certification. No build-size claim until measured.

## CEO-authorized refinement checkpoint
PR #129 contains the ongoing-battle, morale, demographic and casualty-accounting refinement. Review the actual merged main revision and its corresponding checks; earlier passing runs are not proof of later commits. The installer has been exercised on the exact runtime archive, not a synthetic placeholder. Actual runtime media transfer, visual/audio listening, extended eight-era balance and physical-device acceptance remain open. No unapproved features or public release.
