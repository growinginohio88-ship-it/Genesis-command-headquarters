/**
 * Real economies and real armed forces (data/real_powers.js): what a nation of 1871, 2000 or 2026 opens with, how poorer
 * lands catch up, what large nations and alliances save on arms, and the store of missiles and warheads.
 * The rules are the same for every nation: whoever has the land, the people and the income can become a superpower.
 */
import { REAL_POWERS, ECONOMY, CATCH_UP, ARMS_SCALE, EQUIPMENT, SALVO, SERIES, OPENING_UPKEEP } from '../data/real_powers.js';
import { ERAS, TECH_BY_ID, UNIT_BY_ID, buildingSlotCount } from '../data/rules.js';
import { depositsOf, STRATEGIC_BY_ID } from '../data/resources.js';
import { cityLevelInfo } from './effects.js';
import { terr } from './world.js';
import { realmYield, strategicIncome, invalidateMods } from './effects.js';
import { maxArmyUnits, menPerUnit } from './command_structure.js';
import { aircraftPerWing, navalRole } from './military_industry.js';
import { toSigned, clamp } from './util.js';
import { buyStrategicResource } from './warfare_24.js';

const eraIndex = id => ERAS.findIndex(e => e.id === id);
const landsOf = (s, id) => Object.values(s.territories).filter(t => t.owner === id);
const round = n => Math.max(0, Math.round(n));

/* ---------- the opening ---------- */
const weight = (year, row) => year === 1871 ? row[0] : Math.sqrt(row[0] * row[1]);

/** Sets how rich each land is, so a nation's income follows its real economy. It belongs to the land, like its people. */
function openEconomy(s, year, names) {
  const first = {}, table = REAL_POWERS[year], E = ECONOMY[year], most = Math.max(...Object.values(table).map(r => weight(year, r)));
  // twice over: trade and tithes do not follow the land, so the first pass falls a little short
  for (let pass = 0; pass < 2; pass++) for (const civ of Object.values(s.civilizations)) {
    const now = realmYield(s, civ.id).gold, was = s.territories[civ.capitalId]?.prosperity ?? 1, plain = first[civ.id] ??= now, row = table[names(civ)]; let k = 1;
    const least = Math.min(plain, ECONOMY.floor[0] + ECONOMY.floor[1] * plain); if (now > 0) k = clamp(Math.max(row ? E.leader * Math.pow(weight(year, row) / most, ECONOMY.power) : 0, least) / now * was, 0.2, 5);
    for (const t of landsOf(s, civ.id)) t.prosperity = Math.round(k * 1000) / 1000;
  }
  invalidateMods?.(s);
}

function teach(s, id, techs) {
  const known = new Set(s.research[id].known), top = eraIndex(s.civilizations[id].eraId);
  const add = (tid, seen) => { const t = TECH_BY_ID[tid]; if (!t || known.has(tid) || seen.has(tid) || t.locked || t.breakthrough || t.repeatable || eraIndex(t.era) > top) return; seen.add(tid); for (const r of t.requires || []) add(r, seen); known.add(tid); };
  for (const t of techs) add(t, new Set());
  s.research[id].known = [...known];
}

/** The forces of one nation as { land, air, sea } counts of map units, from its real numbers. */
function orderOfBattle(s, id, year, row, cities) {
  const known = new Set(s.research[id].known), can = u => UNIT_BY_ID[u] && (!UNIT_BY_ID[u].requires || known.has(UNIT_BY_ID[u].requires)), first = (...l) => l.find(can);
  const land = {}, air = {}, sea = {}, put = (box, unit, n) => { if (unit && n > 0) box[unit] = (box[unit] || 0) + n; };
  // every city already holds a division of the home guard, so the field army is the rest
  const divisions = row => Math.max(3, Math.ceil(cities / 10), round(Math.max(row / EQUIPMENT.men - cities, 0.55 * row / EQUIPMENT.men)));
  if (year === 1871) {
    const n = divisions(row[1]); put(land, first('rifle_division'), round(n * 0.65)); put(land, first('cavalry_division'), round(n * 0.15)); put(land, first('artillery_corps'), Math.max(1, round(n * 0.2)));
    put(sea, first('ironclad', 'ship_of_the_line'), Math.ceil(row[2] / EQUIPMENT.squadron)); return { land, air, sea };
  }
  const [gdp, , budget, men, tanks, jets, bombers, carriers, escorts, subs, boomers, amphib, , , , warheads] = row, n = divisions(men), armour = Math.min(round(n * 0.45), Math.ceil(tanks / EQUIPMENT.tanks)), rest = n - armour, rich = budget / Math.max(1, men) > (year === 2026 ? 0.12 : 0.1); // well-paid, well-equipped forces
  put(land, 'main_battle_tank', armour); put(land, first('artillery_corps'), round(rest * 0.2)); put(land, first(...(rich ? ['mech_infantry'] : []), 'motorised_infantry'), rest - round(rest * 0.2));
  const wings = Math.max(jets > 0 ? 1 : 0, round(jets / EQUIPMENT.wing)), stealth = can('stealth_fighter') ? round(wings * ({ 2000: 0.02, 2026: 0.27 }[year]) * clamp(gdp / 20000, 0, 1)) : 0;
  put(air, 'stealth_fighter', stealth); put(air, first(...(rich ? ['multirole_jet'] : []), 'jet_fighter'), wings - stealth); put(air, first('strategic_bomber'), round(bombers / EQUIPMENT.bombers));
  const squads = k => k > 0 ? Math.max(1, round(k / EQUIPMENT.squadron)) : 0;
  put(sea, warheads >= 200 ? first('supercarrier', 'fleet_carrier_i') : first('fleet_carrier_i', 'supercarrier'), carriers); put(sea, first(...(rich || warheads ? ['aegis_destroyer'] : []), 'escort_destroyer', 'aegis_destroyer', 'missile_cruiser', 'destroyer_flotilla'), squads(escorts));
  put(sea, warheads ? first('nuclear_sub', 'submarine') : 'submarine', squads(subs)); put(sea, first('nuclear_sub', 'submarine'), squads(boomers)); put(sea, first('amphib_assault_ship', 'aegis_destroyer'), squads(amphib));
  return { land, air, sea };
}
const total = box => Object.values(box).reduce((a, b) => a + b, 0);
/** Splits a box of units into `n` even groups. */
function deal(box, n) {
  const out = Array.from({ length: n }, () => ({})); let i = 0;
  for (const [u, k] of Object.entries(box)) for (let j = 0; j < k; j++, i++) { const g = out[i % n]; g[u] = (g[u] || 0) + 1; }
  return out.filter(g => total(g));
}
const nth = n => { const v = n % 100; return n + (['th', 'st', 'nd', 'rd'][(v - 20) % 10] || ['th', 'st', 'nd', 'rd'][v] || 'th'); };

/**
 * Replaces the token armies of a dated opening with the real ones. Returns the next free army number.
 * keepTech: a nation whose starting research was chosen by hand is given no further technology.
 */
export function openRealPowers(s, year, { names, seq, keepTech = null }) {
  const table = REAL_POWERS[year]; if (!table) return seq;
  openEconomy(s, year, names); s.realEconomy = { year };
  for (const civ of Object.values(s.civilizations)) {
    const id = civ.id, row = table[names(civ)]; if (!row) continue;
    const [, , , , , jets, , carriers, , , boomers, amphib, icbm, medium, light, warheads] = year === 1871 ? [] : row;
    if (year !== 1871 && id !== keepTech) teach(s, id, ['combined_arms', jets && 'jet_engines', carriers && 'carrier_groups', light && 'guided_missiles', light >= 500 && 'smart_munitions', medium && 'satellite_recon', warheads && 'nuclear_fission', boomers && 'nuclear_navy', icbm && 'satellite_recon_3'].filter(Boolean));
    if (year !== 1871) {
      if (warheads) civ.nuclear = true;
      const store = {}; if (icbm) store.icbm = icbm; if (medium) store.medium = medium; if (light) { const c = light >= 500 ? Math.round(light * 0.7) : 0; if (c) store.cruise = c; store.tactical = light - c; } if (warheads) store.warheads = warheads;
      if (Object.keys(store).length) (s.arsenals ??= {})[id] = store;
    }
    const lands = landsOf(s, id), cap = civ.capitalId, force = orderOfBattle(s, id, year, row, lands.length);
    for (const a of Object.values(s.armies)) if (a.owner === id) delete s.armies[a.id];
    // posts: borders and people first; ports for the fleet; the largest cities for the air force
    const foreign = t => terr(t.id).adj.some(n => s.territories[n].owner && s.territories[n].owner !== id), rank = (list, f) => list.slice().sort((a, b) => f(b) - f(a) || a.id.localeCompare(b.id)).map(t => t.id);
    const posts = [cap, ...rank(lands.filter(t => t.id !== cap), t => (foreign(t) ? 2 : 1) * t.pop)], ports = rank(lands.filter(t => s.cities[t.id]?.buildings.includes('harbor')), t => t.pop + (t.id === cap ? 1e6 : 0)), fields = rank(lands, t => (s.cities[t.id]?.level || 0) * 1000 + t.pop);
    const base = realmYield(s, id), roomFor = Math.max(4, OPENING_UPKEEP * base.gold - base.upkeepGold), pay = box => Object.entries(box).reduce((n, [u, k]) => n + k * (UNIT_BY_ID[u].upkeep?.gold || 0), 0) * (1 + (base.upkeepPct || 0) / 100);
    const full = pay(force.land) + pay(force.air) + pay(force.sea), k = Math.min(1, roomFor / Math.max(1, full));
    if (k < 1) for (const box of Object.values(force)) for (const u of Object.keys(box)) { box[u] = Math.round(box[u] * k); if (!box[u]) delete box[u]; }
    if (!total(force.land)) force.land = { [year === 1871 ? 'rifle_division' : 'motorised_infantry']: 2 };
    const station = (units, territoryId, name) => { const aid = `army-${String(seq++).padStart(4, '0')}`; s.armies[aid] = { id: aid, owner: id, territoryId, units, generalId: null, order: null, name }; };
    deal(force.land, Math.max(1, Math.ceil(total(force.land) / Math.min(8, maxArmyUnits(s, id).cap)))).forEach((g, i) => station(g, posts[i % posts.length], `${nth(i + 1)} Army`));
    deal(force.air, Math.ceil(total(force.air) / 5)).forEach((g, i) => station(g, fields[i % fields.length], `${nth(i + 1)} Air Force`));
    if (ports.length) deal(force.sea, Math.max(force.sea.supercarrier || force.sea.fleet_carrier_i || 0, Math.ceil(total(force.sea) / 5))).forEach((g, i) => station(g, ports[i % ports.length], `${nth(i + 1)} Fleet`));
    // working oil fields, coal and uranium mines, and contracts for the fuel the nation lacks
    if (year !== 1871) {
      civ.fuelContracts = true;
      for (const t of lands) { const c = s.cities[t.id]; if (!c || c.ruins) continue; for (const k of ['oil', 'uranium', 'coal']) if (depositsOf(terr(t.id)).includes(k)) { const b = STRATEGIC_BY_ID[k].extract; if (c.buildings.includes(b)) continue;
        const full = buildingSlotCount([...c.buildings, b]) > cityLevelInfo(c.level).slots, gives = full ? c.buildings.indexOf('market') : -1; // an oil town has its refinery before its market hall
        if (gives >= 0) c.buildings.splice(gives, 1); if (!full || gives >= 0) c.buildings.push(b); } }
      const { burn } = strategicIncome(s, id); for (const [k, n] of Object.entries(burn)) s.resources[id][k] = Math.max(s.resources[id][k] || 0, Math.round(n * 4));
    }
    // launch sites already stand where the missiles are
    if (icbm || medium || warheads) for (const tid of fields.slice(0, icbm >= 300 ? 3 : icbm || medium >= 300 ? 2 : 1)) (s.territories[tid].fieldWorks ??= {}).missile_site = 1;
  }
  updateArmsScale(s);
  return seq;
}

/* ---------- every turn ---------- */
/** Poorer lands of a dated campaign catch up with the rich ones; peace, order and undamaged land speed it. */
export function advanceProsperity(s) {
  if (!s.realEconomy) return;
  const wars = new Set(Object.entries(s.diplomacy || {}).filter(([, r]) => r.status === 'war').flatMap(([k]) => k.split('|')));
  for (const t of Object.values(s.territories)) {
    const c = s.civilizations[t.owner], p = t.prosperity ?? 1, works = c?.programmes?.works || 0, level = CATCH_UP.level + CATCH_UP.works * works; if (!c || c.isTribe || p >= level) continue;
    const pace = CATCH_UP.rate * (1 + CATCH_UP.speed * works) * (wars.has(t.owner) ? CATCH_UP.war : 1) * clamp((c.stability ?? 60) / 70, 0.2, 1.3) * (1 - clamp((t.devastation || 0) / 100, 0, 1));
    t.prosperity = Math.round((p + (level - p) * pace) * 10000) / 10000;
  }
}
/** What a nation of this income saves on arms, 0 to 0.35. */
export function scaleDiscount(eraId, income) {
  const r = ARMS_SCALE[eraId]; if (!r || !(income > r[0])) return 0;
  return Math.round(ARMS_SCALE.most * Math.min(1, Math.log(income / r[0]) / Math.log(r[1] / r[0])) * 1000) / 1000;
}
/** Works out once a turn what each nation saves, alone and with its allies: civ.arms = { own, scale }. */
export function updateArmsScale(s) {
  const income = {}, allies = {};
  for (const c of Object.values(s.civilizations)) if (c.alive !== false && !c.isTribe && ARMS_SCALE[c.eraId]) income[c.id] = Math.max(0, realmYield(s, c.id).gold);
  for (const [k, r] of Object.entries(s.diplomacy || {})) if (r.status === 'alliance') { const [a, b] = k.split('|'); if (income[a] != null && income[b] != null) { allies[a] = (allies[a] || 0) + income[b]; allies[b] = (allies[b] || 0) + income[a]; } }
  for (const [id, own] of Object.entries(income)) {
    const c = s.civilizations[id];
    c.arms = { own: scaleDiscount(c.eraId, own), scale: scaleDiscount(c.eraId, Math.min(own * ARMS_SCALE.allyCap, own + ARMS_SCALE.ally * (allies[id] || 0))) };
  }
}

/** Computer nations buy the iron, coal, oil and uranium they lack on the market, as the player can, out of a full purse. */
export function aiBuysMaterials(s) {
  for (const c of Object.values(s.civilizations)) {
    if (c.alive === false || c.isTribe || c.isPlayer || eraIndex(c.eraId) < 5) continue;
    const res = s.resources[c.id], income = realmYield(s, c.id).gold; if (!(res?.gold > Math.max(400, income * 6))) continue;
    const { cap, revealed } = strategicIncome(s, c.id);
    for (const k of ['iron', 'coal', 'oil', 'uranium']) if (revealed.includes(k) && (res[k] || 0) < Math.min(cap[k] / 2, 150)) buyStrategicResource(s, c.id, k, res.gold > income * 20 ? 20 : 10);
  }
}

/* ---------- missiles and warheads in store ---------- */
export const arsenalOf = (s, civId) => s.arsenals?.[civId] || {};
/** Price factor of missiles and warheads for this nation. */
export const missilePrice = (s, civId) => 1 - (s.civilizations?.[civId]?.arms?.scale || 0) * ARMS_SCALE.missiles;
export function store(s, civId, kind, n) { const a = (s.arsenals ??= {})[civId] ??= {}; a[kind] = Math.max(0, (a[kind] || 0) + n); if (!a[kind]) delete a[kind]; }
/** What one conventional strike or one nuclear strike takes from the store: null where the store is too small. */
export function fromStore(s, civId, missileId, nuclear) {
  const a = arsenalOf(s, civId), missiles = nuclear ? 1 : SALVO[missileId]; return { missiles: (a[missileId] || 0) >= missiles ? missiles : 0, warheads: nuclear && a.warheads > 0 ? 1 : 0 };
}
export const seriesSize = kind => SALVO[kind] * SERIES;
export { SALVO };

/* ---------- figures for the screens ---------- */
/** Real equipment one map unit stands for: { kind, n }. */
export function equipmentOf(unitId) {
  const u = UNIT_BY_ID[unitId]; if (!u) return null;
  if (u.air) return { kind: 'aircraft', n: aircraftPerWing(u) };
  if (u.naval) { const role = navalRole(u); return { kind: /carrier/.test(unitId) ? 'carriers' : /sub|uboat/.test(unitId) ? 'submarines' : 'warships', n: /carrier|battleship|battlecruiser|dreadnought/.test(unitId) || role === 'carrier' ? 1 : eraIndex(u.era || TECH_BY_ID[u.requires]?.era) >= 5 ? EQUIPMENT.squadron : 1 }; }
  return u.levy ? null : /tank|armou?red_division|landship|walker/.test(unitId) ? { kind: 'tanks', n: EQUIPMENT.tanks } : null;
}
/** A nation's armed forces in real numbers. */
export function forcesOf(s, civId) {
  const f = { soldiers: 0, guard: 0, tanks: 0, aircraft: 0, carriers: 0, warships: 0, submarines: 0 };
  const add = (units, guard) => { for (const [u, n] of Object.entries(units || {})) { const e = equipmentOf(u), d = UNIT_BY_ID[u]; if (!d) continue; if (!d.naval && !d.air) f[guard ? 'guard' : 'soldiers'] += n * menPerUnit(u); if (e) f[e.kind] += n * e.n; } };
  for (const a of Object.values(s.armies || {})) if (a.owner === civId) add(a.units);
  for (const c of Object.values(s.cities || {})) if (s.territories[c.territoryId]?.owner === civId) add(c.garrison, true);
  const a = arsenalOf(s, civId); return { ...f, longRange: a.icbm || 0, missiles: (a.rocket || 0) + (a.tactical || 0) + (a.cruise || 0) + (a.medium || 0), warheads: a.warheads || 0 };
}
/** Billions of dollars of the day that an amount of gold stands for, or null outside the dated campaigns. */
export function inDollars(s, gold) {
  const y = s.realEconomy?.year; if (!y || y === 1871) return null;
  return gold * ECONOMY[y].dollars * Math.pow(ECONOMY.inflation, Math.max(0, toSigned(s.calendar) - y));
}
