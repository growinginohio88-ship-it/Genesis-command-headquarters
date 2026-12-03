# Release gates — Honor of Empires 1.1

A feature is not release-ready because a code path, UI control, asset, or work-order checkbox exists. Each gate requires reproducible evidence against the exact release candidate commit.

## A. P0 correctness and integration
- [ ] ENG-013 exact-cost, resource, piracy, spy/intelligence, casualty-reporting, artillery, and saltpetre defects fixed and tested.
- [ ] Existing reliability workflow passes on the candidate.
- [ ] PR #20, #21, and #23 synchronized, validated, and integrated without overwriting one another.
- [ ] All 394 tech/heraldry assets, 44 event stills, 48 army sprites, and 144 city images resolve at exact paths.
- [ ] Runtime asset manifest scanner detects missing dynamic images/audio/video/fonts.
- [ ] No map geometry or comparator changes.

## B. Progression and simulation integrity
- [ ] Technology era rules identical in player orders, AI, queue, and UI; future tech visible but not queueable.
- [ ] Wonders require both era and technology.
- [ ] Faith/ideology require technologies only.
- [ ] Continuous calendar advances by yearsPerTurn with no era-transition jumps.
- [ ] Diplomatic offers remain valid for 12 turns; notifications remain for 12 turns.
- [ ] Great Person titles reflect profession, era, and government; identity/XP/attributes/abilities persist.
- [ ] Six foundational peoples have balanced, tested unique bonuses.
- [ ] All roster nations resolve to valid government mappings and six foundational people identities where applicable.

## C. AI parity
- [ ] AI uses legal player-equivalent systems and respects fog-of-war.
- [ ] AI archetypes are assigned automatically as a balanced mix and adapt without a player-facing personality selector.
- [ ] AI can pursue government transformations.
- [ ] AI can use diplomacy, covert operations, gifts, peace clauses, map exchange, faith/ideology, and victory paths appropriately.
- [ ] AI can plan transport fleets and designated strait crossings.
- [ ] Seeded tests cover all eight eras and Low/Medium/Full density.

## D. World and naval movement
- [ ] East-west wrapping works for camera, borders, labels, hit-testing, selection, and routes.
- [ ] Map remains exactly 807 canonical territories with stable IDs and adjacency.
- [ ] Only explicitly registered narrow straits permit no-transport land passage.
- [ ] Ordinary sea crossings require dedicated transport fleet capacity.
- [ ] Loading/unloading, escort, blockade, transport loss, stranded armies, save/load, and AI amphibious operations pass.

## E. Battle presentation
- [ ] Campaign overview present for supported battles.
- [ ] Era-appropriate animated skirmish present for 1.1.
- [ ] Animation outcome matches deterministic simulation; skipping/reduced motion does not change results.
- [ ] Performance and accessibility pass on Android.
- [ ] Four-phase tactical combat remains documented as the separate full-system epic; it is not falsely marked complete.

## F. Score and endgame
- [ ] Overview, Chronicle, victory, retirement, and ranking use one authoritative Legacy score.
- [ ] Military, Economy, Influence all contribute; wonder contribution persists.
- [ ] Victory is recorded without forcing campaign end; voluntary retirement creates final ranking.
- [ ] Conventional war remains possible against nuclear powers.
- [ ] Arms reduction/disarmament and counter-tech/catastrophe interactions pass.
- [ ] Four Galactic Operations actions are accessible when eligible.
- [ ] Five existing victory paths and defeat/catastrophe conditions pass seeded tests.

## G. Saves and Android
- [ ] Three rotating autosaves and ten manual slots remain reliable.
- [ ] Protected milestones remain internal, hidden, and automatically managed.
- [ ] No milestone browse/load/export/delete UI exists.
- [ ] Save/load, import/export, migration, corruption recovery, quota failure, interrupted turn, background/foreground, process kill, and app restart pass.
- [ ] Android Back is contextual and cannot silently discard unsaved progress.
- [ ] Android compile/target SDK 36 build succeeds. Do not reopen the already-completed target API upgrade.

## H. Art
- [ ] All 364 units resolve to 364 unique approved final art assets.
- [ ] Improvement art follows six foundational people, with era and terrain variants.
- [ ] Mine and quarry art are distinct; natural ground-contact shadows consistent; plinths selective.
- [ ] All source/master/runtime manifests reconcile; 288/64 discrepancy resolved before archiving.
- [ ] Diplomacy/government icon set selected only after complete comparison and CEO decision.
- [ ] 12 category illustrations remain held until comparison with 44 event stills is completed.
- [ ] Existing art packages are integrated only after technical and visual QA.

## I. Performance and final independent QA
- [ ] Offline operation verified; no remote runtime dependency.
- [ ] Long campaigns show no crashes, stuck turns, invalid state, runaway memory/save growth, or broken event cadence.
- [ ] Map rendering, seam wrap, hit-testing, transport fleets, and battle presentation meet Android performance targets.
- [ ] Grok completes read-only independent QA and reports every criterion pass/fail.
- [ ] ENG-012 extended multi-seed/long-campaign/physical-device run is executed only after explicit CEO authorization.
- [ ] Final AAB is signed through the approved Play process; no signing secret is in source control.
- [ ] Candidate SHA, manifests, changelog, work-order register, and release notes all match.
