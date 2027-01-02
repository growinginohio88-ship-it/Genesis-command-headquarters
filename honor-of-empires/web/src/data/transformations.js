import { canonicalLegendName } from './legend_catalog.js';
import { ABILITIES, abilityFor, scaleAbility } from './nation_bonuses.js';
import { FICTIONAL_NATIONS, FUTURE_NATIONS } from './fictional_nations.js';
import { LINE_NATIONS, FORK_GOALS, WHAT_IF_CULTURES, CULTURE_LINES, culturesOfNation, cultureLeads } from './nation_lines.js';
/**
 * Nation Transformations (CEO request, 2026-11-25).
 * Each of the six starting peoples evolves through technology and decisions:
 *   tier 0  people (chosen at New Game)
 *   tier 1  nation      — Bronze Age; the first nation of history a people becomes fixes its culture
 *   tier 2  empire / branch culture — Iron Age plus decisions (government, laws, size, faith)
 *   tier 3  later eras  — shown in the tree, locked until those eras are built
 * Culture limits the paths (CEO decision, 2026-12-30): a nation evolves along its own culture (nation_lines.js),
 * so China cannot become Rome. The player's laws, decisions, government, technology and buildings pick between the
 * branches. Location by itself still gates nothing (2026-11-25). What-if nations stand beside the historical ones.
 * A transformation keeps territory, population, armies and research; its effects REPLACE
 * the previous tier's effects (the people's base effects always remain).
 * Data only — Gemini and Muse can extend it without code changes.
 */
import { ROSTER } from './roster.js';
import { UNIT_ARCHETYPES } from './registry.js';
import { UNIT_BY_ID, TECH_BY_ID, ERAS, GOVERNMENT_BY_ID } from './rules.js';

const N = (id, name, tier, people, from, cultures, requires, effects, text, extra = {}) =>
  ({ id, name, tier, people, from, cultures, requires, effects, text, cost: { influence: tier === 1 ? 20 : 40 }, ...extra });
const T1 = { techs: ['bronze_working'], minTerritories: 3 };
const T2 = (more = {}) => ({ techs: ['iron_working'], minTerritories: 6, ...more });
const LATER = { locked: true };
const T3 = (more = {}) => ({ techs: ['feudalism'], minTerritories: 10, ...more });

export const TRANSFORMATIONS = [
  // ── Mountain People ─────────────────────────────────────────
  N('picts', 'Picts', 1, 'Mountain People', ['root'], null, T1, { defensePct: 10, manpowerPct: 10 }, 'Painted warriors of the northern hills.'),
  N('scots', 'Scots', 2, 'Mountain People', ['picts'], null, T2({ laws: ['conscription'] }), { manpowerPct: 20, attackPct: 10 }, 'Clans bound by oath and the war-band. Requires the Conscription law.'),
  N('alba', 'Kingdom of Alba', 2, 'Mountain People', ['picts'], null, T2({ government: 'monarchy' }), { stability: 10, goldPct: 10 }, 'Highland clans united under one crown. Requires Monarchy.'),
  N('kingdom_scotland', 'Kingdom of Scotland', 3, 'Mountain People', ['scots', 'alba'], null, T3({ government: 'feudal_monarchy' }), { manpowerPct: 15, stability: 10 }, 'Medieval kingdom of the north. Requires Feudal Monarchy.'),
  N('hatti', 'Hatti', 1, 'Mountain People', ['root'], null, T1, { stonePct: 20, stability: 5 }, 'Highland kingdoms of central Anatolia.'),
  N('hittite_empire', 'Hittite Empire', 2, 'Mountain People', ['hatti'], null, T2({ minTerritories: 10 }), { attackPct: 10, integration: 2 }, 'Iron and chariots; needs 10 territories.'),
  N('urartu', 'Urartu', 2, 'Mountain People', ['hatti', 'medes'], null, T2({ buildings: { fortress_walls: 1 } }), { defensePct: 20, stonePct: 20 }, 'Fortress kingdom of the lake highlands. Requires Fortress Walls.'),
  N('medes', 'Medes', 1, 'Mountain People', ['root'], null, T1, { manpowerPct: 10, mountedCostPct: -10 }, 'Horse-breeding tribes of the Zagros.'),
  N('median_empire', 'Median Empire', 2, 'Mountain People', ['medes'], null, T2({ minTerritories: 10 }), { attackPct: 10, goldPct: 10 }, 'Lords of the Iranian plateau; needs 10 territories.'),
  N('chavin', 'Chavín', 1, 'Mountain People', ['root'], null, T1, { influence: 0.5, stability: 5 }, 'Temple culture of the high Andes.'),
  N('tiwanaku', 'Tiwanaku', 2, 'Mountain People', ['chavin'], null, T2({ buildings: { temple: 2 } }), { foodPct: 15, influence: 0.5 }, 'Terrace farmers around the high lake. Requires 2 Temples.'),
  N('zhangzhung', 'Zhangzhung', 1, 'Mountain People', ['root'], null, T1, { defensePct: 15, influence: 0.3 }, 'Kingdom of the western plateau.'),
  N('tibetan_empire', 'Tibetan Empire', 2, 'Mountain People', ['zhangzhung'], null, T2({ minTerritories: 8 }), { attackPct: 10, stability: 5 }, 'Rulers of the roof of the world.'),
  N('damat', 'Dʿmt', 1, 'Mountain People', ['root'], null, T1, { foodPct: 10, goldPct: 10 }, 'Highland kingdom of the Horn.'),
  N('aksum', 'Aksum', 2, 'Mountain People', ['damat'], null, T2({ buildings: { market: 2 } }), { tradePct: 30, goldPct: 10 }, 'Trading empire of the Red Sea. Requires 2 Markets.'),
  N('highland_clans', 'Highland Clans', 1, 'Mountain People', ['root'], null, T1, { defensePct: 10, stonePct: 10 }, 'Fallback: free clans of the high valleys.'),
  N('highland_kingdom', 'Highland Kingdom', 2, 'Mountain People', ['highland_clans', 'picts', 'chavin', 'damat'], null, T2({ government: 'monarchy' }), { stability: 10, stonePct: 20 }, 'A mountain crown. Requires Monarchy.'),
  N('mountain_confederacy', 'Mountain Confederacy', 2, 'Mountain People', ['highland_clans', 'zhangzhung', 'medes'], null, T2({ government: 'republic' }), { researchPct: 10, defensePct: 15 }, 'Valleys that govern themselves. Requires Republic.'),

  // ── Woodland People ─────────────────────────────────────────
  N('germanic_tribes', 'Germanic Tribes', 1, 'Woodland People', ['root'], null, T1, { manpowerPct: 15, woodPct: 10 }, 'Forest peoples of the north.'),
  N('goths', 'Goths', 2, 'Woodland People', ['germanic_tribes'], null, T2({ laws: ['conscription'] }), { attackPct: 15, manpowerPct: 10 }, 'A migrating war host. Requires Conscription.'),
  N('saxons', 'Saxons', 2, 'Woodland People', ['germanic_tribes'], null, T2(), { foodPct: 10, defensePct: 10 }, 'Settlers of the forest and coast.'),
  N('franks', 'Franks', 3, 'Woodland People', ['goths', 'saxons'], null, T3({ techs: ['feudalism', 'theology'] }), { attackPct: 10, stability: 5 }, 'Warrior kings anointed by the Church. Requires Theology.'),
  N('gauls', 'Gauls', 1, 'Woodland People', ['root'], null, T1, { goldPct: 10, manpowerPct: 10 }, 'Oppida-builders of the western woods.'),
  N('arverni', 'Arverni Confederacy', 2, 'Woodland People', ['gauls'], null, T2({ minTerritories: 8 }), { attackPct: 10, stability: 5 }, 'A Gallic hegemony; needs 8 territories.'),
  N('slavs', 'Early Slavs', 1, 'Woodland People', ['root'], null, T1, { foodPct: 10, woodPct: 15 }, 'Villages of the eastern forests.'),
  N('antes', 'Antes Confederacy', 2, 'Woodland People', ['slavs'], null, T2({ laws: ['clan_assemblies'] }), { manpowerPct: 10, defensePct: 10 }, 'Slavic clans of the forest-steppe under elected war leaders. Requires Clan Assemblies.'),
  N('maya', 'Maya', 1, 'Woodland People', ['root'], null, T1, { researchPct: 10, influence: 0.3 }, 'City-builders of the rainforest.'),
  N('classic_maya', 'Classic Maya Kingdoms', 2, 'Woodland People', ['maya'], null, T2({ buildings: { library: 2 } }), { researchPct: 15, influence: 0.5 }, 'Astronomers and kings. Requires 2 Libraries.'),
  N('kongo_forest', 'Forest Kingdoms', 1, 'Woodland People', ['root'], null, T1, { foodPct: 10, woodPct: 15 }, 'Iron-working villages of the great forest.'),
  N('kongo', 'Kingdom of Kongo', 2, 'Woodland People', ['kongo_forest'], null, T2({ government: 'monarchy' }), { goldPct: 15, stability: 5 }, 'Requires Monarchy.'),
  N('hopewell', 'Hopewell', 1, 'Woodland People', ['root'], null, T1, { tradePct: 20, influence: 0.3 }, 'Mound-builders and long-distance traders.'),
  N('mississippian', 'Mississippian', 2, 'Woodland People', ['hopewell'], null, T2({ buildings: { temple: 1 } }), { foodPct: 15, stability: 5 }, 'Great mound cities. Requires a Temple.'),
  N('forest_confederacy', 'Forest Confederacy', 1, 'Woodland People', ['root'], null, T1, { woodPct: 15, defensePct: 10 }, 'Fallback: allied clans of the deep woods.'),
  N('woodland_kingdom', 'Woodland Kingdom', 2, 'Woodland People', ['forest_confederacy', 'slavs', 'germanic_tribes', 'gauls'], null, T2({ government: 'monarchy' }), { stability: 10, woodPct: 20 }, 'Requires Monarchy.'),

  // ── Plains People ───────────────────────────────────────────
  N('sumerians', 'Sumerians', 1, 'Plains People', ['root'], null, T1, { researchPct: 10, foodPct: 10 }, 'Cities between the rivers.'),
  N('akkadian_empire', 'Akkadian Empire', 2, 'Plains People', ['sumerians'], null, T2({ minTerritories: 10 }), { attackPct: 10, integration: 3 }, 'The first empire; needs 10 territories.'),
  N('babylon', 'Babylon', 2, 'Plains People', ['sumerians'], null, T2({ laws: [], techs: ['iron_working', 'code_of_laws'] }), { goldPct: 15, stability: 10 }, 'City of law and learning.'),
  N('egyptians', 'Egyptians', 1, 'Plains People', ['root'], null, T1, { foodPct: 15, stonePct: 15 }, 'The Two Lands united on the Nile.'),
  N('new_kingdom', 'New Kingdom of Egypt', 2, 'Plains People', ['egyptians'], null, T2({ government: 'monarchy' }), { attackPct: 10, influence: 0.5 }, 'Pharaohs of empire. Requires Monarchy.'),
  N('vedic', 'Vedic Clans', 1, 'Plains People', ['root'], null, T1, { influence: 0.4, foodPct: 10 }, 'Clans of the river plains.'),
  N('magadha', 'Magadha', 2, 'Plains People', ['vedic'], null, T2({ minTerritories: 10 }), { goldPct: 10, manpowerPct: 15 }, 'The great kingdom of the Ganges; needs 10 territories.'),
  N('shang', 'Shang', 1, 'Plains People', ['root'], null, T1, { researchPct: 10, attackPct: 5 }, 'Bronze-casting kings of the Yellow River.'),
  N('zhou', 'Zhou', 2, 'Plains People', ['shang'], null, T2({ government: 'monarchy' }), { stability: 10, influence: 0.5 }, 'Mandate of Heaven. Requires Monarchy.'),
  N('qin', 'Qin', 3, 'Plains People', ['zhou'], null, T3({ government: 'despotic_empire' }), { integration: 3, goldPct: 10 }, 'Unifiers of all under Heaven. Requires Autocratic Empire.'),
  N('latins', 'Latins', 1, 'Plains People', ['root'], null, T1, { manpowerPct: 10, stability: 5 }, 'Farmers of Latium.'),
  N('roman_republic', 'Roman Republic', 2, 'Plains People', ['latins'], null, T2({ government: 'republic' }), { manpowerPct: 15, integration: 3 }, 'SPQR. Requires Republic.'),
  N('roman_empire', 'Roman Empire', 3, 'Plains People', ['roman_republic'], null, T3({ government: 'despotic_empire', minTerritories: 20 }), { manpowerPct: 15, integration: 3, stability: 5 }, 'The Republic becomes an Empire. Requires Autocratic Empire and 20 territories.'),
  N('scythians', 'Scythians', 1, 'Plains People', ['root'], null, T1, { mountedCostPct: -20, attackPct: 5 }, 'Horse archers of the steppe.'),
  N('sarmatians', 'Sarmatians', 2, 'Plains People', ['scythians'], null, T2({ techs: ['iron_working', 'cavalry_tactics'] }), { attackPct: 15, mountedCostPct: -10 }, 'Armored lancers. Requires Cavalry Tactics.'),
  N('plains_chiefdom', 'Plains Chiefdom', 1, 'Plains People', ['root'], null, T1, { foodPct: 10, manpowerPct: 10 }, 'Fallback: chiefs of the open grassland.'),
  N('horse_lords', 'Horse Lords', 2, 'Plains People', ['plains_chiefdom', 'scythians'], null, T2({ government: 'tribal_horde' }), { attackPct: 15, mountedCostPct: -15 }, 'Requires Tribal Horde government.'),
  N('plains_kingdom', 'Plains Kingdom', 2, 'Plains People', ['plains_chiefdom', 'vedic', 'latins', 'egyptians', 'shang', 'sumerians'], null, T2({ government: 'monarchy' }), { foodPct: 15, stability: 5 }, 'Requires Monarchy.'),

  // ── Coastal People ──────────────────────────────────────────
  N('minoans', 'Minoans', 1, 'Coastal People', ['root'], null, T1, { tradePct: 25, goldPct: 10 }, 'Palace-builders of the islands.'),
  N('mycenaeans', 'Mycenaeans', 2, 'Coastal People', ['minoans'], null, T2({ laws: ['conscription'] }), { attackPct: 10, defensePct: 10 }, 'Warrior kings of the citadels. Requires Conscription.'),
  N('hellenes', 'Hellenic Poleis', 2, 'Coastal People', ['minoans'], null, T2({ government: 'city_state' }), { researchPct: 20, tradePct: 20 }, 'City-states of the sea. Requires the Oligarchic City-State government.'),
  N('phoenicians', 'Phoenicians', 1, 'Coastal People', ['root'], null, T1, { tradePct: 30, goldPct: 10 }, 'Purple-dye merchants of the Levant.'),
  N('carthage', 'Carthage', 2, 'Coastal People', ['phoenicians'], null, T2({ buildings: { harbor: 3 } }), { tradePct: 40, goldPct: 15 }, 'Queen of the western sea. Requires 3 Harbors.'),
  N('austronesians', 'Austronesian Voyagers', 1, 'Coastal People', ['root'], null, T1, { tradePct: 20, foodPct: 10 }, 'Outrigger sailors of the islands.'),
  N('srivijaya', 'Srivijaya', 2, 'Coastal People', ['austronesians'], null, T2({ buildings: { harbor: 2 } }), { tradePct: 35, goldPct: 10 }, 'Master of the straits. Requires 2 Harbors.'),
  N('jomon', 'Jōmon', 1, 'Coastal People', ['root'], null, T1, { foodPct: 15, influence: 0.3 }, 'Fishers and potters of the archipelago.'),
  N('yamato', 'Yamato', 2, 'Coastal People', ['jomon'], null, T2({ government: 'monarchy' }), { stability: 10, attackPct: 5 }, 'Requires Monarchy.'),
  N('norse_seafarers', 'Nordic Seafarers', 1, 'Coastal People', ['root'], null, T1, { tradePct: 20, attackPct: 5 }, 'Boat-builders of the northern fjords.'),
  N('vikings', 'Vikings', 3, 'Coastal People', ['norse_seafarers'], null, T3({ techs: ['feudalism', 'shipbuilding'] }), { attackPct: 15, tradePct: 10 }, 'Raiders and traders of the northern seas. Requires Shipbuilding.'),
  N('sea_peoples', 'Sea Peoples', 1, 'Coastal People', ['root'], null, T1, { attackPct: 10, tradePct: 15 }, 'Fallback: raiders and traders of every shore.'),
  N('thalassocracy', 'Thalassocracy', 2, 'Coastal People', ['sea_peoples', 'jomon', 'austronesians', 'minoans', 'phoenicians', 'norse_seafarers'], null, T2({ buildings: { harbor: 2 } }), { tradePct: 35, goldPct: 10 }, 'Rule by the sea. Requires 2 Harbors.'),

  // ── Desert People ───────────────────────────────────────────
  N('amorites', 'Amorites', 1, 'Desert People', ['root'], null, T1, { goldPct: 10, attackPct: 5 }, 'Herders of the western steppe-desert.'),
  N('old_babylon', 'Old Babylonian Kingdom', 2, 'Desert People', ['amorites'], null, T2({ techs: ['iron_working', 'code_of_laws'] }), { stability: 10, goldPct: 10 }, 'Law-givers of the rivers.'),
  N('kushites', 'Kushites', 1, 'Desert People', ['root'], null, T1, { goldPct: 15, manpowerPct: 5 }, 'Gold-rich kingdoms of the upper Nile.'),
  N('meroe', 'Kingdom of Meroë', 2, 'Desert People', ['kushites'], null, T2({ buildings: { smithy: 2 } }), { goldPct: 15, attackPct: 10 }, 'Iron furnaces of the south. Requires 2 Smithies.'),
  N('garamantes', 'Garamantes', 1, 'Desert People', ['root'], null, T1, { foodPct: 15, tradePct: 20 }, 'Oasis farmers of the Sahara.'),
  N('numidia', 'Numidia', 2, 'Desert People', ['garamantes'], null, T2({ techs: ['iron_working', 'cavalry_tactics'] }), { mountedCostPct: -20, attackPct: 10 }, 'Light cavalry kingdom. Requires Cavalry Tactics.'),
  N('nabataeans', 'Nabataeans', 2, 'Desert People', ['amorites', 'garamantes', 'caravan_tribes'], null, T2({ laws: ['open_markets'] }), { tradePct: 40, goldPct: 10 }, 'Caravan masters of rock-cut cities. Requires Open Markets.'),
  N('hohokam', 'Hohokam', 1, 'Desert People', ['root'], null, T1, { foodPct: 15, influence: 0.2 }, 'Canal-builders of the desert.'),
  N('caravan_tribes', 'Caravan Tribes', 1, 'Desert People', ['root'], null, T1, { tradePct: 20, goldPct: 10 }, 'Fallback: traders of the sands.'),
  N('caravan_kingdom', 'Caravan Kingdom', 2, 'Desert People', ['caravan_tribes', 'hohokam', 'kushites'], null, T2({ buildings: { market: 2 } }), { tradePct: 30, goldPct: 15 }, 'Requires 2 Markets.'),

  // ── Arctic People ───────────────────────────────────────────
  N('sami', 'Sámi', 1, 'Arctic People', ['root'], null, T1, { foodPct: 15, defensePct: 10 }, 'Reindeer herders of the north.'),
  N('thule', 'Thule', 1, 'Arctic People', ['root'], null, T1, { foodPct: 20, manpowerPct: 5 }, 'Whale hunters of the ice coasts.'),
  N('yakut', 'Sakha', 1, 'Arctic People', ['root'], null, T1, { manpowerPct: 10, mountedCostPct: -15 }, 'Horse-breeders of the far taiga.'),
  N('northern_folk', 'Northern Folk', 1, 'Arctic People', ['root'], null, T1, { foodPct: 10, defensePct: 10 }, 'Fallback: hardy peoples of the cold lands.'),
  N('northern_confederation', 'Northern Confederation', 2, 'Arctic People', ['sami', 'thule', 'yakut', 'northern_folk'], null, T2({ minTerritories: 6 }), { manpowerPct: 15, stability: 10 }, 'Clans of the long night united.'),
  N('ice_kingdom', 'Kingdom of the North', 2, 'Arctic People', ['sami', 'yakut', 'northern_folk'], null, T2({ government: 'monarchy' }), { defensePct: 15, goldPct: 10 }, 'Requires Monarchy.'),
  // ── Medieval realms (tier 3): one always-open fallback per people, entered from any of its empires ──
  N('high_kingdom', 'High Kingdom', 3, 'Mountain People', [], null, T3(), { defensePct: 15, stability: 10 }, 'Fallback: a mountain realm of castles.'),
  N('forest_realm', 'Forest Realm', 3, 'Woodland People', [], null, T3(), { woodPct: 20, stability: 10 }, 'Fallback: a kingdom of the great woods.'),
  N('plains_empire', 'Plains Empire', 3, 'Plains People', [], null, T3(), { foodPct: 15, manpowerPct: 10 }, 'Fallback: lords of the open land.'),
  N('maritime_republic', 'Maritime Republic', 3, 'Coastal People', [], null, T3(), { tradePct: 30, goldPct: 10 }, 'Fallback: merchant princes of the sea.'),
  N('sultanate_sands', 'Sultanate of the Sands', 3, 'Desert People', [], null, T3(), { tradePct: 25, stability: 5 }, 'Fallback: masters of the caravan roads.'),
  N('northern_realm', 'Northern Realm', 3, 'Arctic People', [], null, T3(), { manpowerPct: 15, defensePct: 15 }, 'Fallback: a realm of the long winters.'),
];
/* Tier-1 flavour requirements: the decision that leads a people toward each nation. */
const FLAVOUR = {
  picts: { laws: ['warrior_code'] }, hatti: { techs: ['the_wheel'] }, medes: { techs: ['horseback_riding'] },
  chavin: { laws: ['sacred_kingship'] }, zhangzhung: { laws: ['clan_assemblies'] }, damat: { techs: ['currency'] },
  germanic_tribes: { laws: ['warrior_code'] }, gauls: { laws: ['clan_assemblies'] }, slavs: { laws: ['land_grants'] },
  maya: { laws: ['sacred_kingship'], buildings: { library: 1 } }, kongo_forest: { buildings: { smithy: 1 } }, hopewell: { laws: ['open_markets'] },
  sumerians: { buildings: { library: 1 } }, egyptians: { laws: ['sacred_kingship'], buildings: { granary: 2 } }, vedic: { laws: ['temple_economy'] },
  shang: { buildings: { smithy: 1 }, techs: ['writing'] }, latins: { laws: ['clan_assemblies'] }, scythians: { laws: ['horse_culture'] },
  minoans: { buildings: { harbor: 1 } }, phoenicians: { laws: ['open_markets'] }, austronesians: { laws: ['sea_charter'] },
  jomon: { laws: ['clan_assemblies'] }, norse_seafarers: { laws: ['warrior_code'] },
  amorites: { laws: ['warrior_code'] }, kushites: { buildings: { smithy: 1 } }, garamantes: { techs: ['irrigation'] }, hohokam: { laws: ['land_grants'] },
  sami: { laws: ['clan_assemblies'] }, thule: { laws: ['sea_charter'] }, yakut: { laws: ['horse_culture'] },
};
for (const n of TRANSFORMATIONS) {
  const f = FLAVOUR[n.id];
  if (f) n.requires = { ...n.requires, techs: [...(n.requires.techs || []), ...(f.techs || [])], laws: [...(n.requires.laws || []), ...(f.laws || [])], buildings: { ...(n.requires.buildings || {}), ...(f.buildings || {}) } };
}
/* Fallback empires accept any tier-1 nation of the same people. */
for (const n of TRANSFORMATIONS) {
  if (n.tier === 2 && ['highland_kingdom','mountain_confederacy','woodland_kingdom','plains_kingdom','horse_lords','thalassocracy','caravan_kingdom','northern_confederation','ice_kingdom'].includes(n.id))
    n.from = TRANSFORMATIONS.filter(x => x.tier === 1 && x.people === n.people).map(x => x.id);
}
/* ── Gemini's roster (255 nations, master bundle) ─────────────────────────────
 * Tier by era: 0 Ancient cultures (a tribe's first identity), 1 Bronze, 2 Iron, 3 Medieval,
 * 4 Renaissance, 5–7 Industrial/Modern/Future.
 * Roster nations that are the same as a hand-made node merge into it. The `from` lists made below are loose; the culture
 * lines at the end of this file replace them. Offshoots open only from their parent and what follows it.
 * Location never gates a nation (CEO): the roster's evolution triggers are shown as history. */
const TIER_GATE = {
  0: { techs: [], minTerritories: 2 }, 1: { techs: ['bronze_working'], minTerritories: 3 }, 2: { techs: ['iron_working'], minTerritories: 6 },
  3: { techs: ['feudalism'], minTerritories: 10 }, 4: { techs: ['printing_press'], minTerritories: 14 }, 5: { techs: ['steam_power'], minTerritories: 18 }, 6: { techs: ['electronics'], minTerritories: 22 },
  7: { techs: ['space_flight'], minTerritories: 24 },
};
/* Future nations: the roster's trigger names a technology; map it onto ours (first match wins). */
const FUTURE_HINTS = [[/superconduct|dyson|fusion grid/i, 'fusion_power'], [/orbital shipyard|mass-driver|orbital solar|orbital fleet/i, 'orbital_mechanics'], [/fusion drive/i, 'fusion_drive'],
  [/quantum|neural|ai tech/i, 'neural_networks'], [/tether|elevator|automated industry/i, 'nanofabrication'], [/hydroponic|arcolog|sea-cit/i, 'arcologies'], [/deflector|shield/i, 'planetary_shield'],
  [/plasma/i, 'laser_weapons'], [/bio-harvest|bio-engineering/i, 'genetic_engineering'], [/antimatter/i, 'antimatter_power'], [/hyperspace/i, 'hyperspace_navigation'],
  [/mechs|cybernetic/i, 'war_walkers'], [/terraform/i, 'terraforming']];
const futureHint = (trigger) => FUTURE_HINTS.find(([re]) => re.test(trigger || ''))?.[1];
const ERA_TIER = { ancient: 0, bronze: 1, iron: 2, medieval: 3, renaissance: 4, industrial: 5, modern: 6, future: 7 };
const ARCH = Object.fromEntries(Object.values(UNIT_ARCHETYPES).flat().map(a => [a.id, a.game ?? null]));
/** Resolve any roster uniqueUnit record into a balanced, gameplay-active stat profile. */
export function resolveUniqueUnit(raw) {
  if (!raw || !raw.name) return null;
  const archetype = raw.replaces_archetype || raw.archetype || null;
  const replaces = (raw.replaces && UNIT_BY_ID[raw.replaces]) ? raw.replaces : (ARCH[archetype] ?? null);
  const summary = raw.effect_summary || raw.summary || '';
  const txt = `${raw.name} ${summary}`;
  const isOff = /shock|charge|assault|frenzy|raid|ambush|blitz|volley|firepower|ramming|pierc|plasma|railgun|kinetic|lancer|strike|flank/i.test(txt);
  const isDef = /defen|phalanx|pike-wall|shield|fort|garrison|armor|armour|home|territorial|steady|attrition|stand|wall|hold|guard/i.test(txt);
  let attackPct = raw.attackPct ?? 15;
  let defensePct = raw.defensePct ?? 15;
  if (raw.attackPct == null && raw.defensePct == null) {
    if (isOff && !isDef) { attackPct = 20; defensePct = 10; }
    else if (isDef && !isOff) { attackPct = 10; defensePct = 22; }
    else { attackPct = 15; defensePct = 15; }
  }
  let terrain = raw.terrain ?? null;
  if (!terrain) {
    if (/snow|winter|arctic|tundra|polar|ice|frost|cold|boreal/i.test(txt)) terrain = 'arctic';
    else if (/mountain|highland|alpine|hill|altitude|crag|pass|thin air/i.test(txt)) terrain = 'mountains';
    else if (/forest|wood|taiga|jungle|grove|timber/i.test(txt)) terrain = 'woodland';
    else if (/desert|sand|dune|oasis|arid|camel/i.test(txt)) terrain = 'desert';
    else if (/steppe|plains|grassland|savanna|pampas|open/i.test(txt)) terrain = 'plains';
  }
  const terrainBonusPct = terrain ? (raw.terrainBonusPct ?? 15) : 0;
  const siegeBonusPct = raw.siegeBonusPct ?? (/siege|wall|fortress|bombard|culverin|trebuchet|breach|orbital fire/i.test(txt) ? 15 : 0);
  return { name: raw.name, archetype, replaces, attackPct, defensePct, terrain, terrainBonusPct, siegeBonusPct, summary };
}
const uniqueUnitOf = (r) => resolveUniqueUnit(r.uniqueUnit);
const rosterFields = (r) => ({ rosterId: r.rosterId, color: r.color, flag: r.flag, bundleGov: r.gov, faithId: r.faith, history: r.trigger, cultureGroup: r.cultureGroup, uniqueUnit: uniqueUnitOf(r), greatPeople: (r.greatPeople||[]).map(canonicalLegendName) });
/* Core Build 0.32 review: put each historical line with the people of its heartland, keep a line in one people so it
 * can be followed era to era, and spread the famous nations across the six peoples. Names are roster or node names. */
const PEOPLE_FIX = Object.fromEntries([
  // China: the Yellow River plain, one line from Yangshao to the People's Republic
  ...['Yangshao Forest-Farmers', 'Han Dynasty', 'Tang / Song Dynasty', 'Ming Dynasty', 'Socialist China (PRC Foundation)'].map(n => [n, 'Plains People']),
  // Rome → Italy, and Poland ("people of the fields"), stay on the plains
  ...['Kingdom of Italy (Risorgimento)', 'Republic of Poland', 'Vistula-Slavic Cyber-Commonwealth'].map(n => [n, 'Plains People']),
  // Russia grew from the forest Slavs (Kievan Rus, Novgorod); Germany from the Germanic woods, HRE and Prussia
  ...['Kievan Rus', 'Novgorod Republic', 'Tsardom of Russia', 'Russian Empire / Soviet Union', 'Russian Federation',
    'German Empire / German Reich', 'Federal Republic of Germany', 'Central European Machine-Union'].map(n => [n, 'Woodland People']),
  // England → Great Britain → United Kingdom: an island sea power
  ...['Kingdom of England', 'Great Britain', 'British Empire', 'United Kingdom'].map(n => [n, 'Coastal People']),
  // Scandinavia together in the north
  ...['Vikings', 'Swedish Empire', 'Industrial Kingdom of Sweden', 'Kingdom of Sweden (Nordic Welfare State)'].map(n => [n, 'Arctic People']),
  // the river-valley civilisations of the arid belt: Egypt, Mesopotamia, the Levant, India
  ...['Egyptians', 'New Kingdom of Egypt', 'Sumerians', 'Akkadian Empire', 'Hyksos Steppe-Lords', 'Vedic Clans', 'Magadha', 'Mughal Empire'].map(n => [n, 'Desert People']),
  // the Anatolian plateau (with the Hittites) and the hill forts of the Deccan
  ...['Sultanate of Rum / Seljuk', 'Ottoman Empire', 'Republic of Turkey', 'Anatolian Star-Portal Republic', 'Maratha Empire'].map(n => [n, 'Mountain People']),
  // Korea: a mountainous peninsula, one line with Goryeo, Joseon and the Korean Empire
  ...['Republic of Korea', 'Neo-Joseon Cyber-Republic'].map(n => [n, 'Mountain People']),
]);
/** Duplicates kept only so old saves still load: never offered as a new choice. */
const RETIRED = new Set(['babylon',
  // generic placeholders, replaced by real nations of the same land and age (roster_additions.js)
  'Highland Clans', 'Highland Kingdom', 'Mountain Confederacy', 'High Kingdom', 'Plains Chiefdom', 'Horse Lords', 'Plains Kingdom', 'Plains Empire',
  'Forest Confederacy', 'Woodland Kingdom', 'Forest Realm', 'Caravan Tribes', 'Caravan Kingdom', 'Sultanate of the Sands', 'Northern Folk',
  'Northern Confederation', 'Kingdom of the North', 'Northern Realm', 'Thalassocracy', 'Maritime Republic']);
const RENAME = { NAT_MODERN_205: 'Australia' };
const MOVED = new Set();
for (const n of TRANSFORMATIONS) if (PEOPLE_FIX[n.name] && PEOPLE_FIX[n.name] !== n.people) { n.people = PEOPLE_FIX[n.name]; MOVED.add(n.id); }
const byName = new Map(ROSTER.map(r => [r.name, r]));
for (const r of ROSTER) {
  if (r.mergeInto) { const n = TRANSFORMATIONS.find(x => x.id === r.mergeInto); if (n) Object.assign(n, rosterFields(r), { rosterName: r.name }); continue; }
  const tier = r.tier;
  const gate = TIER_GATE[tier];
  const uu = uniqueUnitOf(r);
  const uuTech = uu?.replaces ? UNIT_BY_ID[uu.replaces]?.requires : null;
  const hint = tier === 7 ? futureHint(r.trigger) : null;
  const techs = [...(gate?.techs ?? []), ...(hint ? [hint] : []), ...(uuTech && TECH_BY_ID[uuTech] && ERA_TIER[TECH_BY_ID[uuTech].era] <= tier ? [uuTech] : [])];
  const effects = tier === 0 ? { stability: 3 } : tier <= 2 ? { stability: 5 } : { stability: 5, goldPct: 5 };
  const text = `${r.cultureGroup}.${uu ? ` Unique unit: ${uu.name}${uu.replaces ? ` (replaces ${UNIT_BY_ID[uu.replaces]?.name})` : ''} — ${uu.summary}.` : ''}${uuTech && techs.includes(uuTech) ? ` Requires ${TECH_BY_ID[uuTech].name}.` : ''}${hint ? ` Requires ${TECH_BY_ID[hint].name}.` : ''}`;
  if (PEOPLE_FIX[r.name] && PEOPLE_FIX[r.name] !== r.people) MOVED.add(r.id);
  TRANSFORMATIONS.push({ id: r.id, name: RENAME[r.rosterId] ?? r.name, tier, people: PEOPLE_FIX[r.name] ?? r.people, from: tier <= 1 ? ['root'] : [], cultures: null,
    requires: gate ? { techs: [...new Set(techs)], minTerritories: gate.minTerritories } : {}, effects, text, cost: { influence: tier === 0 ? 10 : tier === 1 ? 20 : 40 },
    ...(tier >= 8 ? { locked: true } : {}), ...(tier === 0 ? { ancientCulture: true } : {}), ...rosterFields(r), offshootOfName: r.offshootOf });
}
/* open branching: a roster nation follows any nation of the previous tier of its people; offshoots follow their parent */
const idOfName = (name) => { const r = byName.get(name); return r ? (r.mergeInto ?? r.id) : null; };
for (const n of TRANSFORMATIONS) {
  if (n.offshootOfName) { const p = idOfName(n.offshootOfName); const parent = TRANSFORMATIONS.find(x => x.id === p); if (parent) { n.from = [p, ...TRANSFORMATIONS.filter(x => x.from?.includes(p) && x.tier > parent.tier && x.tier <= n.tier && !x.offshootOfName).map(x => x.id)]; n.people = parent.people; n.offshoot = true; } continue; }
  if (n.rosterId && !n.from.length) n.from = TRANSFORMATIONS.filter(x => x.tier === n.tier - 1 && x.people === n.people && x.tier > 0).map(x => x.id);
}
/* A hand-made node moved to another people also follows that people's nations of the previous tier. */
for (const n of TRANSFORMATIONS) if (MOVED.has(n.id) && n.tier > 1 && !n.offshoot) n.from = [...new Set([...n.from, ...TRANSFORMATIONS.filter(x => x.tier === n.tier - 1 && x.people === n.people).map(x => x.id)])];
/* the Akkadians lead on to Babylon (the roster's Old Babylonian Kingdom; the duplicate hand-made Babylon is retired) */
{ const obk = TRANSFORMATIONS.find(x => x.rosterName === 'Babylon (Old Babylonian)'); if (obk && !obk.from.includes('akkadian')) obk.from.push(...TRANSFORMATIONS.filter(x => x.name === 'Akkadian Empire').map(x => x.id)); }
for (const n of TRANSFORMATIONS) if (RETIRED.has(n.id) || RETIRED.has(n.name) || RETIRED.has(n.rosterName)) n.retired = true;
/* Five Bronze Age peoples of the woods led nowhere: each now leads to the nations of its own land. */
for (const [name, heirs] of [['Hallstatt Proto-Celts', ['arverni']], ['Únětice Bronze Clans', ['goths', 'saxons']], ['Olmec', ['classic_maya']], ['Adena Mound-Builders', ['mississippian']]]) {
  const n = TRANSFORMATIONS.find(x => x.name === name);
  if (n) for (const h of heirs) { const heir = TRANSFORMATIONS.find(x => x.id === h); if (!heir.from.includes(n.id)) heir.from.push(n.id); }
}
/* What-if nations (fictional_nations.js) open from every nation of the age before, and lead on to all of the next. */
for (const [people, list] of Object.entries(FICTIONAL_NATIONS)) for (const f of list) {
  const gate = TIER_GATE[f.tier], id = 'whatif_' + f.name.toLowerCase().replace(/[^a-z]+/g, '_');
  TRANSFORMATIONS.push({ id, name: f.name, tier: f.tier, people, from: f.tier === 1 ? ['root'] : TRANSFORMATIONS.filter(x => x.tier === f.tier - 1 && x.people === people).map(x => x.id), cultures: null,
    requires: { ...f.requires, techs: [...gate.techs], minTerritories: gate.minTerritories }, effects: {}, text: '', cost: { influence: f.tier === 1 ? 20 : 40 }, flag: f.flag, color: f.color, history: f.story, abilityOf: f.ability, fictional: true });
  for (const x of TRANSFORMATIONS) if (x.tier === f.tier + 1 && x.people === people && !x.offshoot && !x.fictional) x.from.push(id);
}
/* The nations of nation_lines.js that complete the cultures: some of history, some what-if. */
const slug = (name) => name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/đ/g, 'd').replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
for (const f of LINE_NATIONS) {
  const gate = TIER_GATE[f.tier];
  TRANSFORMATIONS.push({ id: 'line_' + slug(f.name), name: f.name, tier: f.tier, people: f.people, from: [], cultures: null, requires: { ...f.requires, techs: [...gate.techs], minTerritories: gate.minTerritories },
    effects: {}, text: '', cost: { influence: f.tier === 1 ? 20 : 40 }, flag: f.flag, color: f.color, history: f.story, abilityOf: f.ability, fictional: f.fictional });
}
for (const n of TRANSFORMATIONS) if (n.tier === 7 || n.name === 'Woodland / Cascadia Bio-Bloc') n.fictional = true;
for (const n of TRANSFORMATIONS) if (FUTURE_NATIONS[n.name]) [n.history, n.heirOf] = FUTURE_NATIONS[n.name];
/* national abilities (nation_bonuses.js): one named, historical ability per nation, scaled to its era's budget */
for (const n of TRANSFORMATIONS) {
  const own = n.abilityOf && ABILITIES[n.abilityOf];
  const a = own ? { key: n.abilityOf, name: own[0], why: own[1], effects: scaleAbility(own[2], n.tier) } : abilityFor(n.name, n.people, n.tier);
  const needs = (n.text || '').match(/(Requires[^.]*\.|[Nn]eeds \d+ territories\.?)/g) || [];
  n.lore = n.text; n.ability = a.name; n.abilityKey = a.key;
  // Authored national traits and the named ability both belong to this tier.
  // These replace the previous transformation, rather than accumulating ancestors.
  n.baseEffects = { ...(n.effects || {}) }; n.abilityEffects = { ...a.effects };
  n.effects = { ...n.baseEffects };
  for (const [key, value] of Object.entries(n.abilityEffects)) n.effects[key] = (n.effects[key] || 0) + value;
  if (!n.history && n.lore) { const h = n.lore.replace(/(Requires[^.]*\.|[Nn]eeds \d+ territories\.?|Fallback:\s*)/g, '').trim(); if (h) n.history = h; }
  n.text = `${a.name}: ${a.why}${needs.length ? ' ' + needs.join(' ') : ''}`;
}
/* Medieval fallbacks accept any tier-2 empire of the same people. */
for (const n of TRANSFORMATIONS) if (n.tier === 3 && !n.from.length) n.from = TRANSFORMATIONS.filter(x => x.tier === 2 && x.people === n.people).map(x => x.id);
/* ── Culture decides what follows what ── */
const NEW_FRANCE = TRANSFORMATIONS.find(n => n.name === 'New France');
Object.assign(NEW_FRANCE, { offshoot: true, offshootOfName: 'Kingdom of France (Bourbon)' }); // founded overseas, like the Thirteen Colonies
const eraOfTech = (t) => ERAS.findIndex(e => e.id === TECH_BY_ID[t]?.era);
for (const n of TRANSFORMATIONS) {
  const own = culturesOfNation(n.name);
  n.cultureLines = own || WHAT_IF_CULTURES[n.name] || null;
  n.keepsCulture = !own; // a what-if nation of no single culture: whoever takes it stays what it was
  if (n.retired) continue;
  if (FORK_GOALS[n.name]) { n.requires = { ...n.requires, laws: [], government: undefined, ...FORK_GOALS[n.name] }; continue; }
  // a nation of history that asks for no choice yet asks for the government it really had
  const r = n.requires || {}, chosen = r.government || r.laws?.length || r.decisions?.length || Object.keys(r.buildings || {}).length;
  const gov = !chosen && n.tier > 0 && n.bundleGov && Object.values(GOVERNMENT_BY_ID).find(g => g.bundle === n.bundleGov);
  if (gov && (!gov.eras || gov.eras.includes(ERAS[n.tier].id)) && (!gov.requires || eraOfTech(gov.requires) <= n.tier)) n.requires = { ...r, government: gov.id };
}
/** Does the first nation lead to the second? One age on along a shared or following culture; an offshoot also in the same age as its parent. */
export function leadsTo(a, b, cultures = a.cultureLines) {
  if (b.retired || b.ancientCulture) return false;
  if (b.offshoot) return b.from.includes(a.id) || (b.tier === a.tier + 1 && !!cultures?.some(c => b.cultureLines?.includes(c)));
  return b.tier === a.tier + 1 && (b.cultureLines || a.people === b.people) && cultureLeads(cultures, b);
}
for (const n of TRANSFORMATIONS) if (n.offshoot && !n.retired) {
  const parent = TRANSFORMATIONS.find(x => x.name === n.offshootOfName || x.rosterName === n.offshootOfName) ?? TRANSFORMATIONS.find(x => x.id === idOfName(n.offshootOfName));
  // the parent itself, and the nations of the parent's own culture that stand between the two in time
  n.from = [parent.id, ...TRANSFORMATIONS.filter(x => !x.retired && !x.fictional && !x.offshoot && x !== n && x.tier > parent.tier && x.tier <= n.tier && x.cultureLines?.some(c => parent.cultureLines.includes(c))).map(x => x.id)];
}
for (const n of TRANSFORMATIONS) if (!n.offshoot && !n.retired && n.tier > 1) n.from = TRANSFORMATIONS.filter(x => x.tier === n.tier - 1 && leadsTo(x, n)).map(x => x.id);
export const CULTURE_NATIONS_MISSING = Object.values(CULTURE_LINES).flatMap(l => l.nations).filter(name => !TRANSFORMATIONS.some(n => n.name === name && !n.retired));
export const TRANSFORMATION_BY_ID = Object.fromEntries(TRANSFORMATIONS.map(t => [t.id, t]));
/** Colonial offshoots name chartered colonial nations (New Spain, Thirteen Colonies, Gran Colombia…). */
export const COLONIAL_NAMES = TRANSFORMATIONS.filter(n => n.offshoot && /colon|new spain|viceroyalty|gran colombia/i.test(n.name + ' ' + (n.history || ''))).map(n => ({ parent: n.from[0], name: n.name }));

/** Generic AI empire step: AI nations in the Iron Age with 10+ territories may proclaim an empire. */
export const AI_EMPIRE = { id: 'ai_empire', tier: 2, requires: { techs: ['iron_working'], minTerritories: 12 }, effects: { attackPct: 5, stability: 5 }, cost: { influence: 30 } };
