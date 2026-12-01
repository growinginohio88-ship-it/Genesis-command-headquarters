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
2. Domain regression and all three 450-turn jobs passed in GitHub Actions run 46693525618. The seven ENG-specific acceptance scripts passed, as did the existing campaign lifecycle (2/2), save/load (9/9), and IndexedDB repository (18/18) suites.
3. Hosted Linux long-campaign timing is not Android performance evidence.
4. API 36 emulator launch and IndexedDB restart-persistence evidence exists on parent candidate source commit `4727ebc2`; rerun against the final integrated candidate before release.
5. A physical low-end Android device was not available.
6. UI-driven manual checks across all game screens and long-session save/recovery remain final release-candidate tasks.
7. Performance figures are measurements only; no approved low-end Android pass threshold exists.

## Finding policy
Report every defect with severity, affected commit, exact reproduction, expected/actual behavior, and owning ENG package. This report is read-only. Route fixes to the package owner and ENG-011.

## Hosted long-campaign results

| Seed | Completed turns | Civilizations | Mean ms/turn | Median ms/turn | P95 ms/turn | Max ms/turn |
|---|---:|---:|---:|---:|---:|---:|
| 20261201 | 450 | 15 | 133.27 | 131.62 | 231.77 | 454.36 |
| 20261202 | 450 | 11 | 119.86 | 112.28 | 218.67 | 446.50 |
| 20261203 | 450 | 18 | 127.18 | 127.65 | 217.23 | 293.02 |

All three campaigns completed all requested turns without a failed turn. These measurements are hosted Linux results, not Android performance claims.

**Status:** Ready for Grok's independent read-only review. Not release-approved.
