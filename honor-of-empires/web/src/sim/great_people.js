import { legendFor, legendById, legendKey, legendEraEligible, eligibleLegends, legendCandidate } from '../data/legend_catalog.js';
import { assignPortrait, migratePortraits, choosePortrait } from '../data/portrait_library.js';
import { personAttributes, attributeFactor, seatAttribute } from './person_attributes.js';
/**
 * R02 — Great People: talent pool, unified cap, careers, culture names and automation (Claude, 5 Dec 2026).
 *
 * Two numbers, kept apart on purpose (CEO, 5 Dec):
 *  - The TALENT POOL is the list of candidates a nation can choose from. It grows from population, education,
 *    temples, institutions and technology toward an era target (20 Ancient ... 200 Future, GP_BALANCE.poolTargets).
 *  - The people IN SERVICE are tied to real posts: the ruler, unlocked council seats, governors, generals,
 *    junior commanders, clergy posts and a small reserve. canGainGreatPerson() is the one cap used by natural rise,
 *    Seek Great Person and battlefield promotion.
 *
 * State (all optional, so older saves load and are topped up on their next turn):
 *  state.talent[civId] = { pool: [serial...], next, acc, legends: { serial: name }, seeded: true }
 *  gp.careerXp, gp.tier (1..5), gp.track         — careers (gp.xp stays the military commander XP it already was)
 *  state.gpLegacy[civId] = [{ name, trait, tier, historical, turn }] — notable people who passed into history
 *  civ.gpAutomation = true                        — the player lets the court fill vacant posts each turn
 *
 * Candidates are compact: an ordinary candidate is just a serial number, and everything about them (name, trait,
 * starting tier) is derived from the campaign seed. Only legendary candidates store their name.
 */
import { GP_BALANCE, TRACK_OF_TRAIT, PREFERRED_POST, CAREER_TRACKS, CULTURE_RANKS, CULTURE_NAMES, eraBand, historicalTraitFor } from '../data/great_people.js';
import { generatedPersonIdentity } from '../data/person_identity.js';
import { CULTURE_BY_ID, GREAT_PERSON_TRAITS, TRAIT_BY_ID } from '../data/cultures.js';
import { ERA_BY_ID } from '../data/rules.js';
import { campaignOf } from '../data/active_map.js';
import { ISLES_CAPTAINS } from '../data/isles_campaign.js';
import { TRANSFORMATION_BY_ID } from '../data/transformations.js';
import { COUNCIL_SEATS } from '../data/council.js';
import { isSeatUnlocked, ensureCouncil, councilEffects } from './council.js';
import { unlockedGovernmentSeats } from './government_councils.js';
import { maxJuniorCommanders, assignJuniorCommander } from './command_structure.js';
import { terr } from './world.js';
import { clergyLadder } from './religion.js';

/* ---------- deterministic helpers ---------- */
function h32(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  h ^= h >>> 15; h = Math.imul(h, 2246822519) >>> 0; h ^= h >>> 13;
  return h >>> 0;
}
const pickH = (arr, h) => arr[h % arr.length];
const unit = (h) => (h % 100000) / 100000;

/* A batch index for the once-a-turn pass over every nation (see withGreatPeopleIndex). Outside a batch, plain scans. */
let BATCH = null;
const aliveOf = (state, civId) => (BATCH?.state === state ? (BATCH.gp.get(civId) || []) : Object.values(state.greatPeople || {})).filter(g => g.civId === civId && g.alive);
const ownedTerritories = (state, civId) => BATCH?.state === state ? (BATCH.terr.get(civId) || []).filter(t => t.owner === civId) : Object.values(state.territories || {}).filter(t => t.owner === civId);
/** Run fn with per-nation lists built once. People recruited inside the batch are added to the index as they appear. */
export function withGreatPeopleIndex(state, fn) {
  const gp = new Map(), terr = new Map();
  for (const g of Object.values(state.greatPeople || {})) { if (!gp.has(g.civId)) gp.set(g.civId, []); gp.get(g.civId).push(g); }
  for (const t of Object.values(state.territories || {})) if (t.owner) { if (!terr.has(t.owner)) terr.set(t.owner, []); terr.get(t.owner).push(t); }
  const prev = BATCH; BATCH = { state, gp, terr };
  try { return fn(); } finally { BATCH = prev; }
}
const knowsTech = (state, civId, id) => !!state.research?.[civId]?.known?.includes(id);
const eraIdOf = (state, civId) => state.civilizations?.[civId]?.eraId || 'ancient';

/** Whose names this nation's people carry (data/nation_names.js). */
export const nationOf = (state, civId) => { const c = state.civilizations?.[civId]; return c ? { civ: c, country: terr(c.capitalId)?.country } : null; };
export function cultureOfGpCiv(state, civId) {
  const c = state.civilizations?.[civId];
  const capT = c?.capitalId ? terr(c.capitalId) : null;
  return CULTURE_BY_ID[c?.cultureId] ?? CULTURE_BY_ID[capT?.cultureId] ?? CULTURE_BY_ID[state.territories?.[c?.capitalId]?.cultureId] ?? CULTURE_BY_ID.oceanian;
}

const cityCount = (state, civId) => ownedTerritories(state, civId).filter(t => state.cities?.[t.id] && !state.cities[t.id].ruins).length;
/** People in reserve beyond the posts: a large nation keeps more of them ready. */
export const reserveSlots = (state, civId) => GP_BALANCE.reserveSlots + Math.floor(cityCount(state, civId) / GP_BALANCE.reservePerCities);

/* ---------- pool size and growth ---------- */
export function poolTarget(state, civId) {
  const era = eraIdOf(state, civId);
  const minimum = candidateSupplyFloor(state,civId);
  if (!state.civilizations?.[civId]?.isPlayer) return Math.max(minimum, GP_BALANCE.poolTargets[era] ?? GP_BALANCE.poolTargets.ancient);
  const extra = Math.max(0, cityCount(state, civId) - GP_BALANCE.poolFreeCities) * GP_BALANCE.poolPerCity;
  return Math.max(minimum,(GP_BALANCE.playerPoolTargets[era] ?? GP_BALANCE.playerPoolTargets.ancient) + Math.min(GP_BALANCE.poolCityMax, extra));
}

const SCHOOL = /library|university|academy|school|college|laborator|research|institute|observatory|museum|archive/;
const SHRINE = /temple|monastery|cathedral|shrine|mosque|church|abbey|pagoda|sanctuary|ziggurat/;
/** Talent sources: what makes candidates appear. Returned as a breakdown so the UI can explain the rate. */
export function talentSources(state, civId) {
  const terrs = ownedTerritories(state, civId);
  let pop = 0, schools = 0, shrines = 0, cities = 0;
  for (const t of terrs) {
    pop += t.pop || 0;
    const c = state.cities?.[t.id];
    if (!c || c.ruins) continue;
    cities++;
    for (const b of c.buildings || []) { if (SCHOOL.test(b)) schools++; else if (SHRINE.test(b)) shrines++; }
  }
  const known = state.research?.[civId]?.known?.length || 0;
  const laws = (state.lawsAndDecisions?.[civId]?.laws || []).length;
  const rows = [
    { id: 'base', label: 'Court and households', value: 0.3 },
    { id: 'population', label: 'Population', value: Math.min(1.5, pop / 150) },
    { id: 'cities', label: 'Cities', value: Math.min(0.8, cities * 0.04) },
    { id: 'education', label: 'Libraries, schools, universities', value: Math.min(1.5, schools * 0.15) },
    { id: 'temples', label: 'Temples and monasteries', value: Math.min(0.8, shrines * 0.1) },
    { id: 'knowledge', label: 'Technologies known', value: Math.min(1.2, known * 0.012) },
    { id: 'institutions', label: 'Laws and institutions', value: Math.min(0.5, laws * 0.05) },
  ];
  const councilTalent = councilEffects(state, civId).gpTalent || 0;
  if (councilTalent) rows.push({ id: 'council', label: 'Council patronage', value: councilTalent });
  if (knowsTech(state, civId, 'philosophy')) rows.push({ id: 'philosophy', label: 'Philosophy', value: 0.3 });
  if (knowsTech(state, civId, 'printing_press') || knowsTech(state, civId, 'printing')) rows.push({ id: 'printing', label: 'Printing', value: 0.3 });
  if (state.civilizations?.[civId]?.isPlayer) { // word gets around while there are few to choose from
    const room = poolTarget(state, civId) - (state.talent?.[civId]?.pool?.length || 0);
    if (room > 0) rows.push({ id: 'room', label: 'Room for new names', value: Math.min(4, room / 10) });
  }
  const total = rows.reduce((a, r) => a + r.value, 0);
  return { rows, total: Math.round(total * 100) / 100 };
}

export function talentOf(state, civId) {
  state.talent ??= {};
  const t = state.talent[civId] ??= { pool: [], next: 1, acc: 0, legends: {} };
  t.pool ??= []; t.legends ??= {}; t.next ??= Math.max(0,...t.pool)+1; t.acc ??= 0;
  return t;
}

const ISLES_CAPTAIN_NAMES = new Set(Object.values(ISLES_CAPTAINS).flat()); // they serve from the first day and are never found by chance
/** Names already in use anywhere (living or remembered), so a legend is never duplicated. */
function usedNames(state) {
  if (BATCH?.state === state && BATCH.used) return BATCH.used;
  const used=new Set();
  for(const g of Object.values(state.greatPeople||{}))if(g.historical)used.add(legendKey(g.portraitName||g.name));
  for(const t of Object.values(state.talent||{}))for(const n of Object.values(t.legends||{}))used.add(legendKey(n));
  for(const list of Object.values(state.gpLegacy||{}))for(const g of list)if(g.historical)used.add(legendKey(g.name));
  state.recruitedLegendIds??={};
  for(const id of Object.keys(state.recruitedLegendIds)){const g=legendById(id);if(g)used.add(legendKey(g.name));}
  if(BATCH?.state===state)BATCH.used=used;
  return used;
}
function pruneLegends(state,civId) {
 const T=talentOf(state,civId);
 for(const [serial,name] of Object.entries(T.legends)){
   const row=legendFor(name);
   if(!T.pool.includes(Number(serial))||!legendEraEligible(row,eraIdOf(state,civId))||state.recruitedLegendIds?.[row?.id]){delete T.legends[serial];continue;}
   T.legends[serial]=row.name;
 }
}
function addCandidate(state,civId,used,ordinary=false,basicOnly=false){
 const T=talentOf(state,civId),seed=state.meta?.seed??0;
 let serial=T.next++,h=h32(`cand:${seed}:${civId}:${serial}`);
 // Emergency supply is consistently ordinary Tier I, not a repeatable legendary roll.
 while(basicOnly&&unit(h32(`k:${h}`))<0.35){serial=T.next++;h=h32(`cand:${seed}:${civId}:${serial}`);}
 if(!ordinary&&unit(h)<GP_BALANCE.legendaryChance){
  const civ=state.civilizations[civId],culture=cultureOfGpCiv(state,civId);
  const node=TRANSFORMATION_BY_ID[state.nationTransformations?.[civId]?.current];
  const {roster,local}=eligibleLegends({era:eraIdOf(state,civId),cultureId:culture?.id,
   nationNames:[node?.name,node?.rosterName,civ?.displayName],rosterNames:node?.greatPeople||[],used});
  const isles=campaignOf(state)==='isles',src=isles?roster.filter(r=>!ISLES_CAPTAIN_NAMES.has(r.name)):roster.length&&unit(h32(`r:${h}`))<GP_BALANCE.rosterLegendaryShare?roster:local.length?local:roster;
  if(src.length){const row=pickH(src,h32(`n:${h}`));T.legends[serial]=row.name;used.add(legendKey(row.name));}
 }
 T.pool.push(serial);return serial;
}

/** Supply is based on ALL authorized posts, even when already staffed. No artificial
 * influence gate, and replenishment cannot roll historical legends. Serial IDs remain monotonic. */
export const candidateSupplyFloor=(state,civId)=>activePeopleCap(state,civId)+GP_BALANCE.candidateBuffer;
export function ensureTalentSupply(state,civId){
 const civ=state.civilizations?.[civId];if(!civ?.alive||civ.isTribe)return 0;
 const T=talentOf(state,civId),target=candidateSupplyFloor(state,civId);
 T.next=Math.max(T.next,1+T.pool.reduce((max,s)=>Math.max(max,s),0));
 let added=0;while(T.pool.length<target){addCandidate(state,civId,null,true,true);added++;}
 // Imported pools must still have at least 20 free ordinary choices. Count
 // only rolls guaranteed free at maximum schooling, without generating names.
 const seed=state.meta?.seed??0,buffer=GP_BALANCE.candidateBuffer;let free=0;
 for(const serial of T.pool){if(!T.legends[serial]&&unit(h32('k:'+h32('cand:'+seed+':'+civId+':'+serial)))>=.05)free++;if(free>=buffer)break;}
 while(free<buffer){addCandidate(state,civId,null,true,true);free++;added++;}
 return added;
}
/** Grow the pool by this turn's talent rate; a full pool slowly refreshes (the longest-waiting ordinary candidate moves on). */
export function growTalent(state, civId, years = 1) {
  const T = talentOf(state, civId);
  pruneLegends(state,civId);
  ensureTalentSupply(state,civId);
  const target = poolTarget(state, civId);
  T.acc += talentSources(state, civId).total * Math.max(0.25, Math.min(2, years / 5));
  const used = usedNames(state);
  const added = [];
  while (T.acc >= 1) {
    T.acc -= 1;
    if (T.pool.length >= target) {
      const i = T.pool.findIndex(s => !T.legends[s]);
      if (i < 0) break;
      T.pool.splice(i, 1);
    }
    added.push(addCandidate(state, civId, used));
  }
  while (T.pool.length > target) { // era caps never shrink a pool by force except after a downgrade (loaded saves)
    const i = T.pool.findIndex(s => !T.legends[s]); if (i < 0) break; T.pool.splice(i, 1);
  }
  return added;
}

/* ---------- candidates ---------- */
const TRAIT_IDS = GREAT_PERSON_TRAITS.map(t => t.id);
function generatedTrait(state, civId, h) {
  // weight toward what the nation's era actually needs: clergy and builders early, scholars and industry later
  const idx = ERA_BY_ID[eraIdOf(state, civId)]?.index ?? 0;
  const weights = TRAIT_IDS.map(id => {
    let w = 1;
    if (id === 'cleric') w = idx <= 3 ? 1.6 : 1.1;
    if (id === 'industrialist' || id === 'visionary') w = idx >= 5 ? 1.4 : 0.5;
    if (id === 'horselord') w = idx >= 6 ? 0.3 : 1;
    if (id === 'admiral') w = state.civilizations?.[civId]?.people === 'Coastal People' ? 1.5 : 0.8;
    return w;
  });
  const sum = weights.reduce((a, b) => a + b, 0);
  let x = unit(h) * sum;
  for (let i = 0; i < weights.length; i++) { x -= weights[i]; if (x <= 0) return TRAIT_IDS[i]; }
  return TRAIT_IDS[TRAIT_IDS.length - 1];
}

/** Culture-correct generated name from curated lists (data/great_people.js). */
export function generatedNameFor(cultureId, h) { return generatedPersonIdentity(cultureId,h).name; }

/** A candidate as the player sees it. Ordinary candidates are derived from the seed; legends carry their stored name. */
export function candidateOf(state, civId, serial, sources = null) {
  const T = state.talent?.[civId];
  const seed = state.meta?.seed ?? 0;
  const h = h32(`cand:${seed}:${civId}:${serial}`);
  const legend = T?.legends?.[serial];
  const culture = cultureOfGpCiv(state, civId);
  if(legend){const row=legendFor(legend);if(legendEraEligible(row,eraIdOf(state,civId))&&!state.recruitedLegendIds?.[row?.id])return legendCandidate(row,serial);}
  const trait = generatedTrait(state, civId, h32(`t:${h}`));
  const schooling = Math.min(0.5, (sources ?? talentSources(state, civId)).rows.find(r => r.id === 'education')?.value / 3 || 0);
  const roll=unit(h32(`k:${h}`));
  // Most generated names are weak Tier I; improved schools can develop a
  // small exceptional Tier III/IV share. Historical Tier V remains rare.
  const tier=roll<0.004+schooling*0.012?4:roll<0.025+schooling*0.05?3:roll<0.22+schooling*0.26?2:1;
  return { serial, ...generatedPersonIdentity(culture.id, h32(`nm:${h}`), null, nationOf(state, civId)), trait, tier, portraitSeed: h32(`portrait:${seed}:${civId}:${serial}`), historical: false, track: TRACK_OF_TRAIT[trait] };
}

export function listCandidates(state, civId) {
  const sources = talentSources(state, civId);
  return (state.talent?.[civId]?.pool || []).map(serial => candidateOf(state, civId, serial, sources));
}

/* ---------- posts and the one cap ---------- */
/** Real posts a nation can fill. The number of people in service is tied to these (CEO, 5 Dec). */
export function postsOf(state, civId) {
  const civ = state.civilizations?.[civId];
  if (!civ) return { total: 0, rows: [] };
  const seats = COUNCIL_SEATS.filter(seat => isSeatUnlocked(state, civId, seat)).length + unlockedGovernmentSeats(state, civId).length;
  const cities = cityCount(state, civId);
  const armies = Object.values(state.armies || {}).filter(a => a.owner === civId).length;
  const juniors = armies * maxJuniorCommanders(state, civId);
  const fronts=Object.values(state.fronts||{}).filter(f=>f.owner===civId).length;
  const clergy = clergyPosts(state, civId);
  const rows = [
    { id: 'leader', label: 'Ruler\'s chief adviser', value: 1 },
    { id: 'council', label: 'Council seats', value: seats },
    { id: 'governors', label: 'Governorships', value: cities },
    { id: 'generals', label: 'Army and fleet commands', value: armies },
    { id: 'juniors', label: 'Junior commands', value: juniors },
    { id: 'fronts', label: 'Army group commands', value: fronts },
    { id: 'clergy', label: 'Clergy posts', value: clergy },
    { id: 'reserve', label: 'Reserve', value: reserveSlots(state, civId) },
  ];
  return { total: rows.reduce((a, r) => a + r.value, 0), rows };
}

/** Clergy posts: one per two temples (or similar), more with a state faith; R07 adds missionary and head-of-faith offices. */
export function clergyPosts(state, civId) {
  let shrines = 0;
  for (const t of ownedTerritories(state, civId)) for (const b of state.cities?.[t.id]?.buildings || []) if (SHRINE.test(b)) shrines++;
  const civ = state.civilizations?.[civId];
  return Math.min(12, Math.floor(shrines / 2) + (civ?.faith ? 1 : 0) + Math.round(councilEffects(state, civId).clergyPosts || 0) + (state.clergyExtraPosts?.[civId] || 0));
}

export function activePeopleCap(state, civId) { return Math.max(state.civilizations?.[civId]?.isPlayer?13:GP_BALANCE.startingPeople[0], postsOf(state, civId).total); }

/** The single cap used by natural rise, Seek Great Person and battlefield promotion. */
export function canGainGreatPerson(state, civId, alreadyCalled = 0) {
  return aliveOf(state, civId).length + alreadyCalled < activePeopleCap(state, civId);
}

/* ---------- careers ---------- */
export function careerTier(gp) {
  if (!gp) return 1;
  const xp = gp.careerXp || 0;
  let tier = 1;
  GP_BALANCE.tierXp.forEach((need, i) => { if (xp >= need) tier = i + 1; });
  return Math.max(tier, gp.tier || 1);
}
export function tierMultiplier(gp) { return 1 + (careerTier(gp) - 1) * GP_BALANCE.tierEffect; }

export function trackOf(gp) { return gp?.track || TRACK_OF_TRAIT[gp?.trait] || 'civil'; }

/** Rank title by track, tier, era band and culture (e.g. a Roman Legate, a Mongol Tumen Leader, a medieval Bishop). */
export function careerRankTitle(state, gp) {
  const track = trackOf(gp);
  const civ = state.civilizations?.[gp.civId];
  const band = eraBand(civ?.eraId);
  const culture = cultureOfGpCiv(state, gp.civId)?.id;
  if (track === 'clergy' && civ?.faith) return clergyLadder(civ.faith)[careerTier(gp) - 1]; // R07: each faith its own ranks
  const ladder = CULTURE_RANKS[culture]?.[track]?.[band] || CAREER_TRACKS[track]?.ranks?.[band] || CAREER_TRACKS.civil.ranks[band];
  return ladder[careerTier(gp) - 1];
}

/** Next tier progress for the UI. */
export function careerProgress(gp) {
  const tier = careerTier(gp), xp = gp.careerXp || 0;
  const next = GP_BALANCE.tierXp[tier];
  return { tier, xp: Math.floor(xp), next: next ?? null, max: tier >= 5 };
}

function postMatches(gp) {
  const want = PREFERRED_POST[gp.trait];
  if (!want) return false;
  if (want === 'clergy') return gp.role === 'clergy' || (gp.role === 'council' && /steward|diplomacy/.test(gp.assignment || '')) || gp.role === 'governor';
  return gp.role === want || (want === 'council' && gp.role === 'leader');
}

/** One turn of service: experience, tier-ups (which lengthen service), and news for the player's notable promotions. */
export function careerTick(state, pushNews) {
  migratePortraits(state);
  for (const gp of Object.values(state.greatPeople || {})) {
    if (!gp.alive) continue;
    const before = careerTier(gp);
    const serving = gp.role && gp.role !== 'none';
    gp.careerXp = (gp.careerXp || 0) + (serving ? (GP_BALANCE.xpPerTurn + (postMatches(gp) ? GP_BALANCE.xpTraitMatch : 0))*(0.7+personAttributes(gp).education*0.006) : GP_BALANCE.xpReserve);
    // battlefield experience counts toward a military career too
    if ((gp.role === 'general' || gp.role === 'junior_commander' || gp.role==='front_commander') && gp.xp) gp.careerXp = Math.max(gp.careerXp, gp.xp * 6);
    const after = careerTier(gp);
    if (after > before) {
      gp.tier = after;
      gp.lifespanTurns = (gp.lifespanTurns || 20) + GP_BALANCE.tierLifespan * (after - before);
      if (state.civilizations?.[gp.civId]?.isPlayer && after >= 3 && pushNews) pushNews({ kind: 'greatperson', text: `${gp.name} rises to ${careerRankTitle(state, gp)} (career tier ${after}).`, civIds: [gp.civId], importance: after >= 4 ? 2 : 1 });
    }
  }
}

/* ---------- recruiting ---------- */
/** Every person already in service makes the next one dearer, up to a limit, so a large nation can still fill its posts. */
// Tier I/II ordinary candidates have no influence fee. No headcount surcharge.
export const candidateFee=c=>!c?0:c.historical?GP_BALANCE.recruitLegendary:GP_BALANCE.recruitTierCosts[Math.max(1,Math.min(5,c.tier||1))];
export function recruitCost(state,civId,serial=null,baseOnly=false){
 if(baseOnly)return 0;
 const c=serial!=null?candidateOf(state,civId,serial):bestCandidate(state,civId,Math.max(0,state.resources?.[civId]?.influence||0));
 return candidateFee(c);
}

/** Which post is most in need of someone, and which traits fit it. */
export function neededTraits(state, civId) {
  const civ = state.civilizations[civId];
  const need = [];
  if (!civ.leaderGpId || !state.greatPeople?.[civ.leaderGpId]?.alive) need.push('administrator', 'unifier', 'diplomat');
  const council = state.councils?.[civId] || {};
  for (const seat of [...COUNCIL_SEATS.filter(seat => isSeatUnlocked(state, civId, seat)), ...unlockedGovernmentSeats(state, civId)]) if (!council[seat.id]) need.push(...(seat.preferredTraits || []));
  if (Object.values(state.armies || {}).some(a => a.owner === civId && !state.greatPeople?.[a.generalId]?.alive)) need.push('tactician', 'defender', 'conqueror');
  if (clergyPosts(state, civId) > aliveOf(state, civId).filter(g => g.role === 'clergy').length) need.push('cleric');
  need.push('administrator', 'builder', 'merchant');
  return need;
}

export function bestCandidate(state, civId, budget = Infinity) {
  const list = listCandidates(state, civId).filter(c => candidateFee(c) <= budget);
  if (!list.length) return null;
  const need = neededTraits(state, civId);
  const score = (c) => (c.historical ? 100 : 0) + c.tier * 10 + Math.max(0, 8 - (need.indexOf(c.trait) < 0 ? 9 : need.indexOf(c.trait)));
  return list.slice().sort((a, b) => score(b) - score(a) || a.serial - b.serial)[0];
}

/** Turn a candidate into a serving Great Person (no cost is charged here: orders and the AI pay before calling). */
export function recruitCandidate(state, civId, serial = null, { court = false } = {}) {
  const T = talentOf(state, civId);
  pruneLegends(state,civId);
  if(serial!=null&&!T.pool.includes(serial))return null;
  if(!canGainGreatPerson(state,civId))return null;
  const c = serial != null ? candidateOf(state, civId, serial) : bestCandidate(state, civId);
  if (!c) return null;
  if(c.historical&&state.recruitedLegendIds?.[c.legendId])return null;
  T.pool = T.pool.filter(s => s !== c.serial);
  delete T.legends[c.serial];
  state.meta.nextIds ??= {};
  let n = Number(state.meta.nextIds.gp) || 1;
  while (state.greatPeople[`gp-${String(n).padStart(4, '0')}`]) n++;
  state.meta.nextIds.gp = n + 1;
  const id = `gp-${String(n).padStart(4, '0')}`;
  const lifeH = h32(`life:${state.meta?.seed ?? 0}:${civId}:${c.serial}`);
  if (!c.historical) { // no two living people of one nation share a generated name
    const taken = new Set(aliveOf(state, civId).map(g => g.name));
    const ends = name => { const w = name.split(' '); return [w[0], w.at(-1)]; }, met = new Set([...taken].flatMap(ends));
    const clash = name => taken.has(name) || (court && ends(name).some(x => met.has(x))); // the first court: no three Anthonys
    for (let k = 1; clash(c.name) && k < (court ? 16 : 8); k++) { const o = generatedPersonIdentity(cultureOfGpCiv(state, civId).id, h32(`nm${k}:${lifeH}`),c.portraitPresentation, nationOf(state, civId)); c.name = o.name; c.folk = o.folk; }
  }
  const gp = {
    id, civId, cultureId: c.cultureId||cultureOfGpCiv(state,civId).id, portraitEra: c.portraitEra||state.civilizations[civId].eraId, portraitName:c.name, ...(c.legendId?{legendId:c.legendId,portraitCultureGroup:c.portraitCultureGroup}:{}), ...(c.portraitPresentation?{portraitPresentation:c.portraitPresentation}:{}), ...(c.folk?{folk:c.folk}:{}), name: c.name, trait: c.trait, historical: !!c.historical, role: 'none', assignment: null, alive: true,
    born: state.turn + 1, turnsServed: 0, lifespanTurns: 22 + (lifeH % 14) + (c.historical ? 8 : 0),
    track: TRACK_OF_TRAIT[c.trait], tier: c.tier, careerXp: GP_BALANCE.tierXp[c.tier - 1] || 0,
  };
  gp.portraitSeed=h32(`portrait:${state.meta?.seed??0}:${civId}:${c.serial}`);
  assignPortrait(gp,state.civilizations[civId],aliveOf(state,civId));
  if(gp.legendId){state.recruitedLegendIds??={};state.recruitedLegendIds[gp.legendId]=true;}
  state.greatPeople[id] = gp;
  if (BATCH?.state === state) { if (!BATCH.gp.has(civId)) BATCH.gp.set(civId, []); BATCH.gp.get(civId).push(gp); }
  if(T.seeded&&!court)ensureTalentSupply(state,civId);
  return gp;
}

/* ---------- appointment and automation ---------- */
function clearRole(state, gp) {
  if(gp.role==='front_commander'&&state.fronts?.[gp.assignment]?.commanderId===gp.id)delete state.fronts[gp.assignment].commanderId;
  if(gp.role==='junior_commander'){const a=state.armies?.[gp.assignment];if(a)a.juniorIds=(a.juniorIds||[]).filter(id=>id!==gp.id);}
  if (gp.role === 'governor' && state.territories?.[gp.assignment]?.governorId === gp.id) state.territories[gp.assignment].governorId = null;
  if (gp.role === 'general' && state.armies?.[gp.assignment]?.generalId === gp.id) state.armies[gp.assignment].generalId = null;
  if (gp.role === 'leader' && state.civilizations?.[gp.civId]?.leaderGpId === gp.id) state.civilizations[gp.civId].leaderGpId = null;
  if (gp.role === 'council') { const c = state.councils?.[gp.civId]; if (c && c[gp.assignment] === gp.id) delete c[gp.assignment]; }
  gp.role = 'none'; gp.assignment = null;
}

/** The ability a post asks for, and the traits that suit it. */
export function postNeeds(state, civId, kind, id = null) {
  if (kind === 'council') {
    const seat = [...COUNCIL_SEATS, ...unlockedGovernmentSeats(state, civId)].find(s => s.id === id);
    return { key: seatAttribute(seat), traits: seat?.preferredTraits || [] };
  }
  if (['general','junior_commander','front_commander'].includes(kind)) return { key: 'military', traits: Object.keys(PREFERRED_POST).filter(t => PREFERRED_POST[t] === 'general') };
  if (kind === 'clergy') return { key: 'faith', traits: ['cleric', 'zealot'] };
  if (kind === 'leader') return { key: 'statecraft', traits: ['administrator', 'unifier', 'diplomat'] };
  return { key: 'statecraft', traits: ['administrator', 'builder', 'merchant', 'agrarian', 'engineer', 'industrialist', 'unifier'] };
}
/** How well one person (or candidate) suits a post: the ability it asks for, a suitable trait, and their career. */
export function postFit(person, needs) {
  return personAttributes(person)[needs.key] + (needs.traits.includes(person.trait) ? 20 : 0) + (careerTier(person) - 1) * 4;
}
export const byFit = needs => (a, b) => postFit(b, needs) - postFit(a, needs) || String(a.id ?? a.serial).localeCompare(String(b.id ?? b.serial));

/** Cities without a governor, the most populous first. */
export const openGovernorships = (state, civId) => ownedTerritories(state, civId)
  .filter(t => !state.greatPeople?.[t.governorId]?.alive && state.cities?.[t.id] && !state.cities[t.id].ruins).sort((a, b) => (b.pop || 0) - (a.pop || 0) || String(a.id).localeCompare(String(b.id)));

/** The leader's choice of governors (civ.leaderPicksGovernors): free people go to the cities, the best to the largest. Nobody is moved. */
export function appointGovernors(state, civId) {
  const needs = postNeeds(state, civId, 'governor');
  const free = aliveOf(state, civId).filter(g => !g.role || g.role === 'none').sort(byFit(needs));
  const made = [];
  for (const t of openGovernorships(state, civId)) {
    const g = free.shift(); if (!g) break;
    g.role = 'governor'; g.assignment = t.id; t.governorId = g.id; made.push([g, t]);
  }
  return made;
}

/** Fill vacant posts with unassigned people, best fit first. Used for the AI every turn and for the player when automation is on. */
export function autoAppoint(state, civId) {
  const civ = state.civilizations?.[civId];
  if (!civ?.alive) return 0;
  let free = aliveOf(state, civId).filter(g => !g.role || g.role === 'none');
  if (!free.length) return 0;
  let made = 0;
  const take = (pred, sortKey) => {
    const cands = free.filter(pred).sort(sortKey || ((a, b) => careerTier(b) - careerTier(a)));
    const g = cands[0]; if (g) free = free.filter(x => x !== g);
    return g;
  };
  const prefer = (traits) => (g) => traits.includes(g.trait);
  // ruler's chief adviser
  if (!civ.leaderGpId || !state.greatPeople?.[civ.leaderGpId]?.alive) {
    const g = take(prefer(['administrator', 'unifier', 'diplomat', 'philosopher'])) || take(() => true);
    if (g) { g.role = 'leader'; g.assignment = civ.id; civ.leaderGpId = g.id; made++; }
  }
  // council seats
  const council = ensureCouncil(state, civId);
  const governmentSeats = unlockedGovernmentSeats(state, civId);
  for (const seat of [...governmentSeats, ...COUNCIL_SEATS.filter(seat => isSeatUnlocked(state, civId, seat))]) {
    if (!free.length) break;
    if (council[seat.id] && state.greatPeople?.[council[seat.id]]?.alive) continue;
    const g = take(prefer(seat.preferredTraits || [])) || take(() => true,byFit(postNeeds(state,civId,'council',seat.id)));
    if (g) { council[seat.id] = g.id; g.role = 'council'; g.assignment = seat.id; made++; }
  }
  // generals for the largest armies without one
  const armies = Object.values(state.armies || {}).filter(a => a.owner === civId && !a.generalId)
    .sort((a, b) => Object.values(b.units || {}).reduce((x, y) => x + y, 0) - Object.values(a.units || {}).reduce((x, y) => x + y, 0));
  for (const a of armies) {
    const g = take(prefer(['tactician', 'defender', 'conqueror', 'horselord', 'admiral', 'zealot'])) || take(()=>true,byFit(postNeeds(state,civId,'general',a.id)));
    if (!g) break;
    g.role = 'general'; g.assignment = a.id; a.generalId = g.id; made++;
  }
  // clergy posts
  let clergyOpen = clergyPosts(state, civId) - aliveOf(state, civId).filter(g => g.role === 'clergy').length;
  while (clergyOpen-- > 0) {
    const g = take(prefer(['cleric', 'zealot'])) || take(()=>true,byFit(postNeeds(state,civId,'clergy'))); if (!g) break;
    g.role = 'clergy'; g.assignment = civ.capitalId || null; made++;
  }
  // governors for the most populous territories
  const terrs = ownedTerritories(state, civId).filter(t => !state.greatPeople?.[t.governorId]?.alive && state.cities?.[t.id] && !state.cities[t.id].ruins).sort((a, b) => (b.pop || 0) - (a.pop || 0));
  for (const t of terrs) {
    if (!free.length) break;
    const g = take(prefer(['administrator', 'builder', 'merchant', 'agrarian', 'engineer', 'industrialist', 'unifier', 'zealot', 'scholar', 'philosopher', 'visionary', 'spymaster', 'diplomat', 'cleric'])) || take(() => true);
    if (!g) break;
    g.role = 'governor'; g.assignment = t.id; t.governorId = g.id; made++;
  }
  // Staff every available command without moving people already in office.
  const military=postNeeds(state,civId,'general');
  for(const f of Object.values(state.fronts||{}).filter(f=>f.owner===civId&&!state.greatPeople?.[f.commanderId]?.alive)){
    const g=take(()=>true,byFit(military));if(!g)break;
    f.commanderId=g.id;g.role='front_commander';g.assignment=f.id;made++;
  }
  const jrCap=maxJuniorCommanders(state,civId);
  if(jrCap)for(const a of Object.values(state.armies||{}).filter(a=>a.owner===civId)){
    const occupied=new Set((a.juniorIds||[]).filter(id=>state.greatPeople?.[id]?.alive&&state.greatPeople[id].assignment===a.id&&state.greatPeople[id].role==='junior_commander'));
    for(let i=occupied.size;i<jrCap;i++){
      const g=take(()=>true,byFit(military));if(!g)break;
      if(assignJuniorCommander(state,civId,a.id,g.id).ok)made++;
    }
  }
  return made;
}

/** Start every nation with a useful handful of basic people and a waiting pool. Safe to call every turn (runs once per nation). */
export function seedStartingPeople(state, civId, { assign = true } = {}) {
  const civ = state.civilizations?.[civId];
  if (!civ?.alive || civ.isTribe) return 0;
  const T = talentOf(state, civId);
  if (T.seeded) { ensureTalentSupply(state,civId); return 0; }
  T.seeded = true;
  state.greatPeople ??= {};
  const used = usedNames(state);
  pruneLegends(state,civId);
  const poolTarget=civ.isPlayer?Math.max(GP_BALANCE.playerStartingPool,Math.round((GP_BALANCE.playerPoolTargets[civ.eraId]||0)/2)):GP_BALANCE.startingPool;
  while (T.pool.length < poolTarget) addCandidate(state, civId, used);
  const [lo, hi] = civ.isPlayer?[8,10]:GP_BALANCE.startingPeople;
  const want = lo + (h32(`start:${state.meta?.seed ?? 0}:${civId}`) % (hi - lo + 1));
  // a basic court: an administrator, a commander, a cleric, a scholar and a builder or merchant, then the best of the rest
  const roles = ['administrator', 'tactician', 'cleric', 'scholar', 'builder', 'merchant', 'defender', 'diplomat'];
  let made = 0, i = 0;
  // the War for the Isles opens with the captains of its own story
  if (campaignOf(state) === 'isles') for (const name of ISLES_CAPTAINS[civ.historicalRealmId] || []) {
    const waiting = T.pool.find(sr => T.legends[sr] === name);
    const serial = waiting ?? addCandidate(state, civId, used, true);
    if (waiting == null) { T.legends[serial] = name; used.add(legendKey(name)); }
    if (recruitCandidate(state, civId, serial, { court: true })) made++;
  }
  while (aliveOf(state, civId).length < want && made < hi) {
    const role = roles[i++ % roles.length];
    // starting people are basic, never ready-made legends: draw an ordinary candidate (adding one if needed)
    let serial = T.pool.find(sr => !T.legends[sr]);
    if (serial == null) serial = addCandidate(state, civId, used, true);
    if (T.legends[serial]) break;
    const gp = recruitCandidate(state, civId, serial, { court: true });
    if (!gp) break;
    gp.trait = role; gp.track = TRACK_OF_TRAIT[role]; gp.tier = 1; gp.careerXp = 0;
    made++;
  }
  while (T.pool.length < poolTarget) addCandidate(state, civId, used);
  if (assign) autoAppoint(state, civId);
  ensureTalentSupply(state,civId);
  return made;
}

/** Remember notable people when they pass (for a Hall of Heroes / Chronicle legacy display, R12). */
export function recordLegacy(state, gp) {
  if (!gp || !(gp.historical || careerTier(gp) >= 4 || (gp.stats?.wins || 0) >= 5)) return;
  state.gpLegacy ??= {};
  const list = state.gpLegacy[gp.civId] ??= [];
  list.push({ id: gp.id, portraitId:gp.portraitId, legendId:gp.legendId, portraitName:gp.portraitName, portraitEra:gp.portraitEra, portraitPresentation:gp.portraitPresentation, portraitCultureGroup:gp.portraitCultureGroup, served: gp.turnsServed || 0, role: gp.role, name: gp.name, trait: gp.trait, tier: careerTier(gp), historical: !!gp.historical, turn: state.turn, wins: gp.stats?.wins || 0 });
  if (list.length > 60) list.splice(0, list.length - 60);
}

/** Retire someone from their post when they die or leave service. */
export function releaseFromPost(state, gp) { clearRole(state, gp); }

/** Scaled trait effects for a person in a post: higher career tiers make the same trait count for more. */
export function scaledTraitEffects(gp, slot) {
  const base = TRAIT_BY_ID[gp?.trait]?.[slot];
  if (!base) return null;
  const k = tierMultiplier(gp)*attributeFactor(gp,slot==='general'?'military':'statecraft');
  if (k === 1) return base;
  const out = {};
  for (const [key, v] of Object.entries(base)) out[key] = typeof v === 'number' ? Math.round(v * k * 100) / 100 : v;
  return out;
}

/** Service vacancies, excluding reserve seats: automation never hires just to stockpile people. */
export function vacantServicePosts(state,civId){
 const c=state.civilizations?.[civId];if(!c?.alive||c.isTribe)return 0;
 const living=aliveOf(state,civId),council=state.councils?.[civId]||{},alive=id=>!!state.greatPeople?.[id]?.alive;
 let n=alive(c.leaderGpId)?0:1;
 for(const seat of [...COUNCIL_SEATS.filter(seat=>isSeatUnlocked(state,civId,seat)),...unlockedGovernmentSeats(state,civId)])if(!alive(council[seat.id]))n++;
 n+=openGovernorships(state,civId).length;
 const cap=maxJuniorCommanders(state,civId);
 for(const a of Object.values(state.armies||{}))if(a.owner===civId){
   if(!alive(a.generalId))n++;
   n+=Math.max(0,cap-new Set((a.juniorIds||[]).filter(id=>alive(id)&&state.greatPeople[id].role==='junior_commander'&&state.greatPeople[id].assignment===a.id)).size);
 }
 for(const f of Object.values(state.fronts||{}))if(f.owner===civId&&!alive(f.commanderId))n++;
 return n+Math.max(0,clergyPosts(state,civId)-living.filter(g=>g.role==='clergy').length);
}
/** Hire only for a vacancy and only within the actual budget. Free ordinary candidates
 * remain available even when influence is zero; keep the 25 influence reserve for paid hires. */
export function aiRecruit(state,civId){
 const civ=state.civilizations?.[civId];if(!civ?.alive||civ.isTribe)return null;
 const stock=state.resources?.[civId];if(!stock||!canGainGreatPerson(state,civId))return null;
 if(!vacantServicePosts(state,civId)||aliveOf(state,civId).some(g=>!g.role||g.role==='none'))return null;
 ensureTalentSupply(state,civId);
 const pick=bestCandidate(state,civId,Math.max(0,(stock.influence||0)-25));if(!pick)return null;
 const cost=candidateFee(pick),gp=recruitCandidate(state,civId,pick.serial);
 if(gp)stock.influence-=cost;return gp;
}
