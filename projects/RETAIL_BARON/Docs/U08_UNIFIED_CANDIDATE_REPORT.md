# Retail Baron — RB-U08 Unified Candidate Report

**Date:** 2026-12-20 · **Builder:** M1 · **Base:** canonical tree at U07 commit `d91ad76`
(plus the U08 version/copy changes in this commit) · **Program:** source consolidation
RB-U01–U08 under GPT's rulings, approved by Mark Ortolani, CEO, 2026-12-20
(`Docs/CONSOLIDATION_CHARTER.md`).

## The candidate

| Item | Value |
|---|---|
| File | `~/workspace/retail-baron/unity-build/Retail_Baron_Unified_2_4.apk` |
| Version | **2.4 / versionCode 9** (`aapt2 dump badging`: `versionName='2.4' versionCode='9'`, package `com.genesisentertainment.retailbaron`, targetSdk 36) — installs over 2.3 |
| Size | **69,913,723 B = 66.7 MiB** — 28.3 MiB under the 95 MB ceiling (2.3 was 69.6 MiB; the unified line is slightly *smaller* despite five work orders of new systems — the newly wired audio was already shipped as assets in 2.3, and U03–U07 added code, not art bulk) |
| SHA-256 | `26521a9b91b59166a91a02205c1f2fcb48c54602747dae257d6589b02597ee88` |
| Signing | Android Debug certificate (SHA-256 `ffa90506…`), same as 2.1/2.2/2.3 — installable for closed testing; **no release keystore exists yet (CEO decision, unchanged)** |
| Build route | Unity 6000.3.30f1 batchmode `PrototypeBuild.BuildAndroidApk` export; Unity's own Gradle invocation failed on the known daemon-dispatch defect (its `-Dorg.gradle.jvmargs=-Xmx4096m` overrides the user gradle.properties and drops the IPv4 flag), so the generated Gradle project was finished with the established manual Gradle route (`assembleRelease --offline`, `JAVA_TOOL_OPTIONS` + jvmargs carrying `-Djava.net.preferIPv4Stack=true`): **BUILD SUCCESSFUL**, log `unity-build/logs-u08/gradle_manual_u08.log` |

## Test evidence (on the exact tree that built)

- **EditMode: 136/136 passed, 0 failed** — `u07-u08-test-evidence/editmode_u08_results.xml`.
- **PlayMode: 10/10 passed, 0 failed** (under `xvfb-run` with a graphics device) —
  `u07-u08-test-evidence/playmode_u08_results.xml`.
- **Shader scan: PASS.** UnityPy inventory of the shipped APK: **56 shader objects**,
  and the full object-type census is **identical to the phone-verified-lineage 2.3 APK**
  (empty diff — `shader_census_2_3.txt` vs `shader_census_2_4.txt`). Every runtime
  `Shader.Find` target in shipped code is now just `Universal Render Pipeline/Lit`
  (present in the APK data, pinned via Always Included Shaders + keeper materials);
  `Universal Render Pipeline/Unlit`, `Simple Lit`, `RB/StackedSprite`,
  `Universal Render Pipeline/2D/Sprite-Unlit-Default` and `Sprites/Default` all present.
  U07 removed the last runtime-material risk (the Town sign) rather than adding a pin.
- **Save migration smoke:** a v3 save loads and migrates to v4 with progress untouched —
  covered by `FinanceTests.V3SaveMigratesToV4WithEmptyFinanceAndUntouchedProgress`,
  green in the run above. The schema did not change in U05–U08 (stays **v4**); all
  consolidation state since is derived or migrated per the charter's ruling.

## What's in (U01–U07, summary)

- **U01** — one canonical repository: this tree, git, baseline = Prototype 2.3.
- **U02** — GPT G06 save integrity: restore validates placed decor; rank-bonus watermark
  clamped to current tier.
- **U03** — one company system: flagship + up to 3 specialized branches (8 formats)
  trading headlessly on the shared wallet/ledger/warehouse; verified-quote openings;
  rival buyouts booked as acquisitions; franchise preserves the company.
- **U04** — one ledger (cent-exact, committed-cash gating, manual-breach warnings), one
  supplier model (Standard/Regional/Bulk whole-invoice), one shared warehouse; save
  schema v3 → v4 with proven migration.
- **U05** — decor collections (Welcoming Shop / Palace / Imperial) on the canonical
  Reputation model — GPT's traffic-% bonus was NOT imported, per ruling; bonus-discipline
  audit recorded in code.
- **U06** — GPT G04 progression: cross-shopping (variety → basket size), the Tier 5
  megastore step (16 fixtures, 4-item baskets, Superstore state), specialization
  deepening through the one sim.
- **U07** — cleanup + deep-scan fixes: InitTestScene artifacts removed/gitignored;
  legacy FTUE teacher retired (the 2.1 checklist is the one teacher, its final step now
  reads real state and it stays visible in Build mode); pricing honesty (Premium/
  Franchise bonuses now cost demand and Reputation — pacing guards re-baselined to the
  honest economy, explained in the test header and charter); all owned WO-10 audio
  wired; TownView magenta rival sign rebuilt as a SpriteRenderer and covered by the
  first Town PlayMode test (zero error-magenta pixels, frame visually verified).

## Label discipline

This APK is the **unified Beta candidate** in exactly the sense GPT's work order RB-U08
names it: the single consolidated line, compiled and test-verified, ready for closed
testing. It is **not** device-proven: no build of the unified line has run on a physical
phone (editor renders, logic tests and static artifact scans only, as with 2.1–2.3 before
it). The phone verdict — install, first five minutes, a branch opening, a Town visit —
remains the next gate, and it is Mark's.

## Consolidated deferred list (nothing half-wired; each item's home is recorded)

From the charter's U03/U04/U06 records:

- *Timed bid auctions for rival acquisitions and RegionalMarket standings* (GPT
  `RegionalMarket.cs`/`AcquisitionBid`): acquisitions stay instant buyouts — GPT's own
  G03 record lists competitor acquisitions as outstanding on their line too.
- *Physical branch visits and manual branch layouts* (GPT G03): branches are managed,
  not visited, by design. The sim API (`Company.TryAddBranchFixture`) accepts any
  fixture/product; the Company sheet currently offers growing the fixture kinds a branch
  already runs — a full branch fixture catalog picker is future UI work.
- *Physical multiple tills* (GPT G04 handoff): the engine still has one checkout
  position with multiple cashier jobs. A placed-till collection is a layout/save
  project of its own; not started.
- *New catalog products/departments* (GPT G04, tied to the RB-A05-R art order): U06
  stocks only departments and products that already exist in the canonical catalog. A
  Frozen Foods department would also retire the deep scan's A4 pricing quirk (frozen
  goods under Fresh Market); it needs art + catalog work, not a progression pass.
- *Permanent company titles/rewards for growth milestones*: `Company.Growth` and
  `IsSuperstore` are derived state and pay nothing, per GPT G04's own caution — any
  paid milestone system needs persisted claim state and a CEO ruling.
- *Staff off-duty toggles* (U04 simplification): canonical staff are always on duty;
  wages accrue for all hired staff while open.
- *Offline bill accrual* (U04 simplification): the canonical offline model prices
  profit as margin on already-paid stock; bills accrue during live open-store time only.
- *Per-product price overrides* (GPT supplier pass): canonical pricing is
  per-department.

From U07:

- *Rival ambience loops* (Voltage/Bloom & Stem/Page & Quill room tones) remain
  unslotted in `SoundBank`: their only honest call site is inside a visited rival,
  whose walkers use `PersonAnimator`, not the audio hook. All other WO-10 clips are
  wired.

## Known leftovers

- **Interior floor brightness (deep scan B1):** the floor still reads bright in the
  near field — a white-tint URP Lit material under a strong key light. The real fix is
  an interior relighting pass; explicitly out of U07's simplification scope and not
  attempted here.
- **Ceremonial and Winter Market outfits** for the Baron do not exist as sprites
  (standing gap since 2.0); the age progression (Young → Middle Age → Elder) and the
  Classic/Shopkeeper outfits ship.
- **Monocle ruling pending with Mark:** `Docs/BARON_CHARACTER.md` lists a monocle as a
  Baron anchor; the shipped Baron has none and Mark's 2026-12-18 master spec doesn't
  mention it. No art change either way until he rules.
- **Release path:** debug-signed APK only; the release keystore and any AAB/Play
  paperwork are the CEO's decisions, untouched by this program.
- **Franchise reset/reward policy** confirmation remains a CEO call (GPT's G05 record
  flagged it); the consolidation preserved the existing policy unchanged.
