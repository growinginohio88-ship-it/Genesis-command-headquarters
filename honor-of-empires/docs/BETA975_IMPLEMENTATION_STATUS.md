# Beta 9.75 implementation and acceptance status
11 December 2026 — Development branch only. Runtime checkpoint: 38ab40ee7580ca2b0a340352467bcb102f4c40c3.
This is an evidence checkpoint, not release approval. The consolidated WO-BETA-975-MASTER.md and 60-requirement PHASE9_ACCEPTANCE_LEDGER.md remain authoritative. No APK built or promoted under this checkpoint.

| Work order | Implementation | Acceptance status |
|---|---|---|
| 01 | Income-relative routine spending, priority/overflow and nonurgent approval inbox | Implemented; full campaign delegation measurements outstanding |
| 02 | Debt restructuring, credit restriction and income-based repayment | Implemented; regression and sustained economic acceptance required |
| 03 | Single battle-plan strength multiplier | Implemented; regression required |
| 04 | Paid orbital drops, resource/manpower costs and cooldown | Implemented; corrected fixture for Helium-3, full regression required |
| 05 | Readiness-dependent barrage and per-target damage budget | Implemented; integrated balance outstanding |
| 06 | Gift cap/shared-interest alliance gate | Implemented; campaign diplomacy outstanding |
| 07 | Engagement XP budget | Implemented; long-battle and save regression required |
| 08 | Shared marginal strategic purchase pricing | Implemented; strategy comparison outstanding |
| 09 | Later doctrine improvements and composition-aware selection | Implemented; cross-era balance outstanding |
| 10 | Research investment curve | Implemented; real education/neglect separation and full-era pacing unproven |
| 11 | Prevent zero-land domination and no-partner diplomatic victory; retain later-start requirements | Partial; path settings/legacy review and victory progression acceptance outstanding |
| 12 | Stock Exchange +55%, meaningful trade capacity and net governor upgrade score | Implemented; small/large economy calibration outstanding |
| 13 | Normalized phase casualties, defender trench protection | Partial; stacked-defense budget and actual campaign results outstanding |
| 14 | Operational land supply source/route, gradual isolation, no cut-off reinforcement; preserve naval supply | Implemented; graph performance and campaign encirclement acceptance outstanding |
| 15 | Roster efficiency investigated through recruitment scoring | OPEN: strict unit dominance lint and role/counter calibration |
| 16 | Cost/manpower/resource-sensitive AI recruitment | Partial; audit action utilization and counter-composition in campaigns |
| 17 | Low tariff incentives and diminishing high rates; AI tariff planning | Implemented; real yield/strategy and UI acceptance outstanding |
| 18 | Era-scaled government change costs, ordinary five-turn cooldown | Implemented; regression required |
| 19 | Era-scaled covert-operation gold cost and turn-zero cooldown correction | Implemented; regression and economy calibration required |
| 20 | Known distant rivals can denounce without omniscient war | Partial; coalition/embargo/aid behavior and strategy validation outstanding |
| 21 | Story prevents AI dogpiling through declaration planner | Partial; high-difficulty two-front tactics and decision comparison outstanding |
| 22 | Weighted historical AI tendencies, custom mixes unchanged | Partial; all six culture pathways and ambitions acceptance outstanding |
| 23 | Expanded 16-job eight-era soak with two seeds/densities, 300–350 turns, periodic save/load and exile/defeat diagnostics | QUEUED; no completed results; active-research player proxy, not true AI-vs-AI. Education, defense and other paired strategy acceptance remains |
| 24 | Save input/output size bounds | Partial; comprehensive schema/reference validation and save migration acceptance outstanding |
| 25 | Ancient steward/war automation now works before Code of Laws | Partial; M28 small-nation and M36 readiness viability and 60-requirement signoff outstanding |
| 26 | All nine approved Return to Earth WebPs and emblem integrated; event artwork wired to event IDs | Art integration complete for RTE; runtime visual/device acceptance outstanding |
| 27 | Release gate | BLOCKED: full acceptance, physical Android testing and CEO package authorization |
| 28 | Future-only colony exile, provisional capital, paid mobilization/transport, hostile landing with normal combat, evacuation, retry and restoration | Partial; focused fixtures added, real campaign capture/defeat/return and neutral/consensual landing route acceptance outstanding. No earlier-era expansion. |

## Checks
- Prior full inventory: run 48897712371 (637 passed, 4 failed of 641). Three orbital tests lacked required Helium-3; one asset test expected old music count. Corrected fixture/manifest expectations without removing checks.
- Reconciliation and opening checks succeeded on 0728eaf and 07537e9. Earlier full source runs cancelled by newer pushes; they do not constitute a full regression pass.
- Latest runtime checkpoint workflows: [source checks](https://github.com/growinginohio88-ship-it/Genesis-command-headquarters/actions/runs/48900564782), [reconciliation](https://github.com/growinginohio88-ship-it/Genesis-command-headquarters/actions/runs/48900564836), [opening](https://github.com/growinginohio88-ship-it/Genesis-command-headquarters/actions/runs/48900565018), [campaign soak](https://github.com/growinginohio88-ship-it/Genesis-command-headquarters/actions/runs/48900564846). Pending/queued at this checkpoint. No pass claimed.
- 16-job soak represents 4,900 planned campaign turns, not completed turns. Existing G07 strategy evidence remains inconclusive; no pass claimed for M28 or M36.
- Provisional balance parameters (cost scaling, casualty and tax curves, government cooldown, historical tendency weights) are implementation judgments pending calibrated playtests.
- Preserve Main, current Beta/Drive backups, existing layout and 807 territory geometry. Do not label release-ready until verification clears.
