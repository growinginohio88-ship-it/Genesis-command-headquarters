# Honor of Empires — Project Version Register

**Maintainer:** ChatGPT (project baseline/version tracking)  
**Last checked:** 2026-11-24  
**Rule:** Approved baselines are immutable. Candidates and prototypes are never promoted automatically.

## Source of truth

### Approved app baseline
- **Version:** v0.850
- **Status:** Approved app baseline; immutable.
- The exact runnable v0.850 app artifact was not located in the current Library inventory. This remains an artifact-location gap, not permission to substitute another version.

### Approved architecture baseline
- **Version:** Honor of Empires 0.1 Architecture Baseline
- **Status:** CEO approved on 2026-11-24.
- **Artifact:** `Honor_of_Empires_0.1_Architecture_Baseline_APPROVED.md`
- **Scope:** New vanilla 0.1 architecture, state/command direction, turn lifecycle, system boundaries, map interface direction, and prototype intake governance.
- This approval does not approve any prototype for integration, approve unconfirmed gameplay values, or promote an app build.

### Latest identified app/map candidate
- **Version:** v0.896
- **Artifact:** `Honor_of_Empires_v0.896_V17_Startup_Camera_Fix.html`
- **Status:** Candidate only; not approved as app baseline.

### Map work
- Map redesign remains subject to CEO's detailed territory-change instructions and map approval.
- Stage 2 of 0.1 uses placeholder/mock map data until Claude's map is approved.
- Previously created consolidated-territory map and merge manifest are not current; do not continue from them.

### Claude turn-engine prototype
- Reported standalone prototype: 55/55 tests; deterministic 10-turn simulation.
- **Status:** Separate prototype; not integrated or promoted. Compatibility audit was based on v0.846 and v0.896, not verified against exact v0.850 source.
- Existing CEO decisions remain: diagnostics separate from canonical gameplay state; `expectedTurn` required for UI orders; no integration without approval.

## Promotion checklist
1. Exact source artifact and version identified.
2. Parent baseline and change list recorded.
3. QA/test evidence reviewed with limitations.
4. Regression checks completed.
5. CEO explicitly approves promotion.
6. Prior baseline preserved and register updated.

## Current working rule
**v0.850 remains the approved app baseline.** The 0.1 architecture is now approved as the foundation for a new prototype, but it is not an app build and does not replace v0.850.