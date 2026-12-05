# Honor of Empires 1.1 --- Master Systems Registry

**Registry:** HEO-MASTER-REGISTRY-001\
**Version:** 0.1 --- Consolidated review draft\
**Date:** 3 December 2026\
**Review baseline:** `main` at
`568c4c69ec8ef6f141a95793cb3eb6eb687cc7a0`\
**Status:** CEO review required --- no implementation or work-order
authorization implied

------------------------------------------------------------------------

## 1. Purpose and rules

This registry consolidates the independent reviews from ChatGPT, Gemini,
Grok, and Muse into one decision and work-planning source for Honor of
Empires 1.1.

It is intended to:

1.  Preserve every distinct defect, gap, proposal, and open design
    choice supplied in the reviews.
2.  Merge duplicates without losing the original source references.
3.  Separate implemented systems from systems that are actually
    verified.
4.  Separate technical fixes from CEO design decisions.
5.  Prevent duplicate work orders and conflicting art or engineering
    assignments.
6.  Give the CEO a manageable set of questions to answer before new work
    orders are issued.

**No code was changed. No PR was merged. ENG-012 was not run. No new
work order is authorized by this document.**

### Status definitions

-   **Implemented:** The code or asset exists.
-   **Integrated:** The code or asset is in the canonical runtime branch
    and connected to its intended consumer.
-   **Verified:** A relevant automated or manual test has demonstrated
    the behavior.
-   **Partial:** Some of the intended behavior exists, but a meaningful
    part is missing.
-   **Unverified:** The available evidence does not establish that it
    works in the required conditions.
-   **Decision required:** The implementation depends on a CEO design
    choice.

A system can be implemented without being integrated, and integrated
without being verified. That distinction is essential to this review.

### Priority definitions for the consolidated registry

These are provisional master priorities. Original reviewer severity
labels should remain attached to each finding until the CEO approves the
final work-order plan.

-   **P0 --- Release blocker:** A defect or integration hazard that can
    break a major system, corrupt the player experience, or make a
    candidate build unsafe to release.
-   **P1 --- Required for 1.1:** A major system defect, missing
    player-facing function, or unclosed release criterion.
-   **P2 --- Important polish/depth:** A meaningful improvement,
    consistency issue, or design decision that may be scheduled after
    core blockers.
-   **P3 --- Cleanup:** Low-risk cleanup or documentation work.

------------------------------------------------------------------------

## 2. Executive verdict

**Honor of Empires 1.1 is not yet production-ready.**

The project has a substantial working foundation: an 807-territory map,
a broad eight-era technology and unit catalogue, city and building
progression, diplomacy, espionage, AI archetypes, multiple victory
paths, an offline Android build, and a real save architecture.

The main remaining work is not a wholesale redesign. It is:

-   Closing confirmed simulation and economy defects.
-   Completing player-facing UI for systems already implemented in
    simulation.
-   Resolving inconsistent scoring, identity, and era rules.
-   Integrating approved art without overwriting other branches' work.
-   Proving long-campaign and physical-device reliability.
-   Making the AI use enough of the game's strategic systems to create a
    credible single-player opponent.
-   Resolving the CEO decisions that affect future art and engineering.

Muse's statement that only 1 of 65 systems is verified complete uses a
strict end-to-end completion standard. It should not be interpreted as
meaning that 64 systems are absent. Many are implemented but partial,
unintegrated, inconsistent, or not tested to the required standard.

### Highest-priority risks

1.  Wonders and army rearming can deduct resources twice.
2.  Research era restrictions can be bypassed by direct orders and AI
    selection.
3.  PR #23 can make normal cities invisible if merged without its 144
    runtime city images.
4.  PR #21 and PR #23 both change `map_sprites.js`; their changes need
    coordinated integration.
5.  Save milestones are written but are not available through the Load
    UI.
6.  Government identity is incorrectly mapped for 176 of 335 roster
    nations.
7.  Ancient-start AI civilizations have no foundational people assigned.
8.  Legacy scoring is inconsistent across Overview, Chronicle, and
    Victory.
9.  Several working systems have broken wiring: piracy patrols,
    espionage intelligence, newspaper casualties, artillery roles, and
    Galactic Operations UI.
10. The extended ENG-012 campaign and physical-device validation remain
    incomplete.

------------------------------------------------------------------------

## 3. Baseline and existing work-order status

### Canonical code baseline

Use the current `main` baseline:

`568c4c69ec8ef6f141a95793cb3eb6eb687cc7a0`

This commit is dated 2 December 2026 and records the ENG-012 final QA
hold. Older production documents refer to earlier snapshots, including
`98a223a...` and `580e287...`. Those references must be updated or
explicitly marked historical before new agents begin work.

### Existing engineering work orders

The current engineering status records ENG-001 through ENG-011 as
integrated. They should not be recreated as new parent work orders
merely because a defect has been found in their implementation.

  -----------------------------------------------------------------------
  Existing work order     Area                    Registry treatment
  ----------------------- ----------------------- -----------------------
  ENG-001                 Test foundation         Preserve; attach new
                                                  test gaps as follow-ups

  ENG-002                 Save repository         Preserve; attach
                                                  milestone UI and
                                                  fallback defects as
                                                  follow-ups

  ENG-003                 Historical starts and   Preserve; attach
                          placement               identity defects as
                                                  follow-ups

  ENG-004                 AI                      Preserve; attach AI
                                                  parity and identity
                                                  gaps as follow-ups

  ENG-005                 Military                Preserve; attach
                                                  artillery and roster
                                                  defects as follow-ups

  ENG-006                 Diplomacy, espionage,   Preserve; attach wiring
                          piracy, intelligence    defects as follow-ups

  ENG-007                 Economy, research,      Preserve; attach
                          governance, religion    economy, era, and
                                                  identity defects as
                                                  follow-ups

  ENG-008                 Events, wonders,        Preserve; attach UI and
                          endgame, victory        scoring defects as
                                                  follow-ups

  ENG-009                 Map renderer            Preserve; attach wrap,
                                                  art, and performance
                                                  defects as follow-ups

  ENG-010                 UI and mobile           Preserve; attach
                          experience              milestone, Back,
                                                  prompt, and SFX defects
                                                  as follow-ups

  ENG-011                 Central integration and Preserve; ChatGPT owns
                          architecture            its reserved
                                                  integration paths

  ENG-012                 Independent release QA  Still held; requires
                                                  explicit CEO
                                                  authorization before
                                                  the final matrix begins
  -----------------------------------------------------------------------

The existing focused reliability suite is present in the repository.
Previous focused workflows passed. That is not proof of the 450-turn
multi-seed campaign or physical-device behavior.

### ENG-012 status

The current main-branch engineering status records ENG-012 as held
pending CEO approval. A separate older status note records software-side
testing as approved. Because the current main commit explicitly
preserves the hold, this registry treats ENG-012 as **held pending CEO
confirmation**.

The following remain unverified:

-   Full eight-era fixed-seed setup matrix.
-   450-turn multi-seed campaign, or longest supported benchmark.
-   Save/load at early, middle, late, and era-transition points.
-   Process termination, background/foreground, and crash recovery.
-   Physical-device memory, frame-time, and persistence behavior.
-   Full art and terrain visual QA on the target Android device.

### Existing art work orders and register

The ART-WORK-ORDER-REGISTER and the Muse handoff for ART-WO-011 through
ART-WO-017 remain the art-side references. Their status needs
reconciliation with the newer deliveries:

-   ART-WO-009: 334 technology icons.
-   ART-WO-010: 30 Ancient flags and 30 Ancient emblems.
-   ART-WO-011: government and diplomacy SVG glyphs.
-   ART-WO-012: 12 category-level event/newspaper illustrations.
-   ART-WO-013 through ART-WO-017: audit and production-readiness
    subjects.
-   ART-WO-018: 144 city images for six foundational peoples, eight
    eras, and three city tiers.
-   IMP-01 through IMP-10: improvement-art findings; no new improvement
    art was created in that audit.

The existing Art register is stale in places. It should be updated to
show delivered packages, open PRs, and actual runtime integration rather
than relying on earlier "not started" statuses.

Muse reports 73 severity-ranked work items: 2 P0, 36 P1, 31 P2, and 4
P3. The summary supplied here identifies IMP-01 through IMP-10 but does
not contain the full description of all 73 items. The count is
preserved; missing item descriptions must not be invented.

------------------------------------------------------------------------

# PART I --- CONSOLIDATED SYSTEM FINDINGS

## 4. Functionality

### F-001 --- Double resource deduction on wonders and rearming

**Priority:** P0\
**Status:** Confirmed in current source

In `src/sim/orders.js`, the general order payment path deducts
`orderCost`. The `build_wonder` and `rearm_army` cases then deduct the
same cost again through their own logic.

**Impact:** Players and AI can lose their remaining treasury or
materials after an otherwise valid order. The second deduction is
clamped rather than rejected, so the loss can appear as unexpected
bankruptcy or resource depletion.

**Recommended direction:** Make one layer responsible for payment.
Remove duplicate deductions and test with a balance equal to the listed
cost plus a known remainder.

**Acceptance:** A wonder and a rearm order each deduct exactly once. A
test with cost plus 10 leaves exactly 10.

### F-002 --- Officer promotion does not reserve influence

**Priority:** P1\
**Status:** Confirmed in current source

`promote_officer` deducts 15 influence in its application path but is
omitted from `orderCost`. Pending orders therefore do not reserve the
influence.

**Impact:** Multiple promotions can be queued with only enough influence
for one.

**Recommended direction:** Include the 15 influence in the common
order-cost and committed-resource calculation. Remove the duplicate
manual deduction.

**Acceptance:** With 15 influence, the first promotion is accepted and
the second is rejected.

### F-003 --- Research era restrictions are incomplete

**Priority:** P1\
**Status:** Confirmed; broader than the original Gemini finding

There are three connected problems:

-   Direct research validation checks prerequisites and locked status
    but does not consistently enforce the civilization's current era.
-   The AI technology candidate list checks prerequisites but does not
    filter future-era technology.
-   `researchAndEraChecks` calls `nextFromQueue` without passing the
    state and civilization ID, even though `nextFromQueue` only enforces
    the era rule when those arguments are supplied.

The research UI exposes all era tabs. A direct validation probe accepted
an unlocked Bronze-era technology for an Ancient-era civilization when
its prerequisite list was empty.

**Impact:** Player and AI progression can bypass the intended era
sequence.

**Recommended direction:** Use one shared era-availability rule across
order validation, AI research selection, queue advancement, and UI
state. Decide whether future technologies may be queued but must wait,
or must be unavailable entirely.

**Acceptance:** An Ancient civilization cannot begin a future-era
technology before its era breakthrough. The AI obeys the same rule.
Queued future research waits correctly.

### F-004 --- Strategic market uses the wrong resource key

**Priority:** P2\
**Status:** Confirmed

The resource registry uses `saltpetre`; the market price table uses
`gunpowder`. Saltpetre therefore falls through to the default price
rather than its intended price.

**Recommended direction:** Align the market key with the canonical
resource ID.

**Acceptance:** Buying five saltpetre uses the intended price, not the
fallback.

### F-005 --- Naval patrols do not suppress piracy

**Priority:** P1\
**Status:** Confirmed

Sea-zone IDs use uppercase `Z`; piracy checks for lowercase `z`.

**Impact:** The UI tells players to patrol sea zones, but the patrol is
not counted and does not reduce piracy.

**Recommended direction:** Use the canonical `isZone()` helper rather
than a case-sensitive string prefix.

**Acceptance:** A fleet patrolling a valid `Z...` sea zone reduces
piracy by the intended amount.

### F-006 --- Espionage bonuses and spy-network intelligence use mismatched state keys

**Priority:** P1\
**Status:** Confirmed

-   The spy bonus reads `state.council` and seat names that do not match
    the actual `state.councils[civId].diplomacy` structure.
-   Recon writes `state.spyReveals`, while the intelligence tier
    calculation reads `state.espionageSpyNetwork`.

**Impact:** Diplomacy council bonuses do not apply, and successful recon
does not grant the intended Tier-3 intelligence in the Empire Ledger.

**Recommended direction:** Align the readers with the canonical state
fields and seat ID. Ensure reveal expiry is respected.

**Acceptance:** A Diplomacy minister increases the spy bonus; a
successful recon produces Tier-3 intelligence for its valid duration.

### F-007 --- Newspaper battle reports show zero KIA

**Priority:** P1\
**Status:** Confirmed

Battle reports store casualties under `report.att.killed` and
`report.def.killed`. Newspaper code reads flat `attKia` and `defKia`
fields.

**Impact:** Newspaper battle headlines and dispatches show zero
casualties and cannot rank battles by actual casualty scale.

**Recommended direction:** Read the nested battle-report fields.

**Acceptance:** Newspaper casualty totals match the Battle Report modal.

### F-008 --- Two artillery units use an invalid role

**Priority:** P1\
**Status:** Confirmed

`flying_horse_artillery` and `sp_howitzer` use `arty`; combat and
artillery logic use `art`.

**Impact:** These units can be classified as infantry, miss artillery
counters, and fail to contribute to artillery barrage power.

**Recommended direction:** Normalize the role to `art` and ensure the
warfare helper uses the canonical role.

**Acceptance:** Both units classify as artillery and contribute to
artillery barrage power.

### F-009 --- Legacy scoring has three conflicting definitions

**Priority:** P1\
**Status:** Confirmed

The game currently has three different score calculations:

1.  `systems.js` writes `civ.score`, displayed as LEGACY in the Realm
    Overview.
2.  `victory.js` calculates a separate Wonder & Legacy value using
    `civ.legacy`, wonders, territories, and historic wins. `civ.legacy`
    is not populated by the current code.
3.  `extras.js` calculates another value for the Chronicle.

Additionally, wonder completion adds `w.legacy` to `civ.score`, but the
later `scoreUpdate()` recalculates and overwrites that value without
including the wonder bonus.

The current 750 threshold can be reached with five wonders and
approximately 88 territories, even before accounting for historic wins.

**Impact:** Players see inconsistent Legacy values, and the cultural
victory can become a territory-count race rather than the intended
combined legacy score.

**Recommended direction:** Use one pure score helper for Overview,
Chronicle, and Victory. The previously approved design direction is a
combined Military, Economy, and Influence Legacy score. Reconcile wonder
contribution and recalibrate the threshold.

**Acceptance:** All screens display the same value and the Wonder &
Legacy path uses the approved score definition.

### F-010 --- Galactic Theatre Operations have no player-facing buttons

**Priority:** P1\
**Status:** Confirmed

The action handler recognizes `galactic-op`, and the simulation
operations exist, but the territory sheet does not render the four
Future-era operation buttons.

**Impact:** Orbital Drop, Plasma Barrage, Ion Cannon, and Sector
Blockade are implemented but unreachable through the normal UI.

**Recommended direction:** Render the operations when the player is in
the Future Era, has the required technology, and is at war with the
territory owner.

**Acceptance:** All four operations appear and execute under valid
conditions.

### F-011 --- Protected Era Milestones cannot be loaded or viewed

**Priority:** P1\
**Status:** Confirmed

The save repository writes protected milestone records, but the Load
screen only lists three autosaves and ten manual slots.

**Impact:** The protected milestone feature exists in storage but not as
a player-accessible feature.

**Recommended direction:** Add a protected milestone section with view,
load, and export actions. Keep milestones protected from deletion or
overwrite.

**Acceptance:** Each saved era milestone is visible, loadable, and
exportable.

### F-012 --- Government identity mapping is incomplete

**Priority:** P1\
**Status:** Confirmed

Nine government IDs lack a `game` mapping in `GOVERNMENT_CATALOG`,
although the master mapping table contains the needed values.

**Impact:** 176 of 335 roster nations fall back to a generic government
based on era rather than their intended government.

**Recommended direction:** Complete the canonical mapping and use one
source of truth.

**Acceptance:** All 335 roster entries resolve to a valid intended
government or an explicitly approved fallback.

### F-013 --- Ancient-start AI civilizations have no foundational people

**Priority:** P1\
**Status:** Confirmed

Ancient-start AI civilizations are generated without a roster nation and
receive `people: null`. In a sample generated world, all AI
civilizations were missing a people assignment:

-   Low density: 58 AI civilizations.
-   Medium density: 81 AI civilizations.
-   Full density: 93 AI civilizations.

`peopleOfLand()` is imported into `world.js` but is not used for this
assignment.

**Impact:** Ancient AI nations do not receive one of the six
foundational people identities or the related cultural behavior.

**Recommended direction:** Assign the foundational people from the
capital territory's land and coastal classification.

**Acceptance:** Every Ancient-start AI civilization has exactly one of
the six foundational people groups.

### F-014 --- AI strategic parity is incomplete

**Priority:** P1\
**Status:** Partially confirmed; long-horizon behavior unverified

The AI is stronger than a simple expansion-and-attack planner. It has
archetypes, victory awareness, doctrines, air missions, field works,
trade, alliances, vassal actions, marriage, organizations, and peace
proposals.

However, the reviewed planner does not demonstrate consistent use of:

-   Covert operations.
-   Gold gifts.
-   Peace-deal clauses such as reparations or territory transfer.
-   Full faith and ideology changes.
-   All five victory paths at meaningful rates.

The AI also plans from global territory and army indexes rather than
using the same fog-of-war knowledge constraints as the player.

**Recommended direction:** Define the minimum AI parity bar before
adding every possible action. Test multi-seed campaigns for
non-militaristic archetypes and victory paths.

**Acceptance:** Seeded runs show the AI using its intended strategic
tools and pursuing more than conquest. Any intentional information
advantage is documented.

### F-015 --- AI archetypes and setup options are hidden

**Priority:** P2\
**Status:** Confirmed

-   Archetypes are assigned at setup and remain fixed.
-   Some scientific/economic goals change toward late-game space goals,
    but the underlying archetype is not re-evaluated.
-   AI mix is hardcoded as `Balanced Mix`; there is no setup control.
-   Historical profiles are silently applied. The profile table covers
    only a subset of later-era nations, and its `territories` values are
    not used by the world generator.

**Recommended direction:** Decide whether archetypes are permanent
national identity or adaptive strategy. Decide whether AI mix and
historical start profiles should be visible in setup or remain
automatic.

### F-016 --- AI transformations are not pursued

**Priority:** P1/P2\
**Status:** Confirmed as a missing AI behavior

The transformation tree is available to the player, but AI planning does
not issue transformation orders.

**Recommended direction:** Decide whether AI should use the same
transformation tree or whether transformations are intentionally
player-only.

### F-017 --- Wonder era labels are not enforced

**Priority:** P2 / decision required\
**Status:** Confirmed

Wonder validation checks technology requirements but does not enforce
the wonder's own era field. Nine of 24 wonders have a required
technology from an earlier era than their displayed era.

**Impact:** Some wonders may be built earlier than their historical era
label implies.

**Recommended direction:** Decide whether the era field is a hard gate
or descriptive metadata.

### F-018 --- Nuclear deterrence has no disarmament path

**Priority:** P2 / decision required\
**Status:** Confirmed

A non-nuclear civilization cannot declare war on a nuclear civilization.
Nuclear status is not removed by a disarmament action in the current
simulation.

**Recommended direction:** Decide whether this is intentional deterrence
or whether a treaty, disarmament, or conventional-war exception should
exist.

### F-019 --- Diplomatic offer lifetime differs from notification lifetime

**Priority:** P2 / decision required\
**Status:** Confirmed

Offers expire after four turns. Notifications remain visible for twelve
turns. These are separate behaviors and should not be confused.

**Recommended direction:** Decide whether offers should last four or
twelve turns. Preserve the twelve-turn notification display unless the
CEO changes it.

### F-020 --- AI-to-AI map exchange has no meaningful effect

**Priority:** P2 / decision required\
**Status:** Confirmed in current architecture

The map-exchange path records a flag for AI-to-AI exchange, but AI
planning already has access to global map ownership and army indexes.

**Recommended direction:** Resolve together with the AI fog-of-war
decision. If AI remains omniscient, remove or document the no-op. If AI
obeys fog, make map exchange transfer actual knowledge.

### F-021 --- Horizontal map wrap is not implemented

**Priority:** P1\
**Status:** Confirmed

The map renderer clamps the camera horizontally. Sea-zone data contains
wrap metadata, but the renderer does not wrap the world view.

**Prior decision:** Continuous east-west scrolling was previously
approved.

**Recommended direction:** Implement horizontal wrapping without
changing the frozen territory geometry or IDs.

### F-022 --- Embarkation is abstract

**Priority:** P2 / decision required\
**Status:** Confirmed

Armies can use sea-zone routes without requiring a transport fleet.
Enemy fleets can block crossings. The route arrow shows the path across
water, but there is no explicit embark/disembark marker or transport
animation.

**Recommended direction:** Decide whether to retain abstract transport
with clearer visual feedback or require fleets.

### F-023 --- Map improvements are currently building-derived decoration

**Priority:** P2 / decision required\
**Status:** Confirmed

The map renderer derives farms, mines, quarries, ports, factories,
defenses, and similar visuals from city buildings, deposits, and other
city state. There is no separate, fully independent map-improvement
object and build-order system.

**Recommended direction:** Decide whether 1.1 needs true placeable
improvement objects or whether building-derived decoration is the
intended scope.

### F-024 --- Event volume requires playtesting before expansion

**Priority:** P2\
**Status:** Implemented; density unverified

There are 44 historical event definitions, each with choices. The event
engine has Standard and Rich modes with different chance and cooldown
settings. Events are currently player-facing rather than a full AI
event-choice system.

Grok's proposed 80--120 event target is a suggestion, not a demonstrated
requirement. A 450-turn test should measure how many events a normal
campaign actually sees before more event content is commissioned.

**Recommended direction:** Measure event frequency, era coverage,
repeatability, and meaningfulness before expanding the event count.

### F-025 --- Great Person titles do not fully reflect government

**Priority:** P1/P2\
**Status:** Confirmed against the approved design direction

Council seat titles vary by era but do not fully incorporate government
type. Ruler/heir naming is also generic.

**Prior decision:** Great Person titles should reflect both historical
era and government type. Preserve experience, titles, attributes, and
special abilities. Do not add interpersonal relationship mechanics.

**Recommended direction:** Complete the era-plus-government title table
and use it consistently for Great People and governance.

### F-026 --- Faith and ideology era fields have two sources of truth

**Priority:** P2 / decision required\
**Status:** Confirmed

The runtime faith table uses `FAITHS.eraIndex` for availability. The
broader religion/ideology registry has its own `era` field. The ideology
mapping drops that era field, and ideology validation uses technology
requirements rather than a common era rule.

The reviewers report different mismatch counts because they compare
different era fields and different meanings. The current code does not
establish one unified rule.

**Recommended direction:** Define whether era means "first historical
existence" or display flavor. If it means first existence, make the same
canonical source drive roster validation and adoption gating.

### F-027 --- `cultureGroup` is descriptive, not a second foundational people system

**Priority:** P3 / decision required

`cultureGroup` is used for historical identity, event matching,
portraits, and visual selection. It is not currently a second
independent set of core gameplay modifiers.

**Recommended direction:** Keep it as historical identity metadata
unless the CEO wants named subcultures to affect gameplay.

### F-028 --- Calendar display and simulation time are different

**Priority:** P2 / decision required\
**Status:** Confirmed

`yearsPerTurn` drives simulation pacing. `calendarYears` drives the
visible calendar. Their values differ significantly by era. Era
`startYear` values are used when starting a campaign in that era; era
transitions do not snap the calendar to those historical dates.

**Recommended direction:** Decide whether the visible calendar should
represent actual simulation years or remain a stylized historical
display. Update the encyclopedia sentence and code comments to match.

### F-029 --- Campaigns have no fixed turn/era score endpoint

**Priority:** P2 / decision required

The five existing victory paths are implemented, but there is no
separate mandatory score victory at a fixed turn or era.

**Recommended direction:** Decide whether campaigns should remain
open-ended after victory or have a fixed final scoring point.

### F-030 --- Animated skirmish presentation is not implemented

**Priority:** P1 if required for 1.1; otherwise P2/post-core\
**Status:** Design gap

Current combat presentation uses map-level effects and a static Battle
Report modal. It does not provide the dedicated animated skirmish view
described in the approved direction.

**Prior decision:** Battle overview and animated visual skirmish are
separate from the later phased tactical battle system. Tactical combat
should not be treated as the same feature.

**Recommended direction:** Decide whether the animated skirmish is a 1.1
release requirement or a post-core presentation upgrade.

### F-031 --- Six near-duplicate unit concept pairs need curation

**Priority:** P2\
**Status:** Review required

Reported pairs:

-   Bireme / Bireme Galley.
-   Quinquereme / Heavy Quinquereme.
-   Dromon / Fireship Dromon.
-   Bomb Ketch / Siege Bomb Ketch.
-   Railway Gun / Railway Siege Gun.
-   MANPADS Team / MANPADS Air-Defense Team.

Do not delete automatically. Compare stats, roles, costs, upgrade links,
era, and distinct gameplay purpose.

### F-032 --- Order tie-break is deterministic but awaits CEO policy

**Priority:** Policy gate\
**Status:** Implemented

`compareOrders` uses phase priority, a deterministic hash of
civilization and turn, submitted sequence, then order ID.

This is deterministic. The remaining issue is whether the CEO accepts
the fairness policy or wants a different tie-break. Do not change it
before that decision.

------------------------------------------------------------------------

## 5. Quality and release readiness

### Q-001 --- Save architecture is substantial but not fully player-accessible

**Priority:** P1

Implemented storage features include three rotating autosaves, ten
manual slots, protected milestone records, IndexedDB primary storage,
localStorage fallback, compression, validation, checksums, and recovery
records.

Remaining issues:

-   Milestones are not listed in the Load UI.
-   Autosave is triggered through the UI after turn completion rather
    than being guaranteed by a core commit callback.
-   The localStorage fallback mislabels non-manual record kinds in
    `getRecord()`.
-   The missing `deleteManual()` method is not currently a user-facing
    blocker because the UI uses `deleteRecord()`. Do not create a
    separate work order for that method unless a real caller is
    introduced.
-   Device-level interrupted-turn and low-memory recovery remain
    unverified.

### Q-002 --- Android Back and Exit behavior is unclear

**Priority:** P1/P2

The Android Back handler is wired, but the current in-game behavior
routes to the game menu rather than providing a clearly defined app-exit
path. The CEO needs to decide whether Back should open the menu, return
to the main menu, or exit the app.

### Q-003 --- Native browser prompts remain in the Load UI

**Priority:** P2

`window.prompt()` and `window.confirm()` are used for save renaming and
import selection. Replace them with the existing in-app modal and
slot-picker patterns.

### Q-004 --- Several order sound effects use non-canonical order names

**Priority:** P2

The UI checks names such as `move`, `pass_law`, `enact_decision`, and
`build_walls`, while the simulation uses canonical names such as
`army_move`, `toggle_law`, `decision`, and `build`.

**Impact:** Some march, decree, and building sounds do not play.

### Q-005 --- CI does not enforce complete asset integrity

**Priority:** P1

The current packaging verifier checks required files, HTML references,
and local module imports. The Android build workflow does not run a
complete scan of dynamic image, audio, video, and font references.

A source-level scan of the current main-branch art resolver paths found
no missing exact static paths in the audited modules. That is not a
substitute for a CI manifest check, especially with new PRs adding
dynamic paths.

**Recommended direction:** Add a build-time asset manifest check
covering all runtime image, audio, video, font, and atlas paths.

### Q-006 --- Android build configuration is not the blocker

**Status:** Verified

-   `compileSdkVersion` and `targetSdkVersion` are set to 36 in the
    Android template.
-   The successful build workflow produces an APK and an unsigned AAB.
-   The emulator smoke test uses Android API 30 and checks that the app
    remains open for approximately 40 seconds.
-   This does not test gameplay, long campaigns, save recovery,
    API-36-specific behavior, or physical-device memory.

Do not create another work order simply to raise the target API. The
remaining work is deeper validation and signing the final release
artifact through the approved process.

### Q-007 --- Offline operation is supported

**Status:** Source-level pass

The reviewed app source uses local modules, local fonts, local assets,
and local audio. No remote fetch or network service dependency was found
in the audited application source.

Keep the offline single-player constraint.

### Q-008 --- Audio references resolve, but listening QA remains

**Status:** Partial

The music playlist references resolve to available audio files. The
music engine includes WebView autoplay unlock, background pausing,
guarded crossfades, and error skipping. Sound effects are procedural.

Remaining verification: loudness consistency, loop cleanliness,
transitions, and real Android playback.

### Q-009 --- Map data integrity is a strength

**Status:** Structural pass; visual/performance QA remains

The reviewed map data contains 807 territories, a consistent adjacency
graph, 198 sea zones, territory-to-zone links, road edges, and river
geometry. The reviewed structural checks found no dangling adjacency or
sea-zone references.

Keep the 807-territory map frozen. Visual border/terrain alignment and
low-memory Android rendering still require device QA.

### Q-010 --- Source export is not the full production repository

The 93-file source export did not include all binary assets, native
build files, or the root test suite. The two HTML files also embed a
large base64 hero image, which caused the earlier Markdown export to
truncate before all source modules loaded.

For future reviews, keep source text, binary asset manifests, tests, and
native build configuration as separately indexed components. Avoid
embedding the same large hero image in multiple HTML files.

### Q-011 --- Review-mode isolation

Review-only modules must not be included as active production features.
The build process copies the web directory from the branch being built,
so the release branch and build source must be explicit.

### Q-012 --- Baseline and work-order documents need reconciliation

The current main baseline is `568c4c69...`. Older documents refer to
`98a223a...` and `580e287...`. The Art register also contains statuses
that predate newer packages and PRs.

Update the master plan, Art register, Engineering register, and release
checklist to one canonical baseline and current PR status.

------------------------------------------------------------------------

## 6. Quantity and content inventory

### Count reconciliation

Different reviewers counted subsets of the data rather than the same
total.

  ------------------------------------------------------------------------
  System                               Current total Explanation
  --------------------- ---------------------------- ---------------------
  Territories                                    807 Frozen canonical map

  Nations                                        335 Full roster across
                                                     eras; not all active
                                                     simultaneously

  Technologies                                   334 110 core + 20
                                                     combat + 96 bonus +
                                                     108 gate technologies

  Units                                          364 55 core + 31 new +
                                                     278 expanded

  Buildings                                       54 Building definitions

  City levels                                      5 Five city progression
                                                     tiers

  Wonders                                         24 All 24 have
                                                     corresponding wonder
                                                     art

  Historical events                               44 Each has choices;
                                                     one-time player event
                                                     pool

  Faiths                                          29 Runtime faith
                                                     definitions

  Ideologies                                       6 Runtime ideology
                                                     definitions

  Sea zones                                      198 Sea-zone graph

  Rivers                                         166 River geometry
                                                     entries
  ------------------------------------------------------------------------

**Why the reports differ:**

-   The 96-tech count corresponds to the bonus technology subset, not
    the complete tree.
-   The 278-unit count is the expanded-unit subset, not the complete
    unit registry.
-   The complete unit count is 364.
-   The 335 nations are the full roster across different eras. Ancient
    starts generate AI civilizations from land/culture data rather than
    selecting all 335 roster entries.

### Unit progression