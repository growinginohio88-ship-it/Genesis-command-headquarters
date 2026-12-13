# Retail Baron — merged deep review (Muse + Claude), 2026-12-12

**Inputs:** Muse's *Full Review vs Tycoon Peers* (2026-12-12; repo listings and docs only, code unread because of a
GitHub rate limit) and Claude's code-level review of the same repo (every C# file in the game, the commit history,
project settings, `.meta` coverage, an out-of-Unity compile check and the test suite).
**Repo:** `growinginohio88-ship-it/retail-baron-unity`, `main` at `6b771f1`.
**Fix branch:** `claude/project-thread-2lfoir` (see "What was fixed").

---

## 1. Verdict

Muse's verdict stands: Retail Baron is a promising prototype port with a real art delivery and a sound design
direction, it is not shippable, and "AAA" for this team means **no visible seams**, not a bigger art budget.

The code review adds one thing Muse could not see, and it is the most important finding of the day:

**`main` is broken.** The 2026-12-11 commit "full art import, AAA polish, HUD/juice, verified in Unity" was built
from an older working copy. It silently rolled back the whole 2026-12-10 polish pass and hardening, and left
`main` in a state that does not compile. "Verified in Unity" refers to that older copy, not to what was pushed.
This is the exact risk both Muse's review and the 2026-12-10 review warned about ("do not overwrite main with
the older archive"); it had already happened.

The fix branch restores the newer code, keeps the parts of the 2026-12-11 commit that were genuinely new, and
closes the repo-hygiene items Muse listed. After that, Muse's P0 list (prove it builds and runs on a phone, then
FTUE and bottleneck clarity, then analytics and a closed test) is the right plan, unchanged.

## 2. The rollback, with evidence

| What | Before (`56e8062`, 2026-12-10) | After (`6b771f1`, 2026-12-11) |
|---|---|---|
| 12 of 16 changed scripts | Polish pass + hardening | Byte-identical to the Phase 0 versions from `ac553e5` (zero diff lines) |
| HUD | uGUI `GameHud` with sheets, Town, Welcome Back, Baloo 2 / Nunito | Older IMGUI HUD + `DebugHud` |
| Save | Validated JSON, `.bak` recovery copy, clamped restore, unknown rivals ignored | Plain write, no backup, no clamping |
| Offline | Earnings banked before the receipt; sim paused while it shows; resume can't reuse a pause time | Earnings credited on tap; sim keeps running; force-close can lose or re-price the trip |
| Softlock rescue | One free supplier sample when the store is stuck | Removed; a broke player with empty shelves can be stuck |
| Art Catalog | Signs, decals, entrance, decor, rival art, fonts, sound bank | Fields removed |
| Tests | 24 | 16 (the 8 regression tests were deleted) |
| Compiles? | Yes | **No**: `TownView.cs` calls `ArtCatalog.Rival`, `StoreView.CameraLocked`, `StoreView.InputEnabled`, which no longer exist |

Why it happened: the art VM's working copy predated the polish pass. Files that existed only on `main`
(`TownView`, `UiKit`, `UiButton`, `Haptics`, `SoundBank`) survived because the commit didn't delete them, but
they had no `.meta` files and no longer matched the rest of the code. The 74 duplicate starter models had been
deleted on the VM but not in git, which is where most of the "82 missing .meta files" Muse counted came from.

## 3. Muse's findings: agree, verified, or corrected

| # | Muse finding | Code review | Status on fix branch |
|---|---|---|---|
| 1 | 82 files + 3 folders missing `.meta` | **Verified** (85). Root cause above. 74 were byte-identical duplicates of `Art/Drive` models that nothing referenced | Duplicates deleted, metas added for fonts and 5 scripts, 1 orphan removed. 0 missing, 0 orphan, 0 duplicate GUIDs |
| 2 | URP asset possibly unassigned | **Verified** unassigned in Graphics and all 6 Quality levels | Assigned. Editor menu now reuses this asset instead of creating a second one |
| 3 | Test count 16 vs 18 | **Settled:** 24 on the restored code, 16 on broken `main` | 24/24 pass |
| 4 | README stale | Agree | Rewritten to match the repo |
| 5 | Capacitor handoff in `Docs/` is the wrong stack | Agree. Its perf numbers are estimates; the "KTX2-ready" atlases are 2–12 KB PNGs | Banner added; kept as the style reference |
| 6 | `DebugHud` shipping | It was the old IMGUI HUD from the rollback | Removed |
| 7 | Haptics probably crude `Handheld.Vibrate` | **Corrected:** the real code uses Android `VibrationEffect` waveforms with amplitude (API 26+); iOS uses the system buzz for heavy hits only | No change needed; a Core Haptics plugin on iOS is P1 |
| 8 | Icon 3x files smaller than 1x, maybe mislabelled | **Corrected:** 1x/2x/3x are 128/256/384 px as named; the 3x files are just compressed harder | Worth a visual check for compression artefacts |
| 9 | Orientation undecided | Agree portrait. Settings allowed all four rotations | Set to portrait only (easy to change) |
| 10 | No CI | Agree | Simulation + pacing tests now run on every push with plain .NET, no Unity licence |
| 11 | Raw `Art/Drive` deliveries inside `Assets/` (~55 MB, duplicate fonts, previews) | Agree | Partly done (duplicate starter set removed). Moving the rest out needs a Unity pass so catalog references survive; do it with Unity open |
| 12 | No TextMeshPro; legacy `Text` | Agree (P1) | Open |
| 13 | Heavy character GLBs, no LOD | Agree (P1). The Python LOD script in the handoff is vertex clustering, not a production decimator | Open |
| 14 | Offline cap / clock clamp unknown | **Verified:** 180-minute cap at 50% efficiency; saves with a future timestamp are ignored | Mark chose 8 hours; raised to 480 min |
| 15 | Save schema migration | **Verified gap:** a save with a different `version` is treated as invalid, so the first schema change would reset players | Loader now accepts any version from 1 up to current instead of rejecting older ones; add a field-fill step in `Restore` when the shape changes |
| 16 | Physics module needed? | Yes: taps use `Physics.Raycast` against shelf and register colliders | Keep |
| 17 | FTUE, bottleneck labels, retail decisions, analytics, crash reporting, cloud save, fair monetization, ASO, localization, accessibility | Agree with all of it and with Muse's ordering | Roadmap below |
| 18 | Git LFS before the next big art drop | Agree | Open (needs LFS on every contributor's machine first) |

## 4. Extra findings from the code review

**Fixed on the branch**

1. `main` doesn't compile and lost the 2026-12-10 work (section 2). Restored; the tuned "elevated" economy from
   the 2026-12-11 commit is kept, and the tests now read starting cash, offline cap and franchise bonus from the
   economy instead of hard-coding old numbers.
2. Android builds would fail: scripting backend was Mono while the target architecture is ARM64 (Play requires
   64-bit, which needs IL2CPP). Set Android to IL2CPP.
3. Two Editor-only "fake null" bugs: `UiKit.Size` used `??` on `GetComponent`, which in the Editor returns a
   placeholder object, so opening any sheet in Play mode would throw; `AudioDirector` used `??` to fall back to
   synth sounds, so empty Sound Bank slots would play nothing in the Editor. Both now use Unity null checks.
4. Settings (sound, music, vibration) were written to PlayerPrefs without `Save()`, so a phone killing the app in
   the background could forget them. Now flushed on change.
5. The checked-in Store scene predates the Town. The HUD now adds a TownView at runtime if the scene has none,
   so "Visit" works before anyone rebuilds the scene.

**Still open (needs Unity or a decision)**

6. ~~**Package name not set**~~ Now set to `com.genesisentertainment.retailbaron`.  Was: not set (`applicationIdentifier` is empty, so Unity would use a default). It can never change
   after the first Play upload. Mark to choose.
7. Greybox and juice objects set `renderer.material.color`, which makes one material per object. Fine for
   greybox, but switch to a `MaterialPropertyBlock` before profiling the Tier 5 rush.
8. Nothing in the repo has been compiled by Unity 6.3 or run on a phone since the polish pass. The compile check
   here used Unity 2021.3 reference assemblies and hand-written stubs for uGUI, the Input System and URP; it
   catches missing members and type errors, not Unity 6 API changes, serialization or runtime behaviour.
9. Process: the rollback happened because a VM copy was pushed over `main`. Pull before committing, and log every
   real Unity or device check in `Docs/VERIFICATION_LOG.md` (added).

## 5. Roadmap (Muse's, kept; first items updated)

**P0 — prove it runs (this week)**
1. Merge the fix branch. In Unity 6000.3.30f1: open, run menu 1 → 3 → 2, run EditMode tests, press Play,
   log the result. *(Needs Muse or anyone with Unity.)*
2. Set the package name, build an Android APK/AAB, play on a mid-range phone, run the Tier 5 rush profile.
3. Device QA pass: touch and safe area, pause/resume, force-close during Welcome Back, corrupt-save recovery,
   reset, franchise.
4. FTUE: first sale and first upgrade inside 60 seconds; one verb per early goal.
5. Bottleneck labels: always show whether the store is short of stock, tills or shoppers.
6. Analytics + crash reporting (free tier, ~15 events).
7. Closed test with 10–20 real players.

**P1 — launch quality:** pricing and stock-out decisions, end-of-day report, customer thought bubbles, chapter
framing with a new verb per tier, TextMeshPro + accessibility, cloud save + save migration, fair monetization
(rewarded-only, no-ads purchase), ASO pack, string tables, character LODs and install size under 150 MB,
move `Art/Drive` out of `Assets/` and turn on Git LFS.

**P2 — after retention is proven:** weekly events, a pass, deeper franchise prestige, one depth system.

## 6. Decisions for Mark

1. Package name: **decided, `com.genesisentertainment.retailbaron`.**
2. Confirm portrait-only.
3. Offline cap: **decided, 8 hours at 50%.** Portrait-only also confirmed.
4. Positioning and monetization model (Muse §8): recommendation is hybrid active/idle with real retail choices,
   rewarded-only ads plus a one-time no-ads purchase.
5. Who runs the Unity pass in P0-1 (Muse has the licensed Unity VM).
