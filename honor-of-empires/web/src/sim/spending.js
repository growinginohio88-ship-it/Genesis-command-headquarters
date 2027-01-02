/**
 * Ways to spend a full treasury (data/spending.js): programmes, overtime, hired companies and land purchase.
 * Everything runs through ordinary orders, so the player and the AI use the same rules and pay the same prices.
 * Programmes are kept on the nation as civ.programmes = { works: 2, … }; older saves simply have none.
 */
import { PROGRAMMES, PROGRAMME_BY_ID, FUNDING, OVERTIME, COMPANIES, LAND_SALE } from '../data/spending.js';
import { ERA_BY_ID, TECH_BY_ID, UNIT_BY_ID, BUILDING_BY_ID, CITY_LEVELS, ROAD, RAIL } from '../data/rules.js';
import { WONDER_BY_ID } from '../data/wonders.js';
import { terr } from './world.js';
import { knows, availableUnits, territoryYield, realmYield } from './effects.js';
import { aiMissileSeries } from './bombardment.js';
import { addOpinion, opinionOf } from './opinion.js';
import { civPace, pairKey, hashString, shortDuration, shortEconomyMultiplier } from './util.js';
import { paceBuildMult } from './wonders.js';

const eraIdx = (s, civId) => ERA_BY_ID[s.civilizations?.[civId]?.eraId]?.index ?? 0;
const techName = (id) => TECH_BY_ID[id]?.name ?? id;
const owned = (s, civId) => Object.values(s.territories).filter(t => t.owner === civId);

export const eraNameOf = (names, s, civId) => names[s.civilizations?.[civId]?.eraId] ?? names.ancient;
/** Gross gold income a turn, before upkeep. */
export const grossGold = (s, civId, ry = realmYield(s, civId)) => Math.max(0, ry.gold * civPace(s, civId));

/* ---------- programmes ---------- */
export const programmesOf = (civ) => civ?.programmes || {};
export const programmeLevel = (civ, id) => Math.max(0, Math.min(FUNDING.length - 1, Math.floor(Number(programmesOf(civ)[id]) || 0)));
/** Share of gross gold income all funded programmes cost together. */
export function programmeShare(civ) { let n = 0; for (const p of PROGRAMMES) n += FUNDING[programmeLevel(civ, p.id)]; return n; }
export function canSetProgramme(s, civId, id, level) {
  const p = Object.hasOwn(PROGRAMME_BY_ID, id) ? PROGRAMME_BY_ID[id] : null; if (!p) return 'Unknown program';
  if (!Number.isInteger(level) || level < 0 || level >= FUNDING.length) return 'Unknown funding level';
  if (programmeLevel(s.civilizations[civId], id) === level) return 'Already funded at this level';
  if (level > 0 && !knows(s, civId, p.requires)) return `Requires ${techName(p.requires)}`;
  return true;
}
export function setProgramme(s, civId, id, level) {
  const civ = s.civilizations[civId]; const next = { ...programmesOf(civ) };
  if (level > 0) next[id] = level; else delete next[id];
  if (Object.keys(next).length) civ.programmes = next; else delete civ.programmes;
}
/** Nation-wide effects of funded programmes (added to civMods). */
export function programmeEffects(s, civId) {
  const civ = s.civilizations?.[civId]; if (!civ?.programmes) return null;
  const m = {};
  for (const p of PROGRAMMES) {
    const l = p.levels[programmeLevel(civ, p.id)]; if (!l) continue;
    if (p.id === 'court') { m.influence = (m.influence || 0) + l.influence * (1 + 0.35 * eraIdx(s, civId)); m.stability = (m.stability || 0) + l.stability; }
    if (p.id === 'health') { m.growthPct = (m.growthPct || 0) + l.growthPct; m.disasterPct = (m.disasterPct || 0) + l.disasterPct; }
    if (p.id === 'inspectors') m.adminCapacity = (m.adminCapacity || 0) + l.adminCapacity;
  }
  return m;
}
/** What the programmes do in the world each turn: rebuild, integrate, train, win friends. */
export function programmeTurn(s, civId) {
  const civ = s.civilizations?.[civId]; if (!civ?.programmes || !civ.alive) return;
  const level = (id) => PROGRAMME_BY_ID[id].levels[programmeLevel(civ, id)];
  const w = level('works');
  if (w) for (const t of owned(s, civId)) {
    const city = s.cities[t.id]; if (city?.siege) continue;
    if (t.devastation) t.devastation = Math.max(0, t.devastation - w.heal);
    if (city?.damage) city.damage = Math.max(0, city.damage - w.repair);
    if ((t.integration ?? 100) < 100 && !t.revolt) t.integration = Math.min(100, t.integration + w.integrate);
  }
  const d = level('training');
  if (d) for (const a of Object.values(s.armies)) {
    if (a.owner !== civId || a.levyUntil) continue;
    a.xp ??= {};
    for (const [u, n] of Object.entries(a.units || {})) if (n > 0 && (a.xp[u] || 0) < d.cap) a.xp[u] = Math.min(d.cap, Math.round(((a.xp[u] || 0) + d.xp) * 100) / 100);
  }
  const e = level('envoys');
  if (e) for (const [k, rel] of Object.entries(s.diplomacy || {})) {
    if (rel.status === 'war') continue;
    const [a, b] = k.split('|'); if (a !== civId && b !== civId) continue;
    const other = s.civilizations[a === civId ? b : a]; if (!other?.alive || other.isTribe) continue;
    addOpinion(s, other.id, civId, 'envoys', e.opinion, { cap: e.cap, create: false });
  }
}

/* ---------- overtime ---------- */
const itemMaterials = (s, tid, it) => {
  if (it.kind === 'unit') { const u = UNIT_BY_ID[it.id]; return Object.entries(u?.cost || {}).filter(([k]) => ['gold', 'wood', 'stone', 'food'].includes(k)).reduce((n, [, v]) => n + v, 0) * (it.count || 1); }
  const cost = it.kind === 'building' ? BUILDING_BY_ID[it.id]?.cost : it.kind === 'upgrade' ? CITY_LEVELS.find(c => c.level === it.level)?.cost : it.kind === 'rail' ? RAIL.cost : ROAD.cost;
  return Object.entries(cost || {}).filter(([k]) => ['gold', 'wood', 'stone'].includes(k)).reduce((n, [, v]) => n + v, 0);
};
/** Gold to finish the first item of a city's queue this turn, or null when there is nothing to hurry. */
export function overtimePrice(s, tid) {
  const t = s.territories[tid]; const it = s.production?.[tid]?.queue?.[0]; if (!t?.owner || !it || !(it.yearsLeft > 0)) return null;
  const left = Math.min(1, it.totalYears ? it.yearsLeft / it.totalYears : 1);
  const turns = Math.max(1, it.yearsLeft / Math.max(0.5, civPace(s, t.owner)));
  return Math.max(5, Math.ceil(itemMaterials(s, tid, it) * left * OVERTIME.materialValue + turns * OVERTIME.wage[eraIdx(s, t.owner)]));
}
export function canRushWork(s, civId, tid, qid = null) {
  if (!knows(s, civId, OVERTIME.requires)) return `Requires ${techName(OVERTIME.requires)}`;
  const t = s.territories[tid], city = s.cities[tid]; if (t?.owner !== civId) return 'Not your territory';
  if (!city || city.ruins) return 'No city here'; if (city.siege) return 'The city is under siege';
  const it = s.production?.[tid]?.queue?.[0]; if (!it) return 'Nothing is being built here';
  if (qid && it.qid !== qid) return 'Only the first work in the queue can be hurried';
  return it.yearsLeft > 0 ? true : 'This work finishes this turn';
}
export function rushWork(s, tid) { const it = s.production?.[tid]?.queue?.[0]; if (it) it.yearsLeft = 0; }
const wonderSite = (s, civId, wonderId) => (s.wonders?.inProgress?.[wonderId] || []).find(x => x.civId === civId);
/** Gold for one extra turn of work on a wonder. */
export function wonderOvertimePrice(s, civId, wonderId) {
  const w = WONDER_BY_ID[wonderId]; if (!w) return null;
  const perTurn = ((w.cost.gold || 0) + (w.cost.stone || 0)) / Math.max(2, Math.round(w.turns * paceBuildMult(s)));
  return Math.ceil(perTurn * 1.5 + OVERTIME.wage[eraIdx(s, civId)] * OVERTIME.wonderTurns);
}
export function canRushWonder(s, civId, wonderId) {
  if (!knows(s, civId, OVERTIME.requires)) return `Requires ${techName(OVERTIME.requires)}`;
  const x = wonderSite(s, civId, wonderId); if (!x) return 'You are not building this wonder';
  return x.turnsLeft > 1 ? true : 'This wonder finishes this turn';
}
export function rushWonder(s, civId, wonderId) { const x = wonderSite(s, civId, wonderId); if (x) x.turnsLeft = Math.max(1, x.turnsLeft - 1); }

/* ---------- hired companies ---------- */
/** The soldiers a company brings: the best foot soldiers this nation can train, and how many. */
export function companyOffer(s, civId) {
  const foot = availableUnits(s, civId).filter(u => !u.naval && !u.air && !u.siege && !u.mounted && (u.cost?.gold || 0) + (u.cost?.wood || 0) + (u.cost?.stone || 0) + (u.cost?.food || 0) > 0 && ['inf', 'spear', 'ranged'].includes(u.role));
  if (!foot.length) return null;
  const idx = (u) => ERA_BY_ID[u.era]?.index ?? 0;
  foot.sort((a, b) => (a.role === 'inf' ? 0 : 1) - (b.role === 'inf' ? 0 : 1) || idx(b) - idx(a) || (b.attack + b.defense) - (a.attack + a.defense) || (a.id < b.id ? -1 : 1));
  const unit = foot[0];
  const count = Math.min(COMPANIES.maxUnits, COMPANIES.minUnits + Math.floor(owned(s, civId).length / COMPANIES.perTerritories));
  const each = Object.entries(unit.cost).reduce((n, [k, v]) => n + (k === 'gold' ? v : ['wood', 'stone', 'food'].includes(k) ? v * 0.8 : v * 12), 0);
  return { unitId: unit.id, count, price: Math.ceil(each * count * COMPANIES.premium), name: eraNameOf(COMPANIES.names, s, civId) };
}
export function canHireCompany(s, civId) {
  const civ = s.civilizations[civId];
  if (!knows(s, civId, COMPANIES.requires)) return `Requires ${techName(COMPANIES.requires)}`;
  if (civ.companyHiredTurn != null && s.turn - civ.companyHiredTurn < shortDuration(s, COMPANIES.cooldown)) return `No other company is for hire until turn ${civ.companyHiredTurn + shortDuration(s, COMPANIES.cooldown)}`;
  const cap = civ.capitalId; if (!cap || s.territories[cap]?.owner !== civId || s.cities[cap]?.siege) return 'Your capital must be free to receive them';
  return companyOffer(s, civId) ? true : 'No soldiers are for hire';
}
/** The company marches in beside your capital's garrison, already seasoned. */
export function hireCompany(s, civId, offer, spawnArmy) {
  const civ = s.civilizations[civId];
  const id = spawnArmy(civId, civ.capitalId, { [offer.unitId]: offer.count }, offer.name);
  if (id && s.armies[id]) { s.armies[id].xp = { [offer.unitId]: COMPANIES.rank }; s.armies[id].hp = { [offer.unitId]: 1 }; }
  civ.companyHiredTurn = s.turn;
  return id;
}

/* ---------- buying land ---------- */
/** Why this province is not for sale to this buyer, or true. */
export function canBuyLand(s, buyerId, tid) {
  const t = s.territories[tid]; const sellerId = t?.owner; const seller = s.civilizations[sellerId];
  if (!knows(s, buyerId, LAND_SALE.requires)) return `Requires ${techName(LAND_SALE.requires)}`;
  if (!seller || sellerId === buyerId || seller.isTribe || !seller.alive) return 'Not another nation’s province';
  if (seller.isPlayer) return 'Only its owner can offer it';
  const rel = s.diplomacy?.[pairKey(buyerId, sellerId)];
  if (rel?.status === 'war') return 'You are at war';
  const wonder = Object.values(s.wonders?.built || {}).some(w => w.territoryId === tid);
  if (!wonder && !terr(tid).adj.some(n => s.territories[n]?.owner === buyerId)) return 'It does not border your land';
  if (seller.capitalId === tid) return 'A nation never sells its capital';
  const city = s.cities[tid];
  if (!wonder && city && !city.ruins && city.level > LAND_SALE.maxCityLevel) return 'The city is too great to sell';
  if (city?.siege || t.revolt) return 'The province is not at peace';
  if (owned(s, sellerId).length < LAND_SALE.minSellerLands) return 'They have too little land to sell any';
  const op = opinionOf(s, sellerId, buyerId);
  const needed = wonder ? LAND_SALE.wonderOpinion : LAND_SALE.minOpinion;
  if (op < needed) return `Their opinion of you is ${Math.round(op)}; ${needed} or better is needed`;
  const b = s.civilizations[buyerId];
  if (b.landBoughtTurn != null && s.turn - b.landBoughtTurn < LAND_SALE.buyerCooldown) return `Your next purchase can be made on turn ${b.landBoughtTurn + LAND_SALE.buyerCooldown}`;
  if (seller.landSoldTurn != null && s.turn - seller.landSoldTurn < LAND_SALE.sellerCooldown) return `They sold land recently; ask again on turn ${seller.landSoldTurn + LAND_SALE.sellerCooldown}`;
  return true;
}
/** The price a nation asks for a province: decades of its income, more for a homeland, less among friends. */
export function landPrice(s, buyerId, tid) {
  const t = s.territories[tid]; const sellerId = t?.owner; if (!sellerId) return null;
  const era = Math.max(eraIdx(s, buyerId), eraIdx(s, sellerId));
  const income = Math.max(0, territoryYield(s, tid).gold * civPace(s, sellerId));
  const home = s.territories[s.civilizations[sellerId]?.capitalId]?.cultureId;
  const core = home && (t.cultureId ?? terr(tid).cultureId) === home ? LAND_SALE.coreMarkup : 1;
  const op = opinionOf(s, sellerId, buyerId); const mood = op >= 40 ? 0.85 : op >= 10 ? 1 : 1.25;
  const level = s.cities[tid]?.ruins ? 1 : s.cities[tid]?.level || 1;
  return Math.ceil((LAND_SALE.floor[era] * (1 + 0.4 * (level - 1)) + income / shortEconomyMultiplier(s) * LAND_SALE.turnsOfIncome) * core * mood * (Object.values(s.wonders?.built || {}).some(w => w.territoryId === tid) ? LAND_SALE.wonderMarkup : 1));
}

/* ---------- AI ---------- */
const TASTE = {
  militaristic: ['training', 'works', 'inspectors', 'court', 'health', 'envoys'], economic: ['works', 'inspectors', 'health', 'court', 'envoys', 'training'],
  scientific: ['court', 'health', 'works', 'inspectors', 'envoys', 'training'], diplomatic: ['envoys', 'court', 'works', 'health', 'inspectors', 'training'],
  religious: ['court', 'works', 'health', 'envoys', 'training', 'inspectors'], balanced: ['works', 'court', 'health', 'training', 'inspectors', 'envoys'],
};
/** What an AI nation buys this turn: the fuller its treasury, the more it spends. */
export function aiSpendingOrders(s, civId, gross, { official = false } = {}) {   // official: proposed to the player by their treasurer
  const civ = s.civilizations[civId]; const st = s.resources?.[civId];
  if (!civ || !st || (civ.isPlayer && !official) || civ.isTribe || gross <= 0) return [];
  const out = []; const turnsOfIncome = (st.gold || 0) / gross; const roll = (salt, n) => hashString(`${salt}:${civId}:${s.turn}`) % n;
  const war = Object.entries(s.diplomacy || {}).some(([k, r]) => r.status === 'war' && k.split('|').includes(civId));
  // Programmes are reviewed every few turns; an empty treasury closes them at once.
  if (turnsOfIncome < 1.5 && civ.programmes) { for (const id of Object.keys(civ.programmes)) out.push({ type: 'set_programme', programmeId: id, level: 0 }); }
  else if (roll('prog', 4) === 0) {
    const order = TASTE[civ.aiArchetype] || TASTE.balanced; const rich = turnsOfIncome >= 25 ? 3 : turnsOfIncome >= 12 ? 2 : turnsOfIncome >= 4 ? 1 : 0;
    order.forEach((id, i) => {
      if (!knows(s, civId, PROGRAMME_BY_ID[id].requires)) return;
      const want = rich === 3 ? 3 : rich === 2 ? (i < 3 ? 2 : 1) : rich === 1 ? (i < 2 ? 1 : 0) : 0;
      if (want !== programmeLevel(civ, id) && (want > programmeLevel(civ, id) || turnsOfIncome < 3 || rich < 3)) out.push({ type: 'set_programme', programmeId: id, level: want });
    });
  }
  let purse = (st.gold || 0) - gross * 5; if (purse <= 0) return out;
  // Overtime: soldiers and walls first in war, otherwise whatever has longest to go.
  if (knows(s, civId, OVERTIME.requires) && turnsOfIncome >= 8) {
    const works = [];
    for (const t of owned(s, civId)) if (canRushWork(s, civId, t.id) === true) {
      const it = s.production[t.id].queue[0]; const price = overtimePrice(s, t.id); if (price == null || price > purse * 0.2) continue;
      works.push({ tid: t.id, qid: it.qid, price, v: it.yearsLeft + (war && (it.kind === 'unit' || BUILDING_BY_ID[it.id]?.effects?.walls) ? 100 : 0) });
    }
    works.sort((a, b) => b.v - a.v || (a.tid < b.tid ? -1 : 1));
    for (const w of works.slice(0, 1 + Math.floor(works.length / 6))) if (w.price <= purse) { out.push({ type: 'rush_work', territoryId: w.tid, qid: w.qid }); purse -= w.price; }
    for (const [wid, list] of Object.entries(s.wonders?.inProgress || {})) if (list.some(x => x.civId === civId) && canRushWonder(s, civId, wid) === true) {
      const price = wonderOvertimePrice(s, civId, wid); if (price <= purse * 0.2) { out.push({ type: 'rush_wonder', wonderId: wid }); purse -= price; }
    }
  }
  if (official) return out;   // hiring companies and buying land stay with the player
  // Companies: at war when they can be paid, in peace only out of a deep treasury.
  if (roll('company', war ? 3 : 9) === 0 && canHireCompany(s, civId) === true) {
    const c = companyOffer(s, civId); if (c.price <= purse * (war ? 0.5 : 0.1)) { out.push({ type: 'hire_company' }); purse -= c.price; }
  }
  // Missiles and warheads for the store, for nations large enough to keep one.
  if (roll('missiles', war ? 2 : 4) === 0) { const o = aiMissileSeries(s, civId, purse); if (o) { out.push({ type: 'build_missiles', kind: o.kind }); purse -= o.cost.gold; } }
  // Land: a province that rounds off the realm, now and then.
  if (!war && turnsOfIncome >= 10 && roll('land', 12) === 0 && knows(s, civId, LAND_SALE.requires)) {
    const seen = new Set(); let best = null; const home = s.territories[civ.capitalId]?.cultureId;
    for (const t of owned(s, civId)) for (const n of terr(t.id).adj) {
      if (seen.has(n)) continue; seen.add(n); const o = s.territories[n]; if (!o?.owner || o.owner === civId) continue;
      const mine = terr(n).adj.filter(x => s.territories[x]?.owner === civId).length; const kin = home && (o.cultureId ?? terr(n).cultureId) === home;
      const claim = !!s.claims?.[civId]?.[n]; if (!(claim || kin || mine >= 3) || canBuyLand(s, civId, n) !== true) continue;
      const price = landPrice(s, civId, n); if (price > purse * 0.4) continue;
      const v = mine + (claim ? 3 : 0) + (kin ? 2 : 0); if (!best || v > best.v || (v === best.v && n < best.tid)) best = { tid: n, v };
    }
    if (best) out.push({ type: 'diplomacy', action: 'buy_land', targetCivId: s.territories[best.tid].owner, territoryId: best.tid });
  }
  return out;
}
