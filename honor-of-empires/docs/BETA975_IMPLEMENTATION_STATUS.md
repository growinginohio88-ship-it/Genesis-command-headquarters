# Beta 9.75 implementation and acceptance status
11 December 2026 — Development branch only. Runtime checkpoint: 582844bea637e2874e3f981535cf5e7360ccd950.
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
| 23 | Expanded 16-job eight-era soak with two seeds/densities, 300–350 turns, periodic save/load and exile/defeat diagnostics | 16/16 completed, 4,900 turns; active-research player proxy, not true AI-vs-AI. Four defeats, no exile reached by this policy; education, defense and other paired strategy acceptance remains |
| 24 | Save input/output size bounds | Partial; comprehensive schema/reference validation and save migration acceptance outstanding |
| 25 | Approved founding-office routine exception only; political/foreign action and later seats retain Code of Laws gate | Partial; M28 small-nation and M36 readiness viability and 60-requirement signoff outstanding |
| 26 | All nine approved Return to Earth WebPs and emblem integrated; event artwork wired to event IDs | Art integration complete for RTE; runtime visual/device acceptance outstanding |
| 27 | Release gate | BLOCKED: full acceptance, physical Android testing and CEO package authorization |
| 28 | Future-only colony exile, provisional capital, paid mobilization/transport, hostile landing with normal combat, evacuation, retry and restoration | Partial; focused paid-return fixture and real Session last-territory capture/save/turn test passed on 19e3769; real end-to-end expedition combat and neutral/consensual landing routes not verified. No earlier-era expansion. |

## Checks
- Prior full inventory: run 48897712371 (637 passed, 4 failed of 641). Three orbital tests lacked required Helium-3; one asset test expected old music count. Corrected fixture/manifest expectations without removing checks.
- Reconciliation and opening checks succeeded on 0728eaf and 07537e9. Earlier full source runs cancelled by newer pushes; they do not constitute a full regression pass.
- Latest runtime checkpoint workflows: [source checks](https://github.com/growinginohio88-ship-it/Genesis-command-headquarters/actions/runs/48900564782), [reconciliation](https://github.com/growinginohio88-ship-it/Genesis-command-headquarters/actions/runs/48900564836), [opening](https://github.com/growinginohio88-ship-it/Genesis-command-headquarters/actions/runs/48900565018), [campaign soak](https://github.com/growinginohio88-ship-it/Genesis-command-headquarters/actions/runs/48900564846). Pending/queued at this checkpoint. No pass claimed.
- 16-job soak actually completed 4,900 turns (run 48900564846): 12 surviving player campaigns, four defeated (Iron Medium turn 204; Modern Low 201; Future Low 169; Future Medium 72), two scenarios experienced revolts, one AI Exodus victory (Modern Medium turn 229). Zero exile turns because the active-research-only policy did not exercise the recovery path. The Bronze/Industrial/Modern research transitions in 79–85 turns are faster than the full-era target; many starts have partially researched trees. Paired education and mobilization evidence remains inconclusive; no pass claimed for M28/M36.
- Provisional balance parameters (cost scaling, casualty and tax curves, government cooldown, historical tendency weights) are implementation judgments pending calibrated playtests.
- Preserve Main, current Beta/Drive backups, existing layout and 807 territory geometry. Do not label release-ready until verification clears.

## Closeout update — 11 December, evening
- Prior full source inventory run 48900564782: 639 passed / 6 failed. Fixes: cycle-free Return to Earth order registry; coastal supply preference retains naval routes; orbital blockade and Plains relay fixtures now contain operational sources; reconcile founding-council gate to the explicit master B975-25 routine-only exception.
- Commit d374201 fixed the failures; campaign/map/save/military regression and eight-era smoke passed. Reconciliation passed on 7f7ca93, including all focused B975 tests. On 19e3769 the focused regression step also passed including actual last-territory production capture, exiled realm yield, save/load and one real turn. These are controlled fixtures, not an end-to-end naturally played invasion.
- Fixed colony population/manpower ceiling (225,000 inhabitants per developed level, bounded mobilizable share; tuning hypothesis), actual food/metal/upkeep/fuel costs, loss of colony-staged troops when captured, failed return partial-strength survivors, AI colony development and defense, and unpaid ground troop desertion. No free replacement units.
- Latest runtime SHA 582844bea637e2874e3f981535cf5e7360ccd950. [Full regression](https://github.com/growinginohio88-ship-it/Genesis-command-headquarters/actions/runs/48905242652), [focused/reconciliation](https://github.com/growinginohio88-ship-it/Genesis-command-headquarters/actions/runs/48905242650), [opening](https://github.com/growinginohio88-ship-it/Genesis-command-headquarters/actions/runs/48905242716). Not certified complete until their actual results are known. No package or APK, no promotion, no backups replaced. Outstanding work includes real expedition battle, remaining unit-role balance/coalition/AI and research strategy calibration, full save/reference validation and physical Android acceptance.
