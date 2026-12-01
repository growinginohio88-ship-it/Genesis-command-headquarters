# Honor of Empires — Art Implementation Readiness
**Date:** 2026-12-01  
**Authority:** ART-REGISTER-001 / CEO conditional approval  
**Integration owner:** ChatGPT under ENG-011

## Executive status

The CEO has conditionally approved delivered art that fits the established Honor of Empires direction. ART-WO-009 (334 technology icons) and ART-WO-010 (30 Ancient flags + 30 Ancient emblems) are approved for integration preparation. ART-WO-005 and ART-WO-006 are also recorded as approved in the master art register based on prior CEO sign-off/review.

**No new art assets have yet been committed into the runtime tree by this readiness update.** A staging archive, `ART_WO_009_010_RUNTIME_ASSETS_READY.zip`, has been prepared and verified in the current handoff. It contains 394 optimized runtime images (334 tech icons, 30 flags, 30 transparent emblems) plus a SHA-256 manifest and destination paths. It is not yet committed to GitHub; ChatGPT must stage it on the integration branch and wire it through ENG-011.

## Ready to implement

### ART-WO-009 — Technology icons
- 334 unique 1024×1024 PNG masters across eight eras.
- Five derivatives per master: 256/128/64/48px PNG and 256px WebP.
- All 334 masters and all 1,670 derivatives are present in the eight uploaded archives.
- 256px WebP runtime set totals approximately 6.55 MiB.
- Visual family is coherent on the eight delivered contact sheets; Muse's per-era QA notes report the icons pass 48px readability review.
- Current code: `honor-of-empires/web/src/ui/art.js`, function `techSquareArt(tech)`, currently maps technology to 32 generic art files by keyword. The active runtime registry is `honor-of-empires/web/src/data/rules.js` (`TECHS` / `TECH_BY_ID`), assembled from base technologies plus `combat.js`, `tech_tree.js`, and `era_gates.js`. Its source arrays contain 334 unique active technology IDs (110 base + 20 combat + 96 bonus + 108 era-gate technologies), matching the 334 unique delivered icon masters by count.
- Required implementation: add exact technology-ID lookup to the new icon assets; keep current heuristic resolver as fallback; use 256px WebP at runtime. Keep masters and 48px review strips out of the Android runtime bundle.

### ART-WO-010 — Ancient flags and emblems
- 30 flag masters and 30 shield-emblem masters, each 1024×1024.
- Flags have 256/128/64/48px PNG derivatives.
- Emblems have transparent cutouts and 256/128/64/48px PNG derivatives.
- Asset IDs run contiguously from 001 to 030.
- Runtime Ancient roster data is in `honor-of-empires/web/src/data/roster.js`.
- Required implementation: map each `NAT_ANCIENT_###` roster ID to its corresponding flag and emblem asset. Use the new set only for those 30 Ancient entries; preserve procedural generation for all other nations and eras.

## Required before code integration

1. **WO-009 active tech crosswalk — COMPLETE; file manifest verification remains.** The committed `ART-WO-009_Active_Tech_ID_Crosswalk.json` maps all 334 live technology IDs to expected asset IDs and runtime paths. Its per-era counts match the delivered package counts exactly. The final staged-file manifest must still record actual file paths, dimensions, byte sizes, and SHA-256, and confirm exact expected-vs-present filename equality. The individual ZIP manifests retain stale intermediate progress statuses.
2. **Active technology registry crosswalk.** Compare all 334 asset IDs to the actual active technology IDs in `honor-of-empires/web/src/data/rules.js` (`TECHS` / `TECH_BY_ID`), including technologies appended from `combat.js`, `tech_tree.js`, and `era_gates.js` and display names. Record exact matches, aliases, duplicate-name variants, retired IDs, and any icon with no live technology. Do not wire by loose substring matching.
3. **WO-010 roster mapping — COMPLETE.** A 30-row manifest is committed at `projects/HONOR_OF_EMPIRES/Production/manifests/ART-WO-010_Ancient_Roster_Mapping.json`, mapping flag/emblem IDs to `rosterId`, runtime ID, nation name, people group, roster color, and flag description. It is sourced from the live runtime roster because the CSV cited in Muse's QA notes is not present at the cited repository path.
4. **Binary staging — package prepared.** `ART_WO_009_010_RUNTIME_ASSETS_READY.zip` contains the 394 approved runtime derivatives, destination paths, and per-file SHA-256 manifest. Copy these files into the game asset tree on the integration branch. Do not commit contact sheets, raw masters, originals, or every review size into the Android bundle. Preserve source masters in production/archive storage.
5. **Art Bible v0.2 source — documentation follow-up.** Add the actual canonical Art Bible v0.2 file to GitHub. WO-009 references §5/§5.2, but the source document was not found on main. Do not infer or recreate the document from QA notes. This is a source-of-truth blocker for future art commissions and audit completeness, but it does not block integration of the already CEO-approved WO-009/010 deliveries once their manifests, file staging, and runtime crosswalks are complete.
6. **Resolver and test coverage.** Update `art.js` under ENG-011. Add tests for every active tech ID, all 30 Ancient flag/emblem IDs, missing-asset fallback, and runtime asset existence.
7. **Build and mobile QA.** Run clean web build, Android asset packaging, launch smoke test, and check APK/AAB size. Verify the runtime actually requests WebP derivatives and no source master/contact sheet enters the build.
8. **Rollback mapping.** Keep the old 32-icon resolver and procedural flag generator available as fallbacks until the new paths pass integrated QA. Record exact files and commit SHA in WO-018.

## Size guidance

The 334 technology WebP runtime derivatives total approximately 6.55 MiB. Adding the 256px WO-010 flag and transparent emblem exports brings these two approved art libraries to approximately 12.44 MiB of runtime image assets. The 256px PNG derivatives total approximately 57.27 MiB and the 1024px masters approximately 537.12 MiB. Shipping all production masters would be wasteful. Use WebP runtime derivatives and keep masters in the production archive.

## Not yet ready / requires separate audit

- WO-002: six portrait masters are a pilot subset; framing correction/review remains and this is not the full portrait library.
- WO-003: Ancient unit art still in progress.
- WO-004: 24/24 delivered; final roster/era coverage QA remains.
- WO-007: 24 existing wonder images are reported; verify actual runtime coverage and quality before new art.
- WO-008: audit existing resource icons/resolver before commissioning.
- WO-011–017: inventory/resolver audit required before new commissions, with WO-015/017 especially requiring coordination with existing era-banner and procedural map systems.

## Ownership

- Muse: creative production and visual QA notes.
- Grok: independent art/technical QA.
- Gemini/Claude: engineering execution only when delegated.
- ChatGPT: canonical manifests, runtime mapping, resolver changes, integration, build checks, and WO-018 handoff.
- CEO: final approval of deviations, new art direction, and any scope expansion.

## Acceptance definition

WO-009 and WO-010 can be marked **Ready for Integration** after their consolidated manifests, binary staging, and live-data crosswalks are complete. The missing Art Bible v0.2 source remains a documentation follow-up, not a gate on these already approved packages. They can be marked **Integrated** only after resolver tests, clean build, Android packaging, and rollback verification pass.
