/**
 * Tech tree, Core Build 0.15 (CEO directive 26 Nov 2026: "Tech is the driver for advancing your civilization").
 *  - Six lanes instead of four, so the tree reads at a glance: Economy, Industry, Science, Military, Sea & Sky, Statecraft.
 *  - ~95 new technologies that give bonuses across every system (food, gold, trade, building, research, stability,
 *    influence, integration, faith, manpower, levies, upkeep, land/sea/air/siege combat, unit-role strength) and a few
 *    new buildings. None of them is needed for the era breakthrough, so a player can race through an era or stop
 *    to collect bonuses: the strategic choice.
 *  - Costs are computed, not hand-set: each era has a base cost, and a tech costs more the deeper it sits in its
 *    era (its column). Early techs take 3–5 turns; later ones take longer, while research income grows with
 *    buildings and science techs.
 */

/** Lanes, in display order. `old` lists the branch ids used before 0.15. */
export const LANES = [
  { id: 'economy', name: 'Economy', short: 'ECON', hue: 42, old: 'economic' },
  { id: 'industry', name: 'Industry', short: 'IND', hue: 22, old: 'infrastructure' },
  { id: 'science', name: 'Science', short: 'SCI', hue: 200 },
  { id: 'military', name: 'Military', short: 'MIL', hue: 0, old: 'military' },
  { id: 'naval', name: 'Sea & Sky', short: 'SEA', hue: 220 },
  { id: 'culture', name: 'Statecraft', short: 'STATE', hue: 280, old: 'cultural' },
];
const OLD_TO_LANE = Object.fromEntries(LANES.filter(l => l.old).map(l => [l.old, l.id]));
/** Existing techs that move to the new Science and Sea & Sky lanes. */
const LANE_OVERRIDE = {
  science: ['writing', 'philosophy', 'scholasticism', 'printing_press', 'astronomy', 'telegraph', 'electronics', 'computers', 'neural_networks', 'field_medicine', 'military_medicine'],
  naval: ['fishing', 'sailing', 'shipbuilding', 'ocean_navigation', 'cartography', 'dreadnoughts', 'submarines', 'aviation', 'jet_engines', 'strategic_bombing', 'helicopters',
    'guided_missiles', 'radar', 'orbital_mechanics', 'starfighters', 'railguns', 'laser_weapons', 'orbital_battlestations', 'void_dreadnoughts', 'fusion_drive', 'hyperspace_navigation', 'space_flight'],
};
export function assignLanes(techs) {
  const over = {}; for (const [lane, ids] of Object.entries(LANE_OVERRIDE)) for (const id of ids) over[id] = lane;
  for (const t of techs) t.branch = over[t.id] ?? OLD_TO_LANE[t.branch] ?? t.branch;
}

const T = (id, name, era, branch, requires, effects, extra = {}) => ({ id, name, era, branch, cost: 0, requires, effects, ...extra });

/** Bonus technologies. Text is written from the effects by effectText(). */
export const BONUS_TECHS = [
  // ── Ancient ──
  T('agriculture', 'Agriculture', 'ancient', 'economy', [], { foodPct: 10 }),
  T('counting', 'Counting', 'ancient', 'science', [], { research: 0.12 }),
  T('oral_tradition', 'Oral Tradition', 'ancient', 'culture', [], { stability: 2, influence: 0.1 }, { unlocks: 'Monument' }),
  T('stone_tools', 'Stone Tools', 'ancient', 'industry', [], { woodPct: 10, buildSpeed: 10 }),
  T('hunting', 'Hunting', 'ancient', 'economy', ['animal_husbandry'], { foodPct: 5, manpowerPct: 10 }),
  T('weaving', 'Weaving', 'ancient', 'economy', ['animal_husbandry'], { goldPct: 10 }),
  T('calendar', 'Calendar', 'ancient', 'science', ['counting', 'mysticism'], { foodPct: 5, research: 0.12 }),
  T('burial_rites', 'Burial Rites', 'ancient', 'culture', ['mysticism'], { stability: 2, growthPct: 5 }),
  T('kinship', 'Kinship Ties', 'ancient', 'culture', ['oral_tradition'], { integration: 0.4, influence: 0.1 }),
  T('copper_working', 'Copper Working', 'ancient', 'industry', ['mining'], { stonePct: 10, buildSpeed: 5 }),
  T('dugout_canoes', 'Dugout Canoes', 'ancient', 'naval', ['fishing'], { coastalFoodPct: 10, goldPct: 3 }),
  T('tribal_warfare', 'Tribal Warfare', 'ancient', 'military', ['archery'], { attackPct: 5 }),
  T('war_bands', 'War Bands', 'ancient', 'military', ['tribal_warfare'], { manpowerPct: 10, defensePct: 5 }),
  // ── Bronze ──
  T('bronze_casting', 'Bronze Casting', 'bronze', 'military', ['bronze_working'], { attackPct: 5, defensePct: 5 }),
  T('bronze_armour', 'Bronze Armour', 'bronze', 'military', ['bronze_casting'], { defensePct: 10 }),
  T('scribes', 'Scribes', 'bronze', 'science', ['bronze_working', 'writing'], { research: 0.2, researchPct: 5 }),
  T('mathematics', 'Mathematics', 'bronze', 'science', ['scribes'], { researchPct: 10 }),
  T('caravans', 'Caravans', 'bronze', 'economy', ['the_wheel', 'currency'], { tradePct: 15 }, { unlocks: 'Caravanserai' }),
  T('tin_trade', 'Tin Trade', 'bronze', 'economy', ['currency'], { goldPct: 10 }),
  T('terrace_farming', 'Terrace Farming', 'bronze', 'economy', ['irrigation'], { foodPct: 10 }),
  T('brick_kilns', 'Brick Kilns', 'bronze', 'industry', ['bronze_working'], { buildSpeed: 15 }),
  T('divine_kingship', 'Divine Kingship', 'bronze', 'culture', ['polytheism', 'code_of_laws'], { stability: 3, influence: 0.2 }),
  T('envoys', 'Envoys', 'bronze', 'culture', ['code_of_laws'], { influence: 0.3 }),
  T('census', 'Census', 'bronze', 'culture', ['code_of_laws', 'scribes'], { manpowerPct: 10, goldPct: 5 }),
  T('celestial_navigation', 'Celestial Navigation', 'bronze', 'naval', ['sailing'], { navalPct: 10, tradePct: 5 }),
  T('naval_rams', 'Naval Rams', 'bronze', 'naval', ['celestial_navigation'], { navalPct: 15 }),
  // ── Iron ──
  T('iron_tools', 'Iron Tools', 'iron', 'industry', ['iron_working'], { woodPct: 10, stonePct: 10 }),
  T('surveying', 'Surveying', 'iron', 'industry', ['engineering'], { buildSpeed: 15 }),
  T('coinage', 'Coinage', 'iron', 'economy', ['iron_working'], { goldPct: 15 }),
  T('crop_rotation', 'Crop Rotation', 'iron', 'economy', ['iron_working', 'irrigation'], { foodPct: 15 }),
  T('logic', 'Logic', 'iron', 'science', ['philosophy'], { researchPct: 10 }),
  T('herbalism', 'Herbalism', 'iron', 'science', ['iron_working'], { growthPct: 10, research: 0.2 }),
  T('drama', 'Drama & Poetry', 'iron', 'culture', ['philosophy'], { stability: 2, influence: 0.2 }, { unlocks: 'Amphitheatre' }),
  T('civil_service', 'Civil Service', 'iron', 'culture', ['statecraft'], { stability: 3, integration: 0.4 }),
  T('military_logistics', 'Military Logistics', 'iron', 'military', ['iron_working'], { upkeepPct: -10 }),
  T('professional_soldiers', 'Professional Soldiers', 'iron', 'military', ['statecraft'], { role_inf: 10, role_spear: 10 }),
  T('mounted_shock', 'Mounted Shock', 'iron', 'military', ['cavalry_tactics'], { role_cav: 10, role_lightcav: 10 }),
  T('siege_towers', 'Siege Towers', 'iron', 'military', ['siege_craft'], { siegePct: 15 }),
  T('naval_tactics', 'Naval Tactics', 'iron', 'naval', ['iron_working', 'sailing'], { navalPct: 15 }),
  // ── Medieval ──
  T('stirrups', 'Stirrups', 'medieval', 'military', ['feudalism'], { role_cav: 10, role_lightcav: 5 }),
  T('plate_armour', 'Plate Armour', 'medieval', 'military', ['chivalry'], { defensePct: 10 }),
  T('manorialism', 'Manorialism', 'medieval', 'culture', ['feudalism'], { leviesPct: 20, manpowerPct: 10 }),
  T('heraldry', 'Heraldry', 'medieval', 'culture', ['feudalism'], { influence: 0.3, stability: 2 }),
  T('canon_law', 'Canon Law', 'medieval', 'culture', ['theology'], { stability: 4, conversion: 3 }),
  T('pilgrimages', 'Pilgrimages', 'medieval', 'culture', ['theology'], { influence: 0.4, conversion: 3 }),
  T('water_power', 'Water Power', 'medieval', 'industry', ['heavy_plough'], { buildSpeed: 15, woodPct: 10 }),
  T('gothic_architecture', 'Gothic Architecture', 'medieval', 'industry', ['castles', 'theology'], { stonePct: 15, stability: 2 }),
  T('three_field_system', 'Three-Field System', 'medieval', 'economy', ['heavy_plough'], { foodPct: 10, growthPct: 5 }),
  T('trade_fairs', 'Trade Fairs', 'medieval', 'economy', ['guilds'], { tradePct: 20 }),
  T('alchemy', 'Alchemy', 'medieval', 'science', ['scholasticism'], { researchPct: 10 }),
  T('algebra', 'Algebra', 'medieval', 'science', ['scholasticism'], { research: 0.4 }),
  T('magnetic_compass', 'Magnetic Compass', 'medieval', 'naval', ['shipbuilding'], { navalPct: 10, coastalFoodPct: 10 }),
  // ── Renaissance ──
  T('scientific_method', 'Scientific Method', 'renaissance', 'science', ['astronomy'], { researchPct: 15 }),
  T('physics', 'Physics', 'renaissance', 'science', ['scientific_method'], { research: 0.6, siegePct: 5 }),
  T('humanism', 'Humanism', 'renaissance', 'culture', ['printing_press'], { stability: 3, researchPct: 5 }, { unlocks: 'Printing House' }),
  T('patronage', 'Patronage of the Arts', 'renaissance', 'culture', ['humanism'], { influence: 0.5, stability: 2 }),
  T('bureaucracy', 'Bureaucracy', 'renaissance', 'culture', ['absolutism'], { integration: 0.5, stability: 2 }),
  T('accounting', 'Double-Entry Accounting', 'renaissance', 'economy', ['printing_press'], { goldPct: 10, upkeepPct: -5 }),
  T('joint_stock', 'Joint-Stock Companies', 'renaissance', 'economy', ['mercantilism'], { goldPct: 10, colonialPct: 25 }, { unlocks: 'Bank' }),
  T('enclosure', 'Enclosure', 'renaissance', 'economy', ['printing_press', 'heavy_plough'], { foodPct: 15 }),
  T('blast_furnace', 'Blast Furnace', 'renaissance', 'industry', ['gunpowder'], { stonePct: 15, buildSpeed: 10 }),
  T('ballistics', 'Ballistics', 'renaissance', 'military', ['gunpowder'], { siegePct: 15, role_art: 10, role_siege: 10 }),
  T('bayonets', 'Bayonets', 'renaissance', 'military', ['military_drill'], { role_ranged: 10, defensePct: 5 }),
  T('standing_armies', 'Standing Armies', 'renaissance', 'military', ['absolutism', 'gunpowder'], { manpowerPct: 15, upkeepPct: -5 }),
  T('naval_gunnery', 'Naval Gunnery', 'renaissance', 'naval', ['ocean_navigation', 'gunpowder'], { navalPct: 20 }),
  T('privateering', 'Privateering', 'renaissance', 'naval', ['cartography'], { tradePct: 10, navalPct: 5 }),
  // ── Industrial ──
  T('mass_production', 'Mass Production', 'industrial', 'industry', ['industrialization'], { buildSpeed: 25 }),
  T('steel', 'Steel', 'industrial', 'industry', ['industrialization'], { stonePct: 20, attackPct: 5 }),
  T('fertiliser', 'Chemical Fertiliser', 'industrial', 'economy', ['industrialization'], { foodPct: 20 }),
  T('economics', 'Economics', 'industrial', 'economy', ['industrialization'], { goldPct: 15, tradePct: 10 }),
  T('refrigeration', 'Refrigeration', 'industrial', 'economy', ['combustion'], { foodPct: 10, growthPct: 5 }),
  T('chemistry', 'Chemistry', 'industrial', 'science', ['steam_power'], { researchPct: 10 }),
  T('public_education', 'Public Education', 'industrial', 'science', ['chemistry', 'democracy'], { researchPct: 15, stability: 2 }),
  T('sanitation', 'Sanitation', 'industrial', 'culture', ['industrialization'], { growthPct: 15, stability: 3 }, { unlocks: 'Hospital' }),
  T('nationalism', 'Nationalism', 'industrial', 'culture', ['steam_power'], { manpowerPct: 15, stability: 2 }),
  T('conscription', 'Conscription', 'industrial', 'military', ['rifling'], { manpowerPct: 20, leviesPct: 20 }),
  T('trench_warfare', 'Trench Warfare', 'industrial', 'military', ['machine_guns'], { defensePct: 15 }),
  T('ironclads', 'Ironclads', 'industrial', 'naval', ['steam_power'], { navalPct: 15 }),
  // ── Modern ──
  T('green_revolution', 'Green Revolution', 'modern', 'economy', ['electronics'], { foodPct: 25 }),
  T('globalisation', 'Globalisation', 'modern', 'economy', ['international_law'], { tradePct: 25, goldPct: 5 }),
  T('automation', 'Automation', 'modern', 'industry', ['computers'], { buildSpeed: 25, upkeepPct: -5 }),
  T('antibiotics', 'Antibiotics', 'modern', 'science', ['electronics'], { growthPct: 15, stability: 3 }),
  T('internet', 'The Internet', 'modern', 'science', ['computers'], { researchPct: 20 }),
  T('television', 'Television', 'modern', 'culture', ['mass_media'], { influence: 0.6, stability: 2 }),
  T('welfare_state', 'Welfare State', 'modern', 'culture', ['international_law'], { stability: 5, growthPct: 5 }),
  T('composite_armour', 'Composite Armour', 'modern', 'military', ['combined_arms'], { role_armor: 15 }),
  T('precision_munitions', 'Precision Munitions', 'modern', 'military', ['guided_missiles'], { attackPct: 10, role_art: 10 }),
  T('modern_logistics', 'Modern Logistics', 'modern', 'military', ['combined_arms'], { upkeepPct: -10 }),
  T('stealth', 'Stealth Aircraft', 'modern', 'naval', ['jet_engines', 'computers'], { airPct: 20 }),
  T('nuclear_navy', 'Nuclear Navy', 'modern', 'naval', ['nuclear_fission'], { navalPct: 20 }),
  // ── Future ──
  T('quantum_computing', 'Quantum Computing', 'future', 'science', ['neural_networks'], { researchPct: 20 }),
  T('vertical_farms', 'Vertical Farms', 'future', 'economy', ['arcologies'], { foodPct: 25 }),
  T('post_scarcity', 'Post-Scarcity Economy', 'future', 'economy', ['nanofabrication'], { goldPct: 20, foodPct: 10 }),
  T('orbital_logistics', 'Orbital Logistics', 'future', 'industry', ['orbital_mechanics'], { buildSpeed: 20, spacePct: 10 }),
  T('energy_shields', 'Personal Energy Shields', 'future', 'military', ['powered_armour', 'fusion_power'], { defensePct: 15 }),
  T('neural_command', 'Neural Command', 'future', 'military', ['neural_networks'], { attackPct: 10 }),
];

/** New buildings opened by the bonus techs. */
export const NEW_BUILDINGS = [
  { id: 'monument', name: 'Monument', requires: 'oral_tradition', cost: { stone: 25 }, years: 15, effects: { influence: 0.3, stability: 3 }, text: '+0.3 influence/yr, +3 stability.' },
  { id: 'caravanserai', name: 'Caravanserai', requires: 'caravans', cost: { wood: 30, gold: 40 }, years: 15, effects: { gold: 0.6, goldPct: 5 }, text: '+0.6 gold/yr, +5% gold.' },
  { id: 'amphitheatre', name: 'Amphitheatre', requires: 'drama', cost: { stone: 60, gold: 40 }, years: 20, effects: { stability: 6, influence: 0.3 }, text: '+6 stability, +0.3 influence/yr.' },
  { id: 'printing_house', name: 'Printing House', requires: 'humanism', cost: { wood: 40, gold: 80 }, years: 15, effects: { research: 0.6, influence: 0.2 }, text: '+0.6 research/yr, +0.2 influence/yr.' },
  { id: 'bank', name: 'Bank', requires: 'joint_stock', cost: { stone: 80, gold: 150 }, years: 15, effects: { goldPct: 25 }, text: '+25% gold.' },
  { id: 'hospital', name: 'Hospital', requires: 'sanitation', cost: { stone: 100, gold: 120 }, years: 10, effects: { capacityPct: 20, stability: 3 }, text: '+20% population capacity, +3 stability.' },
];

/** Plain-language text for an effects object (used for the bonus techs and the tree's detail card). */
const FX = {
  foodPct: v => `${sg(v)}% food`, goldPct: v => `${sg(v)}% gold`, woodPct: v => `${sg(v)}% wood`, stonePct: v => `${sg(v)}% stone`,
  researchPct: v => `${sg(v)}% research`, research: v => `${sg(v)} research/yr`, tradePct: v => `${sg(v)}% trade income`,
  buildSpeed: v => `${sg(v)}% build speed`, growthPct: v => `${sg(v)}% population growth`, stability: v => `${sg(v)} stability`,
  influence: v => `${sg(v)} influence/yr`, integration: v => `faster integration of new land`, manpowerPct: v => `${sg(v)}% manpower`,
  leviesPct: v => `${sg(v)}% feudal levies`, upkeepPct: v => `${sg(v)}% army upkeep`, attackPct: v => `${sg(v)}% attack`,
  defensePct: v => `${sg(v)}% defence`, navalPct: v => `${sg(v)}% fleet strength`, airPct: v => `${sg(v)}% air strength`,
  siegePct: v => `${sg(v)}% siege strength`, coastalFoodPct: v => `${sg(v)}% food on the coast`, colonialPct: v => `${sg(v)}% colonial goods`,
  conversion: v => `faith spreads faster`, spacePct: v => `${sg(v)}% off-world yields`,
  role_inf: v => `${sg(v)}% infantry`, role_spear: v => `${sg(v)}% spearmen & pike`, role_cav: v => `${sg(v)}% heavy cavalry`, role_lightcav: v => `${sg(v)}% light cavalry`,
  role_ranged: v => `${sg(v)}% ranged & musket`, role_art: v => `${sg(v)}% artillery`, role_siege: v => `${sg(v)}% siege engines`, role_armor: v => `${sg(v)}% armour`,
};
function sg(v) { return v > 0 ? `+${v}` : `${v}`; }
export const effectText = (e) => Object.entries(e || {}).map(([k, v]) => FX[k]?.(v)).filter(Boolean).join(', ');
for (const t of BONUS_TECHS) t.text = (effectText(t.effects) + '.').replace(/^./, c => c.toUpperCase()) + (t.unlocks ? ` ${t.unlocks}.` : '');

/** Era base cost: what a tech in the era's first column costs. Recalibrated 5 Dec 2026 (CEO directive) against
 *  seeded AI campaigns so a typical nation spends 2–4 turns on a tech early in an era and 3–5 late in it, and an era
 *  lasts 100–200 turns when most of its technologies are learned. Each column deeper costs COLUMN_STEP more; each tech
 *  of the era already known adds KNOWN_STEP (sim/future.js). Supersedes the Build 3.7 per-era trim. */
export const ERA_BASE_COST = { ancient: 35, bronze: 55, iron: 62, medieval: 85, renaissance: 155, industrial: 300, modern: 497, future: 1540 };
export const COLUMN_STEP = 0.35;
export const BREAKTHROUGH_MULT = 1.35;
/** Column of each tech inside its era: 0 if it needs nothing from its own era, else one more than its deepest same-era prerequisite. */
export function techColumns(techs) {
  const by = Object.fromEntries(techs.map(t => [t.id, t])); const col = {};
  const f = (id, seen = new Set()) => {
    if (col[id] != null) return col[id]; const t = by[id]; if (!t || seen.has(id)) return 0; seen.add(id);
    const same = t.requires.filter(r => by[r]?.era === t.era);
    return (col[id] = same.length ? 1 + Math.max(...same.map(r => f(r, seen))) : 0);
  };
  for (const t of techs) f(t.id);
  return col;
}
export function applyCosts(techs) {
  const col = techColumns(techs);
  for (const t of techs) {
    t.column = col[t.id];
    if (t.id === 'pottery' || t.id === 'sailing_coastal') { t.cost = 0; continue; }
    if (t.repeatable) continue; // Future Tech keeps its own growing cost
    const raw = (ERA_BASE_COST[t.era] ?? 1000) * (1 + COLUMN_STEP * (t.breakthrough ? Math.min(t.column, 2) : t.column)) * (t.breakthrough ? BREAKTHROUGH_MULT : 1);
    t.cost = Math.max(5, Math.round(raw / 5) * 5);
  }
}
