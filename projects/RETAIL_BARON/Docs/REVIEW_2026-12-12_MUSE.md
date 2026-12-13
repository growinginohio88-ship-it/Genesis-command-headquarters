# Retail Baron — Full Review vs Tycoon Peers, and the Road to AAA-Feeling Standard

**Date:** 12 December 2026
**Repo reviewed:** `growinginohio88-ship-it/retail-baron-unity` (private, read-only; nothing written to GitHub)
**HEAD as briefed:** `6b771f1` (2026-12-11) "Retail Baron: full art import, AAA polish, HUD/juice, verified in Unity"
**Method:** Three parallel audits — (1) repo/code/design, (2) competitor benchmark with web sources, (3) art/UI/audio/performance/release — synthesized here.

> **⚠️ Completeness warning — read this first.** Mid-audit, GitHub's API endpoint returned **HTTP 429 (too many requests)** to both repo auditors. Per operating rules that is a hard stop for that provider in this task: no retries, no clone workaround, no re-dispatch. So this review is **substantial but partial**:
> - **Verified directly:** repo root / `Assets/` / `Docs/` / `Packages/` / `ProjectSettings/` listings; 65 directory listings covering most of `Assets/` (1,184 entries: 1,111 files, 73 dirs, 60.8 MB); full text of `README.md`, all four `Docs/*.md` reviews, `Packages/manifest.json`, `ProjectVersion.txt`, `EditorBuildSettings.asset`, `.gitignore`, `.gitattributes`.
> - **Not verified:** contents of the 29 C# scripts (economy formulas, save/offline code, HUD/juice behaviour), `ProjectSettings.asset` (bundle ID, version, API levels, orientation, icons/splash assignment), quality/URP/audio settings values, `ArtCatalog.asset`/`Economy.asset`, `.meta` import settings, GLB internals, audio clips (`WO-10_Audio_Music/ogg/` uncrawled), UI-kit/splash/town folders (`WO-08…/out/*` uncrawled), rival art (`WO-07…/out/*`), and the 13 `Docs/AAA_Polish_Package/` documents (inventoried, not read).
> - **No Unity compile, no EditMode test run, no APK, no device test was performed for this review.** Anything below that sounds like gameplay fact is labelled doc-claimed vs code-verified. A paced, sequential follow-up fetch (exact list in §9) should close these gaps in a fresh task once the rate limit clears.

---

## 1. Executive verdict

**Retail Baron today is a promising, honestly documented prototype port with a real art delivery and a coherent design — it is not yet a shippable mobile tycoon, and it is nowhere near AAA-feeling yet. The gap is not talent or scope; it is verification, retention depth, and seams.**

- **Grade vs mobile idle/tycoon peers (Idle Supermarket Tycoon, Idle Miner Tycoon, My Perfect Hotel, Idle Office Tycoon): D+ / early prototype.** Peers ship chaptered progression, prestige, events/passes, cloud save, analytics-driven balancing, and years of live-ops. Retail Baron (doc-claimed) has a 26-goal, 5-tier chain clearable in ~21 min active / ~25 min casual, franchise prestige, rivals/buyouts, and offline earnings — a good *first session*, but no monetization SDKs, no analytics, no localization, no cloud save, no events, and no device evidence at all. The last written review (2026-12-10) is literally **HOLD on release**.
- **Grade vs premium/AAA-feeling sims (Supermarket Simulator, Two Point, Planet Coaster, Game Dev Tycoon): F as a product, B− as a direction.** Those games win on authorship, personality, and explainable simulation. Retail Baron's stated design (manual-to-automated loop, visible upgrade impact, town progression, rivals) points the right way, but none of the premium-feel systems — pricing decisions, end-of-day reporting, customer thought bubbles, staff personality, layout choice — are verified present, and several are not mentioned in any doc read.
- **What "AAA" realistically means here:** not graphics budget. For a small, $0-budget, AI-assisted Unity team, AAA-feeling = **no visible seams**: first sale + first upgrade inside 60 seconds, every number explained, juice on every verb, generous-but-capped offline return, rewarded-only ads (marketed as fairness), 60 fps on a mid/low Android, <150 MB install, cloud save, crash reporting, and a store page that shows the loop. That is achievable. Chasing Planet Coaster freeform building or Shop Titans guilds/marketplace is not.
- **The exploitable opening is real:** peers' documented weaknesses — forced/aggressive ads (My Perfect Hotel), shallow "buy next level" decisions (Idle Supermarket Tycoon, 4.1★ at scale), repetitive late game, 200 MB–970 MB installs — map exactly onto a positioning Retail Baron can own: *"The store tycoon where pricing, stock and staff actually matter — no forced ads."*
- **Biggest immediate risks are mundane, not creative:** 82 files missing `.meta` from the Dec-11 import (GUID breakage on next Unity open), raw art deliveries duplicated inside `Assets/` (54.7 MB), a stale README that will mislead any new contributor, a wrong-stack (Capacitor/browser) handoff doc sitting in `Docs/`, contradictory test counts (16 vs 18), contradictory orientation (landscape vs portrait), and zero completion evidence for the Dec-10 acceptance checklist.
- **Bottom line:** Do not add features next. First prove the current build compiles, plays, saves, and holds 60 fps on a real phone (P0 below), then add the three retail decisions peers lack (pricing, stock-outs, end-of-day report), then monetize fairly. Kolibri's lesson governs: Idle Miner Tycoon's first prototype had no 3D/IAP/social/localization/ads/cloud and still hit 63–81% D1 retention — prove the loop before building meta systems.

---

## 2. What the game actually is today (verified vs claimed)

### 2.1 Verified from the repo structure

| Fact | Evidence |
|---|---|
| Unity **6000.3.30f1** (6.3 LTS), URP 17.3.0, Input System 1.20.0, uGUI 2.0.0, glTFast 6.21.0 (pinned), Test Framework 1.6.0 | `ProjectSettings/ProjectVersion.txt`, `Packages/manifest.json` (read verbatim) |
| **No** Addressables, Cinemachine, Localization, TextMeshPro, IAP, ads, analytics, crash-reporting, or cloud-save packages | `Packages/manifest.json` — absence verified |
| Exactly **one scene**: `Assets/_Project/Scenes/Store.unity` (11,416 B), sole enabled scene; **zero prefabs** in crawled tree → HUD/store/town are code-built | Directory census + `EditorBuildSettings.asset` |
| Art census (crawled): **315 `.glb` (54.6 MB)**, 109 `.png`, 29 `.cs`, 26 `.asset`, 23 `.json`, 30 `.md`, 13 `.svg`, 12 `.ttf`, 11 `.csv`, 1 `.unity`; zero `.prefab/.mat/.anim/.controller/.shader/.fbx` | 65 listings, 1,184 entries, 60.8 MB |
| `Assets/_Project/Art/` = 972 files / 60.5 MB, of which **`Art/Drive/` = 883 files / 54.7 MB** of raw work-order deliveries inside `Assets/` | Census |
| Curated sets exist: `Art/Store/` 59 GLBs (gondolas, dept signs incl. Locked, floors Tier1–5, patience bubbles, rush banner/balloons, tutorial arrow), `Art/Products/` 12 GLBs, `Art/Characters/` 3 GLBs (Baron 740 KB, Cashier, Stocker), `Art/Atlases/` 3 PNGs, `Art/Fonts/` Baloo2 + Nunito with OFL licences | Census |
| Code inventory (sizes only, contents unread): `UI/GameHud.cs` 18.0 KB, `Store/StoreView.cs` 21.3 KB, `Store/TownView.cs` 15.7 KB, `Feel/JuiceDirector.cs` 10.7 KB, `UI/UiKit.cs` 9.7 KB, `Feel/AudioDirector.cs` 5.5 KB, `Feel/Haptics.cs` 5.1 KB, `Core/SaveService.cs` 1.5 KB, `UI/DebugHud.cs` 6.1 KB, etc.; 4 asmdefs (Game, Simulation, Editor, Tests); tests in `Tests/EditMode/` (`SimulationTests.cs`, `PacingTests.cs`) | Census |
| App-icon set on paper: iOS 40→1024, Android adaptive fg/bg 432, 4 Baron portraits, 2 logos (`WO-01_Baron_Brand`) | Census |
| **No CI** (no `.github/`), **no Git LFS** (LFS lines in `.gitattributes` commented out), solid Unity `.gitignore`, no `Plugins/`/`StreamingAssets/`/AndroidManifest | Root listing + files read |
| **82 files + 3 dirs missing `.meta` siblings** — all 49 `Art/Store/*.glb`, 12 `Art/Products/*.glb`, 3 `Art/Characters/*.glb`, fonts, and 5 scripts (`UiButton.cs`, `UiKit.cs`, `TownView.cs`, `Haptics.cs`, `SoundBank.cs`) | Census |

### 2.2 Doc-claimed design (plausible, internally consistent, NOT code-verified in this review)

From README + Dec-10 docs (design intent, not evidence):

- Plain-C# simulation with no Unity types (Simulation asmdef, no engine references); economy generated from the v5 browser prototype's `economy.js` into `EconomyDefaults.cs`, tunable via an `Economy` ScriptableObject; `startingCash 75` after Dec-10 regeneration.
- Loop: shoppers, queue, combo scans, cashiers, stockers, rush hours; tap shelf to restock, tap line to scan (manual → automated); **26-goal chain, 5 tiers**, upgrades, **rivals + buyouts**, **offline earnings**, **franchise prestige**, town progression, save data.
- Pacing bot: active ≈21.0 min, casual ≈24.9 min to finish the chain (prototype 20.4/25.2); tests fail on >10% drift.
- Save/offline hardening (Dec-10): banked offline receipts, autosave preserves unclaimed earnings, resume can't reuse pause timestamp, JSON validation + previous-generation recovery, tolerant/clamped restore, emergency-restock anti-softlock (one free supplier sample only when all shelves empty, no customers, no rival income, can't afford one unit).
- Checklist claims headless Unity verification Dec-10: auto-fill "29 pieces found, 20 whole shoppers," 0 import failures, Store scene built with GameHud + JuiceDirector + AudioDirector, **EditMode 16/16 incl. pacing bot**.
- Art direction "Gilded Toybox": Baloo2/Nunito, outlined characters (`POLISH_AAA/outlined_glb`: 36 GLBs, 25.2 MB), icons v2 (36 PNGs), 10 VFX sheets (CoinBurst, Confetti, TierUpFireworks, RushHour, WalkoutStorm, BuyoutStamp…), WO-10 audio/music delivery with loop points + loudness report (clips uncrawled, count unknown).

### 2.3 Stale / contradictory / unverified — explicitly

- **README is stale in ≥6 ways:** manual Packages/ProjectSettings copy (both now checked in), add-packages-by-name (now pinned), "temporary IMGUI HUD" (superseded by uGUI GameHud/TownView), unassembled shopper kit (superseded per checklist), "16 tests" (vs 18 in latest-commit context), "next up: juice/town/LOD" (partly done). Do not onboard anyone from it.
- **`Docs/CLAUDE_MASTER_REVIEW_HANDOFF.md` is the wrong stack** — it specifies the v5.2 browser/Capacitor build (Capacitor Haptics, WebView perf, KTX2, Drive zip, `sensorLandscape`). Useful only as art/style spec. Its claims (1,191 Drive deliverables; Tier-5 rush 139k–168k tris / ~58 draw calls / "locked 60 FPS") have **no device evidence anywhere in the docs read**.
- **Test count contradiction:** 16 (README, checklist 16/16) vs 18 (latest-commit context). Unsettled — Tests folder contents unread.
- **Orientation contradiction:** landscape (Capacitor handoff) vs "check HUD layout portrait" (checklist). Needs a CEO call; portrait one-hand is the mobile-tycoon standard.
- **Art-status contradiction:** Dec-10 review "no whole shoppers/rivals/audio/VFX; greyboxes + synthesized sound" vs checklist auto-fill success vs Dec-11 "full art import… verified in Unity" vs checklist follow-ups still open (rival stores / UI kit / audio banks hookup; Baloo 2 font wiring). Art files are now in-repo (verified); whether they're *wired* (ArtCatalog references, outlined vs plain, icons v1 vs v2, rivals/audio) is unverified. Missing `.meta` files undercut "verified in Unity" for the curated sets.
- **URP asset risk:** checklist says `Assets/_Project/Settings/RetailBaron_URP.asset` was "created, deliberately not assigned." If still unassigned in checked-in GraphicsSettings, a fresh clone renders wrong. Single most checkable risk in the repo; unchecked due to 429.
- **Release status:** last written verdict is **HOLD** (REVIEW_V3_1, 2026-12-10) pending compile, EditMode, Android device QA, signing/app ID/target API/icons/privacy. No completion evidence for that acceptance list exists in-repo as of this review. The Dec-11 commit title claims verification; a commit title is not evidence.

---

## 3. Strengths to keep

1. **Architecture shape is right** (if code matches docs): engine-free simulation asmdef, generated economy defaults + ScriptableObject tuning, editor auto-fill/scene-builder tooling, 4-asmdef hygiene. This is how a small team stays sane.
2. **Pacing discipline:** a pacing bot with two archetypes and a ±10% drift gate in EditMode tests is genuinely rare at prototype stage. Keep it; extend it (see §5.1).
3. **Save/offline care on paper:** banked receipts, previous-generation recovery, clamped restore, anti-softlock emergency restock. Idle games live or die on return-trust; this instinct is correct.
4. **Honest docs culture:** the Dec-10 reviews state plainly what was not tested and make "no claim of release readiness." Protect this; it's worth more than any single feature.
5. **Art delivery volume + naming discipline:** consistent `RB_<CAT>_<Name>` naming, WO folders with READMEs/manifests/budgets, complete icon set, VFX sheets, outlined-character polish pass, OFL-licensed fonts. The raw material for a premium look exists.
6. **Lean package footprint:** URP + glTFast + InputSystem + uGUI only. No SDK bloat yet — every addition from here should be deliberate.
7. **Design pillars are the right ones:** fast manual-to-automated loop, visible upgrade impact, clear next goals, fair low-cash recovery, town progression, validate retention before monetization (per production review). Don't let feature creep dilute these.
8. **Single-scene, code-built UI** is a legitimate small-team choice (fast iteration, no prefab GUID web) — provided layout/accessibility get tested on devices, since there's no visual editor artifact to inspect.


---

## 4. Gap analysis vs competitors

Severity: **Critical** = blocks soft launch · **High** = blocks retention/monetization · **Medium** = polish/differentiation · **Low** = later.

| Dimension | Retail Baron today | Peer standard | Severity |
|---|---|---|---|
| Core loop clarity | Doc-claimed manual→automated loop; bottleneck visibility unverified | Idle Miner: 4 stages on one screen, labelled control point (stock→shelf→checkout→reinvest) | High |
| Retail decisions | No pricing/assortment/stock-out decisions evidenced | Supermarket Simulator: order qty, price vs demand, shelf allocation, staff assignment | **Critical** (differentiation) |
| Session design | ~21–25 min full-chain clear (bot); check-in value unknown | 30s check-in pays; 3–5 min goal; overnight = biggest reward; offline cap 2–24h | High |
| Onboarding/FTUE | No FTUE described in any doc read; 26-goal chain presumed guide; tutorial arrow art exists | My Perfect Hotel: do the job yourself 60s, then hire out of it; first upgrade <60s | **Critical** |
| Economy depth | 12 products, 4 gondolas (README), 5 tiers; formulas unread | Exponential costs ~1.07–1.15/level, spreadsheet-planned 100–500 levels; ≥3 real decisions | High |
| Meta-progression | Franchise prestige + rivals/buyouts claimed; rival hookup open Dec-10 | Idle Office chapters; Idle Miner prestige ×6/mine + continents + Super Managers | High |
| Retention systems | None evidenced (no daily/quests/events/pass) | Daily rewards, weekly events, season/Lucky Pass, expeditions | High (post-loop-proof) |
| Live-ops | None; no remote config/analytics | Weekly events reusing core loop; passes; collectible managers | Medium (P2) |
| Monetization | **No ads/IAP SDKs at all** | Rewarded video workhorse; no-ads purchase; starter pack; optional pass/subscription | High (but after retention) |
| Monetization ethics | N/A yet — clean slate | Anti-pattern: Hotel forced interstitials/aggressive ad-gating = top complaints; Game Dev Tycoon $4.99 no-ads trust model | Opportunity |
| Presentation/art | Substantial GLB delivery; wiring/consistency unverified; heavy character GLBs (0.46–1.33 MB) | Two Point zoom-in animation/humour; Hotel bright readable 3D; thumbnail-legible departments | Medium |
| Juice/game feel | JuiceDirector/Haptics/VFX sheets exist; behaviour unverified | Every verb: animation+sound+haptic; customer thought bubbles | Medium |
| Audio | WO-10 delivery on paper; zero clips verified; AudioDirector/SoundBank unread | Music + SFX + mute persistence as baseline | Medium |
| UI/UX | Code-built HUD (18 KB); layout/touch/safe-area unverified; DebugHud in build (gating unknown) | One-hand portrait, legible type, safe-area correct | High |
| Accessibility | Nothing evidenced | Scalable text, colour-blind-safe cues (icon+colour), reduced motion — peers weak here; differentiator | Medium |
| Localization | **Absent** (no package, no string tables seen) | Supermarket Simulator 20 languages; ASO localization standard | Medium (P1/P2) |
| Performance | Budgets authored; **zero profiling evidence**; 315 GLBs, embedded materials unknown | 60 fps mid/low Android; <150 MB (peers warn: ~200 MB Supermarket, ~970 MB Office) | **Critical** (unproven) |
| Save/cloud | Local save hardening claimed; **no cloud save** | Idle Supermarket markets cloud save; restore purchases expected | High |
| Analytics | **None** | Funnel install→FTUE→first sale→D1/D7; economy sources/sinks (Kolibri measured prototype) | **Critical** for soft launch |
| ASO/store | Icons exist; splash only as preview; no screenshots/feature graphic evidenced; assignment in Player Settings unverified | Keyword title, 1-idea icon, first 3 screenshots = loop + captions, 15–30s video, localized listing | High |
| QA/release | Written **HOLD**; no CI; no device QA evidence; signing/ID/API unverified | Closed test real devices, crash-free >99.5%, staged rollout, patch notes, review replies | **Critical** |
| Code/tests/docs | Good shape claimed; 16-vs-18 contradiction; stale README; wrong-stack doc | Tests green in CI; docs match build | High |

---

## 5. Findings by area

### 5.1 Core loop / economy / pacing
Design intent is coherent; evidence is thin. A ~21-minute full-chain clear is a *demo length*, not a retention curve — franchise prestige must carry everything after, and its speedup/feel is unmeasured (genre norm: prestige tuned to ~2–4× second-run speedup). No pricing, assortment, stock-out, queue-management, or supplier decisions are evidenced, which means the loop risks reading as Idle Supermarket Tycoon's weakness: "buy next department/level" rather than retail judgement. Fix direction: label the bottleneck at all times (Miner control point: empty shelves? slow tills? no footfall?), add price-vs-demand + stock-outs + end-of-day report (Simulator + Game Dev Tycoon), keep the pacing bot and extend it to prestige run 2 and to a 7-day casual simulation.

### 5.2 Meta-progression & retention
Franchise + rivals/buyouts + town are good pillars; rival hookup was still a follow-up on Dec-10 and remains unverified. No daily goals, quests, events, pass, or collectibles — correct sequencing *if* the base loop is proven first (Kolibri), fatal if soft-launched without measurement. Chapter framing is missing as a player-facing structure: Idle Office Tycoon's named next building (Corner Shop → Grocery → Supermarket → Hypermarket, each ending in a visible storefront transformation) beats open-ended number growth for casual players. Each tier should add a **new retail verb** (pricing → assortment → promotions → layout → scheduling), answering My Perfect Hotel's documented late-game sameness.

### 5.3 Onboarding / FTUE
Nothing in the docs read describes a tutorial. Tutorial-arrow art and patience bubbles exist; flow quality is unverified. Peer standard is unambiguous: do the job yourself (run till / stock shelf), first sale and first upgrade inside 60 seconds, hire to automate what you just did, no account wall, no ad, no text walls. The 26-goal chain can serve as the guided path only if goal 1 completes in seconds and each goal teaches one verb. This is P0: FTUE is where tycoon D1 is won.

### 5.4 UI/UX
Code-built uGUI (GameHud 18 KB, UiKit 9.7 KB, TownView 15.7 KB) with no prefabs — workable, but layout, touch targets, safe areas, and text legibility can only be audited by running it. No TextMeshPro package → presumably legacy uGUI `Text` with dynamic TTFs, a quality/perf step down; Baloo 2 HUD wiring was still a follow-up Dec-10. `DebugHud.cs` (6.1 KB) shipping in the game assembly needs gating confirmation. Orientation must be decided (portrait one-hand recommended) and HUD verified at 130% font scale on a small phone.

### 5.5 Art / visual identity
Volume and naming are strengths; organization is the problem. (A1) Raw deliveries inside `Assets/` (`Art/Drive/` 54.7 MB incl. docs/CSVs/JS/previews/duplicate fonts — Nunito ×3, Baloo2 ×2) duplicate curated copies at identical sizes; Unity imports all of it, and canonical-copy confusion (plain vs `_Outlined`, icons v1 vs v2) is guaranteed. (A2) 82 missing `.meta` files risk GUID breakage. (A3) Character GLBs are heavy for mobile low-poly (outlined 0.76–1.33 MB each; 36 outlined = 25.2 MB). (A4) Icon 3x files are *smaller* than 1x — mislabelled/downscaled, check dimensions. Atlases are tiny (2.5–12 KB) suggesting flat-colour intent — good for perf if materials actually share them; draw calls unknown. Visual consistency/quality cannot be judged without running it; thumbnail legibility of departments is the test that matters for ASO.

### 5.6 Audio / haptics / juice
Systems exist on paper (AudioDirector, SoundBank, Haptics, JuiceDirector, juice/haptics spec CSV, 10 VFX sheets, WO-10 music/SFX with loop points + loudness report) but **zero audio clips were verified** and no behaviour was read. No `Plugins/` folder suggests haptics via `Handheld.Vibrate` or InputSystem rumble — the former is crude (no duration/intensity control on Android via Unity API); verify. Juice standard: sale/stock/upgrade/tier-up each get animation+sound+haptic; customer thought bubbles ("Too pricey!", "No bread?") are cheap perceived depth (Planet Coaster/Two Point). Mute/settings persistence must survive restart (settings clamping is claimed in save restore — good sign).

### 5.7 Performance / technical architecture
Stack is sane and current (Unity 6.3 LTS + URP 17.3 + glTFast 6.21). Risks: URP asset possibly unassigned; filename-convention auto-fill with greybox fallback (silent greyboxes can ship); 315 GLBs with embedded materials → unknown draw calls/material count; no Addressables (fine at this size, revisit if install grows); physics modules present for a tap-idle game (verify need); quality tiers/render scale/MSAA/shadows unread; target FPS code unread. Budget docs exist (scene-budget JSONs, `PERFORMANCE_BUDGET.md` inventoried unread) but **compliance is unproven** — Tier-5 rush on a midrange phone is the named test and it has not been evidenced. Install-size discipline is a competitive weapon: target <150 MB while peers sit at ~200–970 MB.

### 5.8 Save / offline robustness
Strongest area on paper (see §2.2). Remaining proof obligations are exactly the Dec-10 acceptance list: force-close during offline reward, corrupt-save restore, reset/franchise, pause/resume, backup recovery — on device. Missing entirely: cloud save (Play Games/iCloud), purchase restore (no IAP yet), clock-clamp anti-cheat-lite for offline calc (verify), save-schema versioning/migration test (verify). Offline cap value and its UI transparency are unknown; genre norm 2–24h with rewarded multiplier modal — recommend 8–12h shown plainly.

### 5.9 Monetization
Currently zero — no SDKs, which matches "validate retention before monetization." When it comes, the peer evidence points one way: **rewarded-only ads, one-time no-ads purchase, starter pack, optional pass; no forced interstitials (especially first session), no random loot at launch, real-currency prices shown plainly.** My Perfect Hotel's top complaints (excessive ads, expensive IAP) and Idle Miner's grating prompts are the anti-pattern; Game Dev Tycoon's $4.99/no-ads/4.80★ proves trust monetizes. Fairness is both ethics and ASO copy. Age-gate/privacy: if ads/IAP ship, Play Families/data-safety declarations and a privacy policy URL are required — Genesis already has a hosted company privacy policy pattern from Ask the Bible; Retail Baron needs its own section/entry before submission.

### 5.10 Accessibility / localization
Both absent as far as evidence shows. Accessibility is a cheap differentiator because peers are weak: scalable text, profit/loss cues with icon+colour (not colour alone), reduced-motion/flashing toggle, no time-critical taps, one-hand portrait. Localization: string-table from now (Unity Localization is free) even if launch is EN-only; launch EN + ES/PT/DE only if QA allows; format numbers/currency per locale. Retrofitting strings later is the expensive path.

### 5.11 Analytics / live-ops
No analytics, no crash reporting, no remote config. Without a funnel (install → FTUE step → first sale → first upgrade → D1/D7), economy sources/sinks, and ad opt-in rate, soft launch teaches nothing. Firebase/Unity Analytics + Crashlytics free tiers fit the $0 rule; cap at ~15 events, review weekly. Live-ops (weekly event, pass) is P2 — Idle Supermarket/Miners built those layers over years; a remote-config event reusing existing products ("Back-to-school rush") is the right first step once retention is proven.

### 5.12 Store / release readiness
Written HOLD stands. Icons exist but assignment in Player Settings is unverified; splash seen only as a preview PNG; no screenshots/feature-graphic folder evidenced (WO-08 mockups/splash uncrawled — may hold some). Bundle ID, version, target/min API, orientation, signing: all unverified. No CI, no LFS (fine at 60.8 MB, but every art iteration grows history permanently — enable LFS before the next big art drop, per `.gitattributes`' own note). Play requirements to plan: target API current at submission, AAB, data-safety form, privacy policy URL, closed testing track with real testers (Muse cannot be a Play tester), staged rollout.

### 5.13 Code quality / tests / docs
Claimed shape is good; verification is the gap. Settle 16 vs 18 tests, get EditMode green in CI on every push, add save-migration + offline-clock + prestige-pacing tests. Rewrite README to match reality (setup = clone, open in 6000.3.30f1, assign URP if needed, run tests). Move the Capacitor handoff out of `Docs/` (or banner it "browser build — not Unity") to end stack confusion. Preserve main over any supplied archive (REVIEW_V3_1 warning: archive HUD is older IMGUI — do not overwrite).


---

## 6. Prioritized roadmap to AAA-feeling standard

Effort: **S** <1 day · **M** 2–5 days · **L** 1–3 weeks (small AI-assisted team, review-before-acceptance, $0-budget where possible). Sequence matters: **Phase 0 Prove it runs → Phase 1 Prove it's fun/retentive → Phase 2 Make it feel premium → Phase 3 Monetize fairly → Phase 4 Live-ops.** Do not skip phases; Kolibri proved the loop before meta, and every peer's live-ops layer came after retention.

### P0 — Must before soft launch (Phase 0–1)

| # | Item | Why | Effort | Proven by |
|---|---|---|---|---|
| P0-1 | Fresh-clone build proof: open in Unity 6000.3.30f1, assign/verify URP asset, commit missing `.meta` files, compile clean, EditMode all green (settle 16 vs 18), build AAB, install on a real mid/low Android phone | Dec-10 HOLD acceptance list; missing metas + possibly-unassigned URP can break a fresh clone; no device evidence exists | M | Review HOLD; Hotel/Shop Titans glitch complaints |
| P0-2 | Device QA pass: FTUE, touch/safe-area, portrait HUD, pause/resume, force-close during offline reward, corrupt-save restore, reset/franchise, Tier-5 rush profile (fps, draw calls, memory, heat, install size) | Every unverified claim collapses into this one pass; perf budget compliance unknown | M | Idle Miner pacing; peers' size/perf warnings |
| P0-3 | Repo hygiene: move `Art/Drive/` deliveries out of `Assets/` (or to a non-imported folder), delete duplicate fonts/copies, pick canonical outlined/icons-v2, enable Git LFS before next art drop, rewrite README, banner/move Capacitor handoff | 54.7 MB duplication, GUID/canonical confusion, stale docs mislead contributors | M | — (own findings A1/A2) |
| P0-4 | FTUE by doing: run till/stock shelf yourself → first sale + first upgrade <60s → hire automates it; 26-goal chain as one-verb-per-goal guide; skip on prestige | D1 is won in the first minute; no FTUE currently evidenced | M | My Perfect Hotel bellhop start |
| P0-5 | Bottleneck transparency: always-labelled control point (stock/shelf/checkout/footfall) + tap-any-number explanation | Players must see *why* money changed; also identifies fair monetization points | M | Idle Miner control point |
| P0-6 | Analytics + crash reporting (free tier, ~15 events: FTUE steps, first sale/upgrade, session length, D1/D7, economy sources/sinks, offline claim) | Soft launch without a funnel teaches nothing; retention is currently an assertion | S–M | Kolibri prototype measurement |
| P0-7 | Closed test with 10–20 real humans on real phones; measure D1 intent, FTUE completion, session length; fix top 3 friction points before any new system | Loop proof before meta/monetization | M (calendar) | Kolibri 63–81% D1 prototype |
| P0-8 | Decide orientation (recommend portrait one-hand), bundle ID, version scheme, target API; assign icons/splash in Player Settings; privacy policy entry for Retail Baron | Store submission blockers; orientation contradiction in docs | S | Play requirements; peer ASO |

### P1 — Launch quality (Phase 2–3)

| # | Item | Why | Effort | Proven by |
|---|---|---|---|---|
| P1-1 | Retail decisions: pricing (price vs demand/satisfaction), stock-outs with lost-sales feedback, order quantity vs cash | The differentiation vs idle-template peers | L | Supermarket Simulator |
| P1-2 | End-of-day report: "Milk stocked out 14:00, lost ~$X; price rise cut bread −12%" + discovered-insights log | Perceived AAA intelligence; flops teach | M | Game Dev Tycoon Game Reports |
| P1-3 | Customer thought bubbles + staff names/traits + store naming/signage/colour choice (constrained layout choice if feasible) | Personality/authorship cheaply; perceived depth | M | Two Point; Planet Coaster guest thoughts |
| P1-4 | Chapter framing: Corner Shop → Grocery → Supermarket → Hypermarket, storefront transformation per chapter, **new verb per tier** | Named goals beat number growth; fixes late-game sameness | M | Idle Office chapters; Hotel weakness |
| P1-5 | Juice completeness audit: every verb animation+sound+haptic; audio clips wired, mix/ducking, mute persistence; proper haptics (duration/intensity) | Feel is the AAA seam players notice | M | Two Point animation/humour |
| P1-6 | TextMeshPro migration + Baloo2/Nunito wiring; accessibility: text scaling, icon+colour cues, reduced motion | Legacy text is a quality step down; accessibility differentiates | M | Peer weakness (differentiator) |
| P1-7 | Cloud save (Play Games/iCloud) + restore purchases + offline cap 8–12h shown in UI + clock clamp | Return-trust; peers market cloud save | M | Idle Supermarket Tycoon |
| P1-8 | Fair monetization: rewarded-only ads, no-ads one-time purchase, starter pack; no forced interstitials, no loot randomness; data-safety/privacy declarations | Revenue without the #1 peer complaint; fairness as ASO copy | M | Miner rewarded model; Hotel anti-pattern; Game Dev Tycoon trust |
| P1-9 | ASO pack: keyword title ("Retail Baron: Store Tycoon"), 1-idea icon, first 3 screenshots = loop + captions, 15–30s gameplay video, feature graphic, localized listing for launch markets | Most users decide from icon + first screenshots | M | ASO guidance; Codigames listing |
| P1-10 | String-table localization scaffold (EN launch; ES/PT/DE if QA allows); locale number/currency formatting | Retrofit is the expensive path; 20-language peer sets expectation | M | Supermarket Simulator |
| P1-11 | CI: EditMode + build check on push; staged rollout plan; support email + review-reply routine; patch-note discipline | Prevents regression of P0 proof; trust operations | S–M | Shop Titans/Hotel glitch complaints |
| P1-12 | Performance hardening: pooling audit, allocation pass, texture compression/max-size audit, character GLB decimation/LOD, install <150 MB, cold start <3s | 60 fps low-end + small install = conversion/retention | M–L | Peers 200–970 MB warning |

### P2 — Post-launch / live-ops (Phase 4, only after retention proven)

| # | Item | Why | Effort | Proven by |
|---|---|---|---|---|
| P2-1 | Weekly remote-config events reusing core loop ("Back-to-school rush", seasonal demand) | Return hook without new art pipeline | M | Idle Supermarket weekly events; Miner Event Mines |
| P2-2 | Season/Lucky Pass + collectible managers with active/passive abilities | Mature monetization/retention layer | L | Idle Supermarket Lucky Pass; Miner Super Managers |
| P2-3 | Franchise prestige deepening: 2–4× second-run speedup tuning, prestige currency shop, new-verb unlocks per franchise | Long-tail meta once content proves out | L | Idle Miner prestige/continents |
| P2-4 | One depth system only: supplier deals *or* product trends *or* promotions calendar | Depth without Shop Titans complexity/server/social obligation | L | Shop Titans (ceiling, not template) |
| P2-5 | Daily goals/quests, expeditions-style side loop, daily rewards | Session cadence | M | Idle Miner daily/expeditions |
| P2-6 | Expanded localization, accessibility options, controller/large-screen pass if data supports | Market expansion | M | Supermarket Simulator 20 languages |
| P2-7 | Paid expansion / new store types (premium DLC analogue) if audience pays for content | Premium model without ad pressure | L | Two Point DLC; Game Dev Tycoon premium |

**Explicit non-goals:** freeform building (Planet Coaster), guilds/player marketplace/servers (Shop Titans), first-person box-carrying (Simulator), forced interstitials, loot boxes at launch, bespoke cutscenes. Each breaks $0-budget, scope, or fairness positioning.

---

## 7. Quick wins (under a day each)

1. Rewrite README to reality; banner the Capacitor handoff "browser build — not Unity." (S)
2. Decide portrait vs landscape; write it in README + ProjectSettings. (S, CEO call)
3. Open project, let Unity mint missing `.meta` files, commit them; verify URP asset assigned; screenshot the result as evidence. (S)
4. Settle test count; run EditMode; paste results into Docs with date/commit. (S)
5. Gate `DebugHud` behind a debug flag / remove from release build. (S)
6. Delete duplicate Nunito/Baloo2 copies; pick canonical icons (v2) and characters (outlined or plain) in ArtCatalog. (S)
7. Check icon 1x/2x/3x pixel dimensions; re-export mislabelled set. (S)
8. Add offline-cap + "welcome back" transparency copy (cap hours shown). (S)
9. Add tap-any-currency explanation popups (even static text v1). (S)
10. Customer thought-bubble v1: 6 strings, sprite bubble, triggers on stock-out/price/queue. (S–M)
11. End-of-day report v1: sales, best seller, stock-outs, lost-sales estimate — one screen, existing data. (S–M)
12. Store listing draft: title/subtitle keywords, 3 screenshot captions, fairness line ("No forced ads"). (S)
13. Enable Git LFS patterns in `.gitattributes` before next art import. (S)
14. Add `Docs/VERIFICATION_LOG.md`: dated compile/test/device evidence entries from now on. (S)

---

## 8. Risks / decisions only Mark can make

1. **Positioning: idle vs active sim.** Current design is active-then-automated hybrid. Peers prove both work; the choice drives session design, monetization, and ASO. Recommendation: hybrid with retail decisions (pricing/stock) — but it's Mark's call, and it should be made before P1-1, not after.
2. **Monetization model:** rewarded-only + no-ads purchase (recommended) vs premium paid (Game Dev Tycoon model, discoverability risk) vs Hotel-style aggressive (revenue vs ratings/trust). Also: subscription/pass timing.
3. **Scope cuts:** rivals/buyouts, town progression, franchise — all three pillars at once is a lot for a small team. If P0 device QA slips, which pillar ships in v1 and which waits? Recommendation: town as visual progression v1, rivals as simple buyout targets, franchise full depth P2.
4. **Orientation:** portrait (recommended, one-hand tycoon standard) vs landscape (Capacitor spec, diorama width). Affects HUD, art framing, ASO video.
5. **Art canonical set:** outlined vs plain characters (25.2 MB outlined set), icons v1 vs v2 — pick one, archive the other outside `Assets/`.
6. **Platform order:** Android-first (Play closed test, existing Genesis Play account) vs simultaneous iOS (extra signing/QA/store work).
7. **Soft-launch geography + tester recruitment:** closed testing needs real people with Android phones; who, where, how many.
8. **Name/ASO:** "Retail Baron" + keyword subtitle ("Store Tycoon" / "Idle Shop Tycoon") — trademark/store search check before listing.
9. **Retention bar:** what D1/D7 numbers justify monetization/live-ops investment vs pivot/cut? Decide the bar before soft launch, while it's cheap.
10. **Team routing:** who owns Unity integration vs art vs balancing, review-before-acceptance per Mark's standing rule; nothing lands in the approved build without review.

**Top risks if ignored:** shipping greyboxes/missing-GUID breakage unnoticed; 21-minute content cliff with no measured retention; monetizing before loop proof (Hotel complaint trap); install/perf bloat from duplicated art; doc drift causing a contributor to overwrite main with the older archive (explicitly warned in REVIEW_V3_1).

---

## 9. Sources, files read, and what remains unverified

### 9.1 Competitor sources (web, accessed for this review; tracker figures are estimates, not publisher-reported)

- Idle Supermarket Tycoon: Play listing (4.1★, ~599K reviews, 10M+) https://play.google.com/store/apps/details/Idle_Supermarket_Tycoon_Shop?id=com.codigames.market.idle.tycoon&hl=en_NZ · listing copy/events/cloud save https://play.google.com/store/apps/details?id=com.codigames.market.idle.tycoon&hl=en_IN · AppBrain (~32M est., ~199.7 MB) https://www.appbrain.com/app/idle-supermarket-tycoon%EF%BC%8Dshop/com.codigames.market.idle.tycoon · departments/IAP range https://www.apposee.com/com.codigames.market.idle.tycoon
- Idle Miner Tycoon: scale roundup https://www.heycash.com/blog/best-idle-games/ · Kolibri design/prototype retention/pay-or-wait https://wnhub.io/news/other/item-16505 · prestige/events https://gamingroute.com/idle-miner-tycoon-tips/ · session/monetization review https://appcomrade.com/apple/idle-miner-tycoon-gold-digger-1116645064/
- My Perfect Hotel: deconstruction (50M+) https://www.blog.udonis.co/mobile-marketing/mobile-games/my-perfect-hotel · deconstruction (~133M est.) https://arpubrothers.com/blog/my-perfect-hotel-arcade-idle-deconstruction/ · Play listing https://play.google.com/store/apps/details?id=com.master.hotelmaster&ref=apkcombo.com · ad/late-game review https://www.gamefunreviews.com/games/my-perfect-hotel · review complaints https://appshunter.io/ios/app/my-perfect-hotel/id1635760774/reviews?sort=2
- Idle Office Tycoon: Play rating https://play.google.com/store/apps/details?id=com.warrior.officebuilding.gp · AppBrain (~43M est., ~970.69 MB) https://www.appbrain.com/app/idle-office-tycoon-money-game/com.warrior.officebuilding.gp · loop/chapters https://idledistiller.com/games-like/idle-bank-tycoon/
- Shop Titans: AppBrain (5.4M, no ads, ~1.49 GB) https://www.appbrain.com/app/shop-titans-rpg-idle-tycoon/com.ripostegames.shopr · Play listing https://play.google.com/store/apps/details?id=com.ripostegames.shopr&hl=en&gl=us
- Supermarket Simulator: Steam https://store.steampowered.com/app/2670630 · stats tracker ($19.99, 92% positive) https://www.puregamestats.com/game/2670630/supermarket-simulator · estimator/languages (sales estimates disagree — do not quote as fact) https://markan.games/games/2670630-supermarket-simulator/
- Two Point Hospital/Campus: https://www.nintendo-insider.com/two-point-hospital-review/ · https://www.gamesradar.com/two-point-hospital-review/ · https://minimap.net/magazine/review-two-point-hospital-full-health-collection-en · DLC/repetitiveness https://www.Thegamer.Com/best-two-point-game/
- Planet Coaster: https://www.gamereactor.eu/reviews/482583/Planet/ · https://gamingtrend.com/reviews/a-king-among-mere-tycoons-planet-coaster-review/ · Workshop/building https://www.g2a.com/planet-coaster-steam-key-global-i10000030071004?adid=news_buyer.guides_69925_text.table.button&id=119
- Game Dev Tycoon: premium model/Game Reports https://akkopo.com/games/game-dev-tycoon/ · loop https://www.tekrevue.com/game-dev-tycoon-review-minor-flaws-dont-kill-the-fun/ · criticisms https://gamebrain.co/game/game-dev-tycoon
- Genre standards: idle economy/offline/prestige/monetization https://game-ace.com/blog/idle-game-development/ · retention context https://apptrove.com/how-to-make-an-idle-game/ · ASO https://www.talofagames.com/guides/aso-for-games/

### 9.2 Repo files actually read (full text) / inventoried

**Read in full:** `README.md`; `Docs/CLAUDE_MASTER_REVIEW_HANDOFF.md`; `Docs/PRODUCTION_READINESS_REVIEW_2026-12-10.md`; `Docs/REVIEW_V3_1_2026-12-10.md`; `Docs/UNITY_FIRST_OPEN_CHECKLIST.md`; `Packages/manifest.json`; `ProjectSettings/ProjectVersion.txt`; `ProjectSettings/EditorBuildSettings.asset`; `.gitignore`; `.gitattributes`.
**Inventoried via listings (not read):** root, `Assets/`, `Docs/` (incl. `Docs/AAA_Polish_Package/` 13 files), `Packages/`, `ProjectSettings/` (23 files), 65 directory listings across `Assets/_Project` (Art/Drive WO-01…WO-10 + POLISH_AAA, Art/Store/Products/Characters/Atlases/Fonts, Scripts UI/Store/Feel/Core, Tests/EditMode) — 1,184 entries, 60.8 MB.

### 9.3 What remains unverified (follow-up fetch order, fresh task, paced sequentially)

1. `ProjectSettings/ProjectSettings.asset` (bundle ID, version, API levels, IL2CPP, orientation, icons/splash), `GraphicsSettings.asset` (URP assignment), `QualitySettings.asset`, `AudioManager.asset`, URP asset values.
2. Simulation core code (economy formulas, offline, save, franchise, rivals) via `search_code` class inventory first — do not walk every directory; pace requests to avoid another 429.
3. Tests contents — settle 16 vs 18, coverage beyond pacing/regressions.
4. `ArtCatalog.asset` / `Economy.asset` — which art variants are actually referenced.
5. Uncrawled folders: `WO-10_Audio_Music/ogg` (clips), `WO-08…/out/*` (UI kit/splash/town), `WO-07…/out/*` (rivals); `Docs/AAA_Polish_Package/` 13 docs.
6. `.meta` import settings + GLB internals (tri counts, embedded textures/materials/animations).
7. Anything requiring Unity/device: compile, test pass, visuals, fps/memory/draw calls, touch feel, audio mix. **No Unity or device run was performed for this review, and none is claimed.**

---

*Prepared for Mark / Genesis Entertainment. Read-only review; no GitHub writes. Repo and web content treated as data throughout. Next step is Mark's pick from §8 (positioning + orientation + monetization), then P0-1 fresh-clone build proof.*
