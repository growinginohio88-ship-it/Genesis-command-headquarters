/**
 * Satellite towns (CEO, 5 Dec 2026): optional towns founded on the road sites of a territory (data/town_sites.js),
 * up to four per territory. A town belongs to whoever holds its territory. It is given a focus, which sets what it
 * yields, what it needs and the bonuses it unlocks as it grows from village to town to city. Towns fall with their
 * territory, lose a level when sacked or raided, and burn when the territory is razed.
 *
 * State: state.towns[territoryId] = [{ site, level, focus, founded, focusTurn }]. A save without `towns` simply has
 * none; nothing is migrated.
 */
import { townNameIn } from '../data/interwar.js';
import { authorizeAutomationOrder } from './automation_approval.js';
import { TOWN_SITES } from '../data/active_map.js';
import { terr } from './world.js';
import { ERA_BY_ID } from '../data/rules.js';

export const TOWN_LEVELS = [
  { level: 1, name: 'Village' },
  { level: 2, name: 'Town' },
  { level: 3, name: 'City' },
];
export const TOWN_MAX_LEVEL = TOWN_LEVELS.length;
export const TOWN_FOCUS_COOLDOWN = 5; // turns between changes of a town's focus

/**
 * Each focus: `perLevel` effects multiplied by the town's level, `needs` per level (taken from the territory's
 * yield each year), and `bonus` effects unlocked at levels 2 and 3. Effect keys are the territory modifier keys the
 * economy already reads (see effects.territoryMods), plus `tradeRoutes`.
 */
export const TOWN_FOCI = {
  farming: { name: 'Farming', icon: '🌾', text: 'Fields and pasture: more food and room to grow.',
    perLevel: { foodPct: 6, capacityPct: 3 }, needs: { wood: 0.04 },
    bonus: { 2: { name: 'Granary town', effects: { foodPct: 6 } }, 3: { name: 'Breadbasket', effects: { stability: 2, capacityPct: 5 } } } },
  resources: { name: 'Mining & timber', icon: '⛏', text: 'Quarries, mines and lumber yards.',
    perLevel: { wood: 0.18, stone: 0.18 }, needs: { food: 0.25 },
    bonus: { 2: { name: 'Builders’ yards', effects: { buildSpeed: 10 } }, 3: { name: 'Foundries', effects: { stone: 0.3, gold: 0.1 } } } },
  trade: { name: 'Trade', icon: '⚖', text: 'A market town on the road: gold and caravans.',
    perLevel: { gold: 0.14, goldPct: 3 }, needs: { food: 0.2 },
    bonus: { 2: { name: 'Caravan stop', effects: { tradeRoutes: 1 } }, 3: { name: 'Merchant houses', effects: { influence: 0.15, goldPct: 5 } } } },
  research: { name: 'Learning', icon: '📜', text: 'Scribes, schools and later colleges.',
    perLevel: { research: 0.06, influence: 0.02 }, needs: { gold: 0.08 },
    bonus: { 2: { name: 'School', effects: { research: 0.05 } }, 3: { name: 'College', effects: { research: 0.08, stability: 1 } } } },
  faith: { name: 'Faith & culture', icon: '⛪', text: 'Shrines, pilgrims and festivals.',
    perLevel: { influence: 0.06, stability: 1 }, needs: { gold: 0.05 },
    bonus: { 2: { name: 'Pilgrim road', effects: { gold: 0.1 } }, 3: { name: 'Holy city', effects: { stability: 3, influence: 0.1 } } } },
  military: { name: 'Military', icon: '⚔', text: 'A garrison town: recruits, drill grounds and forts.',
    perLevel: { manpowerPct: 5, recruitSpeed: 8 }, needs: { food: 0.2, gold: 0.06 },
    bonus: { 2: { name: 'Fort', effects: { unitStrength: 5 } }, 3: { name: 'Military academy', effects: { unitStrength: 5, startRank: 1 } } } },
  naval: { name: 'Port', icon: '⚓', text: 'Fishing fleets, shipwrights and harbor trade. Coastal land only.', coastal: true,
    perLevel: { foodPct: 3, gold: 0.1 }, needs: { wood: 0.08 },
    bonus: { 2: { name: 'Shipyard', effects: { recruitSpeed: 10 } }, 3: { name: 'Harbor trade', effects: { tradeRoutes: 1, goldPct: 4 } } } },
};
export const TOWN_FOCUS_IDS = Object.keys(TOWN_FOCI);

export const townSites = (tid) => TOWN_SITES[tid] ?? [];
export const townsOf = (state, tid) => state.towns?.[tid] ?? [];
export const townAt = (state, tid, site) => townsOf(state, tid).find(t => t.site === site) ?? null;

/** How many towns the territory's own city can support: a village one, a town two, a city three, a large city four. */
export function townSlots(state, tid) {
  const city = state.cities?.[tid];
  if (!city || city.ruins) return 0;
  return Math.min(townSites(tid).length, city.level);
}
/** A town can grow no larger than its territory's own city. */
export const townLevelCap = (state, tid) => Math.max(1, Math.min(TOWN_MAX_LEVEL, state.cities?.[tid]?.level ?? 1));

const eraScale = (state, civId) => 1 + 0.5 * (ERA_BY_ID[state.civilizations?.[civId]?.eraId]?.index ?? 0);
const scaled = (c, k) => Object.fromEntries(Object.entries(c).map(([r, v]) => [r, Math.round(v * k)]));
export function foundTownCost(state, civId) { return scaled({ gold: 35, wood: 25, stone: 10, influence: 4 }, eraScale(state, civId)); }
export function upgradeTownCost(state, civId, toLevel) {
  return scaled(toLevel >= 3 ? { gold: 90, wood: 60, stone: 60 } : { gold: 50, wood: 40, stone: 30 }, eraScale(state, civId));
}

/** Effects of one town: its focus scaled by level, plus the bonuses unlocked so far. */
export function townEffects(town) {
  const f = TOWN_FOCI[town.focus]; const m = {};
  if (!f) return m;
  for (const [k, v] of Object.entries(f.perLevel)) m[k] = (m[k] || 0) + v * town.level;
  for (let l = 2; l <= town.level; l++) for (const [k, v] of Object.entries(f.bonus[l]?.effects ?? {})) m[k] = (m[k] || 0) + v;
  return m;
}
export function townNeeds(town) {
  const f = TOWN_FOCI[town.focus]; const n = {};
  for (const [k, v] of Object.entries(f?.needs ?? {})) n[k] = v * town.level;
  return n;
}
/** All the towns of a territory together: { mods, needs }. */
const _townSets = new Map(); // the same towns always do the same: worked out once for each set of kinds and sizes
export function territoryTownEffects(state, tid) {
  const towns = townsOf(state, tid); let key = '';
  for (const t of towns) key += t.focus + t.level + ',';
  const kept = _townSets.get(key); if (kept) return kept;
  const mods = {}, needs = {};
  for (const t of towns) {
    for (const [k, v] of Object.entries(townEffects(t))) mods[k] = (mods[k] || 0) + v;
    for (const [k, v] of Object.entries(townNeeds(t))) needs[k] = (needs[k] || 0) + v;
  }
  const all = Object.freeze({ mods: Object.freeze(mods), needs: Object.freeze(needs) });
  if (_townSets.size > 4000) _townSets.clear();
  _townSets.set(key, all); return all;
}
export function townTradeRoutes(state, civId) {
  let n = 0;
  for (const [tid, list] of Object.entries(state.towns ?? {})) if (state.territories[tid]?.owner === civId) for (const t of list) n += townEffects(t).tradeRoutes || 0;
  return n;
}
export const townName = (tid, site) => townSites(tid)[site]?.n ?? `${terr(tid).name} ${site + 1}`;

/* ---------- orders ---------- */
export { TOWN_ORDERS } from '../data/order_phases.js';
export function townOrderCost(state, o) {
  if (o.type === 'found_town') return foundTownCost(state, o.civId);
  if (o.type === 'upgrade_town') { const t = townAt(state, o.territoryId, o.site); return t ? upgradeTownCost(state, o.civId, t.level + 1) : {}; }
  return {};
}
export function validateTownOrder(state, o, civ, dup) {
  const t = state.territories[o.territoryId];
  if (!t) return 'Unknown territory';
  if (t.owner !== o.civId) return 'Not your territory';
  const site = townSites(o.territoryId)[o.site];
  if (!Number.isInteger(o.site) || !site) return 'Unknown town site';
  const town = townAt(state, o.territoryId, o.site);
  const focusOk = (focus) => {
    const f = TOWN_FOCI[focus]; if (!f) return 'Choose a focus';
    if (f.coastal && !terr(o.territoryId).coastal) return 'A port needs a coast';
    return true;
  };
  switch (o.type) {
    case 'found_town': {
      if (town) return 'A town already stands there';
      if (state.cities[o.territoryId]?.ruins) return 'Rebuild the city first';
      const planned = townsOf(state, o.territoryId).length + (dup(p => p.territoryId === o.territoryId) ? 1 : 0);
      if (dup(p => p.territoryId === o.territoryId && p.site === o.site)) return 'Already ordered';
      if (planned >= townSlots(state, o.territoryId)) return townSlots(state, o.territoryId) < townSites(o.territoryId).length ? 'Grow the city to support another town' : 'No more town sites here';
      if (Object.values(state.armies).some(a => a.territoryId === o.territoryId && a.owner !== o.civId && isHostile(state, a.owner, o.civId))) return 'Enemy troops are there';
      return focusOk(o.focus);
    }
    case 'upgrade_town': {
      if (!town) return 'No town there';
      if (dup(p => p.territoryId === o.territoryId && p.site === o.site)) return 'Already ordered';
      if (town.level >= TOWN_MAX_LEVEL) return 'Already a city';
      if (town.level >= townLevelCap(state, o.territoryId)) return `Grow ${state.cities[o.territoryId]?.name ?? 'the city'} first`;
      return true;
    }
    case 'set_town_focus': {
      if (!town) return 'No town there';
      if (town.focus === o.focus) return 'Already its focus';
      if (dup(p => p.territoryId === o.territoryId && p.site === o.site)) return 'Already ordered';
      if (state.turn - (town.focusTurn ?? -99) < TOWN_FOCUS_COOLDOWN) return `Its focus changed recently (${TOWN_FOCUS_COOLDOWN - (state.turn - town.focusTurn)} turn(s) left)`;
      return focusOk(o.focus);
    }
  }
  return 'Unhandled order';
}
function isHostile(state, a, b) {
  const k = a < b ? `${a}|${b}` : `${b}|${a}`;
  return state.diplomacy?.[k]?.status === 'war';
}
export function applyTownOrder(state, o, ctx) {
  state.towns ??= {};
  const civ = state.civilizations[o.civId];
  switch (o.type) {
    case 'found_town': {
      if (state.townArtRuins?.[o.territoryId]) { delete state.townArtRuins[o.territoryId][o.site]; if (!Object.keys(state.townArtRuins[o.territoryId]).length) delete state.townArtRuins[o.territoryId]; }
      const list = (state.towns[o.territoryId] ??= []);
      list.push({ site: o.site, level: 1, focus: o.focus, founded: state.turn, focusTurn: state.turn });
      list.sort((a, b) => a.site - b.site);
      ctx?.news?.({ kind: 'settle', text: `${civ.displayName} found${civ.isPlayer ? '' : 's'} the ${TOWN_FOCI[o.focus].name.toLowerCase()} village of ${townNameIn(state, townName(o.territoryId, o.site))}.`, civIds: [o.civId], territoryId: o.territoryId, importance: civ.isPlayer ? 1 : 0 });
      break;
    }
    case 'upgrade_town': {
      const town = townAt(state, o.territoryId, o.site); town.level += 1;
      const b = TOWN_FOCI[town.focus]?.bonus[town.level];
      ctx?.news?.({ kind: 'settle', text: `${townNameIn(state, townName(o.territoryId, o.site))} grows into a ${TOWN_LEVELS[town.level - 1].name.toLowerCase()}${b ? `: ${b.name}` : ''}.`, civIds: [o.civId], territoryId: o.territoryId, importance: civ.isPlayer ? 1 : 0 });
      break;
    }
    case 'set_town_focus': { const town = townAt(state, o.territoryId, o.site); town.focus = o.focus; town.focusTurn = state.turn; break; }
  }
}

/* ---------- war ---------- */
// ART-WO-027: cosmetic-only record of actual destroyed towns. Old saves need no migration.
function recordTownArtRuin(state, tid, town, level = town.level) {
  state.townArtRuins ??= {};
  (state.townArtRuins[tid] ??= {})[town.site] = { level, focus: town.focus, ownerId: state.territories[tid]?.owner };
}
/** Conquest: an occupied territory's towns may lose a level; a sack costs each a level; razing burns them all. */
export function townsOnCapture(state, tid, fate, r) {
  const list = state.towns?.[tid]; if (!list?.length) return;
  if (fate === 'raze') { for (const town of list) recordTownArtRuin(state, tid, town); delete state.towns[tid]; return; }
  for (const t of list) if (t.level > 1 && (fate === 'sack' || r?.chance(0.5))) t.level -= 1;
}
/** A raid burns the largest town down a level; a village burns away. Returns the town's name, or null. */
export function townsOnRaid(state, tid) {
  const list = state.towns?.[tid]; if (!list?.length) return null;
  const t = list.slice().sort((a, b) => b.level - a.level || a.site - b.site)[0];
  const name = townName(tid, t.site);
  t.level -= 1;
  if (t.level <= 0) { recordTownArtRuin(state, tid, t, 1); state.towns[tid] = list.filter(x => x !== t); if (!state.towns[tid].length) delete state.towns[tid]; }
  return name;
}

/* ---------- governors ---------- */
/** Focus a governor picks for a new town from the territory's priority sliders (growth, food, industry, wealth, military). */
export function governorTownFocus(state, tid, site, pr = {}) {
  const mt = terr(tid);
  const want = [['farming', (pr.food || 0) + (pr.growth || 0) / 2], ['resources', (pr.industry || 0) + (pr.construction || 0) / 2], ['trade', pr.wealth || 0],
    ['military', pr.military || 0], ['research', ((pr.wealth || 0) + (pr.growth || 0)) / 3], ['naval', mt.coastal ? ((pr.wealth || 0) + (pr.food || 0)) / 2.2 : -1]];
  const have = new Set(townsOf(state, tid).map(t => t.focus));
  want.sort((a, b) => (b[1] - (have.has(b[0]) ? 1.5 : 0)) - (a[1] - (have.has(a[0]) ? 1.5 : 0)) || a[0].localeCompare(b[0]));
  return want[0][0];
}
/** A governor of the player's territory founds a town on an open road site, or grows one, when the treasury can easily
 *  afford it (three times the cost in store), at most once every TOWN_FOCUS_COOLDOWN turns per territory. */
export function governTowns(state, t, newsFn) {
  const civ = state.civilizations[t.owner]; const res = state.resources[t.owner]; if (!civ || !res) return;
  if ((state.turn || 0) - (t.townActionTurn ?? -99) < TOWN_FOCUS_COOLDOWN) return;
  const rich = (cost) => Object.entries(cost).every(([k, v]) => (res[k] || 0) >= v * 3);
  const pay = (cost) => { for (const [k, v] of Object.entries(cost)) res[k] = (res[k] || 0) - v; };
  const dup = () => false;
  const pr = t.priorities || civ.automationDefaults || {};
  const used = new Set(townsOf(state, t.id).map(x => x.site));
  const site = townSites(t.id).findIndex((_, i) => !used.has(i));
  let o = null;
  if (site >= 0) o = { type: 'found_town', civId: civ.id, territoryId: t.id, site, focus: governorTownFocus(state, t.id, site, pr) };
  if (!o || validateTownOrder(state, o, civ, dup) !== true) {
    const tw = townsOf(state, t.id).filter(x => x.level < townLevelCap(state, t.id)).sort((a, b) => a.level - b.level || a.site - b.site)[0];
    o = tw ? { type: 'upgrade_town', civId: civ.id, territoryId: t.id, site: tw.site } : null;
    if (!o || validateTownOrder(state, o, civ, dup) !== true) return;
  }
  const cost = townOrderCost(state, o); if (!rich(cost)||!authorizeAutomationOrder(state,civ.id,o,cost,null,t.id)) return;
  pay(cost); applyTownOrder(state, o, { news: newsFn }); t.townActionTurn = state.turn || 0;
}

/* ---------- AI ---------- */
/** The focus an AI would give a town here, by temperament and land. */
export function aiTownFocus(state, civ, tid, site) {
  const mt = terr(tid); const a = civ.aiArchetype || 'balanced';
  const pref = { militaristic: ['military', 'resources', 'farming', 'trade'], economic: ['trade', 'resources', 'farming', 'research'], religious: ['faith', 'farming', 'trade', 'research'],
    diplomatic: ['trade', 'faith', 'research', 'farming'], scientific: ['research', 'trade', 'farming', 'resources'], balanced: ['farming', 'trade', 'research', 'resources'] }[a] ?? ['farming', 'trade', 'research', 'resources'];
  const order = [...pref];
  if (mt.terrain === 'mountains' || mt.terrain === 'hills') order.unshift('resources');
  if ((mt.terrain === 'plains' || mt.fertility >= 1.1)) order.unshift('farming');
  if (mt.coastal && site % 2 === 1) order.unshift('naval');
  const have = new Set(townsOf(state, tid).map(t => t.focus));
  return order.find(f => !have.has(f) && (!TOWN_FOCI[f].coastal || mt.coastal)) ?? order[0];
}
