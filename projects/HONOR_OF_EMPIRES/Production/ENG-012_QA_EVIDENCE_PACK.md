# ENG-012 — Independent QA Evidence Pack (Draft for Grok Review)

**Candidate:** `work/eng003-009-012-review`  
**Base:** current ENG-001/002/010/011 candidate PR #9  
**Mode:** read-only QA; this report is evidence gathering, not a code-change authorization or release sign-off.

## Automated scope
- Eight-era setup: three fixed seeds per era (24 deterministic world-generation cases), selected-nation filtering, roster identity, historical anchor coordinates, capital ownership, city/resource/research initialization, and mismatch rejection.
- AI planner: all eight eras, six archetypes, four mix modes, deterministic fixed-snapshot planning, unique order IDs, current-turn attribution, and living non-player ownership.
- Military: casualty/health bounds, experience caps, manpower reinforcement, technology-driven army/support/commander capacity, and fortification cost/ownership/level behavior.
- Intelligence/diplomacy: sight radius, scout sight, 12-turn report TTL, war-only peace, duplicate annex normalization, and invalid annex rejection.
- Economy/research: technology prerequisite references and finite territory/realm yield ledgers on a live generated campaign.
- Endgame: wonder ID/prerequisite integrity, invalid wonder rejection, initial victory state, and pending-event choice guard.
- Map: all 807 render-geometry IDs match simulation map IDs; era sprite sheets, art-culture resolution, and LOD metadata are checked.
- Existing campaign lifecycle and save/load acceptance are rerun.
- Three fixed seeds each run a 450-turn modern-era, low-density hosted simulation benchmark using the existing pace runner. Measurements are reported without inventing pass thresholds.

## Known release-gate limitations
1. Grok's independent read-only review remains required; this pack is prepared for that review and does not claim Grok sign-off.
2. CI has not yet run on this branch at the time this draft was created; attach workflow results and benchmark outputs after completion.
3. Hosted Linux long-campaign timing is not Android performance evidence.
4. API 36 emulator launch and IndexedDB restart-persistence evidence exists on parent candidate source commit `4727ebc2`; rerun against the final integrated candidate before release.
5. A physical low-end Android device was not available.
6. UI-driven manual checks across all game screens and long-session save/recovery remain final release-candidate tasks.
7. Performance figures are measurements only; no approved low-end Android pass threshold exists.

## Finding policy
Report every defect with severity, affected commit, exact reproduction, expected/actual behavior, and owning ENG package. This report is read-only. Route fixes to the package owner and ENG-011.

**Status:** Ready for independent review after CI evidence is attached. Not release-approved.
