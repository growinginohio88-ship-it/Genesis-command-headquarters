/**
 * R04b — National projects (Mark's review: "decisions include national projects that use up surplus wood, stone
 * and old resources"). Two kinds, both proclaimed like any decision:
 *
 *   Great works (project: true): a large one-time cost in wood, stone and gold for a PERMANENT bonus. Each can be
 *   built once per nation. Their effects are read by civMods from lawsAndDecisions[civ].projects.
 *   Old-resource drives (special: 'convert_old'): turn a stockpile of a strategic resource your age no longer needs
 *   (bronze after the Iron Age, horses after the Industrial era…) into gold, food, research or stone. Repeatable.
 */
export const PROJECTS_R04B = [
  { id: 'great_granaries', name: 'Great Granaries', category: 'agriculture', requires: 'pottery', cost: { wood: 250, stone: 150 }, cooldown: 0, project: true, effects: { foodPct: 5 }, text: 'Permanent: +5% food.' },
  { id: 'monumental_capital', name: 'Monumental Capital', category: 'administration', requires: 'masonry', cost: { stone: 500, gold: 60 }, cooldown: 0, project: true, effects: { stability: 3, influence: 0.3 }, text: 'Permanent: +3 stability and +0.3 influence a year.' },
  { id: 'royal_highways', name: 'Royal Highways', category: 'infrastructure', requires: 'road_courts', cost: { stone: 400, wood: 100 }, cooldown: 0, project: true, special: 'build_roads', amount: 6, effects: { adminCapacity: 2, tradePct: 3 }, text: 'Roads to six more provinces at once. Permanent: +2 governing capacity, +3% trade.' },
  { id: 'aqueduct_network', name: 'Aqueduct Network', category: 'infrastructure', requires: 'engineering', cost: { stone: 450 }, cooldown: 0, project: true, effects: { growthPct: 4 }, text: 'Permanent: +4% growth.' },
  { id: 'grand_harbour', name: 'Grand Harbour Works', category: 'economy', requires: 'shipbuilding', cost: { wood: 400, stone: 200 }, cooldown: 0, project: true, effects: { tradePct: 6, navalPct: 5 }, text: 'Permanent: +6% trade and +5% naval strength.' },
  { id: 'royal_shipyards', name: 'Royal Shipyards', category: 'military', requires: 'shipbuilding', cost: { wood: 600 }, cooldown: 0, project: true, effects: { navalPct: 8, upkeepPct: -2 }, text: 'Permanent: +8% naval strength, −2% upkeep.' },
  { id: 'national_archives', name: 'National Archives', category: 'education', requires: 'printing_press', cost: { wood: 250, stone: 250 }, cooldown: 0, project: true, effects: { researchPct: 4, gpTalent: 0.3 }, text: 'Permanent: +4% research and more candidates for the Great People pool.' },
  { id: 'cathedral_project', name: 'Great Cathedral', category: 'faith', requires: 'theology', cost: { stone: 500, wood: 200 }, cooldown: 0, project: true, effects: { stability: 2, conversion: 0.02 }, text: 'Permanent: +2 stability and faster conversion.' },
  { id: 'star_fortresses', name: 'Star Fortresses', category: 'military', requires: 'gunpowder', cost: { stone: 700 }, cooldown: 0, project: true, special: 'fortify_frontier', effects: { defensePct: 5 }, text: 'Raise the walls of three frontier cities a step. Permanent: +5% defence.' },
  { id: 'railway_network', name: 'National Railway Network', category: 'infrastructure', requires: 'railways', cost: { stone: 600, iron: 30 }, cooldown: 0, project: true, special: 'build_rail', amount: 5, effects: { integration: 1, adminCapacity: 3 }, text: 'Railways to five provinces with roads. Permanent: +1 integration a year, +3 governing capacity.' },
  { id: 'steelworks', name: 'National Steelworks', category: 'industry', requires: 'steel', cost: { stone: 500, wood: 300, coal: 20 }, cooldown: 0, project: true, effects: { buildSpeed: 8, stonePct: 5 }, text: 'Permanent: +8% build speed and +5% stone.' },
  { id: 'chemical_works', name: 'Chemical Works', category: 'industry', requires: 'chemistry', cost: { stone: 300, wood: 300, saltpetre: 20 }, cooldown: 0, project: true, effects: { foodPct: 4, researchPct: 2 }, text: 'Permanent: +4% food and +2% research.' },
  // old-resource drives: repeatable, need a stockpile the age no longer uses
  { id: 'melt_old_bronze', name: 'Melt Down the Old Bronze', category: 'industry', requires: 'iron_working', cost: { influence: 5 }, cooldown: 8, special: 'convert_old', resource: 'bronze', minEra: 'iron', yields: { gold: 3, stone: 2 }, text: 'Sell or recast bronze above a reserve of 10: 3 gold and 2 stone a unit.' },
  { id: 'retire_the_herds', name: 'Retire the Cavalry Herds', category: 'agriculture', requires: 'combustion', cost: { influence: 5 }, cooldown: 8, special: 'convert_old', resource: 'horses', minEra: 'industrial', yields: { food: 4, gold: 2 }, text: 'Horses above a reserve of 10 go to the farms and markets: 4 food and 2 gold a unit.' },
  { id: 'saltpetre_fertiliser', name: 'Saltpetre to Fertiliser', category: 'agriculture', requires: 'chemistry', cost: { influence: 5 }, cooldown: 8, special: 'convert_old', resource: 'saltpetre', minEra: 'industrial', yields: { food: 5 }, text: 'Saltpetre above a reserve of 10 becomes fertiliser: 5 food a unit.' },
  { id: 'scrap_old_iron', name: 'Scrap Drive', category: 'industry', requires: 'steel', cost: { influence: 5 }, cooldown: 8, special: 'convert_old', resource: 'iron', minEra: 'modern', yields: { stone: 3, gold: 1 }, text: 'Old iron above a reserve of 10 goes to the mills: 3 stone and 1 gold a unit.' },
];
export const OLD_RESOURCE_RESERVE = 10;
