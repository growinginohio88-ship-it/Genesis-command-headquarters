# HONOR OF EMPIRES

## Lightweight Test Game & Multi-Discipline Review Package

**Prepared for:** Grok (Quality & Review), Gemini (Research & Systems/UI
Review), Muse (Creative & Art Direction)\
**Project:** Genesis Entertainment\
**Build purpose:** Functional systems test --- not an art or
presentation build\
**Status:** Review candidate; not a release build

------------------------------------------------------------------------

## 1. Executive instruction

Create and review a small, playable **Honor of Empires** test game using
code and clearly marked asset placeholders only.

This build exists to test whether the game's core structure, screens,
rules, interactions, and system connections are coherent and usable
before investing in final art, animation, audio, or large-scale content
production.

### Hard exclusions

-   No music, soundtrack, or audio.
-   No sound effects or voice.
-   No finished illustrations, photographs, portraits, maps, icons, or
    other production artwork.
-   No finished sprite sheets, animated sprites, particle effects, or
    cinematic sequences.
-   No decorative effects added merely to make the prototype look
    finished.
-   Do not silently replace approved design decisions with new designs.

Use simple shapes, text labels, neutral colors, and obvious placeholders
such as `[UNIT PORTRAIT PLACEHOLDER]`, `[WORLD MAP PLACEHOLDER]`, and
`[GREAT PERSON SPRITE PLACEHOLDER]`.

**The placeholders must identify the intended asset and its required
role.** They should not be empty decorative boxes.

------------------------------------------------------------------------

## 2. Source-of-truth rules

1.  The approved Honor of Empires vision and Stage 1 Architecture
    Baseline govern the build.
2.  The approved v0.850 baseline is immutable and reference-only. Do not
    overwrite it or promote a prototype over it.
3.  Later prototypes and experiments are references, not authority to
    reverse approved decisions.
4.  Do not reopen settled decisions unless a demonstrable conflict,
    defect, or missing specification makes it necessary.
5.  Keep the test game small. It should prove the architecture and
    representative gameplay loops, not attempt to contain the entire
    finished game.
6.  Mark assumptions and unresolved decisions explicitly. Never disguise
    a guess as an approved rule.

### Approved lightweight 0.1 architecture principles

-   Placeholder/mock map is acceptable for this test.
-   The player can inspect and select a territory.
-   The HUD displays the core game state.
-   The player can queue and cancel orders.
-   The player can end a turn.
-   Player and AI orders are processed together through a controlled
    turn flow.
-   A fixed coordinator pipeline owns turn progression.
-   Systems consume read-only state snapshots rather than modifying
    shared state unpredictably.
-   Systems do not install self-registering hooks.
-   State changes are validated before an atomic commit/save.

------------------------------------------------------------------------

## 3. What the test game must contain

Build one small, connected scenario that exercises the following
systems. Every screen must be reachable from the game interface, and the
displayed information must come from the same underlying game state.

### A. Main menu and campaign flow

-   Main menu with New Game, Continue (disabled when no save exists),
    and Options.
-   New Game opens a compact scenario setup.
-   Scenario setup includes starting era, difficulty, and AI nation
    density/options where supported by the current design.
-   Start Game enters the campaign with the game paused or in a clearly
    defined initial state.
-   Include a return-to-menu path with an appropriate unsaved-state
    warning if needed.

**Placeholder:** `[MAIN MENU BACKGROUND ART — NOT INCLUDED]`

### B. World map and territory selection

-   A simple schematic map with a small number of selectable
    territories.
-   Territory boundaries must be clear and selection must be reliable.
-   Selected territory has a visible outline or state change.
-   Unclaimed territory uses a neutral stone placeholder color.
-   Owned territory uses its owner's assigned political color.
-   Show territory name, owner, terrain, population or settlement status
    where applicable, and a short territory summary.
-   Map selection must update the territory information panel.
-   Do not attempt final GIS geography, real-world borders, terrain art,
    or map animation in this test.

**Placeholders:** `[WORLD MAP ART / GEOGRAPHY]`,
`[TERRITORY TERRAIN TEXTURE]`, `[CAPITAL MARKER]`

### C. HUD and time controls

-   Resource and status bar across the top.
-   Display the resources used by the selected test scenario.
-   Include current era, turn number, treasury or gold, and relevant
    stability/status indicators.
-   Include Pause, Play/End Turn, and speed controls only where they
    make sense for the approved turn-based model.
-   The game must not advance unexpectedly.
-   Make the current paused/active state unmistakable.

**Placeholder:** `[RESOURCE AND STATUS ICON SET]`

### D. Realm / government / civic management

-   Realm overview with nation name, government, capital, territory
    count, and key national statistics.
-   Government selection or display must use the approved government
    rules for the chosen era.
-   Show civic or administrative choices that have actual effects in the
    test simulation.
-   Include territory management entry points where supported.
-   Do not add government types that contradict the approved era/culture
    framework.

**Placeholder:** `[GOVERNMENT EMBLEMS]`, `[REALM ILLUSTRATION]`

### E. Military

-   Military overview with available forces, manpower or recruitment
    resource, upkeep, and command/order status.
-   Recruit at least one representative unit using a valid cost and
    eligibility check.
-   Queue a movement or other supported military order.
-   Allow a queued order to be cancelled before turn resolution.
-   Show a clear result after the turn resolves.
-   Keep combat limited to what the test build can validate; do not fake
    a complete battle system.

**Placeholders:** `[UNIT PORTRAITS]`, `[UNIT SPRITES]`, `[ARMY BANNER]`,
`[BATTLE OVERVIEW IMAGE]`

### F. Research and technology

-   Research screen with branches consistent with the approved
    technology structure.
-   Include at least a few technologies with prerequisites, costs or
    turn durations, and effects.
-   Player can select or change research according to the agreed rules.
-   Research progress updates through the turn coordinator.
-   A technology must produce a visible gameplay consequence, not just a
    changed label.

**Placeholder:** `[TECH TREE ART / NODE ICONS]`

### G. Diplomacy and trade

-   Diplomacy screen lists at least one AI nation with a flag/identity
    placeholder and relationship status.
-   Show available diplomatic actions and their eligibility.
-   At least one action can be submitted as a queued request or order.
-   Show an accepted, rejected, or pending outcome through the game
    state.
-   Trade options must have defined costs, benefits, and effects if
    included.
-   Do not show buttons that appear functional but do nothing.

**Placeholders:** `[NATION FLAGS]`, `[DIPLOMACY PORTRAITS]`,
`[DIPLOMATIC SCENE]`

### H. Cities, buildings, and population

-   At least one capital/city with a city management view.
-   Show population or settlement level and a small set of buildings.
-   At least one building can be constructed through a valid cost/time
    rule.
-   Building effects must appear in the relevant resource, population,
    military, or civic values.
-   Make construction status and completion clear.

**Placeholders:** `[CITY DIORAMA]`, `[BUILDING SPRITES]`,
`[CITY BACKGROUND]`

### I. Great People

-   Include a small representative Great Person record.
-   Display name, role/title, era, attributes, experience or level, and
    abilities as supported by the approved design.
-   Great Person titles should respect historical era and government
    type.
-   At least one ability must have a defined, testable effect.
-   Do not implement interpersonal relationship mechanics.

**Placeholders:** `[GREAT PERSON PORTRAIT]`, `[GREAT PERSON SPRITE]`

### J. Events and notifications

-   Include a small event/news panel.
-   Show turn-stamped notifications for important outcomes:
    construction, research, recruitment, diplomacy, or AI activity.
-   Notifications must be connected to actual state changes.
-   Diplomatic requests should follow the approved notification lifetime
    rule (12 turns).
-   Do not generate repetitive filler events just to make the panel look
    busy.

**Placeholder:** `[NEWSPAPER / EVENT PANEL ART]`

------------------------------------------------------------------------

## 4. Minimum playable scenario

Use a deliberately small scenario so reviewers can follow the cause and
effect of every action.

Suggested test setup:

-   One player nation with one capital.
-   A small set of adjacent territories, including at least one
    unclaimed territory.
-   One AI nation.
-   A small resource set appropriate to the selected starting era.
-   A few recruitable units.
-   A small technology branch with prerequisites.
-   A few city buildings.
-   One Great Person.
-   A handful of event types.

The scenario must support this complete test loop:

1.  Start a new campaign.
2.  Inspect the realm and its territories.
3.  Select a territory and inspect its details.
4.  Open the city screen and queue a building.
5.  Open the military screen and recruit a unit.
6.  Queue a valid order.
7.  Cancel one queued order and confirm the state is unchanged by the
    cancelled order.
8.  Select research.
9.  Submit a diplomatic action.
10. End the turn.
11. Confirm player and AI orders resolve through the coordinator.
12. Confirm costs, progress, ownership, and other effects are reflected
    correctly.
13. Confirm notifications describe the actual results.
14. Save and reload, verifying that the committed state is preserved.

If an action is not implemented, label it **NOT IMPLEMENTED** and
disable it. Do not present a dead control as a working feature.

------------------------------------------------------------------------

## 5. Architecture and implementation requirements

The prototype must be maintainable enough to expose real design and
engineering problems.

### State and systems

-   Define a single authoritative campaign state.
-   Separate UI rendering from simulation rules.
-   Use explicit commands/orders for player actions.
-   Validate commands before they enter the queue.
-   Process player and AI orders through the same controlled
    turn-resolution flow where applicable.
-   Use a fixed coordinator pipeline with documented stages.
-   Systems should read snapshots and return proposed changes/results;
    avoid uncontrolled direct mutation.
-   Validate the complete proposed result before committing it.
-   Commit/save atomically after successful validation.
-   A failed validation must not leave half-applied changes.
-   Keep stable IDs for nations, territories, units, cities,
    technologies, buildings, Great People, and events.
-   Avoid duplicated sources of truth for values such as ownership,
    resources, or research progress.

### Suggested turn pipeline

1.  Freeze/read the current state snapshot.
2.  Collect and validate queued player orders.
3.  Generate and validate AI orders.
4.  Resolve orders in a deterministic, documented order.
5.  Apply economy, construction, recruitment, research, diplomacy, and
    other scheduled updates.
6.  Generate events/notifications from actual outcomes.
7.  Validate the proposed next state.
8.  Atomically commit the next state and save.
9.  Refresh the UI from the committed state.

The exact stage ordering must be documented. If the implementation
changes this sequence, explain why and identify any consequences.

### Persistence and reliability

-   Save format must be versioned.
-   Loading must validate the save before using it.
-   Invalid or incomplete data must fail safely with a useful message.
-   A save/load round trip must preserve the campaign state.
-   Avoid hidden global state and order-dependent UI side effects.
-   Provide basic tests for validation, turn resolution, cancellation,
    and save/load.

------------------------------------------------------------------------

## 6. Four-part review framework

All reviewers must assess every system and subsystem under these four
categories. Do not give a general impression in place of a
system-by-system audit.

### 1. ART --- Visual identity and asset completeness

Evaluate:

-   **Style match:** Does the planned visual treatment fit Honor of
    Empires' established visual direction?
-   **Coverage:** Is every screen, system, unit, building, nation,
    event, and interaction accounted for?
-   **Completeness:** Are all required stills, sprites, portraits,
    icons, UI elements, animations, and effects identified?
-   **Sufficiency:** Is there enough art variety to represent the actual
    content without excessive reuse?
-   **Consistency:** Do assets belong to the same world, era, culture,
    and interface language?
-   **Production readiness:** Are dimensions, formats, states, variants,
    animation needs, and intended usage clear?
-   **Placeholder accuracy:** Does each placeholder specify exactly what
    asset is required?

Identify missing art, redundant art, incorrect art, mismatched styles,
and assets that should be replaced or upgraded.

### 2. QUALITY --- Depth, correctness, and integration

Evaluate:

-   Is each system fully thought through?
-   Are the rules and outcomes explicit?
-   Does every visible feature correspond to a real game system?
-   Are controls functional, correctly named, and correctly placed?
-   Are prerequisites, costs, limits, failure states, and edge cases
    covered?
-   Do systems interact correctly with each other?
-   Are there contradictions, duplicate mechanics, dead ends, or exploit
    paths?
-   Is the UI clear about what happened and why?
-   Are state, turn resolution, save/load, and error handling reliable?
-   Is the system sufficiently developed to belong in a production game?

Do not confuse a screen that exists with a system that is complete.

### 3. QUANTITY --- Breadth, choice, and replayability

Evaluate whether each system has enough meaningful options and variety.

Examples include:

-   Nations, cultures, subcultures, names, and identities.
-   Government types and policy choices.
-   Units, unit roles, upgrades, and military options.
-   Technologies, branches, prerequisites, and strategic paths.
-   Buildings, city specialization, and development choices.
-   Great People, titles, roles, attributes, and abilities.
-   Diplomacy, trade, treaties, and political approaches.
-   Events, outcomes, and scenario variation.
-   Terrain, regions, resources, and territory roles.
-   Multiple ways to achieve objectives and multiple viable strategies.

The test game may contain only representative examples. Reviewers must
judge the required full-game content breadth, identify gaps, and
recommend realistic target quantities. Variety must be meaningful, not a
list of cosmetic duplicates.

### 4. FUNCTIONALITY --- Playability and system behavior

Evaluate:

-   Can the player complete the intended action?
-   Does the action change the correct state?
-   Are costs and rewards correct?
-   Do systems communicate and update one another?
-   Does turn resolution behave consistently?
-   Are player and AI actions handled correctly?
-   Can actions be queued, cancelled, rejected, or resolved as
    appropriate?
-   Are UI values and notifications synchronized with the actual state?
-   Does saving/loading preserve the correct state?
-   Are controls responsive and usable on the intended Android-first
    target?
-   Are there crashes, freezes, invalid states, or unrecoverable
    situations?

For every issue, provide reproduction steps, expected behavior, actual
behavior, severity, and a recommended correction.

------------------------------------------------------------------------

## 7. Reviewer assignments

Each reviewer should perform an independent review first. Do not let one
reviewer's conclusions substitute for another's.

### GROK --- Chief Quality & Review Officer

Primary responsibility: independent, skeptical quality audit.

-   Test every available screen and action.
-   Challenge whether systems are real, complete, coherent, and
    integrated.
-   Find contradictions, missing rules, dead controls, exploits, and
    edge cases.
-   Audit the turn pipeline, state validation, AI order handling, and
    persistence.
-   Assess all four review categories, with strongest emphasis on
    Quality and Functionality.
-   Separate critical blockers from improvements and optional ideas.
-   Do not redesign approved systems merely because another approach is
    preferred.

**Required output:** Independent QA report, reproducible defect list,
severity ratings, system completeness verdicts, and release-blocking
issues.

### GEMINI --- Chief Research & Intelligence Officer

Primary responsibility: systems research, completeness, UI/UX, and
content breadth.

-   Compare the prototype against the approved vision and system
    requirements.
-   Identify missing subsystems, options, data fields, content
    categories, and player choices.
-   Research sensible historical and genre conventions where the design
    has genuine gaps.
-   Evaluate screen organization, information hierarchy, navigation, and
    Android usability.
-   Identify the asset requirements implied by each system, without
    creating finished art.
-   Assess all four categories, with strongest emphasis on Quality,
    Quantity, and system coverage.
-   Distinguish established requirements from researched
    recommendations.

**Required output:** System-by-system completeness matrix,
research-backed recommendations, missing content inventory, UI/UX
findings, and proposed target quantities.

### MUSE --- Chief Creative & Production Officer

Primary responsibility: visual identity and art-production readiness.

-   Review every screen and placeholder.
-   Determine whether the intended art matches the established Honor of
    Empires direction.
-   Identify every missing still, sprite, portrait, icon, animation,
    effect, UI asset, and variant.
-   Identify duplicate, unnecessary, mismatched, outdated, or
    incorrectly assigned assets.
-   Check that art coverage scales to the real quantity of nations,
    cultures, eras, units, buildings, Great People, and events.
-   Assess all four categories, with strongest emphasis on Art and
    production feasibility.
-   Do not create replacement art during this review. First identify
    exactly what is needed.

**Required output:** Complete art audit, asset gap register,
replacement/upgrade list, duplication list, placeholder corrections, and
prioritized art work orders.

------------------------------------------------------------------------

## 8. Required review format

For every major system and subsystem, provide a row or section
containing:

  -----------------------------------------------------------------------
  Field                               Required information
  ----------------------------------- -----------------------------------
  System / subsystem                  Exact game system name

  Current status                      Complete, partial, placeholder,
                                      missing, or not testable

  Art                                 Match, coverage, missing assets,
                                      replacement needs

  Quality                             Rules, depth, correctness,
                                      integration

  Quantity                            Current variety, target variety,
                                      missing choices

  Functionality                       Working behavior, defects, untested
                                      behavior

  Severity                            Critical, high, medium, low, or
                                      recommendation

  Evidence                            Screen, action, state, code
                                      location, or reproduction steps

  Required action                     Specific change needed

  Owner                               Engineering, Art, Design, Research,
                                      or shared

  Dependencies                        What must be completed first
  -----------------------------------------------------------------------

### Status definitions

-   **Complete:** Meets the defined requirement and has been verified.
-   **Partial:** Some functionality or content exists, but required
    parts are missing.
-   **Placeholder:** Intended structure is visible, but the real system
    or asset is not present.
-   **Missing:** No implementation or defined content exists.
-   **Not testable:** The build does not provide enough access or
    evidence to judge it.

Do not mark a system complete solely because a menu, button, label, or
placeholder exists.

------------------------------------------------------------------------

## 9. Priority and work-order rules

Classify findings:

-   **P0 --- Blocker:** Prevents the test game from functioning or
    threatens data integrity.
-   **P1 --- Required:** Must be corrected before the next meaningful
    integration/review milestone.
-   **P2 --- Important:** Needed for a complete production system but
    not a blocker for this test.
-   **P3 --- Enhancement:** Useful improvement that can be scheduled
    after core requirements.

Every work order must include:

1.  Unique ID.
2.  System and subsystem.
3.  Problem or missing requirement.
4.  Exact expected result.
5.  Acceptance criteria.
6.  Dependencies.
7.  Required files or asset references.
8.  Responsible department.
9.  Verification method.

Do not create vague work orders such as "improve diplomacy" or "add more
art." State exactly what is missing and how completion will be verified.

------------------------------------------------------------------------

## 10. Rules for preserving the design

-   Do not change the six foundational culture groups: Woodland,
    Mountain, Plains, Coastal, Desert, and Arctic People. Additional
    named cultures/subcultures must be assigned within those groups.
-   Preserve the approved turn-based campaign model.
-   Preserve the approved core screen structure: Realm, Military,
    Research, Diplomacy/Trade, and the related city/territory
    management.
-   Preserve the established historical era progression and
    era-appropriate systems.
-   Great Person titles must reflect historical era and government type;
    retain experience, titles, attributes, and special abilities. Do not
    add interpersonal relationship mechanics.
-   The battle vision includes both a campaign/battle overview and an
    animated visual skirmish in the finished game. This test build uses
    placeholders only.
-   The target is Android-first, with desktop secondary.
-   Keep systems understandable and strategically meaningful. Avoid
    needless complexity and decorative mechanics.
-   New suggestions must be labeled as recommendations, not silently
    treated as approved decisions.

------------------------------------------------------------------------

## 11. Final deliverables from the review team

Each reviewer returns:

1.  Executive summary and overall readiness verdict.
2.  Full system/subsystem audit using all four categories.
3.  Missing systems and subsystems.
4.  Incomplete or poorly defined systems.
5.  Duplicate, redundant, or unnecessary elements.
6.  Quantity gaps and recommended content targets.
7.  Art gaps and asset replacement needs, where relevant.
8.  Functional defects and reproduction steps, where relevant.
9.  Prioritized work orders.
10. A list of decisions requiring CEO approval.

### Consolidation rule

After all three independent reviews are received, consolidate them into
one master register.

-   Merge duplicate findings without losing evidence.
-   Preserve disagreements and identify what evidence would resolve
    them.
-   Separate approved requirements, defects, recommendations, and CEO
    decisions.
-   Identify dependencies and the correct implementation order.
-   Do not begin a broad redesign or production-art expansion until the
    consolidated findings and resulting work orders are reviewed.

------------------------------------------------------------------------

## 12. CEO's acceptance standard

The goal is not to make a tiny game look finished. The goal is to prove
that the foundation is correct and expose what remains.

The test game is successful when:

-   The core campaign loop can be played and repeated.
-   Screens are connected to one coherent state.
-   Actions have real, explainable consequences.
-   Turn resolution is controlled, validated, and reproducible.
-   The architecture can support expansion without rebuilding the
    foundation.
-   Missing systems and content are visible rather than hidden.
-   Every art requirement is identified without spending time on
    finished assets.
-   The three reviews produce actionable, non-duplicative work orders.

**Review principle:** Be thorough and critical. Do not approve something
because it exists. Approve it only when it works, fits the vision, has
sufficient depth and variety, and is ready for its next production
stage.