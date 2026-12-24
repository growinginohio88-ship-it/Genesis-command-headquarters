import { activeSpyTargets } from './espionage.js';
/** Fog of war and per-civilization intelligence (first drafted in Core Build 0.22, reworked in 0.30).
 *  Current sight is derived from the committed state each turn; memory (explored land, the remembered
 *  map, last-known enemy armies) is carried forward per player and saved with the campaign.
 *
 *  Sight runs on one graph that joins land and sea: territories link to their neighbours, to the sea
 *  zones on their coast, and zones to each other. So coasts show nearby fleets and fleets see the shore.
 *    owned land ............ 1 ring (2 with Orbital Mechanics; 3 around a Radar Station once Radar is known)
 *    field army / fleet .... 1 ring; 2 with cavalry, horse archers, gunships, aircraft or recon troops
 *    allies & intel-sharing partners share their current sight; a map exchange shares a dated map only. */
import { TERRITORIES } from '../data/active_map.js';
import { SEA_ZONES, TERRITORY_ZONES } from '../data/active_map.js';
import { UNIT_BY_ID } from '../data/rules.js';
import { ROLE_OF } from '../data/combat.js';
import { isDroneUnit } from './warfare_24.js';

export const INTEL_VERSION = 2;
/** Turns a sighting of an army that has gone out of view is kept as a faded report. */
export const REPORT_TTL = 12;

/* ---------- one sight graph for land and sea (built once) ---------- */
const NB = new Map();
const link = (a, b) => { if (a === b) return; let s = NB.get(a); if (!s) NB.set(a, s = new Set()); s.add(b); };
for (const t of TERRITORIES) for (const n of t.adj || []) { link(t.id, n); link(n, t.id); }
for (const z of SEA_ZONES) for (const n of z.nb || []) { link(z.id, n); link(n, z.id); }
for (const [tid, zs] of Object.entries(TERRITORY_ZONES)) for (const z of zs) { link(tid, z); link(z, tid); }
const LAND = new Set(TERRITORIES.map(t => t.id));
export const isLand = (id) => LAND.has(id);

/* ---------- sight of an army ---------- */
const SCOUT_ROLES = new Set(['cav', 'lightcav', 'gunship']);
const SCOUT_IDS = new Set(['recon_battalion', 'special_forces']);
export function armySight(army) {
  let sight = 1;
  for (const [id, n] of Object.entries(army.units || {})) {
    if (!n) continue;
    if (isDroneUnit(id)) return army.airOrder?.mission === 'scout' ? 5 : 3; // Build 2.4: Drone recon +1 ring over standard scouts
    const u = UNIT_BY_ID[id];
    if (SCOUT_IDS.has(id) || u?.air || u?.mounted || SCOUT_ROLES.has(u?.role ?? ROLE_OF[id])) sight = Math.max(sight, 2);
  }
  return sight;
}
export const strengthBand = (n) => n >= 30 ? 'massive' : n >= 12 ? 'large' : n >= 5 ? 'moderate' : 'small';
const unitTotal = (a) => { let n = 0; for (const v of Object.values(a.units || {})) n += v; return n; };

/* ---------- per-state index, built once per committed state ---------- */
const CACHE = new WeakMap();
function indexOf(state) {
  let c = CACHE.get(state);
  if (c && c.turn === state.turn) return c;
  const land = new Map(), armies = new Map(), partners = new Map();
  for (const t of Object.values(state.territories || {})) if (t.owner) (land.get(t.owner) || land.set(t.owner, []).get(t.owner)).push(t.id);
  for (const a of Object.values(state.armies || {})) (armies.get(a.owner) || armies.set(a.owner, []).get(a.owner)).push(a);
  for (const [key, rel] of Object.entries(state.diplomacy || {})) {
    if (!rel || rel.status === 'war' || !(rel.status === 'alliance' || rel.intelligenceSharing)) continue;
    const [a, b] = key.split('|');
    (partners.get(a) || partners.set(a, []).get(a)).push(b);
    (partners.get(b) || partners.set(b, []).get(b)).push(a);
  }
  c = { turn: state.turn, land, armies, partners, vis: new Map() };
  CACHE.set(state, c);
  return c;
}
function addSeeds(state, idx, civId, seeds) {
  const known = state.research?.[civId]?.known || [];
  const radar = known.includes('radar'), base = known.includes('orbital_mechanics') ? 2 : 1;
  const put = (id, r) => { if ((seeds.get(id) ?? -1) < r) seeds.set(id, r); };
  for (const id of idx.land.get(civId) || []) { const wt = state.territories?.[id]?.fieldWorks?.watchtower ? 1 : 0; put(id, radar && state.cities?.[id]?.buildings?.includes('radar_station') ? 3 : Math.min(3, base + wt)); }
  for (const a of idx.armies.get(civId) || []) if (a.territoryId != null) put(a.territoryId, armySight(a));
}
/** Every territory and sea zone a civilization can see now (own sight plus allies and intel partners). Cached per state. */
export function visibleSetForCiv(state, civId) {
  const idx = indexOf(state);
  let vis = idx.vis.get(civId);
  if (vis) return vis;
  const seeds = new Map();
  addSeeds(state, idx, civId, seeds);
  for (const p of idx.partners.get(civId) || []) addSeeds(state, idx, p, seeds);
  for (const sp of activeSpyTargets(state, civId)) addSeeds(state, idx, sp, seeds);
  // Multi-source flood by remaining range, highest first: each node is expanded once at its best range.
  for (let r = 3; r > 0; r--) for (const [id, rr] of seeds) if (rr === r) for (const n of NB.get(id) || []) if ((seeds.get(n) ?? -1) < r - 1) seeds.set(n, r - 1);
  vis = new Set(seeds.keys());
  idx.vis.set(civId, vis);
  return vis;
}
export const isVisibleToCiv = (state, civId, id) => visibleSetForCiv(state, civId).has(id);

/* ---------- remembered map ---------- */
const memo = (state, id, turn) => { const t = state.territories[id], c = state.cities?.[id]; return { owner: t.owner || null, cityName: c?.name || null, cityLevel: c?.level || 0, ruins: !!c?.ruins, roads: t.roads || 0, pop: t.pop, cultureId: t.cultureId, faith: t.faith, turn }; };
/** What a map exchange hands over: the partner's lands and their borders, as they are today. */
export function mapSnapshot(state, civId) {
  const explored = new Set(), snapshot = {};
  for (const t of Object.values(state.territories)) if (t.owner === civId) { explored.add(t.id); for (const n of NB.get(t.id) || []) if (LAND.has(n)) explored.add(n); }
  for (const id of explored) if (state.territories[id]) snapshot[id] = memo(state, id, state.turn);
  return { explored: [...explored], snapshot };
}

/** How many lands away a nation's scholars, traders and envoys had mapped the world by each opening date. */
const ATLAS_REACH = { bronze: 6, iron: 10, medieval: 14, renaissance: 40 };
/** What an established nation already knows of the world when a real-borders campaign opens: the borders of its known
 *  world, as a remembered map. From the Industrial era on every government owns a world map. Armies stay hidden. */
export function openingAtlas(state, civId) {
  const reach = ATLAS_REACH[state.civilizations?.[civId]?.eraId];
  if (reach == null) return new Set(LAND);
  const known = new Map(), queue = [];
  for (const t of Object.values(state.territories)) if (t.owner === civId) { known.set(t.id, 0); queue.push(t.id); }
  for (let i = 0; i < queue.length; i++) { const id = queue[i], d = known.get(id); if (d < reach) for (const n of NB.get(id) || []) if (!known.has(n)) { known.set(n, d + 1); queue.push(n); } }
  return new Set([...known.keys()].filter(id => LAND.has(id)));
}

/** The player's intelligence picture after a turn: current sight, explored land, remembered map, sightings.
 *  Pass `{ legacy: true }` for a campaign saved before fog of war: its world is taken as already explored. */
export function computeIntelligence(state, previous = null, playerId = state.playerCivilizationId, opts = {}) {
  const old = previous || {};
  const visible = visibleSetForCiv(state, playerId);
  const explored = new Set(old.explored || []);
  const known = { ...(old.knownTerritories || {}) };
  if (opts.legacy) for (const id of LAND) { explored.add(id); if (state.territories[id]) known[id] = memo(state, id, state.turn); }
  if (opts.atlas) for (const id of openingAtlas(state, playerId)) { explored.add(id); if (state.territories[id]) known[id] = memo(state, id, state.turn); }
  // Exchanged maps: dated geography, applied only where it is newer than what we remember.
  for (const [key, rel] of Object.entries(state.diplomacy || {})) {
    if (!rel?.mapExchange || !rel.mapExchangeSnapshot) continue;
    const [a, b] = key.split('|'); if (a !== playerId && b !== playerId) continue;
    const when = rel.mapExchangeTurn ?? 0;
    for (const id of rel.mapExchangeExplored || []) explored.add(id);
    for (const [id, m] of Object.entries(rel.mapExchangeSnapshot)) if (!known[id] || (known[id].turn ?? -1) < when) known[id] = { ...m, turn: when };
  }
  for (const id of visible) if (LAND.has(id)) { explored.add(id); if (state.territories[id]) known[id] = memo(state, id, state.turn); }
  // Sightings of foreign armies: refreshed while in sight, kept faded for REPORT_TTL turns after.
  const reports = { ...(old.lastKnownArmies || {}) };
  const seen = new Set();
  for (const a of Object.values(state.armies || {})) {
    if (a.owner === playerId) { delete reports[a.id]; continue; }
    if (!visible.has(a.territoryId)) continue;
    seen.add(a.id);
    const activeUnits = Object.entries(a.units || {}).filter(([, n]) => n > 0);
    reports[a.id] = { id: a.id, owner: a.owner, territoryId: a.territoryId, strength: strengthBand(unitTotal(a)), fleet: activeUnits.length > 0 && activeUnits.every(([u]) => UNIT_BY_ID[u]?.naval), turn: state.turn };
  }
  for (const [id, r] of Object.entries(reports)) {
    if (seen.has(id)) continue;
    // Gone from a place we can see, or too old to trust: drop it.
    if (visible.has(r.territoryId) || state.turn - r.turn > REPORT_TTL) delete reports[id];
  }
  return { v: INTEL_VERSION, turn: state.turn, explored: [...explored], visible: [...visible], lastKnownArmies: reports, knownTerritories: known };
}
