import { unionPeoples } from '../data/nation_names.js';
import { culturalUniqueFor, nationalEquipmentFor, NATIONAL_EQUIPMENT } from '../data/cultural_uniques.js';
/** Nation Transformations: availability and application. */
import { TRANSFORMATIONS, TRANSFORMATION_BY_ID, AI_EMPIRE, resolveUniqueUnit, leadsTo } from '../data/transformations.js';
import { cultureLeads, culturesOfRealm } from '../data/nation_lines.js';
import { ROSTER } from '../data/roster.js';
import { TECH_BY_ID, GOVERNMENT_BY_ID, LAW_BY_ID, BUILDING_BY_ID, DECISION_BY_ID, ERAS } from '../data/rules.js';
import { terr } from './world.js';
import { invalidateMods } from './effects.js';
import { ROSTER_HOMELANDS } from '../data/roster_homelands.js';

/** How far a nation's homeland lies from a place, in degrees; 0 for a what-if nation, which may arise anywhere. */
export function homelandDistance(node, place) {
  const at = ROSTER_HOMELANDS[node.rosterId] || ROSTER_HOMELANDS[node.id]; if (!at || !place) return 0;
  const r = Math.PI / 180, a = at[1] * r, b = place.lat * r;
  return Math.acos(Math.min(1, Math.max(-1, Math.sin(a) * Math.sin(b) + Math.cos(a) * Math.cos(b) * Math.cos((at[0] - place.lon) * r)))) / r;
}

export const currentNode = (state, civId) => state.nationTransformations?.[civId]?.current ?? null;

const NODE_OF_ROSTER = new Map(TRANSFORMATIONS.flatMap(n => [[n.id, n], ...(n.rosterId ? [[n.rosterId, n]] : [])]));
export function foundingForm(state,civId){
 const c=state.civilizations?.[civId];return NODE_OF_ROSTER.get(c?.nationId)||NODE_OF_ROSTER.get(c?.rosterId)||null;
}
export function activeNationalForm(state,civId){
 const cur=currentNode(state,civId);return TRANSFORMATION_BY_ID[cur]||foundingForm(state,civId);
}
/** Where a nation stands on its path. A nation that opened the campaign in a later age stands in that age, as itself. */
export function pathPosition(state, civId) {
  const civ = state.civilizations[civId], cur = currentNode(state, civId);
  if (cur) return { id: cur, tier: TRANSFORMATION_BY_ID[cur]?.tier ?? (cur === AI_EMPIRE.id ? 2 : 0), node: TRANSFORMATION_BY_ID[cur] ?? null };
  const opened = Math.max(0, ERAS.findIndex(e => e.id === state.settings?.startEra));
  if (!opened) return { id: 'root', tier: 0, node: null };
  const node = NODE_OF_ROSTER.get(civ?.nationId) ?? NODE_OF_ROSTER.get(civ?.rosterId) ?? TRANSFORMATIONS.find(n => n.name === civ?.displayName) ?? null;
  return { id: node?.id ?? 'root', tier: opened, node, opened: true };
}

/**
 * The cultures a nation belongs to (data/nation_lines.js). The last nation of history it was decides; a what-if nation
 * without a culture of its own keeps the one before it. null: a people that has not yet become any nation of history.
 */
export function nationCultures(state, civId) {
  const civ = state.civilizations[civId], ownCulture = (n) => n && !n.keepsCulture ? n.cultureLines : null;
  const steps = state.nationTransformations?.[civId]?.history || [];
  for (let i = steps.length - 1; i >= 0; i--) { const own = ownCulture(TRANSFORMATION_BY_ID[steps[i].id]); if (own) return own; }
  const born = NODE_OF_ROSTER.get(civ?.nationId) ?? NODE_OF_ROSTER.get(civ?.rosterId);
  if (ownCulture(born)) return born.cultureLines;
  if (!civ?.historicalRealmId) return null;
  const name = civ.homeName || civ.displayName;
  return ownCulture(TRANSFORMATIONS.find(n => n.name === name)) ?? culturesOfRealm(name);
}

/** What a step would open afterwards, by name: nations of the next age that belong to its culture. */
export function leadsOnTo(node, cultures) {
  const kept = node.keepsCulture ? cultures : node.cultureLines;
  return kept ? TRANSFORMATIONS.filter(n => !n.keepsCulture && leadsTo(node, n, kept)) : [];
}

/** Every nation that can still be reached, age by age, along the cultures open to this nation. */
export function nationsAhead(state, civId) {
  const at = pathPosition(state, civId), civ = state.civilizations[civId];
  const lines = new Set([civ.people, ...(at.node ? [at.node.people] : [])]);
  const start = nationCultures(state, civId), reached = new Set();
  // a nation keeps every culture it could have reached, because a what-if step may carry it over an age
  const open = start && new Set(start);
  for (let tier = at.tier + 1; tier <= 7; tier++) {
    const here = TRANSFORMATIONS.filter(n => n.tier === tier && !n.retired && !n.ancientCulture && (n.cultureLines ? (open ? cultureLeads([...open], n) || (n.offshoot && n.from.some(id => reached.has(id))) : lines.has(n.people)) : lines.has(n.people)));
    for (const n of here) reached.add(n.id);
    for (const n of here) if (!n.keepsCulture) for (const c of n.cultureLines || []) open?.add(c);
  }
  return reached;
}

/** All tree nodes for a civ's people and culture, with availability and the reasons any are blocked. */
export function transformOptions(state, civId) {
  const civ = state.civilizations[civId];
  if (!civ?.people) return [];
  const at = pathPosition(state, civId), cur = at.id, curTier = at.tier;
  // a nation set by history may belong to one people's line while its capital stands on another's land: both lines are its own
  const lines = new Set([civ.people, ...(at.node ? [at.node.people] : [])]);
  const LD = state.lawsAndDecisions[civId] || {};
  const decreed = Object.keys(LD.lastUsed || {}); // every decision this nation has ever made
  const cultures = nationCultures(state, civId), here = at.node ? { ...at.node, tier: curTier } : { id: cur, tier: curTier, people: civ.people };
  const capital = civ.capitalId ? terr(civ.capitalId) : null;
  const known = new Set(state.research[civId]?.known ?? []);
  const owned = Object.values(state.territories).filter(t => t.owner === civId);
  const buildingCount = (b) => owned.filter(t => state.cities[t.id]?.buildings.includes(b)).length;
  const laws = state.lawsAndDecisions[civId]?.laws ?? [];
  const adopted = civ.adoptedPeoples || [];
  // a nation of history belongs to its culture, whatever land it lies on; an invented one without a culture belongs to its people
  const mine = (n) => lines.has(n.people) || (cultures && n.cultureLines && (cultureLeads(cultures, n) || leadsTo(here, n, cultures)));
  const options = TRANSFORMATIONS.filter(n => (mine(n) || (adopted.includes(n.people) && !n.cultureLines)) && (!n.retired || n.id === cur)).map(n => {
    const reasons = [];
    // the what-if nations of an adopted people (Terrain Assimilation) are entered at your current tier: tier-1 nations sideways, tier-2 from any nation
    const foreign = !mine(n);
    const isNext = n.id===cur ? false : n.ancientCulture ? cur === 'root' && !foreign : foreign ? (n.tier === curTier + 1 || (n.tier === 1 && curTier === 1)) : n.offshoot ? leadsTo(here, n, cultures) : n.tier === curTier + 1 && (cultures || !n.cultureLines || lines.has(n.people)) && cultureLeads(cultures, n);
    if (n.locked) reasons.push('Arrives in a later era');
    if (n.tier > (ERAS.findIndex(e=>e.id===civ.eraId))) reasons.push('Requires the '+ERAS[n.tier].name);
    if (!isNext) reasons.push(n.ancientCulture ? (cur === 'root' ? 'Another people\'s culture' : 'Your people already took an Ancient identity') : n.tier === curTier + 1 && !cultureLeads(cultures, n) ? 'Belongs to another culture' : n.offshoot ? `Splits off from ${n.from.map(f => TRANSFORMATION_BY_ID[f]?.name).filter(Boolean).slice(0, 2).join(' or ')}` : n.tier <= curTier ? 'Another path was taken' : 'Follows an earlier transformation');
    if (n.cultures && !(capital && n.cultures.includes(capital.cultureId))) reasons.push('Your capital is outside this people\'s homeland');
    const r = n.requires || {}, goals = [], goal = (done, text) => { goals.push({ done: !!done, text }); if (!done) reasons.push(`Requires ${text}`); };
    for (const tech of r.techs || []) goal(known.has(tech), TECH_BY_ID[tech]?.name ?? tech);
    const lands = Math.min(r.minTerritories || 0, civ.foundingLands || Infinity); // a small nation of history may evolve at the size it began
    if (lands) goal(owned.length >= lands, `${lands} territories (you hold ${owned.length})`);
    if (r.government) goal(civ.government === r.government, `${GOVERNMENT_BY_ID[r.government]?.name} government`);
    for (const l of r.laws || []) goal(laws.includes(l), `the ${LAW_BY_ID[l]?.name} law`);
    for (const d of r.decisions || []) goal(decreed.includes(d), `the ${DECISION_BY_ID[d]?.name} decision`);
    for (const [b, k] of Object.entries(r.buildings || {})) goal(buildingCount(b) >= k, `${k} ${BUILDING_BY_ID[b]?.name}${k > 1 ? 's' : ''}`);
    if ((state.resources[civId]?.influence ?? 0) < n.cost.influence) reasons.push(`Costs ${n.cost.influence} influence`);
    return { node: n, isNext, available: reasons.length === 0, reasons, goals, adopted: foreign, far: homelandDistance(n, capital) };
  });
  return options;
}

export function canTransform(state, civId, nodeId) {
  if (nodeId === AI_EMPIRE.id) return aiEmpireReady(state, civId) ? true : 'Not ready to proclaim an empire';
  const opt = transformOptions(state, civId).find(o => o.node.id === nodeId);
  if (!opt) return 'Unknown transformation';
  return opt.available ? true : opt.reasons[0];
}

export function aiEmpireReady(state, civId) {
  const civ = state.civilizations[civId];
  if (!civ || civ.isPlayer || civ.isTribe) return false;
  if (state.nationTransformations[civId]?.current) return false;
  const known = state.research[civId]?.known ?? [];
  if (!AI_EMPIRE.requires.techs.every(t => known.includes(t))) return false;
  const n = Object.values(state.territories).filter(t => t.owner === civId).length;
  return n >= AI_EMPIRE.requires.minTerritories && (state.resources[civId]?.influence ?? 0) >= AI_EMPIRE.cost.influence;
}

/** Apply a transformation: new name and effects; territory, population, armies and research carry through. */
export function applyTransformation(state, civId, nodeId) {
  const civ = state.civilizations[civId];
  const rec = state.nationTransformations[civId] ?? (state.nationTransformations[civId] = { current: null, history: [] });
  const oldName = civ.displayName;
  if (nodeId === AI_EMPIRE.id) {
    state.resources[civId].influence -= AI_EMPIRE.cost.influence;
    // Roster nations keep their historical name; only generated names gain " Empire".
    civ.displayName = civ.nationId ? oldName : /\b(empire|republic|kingdom|federation|commonwealth|union|directorate|hegemony|dominion|sultanate|caliphate|tsardom|principality|confederacy|state|coalition|league|consensus|dynasty|khanate|shogunate|grand duchy)\b/i.test(oldName) ? oldName : `${oldName} Empire`;
    rec.current = AI_EMPIRE.id;
  } else {
    const n = TRANSFORMATION_BY_ID[nodeId];
    state.resources[civId].influence -= n.cost.influence;
    // A custom name the player typed is kept as a prefix-free rename only if they never renamed; simplest rule: take the new form's name.
    civ.displayName = n.name;
    const joined = unionPeoples(n.name); if (joined) civ.unionOf = joined; // both peoples serve a state that was joined by decision
    civ.nodeId = n.id; // display identity tracks the actual evolved nation, not its founding roster
    civ.uniqueUnit = n.uniqueUnit || null;
    if (!civ.customBanner && n.flag) civ.flagDescription = n.flag;
    if (!civ.customBanner && n.color) civ.color = hexToHsl(n.color); // roster colours (master bundle map_color_hex)
    // master bundle evolution state: the nation's government becomes available, and (once a state faith exists) its faith
    const gov = n.bundleGov && Object.values(GOVERNMENT_BY_ID).find(g => g.bundle === n.bundleGov);
    if (gov && !(civ.unlockedGovs || []).includes(gov.id)) civ.unlockedGovs = [...(civ.unlockedGovs || []), gov.id];
    if (n.faithId?.startsWith('REL_') && !civ.faith && state.research[civId]?.known.includes('polytheism')) { civ.faith = n.faithId; civ.faithChangedTurn = state.turn; }
    rec.current = nodeId;
  }
  rec.history.push({ id: rec.current, turn: state.turn, from: oldName });
  invalidateMods(civId);
  return { oldName, newName: civ.displayName };
}

const ROSTER_BY_ID = Object.fromEntries(ROSTER.map(r => [r.id, r]));
const ROSTER_BY_RID = Object.fromEntries(ROSTER.map(r => [r.rosterId, r]));

/** A nation's active unique unit (from its current transformation node OR its later-era roster identity). */
export function nationUniqueUnit(state, civId) {
  const cur = currentNode(state, civId);
  const fromNode = cur && TRANSFORMATION_BY_ID[cur]?.uniqueUnit;
  if (cur && TRANSFORMATION_BY_ID[cur]) return fromNode || null;
  const civ = state.civilizations?.[civId];
  if (!civ) return null;
  if (civ.uniqueUnit) return civ.uniqueUnit.replaces ? civ.uniqueUnit : resolveUniqueUnit(civ.uniqueUnit);
  const r = (civ.nationId && ROSTER_BY_ID[civ.nationId]) || (civ.rosterId && ROSTER_BY_RID[civ.rosterId]);
  return r?.uniqueUnit ? resolveUniqueUnit(r.uniqueUnit) : null;
}

/** A nation's unique unit for a role (master bundle unique_unit: { name, replaces, attackPct, defensePct, terrain, terrainBonusPct, siegeBonusPct }). */
export function uniqueUnitFor(state, civId, unitId) {
  const form=activeNationalForm(state,civId),model=nationalEquipmentFor(state,civId,unitId,form);if(model)return model;
  const national=NATIONAL_EQUIPMENT[form?.id]||NATIONAL_EQUIPMENT[String(form?.rosterId||'').toLowerCase()]||[];
  const u = nationUniqueUnit(state, civId);
  if (u && u.replaces === unitId && !national.some(n=>n.replaces===unitId)) return u;
  return culturalUniqueFor(state, civId, unitId);
}
function hexToHsl(hex) {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  const s = d ? d / (1 - Math.abs(2 * l - 1)) : 0;
  const h = !d ? 0 : mx === r ? 60 * (((g - b) / d) % 6) : mx === g ? 60 * ((b - r) / d + 2) : 60 * ((r - g) / d + 4);
  return { h: Math.round((h + 360) % 360), s: Math.round(s * 100), l: Math.round(l * 100) };
}
/** Terrain Assimilation (master bundle): which starting people a territory's land belongs to. */
/* Core Build 0.36 (merge): jungle is Woodland People land, except island and seafaring jungle coasts; Coastal People keep
 * coastal lowlands plus island and maritime coasts (Japan, the British Isles, the Hanse ports, the south China coast…), so no
 * Coastal land lies inland. Sizes: Woodland 177, Coastal 167, Mountain 161, Plains 160, Desert 108, Arctic 34. */
export const COASTAL_LAND = new Set([
  '1091',   // Hawaii
  '881',   // Galápagos Islands
  '113',   // Andaman
  '1328',   // Bougainville
  '1150',   // Aru Islands
  '1162',   // Waigeo
  '1148',   // Buru
  '1147',   // Tual
  '1330',   // Mindanao
  '1332',   // Palawan
  '1335',   // Aklan
  '33',   // Singapore
  '651',   // Malabo
  '1375',   // Bioko Norte
  '164',   // Sanya
  '110',   // Kochi
  '1340',   // Fukuoka
  '1344',   // Sapporo
  '1345',   // Hiroshima
  '1350',   // Hokkaido
  '1385',   // Auckland
  '1317',   // Tasmania
  '1285',   // Launceston
  '1319',   // Morondava
  '1378',   // Mariehamn
  '1494',   // Odense
  '1275',   // Southampton
  '1477',   // Bristol
  '1471',   // Lincoln
  '1466',   // Aberystwyth
  '1462',   // Aberdeen
  '640',   // Dublin
  '1278',   // Belfast
  '713',   // Brest
  '716',   // Cherbourg
  '770',   // Nantes
  '169',   // Macau
  '170',   // Shenzhen
  '171',   // Zhanjiang
  '173',   // Fuzhou
  '176',   // Wenzhou
  '175',   // Hangzhou
  '667',   // Gdansk
  '619',   // Hamburg
  '620',   // Bremen
  '624',   // Rostock
  '1381',   // Tallinn
  '561',   // Riga
  '824',   // Pula, with Split and the Dalmatian coast
]);
export function peopleOfLand(t) {
  if (COASTAL_LAND.has(t.id)) return 'Coastal People';
  return { arctic: 'Arctic People', mountains: 'Mountain People', desert: 'Desert People', woodland: 'Woodland People', jungle: 'Woodland People' }[t.terrain] ?? (t.coastal ? 'Coastal People' : 'Plains People');
}
export function transformationEffects(state, civId) {
  const cur = currentNode(state, civId);
  if (!cur) return foundingForm(state,civId)?.effects || null;
  const now = effectsOfForm(cur), past = heritageForms(state, civId); if (!past.length) return now;
  const out = { ...now }; for (const id of past) for (const [k, v] of Object.entries(effectsOfForm(id) || {})) if (typeof v === 'number' && v) out[k] = Math.round(((out[k] || 0) + v * HERITAGE.share) * 1000) / 1000;
  return out;
}
const effectsOfForm = id => id === AI_EMPIRE.id ? AI_EMPIRE.effects : TRANSFORMATION_BY_ID[id]?.effects ?? null;
/** Heritage (30 Dec 2026): a nation that evolves takes on new strengths and keeps a part of the old: a quarter of the
 *  bonuses of each of its last two forms. Before this the old ones vanished, and an evolution could leave a nation weaker. */
export const HERITAGE = { share: 0.25, forms: 2 };
export function heritageForms(state, civId) {
  const rec = state.nationTransformations?.[civId]; if (!rec?.current) return [];
  return [...new Set([foundingForm(state,civId)?.id,...(rec.history || []).map(h => h.id)])].filter(id => id && id !== rec.current && effectsOfForm(id)).slice(-HERITAGE.forms);
}
