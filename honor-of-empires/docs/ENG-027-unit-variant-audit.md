# ENG-027 — Military Unit Variant Audit

**Baseline:** Honor of Empires 1.1 main, `28e902faadf4f57651b828dc6eb334df1c92ae08`  
**Scope:** The six pairs listed in the Master Systems Registry, F-031.  
**Method:** Compare historical identity, era, technology gate, branch/role, attack, defence, speed, cost, manpower/crew, upgrade links, and special-effect metadata. This is a source-data audit; no campaign simulation or balance testing was run.

## Findings

| Pair | Data comparison | Upgrade / special effects | Finding |
|---|---|---|---|
| Bireme / Bireme Galley | Both Bronze naval units, speed 3. Bireme: 5 attack / 4 defence, 48 gold + 46 wood, 300 crew, requires `naval_rams`. Bireme Galley: 7 / 6, 48 gold + 24 wood, 250 crew, requires `sailing`. | Neither has an upgrade link or a distinct ability flag; both are Harbor naval units. | **High identity overlap.** Same historical hull and same combat role. The stat/cost and technology differences are material, but currently describe two differently priced Bireme variants rather than different functions. Keep IDs for save compatibility; do not add both as separate tactical roles without a design distinction. |
| Quinquereme / Heavy Quinquereme | Both Iron naval flagships, speed 3. Quinquereme: 8 / 7, 76 gold + 64 wood, 450 crew, requires `war_galleys`. Heavy: 12 / 11, 78 gold + 35 wood, 400 crew, requires `engineering`. | No upgrade links or unique ability flags; both describe five-banked ships with boarding bridges. | **Upgrade-like duplicate.** The Heavy version is stronger in both combat stats and cheaper in wood, with the same historical identity and function. Preserve both IDs, but treat Heavy Quinquereme as the later/heavier progression rather than a separate role. |
| Dromon / Fireship Dromon | Both Medieval naval units, both require `shipbuilding`, speed 3 vs 4. Dromon: 11 / 7, 88 gold + 68 wood, 350 crew. Fireship: 18 / 13, 115 gold + 42 wood, 350 crew. | No upgrade links. The Fireship's incendiary identity appears in its description only; no separate fire-ship combat flag/effect is defined in these unit records. | **Potential functional overlap.** Historically distinct employment (siphon-equipped warship vs incendiary attack craft), but the current implementation expresses this mainly as stronger stats. Retain only as a specialist variant; the missing special effect is a design/engineering follow-up, not grounds to delete a save-visible unit. |
| Bomb Ketch / Siege Bomb Ketch | Both Renaissance naval units, speed 4. Coastal Mortar Ketch: 13 / 9, siege 6, 110 gold + 80 wood, 350 crew, requires `naval_gunnery`. Siege Bomb Ketch: 26 / 18, siege 18, 175 gold + 55 wood, 300 crew, requires `gunpowder`. | No upgrade links or special ability flags; both are naval siege vessels. | **Heavy specialist progression.** The siege stat is the real differentiator, but the heavier version also dominates ordinary combat stats. Retain as a heavy bombardment tier; an explicit upgrade relationship or more focused combat profile would make the distinction clearer. |
| Railway Gun / Railway Siege Gun | Both Industrial siege-role units, both require `railways`, speed 1. Railway Gun: 34 / 10, siege 28, 290 gold + 100 stone, 4,000 crew. Railway Siege Gun: 54 / 16, siege 42, 380 gold + 95 stone, 1,200 crew. | No upgrade links or special ability flags; same branch, era, technology, and movement profile. | **Strongest functional overlap.** The Siege Gun is a straight improvement in attack, defence, and siege power at the same technology gate. The crew difference does not create a different battlefield role in the current resolver. Retain IDs for compatibility, but this pair should be converted into a clear upgrade chain or differentiated before both are treated as separate recruit choices. |
| MANPADS Team / MANPADS Air-Defence Team | Both Modern anti-air/support units, speed 2, both require `guided_missiles`. Mobile Platoon: 20 / 32, 260 gold + 36 stone, 1,500 crew, rough-terrain flag, air defence +60%, cover 8. Air-Defence Team: 18 / 28, 290 gold + 48 stone, 1,000 crew, air defence +52%, defence +12%, cover 12. | No upgrade links. Different terrain and support metadata. | **Distinct functions.** Mobile rough-terrain ambush unit versus more defensive, higher-cover area-denial team. Retain both. |

## Disposition

- **No unit IDs deleted or renamed.** Existing saves and the 364-definition roster remain intact.
- **Retain as distinct:** Dromon/Fireship Dromon (specialist role), Bomb Ketch/Siege Bomb Ketch (heavy siege tier), MANPADS pair (different terrain/support effects).
- **Retain but clarify progression:** Bireme pair and Quinquereme pair.
- **Priority follow-up:** Railway Gun / Railway Siege Gun. The current data does not express a separate gameplay role; it is the clearest candidate for an explicit upgrade relationship or role differentiation.
- **No new numerical balance values proposed.** The report identifies current data differences only. Any new special effect or balance adjustment should be separately reviewed.

## Compatibility and verification status

This audit makes no save-schema changes and no unit-ID changes. It is based on source definitions and metadata only. Per CEO instruction, no tests, simulation runs, balance runs, or device checks were performed; Claude's master review should decide whether the flagged role distinctions are sufficient before final release.
