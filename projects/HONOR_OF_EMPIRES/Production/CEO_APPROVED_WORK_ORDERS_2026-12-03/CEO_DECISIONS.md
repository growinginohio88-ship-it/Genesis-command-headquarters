# CEO decision register — Honor of Empires 1.1

All 26 decisions were supplied explicitly by the CEO in this conversation on 2026-12-03. These are binding product direction for the work orders below.

| # | Area | Approved decision | Implementation consequence |
|---:|---|---|---|
| 1 | Order resolution | Keep the existing deterministic compareOrders rule. | Freeze comparator implementation and tie-break behavior; add no comparator redesign. |
| 2 | Battle presentation | Both campaign battle overview and animated skirmish are required for 1.1; preserve phased tactical combat as the full planned system. | Ship both presentation layers in 1.1. Track four-phase tactical combat as a separate full-system epic, not a substitute animation. |
| 3 | AI strategy | Broad strategic parity with the player, respect fog of war, and use AI personalities to differentiate decisions. | AI may not use hidden global army/territory knowledge; extend diplomacy, covert, economy, faith/ideology, transformation, and victory behaviors. |
| 4 | AI personalities | Automatically assign a balanced personality mix; keep recognizable personalities but allow adaptive strategy. | Keep Low/Medium/Full as the player-facing AI population options; no personality-mix selector. Adapt strategy within archetype. |
| 5 | Foundational peoples | Prefer historical culture assignments; geography is fallback; always use the six foundational groups. | Every civilization resolves to Woodland, Mountain, Plains, Coastal, Desert, or Arctic People. Named cultures remain subcultures. |
| 6 | Legacy score | One authoritative combined Military, Economy, and Influence score; preserve wonder contributions and calibrate thresholds through campaigns. | Replace inconsistent formulas with one shared scoring service; no arbitrary threshold tuning without campaign evidence. |
| 7 | Campaign ending | Victory is recorded but does not force campaign end. Continue play; voluntary retirement produces final Legacy ranking. | Add victory record/continue flow and voluntary retirement/final ranking. |
| 8 | Nuclear deterrence | Nuclear weapons deter but do not grant immunity from conventional war; add arms-reduction/disarmament diplomacy; preserve counter-tech and catastrophe. | Permit conventional declarations; implement diplomacy and preserve WMD/space catastrophe counterplay. |
| 9 | Diplomatic offer lifetime | Offers remain valid for 12 turns, matching notification retention. | Update creation, expiry, AI response, UI countdown/status, and tests to 12 turns. |
| 10 | Sea transport | Require dedicated transport ships/fleets for army sea crossings. Certain narrow crossings, e.g. Istanbul/Bosporus, are land passages. | Implement transport capacity, embark/disembark, naval protection/blockades; define explicit map-based strait links outside frozen map topology. |
| 11 | Improvement art | Tie all cultural improvement artwork to the six foundational peoples, with era progression and terrain variations. | Cultural identity uses six groups; terrain/era are layered variations. Keep current building-derived placement model for 1.1; no independent placement system authorized. |
| 12 | Technology eras | Strict era progression. Future technologies visible as locked previews but cannot be researched or queued until their era and prerequisites are met. | Enforce one rule in player orders, AI, queue, and UI; future tech is preview-only and not queueable. |
| 13 | Wonders | Require both the wonder's designated era and its technology prerequisite. | Enforce both conditions at display, queue, start, and completion validation. |
| 14 | Great Person titles | Titles dynamically reflect profession, historical era, and government; preserve XP, attributes, titles, and special abilities. | Add title resolver using role + era + government. No relationship mechanics. |
| 15 | Calendar | One continuous authoritative calendar; every turn advances by yearsPerTurn; era transitions never reset or jump the date. | Remove conflicting calendar source-of-truth behavior; era transitions do not change date independently. |
| 16 | World map | Restore continuous east-west wrapping without changing frozen map geometry, IDs, borders, or adjacency. | Implement camera/render/hit-test wrapping only. |
| 17 | Android Back | During gameplay open pause/menu; from submenus go back; from main menu request exit confirmation; never lose unsaved campaign progress without warning. | Implement contextual navigation and save/exit guard. |
| 18 | Milestone saves | Keep milestone saves hidden and automatically managed. | Preserve protected internal milestones; do not add a player-facing milestone list or controls. |
| 19 | Faith/ideology availability | Technology prerequisites alone determine gameplay availability. | Era labels/dates are descriptive; do not add separate faith/ideology era gates. |
| 20 | Foundational people mechanics | Give each of the six foundational peoples unique gameplay bonuses. | Design and balance six distinct group traits; subcultures do not create extra foundational groups. |
| 21 | AI government evolution | AI actively pursues government transformations based on personality, circumstances, stability, technology, and options. | Add adaptive government-change planning and legality checks. |
| 22 | Category illustrations | Hold the 12 illustrations until direct visual comparison with delivered artwork. | No production, replacement, cancellation, or runtime integration until side-by-side review of the 12 against the 44 event stills. |
| 23 | Diplomacy/government icons | Compare both complete icon sets for style, readability, and consistency before choosing. | Muse prepares comparison; Grok reviews; retain current runtime set until CEO selection. Do not ship both. |
| 24 | Improvement art quality | Consistent natural ground-contact shadows; plinths only where appropriate; distinct mine/quarry artwork; verify unused assets before archiving. | Establish art standard, separate mine/quarry resolver keys, reconcile all manifests before archive/delete. |
| 25 | Unit artwork | Require unique artwork for all 364 unit definitions. | One distinct approved art asset per unit ID; no shared final image path between different unit IDs. |
| 26 | Similar unit pairs | Audit six pairs for historical identity, role, stats, cost, upgrades, special abilities; retain distinct units and consolidate only confirmed functional duplicates. | Data audit and documented recommendation before any merge/removal. |

## Decision interpretation safeguards

- Decision 19 does not override Decision 12: technologies themselves remain era-gated; faith and ideology are unlocked by their technology prerequisites alone.
- Decision 10's narrow land crossings are a small explicit exception to transport fleets, not a general proximity rule. Only designated straits are passable without transports.
- Decision 11 settles cultural identity for improvement art, not a new independent improvement-placement mechanic. Preserve the current building-derived decoration model unless separately approved.
- Decision 18 reverses any prior suggestion to expose milestone saves in the Load UI.
- Decision 22 is a hold, not a cancellation. PR #24's 12-image handoff must not be treated as permission to produce.
- Decision 25 requires 364 unique final unit artwork identities. Similar visual families may share art direction, but not the same final asset.
- Decision 2 preserves the full tactical-combat vision. The 1.1 overview and skirmish animation must not be presented as completion of the four-phase tactical system.
