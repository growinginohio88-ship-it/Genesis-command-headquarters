# Gemini Source Review — Simulation/Core 2

Includes `src/core/` and `src/sim/` JavaScript files. The simulation/core source is split across two documents to stay below the attachment-size limit.

**Source snapshot:** Honor of Empires 1.1 readable source export.

**Important:** Files are reproduced verbatim inside fenced code blocks. Review the code as supplied; do not infer omitted files.

---

## FILE 01/18 — `src/sim/ai.js`

```js
/**
 * AI planner (baseline §3 step 3 and §6): plans from the frozen pre-resolution snapshot and
 * returns ORDERS only — it never mutates CampaignState. Every order is pre-checked with the same
 * validateOrder() the player uses, so an AI order can never abort a turn.
 * Economy and construction come from the governor logic in production (the AI's territories are
 * always automated), so the planner focuses on research, expansion, recruitment, war and peace.
 */
import { LANDMARK_BY_TID } from '../data/landmarks.js';
import { TECHS, UNIT_BY_ID, GOVERNMENT_BY_ID, ERA_BY_ID, FEUDAL, settleCost, DIFFICULTY, difficultyOf } from '../data/rules.js';
import { AI_ARCHETYPES } from '../data/ai_profiles.js';
import { FAITHS, FAITH_BY_ID, BRANCH_REGIONS, IDEOLOGY_BY_ID } from '../data/faiths.js';
import { terr } from './world.js';
import { validateOrder, findPath, atWar, orderCost } from './orders.js';
import { homeRegion, faithAvailable, knows, unitsStrength, unitCount, combatUnitCount, supportUnitCount, isSupportUnit, availableUnits, unitCost, popOf, isFleet, hasHarbor, effectiveWalls } from './effects.js';
import { findFleetPath, frontOf } from './orders.js';
import { ZONES, zonesOf, pointOf, voyageTargets, canSailDeep } from './sea.js';
import { COLONY } from '../data/rules.js';
import { pairKey, hashString } from './util.js';
import { aiEmpireReady } from './transform.js';
import { DOOM_TRACKS, SPACE_BODIES, MEGAPROJECTS } from '../data/future.js';
import { WONDERS } from '../data/wonders.js';
import { COUNTER } from '../data/combat.js';
import { STRATEGIC, depositsOf } from '../data/resources.js';
import { techCost, hasLaunchComplex, strikeWeapon, futureCost } from './future.js';
import { isVisibleToCiv } from './intelligence.js';
import { victoryRace } from './victory.js';
import { maxArmyUnits, maxSupportUnits } from './command_structure.js';
const capitalOfAI = (s, civId) => { const c = s.civilizations[civId]; return c?.capitalId && s.territories[c.capitalId]?.owner === civId ? c.capitalId : Object.values(s.territories).find(t => t.owner === civId)?.id; };

const rel = (s, a, b) => s.diplomacy[pairKey(a, b)] || { status: 'peace', opinion: 0 };
/** A balanced army that answers the enemy's: fill the role furthest below its share, leaning toward counters. */
const ROLE_WEIGHT = { inf: 0.34, ranged: 0.18, spear: 0.14, cav: 0.14, lightcav: 0.06, elephant: 0.04, art: 0.1, armor: 0.22, at: 0.08, gunship: 0.05, aa: 0.04 };
function chooseUnit(s, id, units, enemies, jitter, idx = null) {
  if (!units.length) return null;
  const byRole = {}; for (const u of units) if (u.role !== 'siege') { const cur = byRole[u.role]; if (!cur || u.attack + u.defense > cur.attack + cur.defense) byRole[u.role] = u; }
  const mine = {}, theirs = {}; let line = 0, sup = 0;
  const myArmyList = idx ? (idx.armiesByOwner.get(id) || []) : Object.values(s.armies).filter(a => a.owner === id);
  for (const a of myArmyList) {
    for (const [u, n] of Object.entries(a.units)) { const d = UNIT_BY_ID[u]; if (!d || d.naval || d.air) continue; mine[d.role] = (mine[d.role] || 0) + n; d.role === 'support' ? sup += n : line += n; }
  }
  for (const e of enemies) {
    const eArmies = idx ? (idx.armiesByOwner.get(e) || []) : Object.values(s.armies).filter(a => a.owner === e);
    for (const a of eArmies) {
      if (!isVisibleToCiv(s, id, a.territoryId)) continue;
      for (const [u, n] of Object.entries(a.units)) { const d = UNIT_BY_ID[u]; if (!d || d.naval || d.air) continue; theirs[d.role] = (theirs[d.role] || 0) + n; }
    }
  }
  const myCities = idx ? (idx.citiesByOwner.get(id) || []) : Object.values(s.cities).filter(c => s.territories[c.territoryId]?.owner === id);
  for (const c of myCities) for (const [u, n] of Object.entries(c.garrison || {})) { const d = UNIT_BY_ID[u]; if (d && !d.naval && !d.air && u !== 'militia') { mine[d.role] = (mine[d.role] || 0) + n; d.role === 'support' ? sup += n : line += n; } }
  const supCap = maxSupportUnits(s, id);
  if (byRole.support && supCap > 0 && line >= 6 && sup < Math.max(1, myArmyList.length) * supCap && sup * 6 < line && jitter('support') < 0.5) return byRole.support;
  const roles = Object.keys(byRole).filter(r => ROLE_WEIGHT[r]); if (!roles.length) return units[0];
  const wsum = roles.reduce((n, r) => n + ROLE_WEIGHT[r], 0); const total = Math.max(1, roles.reduce((n, r) => n + (mine[r] || 0), 0));
  const tot = Object.values(theirs).reduce((a, b) => a + b, 0);
  const score = (r) => ROLE_WEIGHT[r] / wsum - (mine[r] || 0) / total + (tot ? Object.entries(theirs).reduce((n, [e, k]) => n + (COUNTER[r]?.[e] || 0) * k / tot, 0) * 0.5 : 0) + jitter('role' + r) * 0.05;
  return byRole[roles.sort((a, b) => score(b) - score(a))[0]];
}
function power(s, civId, idx = null) {
  let p = 0;
  const armies = idx ? (idx.armiesByOwner.get(civId) || []) : Object.values(s.armies).filter(a => a.owner === civId);
  const cities = idx ? (idx.citiesByOwner.get(civId) || []) : Object.values(s.cities).filter(c => s.territories[c.territoryId]?.owner === civId);
  for (const a of armies) if (!isFleet(a)) p += unitsStrength(s, civId, a.units, { attacking: true });
  for (const c of cities) p += unitsStrength(s, civId, c.garrison, { attacking: false }) * 0.5;
  return p;
}
/** What an observer can know of a nation's strength: sighted armies and garrisons in full, hidden garrisons
 *  guessed from population as militia, hidden field armies not at all. */
export function knownPower(s, civId, observerId) {
  if (civId === observerId) return power(s, civId);
  let p = 0;
  for (const a of Object.values(s.armies)) if (a.owner === civId && !isFleet(a) && isVisibleToCiv(s, observerId, a.territoryId)) p += unitsStrength(s, civId, a.units, { attacking: true });
  for (const c of Object.values(s.cities)) if (s.territories[c.territoryId]?.owner === civId) p += unitsStrength(s, civId, isVisibleToCiv(s, observerId, c.territoryId) ? c.garrison : guessGarrison(s, c.territoryId), { attacking: false }) * 0.5;
  return p;
}
const guessGarrison = (s, tid) => ({ militia: Math.max(1, Math.round((s.territories[tid]?.pop || 1) / 8)) });
/** Defence of a target as the attacker sees it. Walls are visible from afar; troops only within sight. */
function seenDefence(s, observerId, t, armiesByTerr = null) {
  const city = s.cities[t.id], seen = isVisibleToCiv(s, observerId, t.id);
  let d = unitsStrength(s, t.owner, seen ? (city?.garrison || {}) : city ? guessGarrison(s, t.id) : {}, { attacking: false, terrainId: t.id, walls: effectiveWalls(city) });
  if (seen) {
    const here = armiesByTerr ? (armiesByTerr.get(t.id) || []) : Object.values(s.armies).filter(x => x.territoryId === t.id);
    for (const x of here) if (x.owner === t.owner) d += unitsStrength(s, x.owner, x.units, { attacking: false, terrainId: t.id });
  }
  return d;
}
function acceptsPeace(s, civId, otherId) {
  for (const x of [civId, otherId]) { const m = s.civilizations[x]; if (m?.isMachine && s.turn < (m.machineUntil || 0)) return false; }
  const r = rel(s, civId, otherId);
  const mine = r.warScore?.[civId] || 0, theirs = r.warScore?.[otherId] || 0;
  const turns = s.turn - (r.since || 0);
  // war weariness: long wars end; a decisive winner is satisfied
  return theirs > mine + 3 || turns > 12 || power(s, civId) < knownPower(s, otherId, civId) * 0.6 || (turns > 5 && Math.abs(mine - theirs) < 3) || (turns > 6 && mine > theirs + 15);
}

export function planAI(s, expectedTurn) {
  const orders = [];
  let seq = 0;
  const owned = new Map();
  const armiesByOwner = new Map();
  const armiesByTerr = new Map();
  const citiesByOwner = new Map();
  for (const t of Object.values(s.territories)) if (t.owner) {
    if (!owned.has(t.owner)) owned.set(t.owner, []);
    owned.get(t.owner).push(t);
    const c = s.cities[t.id];
    if (c) { if (!citiesByOwner.has(t.owner)) citiesByOwner.set(t.owner, []); citiesByOwner.get(t.owner).push(c); }
  }
  for (const a of Object.values(s.armies)) {
    if (!armiesByOwner.has(a.owner)) armiesByOwner.set(a.owner, []);
    armiesByOwner.get(a.owner).push(a);
    if (!armiesByTerr.has(a.territoryId)) armiesByTerr.set(a.territoryId, []);
    armiesByTerr.get(a.territoryId).push(a);
  }
  const turnIdx = { owned, armiesByOwner, armiesByTerr, citiesByOwner };
  const powers = new Map();
  const P = (id) => { if (!powers.has(id)) powers.set(id, power(s, id, turnIdx)); return powers.get(id); };
  const pathCache = new Map();
  const cachedPath = (cid, from, to, stance) => {
    const k = `${cid}|${from}|${to}|${stance}`;
    if (!pathCache.has(k)) pathCache.set(k, findPath(s, cid, from, to, stance));
    return pathCache.get(k);
  };
  const fleetPathCache = new Map();
  const cachedFleetPath = (cid, from, to) => {
    const k = `${cid}|${from}|${to}`;
    if (!fleetPathCache.has(k)) fleetPathCache.set(k, findFleetPath(s, cid, from, to));
    return fleetPathCache.get(k);
  };
  const civs = Object.values(s.civilizations).filter(c => c.alive && !c.isPlayer).sort((a, b) => a.id.localeCompare(b.id));
  const D = difficultyOf(s), story = D === DIFFICULTY.Story;
  // The race for victory: every nation's best path. A nation close to winning becomes everyone's problem —
  // the AI gangs up on it (the player above all), harder at higher difficulty.
  const race = victoryRace(s);
  let leaderId = null, leaderPct = 0; for (const [cid, v] of race) if (v.pct > leaderPct) { leaderPct = v.pct; leaderId = cid; }
  const alarmAt = Math.max(40, Math.min(90, 70 / D.rivalry));
  const frontRunner = leaderPct >= alarmAt && s.turn > D.grace ? leaderId : null;
  const ownerOfT = (tid) => s.territories[tid]?.owner;
  /** The victory each AI nation pursues: its temperament, else whichever path it is already closest to. */
  const goalOf = (c) => {
    const a = c.aiArchetype, late = (ERA_BY_ID[c.eraId]?.index ?? 0) >= 5;
    if (a === 'militaristic') return 'domination';
    if (a === 'scientific') return late ? 'exodus' : 'cultural';
    if (a === 'economic') return late ? 'exodus' : 'cultural';
    if (a === 'religious') return 'cultural';
    if (a === 'diplomatic') return 'diplomatic';
    const best = race.get(c.id)?.path; return best === 'ascension' || !best ? 'domination' : best;
  };

  for (const civ of civs) {
    const id = civ.id;
    const mine = owned.get(id) || [];
    if (!mine.length) continue;
    const st = s.resources[id];
    const arch = AI_ARCHETYPES[civ.aiArchetype || 'balanced'] || AI_ARCHETYPES.balanced;
    const warMult = Math.max(0.5, Number(arch.warMult) || 1);
    const allyBias = Number(arch.allyBias) || 0;
    const wonderBias = Math.max(0.25, Number(arch.wonderBias) || 1);
    const spaceBias = Math.max(0.25, Number(arch.spaceBias) || 1);
    const goal = goalOf(civ);
    const eraI = ERA_BY_ID[civ.eraId]?.index ?? 0;
    const rich = !civ.isTribe && (st.gold || 0) > 1200 * (1 + eraI);
    const emit = (o) => {
      const order = { orderId: `ai-${expectedTurn}-${id}-${String(seq++).padStart(4, '0')}`, expectedTurn, civId: id, ...o };
      if (validateOrder(order, s, orders) === true) { orders.push(order); return true; }
      return false;
    };
    const jitter = (k) => (hashString(`${id}:${expectedTurn}:${k}`) % 1000) / 1000;

    // research
    const R = s.research[id];
    if (!R.current) {
      const avail = TECHS.filter(t => !t.locked && !R.known.includes(t.id) && t.requires.every(x => R.known.includes(x)));
      if (avail.length) {
        // Future Era: doomsday technology grows less tempting as the Clock nears midnight; counters more urgent once others hold the threat
        const clock = s.doomsday?.clock || 0;
        const threat = (track) => Object.keys(s.civilizations).some(o => o !== id && s.civilizations[o].alive && DOOM_TRACKS[track].techs.some(t => s.research[o]?.known.includes(t)));
        const fw = (t) => t.doomsday ? (1.1 + clock / 30) * (civ.isMachine ? 0.5 : 1.3 - civ.ai.aggression * 0.6) : t.counter ? (threat(t.counter) ? 0.6 + Math.max(0, civ.ai.aggression - 0.5) * 1.6 : 1.1) : t.repeatable ? 1.6 : 1;
        const archW = (t) => (arch.techBranches.includes(t.branch) ? 0.65 : 1.05) * (arch.victoryGoal === 'exodus' && (t.era === 'modern' || t.era === 'future') && (t.branch === 'science' || t.branch === 'naval') ? 0.72 : 1);
        const w = (t) => techCost(s, id, t) * (t.breakthrough ? 0.45 : 1) * archW(t) * (t.branch === 'military' ? 1.2 - civ.ai.aggression * 0.5 : 1) * fw(t) * (0.8 + jitter(t.id) * 0.4);
        const wt = new Map(avail.map(t => [t.id, w(t)])); // score once, then sort
        avail.sort((a, b) => wt.get(a.id) - wt.get(b.id));
        emit({ type: 'research', techId: avail[0].id });
      }
    }
    // government (Build 2.4: AI adopts era-appropriate governments across all 8 eras)
    if (!civ.isTribe) {
      const govRoll = jitter('gov-pref');
      const futurePool = govRoll < 0.34 ? ['synth_collective', 'planetary_hegemony', 'corporate_directorate'] : govRoll < 0.67 ? ['planetary_hegemony', 'democratic_republic', 'synth_collective'] : ['corporate_directorate', 'democratic_republic', 'vanguard_state'];
      const modernPool = govRoll < 0.40 ? ['democratic_republic', 'corporate_directorate', 'constitutional_monarchy'] : govRoll < 0.72 ? ['corporate_directorate', 'vanguard_state', 'democratic_republic'] : ['vanguard_state', 'military_junta', 'constitutional_monarchy'];
      const indPool = govRoll < 0.38 ? ['democratic_republic', 'constitutional_monarchy', 'absolute_monarchy'] : govRoll < 0.70 ? ['constitutional_monarchy', 'vanguard_state', 'military_junta'] : ['vanguard_state', 'military_junta', 'absolute_monarchy'];
      const renPool = govRoll < 0.35 ? ['constitutional_monarchy', 'republic', 'absolute_monarchy'] : ['absolute_monarchy', 'feudal_monarchy', 'republic'];
      const priority = [
        ...(civ.eraId === 'future' ? futurePool : []),
        ...(civ.eraId === 'modern' ? modernPool : []),
        ...(civ.eraId === 'industrial' ? indPool : []),
        ...(civ.eraId === 'renaissance' ? renPool : []),
        'feudal_monarchy', 'republic', 'monarchy', 'despotic_empire', 'city_state', 'chiefdom',
      ];
      const ownedCount = mine.length;
      const best = priority.find(g => {
        const G = GOVERNMENT_BY_ID[g];
        if (!G) return false;
        if (G.requires && !knows(s, id, G.requires)) return false;
        if (!G.eras.includes(civ.eraId)) return false;
        if (G.minTerritories && ownedCount < G.minTerritories) return false;
        return true;
      });
      if (best && civ.government !== best && !(civ.government === 'republic' && ['feudal_monarchy', 'monarchy', 'chiefdom'].includes(best))) {
        emit({ type: 'set_government', govId: best });
      }
    }
    // Medieval: a state faith — the neighbours' faith if they share one, else the region's tradition
    // Faith (Core Build 0.10): the state follows its people — the organised faith most of its land holds —
    // else the best of its own region's traditions; faiths divide along regional lines; newer faiths win converts.
    if (!civ.isTribe && knows(s, id, 'polytheism') && (!civ.faith || jitter('faith') < 0.06)) {
      const home = homeRegion(s, civ);
      const avail = FAITHS.filter(f => faithAvailable(s, id, f.id) === true);
      const share = {}; for (const t of mine) if (t.faith) share[t.faith] = (share[t.faith] || 0) + 1 / mine.length;
      const era = ERA_BY_ID[civ.eraId]?.index ?? 0;
      const zeal = (f) => (f.missionary || f.effects?.conversion) && era >= 3 ? 1.5 : 0; // the appeal of the universal faiths from the Middle Ages
      const score = (f) => f.pref + (f.origin.includes(home) ? 1 : 0) + (share[f.id] || 0) * (f.folk ? 1 : 3) + (f.folk ? -1 : 0) + zeal(f) - (f.family === 'pagan' && era >= 3 ? 1 : 0);
      const kids = avail.filter(f => f.parent && f.parent === civ.faith);
      if (!civ.faith) { const best = avail.sort((a, b) => score(b) - score(a) || a.id.localeCompare(b.id))[0]; if (best) emit({ type: 'set_faith', faithId: best.id }); }
      else if (kids.length && st.influence > 80) {
        // a schism or reformation: the region's branch, else the neighbours', else the first
        const pick = kids.find(f => BRANCH_REGIONS[f.id]?.includes(home)) ?? kids.find(f => share[f.id] > 0.3) ?? (kids.some(f => f.id === 'REL_PROTESTANT') && jitter('reformation') > 0.35 ? null : kids.sort((a, b) => b.pref - a.pref || a.id.localeCompare(b.id))[0]);
        if (pick && jitter('schism') < 0.5) emit({ type: 'set_faith', faithId: pick.id });
      } else if (st.influence > 120) {
        const cur = FAITH_BY_ID[civ.faith]; const best = avail.filter(f => f.id !== civ.faith && !f.parent).sort((a, b) => score(b) - score(a))[0];
        // kings of the old ways are won over by an organised faith that has reached them; others convert only for a clearly better fit
        // …and any ruler follows once most of the people have converted
        const peoples = avail.find(f => f.id !== civ.faith && !f.folk && (share[f.id] || 0) >= 0.55);
        if (peoples && jitter('follow') < 0.4) emit({ type: 'set_faith', faithId: peoples.id });
        else if (best && (cur?.folk ? score(best) >= 2 : score(best) >= score(cur) + 1.5) && jitter('convert') < (cur?.folk ? 0.35 : 0.2)) emit({ type: 'set_faith', faithId: best.id });
      }
    }
    if (aiEmpireReady(s, id)) emit({ type: 'transform', nodeId: 'ai_empire' });
    // influence: integrate conquests, then statecraft when rich
    for (const t of mine) if ((t.integration ?? 100) < 70 && st.influence > 40) { emit({ type: 'integrate', territoryId: t.id }); break; }
    if (!civ.isTribe && st.influence > 120) {
      if (enemiesNow(s, id).length) emit({ type: 'decision', decisionId: 'war_council' }) || emit({ type: 'decision', decisionId: 'call_levies' });
      else emit({ type: 'decision', decisionId: jitter('dec') < 0.5 ? 'patronage' : 'public_works' }) || emit({ type: 'decision', decisionId: 'festival' });
    }
    const livingGP = Object.values(s.greatPeople).filter(g => g.civId === id && g.alive).length;
    if (!civ.isTribe && livingGP < 3 && st.influence > 160 + 20 * livingGP) emit({ type: 'seek_great_person' });

    // expansion into empty land
    const settles = 1;
    const sc = settleCost(mine.length);
    if (st.influence >= sc.influence + 4 && st.gold >= sc.gold + 15 && jitter('settle') < 0.35 + civ.ai.expansion * 0.4) {
      const cands = new Map();
      for (const t of mine) for (const n of terr(t.id).adj) { const nt = s.territories[n]; if (!nt.owner) cands.set(n, (nt.pop + 1) * terr(n).fertility * (LANDMARK_BY_TID.has(n) ? 1.5 : 1)); }   // natural landmarks are prized
      const ranked = [...cands].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
      let k = 0;
      for (const [tid] of ranked) { if (k >= settles) break; if (emit({ type: 'settle', territoryId: tid })) k++; }
    }

    // recruitment: keep an army proportional to population, threat and temperament
    const pop = mine.reduce((n, t) => n + t.pop, 0);
    const enemies = Object.keys(s.civilizations).filter(o => o !== id && s.civilizations[o].alive && atWar(s, id, o));
    const threat = enemies.reduce((n, e) => n + knownPower(s, e, id), 0);
    const desired = (pop * 0.12 * (0.6 + civ.ai.aggression) * D.aiArmy + threat * 0.6) * warMult * (rich ? 1.6 : 1) * (goal === 'domination' ? 1.2 : 1);
    if (P(id) < desired && st.gold > 35 && st.manpower >= 1) {
      const units = availableUnits(s, id).filter(u => u.id !== 'militia' && !u.naval && !u.air);
      let pick = chooseUnit(s, id, units.filter(u => !u.levy), enemies, jitter, turnIdx);
      // facing walls: bring siege engines
      if (enemies.length && knows(s, id, 'siege_craft') && jitter('engines') < 0.5) {
        const walledFoes = enemies.some(e => (citiesByOwner.get(e) || []).some(c => c.walls));
        const engines = (armiesByOwner.get(id) || []).reduce((n, a) => n + Object.entries(a.units).reduce((k, [u, c]) => k + (UNIT_BY_ID[u]?.siege ? c : 0), 0), 0);
        const engine = units.filter(u => u.siege && u.role !== 'inf').sort((a, b) => b.siege * b.attack - a.siege * a.attack)[0];
        if (walledFoes && engines < 4 && engine) pick = engine;
      }
      const where = mine.filter(t => !s.cities[t.id]?.ruins && !s.cities[t.id]?.siege).sort((a, b) => (s.cities[b.id]?.buildings.includes('barracks') ? 1 : 0) - (s.cities[a.id]?.buildings.includes('barracks') ? 1 : 0) || b.pop - a.pop)[0];
      // size the order by every resource it needs (sizing by gold alone silently failed every unit that costs stone)
      const afford = (u) => { const c = unitCost(s, id, u.id); let n = Math.min(rich ? 8 : 4, Math.floor(st.manpower / (u.manpower || 0.5))); for (const [k, v] of Object.entries(c)) if (v > 0) n = Math.min(n, Math.floor((st[k] || 0) * (k === 'gold' ? 0.5 : 0.8) / v)); return n; };
      if (pick && afford(pick) < 1) pick = chooseUnit(s, id, units.filter(u => !u.levy && afford(u) >= 1), enemies, jitter, turnIdx);
      if (where && pick && afford(pick) >= 1) emit({ type: 'recruit', territoryId: where.id, unitId: pick.id, count: afford(pick) });
      if (rich && pick) { const second = mine.find(t => t.id !== where?.id && s.cities[t.id] && !s.cities[t.id].ruins && !s.cities[t.id].siege); if (second && afford(pick) >= 1) emit({ type: 'recruit', territoryId: second.id, unitId: pick.id, count: afford(pick) }); }
    }
    // turn garrisons into field armies (keep a small garrison; respect separate combat and support caps)
    const myArmiesNow = (armiesByOwner.get(id) || []).filter(a => !isFleet(a));
    const armyCap = maxArmyUnits(s, id).cap;
    const supCap = maxSupportUnits(s, id);
    const maxArmies = Math.max(1, Math.ceil(mine.length / 4)) + (rich ? 1 : 0);
    for (const t of mine) {
      const g = s.cities[t.id]?.garrison || {};
      const field = {};
      let room = armyCap, supRoom = supCap;
      for (const [u, n] of Object.entries(g)) {
        if (u === 'militia' || UNIT_BY_ID[u]?.naval) continue;
        if (isSupportUnit(u)) {
          if (n > 0 && supRoom > 0) { const take = Math.min(n, supRoom); field[u] = take; supRoom -= take; }
        } else if (n > 1 && room > 0) {
          const take = Math.min(n - 1, room); field[u] = take; room -= take;
        }
      }
      if (combatUnitCount(field) < 2) continue;
      const here = myArmiesNow.find(a => a.territoryId === t.id);
      if (!here && myArmiesNow.length < maxArmies) { if (emit({ type: 'form_army', territoryId: t.id, units: field })) break; }
    }
    // armies sharing a territory join up when combined combat & support stay within tech caps
    const seenAt = new Map();
    for (const a of [...myArmiesNow].sort((x, y) => x.id.localeCompare(y.id))) {
      if (a.order) continue;
      const into = seenAt.get(a.territoryId);
      if (into && !a.levyUntil && !s.armies[into].levyUntil && combatUnitCount(a.units) + combatUnitCount(s.armies[into].units) <= armyCap && supportUnitCount(a.units) + supportUnitCount(s.armies[into].units) <= supCap) emit({ type: 'merge_armies', armyId: a.id, intoArmyId: into }); else if (!into) seenAt.set(a.territoryId, a.id);
    }

    // war and peace
    // Industrial: one front (army group) per enemy; advance when stronger, hold when not
    if (knows(s, id, 'telegraph')) {
      for (const e of enemies) {
        const f = Object.values(s.fronts || {}).find(x => x.owner === id && x.enemy === e);
        const want = P(id) > knownPower(s, e, id) * 1.2 ? 'advance' : 'hold';
        if (f) { if (f.stance !== want) emit({ type: 'set_front', frontId: f.id, stance: want }); continue; }
        const free = Object.values(s.armies).filter(a => a.owner === id && !isFleet(a) && !frontOf(s, a.id) && !a.levyUntil);
        const share = free.slice(0, Math.max(1, Math.ceil(free.length / Math.max(1, enemies.length))));
        if (share.length) emit({ type: 'create_front', enemyCivId: e, armyIds: share.map(a => a.id), stance: want });
      }
      for (const f of Object.values(s.fronts || {})) if (f.owner === id && !enemies.includes(f.enemy)) emit({ type: 'disband_front', frontId: f.id });
    }
    // resource hunger (0.11): revealed strategic resources we hold no deposit of and are running low on — fight or trade for them
    const held = new Set(mine.flatMap(t => depositsOf(terr(t.id))));
    const hunger = civ.isTribe ? [] : STRATEGIC.filter(x => !x.space && knows(s, id, x.reveal) && !held.has(x.id) && (st[x.id] || 0) < 15).map(x => x.id);
    const prize = (tid) => hunger.filter(k => depositsOf(terr(tid)).includes(k)).length;
    const myArmies = myArmiesNow.filter(a => !frontOf(s, a.id));
    const recentlyAtWar = Object.entries(s.diplomacy).some(([k, r]) => k.split('|').includes(id) && (r.status === 'war' || (r.truceUntil || -1) > expectedTurn - 6));
    const temper = civ.ai.aggression + D.aggression + (goal === 'domination' ? 0.12 : 0);
    const warPressure = temper * warMult;
    const warlike = civ.ai.aggression >= 0.72 || goal === 'domination' || civ.aiArchetype === 'militaristic';
    const neigh = new Set();
    for (const t of mine) for (const n of terr(t.id).adj) { const o = ownerOfT(n); if (o && o !== id) neigh.add(o); }
    // Build 3.9: AI acts within diplomatic reason — wars require genuine diplomatic breakdown (or warlike personality + soured relations),
    // and nations denounce rivals to telegraph hostility before attacking.
    const frRel = frontRunner ? rel(s, id, frontRunner) : null;
    const canContestLeader = frontRunner && frontRunner !== id && neigh.has(frontRunner) && !atWar(s, id, frontRunner) && !civ.isTribe
      && !((frRel.truceUntil || -1) > expectedTurn) && frRel.status !== 'alliance'
      && knownPower(s, frontRunner, id) < P(id) * (0.9 + 0.35 * D.rivalry) && jitter('stop-leader') < 0.12 + 0.08 * D.rivalry;
    if (canContestLeader) {
      const stopThresh = warlike ? -5 : -20;
      if ((frRel.opinion || 0) <= stopThresh) emit({ type: 'diplomacy', action: 'declare_war', targetCivId: frontRunner });
      else if ((frRel.denouncedTurn == null || expectedTurn - frRel.denouncedTurn >= 10) && (frRel.opinion || 0) < 25) emit({ type: 'diplomacy', action: 'denounce', targetCivId: frontRunner });
    } else if (!enemies.length && !recentlyAtWar && expectedTurn > 4 && warPressure > (story ? 0.65 : hunger.length ? 0.40 : 0.48) && jitter('war') < 0.25) {
      const coveted = (o) => mine.some(t => terr(t.id).adj.some(n => ownerOfT(n) === o && prize(n)));
      const warOpLimit = warlike ? 0 : Math.max(-35, Math.min(-10, -25 + (warMult - 1) * 20));
      const targets = [...neigh].filter(o => { const r = rel(s, id, o); return r.status === 'peace' && !((r.truceUntil || -1) > expectedTurn) && (r.opinion || 0) < 15; })
        .map(o => [o, knownPower(s, o, id)]).filter(([o, p]) => !(s.civilizations[o].isTribe && civ.isTribe) && (s.civilizations[o].isPlayer
          ? p < P(id) * (0.5 + D.aggression + (goal === 'domination' ? 0.1 : 0)) && warPressure > 0.52 && (rel(s, id, o).opinion || 0) < (warlike ? 10 : -5)
          : p < P(id) * (0.55 + warPressure * 0.3 + (coveted(o) ? 0.15 : 0))))
        .sort((a, b) => coveted(b[0]) - coveted(a[0]) || a[1] - b[1]); // a neighbour sitting on what we lack comes first
      if (targets.length && (!s.civilizations[targets[0][0]].isPlayer || expectedTurn > D.grace)) {
        const tgt = targets[0][0];
        const tr = rel(s, id, tgt);
        const diplomaticBreakdown = (tr.opinion || 0) <= warOpLimit && (tr.opinion <= -25 || (warlike && (tr.opinion < 0 || tr.denouncedTurn != null)));
        if (diplomaticBreakdown) emit({ type: 'diplomacy', action: 'declare_war', targetCivId: tgt });
        else if ((tr.denouncedTurn == null || expectedTurn - tr.denouncedTurn >= 10) && (warlike || coveted(tgt))) emit({ type: 'diplomacy', action: 'denounce', targetCivId: tgt });
      }
    }
    // allies against the front-runner, and alliances for nations chasing World Hegemony
    if (!civ.isTribe && (goal === 'diplomatic' || (frontRunner && frontRunner !== id)) && jitter('ally') < Math.max(0.04, Math.min(0.45, (goal === 'diplomatic' ? 0.25 : 0.1) + allyBias / 200))) {
      const allyThreshold = Math.max(5, Math.min(50, 30 - allyBias * 0.5));
      const friend = [...neigh].filter(o => o !== frontRunner && !s.civilizations[o]?.isTribe && !s.civilizations[o]?.isPlayer && rel(s, id, o).status === 'peace' && rel(s, id, o).opinion >= allyThreshold)
        .sort((a, b) => rel(s, id, b).opinion - rel(s, id, a).opinion)[0];
      if (friend) emit({ type: 'diplomacy', action: 'propose_alliance', targetCivId: friend });
    }
    if (enemies.length && knows(s, id, 'feudalism') && st.influence > 40) emit({ type: 'decision', decisionId: 'call_banners' });
    for (const e of enemies) {
      const r = rel(s, id, e);
      if (knows(s, id, 'feudalism') && (r.warScore?.[id] || 0) - (r.warScore?.[e] || 0) >= FEUDAL.vassalWarscore + 5 && !s.civilizations[e].isPlayer && emit({ type: 'diplomacy', action: 'demand_vassal', targetCivId: e })) continue;
      const stubborn = e === frontRunner && (r.warScore?.[e] || 0) <= (r.warScore?.[id] || 0) + 6 && P(id) > knownPower(s, e, id) * 0.5;
      if (!stubborn && expectedTurn - (r.since || 0) > 4 && (acceptsPeace(s, id, e) || expectedTurn - (r.since || 0) > 15)) emit({ type: 'diplomacy', action: 'propose_peace', targetCivId: e });
    }
    // conduct war: idle armies attack the weakest reachable enemy territory, or fall back to defend
    if (enemies.length) {
      const enemyTerr = enemies.flatMap(e => owned.get(e) || []);
      for (const a of myArmies) {
        if (a.order) continue;
        const myStr = unitsStrength(s, id, a.units, { attacking: true, siege: true });
        let best = null, bestScore = -Infinity;
        for (const t of enemyTerr) {
          const d = Math.hypot(terr(t.id).lx - terr(a.territoryId).lx, terr(t.id).ly - terr(a.territoryId).ly);
          if (d > 120) continue;
          const def = seenDefence(s, id, t, armiesByTerr);
          const score = myStr / Math.max(1, def) - d / 60 + t.pop / 40 + prize(t.id) * 1.5; // seize the deposits we lack
          if (myStr > def * 1.1 && score > bestScore) { bestScore = score; best = t; }
        }
        if (best && cachedPath(id, a.territoryId, best.id, 'attack')) emit({ type: 'army_move', armyId: a.id, targetId: best.id, stance: jitter(a.id) < 0.15 ? 'raid' : 'attack', fate: 'occupy' });
        else if (a.territoryId !== civ.capitalId && civ.capitalId) emit({ type: 'army_move', armyId: a.id, targetId: civ.capitalId, stance: 'defend' });
      }
    }
    // sieges: storm the walls once breached or when overwhelmingly strong
    for (const a of myArmies) {
      const city = s.cities[a.territoryId];
      if (!city?.siege || city.siege.by !== id || a.order?.assault || a.order?.targetId !== a.territoryId) continue;
      const t = s.territories[a.territoryId];
      const myStr = unitsStrength(s, id, a.units, { attacking: true, siege: true });
      const def = unitsStrength(s, t.owner, city.garrison, { attacking: false, terrainId: t.id, walls: effectiveWalls(city) }) + 1 + city.level + t.pop / 12;
      if ((city.wallHp ?? 100) <= 25 ? myStr > def * 1.1 : myStr * 0.75 > def * 1.6) emit({ type: 'assault', armyId: a.id });
    }
    // seafaring: a few galleys for coastal realms; fleets blockade enemy ports in war and guard home waters in peace
    if (knows(s, id, 'sailing')) {
      const ports = mine.filter(t => hasHarbor(s, t.id) && !s.cities[t.id]?.siege);
      const coastal = mine.filter(t => terr(t.id).coastal).length;
      const navalAvail = availableUnits(s, id).filter(u => u.naval && !u.levy).sort((a, b) => (b.attack + b.defense) - (a.attack + a.defense));
      const bestShip = navalAvail[0];
      const shipCountIn = (gar) => Object.entries(gar || {}).reduce((n, [u, c]) => n + (UNIT_BY_ID[u]?.naval ? c : 0), 0);
      const fleets = (armiesByOwner.get(id) || []).filter(isFleet);
      const shipsTotal = fleets.reduce((n, a) => n + unitCount(a.units), 0) + ports.reduce((n, t) => n + shipCountIn(s.cities[t.id]?.garrison), 0);
      const want = Math.min(8, Math.ceil(coastal / 4) * (enemies.length ? 2 : 1));
      if (ports.length && bestShip && shipsTotal < want && st.gold > (bestShip.cost?.gold || 40) * 1.4 && jitter('navy') < 0.55) emit({ type: 'recruit', territoryId: ports[0].id, unitId: bestShip.id, count: 1 });
      for (const t of ports) { const ships = {}; let sc = 0; for (const [u, c] of Object.entries(s.cities[t.id]?.garrison || {})) if (UNIT_BY_ID[u]?.naval && c > 0) { ships[u] = c; sc += c; } if (sc >= 2 && fleets.length < 3) { emit({ type: 'form_army', territoryId: t.id, units: ships }); break; } }
      const home = ports[0]?.id;
      const enemyHarbors = enemies.length ? enemies.flatMap(e => (owned.get(e) || []).filter(t => hasHarbor(s, t.id))) : [];
      for (const f of fleets) {
        if (f.order) continue;
        const me = pointOf(f.territoryId);
        let target = null, bestD = Infinity;
        for (const t of enemyHarbors) {
          const d = Math.hypot(terr(t.id).lx - me.x, terr(t.id).ly - me.y);
          if (d < bestD && d < 200) { const z = zonesOf(t.id).find(z => cachedFleetPath(id, f.territoryId, z)); if (z) { bestD = d; target = z; } }
        }
        if (target && target !== f.territoryId) emit({ type: 'army_move', armyId: f.id, targetId: target, stance: 'attack' });
        else if (!target && home && f.territoryId !== home && cachedFleetPath(id, f.territoryId, home)) emit({ type: 'army_move', armyId: f.id, targetId: home, stance: 'move' });
      }
    }
    // Modern: ideology, organisations, deterrence, air power
    if (!civ.isTribe && knows(s, id, 'mass_media') && !civ.ideology) {
      const byGov = { democratic_republic: 'IDEO_LIBERALISM', constitutional_monarchy: 'IDEO_LIBERALISM', vanguard_state: 'IDEO_SOCIALISM', military_junta: 'IDEO_NATIONALISM', corporate_directorate: 'IDEO_TECHNOCRACY' };
      const pool = ['IDEO_NATIONALISM', 'IDEO_LIBERALISM', 'IDEO_SOCIALISM', 'IDEO_TECHNOCRACY', 'IDEO_ECOCENTRISM'];
      emit({ type: 'set_ideology', ideologyId: byGov[civ.government] ?? pool[Math.floor(jitter('ideo') * pool.length) % pool.length] });
    }
    if (!civ.isTribe && knows(s, id, 'international_law')) {
      const orgs = Object.values(s.organisations || {});
      const world = orgs.find(g => g.kind === 'world');
      if (world && !world.members.includes(id) && !world.members.some(m => atWar(s, id, m))) emit({ type: 'join_org', orgId: world.id });
      else if (!world && jitter('found-world') < 0.08) emit({ type: 'found_org', kind: 'world' });
      const mineOrgs = orgs.filter(g => g.members.includes(id) && g.kind !== 'world');
      const opOf = o => s.diplomacy[[id, o].sort().join('|')]?.opinion ?? 0;
      for (const kind of ['trade', 'defence']) {
        if (kind === 'defence' && !enemies.length) continue;
        const mine = orgs.find(g => g.kind === kind && g.members.includes(id));
        // Prefer a friendly bloc that will take us over standing alone
        const open = orgs.filter(g => g.kind === kind && g !== mine && opOf(g.founder) >= 20 && !g.members.some(m => atWar(s, id, m))).sort((a, b) => b.members.length - a.members.length)[0];
        if (mine && mine.members.length === 1 && open && jitter('quit-' + kind) < 0.5) emit({ type: 'leave_org', orgId: mine.id });
        else if (!mine && open) emit({ type: 'join_org', orgId: open.id });
        else if (!mine && jitter('found-' + kind) < (kind === 'trade' ? 0.03 : 0.06)) emit({ type: 'found_org', kind });
      }
      for (const g of mineOrgs) {
        const friends = Object.entries(s.diplomacy).filter(([k, r]) => k.split('|').includes(id) && r.status !== 'war' && r.opinion >= (g.kind === 'defence' ? 30 : 15)).map(([k]) => k.split('|').find(x => x !== id)).filter(o => !g.members.includes(o) && knows(s, o, 'international_law') && !s.civilizations[o]?.isPlayer);
        if (friends.length && jitter('invite' + g.id) < 0.3) emit({ type: 'diplomacy', action: 'invite_org', orgId: g.id, targetCivId: friends[0] });
      }
    }
    if (knows(s, id, 'nuclear_fission') && !civ.nuclear && st.gold > 900 && st.influence > 90) emit({ type: 'decision', decisionId: 'nuclear_deterrent' });
    if (enemies.length && civ.capitalId && !s.cities[civ.capitalId]?.siege && st.gold > 600) {
      const cap = s.cities[civ.capitalId]; const air = Object.entries(cap.garrison).reduce((n, [u, k]) => n + (UNIT_BY_ID[u]?.air ? k : 0), 0);
      const airAvail = availableUnits(s, id).filter(u => u.air && !u.bomber).sort((a, b) => (b.attack + b.defense) - (a.attack + a.defense));
      const bombAvail = availableUnits(s, id).filter(u => u.air && u.bomber).sort((a, b) => (b.attack + b.defense) - (a.attack + a.defense));
      if (airAvail[0] && air < 5) emit({ type: 'recruit', territoryId: civ.capitalId, unitId: airAvail[0].id, count: 1 });
      if (bombAvail[0] && air < 6 && st.gold > (bombAvail[0].cost?.gold || 400) * 1.4) emit({ type: 'recruit', territoryId: civ.capitalId, unitId: bombAvail[0].id, count: 1 });
    }
    // Modernise (Core Build 0.10): retrain old troops into their successors, armies at the front first
    if (!civ.isTribe && (rich || jitter('modernise') < 0.4)) {
      const stacks = [...(armiesByOwner.get(id) || []).map(a => ({ armyId: a.id, units: a.units, w: enemies.length ? 2 : 1 })),
        ...mine.filter(t => s.cities[t.id]?.garrison).map(t => ({ territoryId: t.id, units: s.cities[t.id].garrison, w: 0.5 }))].sort((a, b) => b.w - a.w);
      let done = 0; const spent = {};
      for (const sk of stacks) {
        for (const u of Object.keys(sk.units)) {
          const d = UNIT_BY_ID[u]; if (!d?.upgradesTo || d.levy) continue;
          const o = { type: 'upgrade_units', unitId: u, ...(sk.armyId ? { armyId: sk.armyId } : { territoryId: sk.territoryId }) };
          if (validateOrder({ ...o, civId: id, orderId: 'probe', expectedTurn }, s, orders) !== true) continue;
          // retrain as many as the treasury allows
          const one = orderCost(s, { ...o, count: 1, civId: id }); let n = sk.units[u];
          for (const [k, v] of Object.entries(one)) if (v > 0) n = Math.min(n, Math.floor(((st[k] || 0) - (spent[k] || 0) - (k === 'gold' ? 120 : 0)) / v));
          if (n < 1) continue; if (n < sk.units[u]) o.count = n;
          const c = orderCost(s, { ...o, civId: id });
          if (!Object.entries(c).every(([k, n]) => (st[k] || 0) - (spent[k] || 0) - n >= (k === 'gold' ? 120 : 0))) continue;
          emit(o); for (const [k, n] of Object.entries(c)) spent[k] = (spent[k] || 0) + n; if (++done >= 2) break;
        }
        if (done >= 2) break;
      }
    }
    // World Wonders race (Civ 6 style): established AI nations occasionally start an eligible Wonder
    if (!civ.isTribe && s.settings?.wondersEnabled !== false && civ.capitalId && jitter('wonder') < Math.min(0.95, (goal === 'cultural' ? 0.4 : 0.1) * wonderBias * (rich ? 2 : 1))) {
      const w = WONDERS.find(w => (st.gold || 0) >= (w.cost.gold || 0) + 120 && (st.stone || 0) >= (w.cost.stone || 0) + 25 && validateOrder({ type: 'build_wonder', territoryId: civ.capitalId, wonderId: w.id, civId: id, orderId: 'probe', expectedTurn }, s, orders) === true);
      if (w) emit({ type: 'build_wonder', territoryId: civ.capitalId, wonderId: w.id });
    }
    // Future Era: space programme, megaprojects, treaties and — when desperate or struck — weapons of mass destruction
    if (!civ.isTribe && civ.eraId === 'future') {
      const v = (o) => validateOrder({ ...o, civId: id, orderId: 'probe', expectedTurn }, s, orders) === true;
      if (knows(s, id, 'orbital_mechanics') && !hasLaunchComplex(s, id) && civ.capitalId && s.cities[civ.capitalId] && !s.production[civ.capitalId]?.queue.some(q => q.id === 'launch_complex')) { const o = { type: 'build', territoryId: civ.capitalId, buildingId: 'launch_complex' }; if (v(o)) emit(o); }
      if (jitter('launch') < Math.min(0.95, (goal === 'exodus' ? 0.85 : 0.3) * spaceBias)) { const b = SPACE_BODIES.find(b => v({ type: 'launch_colony', bodyId: b.id }) && Object.entries(futureCost(s, { type: 'launch_colony', bodyId: b.id, civId: id })).every(([k, n]) => st[k] - n >= (k === 'gold' ? 400 : 0))); if (b) emit({ type: 'launch_colony', bodyId: b.id }); }
      if (jitter('mega') < Math.min(0.95, (goal === 'exodus' ? 0.7 : 0.2) * spaceBias)) { const p = MEGAPROJECTS.find(p => v({ type: 'build_megaproject', projectId: p.id }) && st.gold - p.cost.gold > 150 && st.stone >= p.cost.stone); if (p) emit({ type: 'build_megaproject', projectId: p.id }); }
      if ((s.doomsday?.clock || 0) > 35 && jitter('treaty') < 0.3) { const k = Object.keys(DOOM_TRACKS).find(k => (s.doomsday?.holders?.[k] || 0) > 0 && v({ type: 'sponsor_treaty', track: k })); if (k) emit({ type: 'sponsor_treaty', track: k }); }
      if (enemies.length && strikeWeapon(s, id) && (s.doomsday?.clock || 0) < 85) {
        // retaliate once for a fresh strike; a first strike only when losing badly (enemy armies on our soil) and the Clock is not yet high
        const hit = s.doomsday?.struckBy?.[id]; const fresh = hit && expectedTurn - hit.turn <= 2 && enemies.includes(hit.by) && !(s.doomsday?.lastStrike?.[id] > hit.turn) ? hit.by : null;
        const invaded = (e) => Object.values(s.armies).some(a => a.owner === e && s.territories[a.territoryId]?.owner === id);
        const desperate = (s.doomsday?.clock || 0) < 70 && enemies.find(e => knownPower(s, e, id) > P(id) * 1.6 && invaded(e) && (civ.isMachine || civ.ai.aggression > 0.6));
        const target = fresh ?? desperate;
        if (target && jitter('wmd' + target) < (fresh ? 0.7 : 0.08)) {
          const tid = capitalOfAI(s, target);
          if (tid && v({ type: 'wmd_strike', territoryId: tid })) emit({ type: 'wmd_strike', territoryId: tid });
        }
      }
    }
    // Renaissance colonies: send colonists from a port to the best unclaimed coast in reach
    if (!civ.isTribe && knows(s, id, 'cartography') && st.gold > 260 && st.food > 120 && st.influence > 25 && st.manpower > 2 && jitter('colony') < 0.3) {
      const deep = canSailDeep(s, id); let best = null, bv = -1;
      for (const t of mine) {
        if (!hasHarbor(s, t.id) || s.territories[t.id].blockadedBy) continue;
        for (const c of voyageTargets(t.id, COLONY.range, deep)) {
          const T = s.territories[c]; if (T.owner) continue;
          const v = terr(c).fertility * 2 + T.pop;
          if (v > bv) { bv = v; best = c; }
        }
      }
      if (best) emit({ type: 'colonize', territoryId: best });
    }
    // feudal diplomacy: royal marriages with friendly houses; strong vassals seek independence
    if (!civ.isTribe && knows(s, id, 'feudalism') && jitter('marriage') < 0.05) {
      const cand = Object.entries(s.diplomacy).filter(([k, r]) => k.split('|').includes(id) && r.status !== 'war' && !r.marriage && r.opinion >= 10).map(([k]) => k.split('|').find(x => x !== id)).filter(o => !s.civilizations[o]?.isPlayer);
      if (cand.length) emit({ type: 'diplomacy', action: 'royal_marriage', targetCivId: cand[0] });
    }
    for (const [k, r] of Object.entries(s.diplomacy)) if (r.overlord && r.overlord !== id && k.split('|').includes(id) && P(id) > knownPower(s, r.overlord, id) * 0.9 && jitter('indep') < 0.1) emit({ type: 'diplomacy', action: 'break_alliance', targetCivId: r.overlord });
    if (civ.faith && st.influence > 150 && jitter('preach') < 0.2) emit({ type: 'decision', decisionId: 'crusade_preaching' });
    // trade and friendship
    if (!civ.isTribe && knows(s, id, 'currency') && jitter('trade') < 0.3) {
      const neigh = new Set();
      for (const t of mine) for (const n of [...terr(t.id).adj, ...terr(t.id).sea]) { const o = s.territories[n].owner; if (o && o !== id) neigh.add(o); }
      // partners holding resources we lack come first (strategic imports, 0.11)
      const lack = STRATEGIC.filter(x => knows(s, id, x.reveal) && !((st[x.id] || 0) > 10)).map(x => x.id);
      const order = [...neigh].sort((a, b) => lack.filter(k => (s.resources[b]?.[k] || 0) > 5).length - lack.filter(k => (s.resources[a]?.[k] || 0) > 5).length || a.localeCompare(b));
      for (const o of order) { const r = rel(s, id, o); if (r.status !== 'war' && !r.trade && r.opinion >= -5 && !s.civilizations[o].isTribe && knows(s, o, 'currency')) { if (emit({ type: 'diplomacy', action: 'propose_trade', targetCivId: o })) break; } }
    }
    // friendly neighbours of the player now and then offer to swap maps or share what their scouts see (0.30)
    const pid = s.playerCivilizationId, pr = s.civilizations[pid]?.alive ? rel(s, id, pid) : null;
    if (pr && !civ.isTribe && pr.status !== 'war' && !(s.civilizations[pid].offers || []).some(x => x.fromCivId === id)) {
      if (!pr.mapExchange && pr.opinion >= 15 && jitter('mapx') < 0.04) emit({ type: 'diplomacy', action: 'propose_map_exchange', targetCivId: pid });
      else if (!pr.intelligenceSharing && pr.status !== 'alliance' && pr.opinion >= 35 && jitter('intel') < 0.03) emit({ type: 'diplomacy', action: 'propose_intelligence_sharing', targetCivId: pid });
    }
  }
  // the player's automated armies (0.22): a general commands them. They fight a war you have declared, never start one,
  // strike only where they clearly outmatch the defenders, and fall back to your own land otherwise.
  for (const civ of Object.values(s.civilizations).filter(c => c.alive && c.isPlayer)) {
    const id = civ.id, enemies = enemiesNow(s, id).map(([k]) => k.split('|').find(x => x !== id)); let n = 0;
    if (!enemies.length) continue;
    const emit = (o) => { const order = { orderId: `auto-${expectedTurn}-${id}-${String(n++).padStart(3, '0')}`, expectedTurn, civId: id, ...o }; if (validateOrder(order, s, orders) === true) { orders.push(order); return true; } return false; };
    const enemyTerr = enemies.flatMap(e => owned.get(e) || []), mineT = owned.get(id) || [];
    for (const a of (armiesByOwner.get(id) || [])) {
      if (a.owner !== id || !a.auto || !a.generalId || !s.greatPeople[a.generalId]?.alive || isFleet(a) || a.levyUntil || a.order || frontOf(s, a.id)) continue;
      const here = s.cities[a.territoryId], ht = s.territories[a.territoryId];
      const myStr = unitsStrength(s, id, a.units, { attacking: true, siege: true });
      // storm a breached city we are besieging
      if (here?.siege && here.siege.by === id) {
        const def = unitsStrength(s, ht.owner, here.garrison, { attacking: false, terrainId: ht.id, walls: effectiveWalls(here) }) + 1 + here.level + ht.pop / 12;
        if ((here.wallHp ?? 100) <= 25 ? myStr > def * 1.1 : myStr * 0.75 > def * 1.6) emit({ type: 'assault', armyId: a.id });
        continue;
      }
      let best = null, bestScore = -Infinity;
      for (const t of enemyTerr) {
        const d = Math.hypot(terr(t.id).lx - terr(a.territoryId).lx, terr(t.id).ly - terr(a.territoryId).ly); if (d > 90) continue;
        const city = s.cities[t.id];
        const def = seenDefence(s, id, t, armiesByTerr);
        const score = myStr / Math.max(1, def) - d / 60 + t.pop / 40;
        if (myStr > def * 1.25 && score > bestScore) { bestScore = score; best = t; }
      }
      if (best && cachedPath(id, a.territoryId, best.id, 'attack')) emit({ type: 'army_move', armyId: a.id, targetId: best.id, stance: 'attack', fate: 'occupy' });
      else if (ht?.owner !== id && mineT.length) {
        const home = mineT.map(t => [t, Math.hypot(terr(t.id).lx - terr(a.territoryId).lx, terr(t.id).ly - terr(a.territoryId).ly)]).sort((x, y) => x[1] - y[1])[0][0];
        emit({ type: 'army_move', armyId: a.id, targetId: home.id, stance: 'defend' });
      }
    }
  }
  return orders;
}

function enemiesNow(s, id) { return Object.entries(s.diplomacy).filter(([k, r]) => r.status === 'war' && k.split('|').includes(id)); }

```

---

## FILE 02/18 — `src/sim/council_auto.js`

```js
/**
 * Honor of Empires — Build 2.1 Skill-Based State Council Automation.
 * Any system that requires ongoing effort can be handed to an appointed Council Minister
 * via a 1-tap AUTO toggle. Effectiveness scales with the Great Person's level and trait match.
 */
import { TECHS, TECH_BY_ID, UNIT_BY_ID, ERA_BY_ID } from '../data/rules.js';
import { COUNCIL_SEAT_BY_ID } from '../data/council.js';
import { councilOf, gpLevel, isSeatUnlocked } from './council.js';
import { canLearn } from './tech.js';
import { setResearch } from './research.js';
import { executeCovertOp } from './espionage.js';
import { cityEquipTier } from './military_xp.js';

export const COUNCIL_AUTO_DESC = {
  steward:        'Auto-converts unconverted provinces & boosts integration in newly conquered lands.',
  war:            'Auto-upgrades outdated army regiments & rearms armies parked in Smithy/Armorer/Foundry cities.',
  treasury:       'Auto-proposes profitable trade routes with peaceful neighbours & optimizes surplus gold.',
  science:        'Auto-selects the next optimal technology (prioritizing Era Breakthroughs) whenever research is idle.',
  infrastructure: 'Auto-repairs city damage & speeds construction in your busiest province.',
  diplomacy:      'Auto-runs Spy Networks on wartime enemies & warms relations with friendly powers.',
  logistics:      'Auto-reinforces & supplies front-line armies, reducing attrition and devastation.',
  space:          'Auto-accelerates Space Colony growth & orbital power readiness.',
};

export function isCouncilAuto(state, civId, seatId) {
  return !!state.councilAuto?.[civId]?.[seatId];
}

export function toggleCouncilAuto(state, civId, seatId) {
  if (!state?.civilizations?.[civId]?.alive) return { ok: false, reason: 'Your civilization is no longer active.' };
  const seat = COUNCIL_SEAT_BY_ID[seatId];
  if (!seat || !isSeatUnlocked(state, civId, seat)) return { ok: false, reason: 'This Council seat is not unlocked yet.' };
  if (!state?.research?.[civId]?.known?.includes('code_of_laws')) return { ok: false, reason: 'Requires technology: Code of Laws.' };
  state.councilAuto ??= {};
  state.councilAuto[civId] ??= {};
  const seats = councilOf(state, civId);
  if (!seats[seatId]) return { ok: false, reason: 'Appoint a Great Person to this Council seat first.' };
  const next = !state.councilAuto[civId][seatId];
  state.councilAuto[civId][seatId] = next;
  return { ok: true, enabled: next, summary: `${COUNCIL_SEAT_BY_ID[seatId]?.area || seatId}: Auto-management ${next ? 'ENABLED' : 'PAUSED'}.` };
}

/** Run automated actions each turn for every staffed Council seat with AUTO enabled. */
export function runCouncilAutomation(state, newsFn) {
  const pid = state.playerCivilizationId;
  const civ = state.civilizations?.[pid];
  if (!civ?.alive) return;
  const seats = councilOf(state, pid);
  const res = state.resources?.[pid];
  if (!res) return;

  const skillOf = (seatId) => {
    const gpId = seats[seatId];
    const gp = gpId ? state.greatPeople?.[gpId] : null;
    if (!gp || !gp.alive) return 0;
    const seat = COUNCIL_SEAT_BY_ID[seatId];
    if (!seat || !isSeatUnlocked(state, pid, seat)) return 0;
    const match = seat?.preferredTraits?.includes(gp.trait) ? 1.3 : 1.0;
    return Math.max(1, gpLevel(gp, state, pid) || 1) * match;
  };

  // 1. SCIENCE MINISTER: Auto-queue next optimal technology when idle
  if (isCouncilAuto(state, pid, 'science') && skillOf('science') > 0) {
    const R = state.research?.[pid];
    if (R && !R.current) {
      const avail = TECHS.filter(t => canLearn(state, pid, t.id));
      if (avail.length) {
        avail.sort((a, b) => (b.breakthrough ? 1 : 0) - (a.breakthrough ? 1 : 0) || (b.gate ? 1 : 0) - (a.gate ? 1 : 0) || (a.cost || 0) - (b.cost || 0));
        setResearch(R, avail[0].id);
      }
    }
  }

  // 2. WAR MINISTER: Auto-upgrade & rearm field armies when gold surplus permits
  if (isCouncilAuto(state, pid, 'war') && skillOf('war') > 0) {
    for (const a of Object.values(state.armies || {})) {
      if (a.owner !== pid) continue;
      // Rearm in cities with higher equipment tier
      const tier = cityEquipTier(state, pid, a.territoryId);
      if (tier > (a.equip?.w || 0) && state.territories?.[a.territoryId]?.owner === pid && (res.gold || 0) >= 80) {
        res.gold -= 35;
        a.equip = { w: tier, a: tier };
        break;
      }
      // Upgrade 1 outdated unit stack per turn if tech known & gold affordable
      for (const [uid, cnt] of Object.entries(a.units || {})) {
        const d = UNIT_BY_ID[uid];
        if (!d?.upgradesTo || cnt <= 0) continue;
        const next = UNIT_BY_ID[d.upgradesTo];
        if (!next) continue;
        const currentEra = ERA_BY_ID[civ.eraId]?.index ?? 0;
        const nextEra = ERA_BY_ID[next.era]?.index ?? 0;
        if (nextEra > currentEra) continue;
        const requirements = Array.isArray(next.requires) ? next.requires : next.requires ? [next.requires] : [];
        if (!requirements.every(req => state.research?.[pid]?.known?.includes(req))) continue;
        const cost = Math.max(15, Math.round(((next.cost?.gold || 30) - (d.cost?.gold || 10)) * 0.6 * cnt));
        if ((res.gold || 0) >= cost + 60) {
          res.gold -= cost;
          delete a.units[uid];
          a.units[next.id] = (a.units[next.id] || 0) + cnt;
          if (a.hp?.[uid] != null) { a.hp[next.id] = a.hp[uid]; delete a.hp[uid]; }
          if (a.xp?.[uid] != null) { a.xp[next.id] = a.xp[uid]; delete a.xp[uid]; }
          break;
        }
      }
    }
  }

  // 3. STEWARD: Auto-integrate conquered lands & spread state faith (if established)
  if (isCouncilAuto(state, pid, 'steward') && skillOf('steward') > 0) {
    const sk = skillOf('steward');
    const unconq = Object.values(state.territories || {}).filter(t => t.owner === pid && (t.integration ?? 100) < 100);
    if (unconq[0]) unconq[0].integration = Math.min(100, (unconq[0].integration || 50) + Math.round(4 + sk * 2));
    if (civ.faith) {
      const unconv = Object.values(state.territories || {}).find(t => t.owner === pid && t.faith !== civ.faith);
      if (unconv && (state.turn % Math.max(2, Math.round(5 - sk)) === 0)) unconv.faith = civ.faith;
    }
  }

  // 4. DIPLOMACY MINISTER: Auto-maintain Spy Networks on wartime enemies & warm relations with allies
  if (isCouncilAuto(state, pid, 'diplomacy') && skillOf('diplomacy') > 0) {
    for (const [k, rel] of Object.entries(state.diplomacy || {})) {
      if (!k.split('|').includes(pid)) continue;
      const other = k.split('|').find(x => x !== pid);
      if (rel.status === 'war' && (res.gold || 0) >= 120 && (res.influence || 0) >= 35) {
        const revealedUntil = state.spyReveals?.[pid]?.[other] || 0;
        if (revealedUntil <= state.turn) {
          executeCovertOp(state, pid, other, 'recon', newsFn);
          break;
        }
      } else if (rel.status === 'peace' && (rel.opinion || 0) > -10 && (rel.opinion || 0) < 60) {
        rel.opinion = Math.min(60, (rel.opinion || 0) + 1.5);
      }
    }
  }

  // 5. INFRASTRUCTURE MINISTER: Auto-repair city damage & clear devastation
  if (isCouncilAuto(state, pid, 'infrastructure') && skillOf('infrastructure') > 0) {
    for (const c of Object.values(state.cities || {})) {
      if (state.territories?.[c.territoryId]?.owner !== pid) continue;
      if ((c.damage || 0) > 0) c.damage = Math.max(0, c.damage - 8);
      const t = state.territories[c.territoryId];
      if ((t.devastation || 0) > 0) t.devastation = Math.max(0, t.devastation - 6);
    }
  }

  // 6. TREASURY MINISTER: Auto-open trade with friendly neighbours when peaceful
  if (isCouncilAuto(state, pid, 'treasury') && skillOf('treasury') > 0 && state.research?.[pid]?.known?.includes('currency')) {
    for (const [k, rel] of Object.entries(state.diplomacy || {})) {
      if (!k.split('|').includes(pid) || rel.status === 'war' || rel.trade) continue;
      if ((rel.opinion || 0) >= 15) { rel.trade = true; break; }
    }
  }

  // 7. LOGISTICS MINISTER: Auto-heal slight field attrition on armies
  if (isCouncilAuto(state, pid, 'logistics') && skillOf('logistics') > 0) {
    for (const a of Object.values(state.armies || {})) {
      if (a.owner !== pid || !a.hp) continue;
      for (const u of Object.keys(a.hp)) {
        if (a.hp[u] < 1) a.hp[u] = Math.min(1, Number((a.hp[u] + 0.05).toFixed(3)));
      }
    }
  }

  // 8. SPACE MINISTER: Auto-accelerate active off-world colony arrivals
  if (isCouncilAuto(state, pid, 'space') && skillOf('space') > 0 && state.space?.[pid]?.colonies) {
    for (const col of state.space[pid].colonies) {
      if (col.arriveTurn > state.turn + 1 && state.turn % 2 === 0) col.arriveTurn -= 1;
    }
  }
}

```

---

## FILE 03/18 — `src/sim/effects.js`

```js
import { fieldWorkDefensePct } from './field_works.js';
import { religionEffects } from './religion.js';
import { governanceEffects } from './governance.js';
import { GALACTIC_DOCTRINES, hasOrbitalSupremacy } from './galactic_war.js';
import { INDUSTRIAL_DOCTRINES, isDroneUnit, isArmorUnit, isArtilleryOrAirUnit } from './warfare_24.js';
import { juniorCommandersBonusPct } from './command_structure.js';
import { BATTLE_PLANS, GOLD_SKILLS, hasShoreBombardment } from './war_depth.js';
import { CULTURAL_PILLARS } from '../data/cultural_pillars.js';
import { SANDBOX_TRAIT_BY_ID } from '../data/sandbox_traits.js';
/** Modifiers, yields and strengths. Pure functions over CampaignState; shared by the
 *  simulation and the UI so the numbers the player sees are the numbers that apply. */
import { LANDMARK_BY_TID, LANDMARK_TYPES } from '../data/landmarks.js';
import { difficultyOf, BUILDING_BY_ID, GOVERNMENT_BY_ID, LAW_BY_ID, PEOPLES, BALANCE, UNIT_BY_ID, CITY_LEVELS, TECH_BY_ID, DECISION_BY_ID, ROAD, TRADE, SIEGE, COLONY, RAIL } from '../data/rules.js';
import { TRAIT_BY_ID } from '../data/cultures.js';
import { FAITH_BY_ID, FAITH_RULES, IDEOLOGY_BY_ID } from '../data/faiths.js';
import { terr } from './world.js';
import { SPACE_BODY_BY_ID, MEGAPROJECT_BY_ID, FUTURE_TECH, DOOM } from '../data/future.js';
import { TECHS, ERAS } from '../data/rules.js';
const ERA_INDEX = Object.fromEntries(ERAS.map(e => [e.id, e.index]));
import { COUNTER, ROUGH, ROUGH_PENALTY, SUPPORT } from '../data/combat.js';
import { STRATEGIC, STRATEGIC_BY_ID, RES, depositsOf } from '../data/resources.js';
import { transformationEffects, uniqueUnitFor } from './transform.js';
import { wonderEffects } from './wonders.js';
import { eventEffects } from './events.js';
import { councilEffects } from './council.js';
import { EQUIP_TIERS, RANK_BONUS_PCT, eraWarfareBonus, isEncircled } from './military_xp.js';

const add = (acc, eff) => { for (const [k, v] of Object.entries(eff || {})) if (typeof v === 'number') acc[k] = (acc[k] || 0) + v; return acc; };

/** Known-tech lookups through a Set kept beside each `known` array (rebuilt when the array grows). */
const _knownSets = new WeakMap();
export function knownSet(known) {
  if (!known) return null;
  let e = _knownSets.get(known);
  if (!e || e.n !== known.length) { e = { n: known.length, set: new Set(known) }; _knownSets.set(known, e); }
  return e.set;
}
export const knows = (state, civId, techId) => !!knownSet(state.research[civId]?.known)?.has(techId);
/** Technologies with nation-wide effects (Future Era: doomsday power, counters, Global Network…). */
const EFFECT_TECHS = TECHS.filter(t => t.effects);
/** Future Era: modifiers from technologies, Future Tech levels and finished megaprojects (WeakMap cached). */
const _futureModsCache = new WeakMap();
export function futureMods(state, civId) {
  const R = state.research?.[civId]; if (!R) return {};
  const done = state.space?.[civId]?.done ?? [];
  const sig = `${R.known.length}:${R.futureLevel || 0}:${done.length}`;
  let byCiv = _futureModsCache.get(state);
  if (!byCiv) { byCiv = new Map(); _futureModsCache.set(state, byCiv); }
  const cached = byCiv.get(civId);
  if (cached && cached.sig === sig) return cached.m;
  const m = {};
  const knownSet = new Set(R.known);
  for (const t of EFFECT_TECHS) if (knownSet.has(t.id)) add(m, t.effects);
  const lv = Math.min(FUTURE_TECH.cap, R.futureLevel || 0);
  if (lv) add(m, { researchPct: FUTURE_TECH.perLevel.researchPct * lv, goldPct: FUTURE_TECH.perLevel.goldPct * lv, stability: Math.floor(lv / FUTURE_TECH.stabilityEvery) });
  for (const id of done) add(m, MEGAPROJECT_BY_ID[id]?.effects);
  byCiv.set(civId, { sig, m });
  return m;
}
/** Off-world colonies: per-YEAR yields shipped home. */
export function spaceYield(state, civId, cm = civMods(state, civId)) {
  const out = { gold: 0, research: 0, stone: 0, influence: 0, colonies: 0 };
  const S = state.space?.[civId]; if (!S) return out;
  const mult = 1 + ((cm.spacePct || 0) + (knows(state, civId, 'terraforming') ? 25 : 0)) / 100;
  for (const c of S.colonies || []) {
    const b = SPACE_BODY_BY_ID[c.body]; if (!b || c.arriveTurn > state.turn) continue;
    for (const k of ['gold', 'research', 'stone', 'influence']) out[k] += (b.yield[k] || 0) * c.level * mult;
    out.colonies++;
  }
  return out;
}
/** World-wide penalties from a catastrophe still under way (Nuclear Winter, Runaway Climate). */
export function worldFoodPct(state, civId, coastal) {
  const D = state.doomsday; if (!D) return 0;
  let p = 0;
  if (D.winterUntil > state.turn) p += DOOM.winter.foodPct * (knows(state, civId, 'planetary_shield') ? 0.5 : 1);
  if (D.climateUntil > state.turn && !knows(state, civId, 'climate_restoration')) p += DOOM.climate.foodPct * (coastal ? 1.5 : 1);
  return p;
}
export { canEmbark as canCrossSea } from './sea.js';
/** Fleets are armies made only of naval units (Bronze Age seafaring). */
export const isFleet = (army) => !!army && Object.keys(army.units || {}).length > 0 && Object.keys(army.units).every(u => UNIT_BY_ID[u]?.naval);
export const hasHarbor = (state, tid) => !!state.cities[tid]?.buildings?.includes('harbor') && !state.cities[tid].ruins;
/** Cost of one land step from a to b: half a step on roads (a third once paved by Engineering). */
export function stepCost(state, civId, a, b) {
  if (!(state.territories[a]?.roads > 0 && state.territories[b]?.roads > 0)) return 1;
  if (!terr(a).adj.includes(b)) return 1;
  // railways carry armies only through their own and allied land
  const friendly = (t) => { const o = state.territories[t].owner; return o === civId || (o && state.diplomacy[[civId, o].sort().join('|')]?.status === 'alliance'); };
  if (state.territories[a].roads >= 2 && state.territories[b].roads >= 2 && friendly(a) && friendly(b) && knows(state, civId, 'railways')) return RAIL.stepCost;
  const romanBonus = CULTURAL_PILLARS[state.civilizations?.[civId]?.people]?.romanRoads ? 0.85 : 1;
  return (knows(state, civId, 'engineering') ? ROAD.pavedStepCost : ROAD.stepCost) * romanBonus;
}
/** Maximum number of trade agreements a nation can hold. */
export function tradeCapacity(state, civId) {
  if (!knows(state, civId, 'currency')) return 0;
  let markets = 0, harbors = 0, guilds = 0;
  for (const c of Object.values(state.cities)) if (state.territories[c.territoryId]?.owner === civId && !c.ruins) { if (c.buildings.includes('market')) markets++; if (c.buildings.includes('harbor')) harbors++; if (c.buildings.includes('guild_hall')) guilds++; }
  return TRADE.baseRoutes + guilds + (knows(state, civId, 'mercantilism') ? 1 : 0) + (Object.values(state.organisations || {}).some(o => o.kind === 'trade' && o.members.includes(civId)) ? 1 : 0) + Math.floor(markets / TRADE.perMarkets) + (harbors ? TRADE.harborBonus : 0) + (knows(state, civId, 'trade_networks') ? TRADE.networksBonus : 0);
}
export function tradeAgreements(state, civId) {
  return Object.entries(state.diplomacy).filter(([k, r]) => r.trade && k.split('|').includes(civId)).map(([k]) => k.split('|').find(x => x !== civId));
}
/** Effective wall level of a city (walls scaled by how much of them still stands). */
export const effectiveWalls = (city) => city?.walls ? city.walls * Math.max(0, city.wallHp ?? 100) / 100 : 0;
export function foodStoreCap(city) {
  return SIEGE.foodStoreBase + SIEGE.foodStorePerLevel * (city?.level || 1) + (city?.buildings?.includes('granary') ? SIEGE.granaryStore : 0);
}

/* civMods cache. Frozen states (UI snapshots, the AI's planning view) never change, so they are cached for good;
 * the working state of a turn is cached only inside pipeline stages that cannot change a nation's modifiers. */
const _modsFrozen = new WeakMap();
let _modsScope = null;
export function withModsCache(state, fn) { const prev = _modsScope; _modsScope = { state, map: new Map() }; try { return fn(); } finally { _modsScope = prev; } }
export function invalidateMods(civId) { _modsScope?.map.delete(civId); }
/** Nation-wide modifiers: government, laws, people, leader. */
export function civMods(state, civId) {
  let map = null;
  if (_modsScope && _modsScope.state === state) map = _modsScope.map;
  else if (Object.isFrozen(state)) { map = _modsFrozen.get(state); if (!map) { map = new Map(); _modsFrozen.set(state, map); } }
  if (!map) return computeCivMods(state, civId);
  let m = map.get(civId); if (!m) { m = Object.freeze(computeCivMods(state, civId)); map.set(civId, m); }
  return m;
}
function computeCivMods(state, civId) {
  const civ = state.civilizations[civId];
  const m = {};
  if (!civ) return m;
  add(m, GOVERNMENT_BY_ID[civ.government]?.effects);
  for (const l of state.lawsAndDecisions[civId]?.laws ?? []) add(m, LAW_BY_ID[l]?.effects);
  if (civ.people) add(m, PEOPLES[civ.people]?.effects);
  if (civ.people && CULTURAL_PILLARS[civ.people]) add(m, CULTURAL_PILLARS[civ.people].effects);
  if ((civ.postWarBoomUntil || 0) > (state.turn || 0)) m.growthPct = (m.growthPct || 0) + 15;
  for (const tid of civ.customTraits || []) add(m, SANDBOX_TRAIT_BY_ID[tid]?.effects);
  if (civ.galacticDoctrine) add(m, GALACTIC_DOCTRINES[civ.galacticDoctrine]?.effects);
  if (civ.industrialDoctrine && ['industrial', 'modern', 'future'].includes(civ.eraId)) add(m, INDUSTRIAL_DOCTRINES[civ.industrialDoctrine]?.effects);
  if (civ.faith) add(m, FAITH_BY_ID[civ.faith]?.effects);
  if (civ.ideology) add(m, IDEOLOGY_BY_ID[civ.ideology]?.effects);
  if (civ.nuclear) add(m, { stability: 5 });
  add(m, futureMods(state, civId));
  for (const o of Object.values(state.organisations || {})) if (o.members.includes(civId)) add(m, o.kind === 'world' ? { stability: 5, influence: 0.5 } : o.kind === 'trade' ? { tradePct: 20 } : {});
  if (knows(state, civId, 'banking')) { m.goldPct = (m.goldPct || 0) + 15; m.tradePct = (m.tradePct || 0) + 25; }
  add(m, transformationEffects(state, civId));
  add(m, wonderEffects(state, civId));
  add(m, eventEffects(state, civId));
  add(m, councilEffects(state, civId));
  add(m, governanceEffects(state, civId));
  add(m, religionEffects(state, civId));
  if (civ.eventStability) add(m, { stability: civ.eventStability });
  for (const d of state.lawsAndDecisions[civId]?.active ?? []) if (d.until > state.turn) add(m, DECISION_BY_ID[d.id]?.effects);
  if (civ.leaderGpId) {
    const gp = state.greatPeople[civ.leaderGpId];
    if (gp) add(m, TRAIT_BY_ID[gp.trait]?.leader);
  }
  if (knows(state, civId, 'philosophy')) m.researchPct = (m.researchPct || 0) + 15;
  if (knows(state, civId, 'mining')) { m.stonePct = (m.stonePct || 0) + 25; m.goldPct = (m.goldPct || 0) + 10; }
  return m;
}

/** Territory modifiers: buildings, governor, natural landmark. */
export function territoryMods(state, tid) {
  const m = {};
  const city = state.cities[tid];
  const t = state.territories[tid];
  const short = t?.owner ? state.civilizations[t.owner]?.shortages : null;
  if (city && !city.ruins) for (const b of city.buildings) { const d = BUILDING_BY_ID[b]; if (short && d?.fuel && Object.keys(d.fuel).some(k => short[k])) continue; add(m, d?.effects); } // a factory without coal stands idle
  if (t?.governorId) { const gp = state.greatPeople[t.governorId]; if (gp) add(m, TRAIT_BY_ID[gp.trait]?.governor); }
  const lm = t?.owner && LANDMARK_BY_TID.get(tid); if (lm) add(m, LANDMARK_TYPES[lm.type].effects);   // a natural landmark (0.35)
  return m;
}

export function effectiveFertility(state, tid, civId) {
  const mt = terr(tid);
  let f = mt.fertility;
  const civ = state.civilizations[civId];
  const p = civ?.people ? PEOPLES[civ.people] : null;
  if (p?.effects?.desertFertility && mt.terrain === 'desert') f = Math.max(f, p.effects.desertFertility);
  if (p?.effects?.arcticFertility && mt.terrain === 'arctic') f = Math.max(f, p.effects.arcticFertility);
  return f;
}

export function capacity(state, tid) {
  const mt = terr(tid);
  const t = state.territories[tid];
  const tm = territoryMods(state, tid);
  const level = state.cities[tid]?.level ?? 0;
  const f = effectiveFertility(state, tid, t.owner);
  // soft cap: huge, empty territories cannot hold millions (raw capacity flattens toward ~120k at village level)
  const raw = Math.max(3, mt.area * BALANCE.capacityPerArea * f);
  const base = 120 * (1 - Math.exp(-raw / 120)) * (1 + 0.25 * Math.max(0, level - 1));
  return base * (1 + (tm.capacityPct || 0) / 100) * (t.owner ? 1 : 0.6);
}

/** Per-YEAR yields of one owned territory, before nation-wide upkeep. */
export function territoryYield(state, tid) {
  const t = state.territories[tid];
  const civId = t.owner;
  const mt = terr(tid);
  const cm = civMods(state, civId);
  const tm = territoryMods(state, tid);
  const civ = state.civilizations[civId];
  const prod = (t.integration ?? 100) / 100 * (1 - (t.devastation || 0) / 100);
  const pop = t.pop;
  const f = effectiveFertility(state, tid, civId);
  let food = (BALANCE.baseFoodPerYear + pop * BALANCE.foodYieldPerYear) * (0.55 + 0.65 * f);
  let foodPct = (cm.foodPct || 0) + (tm.foodPct || 0);
  if (mt.terrain === 'plains' && knows(state, civId, 'animal_husbandry')) foodPct += 10;
  if (mt.coastal && cm.coastalFoodPct) foodPct += cm.coastalFoodPct;
  if (t.blockadedBy && tm.harbor) foodPct -= BUILDING_BY_ID.harbor.effects.foodPct; // a blockaded port loses its fishing fleet
  if (state.doomsday) foodPct += worldFoodPct(state, civId, mt.coastal);
  food *= 1 + foodPct / 100;
  const foodUse = pop * BALANCE.foodPerPopPerYear;
  let wood = BALANCE.woodBasePerYear + (tm.wood || 0) + (mt.terrain === 'woodland' ? 0.35 + (tm.wood ? 0.8 : 0) : mt.terrain === 'jungle' ? 0.25 + (tm.wood ? 0.6 : 0) : 0);
  wood *= 1 + (cm.woodPct || 0) / 100;
  let stone = BALANCE.stoneBasePerYear + (tm.stone || 0) + (mt.terrain === 'mountains' ? 0.3 + (tm.stone ? 0.6 : 0) : 0);
  stone *= 1 + (cm.stonePct || 0) / 100;
  const tax = (civ?.taxRate ?? 50) / 50; // 50% is neutral
  const blockaded = !!t.blockadedBy;
  const harborGold = blockaded && tm.harbor ? BUILDING_BY_ID.harbor.effects.gold : 0;
  let gold = (pop * BALANCE.goldPerPopPerYear * tax + (tm.gold || 0) - harborGold + (t.roads >= 2 ? RAIL.gold : t.roads > 0 ? ROAD.gold : 0)) * (1 + ((cm.goldPct || 0) + (tm.goldPct || 0)) / 100);
  const research = (tm.research || 0); // realm research adds a population term in realmYield
  const influence = (tm.influence || 0);
  return {    food: food * prod, foodUse, wood: wood * prod, stone: stone * prod, gold: gold * prod,
    research: research * prod, influence: influence * prod,
    manpower: pop * BALANCE.manpowerPerPopPerYear * (1 + (cm.manpowerPct || 0) / 100) * prod,
    stability: (tm.stability || 0),
  };
}

/** Per-YEAR realm totals including army upkeep and trade. */
const _yieldFrozen = new WeakMap();
/** Per-YEAR realm totals; cached for frozen states (UI snapshots, the AI's planning view). */
export function realmYield(state, civId) {
  if (!Object.isFrozen(state)) return computeRealmYield(state, civId);
  let map = _yieldFrozen.get(state); if (!map) { map = new Map(); _yieldFrozen.set(state, map); }
  let y = map.get(civId); if (!y) { y = Object.freeze(computeRealmYield(state, civId)); map.set(civId, y); }
  return y;
}
function computeRealmYield(state, civId) {
  const tot = { food: 0, foodUse: 0, wood: 0, stone: 0, gold: 0, research: 0, influence: 0, manpower: 0, upkeepGold: 0, upkeepFood: 0, trade: 0, pop: 0 };
  for (const t of Object.values(state.territories)) {
    if (t.owner !== civId) continue;
    const y = territoryYield(state, t.id);
    for (const k of Object.keys(y)) if (k in tot) tot[k] += y[k];
    tot.pop += t.pop;
  }
  const cm = civMods(state, civId);
  const _civ = state.civilizations?.[civId];
  const eraIdx = ERA_INDEX[_civ?.eraId] ?? 0;
  // Build 2.4 pacing: scale late-era research & industrial/future output so full campaigns run ~400-600 turns
  const eraResScale = 1 + eraIdx * 0.25 + (eraIdx >= 5 ? (eraIdx - 4) * 0.35 : 0);
  const _D = difficultyOf(state), diffPct = (_civ?.isPlayer ? _D.playerYieldPct : _D.aiYieldPct) || 0;
  tot.research = (tot.research + BALANCE.researchBasePerYear + (cm.research || 0) + BALANCE.researchSqrtPop * Math.sqrt(tot.pop)) * (1 + ((cm.researchPct || 0) + diffPct) / 100) * eraResScale;
  tot.gold *= 1 + diffPct / 100;
  if (eraIdx >= 4) {
    tot.gold *= 1 + (eraIdx - 3) * 0.28;
    tot.stone *= 1 + (eraIdx - 3) * 0.35;
  }
  const _weGold = _civ?.warExhaustion || 0;
  if (_weGold >= 25) tot.gold *= Math.max(0.75, 1 - Math.floor(_weGold / 10) / 100);
  const wonderCount = Object.values(state.wonders?.built || {}).filter(w => w.owner === civId).length;
  const partnerCount = Object.entries(state.diplomacy || {}).filter(([k, r]) => k.split('|').includes(civId) && (r.trade || r.status === 'alliance')).length;
  const stabBonus = (_civ?.stability ?? 70) >= 80 ? 0.5 : 0;
  const baseInf = BALANCE.influenceBasePerYear + eraIdx * 0.4 + wonderCount * 0.6 + Math.min(2.5, partnerCount * 0.25) + stabBonus + (cm.influence || 0);
  tot.influence = (tot.influence + baseInf) * (1 + (cm.influencePct || 0) / 100);
  // trade routes (Bronze Age): value is fixed when routes are traced each turn
  for (const r of Object.values(state.trade?.routes || {})) {
    if (r.cut || (r.a !== civId && r.b !== civId)) continue;
    let v = r.value;
    if (knows(state, civId, 'trade_networks')) v *= TRADE.networksMult;
    v *= 1 + (cm.tradePct || 0) / 100;
    tot.trade += v;
  }
  tot.gold += tot.trade;
  // colonial goods (Renaissance): every colony ships goods home
  let colonies = 0; for (const t of Object.values(state.territories)) if (t.owner === civId && t.colony) colonies++;
  tot.colonial = colonies * COLONY.goodsPerColony * (1 + ((knows(state, civId, 'mercantilism') ? COLONY.mercantilismPct : 0) + (cm.colonialPct || 0)) / 100);
  tot.gold += tot.colonial;
  // off-world colonies (Future Era)
  const sp = spaceYield(state, civId, cm);
  tot.space = sp.gold; tot.gold += sp.gold; tot.stone += sp.stone; tot.influence += sp.influence;
  tot.research += sp.research * (1 + (cm.researchPct || 0) / 100);
  const upkeepMult = 1 + (cm.upkeepPct || 0) / 100;
  for (const a of Object.values(state.armies)) if (a.owner === civId) addUpkeep(tot, a.units, upkeepMult);
  for (const c of Object.values(state.cities)) if (state.territories[c.territoryId]?.owner === civId) addUpkeep(tot, c.garrison, upkeepMult * 0.6);
  return tot;
}
function addUpkeep(tot, units, mult) {
  for (const [u, n] of Object.entries(units || {})) {
    const def = UNIT_BY_ID[u]; if (!def) continue;
    tot.upkeepGold += (def.upkeep.gold || 0) * n * mult;
    tot.upkeepFood += (def.upkeep.food || 0) * n * mult;
  }
}
export function popOf(state, civId) { let p = 0; for (const t of Object.values(state.territories)) if (t.owner === civId) p += t.pop; return p; }

export function nationStability(state, civId) {
  const cm = civMods(state, civId);
  let s = 55 + (cm.stability || 0);
  let n = 0, sum = 0;
  for (const t of Object.values(state.territories)) if (t.owner === civId) { n++; sum += territoryMods(state, t.id).stability || 0; if ((t.integration ?? 100) < 100) s -= (100 - t.integration) / 25; }
  s += n ? sum / n : 0;
  s -= Math.max(0, n - 8) * 0.8; // large realms are harder to hold
  const wars = Object.entries(state.diplomacy).filter(([k, r]) => r.status === 'war' && k.split('|').includes(civId)).length;
  s -= wars * 4;
  const _we = state.civilizations?.[civId]?.warExhaustion || 0;
  if (_we >= 25) s -= Math.min(12, Math.floor(_we / 8));
  s -= faithUnrest(state, civId, cm);
  return Math.max(0, Math.min(100, Math.round(s)));
}
/** The culture region a nation calls home (the player's from its capital's land). */
export function homeRegion(state, civ) {
  if (!civ) return null;
  if (civ.cultureId && civ.cultureId !== 'player') return civ.cultureId;
  const cap = civ.capitalId ?? Object.values(state.territories).find(t => t.owner === civ.id)?.id;
  return cap ? terr(cap).cultureId : null;
}
/** Can this nation adopt this faith? Realism: a faith must be born in your region, grow out of your own faith,
 *  or have reached you — in your own land, a neighbour, an ally or a trading partner. Returns true or a reason. */
export function faithAvailable(state, civId, fid) {
  const f = FAITH_BY_ID[fid]; const civ = state.civilizations[civId];
  if (!f || !civ) return 'Unknown faith';
  if (f.eraIndex > (ERA_INDEX[civ.eraId] ?? 0)) return `${f.name} has not yet arisen (a later era)`;
  if (f.requires && !knows(state, civId, f.requires)) return `Requires ${TECH_BY_ID[f.requires]?.name}`;
  if (f.folk || f.origin.includes('*') || f.origin.includes(homeRegion(state, civ))) return true;
  if (f.parent && civ.faith === f.parent) return true;
  const ours = Object.values(state.territories).filter(t => t.owner === civId);
  if (ours.some(t => t.faith === fid)) return true;
  const met = new Set();
  for (const t of ours) for (const n of terr(t.id).adj) { const o = state.territories[n]?.owner; if (o && o !== civId) met.add(o); }
  for (const [k, r] of Object.entries(state.diplomacy)) if ((r.trade || r.status === 'alliance') && k.split('|').includes(civId)) met.add(k.split('|').find(x => x !== civId));
  for (const o of met) if (state.civilizations[o]?.faith === fid) return true;
  return f.parent ? `Grows out of ${FAITH_BY_ID[f.parent].name}, or must reach you from a neighbour` : `${f.name} has not reached your lands or your neighbours`;
}
/** Lands holding another organised faith than the state's grow restless (Religious Tolerance halves it).
 *  Folk beliefs give a third of the unrest; a kindred faith (same family) half. */
export function faithUnrest(state, civId, cm = civMods(state, civId)) {
  const f = state.civilizations[civId]?.faith; if (!f) return 0;
  let n = 0, other = 0;
  for (const t of Object.values(state.territories)) if (t.owner === civId) { n++; if (t.faith && t.faith !== f) other += FAITH_BY_ID[t.faith]?.folk ? 0.33 : FAITH_BY_ID[t.faith]?.family === FAITH_BY_ID[f]?.family ? 0.5 : 1; }
  return n ? FAITH_RULES.unrest * other / n * (cm.tolerance ? 0.5 : 1) : 0;
}

/** Combat strength of a set of units for a civ, attacking or defending. */
/** Strategic resources (0.11): per-turn income from revealed deposits (doubled by their extraction building),
 *  the Moon's helium-3, storage caps, and fuel burned by engines and buildings. */
export function strategicIncome(state, civId) {
  const out = {}; const deposits = {};
  for (const r of STRATEGIC) { out[r.id] = 0; deposits[r.id] = 0; }
  const known = (r) => knows(state, civId, r.reveal);
  for (const t of Object.values(state.territories)) {
    if (t.owner !== civId) continue;
    const city = state.cities[t.id];
    for (const id of depositsOf(terr(t.id))) {
      const r = STRATEGIC_BY_ID[id]; if (!known(r)) continue;
      deposits[id]++;
      const ext = city && !city.ruins && city.buildings.includes(r.extract);
      out[id] += RES.perDeposit * (ext ? RES.extractMult : 1) * ((t.integration ?? 100) >= 50 ? 1 : 0.5);
    }
  }
  for (const r of STRATEGIC) if (r.trickle && known(r)) out[r.id] += r.trickle; // local smiths, scrap and herds
  for (const c of state.space?.[civId]?.colonies ?? []) { const y = RES.space[c.body]; if (y && c.arriveTurn <= state.turn) for (const [k, v] of Object.entries(y)) out[k] += v * c.level; }
  const burn = {};
  for (const a of Object.values(state.armies)) if (a.owner === civId) for (const [u, n] of Object.entries(a.units)) { const f = UNIT_BY_ID[u]?.fuel; if (f) for (const [k, v] of Object.entries(f)) burn[k] = (burn[k] || 0) + v * n; }
  for (const c of Object.values(state.cities)) if (state.territories[c.territoryId]?.owner === civId && !c.ruins) for (const b of c.buildings) { const f = BUILDING_BY_ID[b]?.fuel; if (f) for (const [k, v] of Object.entries(f)) burn[k] = (burn[k] || 0) + v; }
  const cap = Object.fromEntries(STRATEGIC.map(r => [r.id, RES.capBase + RES.capPerDeposit * deposits[r.id]]));
  return { income: out, deposits, burn, cap, revealed: STRATEGIC.filter(known).map(r => r.id) };
}
/** Share of each combat role in a force (by unit count; support, ships and aircraft excluded). */
export function roleShares(units) {
  const out = {}; let n = 0;
  for (const [u, c] of Object.entries(units || {})) { const d = UNIT_BY_ID[u]; if (!d || c <= 0 || d.naval || d.air || d.role === 'support') continue; out[d.role] = (out[d.role] || 0) + c; n += c; }
  if (n) for (const k of Object.keys(out)) out[k] /= n;
  return out;
}
/** Support units' effects on their army, scaled by how much of the line they can cover. */
export function supportOf(units) {
  let line = 0; const out = { attackPct: 0, defensePct: 0, siegePct: 0, casualtyPct: 0, airDefPct: 0 };
  for (const [u, c] of Object.entries(units || {})) { const d = UNIT_BY_ID[u]; if (d && !d.naval && !d.air && d.role !== 'support' && !d.support) line += c; }
  for (const [u, c] of Object.entries(units || {})) {
    const d = UNIT_BY_ID[u]; if (!d?.support || c <= 0) continue;
    const cover = Math.min(1, c * (d.cover || 6) / Math.max(1, line));
    for (const [k, v] of Object.entries(d.support)) out[k] += v * cover;
  }
  return out;
}
/** How a unit fares against a force: its role's counters, weighted by the enemy's make-up. */
export function counterMult(role, vsShares) {
  const row = COUNTER[role]; if (!row || !vsShares) return 1;
  let m = 1; for (const [r, sh] of Object.entries(vsShares)) m += (row[r] || 0) * sh;
  return Math.max(0.35, m);
}
export function unitsStrength(state, civId, units, { attacking, terrainId = null, walls = 0, general = null, siege = false, vsMounted = false, naval = false, air = false, vs = null, battleTerrain = null, army = null } = {}) {
  const cm = civMods(state, civId);
  const civ = state.civilizations[civId];
  const vsShares = vs ? roleShares(vs) : null;
  const rough = (() => { const id = battleTerrain || terrainId; const mt = id && !naval ? terr(id) : null; return mt ? (ROUGH[mt.terrain] || 0) : 0; })();
  let s = 0;
  for (const [u, n] of Object.entries(units || {})) {
    const d = UNIT_BY_ID[u]; if (!d || n <= 0) continue;
    if (!!d.naval !== naval) continue; // galleys fight at sea, soldiers on land
    if (!!d.air !== air) continue;     // aircraft fight for the skies (air superiority), not in the line
    const hpFrac = army?.hp?.[u] ?? 1;
    let v = (attacking ? d.attack : d.defense) * n * Math.max(0.05, Math.min(1, hpFrac));
    const eqTier = attacking ? (army?.equip?.w || 0) : (army?.equip?.a || 0);
    if (eqTier > 0) v *= 1 + ((EQUIP_TIERS[eqTier]?.[attacking ? 'atkPct' : 'defPct'] || 0) / 100);
    const rk = Math.min(9, Math.floor(army?.xp?.[u] || 0));
    if (rk > 0) v *= 1 + (rk * RANK_BONUS_PCT) / 100;
    const uu = uniqueUnitFor(state, civId, u);
    if (uu) {
      let uPct = (attacking ? uu.attackPct : uu.defensePct) || 0;
      const bt = (battleTerrain || terrainId) && !naval ? terr(battleTerrain || terrainId)?.terrain : null;
      if (uu.terrain && bt === uu.terrain) uPct += uu.terrainBonusPct || 0;
      if (siege && uu.siegeBonusPct) uPct += uu.siegeBonusPct;
      v *= 1 + uPct / 100;
    }
    if (siege && d.siege) v *= d.siege;
    if (d.fuel && civ?.shortages && Object.keys(d.fuel).some(k => civ.shortages[k])) v *= RES.shortageMult; // out of fuel
    if (!naval && !air) {
      if (d.role === 'support') v *= SUPPORT.combatShare;
      else if (vsShares && !siege) v *= counterMult(d.role, vsShares);
      if (rough && ROUGH_PENALTY[d.role]) v *= 1 - ROUGH_PENALTY[d.role] * rough;
      if (rough && d.rough) v *= 1 + 0.25 * rough;
      if (siege && !d.siege && d.role !== 'inf' && d.role !== 'support') v *= 0.7; // horses and guns cannot climb walls
    }
    if (cm['role_' + d.role]) v *= 1 + cm['role_' + d.role] / 100; // role bonuses from technology (0.15)
    if (d.mounted && general && TRAIT_BY_ID[general.trait]?.general?.mountedPct) v *= 1 + TRAIT_BY_ID[general.trait].general.mountedPct / 100;
    if (civ?.industrialDoctrine && ['industrial', 'modern', 'future'].includes(civ.eraId)) {
      const idoc = INDUSTRIAL_DOCTRINES[civ.industrialDoctrine];
      if (attacking && idoc?.armorAttackPct && isArmorUnit(d, u)) v *= 1 + idoc.armorAttackPct / 100;
      if (attacking && idoc?.artAirAttackPct && isArtilleryOrAirUnit(d, u)) v *= 1 + idoc.artAirAttackPct / 100;
    }
    s += v;
  }
  let pct = attacking ? (cm.attackPct || 0) : (cm.defensePct || 0);
  if (naval) pct += cm.navalPct || 0; if (air) pct += cm.airPct || 0; if (siege) pct += cm.siegePct || 0;
  if (!naval && !air) { const sp = supportOf(units); pct += attacking ? sp.attackPct : sp.defensePct; if (siege) pct += sp.siegePct; }
  if (general) { const g = TRAIT_BY_ID[general.trait]?.general || {}; const cRank = Math.max(1, Math.min(10, general.commanderRank || (1 + Math.floor((general.xp || 0) / 2)))); pct += (cRank - 1) * 3 + (attacking ? (g.attackPct || 0) : (g.defensePct || 0)); if (siege) pct += g.siege || 0; }
  if (army?.juniorIds?.length) pct += juniorCommandersBonusPct(state, army, { attacking, siege });
  if (!attacking && terrainId && !naval && terr(terrainId)) {
    const mt = terr(terrainId);
    const terrDef = { mountains: 30, woodland: 15, jungle: 20, plains: 0, desert: 5, arctic: 10 }[mt.terrain] || 0;
    pct += terrDef + (PEOPLES[civ?.people]?.effects?.defenseTerrain?.[mt.terrain] || 0);
  }
  if (!attacking && walls) pct += walls * SIEGE.wallBonusPct;
  if (!attacking && terrainId && !naval && !air) pct += fieldWorkDefensePct(state, terrainId, { attackerUnits: vs });
  // Smithy (0.32 review): troops fighting in a territory with a Smithy are better armed (+10% defence)
  if (!attacking && terrainId && !naval && !air && state.territories[terrainId]?.owner === civId) pct += territoryMods(state, terrainId).unitStrength || 0;
  const doc = eraWarfareBonus(state, civId, units, { attacking, vs, naval, air });
  if (doc.pct) pct += doc.pct;
  if (army && !naval && !air && isEncircled(state, army, terr)) pct -= 25;
  if (army && !naval && !air && army.lowSupply) pct -= 20;
  if (attacking && !naval && !air && (battleTerrain || terrainId) && hasShoreBombardment(state, civId, battleTerrain || terrainId)) pct += 15;
  if (army && !naval && !air && army.battlePlan && BATTLE_PLANS[army.battlePlan]) {
    const bp = BATTLE_PLANS[army.battlePlan];
    pct += attacking ? bp.atkPct : bp.defPct;
    if (siege) pct += bp.siegePct || 0;
    if (attacking && bp.cavArmorBonus && Object.keys(units || {}).some(u => units[u] > 0 && (UNIT_BY_ID[u]?.mounted || isArmorUnit(UNIT_BY_ID[u], u)))) pct += bp.cavArmorBonus;
  }
  if (general?.goldSkill && GOLD_SKILLS[general.goldSkill]) {
    const gs = GOLD_SKILLS[general.goldSkill];
    pct += attacking ? gs.atkPct : gs.defPct;
    if (siege) pct += gs.siegePct || 0;
  }
  if (army && !naval && !air && army.opStance) {
    const btId = battleTerrain || terrainId || army.territoryId;
    const bt = btId ? terr(btId)?.terrain : null;
    if (army.opStance === 'ambush' && (bt === 'woodland' || bt === 'mountains')) pct += 25;
    if (army.opStance === 'forced_march' && !attacking) pct -= 15;
  }
  if (army && (army.ionStunnedUntil || 0) > (state.turn || 0)) pct -= 25;
  if (civ?.eraId === 'future' && !naval && !air) {
    if (civ.galacticDoctrine) {
      const gdoc = GALACTIC_DOCTRINES[civ.galacticDoctrine];
      if (gdoc && Object.keys(units || {}).some(uid => units[uid] > 0 && UNIT_BY_ID[uid] && gdoc.unitMatch(UNIT_BY_ID[uid]))) pct += gdoc.unitBonusPct || 0;
    }
    if (hasOrbitalSupremacy(state, civId)) pct += 15;
  }
  return s * (1 + pct / 100);
}

export const unitCount = (units) => Object.values(units || {}).reduce((a, b) => a + b, 0);
export const isSupportUnit = (u) => UNIT_BY_ID[u]?.role === 'support';
export const combatUnitCount = (units) => Object.entries(units || {}).reduce((a, [u, n]) => a + (isSupportUnit(u) ? 0 : (n || 0)), 0);
export const supportUnitCount = (units) => Object.entries(units || {}).reduce((a, [u, n]) => a + (isSupportUnit(u) ? (n || 0) : 0), 0);
/** Soldiers per unit: a regiment of 500 early on, ten thousand per division by the World Wars. */
const ERA_MEN = { ancient: 500, bronze: 600, iron: 800, medieval: 1000, renaissance: 2000, industrial: 10000, modern: 12000, future: 10000 };
export const menPerUnit = (u) => { if (isDroneUnit(u)) return 0; const d = UNIT_BY_ID[u]; return d?.men ?? (d?.levy ? 1000 : ERA_MEN[TECH_BY_ID[d?.requires]?.era] ?? 500); };
export const menOf = (units, hp = null) => Object.entries(units || {}).reduce((a, [u, n]) => a + (UNIT_BY_ID[u]?.naval ? 0 : Math.round(n * menPerUnit(u) * (hp ? Math.max(0.05, Math.min(1, hp[u] ?? 1)) : 1))), 0);
export const landCount = (units) => Object.entries(units || {}).reduce((a, [u, n]) => a + (UNIT_BY_ID[u]?.naval ? 0 : n), 0);
export const armySpeed = (state, army) => {
  let sp = Infinity;
  for (const [u, n] of Object.entries(army.units)) if (n > 0) sp = Math.min(sp, UNIT_BY_ID[u]?.speed ?? 1);
  if (!isFinite(sp)) sp = 1;
  const gp = army.generalId ? state.greatPeople[army.generalId] : null;
  if (gp && TRAIT_BY_ID[gp.trait]?.general?.speed) sp += TRAIT_BY_ID[gp.trait].general.speed;
  let docSpeed = 0;
  const civ = state.civilizations?.[army.owner];
  if (civ?.industrialDoctrine === 'blitzkrieg' && ['industrial', 'modern', 'future'].includes(civ.eraId)) {
    if (Object.entries(army.units || {}).some(([u, n]) => n > 0 && isArmorUnit(UNIT_BY_ID[u], u))) docSpeed = 1;
  }
  const _sp = (sp); return Math.max(1, _sp + docSpeed + (army?.opStance === 'forced_march' ? 1 : army?.opStance === 'ambush' ? -1 : 0));
};

export function cityLevelInfo(level) { return CITY_LEVELS.find(c => c.level === level) ?? CITY_LEVELS[0]; }
export function nextCityLevel(state, tid) {
  const city = state.cities[tid]; if (!city) return null;
  const nxt = CITY_LEVELS.find(c => c.level === city.level + 1);
  if (!nxt) return null;
  const owner = state.territories[tid].owner;
  const techOk = !nxt.requires || knows(state, owner, nxt.requires);
  const popOk = state.territories[tid].pop >= nxt.minPop;
  return { ...nxt, techOk, popOk, techName: nxt.requires ? TECH_BY_ID[nxt.requires]?.name : null };
}

export function availableBuildings(state, tid) {
  const city = state.cities[tid]; const t = state.territories[tid]; if (!city || !t?.owner) return [];
  const queued = new Set((state.production[tid]?.queue ?? []).filter(q => q.kind === 'building').map(q => q.id));
  const slots = cityLevelInfo(city.level).slots;
  const used = city.buildings.filter(b => !BUILDING_BY_ID[b]?.effects?.walls && !BUILDING_BY_ID[b]?.free).length;
  const { BUILDINGS } = BUILDINGS_REF;
  return BUILDINGS.filter(b => {
    if (city.buildings.includes(b.id) || queued.has(b.id)) return false;
    if (b.requires && !knows(state, t.owner, b.requires)) return false;
    if (b.coastal && !terr(tid).coastal) return false;
    if (b.replaces && !city.buildings.includes(b.replaces)) return false;
    if (!b.replaces && !b.effects.walls && !b.free && used + [...queued].filter(q => !BUILDING_BY_ID[q]?.effects?.walls && !BUILDING_BY_ID[q]?.free).length >= slots) return false;
    if (b.effects.walls && b.id === 'palisade' && (city.buildings.includes('stone_walls') || city.buildings.includes('fortress_walls'))) return false;
    return true;
  });
}
import { BUILDINGS } from '../data/rules.js';
const BUILDINGS_REF = { BUILDINGS };

export function availableUnits(state, civId) {
  return Object.values(UNIT_BY_ID).filter(u => !u.requires || knows(state, civId, u.requires));
}
export function unitCost(state, civId, unitId) {
  const u = UNIT_BY_ID[unitId];
  const cm = civMods(state, civId);
  const f = u.mounted && cm.mountedCostPct ? 1 + cm.mountedCostPct / 100 : 1;
  return Object.fromEntries(Object.entries(u.cost).map(([k, v]) => [k, Math.round(v * f)]));
}

```

---

## FILE 04/18 — `src/sim/events.js`

```js
/**
 * Dynamic Historical Events simulation engine (Build 1.0).
 * Evaluates era, technology, war/peace, economy, and wonder triggers each turn,
 * queues player decisions, applies chosen outcomes & timed modifiers, and logs to Chronicle.
 */
import { HISTORICAL_EVENTS, EVENT_BY_ID } from '../data/events.js';
import { wondersOf } from './wonders.js';

export function ensureHistEvents(state) {
  if (!state.histEvents) state.histEvents = { pending: {}, seen: [], lastTurn: {}, activeMods: {} };
  if (!state.histEvents.pending) state.histEvents.pending = {};
  if (!Array.isArray(state.histEvents.seen)) state.histEvents.seen = [];
  if (!state.histEvents.lastTurn) state.histEvents.lastTurn = {};
  if (!state.histEvents.activeMods) state.histEvents.activeMods = {};
  return state.histEvents;
}

export function eventEffects(state, civId) {
  const mods = state.histEvents?.activeMods?.[civId] || [];
  const out = {};
  for (const m of mods) {
    if (m.until <= state.turn) continue;
    for (const [k, v] of Object.entries(m.effects || {})) {
      if (typeof v === 'number') out[k] = (out[k] || 0) + v;
    }
  }
  return out;
}

function isAtWar(state, civId) {
  return Object.entries(state.diplomacy || {}).some(([k, r]) => r.status === 'war' && k.split('|').includes(civId));
}

function isBuildingWonder(state, civId) {
  const W = wondersOf(state);
  return Object.values(W.inProgress || {}).some(list => list.some(x => x.civId === civId));
}

/** Check and trigger a contextual historical event for the player on End Turn. */
export function advanceHistoricalEvents(state, rng, addNews) {
  const mode = state.settings?.eventsMode || 'Standard';
  if (mode === 'Off') return;
  const E = ensureHistEvents(state);
  const pid = state.playerCivilizationId;
  const civ = state.civilizations[pid];
  if (!civ?.alive) return;

  // Prune expired modifiers
  for (const [cid, list] of Object.entries(E.activeMods)) {
    E.activeMods[cid] = (list || []).filter(m => m.until > state.turn);
  }

  // Don't stack multiple pending events for the player
  if (E.pending[pid]) return;

  const cooldown = mode === 'Rich' ? 5 : 9;
  const last = E.lastTurn[pid] ?? -99;
  if (state.turn < 3 || state.turn - last < cooldown) return;

  const chance = mode === 'Rich' ? 0.45 : 0.28;
  if (rng() > chance) return;

  const known = state.research[pid]?.known || [];
  const gold = state.resources[pid]?.gold || 0;
  const war = isAtWar(state, pid);
  const bWonder = isBuildingWonder(state, pid);

  const candidates = HISTORICAL_EVENTS.filter(ev => {
    if (E.seen.includes(ev.id)) return false;
    if (ev.era && ev.era !== civ.eraId) return false;
    if (ev.minTurn && state.turn < ev.minTurn) return false;
    if (ev.reqTech && !known.includes(ev.reqTech)) return false;
    if (ev.cultureMatch) {
      const label = `${civ.displayName || ''} ${civ.people || ''} ${civ.cultureGroup || ''}`;
      if (!ev.cultureMatch.test(label)) return false;
    }
    if (ev.condition === 'at_war' && !war) return false;
    if (ev.condition === 'at_peace' && war) return false;
    if (ev.condition === 'rich' && gold < 220) return false;
    if (ev.condition === 'building_wonder' && !bWonder) return false;
    return true;
  });

  if (!candidates.length) return;
  const pick = candidates[Math.floor(rng() * candidates.length)];
  E.pending[pid] = {
    id: pick.id,
    turn: state.turn + 1,
    title: pick.title,
    subtitle: pick.subtitle,
    text: pick.text,
    choices: pick.choices.map(c => ({ label: c.label, note: c.note })),
  };
  E.lastTurn[pid] = state.turn;
  if (addNews) addNews({ kind: 'event', text: `Historical Event: ${pick.title} — ${pick.subtitle}.`, civIds: [pid], importance: 2, eventId: pick.id, eventTitle: pick.title, eventSubtitle: pick.subtitle, eventStage: 'triggered' });
}

export function validateEventChoice(state, civId, eventId, choiceIdx) {
  if (!state.civilizations?.[civId]?.alive) return 'Your civilization is no longer active';
  const pend = state.histEvents?.pending?.[civId];
  if (!pend || pend.id !== eventId) return 'No matching active event';
  const ev = EVENT_BY_ID[eventId];
  if (!ev || !ev.choices[choiceIdx]) return 'Invalid choice';
  return true;
}

export function applyEventChoice(state, civId, eventId, choiceIdx, addNews) {
  if (validateEventChoice(state, civId, eventId, choiceIdx) !== true) return false;
  const E = ensureHistEvents(state);
  const ev = EVENT_BY_ID[eventId];
  const ch = ev?.choices?.[choiceIdx];
  if (!ev || !ch) return false;
  const r = state.resources[civId];
  const civ = state.civilizations[civId];
  const inst = ch.instant || {};
  if (r) {
    if (inst.gold) r.gold = Math.max(0, (r.gold || 0) + inst.gold);
    if (inst.food) r.food = Math.max(0, (r.food || 0) + inst.food);
    if (inst.stone) r.stone = Math.max(0, (r.stone || 0) + inst.stone);
    if (inst.influence) r.influence = Math.max(0, (r.influence || 0) + inst.influence);
  }
  if (inst.stability && civ) {
    civ.eventStability = Math.max(-25, Math.min(25, (civ.eventStability || 0) + inst.stability));
  }
  if (inst.wonderBoost && state.wonders?.inProgress) {
    for (const list of Object.values(state.wonders.inProgress)) {
      for (const x of list) {
        if (x.civId === civId) x.turnsLeft = Math.max(1, x.turnsLeft - inst.wonderBoost);
      }
    }
  }
  if (ch.mod) {
    if (!E.activeMods[civId]) E.activeMods[civId] = [];
    E.activeMods[civId].push({ id: ev.id, name: ev.title, until: state.turn + (ch.mod.turns || 8), effects: { ...ch.mod.effects } });
  }
  if (!E.seen.includes(ev.id)) E.seen.push(ev.id);
  delete E.pending[civId];
  if (addNews && civ) {
    addNews({ kind: 'event', text: `${civ.displayName} chose "${ch.label}" during ${ev.title}.`, civIds: [civId], importance: 1, eventId: ev.id, eventTitle: ev.title, eventSubtitle: ev.subtitle, eventStage: 'resolved', eventChoice: ch.label });
  }
  return true;
}

```

---

## FILE 05/18 — `src/sim/field_works.js`

```js
/**
 * Honor of Empires — Build 2.2 Era-Evolving Field Fortifications,
 * Fortified River/Bridge Bottlenecks, and 1-Tile Long-Range Artillery Barrage.
 */
import { UNIT_BY_ID, ERA_BY_ID, TECH_BY_ID } from '../data/rules.js';
import { applyArmyCasualties } from './military_xp.js';

export const FIELD_WORKS = [
  {
    id: 'watchtower',
    name: 'Border Watchtowers',
    icon: '🗼',
    minEra: 'ancient',
    requires: 'masonry',
    cost: { gold: 25, wood: 20 },
    defPct: 12,
    sightBonus: 1,
    text: '+12% territory defence and extends border sight +1 ring.',
  },
  {
    id: 'bridge_fort',
    name: 'Fortified Bridgehead',
    icon: '🌉',
    minEra: 'iron',
    requires: 'engineering',
    cost: { gold: 45, stone: 30, wood: 15 },
    defPct: 20,
    riverPenalty: 25,
    text: 'Funnels attackers into a brutal bridge fight (−25% attacker strength without Engineers; +20% defence).',
  },
  {
    id: 'star_redoubt',
    name: 'Bastion Redoubt',
    icon: '⛫',
    minEra: 'renaissance',
    requires: 'bastion_forts',
    cost: { gold: 70, stone: 50 },
    defPct: 25,
    text: 'Earthen-and-stone field bastion (+25% territory defence).',
  },
  {
    id: 'trenches',
    name: 'Field Trench Line & Bunkers',
    icon: '🪖',
    minEra: 'industrial',
    requires: 'machine_guns',
    maxLevel: 3,
    cost: { gold: 80, stone: 40 },
    defPctPerLevel: 15, // Lv1 +15%, Lv2 +30%, Lv3 +45%
    text: 'Digs visible zigzag trenches & pillboxes on the map (+15% defence per level, up to +45% at Lv.3).',
  },
  {
    id: 'aa_nest',
    name: 'Flak & AA Emplacement',
    icon: '⌖',
    minEra: 'industrial',
    requires: 'aviation',
    cost: { gold: 90, stone: 35 },
    defPct: 8,
    airDefPct: 60,
    text: 'Heavy anti-aircraft emplacements (+60% local air defence, +8% ground defence).',
  },
  {
    id: 'laser_bunker',
    name: 'Hardened Orbital Bunker',
    icon: '🛡',
    minEra: 'future',
    requires: 'orbital_mechanics',
    cost: { gold: 220, stone: 90 },
    defPct: 40,
    airDefPct: 80,
    text: 'Reinforced sci-fi defense grid (+40% ground defence, +80% air/orbital defence).',
  },
];

export const FIELD_WORK_BY_ID = Object.fromEntries(FIELD_WORKS.map(w => [w.id, w]));

/** Total defensive bonus % from all built field works on territory `tid`. */
export function fieldWorkDefensePct(state, tid, { attackerUnits = null } = {}) {
  const t = state.territories?.[tid];
  if (!t?.fieldWorks) return 0;
  let pct = 0;
  const fw = t.fieldWorks;
  if (fw.watchtower) pct += FIELD_WORK_BY_ID.watchtower.defPct;
  if (fw.star_redoubt) pct += FIELD_WORK_BY_ID.star_redoubt.defPct;
  if (fw.trenches) pct += Math.min(3, fw.trenches) * FIELD_WORK_BY_ID.trenches.defPctPerLevel;
  if (fw.aa_nest) pct += FIELD_WORK_BY_ID.aa_nest.defPct;
  if (fw.laser_bunker) pct += FIELD_WORK_BY_ID.laser_bunker.defPct;
  if (fw.bridge_fort) {
    pct += FIELD_WORK_BY_ID.bridge_fort.defPct;
    // Funneling bridgehead penalty unless attacker brought Engineers / Bridging / Hover / Air-Assault!
    const hasEngineers = attackerUnits && Object.entries(attackerUnits).some(([u, n]) => n > 0 && /engineer|sapper|pioneer|grav|air_assault|odst/.test(u));
    if (!hasEngineers) pct += FIELD_WORK_BY_ID.bridge_fort.riverPenalty;
  }
  return pct;
}

/** Build or upgrade a Field Fortification directly on an owned territory (via commitImmediate). */
export function buildFieldWork(state, civId, tid, workId) {
  const w = FIELD_WORK_BY_ID[workId];
  if (!w) return { ok: false, reason: 'Unknown fortification.' };
  const t = state.territories?.[tid];
  if (!t || t.owner !== civId) return { ok: false, reason: 'You must own this territory.' };
  const civ = state.civilizations?.[civId];
  const curEra = ERA_BY_ID[civ?.eraId]?.index ?? 0;
  const minEra = ERA_BY_ID[w.minEra]?.index ?? 0;
  if (curEra < minEra) return { ok: false, reason: `Requires ${ERA_BY_ID[w.minEra]?.name || w.minEra}.` };
  if (w.requires && !state.research?.[civId]?.known?.includes(w.requires)) {
    return { ok: false, reason: `Requires technology: ${TECH_BY_ID[w.requires]?.name || w.requires}.` };
  }

  t.fieldWorks ??= {};
  const curLv = t.fieldWorks[workId] || 0;
  const maxLv = w.maxLevel || 1;
  if (curLv >= maxLv) return { ok: false, reason: `${w.name} already at maximum level (${maxLv}).` };

  const res = state.resources?.[civId];
  for (const [k, v] of Object.entries(w.cost || {})) {
    const need = Math.round(v * (1 + curLv * 0.45));
    if ((res?.[k] || 0) < need) return { ok: false, reason: `Need ${need} ${k}.` };
  }
  for (const [k, v] of Object.entries(w.cost || {})) {
    res[k] -= Math.round(v * (1 + curLv * 0.45));
  }
  t.fieldWorks[workId] = curLv + 1;
  const place = state.cities?.[tid]?.name || tid;
  return { ok: true, summary: `${w.name}${maxLv > 1 ? ` Lv.${curLv + 1}` : ''} constructed in ${place}!` };
}

/** True if an army contains long-range Artillery or Siege guns capable of 1-tile distant bombardment. */
export function armyArtilleryPower(army) {
  if (!army?.units) return 0;
  let p = 0;
  for (const [u, n] of Object.entries(army.units)) {
    if (n <= 0) continue;
    const d = UNIT_BY_ID[u];
    if (d && (d.role === 'art' || d.role === 'siege')) p += (d.attack + (d.siege || 0)) * n;
  }
  return Math.round(p);
}

/**
 * Fire a 1-Tile Long-Range Artillery Barrage from `armyId` onto adjacent hostile territory `targetTid`.
 * Inflicts casualties, damages walls & trenches, without entering melee!
 */
export function fireArtilleryBarrage(state, civId, armyId, targetTid, terrFn, newsFn) {
  const a = state.armies?.[armyId];
  if (!a || a.owner !== civId) return { ok: false, reason: 'Army not found.' };
  const artP = armyArtilleryPower(a);
  if (artP <= 0) return { ok: false, reason: 'This army has no Artillery or Siege units.' };
  const geo = terrFn ? terrFn(a.territoryId) : null;
  if (!geo || !(geo.adj || []).includes(targetTid)) return { ok: false, reason: 'Target must be an adjacent territory (range 1).' };
  const t = state.territories?.[targetTid];
  if (!t || !t.owner || t.owner === civId) return { ok: false, reason: 'Target must be a hostile territory.' };
  const rel = state.diplomacy?.[[civId, t.owner].sort().join('|')];
  if (rel?.status !== 'war') return { ok: false, reason: 'You must be at war with this nation.' };

  if ((a.lastBarrageTurn || -1) >= state.turn) return { ok: false, reason: 'This army already fired an artillery barrage this turn.' };
  const res = state.resources?.[civId];
  const shellCost = Math.max(15, Math.min(75, Math.round(artP * 0.35)));
  if ((res?.gold || 0) < shellCost) return { ok: false, reason: `Need ${shellCost} Gold for munitions.` };

  res.gold -= shellCost;
  a.lastBarrageTurn = state.turn;

  const dmgFrac = Math.min(0.26, Math.max(0.10, 0.08 + artP / 450));
  let hitCount = 0;
  for (const ea of Object.values(state.armies || {})) {
    if (ea.territoryId === targetTid && ea.owner === t.owner) {
      applyArmyCasualties(ea, dmgFrac);
      hitCount++;
    }
  }
  const city = state.cities?.[targetTid];
  if (city && !city.ruins) {
    if (city.walls) city.wallHp = Math.max(0, (city.wallHp ?? 100) - Math.round(18 + artP / 20));
    city.damage = Math.min(85, (city.damage || 0) + 10);
  }
  if (t.fieldWorks?.trenches && artP >= 40) {
    t.fieldWorks.trenches = Math.max(0, t.fieldWorks.trenches - 1);
  }
  t.devastation = Math.min(80, (t.devastation || 0) + 12);

  const place = city?.name || targetTid;
  const summary = `Artillery Barrage from ${a.name} shelled ${place} (−${Math.round(dmgFrac * 100)}% to ${hitCount || 'garrison'}, fortifications battered).`;
  if (newsFn) newsFn({ kind: 'battle', text: `💥 ${summary}`, civIds: [civId, t.owner], territoryId: targetTid, importance: 2 });
  return { ok: true, summary, fromTid: a.territoryId, toTid: targetTid };
}

```

---

## FILE 06/18 — `src/sim/galactic_war.js`

```js
/**
 * Honor of Empires — Future Era Orbital & Planetary Theatre Warfare.
 * Original grand-strategy sci-fi warfare: Orbital Supremacy, Planetary Shield Generators,
 * 3 Galactic Military Doctrines, and 4 Direct Theatre Operations (Orbital Drop,
 * Orbital Plasma Barrage, Ion Cannon Shield-Breaker, and Orbital Sector Blockade).
 */
import { UNIT_BY_ID } from '../data/rules.js';
import { applyArmyCasualties } from './military_xp.js';

export const GALACTIC_DOCTRINES = {
  imperial_armada: {
    id: 'imperial_armada',
    name: 'Hegemony Fleet Doctrine',
    icon: '❖',
    cost: 25,
    effects: { siegePct: 15, navalPct: 15 },
    unitMatch: (u) => /walker|dreadnought|siege_mech|antimatter|battlestation/.test(u.id),
    unitBonusPct: 22,
    text: 'Star Dreadnoughts & Heavy Walkers: +22% Walkers & Void Dreadnoughts, +15% siege & fleet power.',
  },
  rebel_alliance: {
    id: 'rebel_alliance',
    name: 'Coalition Strike Doctrine',
    icon: '✦',
    cost: 25,
    effects: { defensePct: 10, influence: 0.5 },
    unitMatch: (u) => u.air || u.elite || /starfighter|commando|odst|stealth|scout/.test(u.id),
    unitBonusPct: 25,
    text: 'Starfighters & Strike Commandos: +25% Starfighters, Stealth Wings & SpecOps, +10% defence.',
  },
  grand_republic: {
    id: 'grand_republic',
    name: 'Vanguard Exo-Corps',
    icon: '⛨',
    cost: 25,
    effects: { buildSpeed: 20, manpowerPct: 15 },
    unitMatch: (u) => /powered_armour|exo|grav|hover_tank|mech|plasma_infantry/.test(u.id),
    unitBonusPct: 18,
    text: 'Combined-Arms Exo-Corps: +18% Powered Armour & Hover Armour, +20% build speed, −25% Orbital Drop cost.',
  },
};

export const GALACTIC_OPS = [
  {
    id: 'orbital_drop',
    name: 'Orbital Drop Assault',
    icon: '🚀',
    cost: { gold: 180, influence: 12 },
    needsOrbit: false,
    blockedByShield: true,
    text: 'Drop-pod an elite Orbital Trooper & Powered Armour strike force straight behind enemy lines.',
  },
  {
    id: 'turbolaser_barrage',
    name: 'Orbital Plasma Barrage',
    icon: '⚡',
    cost: { gold: 160, influence: 10 },
    needsOrbit: true,
    blockedByShield: true,
    text: 'Requires Orbital Supremacy. Batters fortress walls (−50% HP) and inflicts 25% casualties on defenders.',
  },
  {
    id: 'ion_cannon',
    name: 'Ion Cannon Shield-Breaker',
    icon: '🛰',
    cost: { gold: 150, influence: 12 },
    needsOrbit: false,
    blockedByShield: false,
    text: 'Disables the target city’s Planetary Shield for 3 turns and ion-stuns enemy armour & walkers (−25% combat).',
  },
  {
    id: 'orbital_blockade',
    name: 'Orbital Sector Blockade',
    icon: '🛡',
    cost: { gold: 120, influence: 8 },
    needsOrbit: false,
    blockedByShield: false,
    text: 'Locks down the sector from orbit for 3 turns: cuts supply (Encirclement −25%) and halts enemy reinforcement.',
  },
];

export const GALACTIC_OP_BY_ID = Object.fromEntries(GALACTIC_OPS.map(o => [o.id, o]));

const ORBITAL_IDS = new Set([
  'starfighter_wing', 'stealth_starfighter', 'orbital_battlestation',
  'void_dreadnought', 'carrier_dreadnought', 'aegis_orbital_ship',
  'orbital_bomber', 'drone_swarm', 'hunter_drone_hives',
]);

const ORBITAL_CACHE = new WeakMap();
/** Compute a nation's total Orbital / Space Fleet Power (cached per state & turn for fast Future turns). */
export function orbitalPower(state, civId) {
  let c = ORBITAL_CACHE.get(state);
  if (!c || c.turn !== state.turn) {
    const byCiv = {};
    const addUnits = (owner, units) => {
      if (!owner || !units) return;
      let sum = 0;
      for (const [u, n] of Object.entries(units)) {
        if (n <= 0 || !ORBITAL_IDS.has(u)) continue;
        const d = UNIT_BY_ID[u];
        if (d) sum += (d.attack + d.defense) * n;
      }
      if (sum) byCiv[owner] = (byCiv[owner] || 0) + sum;
    };
    for (const a of Object.values(state.armies || {})) addUnits(a.owner, a.units);
    for (const city of Object.values(state.cities || {})) {
      const ow = state.territories?.[city.territoryId]?.owner;
      if (ow) addUnits(ow, city.garrison);
    }
    for (const [id, sp] of Object.entries(state.space || {})) {
      let b = (sp?.colonies?.length || 0) * 40 + (sp?.done?.includes('orbital_ring') ? 180 : 0);
      if (b) byCiv[id] = (byCiv[id] || 0) + b;
    }
    c = { turn: state.turn, byCiv };
    ORBITAL_CACHE.set(state, c);
  }
  return Math.round(c.byCiv[civId] || 0);
}

/** True if `civId` holds Orbital Supremacy over `enemyId` (or globally if enemyId omitted). */
export function hasOrbitalSupremacy(state, civId, enemyId = null) {
  const mine = orbitalPower(state, civId);
  if (mine <= 0) return false;
  if (!enemyId) return mine >= 80;
  const theirs = orbitalPower(state, enemyId);
  return mine > theirs * 1.1;
}

/** True if a territory currently has an active, un-disabled Planetary Shield Generator. */
export function hasActivePlanetaryShield(state, tid) {
  const c = state.cities?.[tid];
  if (!c || c.ruins) return false;
  if (!(c.buildings || []).includes('shield_generator')) return false;
  return (c.shieldDisabledUntil || 0) <= (state.turn || 0);
}

export function galacticOpCost(state, civId, opId) {
  const op = GALACTIC_OP_BY_ID[opId];
  if (!op) return { gold: 999, influence: 999 };
  const doc = state.civilizations?.[civId]?.galacticDoctrine;
  const mult = (opId === 'orbital_drop' && doc === 'grand_republic') ? 0.75 : 1;
  return {
    gold: Math.round((op.cost.gold || 0) * mult),
    influence: Math.round((op.cost.influence || 0) * mult),
  };
}

/** Set a Future Era nation's Galactic Military Doctrine. */
export function setGalacticDoctrine(state, civId, doctrineId) {
  const doc = GALACTIC_DOCTRINES[doctrineId];
  if (!doc) return { ok: false, reason: 'Unknown doctrine.' };
  const civ = state.civilizations?.[civId];
  if (!civ?.alive || civ.eraId !== 'future' || !state.research?.[civId]?.known?.includes('orbital_mechanics')) return { ok: false, reason: 'Requires an active civilization with Orbital Mechanics (Future Era).' };
  if (civ.galacticDoctrine === doctrineId) return { ok: false, reason: 'Already adopted.' };
  const res = state.resources?.[civId];
  if ((res?.influence || 0) < doc.cost) return { ok: false, reason: `Need ${doc.cost} Influence.` };
  res.influence -= doc.cost;
  civ.galacticDoctrine = doctrineId;
  return { ok: true, summary: `Adopted ${doc.name}.` };
}

/** Execute one of the 4 Orbital Theatre Operations on target territory `tid`. */
export function executeGalacticOp(state, civId, tid, opId, newsFn) {
  const op = GALACTIC_OP_BY_ID[opId];
  if (!op) return { ok: false, reason: 'Unknown orbital operation.' };
  const civ = state.civilizations?.[civId];
  if (!civ?.alive || civ.eraId !== 'future' || !state.research?.[civId]?.known?.includes('orbital_mechanics')) return { ok: false, reason: 'Requires an active civilization with Orbital Mechanics (Future Era).' };
  const t = state.territories?.[tid];
  if (!t || !t.owner || t.owner === civId || !state.civilizations?.[t.owner]?.alive) return { ok: false, reason: 'Target must be territory owned by a living hostile civilization.' };
  const relKey = [civId, t.owner].sort().join('|');
  if (state.diplomacy?.[relKey]?.status !== 'war') return { ok: false, reason: 'You must be at war with this nation.' };

  const dropUnits = civ.galacticDoctrine === 'rebel_alliance'
    ? { odst_troopers: 2, neural_commandos: 1 }
    : { odst_troopers: 2, powered_armour: 2 };
  if (opId === 'orbital_drop' && Object.keys(dropUnits).some(id => !UNIT_BY_ID[id])) {
    return { ok: false, reason: 'Orbital drop roster is incomplete; required unit definitions are missing.' };
  }
  const cost = galacticOpCost(state, civId, opId);
  const res = state.resources?.[civId];
  if (!res || (res.gold || 0) < cost.gold || (res.influence || 0) < cost.influence) {
    return { ok: false, reason: `Need ${cost.gold} Gold and ${cost.influence} Influence.` };
  }

  state.galacticOpCd ??= {};
  const cdKey = `${civId}|${opId}`;
  if ((state.galacticOpCd[cdKey] || -1) >= state.turn) {
    return { ok: false, reason: `${op.name} already executed this turn.` };
  }

  if (op.needsOrbit && !hasOrbitalSupremacy(state, civId, t.owner)) {
    return { ok: false, reason: `Requires Orbital Supremacy over ${state.civilizations[t.owner]?.displayName || 'enemy'} (build Starfighters, Battlestations, or Void Dreadnoughts).` };
  }
  if (op.blockedByShield && hasActivePlanetaryShield(state, tid)) {
    return { ok: false, reason: 'Blocked by an active Planetary Shield Generator! Fire an Ion Cannon Shield-Breaker first, or assault with ground walkers.' };
  }

  res.gold -= cost.gold;
  res.influence -= cost.influence;
  state.galacticOpCd[cdKey] = state.turn;

  const city = state.cities?.[tid];
  const place = city?.name || tid;
  let summary = '';

  if (opId === 'orbital_drop') {
    const id = `drop_${state.turn}_${Object.keys(state.armies || {}).length + 1}`;
    const units = dropUnits;
    state.armies ??= {};
    state.armies[id] = {
      id,
      owner: civId,
      name: `${civ.displayName} Orbital Strike Corps`,
      territoryId: tid,
      units,
      hp: Object.fromEntries(Object.keys(units).map(u => [u, 1])),
      xp: Object.fromEntries(Object.keys(units).map(u => [u, 2])),
      equip: { w: 3, a: 3 },
      order: { stance: 'attack', targetId: tid, fate: 'occupy' },
    };
    summary = `Orbital Drop Assault landed in ${place}! Elite drop-troopers deployed behind enemy lines.`;
  } else if (opId === 'turbolaser_barrage') {
    if (city) {
      city.wallHp = Math.max(0, (city.wallHp ?? 100) - 50);
      city.damage = Math.min(90, (city.damage || 0) + 22);
    }
    t.devastation = Math.min(85, (t.devastation || 0) + 20);
    let hitArmies = 0;
    for (const a of Object.values(state.armies || {})) {
      if (a.territoryId === tid && a.owner === t.owner) {
        applyArmyCasualties(a, 0.25);
        hitArmies++;
      }
    }
    summary = `Orbital Plasma Barrage struck ${place}: walls −50%, ${hitArmies ? `${hitArmies} enemy corps hammered (−25%)` : 'garrison & infrastructure scorched'}.`;
  } else if (opId === 'ion_cannon') {
    if (city) city.shieldDisabledUntil = (state.turn || 0) + 3;
    let stunned = 0;
    for (const a of Object.values(state.armies || {})) {
      if (a.territoryId === tid && a.owner === t.owner) {
        a.ionStunnedUntil = (state.turn || 0) + 2;
        stunned++;
      }
    }
    summary = `Ion Cannon hit ${place}: Planetary Shield disabled for 3 turns${stunned ? ` and ${stunned} enemy force(s) ion-stunned (−25% combat)` : ''}!`;
  } else if (opId === 'orbital_blockade') {
    t.orbitalBlockadeUntil = (state.turn || 0) + 3;
    summary = `Orbital Sector Blockade established over ${place} for 3 turns (defenders encircled & cut off from supply).`;
  }

  if (newsFn) {
    newsFn({
      kind: 'battle',
      text: `${op.icon} ${summary}`,
      civIds: [civId, t.owner],
      territoryId: tid,
      importance: 3,
    });
  }

  return { ok: true, summary };
}

```

---

## FILE 07/18 — `src/sim/governance.js`

```js
/**
 * Honor of Empires — Build 2.0 Government-Driven Leadership & Politics Engine.
 * Your active Government determines the live political mini-system:
 *  - Dynastic (Monarchy, Feudal, Absolute, Constitutional, Autocratic, Theocracy):
 *      Ruling Dynasty bloodline, Sovereign, Family Members, 1-tap Designate Heir (Rome: Total War style),
 *      Royal Match, and Adopt Veteran General.
 *  - Democratic / Republican (Republic, City-State, Democratic Republic):
 *      Term-based Elections, 3 Political Factions (Civic Reformers, National Hawks, Mercantile Coalition),
 *      Candidate Endorsements & Approval Rating.
 *  - Clan / Tribal (Clan Council, Warlord Rule, Khaganate, Chiefdom):
 *      Chieftain/Khan, Clan Unity meter, Call Assembly & Name Champion Successor.
 *  - Regime / Directorate (Vanguard State, Military Junta, Corporate Directorate):
 *      Supreme Leader/CEO, 3 Power Blocs, Loyalty balance & Directive Shift.
 *  - Galactic / Neural (Planetary Hegemony, Neural Consensus):
 *      Arch-Chancellor / Core Matrix, Sector Mandate & Grand Directive.
 */
import { CULTURES } from '../data/cultures.js';

export const GOV_SYSTEM_OF = {
  tribal_council: 'clan',
  tribal_despotism: 'clan',
  tribal_horde: 'clan',
  chiefdom: 'clan',
  monarchy: 'dynasty',
  feudal_monarchy: 'dynasty',
  absolute_monarchy: 'dynasty',
  constitutional_monarchy: 'dynasty',
  despotic_empire: 'dynasty',
  theocracy: 'dynasty',
  republic: 'democracy',
  city_state: 'democracy',
  democratic_republic: 'democracy',
  vanguard_state: 'regime',
  military_junta: 'regime',
  corporate_directorate: 'regime',
  planetary_hegemony: 'galactic',
  synth_collective: 'galactic',
};

export const LEADER_TRAITS = [
  { id: 'just',        name: 'The Just',        effects: { stability: 6, influence: 0.3 },        text: '+6 stability, +0.3 influence/yr' },
  { id: 'conqueror',   name: 'The Conqueror',   effects: { attackPct: 10, manpowerPct: 10 },      text: '+10% attack, +10% manpower' },
  { id: 'builder',     name: 'The Builder',     effects: { buildSpeed: 20, goldPct: 8 },          text: '+20% build speed, +8% gold' },
  { id: 'scholar',     name: 'The Wise',        effects: { researchPct: 15, influence: 0.2 },     text: '+15% research, +0.2 influence/yr' },
  { id: 'merchant',    name: 'The Magnificent', effects: { goldPct: 15, tradePct: 20 },           text: '+15% gold, +20% trade' },
  { id: 'defender',    name: 'The Iron-Willed', effects: { defensePct: 12, stability: 4 },        text: '+12% defence, +4 stability' },
  { id: 'reformer',    name: 'The Reformer',    effects: { researchPct: 10, buildSpeed: 15 },     text: '+10% research, +15% build speed' },
  { id: 'diplomat',    name: 'The Peacemaker',  effects: { influence: 0.6, tradePct: 15 },        text: '+0.6 influence/yr, +15% trade' },
];
export const LEADER_TRAIT_BY_ID = Object.fromEntries(LEADER_TRAITS.map(t => [t.id, t]));

export const ELECTION_PARTIES = [
  { id: 'reformers',   name: 'Civic Reformers',      icon: '📜', effects: { researchPct: 15, stability: 5 },       text: '+15% research, +5 stability' },
  { id: 'hawks',       name: 'National Hawks',       icon: '⚔', effects: { attackPct: 12, manpowerPct: 15 },      text: '+12% attack, +15% manpower' },  { id: 'merchants',   name: 'Mercantile Coalition', icon: '💰', effects: { goldPct: 15, tradePct: 25, buildSpeed: 10 }, text: '+15% gold, +25% trade, +10% build speed' },
];
export const PARTY_BY_ID = Object.fromEntries(ELECTION_PARTIES.map(p => [p.id, p]));

export const DIRECTIVES = [
  { id: 'expansion',  name: 'Imperial Expansion',   icon: '⚔', effects: { attackPct: 12, manpowerPct: 15 },      text: '+12% attack, +15% manpower' },
  { id: 'prosperity', name: 'Industrial Prosperity',icon: '🏛', effects: { goldPct: 15, buildSpeed: 20 },         text: '+15% gold, +20% build speed' },
  { id: 'science',    name: 'Frontier Science',     icon: '✦', effects: { researchPct: 20, influence: 0.4 },     text: '+20% research, +0.4 influence/yr' },
];
export const DIRECTIVE_BY_ID = Object.fromEntries(DIRECTIVES.map(d => [d.id, d]));

function pickName(civ, seed) {
  const cult = CULTURES.find(c => c.id === civ?.cultureId) || CULTURES[seed % CULTURES.length];
  const pool = cult?.people || ['Aurelius', 'Helena', 'Cassian', 'Valeria', 'Marcus', 'Livia'];
  return pool[Math.abs(seed) % pool.length];
}

function makePerson(civ, seed, age, role = 'heir') {
  const tr = LEADER_TRAITS[Math.abs(seed * 7 + 3) % LEADER_TRAITS.length];
  return {
    id: `ldr_${Math.abs(seed).toString(36)}_${age}`,
    name: pickName(civ, seed),
    age,
    traitId: tr.id,
    role,
    legitimacy: 70 + (Math.abs(seed) % 25),
  };
}

export function govSystemOf(civ) {
  return GOV_SYSTEM_OF[civ?.government || 'tribal_council'] || 'clan';
}

/** Ensure a civilization has an initialized governance record matching its current government. */
export function ensureGovernance(state, civId) {
  state.governance ??= {};
  const civ = state.civilizations?.[civId];
  if (!civ) return null;
  const sys = govSystemOf(civ);
  let g = state.governance[civId];
  const seedBase = (civId.length * 131 + (state.turn || 1) * 37 + (civ.displayName?.length || 5) * 17);

  if (!g) {
    const ruler = makePerson(civ, seedBase, 32, 'ruler');
    const dynName = `House of ${ruler.name.split(' ')[0]}`;
    g = state.governance[civId] = {
      system: sys,
      dynastyName: dynName,
      ruler,
      heirs: [
        makePerson(civ, seedBase + 11, 18, 'heir'),
        makePerson(civ, seedBase + 29, 14, 'heir'),
      ],
      designatedHeirId: null,
      legitimacy: 82,
      unity: 80,
      partyId: 'reformers',
      nextElectionTurn: (state.turn || 0) + 5,
      electionDue: false,
      candidates: [],
      approval: 74,
      directiveId: 'prosperity',
      blocLoyalty: 78,
    };
    g.designatedHeirId = g.heirs[0].id;
  }

  // Sync system type if the player changed their government
  if (g.system !== sys) {
    g.system = sys;
    if (sys === 'dynasty' && (!g.heirs || !g.heirs.length)) {
      g.heirs = [makePerson(civ, seedBase + 13, 19, 'heir'), makePerson(civ, seedBase + 31, 15, 'heir')];
      g.designatedHeirId = g.heirs[0].id;
    }
    if (sys === 'democracy') {
      g.nextElectionTurn = (state.turn || 0) + 4;
      g.electionDue = false;
      g.candidates = buildCandidates(civ, seedBase);
    }
  }
  return g;
}

function buildCandidates(civ, seed) {
  return ELECTION_PARTIES.map((p, i) => ({
    id: `cand_${p.id}_${Math.abs(seed + i * 19)}`,
    name: pickName(civ, seed + i * 23 + 5),
    partyId: p.id,
    traitId: LEADER_TRAITS[Math.abs(seed + i * 11) % LEADER_TRAITS.length].id,
    age: 34 + (Math.abs(seed + i * 7) % 20),
  }));
}

/** Return active empire-wide modifier effects from your current Ruler / Party / Directive. */
export function governanceEffects(state, civId) {
  const g = state.governance?.[civId];
  if (!g) return {};
  const out = {};
  const add = (eff) => { for (const [k, v] of Object.entries(eff || {})) if (typeof v === 'number') out[k] = (out[k] || 0) + v; };
  if (g.ruler?.traitId) add(LEADER_TRAIT_BY_ID[g.ruler.traitId]?.effects);
  if (g.system === 'democracy' && g.partyId) add(PARTY_BY_ID[g.partyId]?.effects);
  if ((g.system === 'regime' || g.system === 'galactic') && g.directiveId) add(DIRECTIVE_BY_ID[g.directiveId]?.effects);
  if (g.system === 'dynasty' && (g.legitimacy || 0) >= 85) add({ stability: 4, influence: 0.25 });
  if (g.system === 'clan' && (g.unity || 0) >= 80) add({ attackPct: 6 });
  if (g.purgePenaltyUntil && g.purgePenaltyUntil > (state.turn || 0)) out.researchPct = (out.researchPct || 0) - 10;
  if (g.fiveYearPlan && g.fiveYearUntil > (state.turn || 0)) {
    if (g.fiveYearPlan === 'industry') { out.stonePct = (out.stonePct || 0) + 30; out.buildSpeed = (out.buildSpeed || 0) + 30; }
    else if (g.fiveYearPlan === 'harvest') { out.foodPct = (out.foodPct || 0) + 25; }
    else if (g.fiveYearPlan === 'mobilisation') { out.manpowerPct = (out.manpowerPct || 0) + 30; }
  }
  return out;
}

/** Advance rulers, dynasties, heirs, and democratic election cycles each turn. */
export function advanceGovernance(state, newsFn) {
  const pid = state.playerCivilizationId;
  for (const civ of Object.values(state.civilizations || {})) {
    if (!civ.alive) continue;
    const g = ensureGovernance(state, civ.id);
    if (!g) continue;

    // Age ruler & heirs gently (1–3 years per turn capped so rulers last ~15–25 turns)
    const ageStep = civ.eraId === 'ancient' ? 3 : civ.eraId === 'bronze' ? 2 : 1;
    if (g.ruler) g.ruler.age += ageStep;
    for (const h of g.heirs || []) h.age += ageStep;

    if (g.system === 'dynasty' || g.system === 'clan') {
      // Natural succession around age 66–76
      if (g.ruler && g.ruler.age >= 68 && ((state.turn + civ.id.length) % 4 === 0 || g.ruler.age >= 76)) {
        const oldName = g.ruler.name;
        const next = (g.heirs || []).find(h => h.id === g.designatedHeirId) || (g.heirs || [])[0] || makePerson(civ, state.turn * 41 + civ.id.length, 26, 'ruler');
        g.heirs = (g.heirs || []).filter(h => h.id !== next.id);
        g.ruler = { ...next, role: 'ruler' };
        if (g.heirs.length < 2) g.heirs.push(makePerson(civ, state.turn * 53 + g.heirs.length * 17, 16, 'heir'));
        g.designatedHeirId = g.heirs[0]?.id || null;
        g.legitimacy = Math.max(55, Math.min(95, (g.legitimacy || 75) + 4));
        if (civ.id === pid && newsFn) {
          newsFn({ kind: 'politics', text: `${oldName} has passed. ${g.ruler.name} (${LEADER_TRAIT_BY_ID[g.ruler.traitId]?.name || ''}) ascends as the new ruler of ${civ.displayName}.`, civIds: [pid], importance: 3 });
        }
      }
    } else if (g.system === 'democracy') {
      if ((state.turn || 0) >= (g.nextElectionTurn || 0)) {
        const seed = (state.turn || 1) * 71 + civ.id.length * 13;
        g.candidates = buildCandidates(civ, seed);
        if (civ.id === pid) {
          g.electionDue = true;
          if (newsFn) newsFn({ kind: 'politics', text: `National Elections are underway in ${civ.displayName}! Open Realm → Leadership to endorse a candidate.`, civIds: [pid], importance: 3 });
        } else {
          // AI auto-elects
          const pick = g.candidates[seed % g.candidates.length];
          g.ruler = { id: pick.id, name: pick.name, age: pick.age, traitId: pick.traitId, role: 'ruler' };
          g.partyId = pick.partyId;
          g.nextElectionTurn = (state.turn || 0) + 5;
          g.electionDue = false;
        }
      }
    }
  }
}

/** 1-Tap Governance Actions (executed via session.commitImmediate). */
export function runGovernanceAction(state, civId, action, payload = {}) {
  const civ = state.civilizations?.[civId];
  if (!civ?.alive) return { ok: false, reason: 'Your civilization is no longer active.' };
  const g = ensureGovernance(state, civId);
  const res = state.resources?.[civId];
  if (!g || !res) return { ok: false, reason: 'Governance unavailable.' };
  const allowedSystems = {
    designate_heir: ['dynasty', 'clan'], royal_match: ['dynasty'], adopt_gp: ['dynasty'],
    elect_candidate: ['democracy'], clan_assembly: ['clan'], set_directive: ['regime', 'galactic'],
    campaign_speech: ['democracy'], public_rally: ['democracy'], nominate_gp: ['democracy'], royal_tournament: ['dynasty'],
    party_purge: ['regime', 'galactic'], five_year_plan: ['regime', 'galactic'],
  };
  if (allowedSystems[action] && !allowedSystems[action].includes(g.system)) {
    return { ok: false, reason: 'This action is not available under your current government.' };
  }

  if (action === 'designate_heir') {
    const h = (g.heirs || []).find(x => x.id === payload.heirId);
    if (!h) return { ok: false, reason: 'Heir not found.' };
    g.designatedHeirId = h.id;
    return { ok: true, summary: `${h.name} designated as Heir to ${g.dynastyName}.` };
  }
  if (action === 'royal_match') {
    if ((res.influence || 0) < 12) return { ok: false, reason: 'Need 12 Influence.' };
    if ((g.heirs || []).length >= 4) return { ok: false, reason: 'Royal household already has 4 heirs.' };
    res.influence -= 12;
    const child = makePerson(civ, (state.turn || 1) * 97 + g.heirs.length * 29 + 7, 15, 'heir');
    g.heirs.push(child);
    g.legitimacy = Math.min(100, (g.legitimacy || 75) + 8);
    if (!g.designatedHeirId) g.designatedHeirId = child.id;
    return { ok: true, summary: `Royal Match strengthened ${g.dynastyName}: ${child.name} (${LEADER_TRAIT_BY_ID[child.traitId]?.name}) joins the line of succession.` };
  }
  if (action === 'adopt_gp') {
    if ((g.heirs || []).length >= 4) return { ok: false, reason: 'Royal household already has 4 heirs.' };
    if ((res.influence || 0) < 15) return { ok: false, reason: 'Need 15 Influence.' };
    const gp = Object.values(state.greatPeople || {}).find(x => x.civId === civId && x.alive);
    if (!gp) return { ok: false, reason: 'No living Great Person available to adopt.' };
    res.influence -= 15;
    const adopted = { id: `adp_${gp.id}`, name: gp.name, age: 28, traitId: LEADER_TRAITS[gp.name.length % LEADER_TRAITS.length].id, role: 'heir', legitimacy: 85 };
    g.heirs = [...(g.heirs || []).slice(0, 3), adopted];
    g.designatedHeirId = adopted.id;
    return { ok: true, summary: `Adopted ${gp.name} into ${g.dynastyName} and named them Heir!` };
  }
  if (action === 'elect_candidate') {
    const candidates = (g.candidates && g.candidates.length) ? g.candidates : ELECTION_PARTIES.map(p => ({ id: 'snap_' + p.id, name: p.name + ' Nominee', partyId: p.id, traitId: 'reformer', age: 42 }));
    const c = candidates.find(x => x.id === payload.candId);
    if (!c) return { ok: false, reason: 'Candidate not found.' };
    if ((res.influence || 0) < 8) return { ok: false, reason: 'Need 8 Influence to back a campaign.' };
    res.influence -= 8;
    g.ruler = { id: c.id, name: c.name, age: c.age, traitId: c.traitId, role: 'ruler' };
    g.partyId = c.partyId;
    g.nextElectionTurn = (state.turn || 0) + 5;
    g.electionDue = false;
    g.approval = Math.min(100, (g.approval || 70) + 8);
    return { ok: true, summary: `${c.name} (${PARTY_BY_ID[c.partyId]?.name}) elected to lead ${civ.displayName}!` };
  }
  if (action === 'clan_assembly') {
    if ((res.influence || 0) < 10) return { ok: false, reason: 'Need 10 Influence.' };
    res.influence -= 10;
    g.unity = Math.min(100, (g.unity || 70) + 15);
    civ.stability = Math.min(100, (civ.stability ?? 70) + 6);
    return { ok: true, summary: `Clan Assembly held: Unity ${g.unity}%, +6 Stability.` };
  }
  if (action === 'set_directive') {
    const d = DIRECTIVE_BY_ID[payload.directiveId];
    if (!d) return { ok: false, reason: 'Unknown directive.' };
    if ((res.influence || 0) < 12) return { ok: false, reason: 'Need 12 Influence.' };
    res.influence -= 12;
    g.directiveId = d.id;
    g.blocLoyalty = Math.min(100, (g.blocLoyalty || 75) + 6);
    return { ok: true, summary: `State Directive shifted to ${d.name} (${d.text}).` };
  }
  if (action === 'campaign_speech') {
    const res = state.resources?.[civId];
    if (!res || (res.gold || 0) < 40 || (res.influence || 0) < 5) return { ok: false, reason: 'Need 40 Gold and 5 Influence.' };
    res.gold -= 40; res.influence -= 5;
    g.approval = Math.min(100, (g.approval || 70) + 14);
    g.campaignBoost = (g.campaignBoost || 0) + 18;
    return { ok: true, summary: `Campaign Speech delivered! Approval rose to ${g.approval}% (+18% election momentum).` };
  }
  if (action === 'public_rally') {
    const res = state.resources?.[civId];
    if (!res || (res.gold || 0) < 60) return { ok: false, reason: 'Need 60 Gold.' };
    res.gold -= 60;
    g.approval = Math.min(100, (g.approval || 70) + 10);
    if (state.civilizations[civId]) state.civilizations[civId].stability = Math.min(100, (state.civilizations[civId].stability || 70) + 5);
    return { ok: true, summary: `Public Works Rally boosted Approval to ${g.approval}% and Stability +5.` };
  }
  if (action === 'nominate_gp') {
    const livingGreatPeople = Object.values(state.greatPeople || {}).filter(x => x.civId === civId && x.alive);
    const gp = payload.gpId ? livingGreatPeople.find(x => x.id === payload.gpId) : livingGreatPeople[0];
    if (payload.gpId && !gp) return { ok: false, reason: 'Selected Great Person is unavailable.' };
    if (!gp) return { ok: false, reason: 'No living Great Person available to nominate.' };
    const res = state.resources?.[civId];
    if (!res || (res.influence || 0) < 8) return { ok: false, reason: 'Need 8 Influence.' };
    res.influence -= 8;
    g.candidates = g.candidates || [];
    const cand = { id: 'gp_cand_' + gp.id, name: gp.name, partyId: g.partyId || 'reformers', traitId: 'reformer', age: 38 + (gp.turnsServed || 0), fromGpId: gp.id };
    g.candidates = [cand, ...g.candidates.filter(c => c.id !== cand.id)].slice(0, 4);
    return { ok: true, summary: `${gp.name} nominated from your Great People pool to run in the election!` };
  }
  if (action === 'royal_tournament') {
    const res = state.resources?.[civId];
    if (!res || (res.gold || 0) < 50) return { ok: false, reason: 'Need 50 Gold.' };
    res.gold -= 50;
    g.legitimacy = Math.min(100, (g.legitimacy || 75) + 12);
    res.influence = (res.influence || 0) + 6;
    return { ok: true, summary: `Grand Royal Tournament held! Legitimacy ${g.legitimacy}%, +6 Influence.` };
  }
  if (action === 'party_purge') {
    const res = state.resources?.[civId];
    if (!res || (res.influence || 0) < 10) return { ok: false, reason: 'Need 10 Influence.' };
    res.influence -= 10;
    const civ = state.civilizations?.[civId];
    if (civ) {
      civ.stability = Math.min(100, (civ.stability || 65) + 14);
      civ.warExhaustion = Math.max(0, (civ.warExhaustion || 0) - 10);
    }
    g.purgePenaltyUntil = (state.turn || 0) + 4;
    return { ok: true, summary: 'Party Purge executed: +14 Stability, −10% War Exhaustion (−10% research for 4 turns).' };
  }
  if (action === 'five_year_plan') {
    const plan = payload.plan || 'industry';
    if (!['industry', 'harvest', 'mobilisation'].includes(plan)) return { ok: false, reason: 'Unknown Five-Year Plan.' };
    const res = state.resources?.[civId];
    if (!res || (res.influence || 0) < 10) return { ok: false, reason: 'Need 10 Influence.' };
    res.influence -= 10;
    g.fiveYearPlan = plan;
    g.fiveYearUntil = (state.turn || 0) + 5;
    const names = { industry: 'Heavy Industry Quota (+30% Stone & Build Speed)', harvest: 'Collectivised Harvest (+25% Food)', mobilisation: 'Red Mobilisation (+30% Manpower)' };
    return { ok: true, summary: `Five-Year Plan launched: ${names[g.fiveYearPlan] || g.fiveYearPlan} for 5 turns.` };
  }
  return { ok: false, reason: 'Unknown governance action.' };
}

```

---

## FILE 08/18 — `src/sim/intelligence.js`

```js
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
import { TERRITORIES } from '../data/map_data.js';
import { SEA_ZONES, TERRITORY_ZONES } from '../data/sea_zones.js';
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
    if (isDroneUnit(id)) return 3; // Build 2.4: Drone recon +1 ring over standard scouts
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

/** The player's intelligence picture after a turn: current sight, explored land, remembered map, sightings.
 *  Pass `{ legacy: true }` for a campaign saved before fog of war: its world is taken as already explored. */
export function computeIntelligence(state, previous = null, playerId = state.playerCivilizationId, opts = {}) {
  const old = previous || {};
  const visible = visibleSetForCiv(state, playerId);
  const explored = new Set(old.explored || []);
  const known = { ...(old.knownTerritories || {}) };
  if (opts.legacy) for (const id of LAND) { explored.add(id); if (state.territories[id]) known[id] = memo(state, id, state.turn); }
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

```

---

## FILE 09/18 — `src/sim/orders.js`

```js
/**
 * Orders: one schema for the player and the AI (architecture baseline §5).
 * Every order: { orderId, expectedTurn, civId, type, ...payload }.
 * validateOrder() is pure (reads state + pending orders, accounts for resources already
 * committed by pending orders). applyOrder() runs at End Turn after revalidation.
 *
 * Existing production comparator is retained unchanged pending CEO-SEQ-001.
 * The current legacy ordering is phase, civilization hash for the turn, submitted sequence,
 * then orderId. This comment documents implementation only; it is not a policy approval.
 */
import { TECH_BY_ID, BUILDING_BY_ID, UNIT_BY_ID, GOVERNMENT_BY_ID, LAW_BY_ID, settleCost, CITY_LEVELS, INFLUENCE_COSTS as IC, DECISION_BY_ID, BALANCE, ROAD, ASSIMILATION, TACTICS, FEUDAL, ERA_BY_ID, COLONY, RAIL, FRONT, IDEOLOGY, ORG } from '../data/rules.js';
import { FAITH_BY_ID, FAITH_RULES, IDEOLOGY_BY_ID } from '../data/faiths.js';
import { terr, createCity, pushNews, cultureOfCiv } from './world.js';
import { faithAvailable, knows, availableBuildings, unitCost, nextCityLevel, unitCount, combatUnitCount, supportUnitCount, civMods, isFleet, hasHarbor, tradeCapacity, tradeAgreements } from './effects.js';
import { isZone, ZONES, zonesOf as zonesOfT, canEmbark, canSailDeep, voyageRange, voyageTargets, findFleetRoute } from './sea.js';
import { hashString, pairKey } from './util.js';
import { researchPath, setResearch } from './research.js';
import { canTransform, applyTransformation } from './transform.js';
import { TRANSFORMATION_BY_ID } from '../data/transformations.js';
import { STRATEGIC_IDS } from '../data/resources.js';
import { FUTURE_ORDERS, futureCost, validateFuture, applyFuture } from './future.js';
import { WONDER_BY_ID, validateWonderOrder, startWonder } from './wonders.js';
import { validateEventChoice, applyEventChoice } from './events.js';
import { EQUIP_TIERS, cityEquipTier, cityStartRank } from './military_xp.js';
import { COUNCIL_SEAT_BY_ID, isSeatUnlocked, assignCouncilSeat, promoteVeteranFromArmy, maxGreatPeopleCap } from './council.js';
import { armyAvgRank } from './military_xp.js';
import { maxArmyUnits, maxSupportUnits, maxJuniorCommanders } from './command_structure.js';

const PHASE = {
  diplomacy: 0, accept_offer: 0, decline_offer: 0,
  research: 1, set_faith: 1, set_ideology: 1, found_org: 1, join_org: 1, leave_org: 1, set_tax: 1, set_government: 1, toggle_law: 1, assign_gp: 1, assign_council: 1, promote_officer: 1, set_automation: 1, set_army_auto: 1, rename: 1, customize_banner: 1, resolve_event: 0, build_wonder: 2, transform: 1, decision: 1, seek_great_person: 1, integrate: 2,
  settle: 2, colonize: 2, charter_colony: 2, build: 2, build_road: 2, build_rail: 2, cancel_queue: 2, upgrade_city: 2, recruit: 2, upgrade_units: 2, rearm_army: 2, rebuild_ruins: 2,
  form_army: 3, split_army: 3, create_front: 3, set_front: 3, disband_front: 3, garrison_army: 3, merge_armies: 3, disband: 3, set_tactic: 3, set_bomb_target: 3, army_move: 4, army_stop: 4, assault: 4,
};
Object.assign(PHASE, FUTURE_ORDERS);
export const ORDER_TYPES = Object.keys(PHASE);

export function compareOrders(a, b) {
  return (PHASE[a.type] - PHASE[b.type])
    || (hashString(`${a.civId}:${a.expectedTurn}`) - hashString(`${b.civId}:${b.expectedTurn}`))
    || ((a.submittedSequence ?? 0) - (b.submittedSequence ?? 0))
    || (a.orderId < b.orderId ? -1 : a.orderId > b.orderId ? 1 : 0);
}

/* ---------- costs ---------- */
export function orderCost(state, o) {
  switch (o.type) {
    case 'settle': return settleCost(Object.values(state.territories).filter(t => t.owner === o.civId).length + (o.__settleIndex || 0));
    case 'build': return { ...(BUILDING_BY_ID[o.buildingId]?.cost || {}) };
    case 'build_wonder': return { ...(WONDER_BY_ID[o.wonderId]?.cost || {}) };
    case 'rearm_army': {
      const a = state.armies[o.armyId];
      const tier = a ? cityEquipTier(state, o.civId, a.territoryId) : 0;
      const cnt = a ? Math.max(1, unitCount(a.units)) : 1;
      return { gold: (EQUIP_TIERS[tier]?.costGold || 25) * cnt };
    }
    case 'upgrade_city': { const n = CITY_LEVELS.find(c => c.level === (state.cities[o.territoryId]?.level ?? 0) + 1); return { ...(n?.cost || {}) }; }
    case 'recruit': { const c = unitCost(state, o.civId, o.unitId); const n = o.count || 1; const out = {}; for (const [k, v] of Object.entries(c)) out[k] = v * n; out.manpower = (UNIT_BY_ID[o.unitId]?.manpower || 0.5) * n; return out; }
    case 'upgrade_units': return upgradeCost(state, o);
    case 'rebuild_ruins': return { wood: 40, stone: 20, gold: 30 };
    case 'build_road': return { ...ROAD.cost };
    case 'colonize': return { ...COLONY.cost };
    case 'build_rail': return { ...RAIL.cost };
    case 'toggle_law': return { influence: o.on ? IC.enactLaw : IC.repealLaw };
    case 'set_government': return { influence: IC.government };
    case 'set_faith': return state.civilizations[o.civId]?.faith ? { influence: FAITH_RULES.changeCost } : {};
    case 'set_ideology': return state.civilizations[o.civId]?.ideology ? { influence: IDEOLOGY.changeCost } : {};
    case 'found_org': return { ...ORG.foundCost };
    case 'integrate': return { influence: IC.integrate };
    case 'decision': return { ...(DECISION_BY_ID[o.decisionId]?.cost || {}) };
    case 'seek_great_person': return { influence: greatPersonCost(state, o.civId) };
    case 'diplomacy': return o.action === 'declare_war' ? { influence: 5 } : o.action === 'gift_gold' ? { gold: o.amount || 0 } : o.action === 'propose_alliance' ? { influence: 5 } : o.action === 'royal_marriage' ? { influence: 20, gold: 50 } : o.action === 'demand_vassal' ? { influence: 10 } : {};
    case 'transform': return { influence: o.nodeId === 'ai_empire' ? 30 : (TRANSFORMATION_BY_ID[o.nodeId]?.cost.influence || 0) }; // charged inside applyTransformation
    default: return FUTURE_ORDERS[o.type] != null ? futureCost(state, o) : {};
  }
}
/** The best unit this one can be retrained into: walk its upgrade line as far as the nation's technology allows. */
export function upgradeTarget(state, civId, unitId) {
  let cur = UNIT_BY_ID[unitId]?.upgradesTo, best = null; const seen = new Set();
  while (cur && !seen.has(cur)) { seen.add(cur); const d = UNIT_BY_ID[cur]; if (!d) break; if (d.requires && !knows(state, civId, d.requires)) break; best = d; cur = d.upgradesTo; }
  return best;
}
function upgradeCost(state, o) {
  const from = UNIT_BY_ID[o.unitId]; const to = from && upgradeTarget(state, o.civId, o.unitId);
  if (!to) return {};
  const units = o.armyId ? state.armies[o.armyId]?.units : state.cities[o.territoryId]?.garrison;
  const n = Math.min(units?.[o.unitId] || 0, o.count || Infinity);
  const out = {};
  for (const [k, v] of Object.entries(to.cost)) out[k] = Math.max(0, Math.round((v - (from.cost[k] || 0) * 0.5) * 1.2)) * n;
  return out;
}
const STOCK_KEYS = ['food', 'wood', 'stone', 'gold', 'influence', 'manpower', ...STRATEGIC_IDS];
function committed(state, civId, pending, excludeId) {
  const c = {}; let settles = 0;
  for (const p of pending || []) if (p.civId === civId && p.orderId !== excludeId) {
    const cost = p.type === 'settle' ? orderCost(state, { ...p, __settleIndex: settles++ }) : orderCost(state, p);
    for (const [k, v] of Object.entries(cost)) c[k] = (c[k] || 0) + v;
  }
  return c;
}
export function affordable(state, civId, cost, pending = [], excludeId) {
  const stock = state.resources[civId]; if (!stock) return 'Unknown civilization';
  const com = committed(state, civId, pending, excludeId);
  for (const k of STOCK_KEYS) {
    const need = (cost[k] || 0) + (com[k] || 0);
    if (need > 0 && (stock[k] ?? 0) + 1e-9 < need) return `Not enough ${k} (${Math.floor(stock[k] ?? 0)} available${com[k] ? `, ${Math.ceil(com[k])} already committed` : ''})`;
  }
  return true;
}

/* ---------- validation (pure) ---------- */
const ownsT = (state, civId, tid) => state.territories[tid]?.owner === civId;
export function validateOrder(o, state, pending = []) {
  if (!o || typeof o !== 'object') return 'Order must be an object';
  if (!PHASE.hasOwnProperty(o.type)) return `Unknown order type ${o.type}`;
  const civ = state.civilizations[o.civId];
  if (!civ || !civ.alive) return 'Civilization is not active';
  const dup = (pred) => (pending || []).some(p => p.civId === o.civId && p.orderId !== o.orderId && p.type === o.type && pred(p));
  dup.any = (pred) => (pending || []).some(p => p.civId === o.civId && p.orderId !== o.orderId && pred(p));
  const r = validateBody(o, state, civ, dup);
  if (r !== true) return r;
  const priorSettles = o.type === 'settle' ? (pending || []).filter(p => p.civId === o.civId && p.type === 'settle' && p.orderId !== o.orderId).length : 0;
  const cost = orderCost(state, { ...o, __settleIndex: priorSettles });
  return affordable(state, o.civId, cost, pending, o.orderId);
}

function validateBody(o, state, civ, dup) {
  switch (o.type) {
    case 'research': {
      const t = TECH_BY_ID[o.techId];
      if (!t) return 'Unknown technology';
      if (t.locked) return `${t.name} arrives in a later build`;
      if (knows(state, o.civId, o.techId)) return 'Already known';
      if (t.repeatable && state.research[o.civId].current === t.id) return 'Already researching';
      if (o.path) { const p = researchPath(state, o.civId, o.techId); if (!p.length || p.some(id => TECH_BY_ID[id].locked)) return 'No path to this technology'; return true; }
      if (!t.requires.every(x => knows(state, o.civId, x))) return 'Prerequisites not met';
      return true;
    }
    case 'set_tax': return Number.isFinite(o.rate) && o.rate >= 0 && o.rate <= 100 ? (knows(state, o.civId, 'currency') || civ.isTribe || !civ.isPlayer ? true : 'Adjustable taxes require Currency') : 'Tax rate must be 0–100';
    case 'set_government': { const g = GOVERNMENT_BY_ID[o.govId]; if (!g) return 'Unknown government'; if (g.requires && !knows(state, o.civId, g.requires) && !(civ.unlockedGovs || []).includes(g.id)) return `${g.name} requires ${TECH_BY_ID[g.requires].name}`; if (civ.government === o.govId) return 'Already in place';
      if (g.eras && !g.eras.includes(civ.eraId)) return `${g.name} belongs to another era`;
      if (g.minTerritories && Object.values(state.territories).filter(t => t.owner === o.civId).length < g.minTerritories) return `${g.name} needs ${g.minTerritories} territories`;
      return true; }
    case 'toggle_law': { const l = LAW_BY_ID[o.lawId]; if (!l) return 'Unknown law'; const last = state.lawsAndDecisions[o.civId]?.changed?.[o.lawId]; if (last != null && state.turn - last < 5) return `Laws can change again on turn ${last + 5}`; if (o.on && l.requires && !knows(state, o.civId, l.requires) && !(l.alsoBy && knows(state, o.civId, l.alsoBy))) return `${l.name} requires ${TECH_BY_ID[l.requires].name}`; return true; }
    case 'transform': return canTransform(state, o.civId, o.nodeId);
    case 'set_faith': {
      const f = FAITH_BY_ID[o.faithId]; if (!f) return 'Unknown faith';
      if (!knows(state, o.civId, 'polytheism')) return 'A state faith requires Polytheism';
      if (civ.faith === o.faithId) return 'Already your faith';
      { const ok = faithAvailable(state, o.civId, o.faithId); if (ok !== true) return ok; }
      if (civ.faith && civ.faithChangedTurn != null && state.turn - civ.faithChangedTurn < FAITH_RULES.changeCooldown) return `The faith may change again on turn ${civ.faithChangedTurn + FAITH_RULES.changeCooldown}`;
      return dup(() => true) ? 'Already ordered' : true;
    }
    case 'set_ideology': {
      const d = IDEOLOGY_BY_ID[o.ideologyId]; if (!d) return 'Unknown ideology';
      if (!knows(state, o.civId, 'mass_media')) return 'Ideologies require Mass Media';
      if (d.requires && !knows(state, o.civId, d.requires)) return `Requires ${TECH_BY_ID[d.requires].name}`;
      if (civ.ideology === o.ideologyId) return 'Already your ideology';
      if (civ.ideology && civ.ideologyTurn != null && state.turn - civ.ideologyTurn < IDEOLOGY.changeCooldown) return `The ideology may change again on turn ${civ.ideologyTurn + IDEOLOGY.changeCooldown}`;
      return dup(() => true) ? 'Already ordered' : true;
    }
    case 'set_bomb_target': {
      if (!knows(state, o.civId, 'strategic_bombing')) return 'Bombing requires Strategic Bombing';
      if (o.territoryId == null) return true;
      const t = state.territories[o.territoryId]; if (!t?.owner || !atWar(state, o.civId, t.owner)) return 'Choose an enemy territory';
      return true;
    }
    case 'found_org': {
      if (!knows(state, o.civId, 'international_law')) return 'Organisations require International Law';
      if (!ORG.kinds[o.kind]) return 'Unknown kind';
      const orgs = Object.values(state.organisations || {});
      if (o.kind === 'world' && orgs.some(x => x.kind === 'world')) return 'There is already a World Assembly — join it';
      if (orgs.some(x => x.kind === o.kind && x.members.includes(o.civId))) return `You already belong to a ${ORG.kinds[o.kind].name}`;
      return dup(() => true) ? 'Already ordered' : true;
    }
    case 'join_org': {
      const g = state.organisations?.[o.orgId]; if (!g) return 'Unknown organisation';
      if (!knows(state, o.civId, 'international_law')) return 'Organisations require International Law';
      if (g.members.includes(o.civId)) return 'Already a member';
      if (Object.values(state.organisations).some(x => x.kind === g.kind && x.members.includes(o.civId))) return `You already belong to a ${ORG.kinds[g.kind].name}`;
      if (g.members.some(m => atWar(state, o.civId, m))) return 'You are at war with a member';
      if (g.kind !== 'world') { const op = state.diplomacy[[o.civId, g.founder].sort().join('|')]?.opinion ?? 0; if (op < 20) return `${state.civilizations[g.founder].displayName} must think well of you (opinion 20; now ${Math.round(op)})`; }
      return true;
    }
    case 'leave_org': { const g = state.organisations?.[o.orgId]; return g?.members.includes(o.civId) ? true : 'Not a member'; }
    case 'set_tactic': {
      const a = state.armies[o.armyId]; if (!a || a.owner !== o.civId || isFleet(a)) return 'Unknown army';
      if (!TACTICS[o.tactic]) return 'Unknown tactic';
      return knows(state, o.civId, 'chivalry') ? true : 'Battle tactics require Chivalry';
    }
    case 'integrate': { const t = state.territories[o.territoryId]; if (!ownsT(state, o.civId, o.territoryId)) return 'Not your territory'; if ((t.integration ?? 100) >= 100) return 'Already fully integrated'; if (dup(p => p.territoryId === o.territoryId)) return 'Already ordered this turn'; return true; }
    case 'seek_great_person': return dup(() => true) ? 'Already seeking one this turn' : true;
    case 'decision': {
      const d = DECISION_BY_ID[o.decisionId]; if (!d || d.hidden) return 'Unknown decision';
      if (d.requires && !knows(state, o.civId, d.requires)) return `Requires ${TECH_BY_ID[d.requires].name}`;
      const last = state.lawsAndDecisions[o.civId]?.lastUsed?.[d.id];
      if (last != null && state.turn - last < d.cooldown) return `Available again on turn ${last + d.cooldown}`;
      if (d.adoptWays) {
        const A = civ.assimilation;
        if (!civ.people) return 'Only peoples on a Nation Path can adopt new ways';
        if (!A?.people) return 'Hold at least half of your integrated land in another people\'s terrain';
        if ((civ.adoptedPeoples || []).includes(A.people)) return `You already follow the ways of the ${A.people}`;
        if (A.turns < ASSIMILATION.turns) return `${A.people} lands: ${A.turns} of ${ASSIMILATION.turns} turns held`;
      }
      if (dup(p => p.decisionId === o.decisionId)) return 'Already ordered';
      return true;
    }
    case 'settle': {
      const t = state.territories[o.territoryId];
      if (!t) return 'Unknown territory';
      if (t.owner) return 'Territory is already held';
      if (dup(p => p.territoryId === o.territoryId)) return 'Already ordered';
      const mt = terr(o.territoryId);
      const linked = mt.adj.some(n => ownsT(state, o.civId, n)) || (canEmbark(state, o.civId) && voyageTargets(o.territoryId, voyageRange(state, o.civId), canSailDeep(state, o.civId)).some(n => ownsT(state, o.civId, n)));
      if (!linked) return 'Must border your territory (or lie within a sea voyage once you can sail)';
      if (Object.values(state.armies).some(a => a.territoryId === o.territoryId && a.owner !== o.civId)) return 'Foreign troops are there';
      return true;
    }
    case 'colonize': {
      const t = state.territories[o.territoryId];
      if (!t) return 'Unknown territory';
      if (!knows(state, o.civId, 'cartography')) return 'Colonies require Cartography';
      if (t.owner) return 'Territory is already held';
      if (!zonesOfT(o.territoryId).length) return 'Colonists arrive by sea: choose a coast';
      if (dup(p => p.territoryId === o.territoryId)) return 'Already ordered';
      if (Object.values(state.armies).some(a => a.territoryId === o.territoryId && a.owner !== o.civId)) return 'Foreign troops are there';
      const deep = canSailDeep(state, o.civId);
      const ports = Object.values(state.cities).filter(c => state.territories[c.territoryId]?.owner === o.civId && hasHarbor(state, c.territoryId) && !state.territories[c.territoryId].blockadedBy);
      if (!ports.length) return 'You need a port (a Harbor city) to send colonists from';
      if (!ports.some(c => voyageTargets(c.territoryId, COLONY.range, deep).includes(o.territoryId))) return deep ? 'Too far from your ports' : 'Out of reach — the open ocean needs Ocean Navigation';
      return true;
    }
    case 'charter_colony': {
      const t = state.territories[o.territoryId];
      if (t?.owner !== o.civId || !t.colony) return 'Not one of your colonies';
      const cl = colonyCluster(state, o.civId, o.territoryId);
      if (cl.includes(civ.capitalId)) return 'The capital cannot be chartered away';
      if (cl.length < COLONY.charterSize) return `A colonial nation needs ${COLONY.charterSize} connected colony territories (${cl.length} now)`;
      return dup(p => p.type === 'charter_colony') ? 'Already ordered' : true;
    }
    case 'build': {
      if (!ownsT(state, o.civId, o.territoryId)) return 'Not your territory';
      if (state.cities[o.territoryId]?.ruins) return 'The city lies in ruins';
      if (dup(p => p.territoryId === o.territoryId && p.buildingId === o.buildingId)) return 'Already ordered';
      if (!availableBuildings(state, o.territoryId).some(b => b.id === o.buildingId)) return 'Cannot build that here';
      return true;
    }
    case 'build_road': {
      if (!ownsT(state, o.civId, o.territoryId)) return 'Not your territory';
      if (!knows(state, o.civId, 'the_wheel')) return 'Roads require The Wheel';
      if ((state.territories[o.territoryId].roads || 0) > 0) return 'Already has a road';
      if ((state.production[o.territoryId]?.queue ?? []).some(q => q.kind === 'road') || dup(p => p.territoryId === o.territoryId)) return 'Road already under way';
      return true;
    }
    case 'build_rail': {
      if (!ownsT(state, o.civId, o.territoryId)) return 'Not your territory';
      if (!knows(state, o.civId, 'railways')) return 'Railways require the Railways technology';
      const r = state.territories[o.territoryId].roads || 0;
      if (r >= 2) return 'Already has a railway'; if (r < 1) return 'Build a road first';
      if ((state.production[o.territoryId]?.queue ?? []).some(q => q.kind === 'rail') || dup(p => p.territoryId === o.territoryId)) return 'Railway already under way';
      return true;
    }
    case 'create_front': {
      if (!knows(state, o.civId, 'telegraph')) return 'Fronts require the Telegraph';
      const e = state.civilizations[o.enemyCivId]; if (!e?.alive || e.id === o.civId) return 'Choose a nation';
      if (Object.values(state.fronts || {}).filter(f => f.owner === o.civId).length >= FRONT.maxFronts) return `At most ${FRONT.maxFronts} fronts`;
      if (Object.values(state.fronts || {}).some(f => f.owner === o.civId && f.enemy === o.enemyCivId)) return 'You already have a front against them';
      if (!(o.armyIds || []).length) return 'Assign at least one army';
      for (const id of o.armyIds) { const a = state.armies[id]; if (!a || a.owner !== o.civId || isFleet(a)) return 'Unknown army'; if (frontOf(state, id)) return `${a.name} already serves on a front`; }
      if (!['hold', 'advance', 'spearhead'].includes(o.stance)) return 'Choose hold or advance';
      return dup(p => p.type === 'create_front' && p.enemyCivId === o.enemyCivId) ? 'Already ordered' : true;
    }
    case 'set_front': {
      const f = state.fronts?.[o.frontId]; if (!f || f.owner !== o.civId) return 'Unknown front';
      if (o.stance && !['hold', 'advance', 'spearhead'].includes(o.stance)) return 'Choose hold or advance';
      for (const id of o.addArmyIds || []) { const a = state.armies[id]; if (!a || a.owner !== o.civId || isFleet(a)) return 'Unknown army'; const g = frontOf(state, id); if (g && g.id !== f.id) return `${a.name} already serves on a front`; }
      return true;
    }
    case 'disband_front': { const f = state.fronts?.[o.frontId]; return f && f.owner === o.civId ? true : 'Unknown front'; }
    case 'cancel_queue': return ownsT(state, o.civId, o.territoryId) && (state.production[o.territoryId]?.queue ?? []).some(q => q.qid === o.qid) && !dup(p => p.qid === o.qid) ? true : 'Nothing to cancel';
    case 'upgrade_city': {
      if (!ownsT(state, o.civId, o.territoryId)) return 'Not your territory';
      if (dup(p => p.territoryId === o.territoryId)) return 'Already ordered';
      if ((state.production[o.territoryId]?.queue ?? []).some(q => q.kind === 'upgrade')) return 'The city is already growing';
      const n = nextCityLevel(state, o.territoryId);
      if (!n) return 'Already at the highest level';
      if (!n.techOk) return `Requires ${n.techName}`;
      if (!n.popOk) return `Requires ${n.minPop}k population`;
      return true;
    }
    case 'recruit': {
      const u = UNIT_BY_ID[o.unitId];
      if (!u) return 'Unknown unit';
      if (u.levy) return 'Levies are raised only by Call the Banners';
      if (!ownsT(state, o.civId, o.territoryId)) return 'Not your territory';
      if (state.cities[o.territoryId]?.ruins) return 'The city lies in ruins';
      if (u.requires && !knows(state, o.civId, u.requires)) return `${u.name} requires ${TECH_BY_ID[u.requires].name}`;
      if (!Number.isInteger(o.count || 1) || (o.count || 1) < 1 || (o.count || 1) > 20) return 'Count must be 1–20';
      if (state.cities[o.territoryId]?.siege) return 'The city is besieged';
      if (u.needsHarbor && !hasHarbor(state, o.territoryId)) return `${u.name}s need a Harbor in this city`;
      if (u.coastal && !terr(o.territoryId)?.coastal) return `${u.name}s need a coastal city`;
      return true;
    }
    case 'upgrade_units': {
      const from = UNIT_BY_ID[o.unitId]; if (!from?.upgradesTo) return 'No upgrade available';
      const next = UNIT_BY_ID[from.upgradesTo]; const to = upgradeTarget(state, o.civId, o.unitId);
      if (!to) return `${next.name} requires ${TECH_BY_ID[next.requires].name}`;
      const units = o.armyId ? state.armies[o.armyId]?.owner === o.civId && state.armies[o.armyId].units : ownsT(state, o.civId, o.territoryId) && state.cities[o.territoryId]?.garrison;
      if (!units || !units[o.unitId]) return 'No such units';
      if (o.count != null && (!Number.isInteger(o.count) || o.count < 1 || o.count > units[o.unitId])) return 'Bad count';
      return true;
    }
    case 'rebuild_ruins': return ownsT(state, o.civId, o.territoryId) && state.cities[o.territoryId]?.ruins ? true : 'No ruins to rebuild';
    case 'form_army': {
      if (!ownsT(state, o.civId, o.territoryId)) return 'Not your territory';
      const g = state.cities[o.territoryId]?.garrison || {};
      const req = o.units || {};
      if (!unitCount(req)) return 'Choose units';
      for (const [u, n] of Object.entries(req)) { if (!UNIT_BY_ID[u] || !Number.isInteger(n) || n < 1) return 'Unit counts must be whole numbers'; if ((g[u] || 0) < n) return 'Not enough units in the garrison'; }
      const nav = Object.keys(req).filter(u => UNIT_BY_ID[u].naval).length;
      if (nav && nav !== Object.keys(req).length) return 'Ships and soldiers form separate fleets and armies';
      if (dup(p => p.territoryId === o.territoryId)) return 'One new army per city per turn';
      if (!nav) {
        const { cap, label, unitWord } = maxArmyUnits(state, o.civId);
        const supCap = maxSupportUnits(state, o.civId);
        const cCnt = combatUnitCount(req), sCnt = supportUnitCount(req);
        if (cCnt > cap) return `A ${label} holds at most ${cap} combat ${unitWord || 'regiments'}`;
        if (sCnt > supCap) return supCap <= 0 ? 'Support attachments require support technology first' : `A ${label} holds at most ${supCap} support unit${supCap === 1 ? '' : 's'} (separate from combat stack)`;
      }
      return true;
    }
    case 'garrison_army': { const a = state.armies[o.armyId]; if (!a || a.owner !== o.civId) return 'Unknown army'; if (a.levyUntil) return 'Levies go home when their service ends'; if (!ownsT(state, o.civId, a.territoryId) || !state.cities[a.territoryId] || state.cities[a.territoryId].ruins) return 'Army must be in one of your cities'; return true; }
    case 'split_army': {
      const a = state.armies[o.armyId];
      if (!a || a.owner !== o.civId) return 'Unknown army';
      if (dup(p => p.armyId === o.armyId)) return 'Already splitting this army this turn';
      if (isFleet(a)) return 'Fleets are reorganized in port';
      if (a.levyUntil) return 'Levies serve together under their banner';
      const req = o.units || {};
      const reqTot = unitCount(req);
      if (reqTot < 1) return 'Choose at least one unit to detach';
      for (const [u, n] of Object.entries(req)) {
        if (!UNIT_BY_ID[u] || !Number.isInteger(n) || n < 1) return 'Unit counts must be whole numbers';
        if ((a.units[u] || 0) < n) return 'Not enough units in this army';
      }
      if (unitCount(a.units) - reqTot < 1) return 'Leave at least one unit in the parent army';
      const { cap, label, unitWord } = maxArmyUnits(state, o.civId);
      const supCap = maxSupportUnits(state, o.civId);
      if (combatUnitCount(req) > cap) return `Detachment exceeds ${label} limit (${cap} combat ${unitWord || 'units'})`;
      if (supportUnitCount(req) > supCap) return `Detachment exceeds support limit (${supCap})`;
      if (o.juniorId && (!(a.juniorIds || []).includes(o.juniorId) || !state.greatPeople?.[o.juniorId]?.alive)) return 'Selected Junior Commander is not attached to this army';
      return true;
    }
    case 'merge_armies': {
      const a = state.armies[o.armyId], b = state.armies[o.intoArmyId];
      if (!a || !b || a.owner !== o.civId || b.owner !== o.civId || a.id === b.id) return 'Unknown army';
      if (a.territoryId !== b.territoryId) return 'Armies must share a territory';
      if (isFleet(a) !== isFleet(b)) return 'A fleet cannot merge with an army';
      if (!isFleet(a)) {
        const { cap, label, unitWord } = maxArmyUnits(state, o.civId);
        const supCap = maxSupportUnits(state, o.civId);
        if (combatUnitCount(a.units) + combatUnitCount(b.units) > cap) return `Together they would exceed a ${label} (${cap} combat ${unitWord || 'regiments'})`;
        if (supportUnitCount(a.units) + supportUnitCount(b.units) > supCap) return `Together they would exceed support attachments (${supCap})`;
      }
      if (a.levyUntil || b.levyUntil) return 'Levies serve in their own banner';
      return true;
    }
    case 'assault': {
      const a = state.armies[o.armyId]; if (!a || a.owner !== o.civId) return 'Unknown army';
      const city = state.cities[a.territoryId];
      if (!city?.siege || city.siege.by !== o.civId) return 'This army is not besieging a city';
      if (a.order?.assault) return 'Already storming';
      return dup(p => p.armyId === o.armyId) ? 'Already ordered' : true;
    }
    case 'disband': { const a = state.armies[o.armyId]; return a && a.owner === o.civId ? true : 'Unknown army'; }
    case 'army_stop': { const a = state.armies[o.armyId]; return a && a.owner === o.civId ? true : 'Unknown army'; }
    case 'army_move': {
      const a = state.armies[o.armyId];
      if (!a || a.owner !== o.civId) return 'Unknown army';
      if (!['move', 'attack', 'defend', 'raid'].includes(o.stance)) return 'Unknown command';
      if (!state.territories[o.targetId] && !ZONES.has(o.targetId)) return 'Unknown destination';
      if (dup(p => p.armyId === o.armyId)) return 'This army already has an order this turn';
      if (frontOf(state, o.armyId)) return `${a.name} serves on ${frontOf(state, o.armyId).name}: release it from the front first`;
      if (dup.any(p => p.type === 'create_front' && p.armyIds?.includes(o.armyId))) return `${a.name} is joining a front`;
      if (isFleet(a)) {
        if (!['move', 'attack'].includes(o.stance)) return 'Fleets can sail or blockade';
        if (!isZone(o.targetId) && !friendlyPort(state, o.civId)(o.targetId)) return 'Ships may only enter sea zones or your own ports';
        if (!findFleetPath(state, o.civId, a.territoryId, o.targetId)) return 'Ships cannot reach there';
        if (o.stance === 'attack' && !fleetTargetHostile(state, o.civId, o.targetId)) return 'No enemy ships or enemy coast there';
        return true;
      }
      if (!state.territories[o.targetId]) return 'Unknown destination';
      const path = findPath(state, o.civId, a.territoryId, o.targetId, o.stance);
      if (!path) return 'No route to that destination';
      const owner = state.territories[o.targetId].owner;
      if ((o.stance === 'attack' || o.stance === 'raid') && !(owner && atWar(state, o.civId, owner)) && !hostileArmyAt(state, o.civId, o.targetId)) return 'You are not at war with the owner';
      return true;
    }
    case 'assign_gp': {
      const gp = state.greatPeople[o.gpId]; if (!gp || gp.civId !== o.civId || !gp.alive) return 'Unknown Great Person';
      if (o.role === 'governor') return ownsT(state, o.civId, o.targetId) ? true : 'Not your territory';
      if (o.role === 'general') return state.armies[o.targetId]?.owner === o.civId ? true : 'Unknown army';
      if (o.role === 'leader' || o.role === 'none') return true;
      return 'Unknown role';
    }
    case 'set_automation': {
      if (!ownsT(state, o.civId, o.territoryId)) return 'Not your territory';
      if (o.enabled && state.civilizations[o.civId]?.isPlayer && !state.territories[o.territoryId].governorId && !dup.any(p => p.type === 'assign_gp' && p.role === 'governor' && p.targetId === o.territoryId)) return 'Choose a governor first: a leader runs an automated territory';
      return true;
    }
    case 'set_army_auto': {
      const a = state.armies[o.armyId]; if (!a || a.owner !== o.civId) return 'Unknown army';
      if (isFleet(a)) return 'Fleets are commanded by hand';
      if (o.enabled && !a.generalId && !dup.any(p => p.type === 'assign_gp' && p.role === 'general' && p.targetId === o.armyId)) return 'Choose a general first: a leader commands an automated army';
      return true;
    }
    case 'rename': {
      if (!(typeof o.name === 'string' && o.name.trim().length >= 1 && o.name.length <= 32)) return 'Name must be 1–32 characters';
      const owned = o.kind === 'civ' ? o.id === o.civId : o.kind === 'city' ? ownsT(state, o.civId, o.id) : o.kind === 'army' ? state.armies[o.id]?.owner === o.civId : o.kind === 'gp' ? state.greatPeople[o.id]?.civId === o.civId : o.kind === 'front' ? state.fronts?.[o.id]?.owner === o.civId : o.kind === 'org' ? !!state.organisations?.[o.id]?.members?.includes(o.civId) : false;
      return owned ? true : 'You can only rename your own';
    }
    case 'customize_banner': {
      if (o.colorHex && !/^#[0-9a-fA-F]{6}$/.test(o.colorHex)) return 'Invalid banner color';
      if (o.flagDescription != null && (typeof o.flagDescription !== 'string' || o.flagDescription.length > 64)) return 'Motif must be under 64 characters';
      return true;
    }
    case 'build_wonder': return dup(p => p.wonderId === o.wonderId || p.territoryId === o.territoryId) ? 'Wonder construction already queued' : validateWonderOrder(state, o.civId, o.territoryId, o.wonderId, []);
    case 'resolve_event': return validateEventChoice(state, o.civId, o.eventId, o.choiceIdx);
    case 'assign_council': {
      const seat = COUNCIL_SEAT_BY_ID[o.seatId];
      if (!seat) return 'Unknown council seat';
      if (!isSeatUnlocked(state, o.civId, seat)) return `Unlocks in ${seat.unlockEra} era`;
      if (o.gpId) {
        const gp = state.greatPeople?.[o.gpId];
        if (!gp || !gp.alive || gp.civId !== o.civId) return 'Unknown Great Person';
      }
      return true;
    }
    case 'promote_officer': {
      const a = state.armies?.[o.armyId];
      if (!a || a.owner !== o.civId) return 'Not your army';
      if (armyAvgRank(a) < 2) return 'Army must reach at least Rank 2 (2 Bronze Chevrons) to promote an officer';
      const aliveGps = Object.values(state.greatPeople || {}).filter(g => g.civId === o.civId && g.alive).length;
      if (aliveGps >= maxGreatPeopleCap(state, o.civId)) return `Great People pool full (${maxGreatPeopleCap(state, o.civId)} max in this era)`;
      if ((state.resources[o.civId]?.influence || 0) < 15) return 'Need 15 influence';
      return true;
    }
    case 'rearm_army': {
      const a = state.armies[o.armyId];
      if (!a || a.owner !== o.civId) return 'Not your army';
      if (state.territories[a.territoryId]?.owner !== o.civId || !state.cities[a.territoryId] || state.cities[a.territoryId].ruins) return 'Army must be in one of your cities';
      const tier = cityEquipTier(state, o.civId, a.territoryId);
      const curW = a.equip?.w || 0, curA = a.equip?.a || 0;
      if (tier <= curW && tier <= curA) return 'Already equipped with this city’s best weapons & armour';
      const cost = orderCost(state, o);
      if ((state.resources[o.civId]?.gold || 0) < (cost.gold || 0)) return `Need ${cost.gold} gold`;
      return true;
    }
    case 'diplomacy': {
      const other = state.civilizations[o.targetCivId];
      if (!other || !other.alive || other.id === o.civId) return 'Unknown nation';
      const rel = state.diplomacy[pairKey(o.civId, o.targetCivId)] || { status: 'peace' };
      if (dup(p => p.targetCivId === o.targetCivId)) return 'One proposal per nation per turn';
      switch (o.action) {
        case 'declare_war': return rel.status === 'war' ? 'Already at war' : rel.status === 'alliance' ? 'Break the alliance first' : rel.truceUntil > state.turn ? `Truce until turn ${rel.truceUntil}` : other.nuclear && !civ.nuclear ? `${other.displayName} hold a nuclear deterrent` : true;
        case 'denounce': return rel.status === 'war' ? 'Already at war' : rel.status === 'alliance' ? 'Break the alliance first' : (rel.denouncedTurn != null && state.turn - rel.denouncedTurn < 10) ? `Already denounced recently (turn ${rel.denouncedTurn})` : true;
        case 'propose_peace': return rel.status === 'war' ? true : 'Not at war';
        case 'propose_trade': {
          if (rel.status === 'war') return 'At war'; if (rel.trade) return 'Agreement exists';
          if (!knows(state, o.civId, 'currency')) return 'Trade agreements require Currency';
          if (!knows(state, o.targetCivId, 'currency')) return `${other.displayName} do not know Currency yet`;
          if (tradeAgreements(state, o.civId).length >= tradeCapacity(state, o.civId)) return `All ${tradeCapacity(state, o.civId)} trade routes in use (Markets, a Harbor and Trade Networks add more)`;
          return true;
        }
        case 'cancel_trade': return rel.trade ? true : 'No agreement';
        case 'propose_map_exchange': return rel.status === 'war' ? 'At war' : rel.mapExchange && rel.mapExchangeTurn === state.turn ? 'Maps already exchanged this turn' : true;
        case 'propose_intelligence_sharing': return rel.status === 'war' ? 'At war' : rel.intelligenceSharing ? 'Intelligence sharing already active' : rel.status === 'alliance' ? 'Allies already share intelligence' : true;
        case 'end_intelligence_sharing': return rel.intelligenceSharing ? true : 'No intelligence-sharing agreement';
        case 'propose_alliance': return rel.status === 'peace' ? true : rel.status === 'alliance' ? 'Already allied' : 'At war';
        case 'break_alliance': return rel.status === 'alliance' ? (rel.overlord === o.civId ? 'Release your vassal instead' : true) : 'Not allied';
        case 'gift_gold': return Number.isFinite(o.amount) && o.amount > 0 ? true : 'Choose an amount';
        case 'demand_vassal': {
          if (!knows(state, o.civId, 'feudalism')) return 'Vassals require Feudalism';
          if (rel.status !== 'war') return 'Only a beaten enemy can be made a vassal';
          const mine = rel.warScore?.[o.civId] || 0, theirs = rel.warScore?.[o.targetCivId] || 0;
          return mine - theirs >= FEUDAL.vassalWarscore ? true : `Win more of the war first (war score ${Math.round(mine - theirs)} of ${FEUDAL.vassalWarscore})`;
        }
        case 'royal_marriage': {
          if (!knows(state, o.civId, 'feudalism')) return 'Royal marriages require Feudalism';
          if (rel.status === 'war') return 'At war'; if (rel.marriage) return 'Already joined by marriage';
          if (['republic', 'city_state', 'tribal_council'].includes(civ.government) || other.isTribe) return 'Needs a ruling house on both sides';
          return true;
        }
        case 'release_vassal': return rel.overlord === o.civId ? true : 'Not your vassal';
        case 'invite_org': { const g = state.organisations?.[o.orgId]; if (!g || !g.members.includes(o.civId)) return 'Not your organisation'; if (g.members.includes(o.targetCivId)) return 'Already a member'; if (!knows(state, o.targetCivId, 'international_law')) return `${other.displayName} do not know International Law`; return rel.status === 'war' ? 'At war' : true; }
        default: return 'Unknown diplomatic action';
      }
    }
    case 'accept_offer': case 'decline_offer': return civ.offers?.some(x => x.id === o.offerId) ? true : 'Offer has expired';
    default: return FUTURE_ORDERS[o.type] != null ? validateFuture(state, o, civ, dup) : 'Unhandled order';
  }
}

/* ---------- movement graph ---------- */
export const atWar = (state, a, b) => state.diplomacy[pairKey(a, b)]?.status === 'war';
export const allied = (state, a, b) => state.diplomacy[pairKey(a, b)]?.status === 'alliance';
export const hostileArmyAt = (state, civId, tid) => Object.values(state.armies).some(x => x.territoryId === tid && x.owner !== civId && atWar(state, civId, x.owner));
/** May an army of civId enter tid? Own, unowned, allied, or enemy (at war) territory. */
export function canEnter(state, civId, tid) {
  const owner = state.territories[tid]?.owner;
  return !owner || owner === civId || atWar(state, civId, owner) || allied(state, civId, owner);
}
export const hostileFleetAt = (state, civId, tid) => Object.values(state.armies).some(x => x.territoryId === tid && x.owner !== civId && isFleet(x) && atWar(state, civId, x.owner));
/** Ports a nation's ships may dock in: Harbor cities of its own or of an ally. */
export const friendlyPort = (state, civId) => (tid) => { const o = state.territories[tid]?.owner; return !!o && (o === civId || allied(state, civId, o)) && hasHarbor(state, tid); };
/** Fleet route over sea zones and friendly ports. Returns [from, ..., to] or null. */
export function findFleetPath(state, civId, from, to) { return findFleetRoute(state, civId, from, to, friendlyPort(state, civId)); }
/** A zone worth attacking: enemy ships in it, or an enemy coast on it (blockade). */
export function fleetTargetHostile(state, civId, zid) {
  if (!isZone(zid)) return false;
  if (hostileFleetAt(state, civId, zid)) return true;
  return ZONES.get(zid).land.some(t => { const o = state.territories[t]?.owner; return o && atWar(state, civId, o); });
}
export function neighbors(state, civId, tid) {
  const mt = terr(tid);
  return canEmbark(state, civId) ? [...mt.adj, ...voyageTargets(tid, voyageRange(state, civId), canSailDeep(state, civId))] : mt.adj;
}
/** Shortest path (BFS) for an army; enemy territory may only be the final step for attack/raid,
 *  and passing through enemy land is allowed only when at war. Returns [from, ..., to] or null. */
export function findPath(state, civId, from, to, stance = 'move') {
  if (from === to) return [from];
  const prev = new Map([[from, null]]); const q = [from];
  while (q.length) {
    const x = q.shift();
    for (const n of neighbors(state, civId, x)) {
      if (prev.has(n)) continue;
      if (!canEnter(state, civId, n)) continue;
      prev.set(n, x);
      if (n === to) { const path = [n]; let c = x; while (c) { path.unshift(c); c = prev.get(c); } return path; }
      q.push(n);
    }
    if (prev.size > 900) break;
  }
  return null;
}

/* ---------- application ---------- */
export function pay(state, civId, cost) { const s = state.resources[civId]; for (const [k, v] of Object.entries(cost)) s[k] = (s[k] || 0) - v; }

export function applyOrder(state, o, ctx) {
  const civ = state.civilizations[o.civId];
  if (o.type !== 'transform') pay(state, o.civId, orderCost(state, o));
  switch (o.type) {
    case 'research': {
      const R = state.research[o.civId];
      if (o.path) { const p = researchPath(state, o.civId, o.techId); setResearch(R, p[0]); R.queue = p.slice(1); }
      else { setResearch(R, o.techId); R.queue = []; }
      break;    }
    case 'set_faith': {
      if (civ.faith) { civ.faithChangedTurn = state.turn; const LD = state.lawsAndDecisions[o.civId]; LD.active = (LD.active || []).filter(x => x.id !== 'faith_upheaval'); LD.active.push({ id: 'faith_upheaval', until: state.turn + 10 }); }
      else civ.faithChangedTurn = state.turn;
      civ.faith = o.faithId;
      { const cap = state.territories[civ.capitalId]; if (cap && !(cap.holy && cap.holy === cap.faith)) cap.faith = o.faithId; } // a holy site keeps its faith
      ctx.news({ kind: 'faith', text: `${civ.displayName} embrace${civ.isPlayer ? '' : 's'} ${FAITH_BY_ID[o.faithId].name} as the faith of the realm.`, civIds: [civ.id], importance: civ.isPlayer ? 3 : 1 });
      break;
    }
    case 'set_tactic': state.armies[o.armyId].tactic = o.tactic; break;
    case 'set_ideology': {
      if (civ.ideology) { const LD = state.lawsAndDecisions[o.civId]; LD.active = (LD.active || []).filter(x => x.id !== 'faith_upheaval'); LD.active.push({ id: 'faith_upheaval', until: state.turn + 6 }); }
      civ.ideology = o.ideologyId; civ.ideologyTurn = state.turn;
      ctx.news({ kind: 'ideology', text: `${civ.displayName} embrace${civ.isPlayer ? '' : 's'} ${IDEOLOGY_BY_ID[o.ideologyId].name}.`, civIds: [civ.id], importance: civ.isPlayer ? 3 : 1 });
      break;
    }
    case 'set_bomb_target': civ.bombTarget = o.territoryId ?? null; break;
    case 'found_org': {
      state.organisations ??= {}; state.meta.nextIds.org = (state.meta.nextIds.org || 0) + 1;
      const id = `org-${state.meta.nextIds.org}`;
      state.organisations[id] = { id, kind: o.kind, name: o.name || (o.kind === 'world' ? 'World Assembly' : `${civ.displayName} ${ORG.kinds[o.kind].name}`), founder: o.civId, members: [o.civId], founded: state.turn };
      ctx.news({ kind: 'diplomacy', text: `${civ.displayName} found${civ.isPlayer ? '' : 's'} the ${state.organisations[id].name}.`, civIds: [civ.id], importance: civ.isPlayer ? 3 : 2, public: true });
      break;
    }
    case 'join_org': { const g = state.organisations[o.orgId]; g.members.push(o.civId); ctx.news({ kind: 'diplomacy', text: `${civ.displayName} join${civ.isPlayer ? '' : 's'} the ${g.name}.`, civIds: [civ.id, ...g.members], importance: civ.isPlayer || g.members.includes(state.playerCivilizationId) ? 2 : 0, public: true }); break; }
    case 'leave_org': { const g = state.organisations[o.orgId]; g.members = g.members.filter(x => x !== o.civId); if (!g.members.length) delete state.organisations[o.orgId]; else if (g.founder === o.civId) g.founder = g.members[0]; break; }
    case 'set_tax': civ.taxRate = Math.round(o.rate); break;
    case 'set_government': civ.government = o.govId; civ.stability = Math.max(0, civ.stability - 10);
      if (!civ.isTribe) ctx.news({ kind: 'government', text: `${civ.displayName} adopts ${GOVERNMENT_BY_ID[o.govId].name}.`, civIds: [civ.id], importance: civ.isPlayer ? 2 : 1 }); break;
    case 'toggle_law': { const LD = state.lawsAndDecisions[o.civId]; LD.changed = LD.changed || {}; LD.changed[o.lawId] = state.turn; const L = LD.laws; const i = L.indexOf(o.lawId); if (o.on && i < 0) L.push(o.lawId); if (!o.on && i >= 0) L.splice(i, 1); break; }
    case 'integrate': { const t = state.territories[o.territoryId]; t.integration = Math.min(100, (t.integration ?? 100) + IC.integrateStep); break; }
    case 'seek_great_person': ctx.spawnGreatPerson(o.civId); break;
    case 'decision': {
      const d = DECISION_BY_ID[o.decisionId]; const LD = state.lawsAndDecisions[o.civId];
      LD.lastUsed = LD.lastUsed || {}; LD.lastUsed[d.id] = state.turn;
      if (d.turns) { LD.active = (LD.active || []).filter(x => x.until > state.turn && x.id !== d.id); LD.active.push({ id: d.id, until: state.turn + d.turns }); }
      if (d.adoptWays && civ.assimilation?.people) { civ.adoptedPeoples = [...(civ.adoptedPeoples || []), civ.assimilation.people];
        ctx.news({ kind: 'transformation', text: `${civ.displayName} adopt the ways of the ${civ.assimilation.people}. A new Nation Path opens.`, civIds: [civ.id], importance: 3 }); }
      if (d.levies) ctx.raiseLevies(o.civId, d.turns);
      if (d.deterrent) { civ.nuclear = true; ctx.news({ kind: 'diplomacy', text: `${civ.displayName} now hold${civ.isPlayer ? '' : 's'} a nuclear deterrent.`, civIds: [civ.id], importance: 3, public: true }); }
      if (d.instant?.manpowerPct) { let pop = 0; for (const t of Object.values(state.territories)) if (t.owner === o.civId) pop += t.pop; state.resources[o.civId].manpower += pop * BALANCE.manpowerCapShare * d.instant.manpowerPct / 100; }
      if (civ.isPlayer) ctx.news({ kind: 'decision', text: `${civ.displayName} proclaims: ${d.name}.`, civIds: [civ.id], importance: 2 });
      break;
    }
    case 'transform': { const { oldName, newName } = applyTransformation(state, o.civId, o.nodeId);
      ctx.news({ kind: 'transformation', text: `${oldName} becomes ${newName}.`, civIds: [o.civId], importance: 3 }); break; }
    case 'settle': {
      const t = state.territories[o.territoryId];
      t.owner = o.civId; t.cultureId = cultureOfCiv(civ, terr(o.territoryId)); t.integration = 100; t.unsettledYears = 0; t.automation = !civ.isPlayer;
      if (!state.cities[o.territoryId]) createCity(state, o.territoryId, 1);
      else { const c = state.cities[o.territoryId]; if (c.ruins) { c.ruins = false; c.level = 1; c.buildings = []; } }
      state.cities[o.territoryId].garrison = { militia: 1 };
      if (terr(o.territoryId).adj.some(n => state.territories[n].owner === o.civId && state.territories[n].colony)) t.colony = o.civId; // settling out from a colony
      ctx.news({ kind: 'settle', text: `${civ.displayName} settles ${terr(o.territoryId).name}.`, civIds: [o.civId], territoryId: o.territoryId, importance: civ.isPlayer ? 2 : 0 });
      break;
    }
    case 'colonize': {
      const t = state.territories[o.territoryId];
      t.owner = o.civId; t.cultureId = cultureOfCiv(civ, terr(o.territoryId)); t.integration = 100; t.unsettledYears = 0; t.automation = !civ.isPlayer; t.colony = o.civId;
      if (civ.faith) t.faith = civ.faith;
      if (!state.cities[o.territoryId]) createCity(state, o.territoryId, 1);
      else { const c = state.cities[o.territoryId]; if (c.ruins) { c.ruins = false; c.level = 1; c.buildings = []; } }
      state.cities[o.territoryId].garrison = { militia: 1 };
      ctx.news({ kind: 'settle', text: `${civ.displayName} found${civ.isPlayer ? '' : 's'} a colony at ${terr(o.territoryId).name}.`, civIds: [o.civId], territoryId: o.territoryId, importance: civ.isPlayer ? 3 : 1 });
      break;
    }
    case 'charter_colony': ctx.charterColony(o.civId, o.territoryId); break;
    case 'build_rail': state.production[o.territoryId].queue.push({ qid: nextQid(state), kind: 'rail', id: 'rail', yearsLeft: RAIL.years, totalYears: RAIL.years }); break;
    case 'create_front': {
      state.fronts ??= {}; state.meta.nextIds.front = (state.meta.nextIds.front || 0) + 1;
      const id = `front-${state.meta.nextIds.front}`; const n = Object.values(state.fronts).filter(f => f.owner === o.civId).length;
      state.fronts[id] = { id, owner: o.civId, enemy: o.enemyCivId, armies: [...o.armyIds], stance: o.stance, name: o.name || `Army Group ${['North', 'South', 'East', 'West', 'Centre', 'Reserve'][n] ?? n + 1}` };
      break;
    }
    case 'set_front': { const f = state.fronts[o.frontId]; if (o.stance) f.stance = o.stance; for (const id of o.addArmyIds || []) if (!f.armies.includes(id)) f.armies.push(id); if (o.removeArmyIds) { f.armies = f.armies.filter(x => !o.removeArmyIds.includes(x)); for (const x of o.removeArmyIds) if (state.armies[x]) state.armies[x].order = null; } break; }
    case 'disband_front': { for (const x of state.fronts[o.frontId].armies) if (state.armies[x]) state.armies[x].order = null; delete state.fronts[o.frontId]; break; }
    case 'build_road': state.production[o.territoryId].queue.push({ qid: nextQid(state), kind: 'road', id: 'road', yearsLeft: ROAD.years, totalYears: ROAD.years }); break;
    case 'assault': state.armies[o.armyId].order = { ...state.armies[o.armyId].order, assault: true }; break;
    case 'build': state.production[o.territoryId].queue.push({ qid: nextQid(state), kind: 'building', id: o.buildingId, yearsLeft: BUILDING_BY_ID[o.buildingId].years, totalYears: BUILDING_BY_ID[o.buildingId].years }); break;
    case 'cancel_queue': { const q = state.production[o.territoryId].queue; const i = q.findIndex(x => x.qid === o.qid); if (i < 0) break; const item = q.splice(i, 1)[0];
      const refund = item.kind === 'rail' ? RAIL.cost : item.kind === 'road' ? ROAD.cost : item.kind === 'building' ? BUILDING_BY_ID[item.id].cost : item.kind === 'upgrade' ? (CITY_LEVELS.find(c => c.level === item.level)?.cost || {}) : unitCost(state, o.civId, item.id);
      for (const [k, v] of Object.entries(refund)) state.resources[o.civId][k] += Math.floor(v * (item.count || 1) * 0.5); break; }
    case 'upgrade_city': { const n = CITY_LEVELS.find(c => c.level === state.cities[o.territoryId].level + 1);
      state.production[o.territoryId].queue.push({ qid: nextQid(state), kind: 'upgrade', id: 'city_level', level: n.level, yearsLeft: 20, totalYears: 20 }); break; }
    case 'recruit': {
      const u = UNIT_BY_ID[o.unitId];
      if (u.years === 0) { const g = state.cities[o.territoryId].garrison; g[o.unitId] = (g[o.unitId] || 0) + (o.count || 1); }
      else state.production[o.territoryId].queue.push({ qid: nextQid(state), kind: 'unit', id: o.unitId, count: o.count || 1, yearsLeft: u.years, totalYears: u.years });
      break;
    }
    case 'upgrade_units': {
      const units = o.armyId ? state.armies[o.armyId].units : state.cities[o.territoryId].garrison;
      const to = upgradeTarget(state, o.civId, o.unitId).id; const n = Math.min(units[o.unitId], o.count || Infinity);
      units[to] = (units[to] || 0) + n; units[o.unitId] -= n; if (units[o.unitId] <= 0) delete units[o.unitId]; break;
    }
    case 'rebuild_ruins': { const c = state.cities[o.territoryId]; c.ruins = false; c.level = 1; c.buildings = []; c.damage = 0; c.foodStore = 20; c.garrison = c.garrison || {}; break; }
    case 'form_army': {
      const g = state.cities[o.territoryId].garrison;
      for (const [u, n] of Object.entries(o.units)) { g[u] -= n; if (g[u] <= 0) delete g[u]; }
      const id = `army-${String(state.meta.nextIds.army++).padStart(4, '0')}`;
      const fleet = Object.keys(o.units).every(u => UNIT_BY_ID[u].naval);
      const count = Object.values(state.armies).filter(a => a.owner === o.civId && isFleet(a) === fleet).length + 1;
      const _eq = cityEquipTier(state, o.civId, o.territoryId); const _rk = cityStartRank(state, o.territoryId); const _hp = Object.fromEntries(Object.keys(o.units).map(k => [k, 1])); const _xp = _rk ? Object.fromEntries(Object.keys(o.units).map(k => [k, _rk])) : {}; state.armies[id] = { id, owner: o.civId, territoryId: o.territoryId, units: { ...o.units }, hp: _hp, xp: _xp, equip: { w: _eq, a: _eq }, generalId: null, order: null, name: o.name || (fleet ? `Fleet ${count}` : `Army ${count}`) };
      break;
    }
    case 'garrison_army': { const a = state.armies[o.armyId]; const g = state.cities[a.territoryId].garrison; for (const [u, n] of Object.entries(a.units)) g[u] = (g[u] || 0) + n; releaseGeneral(state, a); delete state.armies[o.armyId]; break; }
    case 'split_army': {
      const a = state.armies[o.armyId];
      const req = o.units || {};
      for (const [u, n] of Object.entries(req)) { a.units[u] -= n; if (a.units[u] <= 0) delete a.units[u]; }
      const id = `army-${String(state.meta.nextIds.army++).padStart(4, '0')}`;
      const count = Object.values(state.armies).filter(x => x.owner === o.civId && !isFleet(x)).length + 1;
      const _hp = Object.fromEntries(Object.keys(req).map(k => [k, a.hp?.[k] ?? 1]));
      const _xp = {}; for (const k of Object.keys(req)) if (a.xp?.[k]) _xp[k] = a.xp[k];
      const _eq = { w: a.equip?.w || 0, a: a.equip?.a || 0 };
      let genId = null;
      if (o.juniorId && (a.juniorIds || []).includes(o.juniorId) && state.greatPeople?.[o.juniorId]?.alive) {
        a.juniorIds = a.juniorIds.filter(x => x !== o.juniorId);
        genId = o.juniorId;
        state.greatPeople[genId].role = 'general';
        state.greatPeople[genId].assignment = id;
      }
      state.armies[id] = { id, owner: o.civId, territoryId: a.territoryId, units: { ...req }, hp: _hp, xp: _xp, equip: _eq, generalId: genId, juniorIds: [], order: null, name: (typeof o.name === 'string' && o.name.trim()) ? o.name.trim().slice(0, 32) : `${a.name.slice(0, 20)} Det. ${count}` };
      break;
    }
    case 'merge_armies': {
      const a = state.armies[o.armyId], b = state.armies[o.intoArmyId];
      for (const [u, n] of Object.entries(a.units)) {
        b.units[u] = (b.units[u] || 0) + n;
        if (a.hp?.[u] != null && b.hp) b.hp[u] = b.hp[u] != null ? Math.min(1, (b.hp[u] + a.hp[u]) / 2) : a.hp[u];
        if (a.xp?.[u] != null && b.xp) b.xp[u] = Math.max(b.xp[u] || 0, a.xp[u]);
      }
      if (!b.generalId && a.generalId) { b.generalId = a.generalId; state.greatPeople[a.generalId].assignment = b.id; a.generalId = null; }
      const jrCap = maxJuniorCommanders(state, o.civId);
      b.juniorIds = (b.juniorIds || []).filter(jid => state.greatPeople?.[jid]?.alive);
      for (const jid of (a.juniorIds || [])) {
        const jgp = state.greatPeople?.[jid];
        if (jgp && jgp.alive && b.juniorIds.length < jrCap && !b.juniorIds.includes(jid) && jid !== b.generalId) {
          b.juniorIds.push(jid); jgp.assignment = b.id;
        } else if (jgp && jgp.assignment === a.id) { jgp.role = 'none'; jgp.assignment = null; }
      }
      a.juniorIds = [];
      releaseGeneral(state, a);
      delete state.armies[o.armyId];
      break;
    }
    case 'disband': { const a = state.armies[o.armyId]; const mp = unitCount(a.units) * 0.5 * 0.5; state.resources[o.civId].manpower += mp; releaseGeneral(state, a); delete state.armies[o.armyId]; break; }
    case 'army_stop': state.armies[o.armyId].order = null; break;
    case 'army_move': state.armies[o.armyId].order = { stance: o.stance, targetId: o.targetId, fate: o.fate || 'occupy' }; break;
    case 'assign_gp': assignGreatPerson(state, o); break;
    case 'set_army_auto': state.armies[o.armyId].auto = !!o.enabled; break;
    case 'set_automation': { const t = state.territories[o.territoryId]; t.automation = !!o.enabled; if (o.priorities) t.priorities = { ...o.priorities }; break; }
    case 'rename': {
      if (o.kind === 'civ' && o.id === o.civId) civ.displayName = o.name.trim();
      if (o.kind === 'city' && ownsT(state, o.civId, o.id)) state.cities[o.id].name = o.name.trim();
      if (o.kind === 'army' && state.armies[o.id]?.owner === o.civId) state.armies[o.id].name = o.name.trim();
      if (o.kind === 'gp' && state.greatPeople[o.id]?.civId === o.civId) state.greatPeople[o.id].name = o.name.trim();
      if (o.kind === 'front' && state.fronts?.[o.id]?.owner === o.civId) state.fronts[o.id].name = o.name.trim();
      if (o.kind === 'org' && state.organisations?.[o.id]?.members?.includes(o.civId)) state.organisations[o.id].name = o.name.trim();
      break;
    }
    case 'customize_banner': {
      if (o.colorHex && /^#[0-9a-fA-F]{6}$/.test(o.colorHex)) {
        const r = parseInt(o.colorHex.slice(1, 3), 16) / 255;
        const g = parseInt(o.colorHex.slice(3, 5), 16) / 255;
        const b = parseInt(o.colorHex.slice(5, 7), 16) / 255;
        const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
        const sat = d ? d / (1 - Math.abs(2 * l - 1)) : 0;
        const h = !d ? 0 : mx === r ? 60 * (((g - b) / d) % 6) : mx === g ? 60 * ((b - r) / d + 2) : 60 * ((r - g) / d + 4);
        civ.color = { h: Math.round((h + 360) % 360), s: Math.round(sat * 100), l: Math.round(l * 100) };
      }
      if (typeof o.flagDescription === 'string') civ.flagDescription = o.flagDescription.trim();
      break;
    }
    case 'build_wonder': startWonder(state, o.civId, o.territoryId, o.wonderId, ctx.news); break;
    case 'resolve_event': applyEventChoice(state, o.civId, o.eventId, o.choiceIdx, ctx.news); break;
    case 'assign_council': assignCouncilSeat(state, o.civId, o.seatId, o.gpId || null); break;
    case 'promote_officer': {
      state.resources[o.civId].influence = Math.max(0, (state.resources[o.civId].influence || 0) - 15);
      promoteVeteranFromArmy(state, o.civId, o.armyId, ctx.news);
      break;
    }
    case 'rearm_army': {
      const a = state.armies[o.armyId];
      if (a && a.owner === o.civId) {
        const tier = cityEquipTier(state, o.civId, a.territoryId);
        const cost = orderCost(state, o);
        state.resources[o.civId].gold = Math.max(0, (state.resources[o.civId].gold || 0) - (cost.gold || 0));
        a.equip = { w: Math.max(a.equip?.w || 0, tier), a: Math.max(a.equip?.a || 0, tier) };
      }
      break;
    }
    case 'diplomacy': ctx.diplomacy(o); break;
    case 'accept_offer': case 'decline_offer': ctx.offer(o); break;
    default: if (FUTURE_ORDERS[o.type] != null) applyFuture(state, o, ctx);
  }
}

export function releaseGeneral(state, army) {
  if (army.generalId && state.greatPeople[army.generalId]) { state.greatPeople[army.generalId].role = 'none'; state.greatPeople[army.generalId].assignment = null; }
  for (const jid of (army.juniorIds || [])) { const jgp = state.greatPeople?.[jid]; if (jgp && jgp.assignment === army.id) { jgp.role = 'none'; jgp.assignment = null; } }
}
export function assignGreatPerson(state, o) {
  const gp = state.greatPeople[o.gpId];
  // clear previous role
  if (gp.role === 'governor' && state.territories[gp.assignment]?.governorId === gp.id) state.territories[gp.assignment].governorId = null;
  if (gp.role === 'general' && state.armies[gp.assignment]?.generalId === gp.id) state.armies[gp.assignment].generalId = null;
  if (gp.role === 'leader' && state.civilizations[gp.civId].leaderGpId === gp.id) state.civilizations[gp.civId].leaderGpId = null;
  gp.role = o.role; gp.assignment = null;
  if (o.role === 'governor') { const t = state.territories[o.targetId]; if (t.governorId && state.greatPeople[t.governorId]) { state.greatPeople[t.governorId].role = 'none'; state.greatPeople[t.governorId].assignment = null; } t.governorId = gp.id; gp.assignment = o.targetId; }
  if (o.role === 'general') { const a = state.armies[o.targetId]; if (a.generalId && state.greatPeople[a.generalId]) { state.greatPeople[a.generalId].role = 'none'; state.greatPeople[a.generalId].assignment = null; } a.generalId = gp.id; gp.assignment = o.targetId; }
  if (o.role === 'leader') { const civ = state.civilizations[gp.civId]; if (civ.leaderGpId && state.greatPeople[civ.leaderGpId]) { state.greatPeople[civ.leaderGpId].role = 'none'; state.greatPeople[civ.leaderGpId].assignment = null; } civ.leaderGpId = gp.id; gp.assignment = gp.civId; }
}

/** Owned colony territories land-connected to tid (one overseas cluster). */
export const frontOf = (state, armyId) => Object.values(state.fronts || {}).find(f => f.armies.includes(armyId)) || null;
export function colonyCluster(state, civId, tid) {
  const seen = new Set([tid]); const q = [tid];
  while (q.length) { const x = q.shift(); for (const n of terr(x).adj) { const t = state.territories[n]; if (!seen.has(n) && t.owner === civId && t.colony) { seen.add(n); q.push(n); } } }
  return [...seen];
}
export function nextQid(state) { state.meta.nextIds.q = (state.meta.nextIds.q || 0) + 1; return `q${state.meta.nextIds.q}`; }

export function greatPersonCost(state, civId) {
  const living = Object.values(state.greatPeople).filter(g => g.civId === civId && g.alive).length;
  return IC.greatPersonBase + IC.greatPersonPerLiving * living;
}

```

---

## FILE 10/18 — `src/sim/peace.js`

```js
/**
 * Honor of Empires — Build 1.7 Negotiated Peace Conferences (Age of History II style).
 * Spend War Score to annex specific provinces, demand War Reparations, force vassalage,
 * humiliate rivals, or liberate conquered lands.
 */

export const PEACE_CLAUSES = {
  reparations: { id: 'reparations', name: 'War Reparations', cost: 15, text: '5% of the enemy treasury paid to you each turn for 10 turns.' },
  vassalize:   { id: 'vassalize',   name: 'Force Vassalage', cost: 45, text: 'Enemy becomes your tributary vassal.' },
  humiliate:   { id: 'humiliate',   name: 'Humiliate & Demilitarize', cost: 12, text: '+20 Influence, a 15-turn truce, and the enemy disbands a third of its field armies.' },
};

/** Compute available War Score negotiation budget for `proposerId` against `targetId`. */
export function peaceBudget(state, proposerId, targetId) {
  const key = [proposerId, targetId].sort().join('|');
  const rel = state.diplomacy?.[key];
  if (!rel || rel.status !== 'war') return 0;
  const mine = rel.warScore?.[proposerId] || 0;
  const theirs = rel.warScore?.[targetId] || 0;
  const net = mine - theirs;
  const turns = Math.max(0, (state.turn || 0) - (rel.since || 0));
  const raw = Math.round(net * 3.5 + (net >= 0 && turns >= 5 ? 10 : 0) + (net > 8 ? 12 : 0));
  return Math.max(0, Math.min(200, raw));
}

/** War Score cost to annex a specific enemy territory in a Peace Conference. */
export function territoryPeaceCost(state, tid, targetId) {
  const t = state.territories?.[tid];
  const city = state.cities?.[tid];
  const target = state.civilizations?.[targetId];
  if (!t || t.owner !== targetId) return 999;
  const isCap = target?.capitalId === tid;
  const lvl = city?.level || 1;
  const pop = t.pop || 1;
  return Math.max(8, Math.round(7 + lvl * 4 + Math.min(18, pop * 0.22) + (isCap ? 14 : 0)));
}

/** List annexable enemy territories (preferring border or occupied/adjacent lands, sorted by cost). */
export function annexableTerritories(state, proposerId, targetId, terrFn) {
  const mineIds = new Set(Object.values(state.territories || {}).filter(t => t.owner === proposerId).map(t => t.id));
  const enemy = Object.values(state.territories || {}).filter(t => t.owner === targetId);
  return enemy.map(t => {
    const geo = terrFn ? terrFn(t.id) : null;
    const border = geo ? (geo.adj || []).some(n => mineIds.has(n)) : false;
    const cost = territoryPeaceCost(state, t.id, targetId);
    const city = state.cities?.[t.id];
    return { id: t.id, name: city?.name || geo?.name || t.id, level: city?.level || 1, pop: Math.round(t.pop || 0), border, isCapital: state.civilizations?.[targetId]?.capitalId === t.id, cost };
  }).sort((a, b) => (b.border - a.border) || (a.cost - b.cost));
}

/** Evaluate whether the target will accept a negotiated Peace Treaty deal. */
export function evaluatePeaceDeal(state, proposerId, targetId, deal = {}) {
  const proposer = state.civilizations?.[proposerId];
  const target = state.civilizations?.[targetId];
  const key = [proposerId, targetId].sort().join('|');
  const rel = state.diplomacy?.[key];
  if (!proposer?.alive || !target?.alive || proposerId === targetId || rel?.status !== 'war') {
    return { budget: 0, totalCost: 0, remaining: 0, willAccept: false, reason: 'A peace conference requires two living civilizations currently at war.' };
  }
  const budget = peaceBudget(state, proposerId, targetId);
  const annex = [...new Set(Array.isArray(deal.annex) ? deal.annex : [])];
  let totalCost = 0;
  for (const tid of annex) totalCost += territoryPeaceCost(state, tid, targetId);
  if (deal.reparations) totalCost += PEACE_CLAUSES.reparations.cost;
  if (deal.vassalize) totalCost += PEACE_CLAUSES.vassalize.cost;
  if (deal.humiliate) totalCost += PEACE_CLAUSES.humiliate.cost;

  const whitePeace = totalCost === 0;
  const turns = Math.max(0, (state.turn || 0) - (rel?.since || 0));
  const willAccept = whitePeace ? (budget > 0 || turns >= 4) : (totalCost <= budget);

  return {
    budget,
    totalCost,
    remaining: budget - totalCost,
    willAccept,
    reason: willAccept ? 'Target will accept this treaty.' : `Demands (${totalCost} pts) exceed your War Score leverage (${budget} pts).`,
  };
}

/** Execute an accepted negotiated Peace Treaty immediately on game state. */
export function executePeaceDeal(state, proposerId, targetId, deal = {}, makePeaceFn, newsFn, captureFn = null) {
  const ev = evaluatePeaceDeal(state, proposerId, targetId, deal);
  if (!ev.willAccept) return { ok: false, reason: ev.reason };

  const pCiv = state.civilizations?.[proposerId];
  const tCiv = state.civilizations?.[targetId];
  const key = [proposerId, targetId].sort().join('|');
  const rel = state.diplomacy?.[key];
  const clauses = [];

  // 1. Annex selected provinces
  const annex = [...new Set(Array.isArray(deal.annex) ? deal.annex : [])].filter(tid => state.territories?.[tid]?.owner === targetId);
  const annexedNames = [];
  for (const tid of annex) {
    const t = state.territories[tid];
    annexedNames.push(state.cities?.[tid]?.name ?? tid);
    if (captureFn) {
      // the same hand-over as a conquest: build queue cleared, governors recalled, capital moved, a nation with no land left falls
      captureFn(state, t, proposerId, 'occupy', null);
      t.integration = Math.max(t.integration || 0, 60); // ceded by treaty, not taken by storm
    } else {
      t.owner = proposerId; t.integration = Math.max(t.integration || 0, 60); t.governorId = null; t.automation = !pCiv?.isPlayer;
      if (state.cities?.[tid]) { state.cities[tid].siege = null; state.cities[tid].garrison = {}; }
      if (state.production?.[tid]) state.production[tid] = { queue: [] };
    }
  }
  if (annexedNames.length) clauses.push(`annexed ${annexedNames.slice(0, 3).join(', ')}${annexedNames.length > 3 ? ` +${annexedNames.length - 3} more` : ''}`);
  if (!captureFn && tCiv && annex.includes(tCiv.capitalId)) {
    const rem = Object.values(state.territories || {}).filter(t => t.owner === targetId);
    if (rem.length) tCiv.capitalId = rem[0].id; else tCiv.alive = false;
  }

  // 2. War Reparations
  if (deal.reparations && tCiv?.alive) {
    state.reparations ??= [];
    state.reparations.push({ from: targetId, to: proposerId, until: (state.turn || 0) + 10, pct: 0.2 });
    clauses.push('10-turn War Reparations (20% gold)');
  }

  // 3. Force Vassalage
  if (deal.vassalize && rel && tCiv?.alive) {
    rel.overlord = proposerId;
    clauses.push(`${tCiv.displayName} became a vassal`);
  }

  // 4. Humiliate / Demilitarize
  if (deal.humiliate) {
    if (state.resources?.[proposerId]) state.resources[proposerId].influence = (state.resources[proposerId].influence || 0) + 20;
    let cut = 0;
    if (tCiv?.alive) for (const a of Object.values(state.armies || {})) {
      if (a.owner !== targetId) continue;
      for (const u of Object.keys(a.units || {})) { const k = Math.floor(a.units[u] / 3); if (k > 0) { a.units[u] -= k; cut += k; } }
    }
    clauses.push(`Humiliated (+20 Influence${cut ? `, ${cut} regiments disbanded` : ''})`);
  }

  // 5. Close the war cleanly (a nation annexed out of existence has no peace left to sign)
  if (makePeaceFn && tCiv?.alive) makePeaceFn(state, proposerId, targetId);
  if (deal.humiliate && rel) rel.truceUntil = (state.turn || 0) + 15;

  const summary = clauses.length
    ? `Treaty signed with ${tCiv?.displayName || targetId}: ${clauses.join('; ')}.`
    : `White Peace signed with ${tCiv?.displayName || targetId}.`;

  if (newsFn) {
    newsFn({
      kind: 'peace',
      public: true,
      text: `Peace Conference: ${pCiv?.displayName || proposerId} & ${tCiv?.displayName || targetId} — ${clauses.length ? clauses.join(', ') : 'White Peace'}.`,
      civIds: [proposerId, targetId],
      importance: 3,
    });
  }

  return { ok: true, summary, clauses };
}

/** Tick active War Reparations each turn: transfer 20% of debtor's gold reserves/income to creditor. */
export function tickReparations(state) {
  if (!Array.isArray(state.reparations) || !state.reparations.length) return;
  const keep = [];
  for (const r of state.reparations) {
    if (r.until <= state.turn) continue;
    const fromCiv = state.civilizations?.[r.from], toCiv = state.civilizations?.[r.to];
    if (!fromCiv?.alive || !toCiv?.alive) continue;
    const fromRes = state.resources?.[r.from], toRes = state.resources?.[r.to];
    if (fromRes && toRes && (fromRes.gold || 0) > 5) {
      const pay = Math.max(2, Math.min(fromRes.gold * 0.15, Math.round((fromRes.gold || 0) * (r.pct || 0.2) * 0.25)));
      fromRes.gold = Math.max(0, fromRes.gold - pay);
      toRes.gold = (toRes.gold || 0) + pay;
    }
    keep.push(r);
  }
  state.reparations = keep;
}

```

---

## FILE 11/18 — `src/sim/religion.js`

```js
/**
 * Honor of Empires — Build 2.1 Living Religion System.
 * Adds Fervor (0–100%), Faith-Named Great Holy Wars (Crusade, Jihad, Sacred Dharmic War, Great Holy War),
 * Religious Military Orders, Grand Sanctuary Monuments, Inquisitors/Missionaries,
 * and Orthodoxy vs. Tolerance tradeoffs (easy stability & zealot power vs. slower research & diplomatic friction).
 */
import { FAITH_BY_ID } from '../data/faiths.js';
import { UNIT_BY_ID, ERA_BY_ID } from '../data/rules.js';

export const RELIGIOUS_STANCES = {
  orthodoxy: {
    id: 'orthodoxy',
    name: 'Enforced Orthodoxy',
    icon: '✝',
    text: '+12 Stability, +0.8 Influence/yr, +15 Fervor cap, unlocks Holy Orders & Holy Wars. Fault: −12% Research & rival-faith friction.',
  },
  balanced: {
    id: 'balanced',
    name: 'Established Faith',
    icon: '⚖',
    text: 'Balanced religious institutions: steady Fervor, moderate stability, no research penalty.',
  },
  tolerance: {
    id: 'tolerance',
    name: 'Religious Tolerance',
    icon: '🕊',
    text: '+12% Research, +10% Trade, halves multi-faith unrest. Fault: caps Fervor at 45% (no Holy Wars or Holy Orders).',
  },
};

export function faithFamilyOf(faithId) {
  const f = FAITH_BY_ID[faithId];
  if (!f) return 'folk';
  const id = (f.id || '').toLowerCase();
  const nm = (f.name || '').toLowerCase();
  if (/christ|catholic|orthodox|protestant/.test(id + nm)) return 'christian';
  if (/islam|sunni|shia/.test(id + nm)) return 'islamic';
  if (/hindu|buddh|sikh|jain|vedic|dharm/.test(id + nm)) return 'dharmic';
  if (/confuc|tao|shinto/.test(id + nm)) return 'east_asian';
  return f.family || 'folk';
}

export function holyWarTitle(faithId) {
  const fam = faithFamilyOf(faithId);
  if (fam === 'christian') return 'Crusade';
  if (fam === 'islamic') return 'Jihad';
  if (fam === 'dharmic') return 'Sacred Dharmic War';
  if (fam === 'east_asian') return 'Heavenly Mandate War';
  return 'Great Holy War';
}

export function holyOrderUnitFor(faithId) {
  const fam = faithFamilyOf(faithId);
  if (fam === 'christian') return { id: 'templar_knights', name: 'Templar Crusader Order' };
  if (fam === 'islamic') return { id: 'ghazi_riders', name: 'Ghazi Mujahideen Order' };
  if (fam === 'dharmic' || fam === 'east_asian') return { id: 'warrior_monks', name: 'Saffron Warrior-Monks' };
  return { id: 'sacred_zealots', name: 'Sacred Temple Guard' };
}

export function ensureReligionState(state, civId) {
  state.religion ??= {};
  if (!state.religion[civId]) {
    state.religion[civId] = {
      fervor: 45,
      stance: 'balanced',
      holyWarTarget: null,
      holyWarUntil: 0,
      sanctuaryTid: null,
    };
  }
  return state.religion[civId];
}

/** Compute Religious Unity (0..100%) — share of owned territories following the state faith. */
export function religiousUnity(state, civId) {
  const faith = state.civilizations?.[civId]?.faith;
  if (!faith) return 0;
  const mine = Object.values(state.territories || {}).filter(t => t.owner === civId);
  if (!mine.length) return 100;
  const same = mine.filter(t => t.faith === faith).length;
  return Math.round((same / mine.length) * 100);
}

/** Nation-wide modifiers from Fervor, Stance, Grand Sanctuary, and Active Holy Wars (with real faults!). */
export function religionEffects(state, civId) {
  const civ = state.civilizations?.[civId];
  if (!civ?.faith) return {};
  const r = state.religion?.[civId];
  if (!r) return {};
  const out = {};
  const ferv = r.fervor ?? 45;

  if (r.stance === 'orthodoxy') {
    out.stability = (out.stability || 0) + 12;
    out.influence = (out.influence || 0) + 0.8;
    out.researchPct = (out.researchPct || 0) - 12;
  } else if (r.stance === 'tolerance') {
    out.researchPct = (out.researchPct || 0) + 12;
    out.tradePct = (out.tradePct || 0) + 10;
    out.tolerance = 1;
  }

  // Fervor tier effects (strengths AND zealotry fault)
  if (ferv >= 55) {
    out.stability = (out.stability || 0) + (ferv >= 80 ? 10 : 6);
    out.influence = (out.influence || 0) + (ferv >= 80 ? 0.8 : 0.4);
  }
  if (ferv >= 78 && r.stance !== 'tolerance') {
    // Zealotry fault: dogma slows scientific inquiry
    out.researchPct = (out.researchPct || 0) - 8;
  }

  // Grand Sanctuary Monument
  if (r.sanctuaryTid && state.territories?.[r.sanctuaryTid]?.owner === civId) {
    out.stability = (out.stability || 0) + 8;
    out.influence = (out.influence || 0) + 1.2;
  }

  // Active Holy War combat fervor
  if (r.holyWarTarget && (r.holyWarUntil || 0) > (state.turn || 0)) {
    out.attackPct = (out.attackPct || 0) + 18;
  }

  return out;
}

/** Update Fervor each turn based on Religious Unity, Temples/Cathedrals, Theocracy, and Stance. */
export function advanceReligion(state) {
  for (const civ of Object.values(state.civilizations || {})) {
    if (!civ.alive || !civ.faith) continue;
    const r = ensureReligionState(state, civ.id);
    const unity = religiousUnity(state, civ.id);
    const sanctuaries = Object.values(state.cities || {}).filter(c =>
      state.territories?.[c.territoryId]?.owner === civ.id &&
      (c.buildings || []).some(b => ['temple', 'monastery', 'cathedral'].includes(b))
    ).length;

    let target = Math.round(25 + unity * 0.45 + Math.min(20, sanctuaries * 4) + (civ.government === 'theocracy' ? 18 : 0));
    if (r.stance === 'orthodoxy') target += 15;
    if (r.stance === 'tolerance') target = Math.min(45, target - 15);
    target = Math.max(10, Math.min(100, target));

    r.fervor = Math.round(r.fervor + (target - r.fervor) * 0.25);
    if (r.holyWarTarget && (r.holyWarUntil || 0) <= (state.turn || 0)) {
      r.holyWarTarget = null;
    }
  }
}

/** 1-Tap Religious Actions (executed via session.commitImmediate). */
export function runReligiousAction(state, civId, action, payload = {}, newsFn = null) {
  const civ = state.civilizations?.[civId];
  const res = state.resources?.[civId];
  if (!civ?.alive) return { ok: false, reason: 'Your civilization is no longer active.' };
  if (!civ.faith || !res) return { ok: false, reason: 'Establish a State Faith first.' };
  const r = ensureReligionState(state, civId);

  if (action === 'set_rel_stance') {
    const st = RELIGIOUS_STANCES[payload.stance];
    if (!st) return { ok: false, reason: 'Unknown religious stance.' };
    if (r.stance === st.id) return { ok: false, reason: 'Already in this stance.' };
    if ((res.influence || 0) < 10) return { ok: false, reason: 'Need 10 Influence.' };
    res.influence -= 10;
    r.stance = st.id;
    if (st.id === 'tolerance') r.fervor = Math.min(45, r.fervor);
    return { ok: true, summary: `Religious policy shifted to ${st.name}.` };
  }

  if (action === 'send_inquisitors') {
    if ((res.influence || 0) < 10) return { ok: false, reason: 'Need 10 Influence.' };
    const unconverted = Object.values(state.territories || {}).filter(t => t.owner === civId && t.faith !== civ.faith);
    if (!unconverted.length) return { ok: false, reason: 'All your provinces already follow your state faith!' };
    res.influence -= 10;
    const picked = unconverted.slice(0, 2);
    for (const t of picked) {
      t.faith = civ.faith;
      t.devastation = Math.min(60, (t.devastation || 0) + 6);
    }
    r.fervor = Math.min(100, r.fervor + 6);
    return { ok: true, summary: `Missionaries & Inquisitors converted ${picked.length} province(s) to ${FAITH_BY_ID[civ.faith]?.name}.` };
  }

  if (action === 'grand_sanctuary') {
    if (r.sanctuaryTid && state.territories?.[r.sanctuaryTid]?.owner === civId) return { ok: false, reason: 'You already built a Grand Sanctuary.' };
    const capital = state.cities?.[civ.capitalId];
    if (!civ.capitalId || state.territories?.[civ.capitalId]?.owner !== civId || !capital || capital.ruins) return { ok: false, reason: 'Your capital city is unavailable.' };
    if ((res.influence || 0) < 25 || (res.gold || 0) < 120 || (res.stone || 0) < 50) return { ok: false, reason: 'Need 25 Influence, 120 Gold, and 50 Stone.' };
    res.influence -= 25; res.gold -= 120; res.stone -= 50;
    r.sanctuaryTid = civ.capitalId;
    r.fervor = Math.min(100, r.fervor + 15);
    const capName = state.cities?.[civ.capitalId]?.name || 'your capital';
    if (newsFn) newsFn({ kind: 'faith', text: `${civ.displayName} consecrated a Grand Sanctuary of ${FAITH_BY_ID[civ.faith]?.name} in ${capName}!`, civIds: [civId], territoryId: civ.capitalId, importance: 3 });
    return { ok: true, summary: `Grand Sanctuary consecrated in ${capName} (+8 Stability, +1.2 Influence/yr, +15 Fervor)!` };
  }

  if (action === 'raise_holy_order') {
    if (r.stance === 'tolerance') return { ok: false, reason: 'Religious Tolerance disables Holy Orders.' };
    if (r.fervor < 55 && civ.government !== 'theocracy') return { ok: false, reason: 'Requires 55%+ Fervor (or Theocracy).' };
    if ((res.influence || 0) < 15 || (res.gold || 0) < 60) return { ok: false, reason: 'Need 15 Influence and 60 Gold.' };
    const capCity = state.cities?.[civ.capitalId];
    if (!civ.capitalId || state.territories?.[civ.capitalId]?.owner !== civId || !capCity || capCity.ruins) return { ok: false, reason: 'Capital city unavailable.' };
    const ord = holyOrderUnitFor(civ.faith);
    const unit = UNIT_BY_ID[ord.id];
    if (!unit) return { ok: false, reason: 'This faith has no registered Holy Order unit in the current unit roster.' };
    const unitEra = ERA_BY_ID[unit.era]?.index ?? 0;
    const civEra = ERA_BY_ID[civ.eraId]?.index ?? 0;
    if (unitEra > civEra) return { ok: false, reason: 'Your civilization has not reached the era required for this Holy Order.' };
    res.influence -= 15; res.gold -= 60;
    capCity.garrison ??= {};
    capCity.garrison[ord.id] = (capCity.garrison[ord.id] || 0) + 3;
    return { ok: true, summary: `Mustered 3× ${ord.name} in ${capCity.name}!` };
  }

  if (action === 'call_holy_war') {
    if (r.stance === 'tolerance') return { ok: false, reason: 'Religious Tolerance forbids Holy Wars.' };
    if (r.fervor < 50) return { ok: false, reason: 'Requires 50%+ Fervor to declare a Holy War.' };
    if ((res.influence || 0) < 25) return { ok: false, reason: 'Need 25 Influence.' };
    const targetId = payload.targetId;
    const target = state.civilizations?.[targetId];
    if (!target?.alive || targetId === civId) return { ok: false, reason: 'Invalid target.' };
    if (target.faith === civ.faith) return { ok: false, reason: 'Cannot call a Holy War against a nation of your own faith.' };
    const key = [civId, targetId].sort().join('|');
    if (state.diplomacy?.[key]?.status === 'war') return { ok: false, reason: 'You are already at war with this nation.' };

    res.influence -= 25;
    res.manpower = Number(((res.manpower || 0) + 3.0).toFixed(2));
    r.holyWarTarget = targetId;
    r.holyWarUntil = (state.turn || 0) + 10;
    r.fervor = Math.min(100, r.fervor + 12);

    state.diplomacy ??= {};
    state.diplomacy[key] = { ...(state.diplomacy[key] || {}), status: 'war', since: state.turn, opinion: -80, warScore: state.diplomacy[key]?.warScore || {} };
    // Diplomatic fault: nations of the target's faith lose opinion
    for (const o of Object.values(state.civilizations || {})) {
      if (o.alive && o.id !== civId && o.id !== targetId && o.faith && o.faith === target.faith) {
        const k2 = [civId, o.id].sort().join('|');
        if (state.diplomacy[k2]) state.diplomacy[k2].opinion = Math.max(-100, (state.diplomacy[k2].opinion || 0) - 20);
      }
    }
    const hwName = holyWarTitle(civ.faith);
    if (newsFn) newsFn({ kind: 'war', text: `${civ.displayName} proclaimed a ${hwName} against ${target.displayName}! Zealous volunteers rally (+18% attack, +3k Manpower).`, civIds: [civId, targetId], importance: 3, public: true });
    return { ok: true, summary: `${hwName} proclaimed against ${target.displayName} (+18% attack for 10 turns, +3,000 zealous volunteers)!` };
  }

  return { ok: false, reason: 'Unknown religious action.' };
}

```

---

## FILE 12/18 — `src/sim/research.js`

```js
/** Research helpers (Core Build 0.15): paths through the tree, the queue, and per-tech progress. */
import { TECH_BY_ID, ERA_BY_ID } from '../data/rules.js';

/** Every unknown tech needed to reach `techId`, in an order that can be researched (prerequisites first). */
export function researchPath(state, civId, techId) {
  const known = new Set(state.research[civId]?.known ?? []); const out = []; const seen = new Set();
  const visit = (id) => {
    if (known.has(id) || seen.has(id)) return; const t = TECH_BY_ID[id]; if (!t) return; seen.add(id);
    for (const r of t.requires) visit(r);
    out.push(id);
  };
  visit(techId);
  return out;
}
/** Switch what a nation is researching; progress on the old tech is kept for later (as in Civilization). */
export function setResearch(R, techId) {
  if (R.current === techId) return;
  R.partial ??= {};
  if (R.current && R.progress > 0) { R.partial[R.current] = R.progress; R.progress = 0; }
  // with nothing under way, leftover research (overflow from the last tech) carries into the next
  R.progress = (R.progress || 0) + ((techId && R.partial[techId]) || 0);
  if (techId) delete R.partial[techId];
  R.current = techId;
}
/** After a tech is learned, start the next one in the queue (skipping anything already known). */
export function nextFromQueue(R, state = null, civId = null) {
  while (R.queue?.length) {
    const id = R.queue[0];
    if (R.known.includes(id)) { R.queue.shift(); continue; }
    const t = TECH_BY_ID[id];
    if (!t) { R.queue = []; return null; }
    if (!t.requires.every(x => R.known.includes(x))) { R.queue = []; return null; }
    if (state && civId) {
      const civEra = ERA_BY_ID[state.civilizations?.[civId]?.eraId]?.index ?? 0;
      const techEra = ERA_BY_ID[t.era]?.index ?? 0;
      // Keep a future-era item queued until a breakthrough advances the civilization.
      if (techEra > civEra) return null;
    }
    R.queue.shift();
    setResearch(R, id);
    return id;
  }
  return null;
}

```

---

## FILE 13/18 — `src/sim/save_codec.js`

```js
/**
 * Save compression (Build 3.8). Campaign saves grow past 1.5 MB of JSON in long games, and the autosave plus three
 * slots share one ~5 MB localStorage quota per site. Saves are stored as LZW over UTF-8 with 15-bit codes, one code
 * per stored character (U+0100–U+80FF: no control characters, no surrogate halves), typically 4–6× smaller.
 * Plain JSON saves from earlier builds still load.
 */
export const SAVE_MAGIC = 'HOE1Z';
const RESET = 256, FIRST = 257, MAX = 32768, BASE = 0x100;

export function compressSave(json) {
  const bytes = new TextEncoder().encode(json);
  const dict = new Map(); let next = FIRST;
  const out = []; const chunks = [];
  const flush = () => { if (out.length) { chunks.push(String.fromCharCode.apply(null, out)); out.length = 0; } };
  const emit = (code) => { out.push(BASE + code); if (out.length >= 8192) flush(); };
  if (!bytes.length) return SAVE_MAGIC;
  let w = bytes[0];
  for (let i = 1; i < bytes.length; i++) {
    const k = bytes[i], key = w * 256 + k, hit = dict.get(key);
    if (hit !== undefined) { w = hit; continue; }
    emit(w);
    if (next < MAX) dict.set(key, next++);
    else { emit(RESET); dict.clear(); next = FIRST; }
    w = k;
  }
  emit(w); flush();
  return SAVE_MAGIC + chunks.join('');
}

export function decompressSave(text) {
  if (!text.startsWith(SAVE_MAGIC)) throw new Error('Not a compressed save');
  const prefix = new Int32Array(MAX), suffix = new Uint8Array(MAX), first = new Uint8Array(MAX), len = new Int32Array(MAX);
  for (let i = 0; i < 256; i++) { prefix[i] = -1; suffix[i] = i; first[i] = i; len[i] = 1; }
  let out = new Uint8Array(Math.max(1024, text.length * 4)), pos = 0;
  const ensure = (n) => { if (pos + n > out.length) { const b = new Uint8Array(Math.max(out.length * 2, pos + n)); b.set(out); out = b; } };
  const write = (code) => { const n = len[code]; ensure(n); let c = code; for (let i = n - 1; i >= 0; i--) { out[pos + i] = suffix[c]; c = prefix[c]; } pos += n; };
  let next = FIRST, prev = -1;
  for (let i = SAVE_MAGIC.length; i < text.length; i++) {
    const code = text.charCodeAt(i) - BASE;
    if (code === RESET) { next = FIRST; prev = -1; continue; }
    if (code < 0 || code >= MAX) throw new Error('Corrupt save data');
    let firstByte;
    if (code < next && (code < 256 || code >= FIRST)) { write(code); firstByte = first[code]; }
    else if (code === next && prev !== -1) { write(prev); ensure(1); out[pos++] = first[prev]; firstByte = first[prev]; }
    else throw new Error('Corrupt save data');
    if (prev !== -1 && next < MAX) { prefix[next] = prev; suffix[next] = firstByte; first[next] = first[prev]; len[next] = len[prev] + 1; next++; }
    prev = code;
  }
  return new TextDecoder().decode(out.subarray(0, pos));
}

/** Read whatever is stored in a slot: compressed (3.8+) or plain JSON (older builds). */
export function decodeStoredSave(raw) {
  return JSON.parse(raw.startsWith(SAVE_MAGIC) ? decompressSave(raw) : raw);
}

```

---

## FILE 14/18 — `src/sim/save_repository.js`

```js
/**
 * Durable IndexedDB save repository.
 * Existing compressed Session payloads remain byte-for-byte compatible; metadata and
 * rotation policy live in the repository wrapper, not CampaignState or the save envelope.
 */
import { Session, encodeSession, SAVE_PREFIX } from './session.js';
import { decodeStoredSave } from './save_codec.js';

const DB_NAME = 'hoe-save-store';
const DB_VERSION = 1;
const AUTOSAVE_IDS = ['autosave:1', 'autosave:2', 'autosave:3'];
const MANUAL_IDS = Array.from({ length: 10 }, (_, i) => 'manual:' + (i + 1));
const LEGACY_MANUAL = ['1', '2', '3'];

function requestResult(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('IndexedDB request failed'));
  });
}
function transactionDone(tx) {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onabort = tx.onerror = () => reject(tx.error || new Error('IndexedDB transaction failed'));
  });
}
function bytesToHex(bytes) {
  return Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2, '0')).join('');
}
async function checksum(text) {
  if (globalThis.crypto?.subtle && typeof TextEncoder !== 'undefined') {
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
    return 'sha256:' + bytesToHex(digest);
  }
  // Integrity fallback for older embedded WebViews; payload equality is also checked.
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); }
  return 'fnv1a:' + (h >>> 0).toString(16).padStart(8, '0');
}
function metadataFor(env) {
  const l = env?.label || {};
  return {
    nation: l.nation || 'Unknown nation',
    campaignId: env?.campaignId || env?.committedState?.campaignId || null,
    era: env?.committedState?.calendar?.eraId || env?.committedState?.civilizations?.[env?.committedState?.playerCivilizationId]?.eraId || null,
    turn: Number.isFinite(l.turn) ? l.turn : Number(env?.committedState?.turn || 0),
    calendar: l.year ?? env?.committedState?.calendar ?? null,
    playtimeMs: Number.isFinite(env?.playtimeMs) ? env.playtimeMs : null,
    territories: Number.isFinite(l.territories) ? l.territories : null,
    build: env?.build || l.build || null,
    schemaVersion: env?.schemaVersion ?? null,
    savedAt: env?.savedAt || new Date().toISOString(),
  };
}
function validatePayload(payloadText) {
  const env = decodeStoredSave(payloadText);
  const loaded = Session.fromEnvelope(env);
  if (!loaded.session) throw new Error(loaded.error || 'Save validation failed');
  return env;
}
function snapshotText(env) {
  return JSON.stringify({
    committedState: env?.committedState ?? null,
    intelligence: env?.intelligence ?? null,
    queuedOrders: env?.queuedOrders ?? [],
  });
}
function makeRecord(id, kind, payloadText, env, digest, revision = 1) {
  const now = new Date().toISOString();
  return {
    id, kind, campaignId: metadataFor(env).campaignId, payloadText,
    checksum: digest, metadata: metadataFor(env), createdAt: now, savedAt: now,
    revision, recordFormatVersion: 1,
  };
}
function openDatabase(factory) {
  return new Promise((resolve, reject) => {
    const request = factory.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains('saves')) db.createObjectStore('saves', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('meta')) db.createObjectStore('meta', { keyPath: 'key' });
      if (!db.objectStoreNames.contains('staging')) db.createObjectStore('staging', { keyPath: 'id' });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Could not open save database'));
    request.onblocked = () => reject(new Error('Save database upgrade is blocked by another open game window'));
  });
}

export async function openSaveRepository({
  indexedDB: factory = globalThis.indexedDB,
  legacyStorage = globalThis.localStorage,
} = {}) {
  let db;
  try {
    if (!factory?.open) throw new Error('Durable save storage is unavailable in this WebView');
    db = await openDatabase(factory);
  } catch (error) {
    if (!legacyStorage) throw error;
    return new LocalStorageSaveRepository(legacyStorage, error);
  }
  const repo = new SaveRepository(db);
  // Non-critical maintenance runs after opening so the game UI is not held behind
  // storage-estimate/persistence prompts or cleanup transactions during first paint.
  repo.removeAbandonedStaging().catch(error => console.warn('Save staging cleanup failed', error));
  repo.initializeStorageHints().catch(error => console.warn('Save storage diagnostics failed', error));
  if (legacyStorage) {
    try { await repo.importLegacy(legacyStorage); }
    catch (error) {
      // Keep using the already-open durable database. A failed legacy migration must
      // never switch the user to a different storage backend and hide existing IDB saves.
      repo.migrationError = error?.message || 'Legacy save migration failed';
      console.warn('Legacy save migration will retry next launch', error);
    }
  }
  return repo;
}

class LocalStorageSaveRepository {
  constructor(storage, cause) {
    this.storage = storage; this.durable = false; this.persistenceRetained = false; this.storageVerified = false; this.fallbackReason = cause?.message || 'IndexedDB unavailable';
    for (const [legacy, id] of [['auto','autosave:1'],['1','manual:1'],['2','manual:2'],['3','manual:3']]) {
      const old = storage.getItem(SAVE_PREFIX + legacy), key = this.key(id);
      if (old != null && storage.getItem(key) == null) storage.setItem(key, old);
    }
  }
  key(id) { return SAVE_PREFIX + 'repo_' + id.replace(/[^a-z0-9:_-]/gi, '_'); }
  async getRecord(id) {
    const payloadText = this.storage.getItem(this.key(id));
    if (payloadText == null) return null;
    let env;
    try { env = validatePayload(payloadText); } catch { return { id, kind: id.startsWith('manual:') ? 'manual' : 'autosave', corrupt: true, payloadText, savedAt: '' }; }
    const record = makeRecord(id, id.startsWith('manual:') ? 'manual' : 'autosave', payloadText, env, await checksum(payloadText));
    record.savedAt = this.storage.getItem(this.key(id) + ':savedAt') || record.savedAt;
    record.metadata.displayName = this.storage.getItem(this.key(id) + ':displayName') || null;
    return record;
  }
  async getEnvelope(id) {
    const record = await this.getRecord(id);
    if (!record) return null;
    if (record.corrupt) return { corrupt: true, reason: 'Save validation failed' };
    return validatePayload(record.payloadText);
  }
  async list() {
    const ids = [...AUTOSAVE_IDS, ...MANUAL_IDS];
    return (await Promise.all(ids.map(id => this.getRecord(id)))).filter(Boolean);
  }
  async saveManual(slot, session, { overwrite = false } = {}) {
    const index = Number(slot);
    if (!Number.isInteger(index) || index < 1 || index > 10) throw new Error('Manual slot must be between 1 and 10');
    const id = 'manual:' + index, key = this.key(id), old = this.storage.getItem(key);
    if (old != null && !overwrite) throw new Error('That save slot is already occupied');
    const { env, text } = encodeSession(session);
    const previous = old, timeKey = key + ':savedAt', previousTime = this.storage.getItem(timeKey), savedAt = new Date().toISOString();
    try {
      this.storage.setItem(timeKey, savedAt);
      this.storage.setItem(key, text);
      if (this.storage.getItem(key) !== text) throw new Error('Save verification failed');
      validatePayload(this.storage.getItem(key));
    } catch (error) {
      try { if (previous == null) this.storage.removeItem(key); else this.storage.setItem(key, previous); } catch {}
      try { if (previousTime == null) this.storage.removeItem(timeKey); else this.storage.setItem(timeKey, previousTime); } catch {}
      throw error;
    }
    return this.getRecord(id);
  }
  async renameManual(slot, displayName) {
    const index = Number(slot);
    if (!Number.isInteger(index) || index < 1 || index > 10) throw new Error('Manual slot must be between 1 and 10');
    const name = String(displayName || '').trim().slice(0, 32);
    if (!name) throw new Error('Save name cannot be empty');
    const id = 'manual:' + index, record = await this.getRecord(id);
    if (!record || record.corrupt) throw new Error('A readable manual save is required to rename this slot');
    this.storage.setItem(this.key(id) + ':displayName', name);
    return this.getRecord(id);
  }
  async saveAutosave(session) {
    const { text } = encodeSession(session);
    const cursorKey = this.key('autosave-cursor');
    const index = Number(this.storage.getItem(cursorKey) || 0) % AUTOSAVE_IDS.length;
    const id = AUTOSAVE_IDS[index], key = this.key(id), previous = this.storage.getItem(key);
    const timeKey = key + ':savedAt', previousTime = this.storage.getItem(timeKey), previousCursor = this.storage.getItem(cursorKey);
    try {
      this.storage.setItem(timeKey, new Date().toISOString());
      this.storage.setItem(cursorKey, String((index + 1) % AUTOSAVE_IDS.length));
      this.storage.setItem(key, text);
      if (this.storage.getItem(key) !== text) throw new Error('Autosave verification failed');
      validatePayload(text);
    } catch (error) {
      try { if (previous == null) this.storage.removeItem(key); else this.storage.setItem(key, previous); } catch {}
      try { if (previousTime == null) this.storage.removeItem(timeKey); else this.storage.setItem(timeKey, previousTime); } catch {}
      try { if (previousCursor == null) this.storage.removeItem(cursorKey); else this.storage.setItem(cursorKey, previousCursor); } catch {}
      throw error;
    }
    return this.getRecord(id);
  }
  async saveMilestone(session, eraId) {
    const { env, text } = encodeSession(session);
    const id = 'milestone:' + encodeURIComponent(env.committedState.campaignId) + ':' + encodeURIComponent(eraId);
    if (this.storage.getItem(this.key(id)) != null) return this.getRecord(id);
    const key = this.key(id), timeKey = this.key(id) + ':savedAt';
    try {
      this.storage.setItem(timeKey, new Date().toISOString());
      this.storage.setItem(key, text);
      if (this.storage.getItem(key) !== text) throw new Error('Milestone verification failed');
      validatePayload(text);
    } catch (error) {
      try { this.storage.removeItem(key); this.storage.removeItem(timeKey); } catch {}
      throw error;
    }
    return this.getRecord(id);  }
  async saveRecovery(session) {
    const { text } = encodeSession(session);
    const key = this.key('recovery:active'), timeKey = this.key('recovery:active') + ':savedAt';
    const previous = this.storage.getItem(key), previousTime = this.storage.getItem(timeKey);
    try {
      this.storage.setItem(timeKey, new Date().toISOString());
      this.storage.setItem(key, text);
      if (this.storage.getItem(key) !== text) throw new Error('Recovery save verification failed');
      validatePayload(text);
    } catch (error) {
      try { if (previous == null) this.storage.removeItem(key); else this.storage.setItem(key, previous); } catch {}
      try { if (previousTime == null) this.storage.removeItem(timeKey); else this.storage.setItem(timeKey, previousTime); } catch {}
      throw error;
    }
  }
  async deleteRecord(id) {
    if (!AUTOSAVE_IDS.includes(id) && !MANUAL_IDS.includes(id)) throw new Error('Only ordinary save slots can be deleted');
    this.storage.removeItem(this.key(id));
    this.storage.removeItem(this.key(id) + ':savedAt');
  }
  async exportRecord(id) {
    const record = await this.getRecord(id);
    if (!record || record.corrupt) return null;
    validatePayload(record.payloadText);
    return record.payloadText;
  }
  async importManual(slot, payloadText, { overwrite = false } = {}) {
    const env = validatePayload(String(payloadText).trim());
    const index = Number(slot);
    if (!Number.isInteger(index) || index < 1 || index > 10) throw new Error('Manual slot must be between 1 and 10');
    const id = 'manual:' + index;
    if (this.storage.getItem(this.key(id)) != null && !overwrite) throw new Error('That save slot is already occupied');
    const key = this.key(id), timeKey = this.key(id) + ':savedAt', previous = this.storage.getItem(key), previousTime = this.storage.getItem(timeKey);
    try {
      this.storage.setItem(timeKey, new Date().toISOString());
      this.storage.setItem(key, String(payloadText).trim());
      if (this.storage.getItem(key) !== String(payloadText).trim()) throw new Error('Imported save verification failed');
      validatePayload(this.storage.getItem(key));
    } catch (error) {
      try { if (previous == null) this.storage.removeItem(key); else this.storage.setItem(key, previous); } catch {}
      try { if (previousTime == null) this.storage.removeItem(timeKey); else this.storage.setItem(timeKey, previousTime); } catch {}
      throw error;
    }
    return this.getRecord(id);
  }
  async latestAutosave() {
    const records = (await Promise.all(AUTOSAVE_IDS.map(id => this.getRecord(id)))).filter(Boolean);
    records.sort((a,b)=>String(b.savedAt).localeCompare(String(a.savedAt)));
    for (const record of records) {
      const env = await this.getEnvelope(record.id);
      if (env && !env.corrupt) return record;
    }
    return null;
  }
  async getAutosaves() { return Promise.all(AUTOSAVE_IDS.map(id => this.getRecord(id))); }
  async recoveryIfNewer() {
    const recovery = await this.getRecord('recovery:active');
    if (!recovery) return null;
    const env = await this.getEnvelope('recovery:active');
    if (!env || env.corrupt) return null;
    const latest = await this.latestAutosave();
    if (!latest) return recovery;
    if (String(recovery.savedAt) <= String(latest.savedAt)) return null;
    const latestEnv = await this.getEnvelope(latest.id);
    if (latestEnv && await checksum(snapshotText(env)) === await checksum(snapshotText(latestEnv))) return null;
    return recovery;
  }
  async getManualSlots() { return Promise.all(MANUAL_IDS.map(id => this.getRecord(id))); }
}

export class SaveRepository {
  constructor(db) { this.db = db; this.durable = true; this.persistenceRetained = false; this.storageVerified = false; }
  close() { this.db.close(); }
  async verifyStorage() {
    const tx = this.db.transaction('meta', 'readwrite');
    const store = tx.objectStore('meta');
    const key = '__saveRepositoryProbe';
    const previous = await requestResult(store.get(key));
    const retained = previous?.value === 'indexeddb-write-read-ok';
    store.put({ key, value: 'indexeddb-write-read-ok', firstVerifiedAt: previous?.firstVerifiedAt || new Date().toISOString(), lastVerifiedAt: new Date().toISOString() });
    await transactionDone(tx);
    return retained;
  }
  async initializeStorageHints() {
    const storage = globalThis.navigator?.storage;
    let persisted = false, estimate = null;
    try { if (storage?.persist) persisted = await storage.persist(); } catch {}
    try { if (storage?.estimate) estimate = await storage.estimate(); } catch {}
    const tx = this.db.transaction('meta', 'readwrite');
    tx.objectStore('meta').put({
      key: 'storageDiagnostics', persisted,
      usage: Number.isFinite(estimate?.usage) ? estimate.usage : null,
      quota: Number.isFinite(estimate?.quota) ? estimate.quota : null,
      checkedAt: new Date().toISOString(),
    });
    await transactionDone(tx);
  }
  async removeAbandonedStaging() {
    const tx = this.db.transaction('staging', 'readwrite');
    const store = tx.objectStore('staging');
    const staged = await requestResult(store.getAll());
    const cutoff = Date.now() - 5 * 60 * 1000;
    for (const record of staged) {
      const created = Date.parse(record.savedAt || '');
      if (!Number.isFinite(created) || created < cutoff) store.delete(record.id);
    }
    await transactionDone(tx);
  }
  async getRecord(id) {
    const tx = this.db.transaction('saves', 'readonly');
    const record = await requestResult(tx.objectStore('saves').get(id));
    await transactionDone(tx);
    return record || null;
  }
  async getEnvelope(id) {
    const record = await this.getRecord(id);
    if (!record) return null;
    try {
      if (await checksum(record.payloadText) !== record.checksum) return { corrupt: true, reason: 'Save integrity check failed' };
      return validatePayload(record.payloadText);
    } catch (error) { return { corrupt: true, reason: error.message }; }
  }
  async list() {
    const tx = this.db.transaction('saves', 'readonly');
    const records = await requestResult(tx.objectStore('saves').getAll());
    await transactionDone(tx);
    return records;
  }
  async stage(id, kind, payloadText, env) {
    const digest = await checksum(payloadText);
    const stageId = 'stage:' + Date.now().toString(36) + ':' + Math.random().toString(36).slice(2);
    const candidate = { ...makeRecord(id, kind, payloadText, env, digest), stageId, targetId: id };
    const staged = { ...candidate, id: stageId };
    const tx = this.db.transaction('staging', 'readwrite');
    tx.objectStore('staging').put(staged);
    await transactionDone(tx);
    const verifyTx = this.db.transaction('staging', 'readonly');
    const verified = await requestResult(verifyTx.objectStore('staging').get(stageId));
    await transactionDone(verifyTx);
    if (!verified || verified.payloadText !== payloadText || verified.checksum !== await checksum(verified.payloadText)) {
      throw new Error('Staged save verification failed');
    }
    validatePayload(verified.payloadText);
    return { ...verified, id, targetId: id, stageId };
  }
  async commitCandidate(candidate, { overwrite = false, preserveCreatedAt = true, preserveExisting = false } = {}) {
    const tx = this.db.transaction(['saves', 'staging'], 'readwrite');
    const saves = tx.objectStore('saves');
    const old = await requestResult(saves.get(candidate.targetId || candidate.id));
    if (old && !overwrite) {
      if (preserveExisting) {
        tx.objectStore('staging').delete(candidate.stageId);
        await transactionDone(tx);
        return old;
      }
      const aborted = transactionDone(tx);
      tx.abort();
      try { await aborted; } catch {}
      try {
        const cleanup = this.db.transaction('staging', 'readwrite');
        cleanup.objectStore('staging').delete(candidate.stageId);
        await transactionDone(cleanup);
      } catch {}
      throw new Error('That save slot is already occupied');
    }
    const { stageId, targetId, ...record } = candidate;
    record.id = targetId || candidate.id;
    record.revision = (old?.revision || 0) + 1;
    if (old && preserveCreatedAt) record.createdAt = old.createdAt;
    saves.put(record);
    tx.objectStore('staging').delete(candidate.stageId);
    await transactionDone(tx);
    return record;
  }
  async saveManual(slot, session, { overwrite = false } = {}) {
    const index = Number(slot);
    if (!Number.isInteger(index) || index < 1 || index > 10) throw new Error('Manual slot must be between 1 and 10');
    const id = 'manual:' + index;
    const { env, text } = encodeSession(session);
    const candidate = await this.stage(id, 'manual', text, env);
    return this.commitCandidate(candidate, { overwrite });
  }
  async renameManual(slot, displayName) {
    const index = Number(slot);
    if (!Number.isInteger(index) || index < 1 || index > 10) throw new Error('Manual slot must be between 1 and 10');
    const name = String(displayName || '').trim().slice(0, 32);
    if (!name) throw new Error('Save name cannot be empty');
    const id = 'manual:' + index;
    const current = await this.getRecord(id);
    if (!current) throw new Error('Manual save not found');
    if (await checksum(current.payloadText) !== current.checksum) throw new Error('Save integrity check failed');
    const tx = this.db.transaction('saves', 'readwrite');
    const done = transactionDone(tx);
    const store = tx.objectStore('saves');
    const record = { ...current, metadata: { ...(current.metadata || {}), displayName: name }, revision: (current.revision || 0) + 1 };
    store.put(record);
    await done;
    return record;
  }
  async saveAutosave(session) {
    const { env, text } = encodeSession(session);
    const candidate = await this.stage('autosave:pending', 'autosave-candidate', text, env);
    const digest = candidate.checksum;
    const tx = this.db.transaction(['saves', 'meta', 'staging'], 'readwrite');
    const meta = tx.objectStore('meta');
    const saves = tx.objectStore('saves');
    const pointer = await requestResult(meta.get('autosaveCursor'));
    const nextIndex = ((Number(pointer?.value) || 0) % AUTOSAVE_IDS.length);
    const id = AUTOSAVE_IDS[nextIndex];
    const old = await requestResult(saves.get(id));
    const { stageId, targetId, ...candidateRecord } = candidate;
    const record = { ...candidateRecord, id, kind: 'autosave', checksum: digest,
      revision: (old?.revision || 0) + 1, createdAt: old?.createdAt || candidate.createdAt };
    saves.put(record);
    meta.put({ key: 'autosaveCursor', value: (nextIndex + 1) % AUTOSAVE_IDS.length });
    tx.objectStore('staging').delete(stageId);
    await transactionDone(tx);
    return record;
  }
  async saveMilestone(session, eraId) {
    if (!eraId) throw new Error('Era milestone requires an era ID');
    const { env, text } = encodeSession(session);
    const id = 'milestone:' + encodeURIComponent(env.committedState.campaignId) + ':' + encodeURIComponent(eraId);
    if (await this.getRecord(id)) return this.getRecord(id);
    const candidate = await this.stage(id, 'milestone', text, env);
    return this.commitCandidate(candidate, { overwrite: false, preserveExisting: true });
  }
  async saveRecovery(session) {
    const { env, text } = encodeSession(session);
    const candidate = await this.stage('candidate:recovery', 'recovery-candidate', text, env);
    const tx = this.db.transaction(['saves', 'staging'], 'readwrite');
    const saves = tx.objectStore('saves');
    const old = await requestResult(saves.get('recovery:active'));
    const { stageId, targetId, ...record } = candidate;
    saves.put({ ...record, id: 'recovery:active', kind: 'recovery',
      revision: (old?.revision || 0) + 1, createdAt: old?.createdAt || candidate.createdAt });
    tx.objectStore('staging').delete(stageId);
    await transactionDone(tx);
  }
  async deleteRecord(id) {
    if (!AUTOSAVE_IDS.includes(id) && !MANUAL_IDS.includes(id)) throw new Error('Only ordinary save slots can be deleted');
    const tx = this.db.transaction('saves', 'readwrite');
    tx.objectStore('saves').delete(id);
    await transactionDone(tx);
  }
  async deleteManual(slot) {
    const index = Number(slot);
    if (!Number.isInteger(index) || index < 1 || index > 10) throw new Error('Manual slot must be between 1 and 10');
    const tx = this.db.transaction('saves', 'readwrite');
    tx.objectStore('saves').delete('manual:' + index);
    await transactionDone(tx);
  }
  async exportRecord(id) {
    const record = await this.getRecord(id);
    if (!record) return null;
    if (await checksum(record.payloadText) !== record.checksum) throw new Error('Save integrity check failed');
    validatePayload(record.payloadText);
    return record.payloadText;
  }
  async importManual(slot, payloadText, { overwrite = false } = {}) {
    const env = validatePayload(String(payloadText).trim());
    const index = Number(slot);
    if (!Number.isInteger(index) || index < 1 || index > 10) throw new Error('Manual slot must be between 1 and 10');
    const candidate = await this.stage('manual:' + index, 'manual', String(payloadText).trim(), env);
    return this.commitCandidate(candidate, { overwrite });
  }
  async importLegacy(storage) {
    const markerTx = this.db.transaction('meta', 'readonly');
    const marker = await requestResult(markerTx.objectStore('meta').get('legacyLocalStorageImported'));
    await transactionDone(markerTx);
    if (marker?.value === true) return { imported: 0, invalid: [] };
    let imported = 0;
    const invalid = [];
    for (const slot of ['auto', ...LEGACY_MANUAL]) {
      const key = SAVE_PREFIX + slot;
      let raw;
      try { raw = storage.getItem(key); } catch (error) { invalid.push({ slot, error: error.message }); continue; }
      if (raw == null) continue;
      try {
        const env = validatePayload(raw);
        const id = slot === 'auto' ? 'autosave:1' : 'manual:' + (LEGACY_MANUAL.indexOf(String(slot)) + 1);
        const existing = await this.getRecord(id);
        if (!existing) {
          const candidate = await this.stage(id, slot === 'auto' ? 'autosave' : 'manual', raw, env);
          await this.commitCandidate(candidate, { overwrite: false });
          imported++;
        }
      } catch (error) { invalid.push({ slot, error: error.message }); }
    }
    const tx = this.db.transaction('meta', 'readwrite');
    tx.objectStore('meta').put({ key: 'legacyLocalStorageImported', value: invalid.length === 0, importedAt: new Date().toISOString(), imported, invalid });
    await transactionDone(tx);
    // Legacy values are deliberately retained as a recoverable fallback after migration.
    return { imported, invalid };
  }
  async getAutosaves() { return Promise.all(AUTOSAVE_IDS.map(id => this.getRecord(id))); }
  async latestAutosave() {
    const records = (await this.getAutosaves()).filter(Boolean);
    records.sort((a, b) => String(b.savedAt).localeCompare(String(a.savedAt)));
    for (const record of records) {
      const env = await this.getEnvelope(record.id);
      if (env && !env.corrupt) return record;
    }
    return null;
  }
  async recoveryIfNewer() {
    const recovery = await this.getRecord('recovery:active');
    if (!recovery) return null;
    const env = await this.getEnvelope('recovery:active');
    if (!env || env.corrupt) return null;
    const latest = await this.latestAutosave();
    if (!latest) return recovery;
    if (String(recovery.savedAt) <= String(latest.savedAt)) return null;
    const latestEnv = await this.getEnvelope(latest.id);
    if (latestEnv && await checksum(snapshotText(env)) === await checksum(snapshotText(latestEnv))) return null;
    return recovery;
  }
  async getManualSlots() { return Promise.all(MANUAL_IDS.map(id => this.getRecord(id))); }
}

export const SAVE_RECORD_IDS = Object.freeze({ autosaves: AUTOSAVE_IDS, manuals: MANUAL_IDS });

```

---

## FILE 15/18 — `src/sim/session.js`

```js
/** Game session facade used by the UI: new game, load/save slots, orders, end turn. */
import { GameCore, createSaveEnvelope, validateSaveEnvelope } from '../core/game_core_shell.js';
import { ZONE_ALIASES } from '../data/sea_zones.js';
import { TERRITORIES } from '../data/map_data.js';
import { TERRITORY_SPLITS } from '../data/territory_splits.js';
import { resolveUniqueUnit } from '../data/transformations.js';
import { createSystems } from './systems.js';
import { compareOrders, affordable } from './orders.js';
import { generateWorld, eligibleStarts, createInitialState } from './world.js';

export const SAVE_PREFIX = 'hoe_core_save_';
export const GAME_BUILD = '1.1';
export const SLOTS = ['auto', '1', '2', '3'];

export function previewWorld(settings) {
  const seed = settings.seed ?? Math.floor(Math.random() * 1e9);
  const world = generateWorld({ seed, aiDensity: settings.aiDensity, difficulty: settings.difficulty, startEra: settings.startEra, selectedNationId: settings.selectedNationId, aiMix: settings.aiMix ?? 'Balanced Mix' });
  return { seed, world, eligible: eligibleStarts(world.owners, settings.people, settings.selectedNationId) };
}

/** Saves from before the 0.16 sea-zone cleanup name zones that were merged away: point them at the zone they joined. */
export function migrateZones(envelope) {
  if (!envelope || typeof envelope !== 'object') return envelope;
  const raw = JSON.stringify(envelope); if (!Object.keys(ZONE_ALIASES).some(id => raw.includes(`"${id}"`))) return envelope;
  return JSON.parse(raw.replace(/"(Z\d{3})"/g, (m, id) => ZONE_ALIASES[id] ? `"${ZONE_ALIASES[id]}"` : m));
}

/** Saves made before Core Build 0.17 hold one land where there are now several. Each new land starts with the owner,
 *  people and faith of the land it was cut from, and the old land's population is shared out by the lands' sizes. */
export function migrateTerritories(envelope) {
  const st = envelope?.committedState; if (!st || typeof st !== 'object' || !st.territories) return envelope;
  const pops = new Map(TERRITORIES.map(t => [t.id, t.pop]));
  let touched = false; const out = JSON.parse(JSON.stringify(st));
  for (const [parent, kids] of Object.entries(TERRITORY_SPLITS)) {
    const p = out.territories[parent]; if (!p) continue;
    const missing = kids.filter(k => !out.territories[k]); if (!missing.length) continue;
    const all = [parent, ...kids], sum = all.reduce((a, k) => a + (pops.get(k) || 1), 0);
    const total = p.pop;
    for (const k of missing) {
      out.territories[k] = { ...JSON.parse(JSON.stringify(p)), id: k, pop: Math.max(0.3, total * (pops.get(k) || 1) / sum), roads: 0, governorId: null, priorities: null, devastation: 0 };
      if (p.owner) {
        const tn = TERRITORIES.find(t => t.id === k)?.name ?? k;
        out.cities ??= {}; out.production ??= {};
        out.cities[k] = { id: k, territoryId: k, name: tn, level: 1, buildings: [], walls: 0, damage: 0, ruins: false, garrison: { militia: 1 }, foodStore: 40, siege: null };
        out.production[k] = { queue: [] };
      }
    }
    p.pop = Math.max(0.3, total * (pops.get(parent) || 1) / sum);
    touched = true;
  }
  return touched ? { ...envelope, committedState: out } : envelope;
}

/** Saves made before Core Build 0.22 may hold player territories on automatic with no leader. Your own land is now automatic
 *  only under a governor, so those return to your hand. */
export function migrateAutomation(envelope) {
  const st = envelope?.committedState; if (!st?.territories) return envelope;
  const pid = st.playerCivilizationId;
  if (!Object.values(st.territories).some(t => t.owner === pid && t.automation && !t.governorId)) return envelope;
  const out = JSON.parse(JSON.stringify(st));
  for (const t of Object.values(out.territories)) if (t.owner === pid && t.automation && !t.governorId) t.automation = false;
  return { ...envelope, committedState: out };
}

import { computeIntelligence } from './intelligence.js';
import { compressSave, decodeStoredSave } from './save_codec.js';

/** Saves made before Core Build 0.35 may lack later-era nation identity fields on civilizations. Backfill safe defaults. */
export function migrateNationIdentity(envelope) {
  const st = envelope?.committedState; if (!st?.civilizations) return envelope;
  let touched = false;
  for (const c of Object.values(st.civilizations)) {
    if (!c || typeof c !== 'object') continue;
    if (!('rosterId' in c) || !('nationId' in c) || !('flagDescription' in c) || !('uniqueUnit' in c) || (c.uniqueUnit && !c.uniqueUnit.replaces)) { touched = true; break; }
  }
  if (!touched) return envelope;
  const out = JSON.parse(JSON.stringify(st));
  for (const c of Object.values(out.civilizations)) {
    if (!c || typeof c !== 'object') continue;
    if (!('rosterId' in c)) c.rosterId = null;
    if (!('nationId' in c)) c.nationId = null;
    if (!('flagDescription' in c)) c.flagDescription = '';
    if (!('uniqueUnit' in c)) c.uniqueUnit = null;
    else if (c.uniqueUnit && !c.uniqueUnit.replaces) c.uniqueUnit = resolveUniqueUnit(c.uniqueUnit);
  }
  return { ...envelope, committedState: out };
}

export class Session {
  constructor(core, intelligence = null, { legacy = false, playtimeMs = 0 } = {}) {
    this.core = core; this.seq = 1; this.listeners = new Set();
    this.playtimeMs = Math.max(0, Number(playtimeMs) || 0); this._playStartedAt = Date.now();
    this.intelligence = intelligence && typeof intelligence === 'object' ? intelligence : {};
    this._intelTurn = null; this.updateIntelligence({ legacy });
  }
  /** The player's fog-of-war picture. Recomputed once per turn (orders do not change the committed world). */
  updateIntelligence({ legacy = false, force = false } = {}) {
    const st = this.state, pid = st.playerCivilizationId;
    if (!force && !legacy && this._intelTurn === st.turn && this.intelligence[pid]) return this.intelligence[pid];
    this.intelligence[pid] = computeIntelligence(st, this.intelligence[pid], pid, { legacy });
    this._intelTurn = st.turn;
    return this.intelligence[pid];
  }
  static newGame({ settings, people, playerName, homelandId, seed, world }) {
    const state = createInitialState({ seed, settings: { ...settings, people }, playerName, people, homelandId, world });
    return new Session(new GameCore({ initialState: state, systems: createSystems(), compareOrders }));
  }
  static fromEnvelope(envelope) {
    envelope = migrateNationIdentity(migrateAutomation(migrateTerritories(migrateZones(envelope))));
    const r = validateSaveEnvelope(envelope);
    if (!r.valid) return { session: null, error: r.reason, kind: r.kind };
    // Saves from before fog of war (0.29 and earlier) carry no intelligence: their world counts as already explored.
    const intel = envelope.intelligence && typeof envelope.intelligence === 'object' ? envelope.intelligence : null;
    const session = new Session(new GameCore({ initialState: r.state, systems: createSystems(), compareOrders }), intel, { legacy: !intel && r.state.turn > 0, playtimeMs: envelope.playtimeMs || 0 });
    // Orders queued before saving come back too (each is validated again; any that no longer fit are dropped).
    const queued = Array.isArray(envelope.queuedOrders) ? envelope.queuedOrders : [];
    let restored = 0;
    for (const q of queued) {
      if (!q || q.expectedTurn !== r.state.turn || q.civId !== r.state.playerCivilizationId) continue;
      // Persisted player orders must use the same canonical ID shape Session.order creates.
      // This prevents imported/tampered envelopes from injecting arbitrary identifiers or
      // moving the restored sequence cursor to an unrelated value.
      const idMatch = /^p-(\d+)-(\d+)$/.exec(q.orderId || '');
      if (!idMatch || Number(idMatch[1]) !== r.state.turn || Number(idMatch[2]) < 1) continue;
      const { submittedSequence, ...order } = q;
      const res = session.core.dispatchOrder(order);
      if (res && res.accepted === true) restored++;
      const n = Number(String(order.orderId).split('-').pop()); if (n >= session.seq) session.seq = n + 1;
    }
    return { session, restoredOrders: restored };
  }
  get snapshot() { return this.core.getSnapshot(); }
  get state() { return this.core.getSnapshot().state; }
  get pending() { return this.core.getSnapshot().pendingOrders; }
  get playerId() { return this.state.playerCivilizationId; }
  onChange(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }
  /** A listener that throws (a UI panel failing to draw) must never break the session or the turn that just committed. */
  emit(kind, data) { for (const fn of this.listeners) { try { fn(kind, data); } catch (err) { console.error(`Session listener failed on '${kind}'`, err); } } }
  order(o) {
    const st = this.state;
    const order = { orderId: `p-${st.turn}-${String(this.seq++).padStart(6, '0')}`, expectedTurn: st.turn, civId: this.playerId, ...o };
    const r = this.core.dispatchOrder(order);
    if (this._batch) { if (r.accepted) this._batchAccepted = true; } else this.emit('orders', r);
    return r;
  }
  /** Queue many orders with one UI refresh at the end (templates, roads to the capital, upgrade-all). */
  batch(fn) {
    this._batch = (this._batch || 0) + 1;
    try { return fn(); } finally {
      if (--this._batch === 0 && this._batchAccepted) { this._batchAccepted = false; this.emit('orders', { accepted: true, batched: true }); }
    }
  }
  cancel(orderId) { const r = this.core.cancelOrder(orderId); this.emit('orders', r); return r; }
  /** An instant action (covert op, market purchase, peace treaty…) applied now. It may not spend what the player's
   *  queued orders have already committed for End Turn — those orders would otherwise fail when the turn resolves. */
  commitImmediate(mutator) {
    const pid = this.playerId, pending = this.pending;
    const coveredBefore = affordable(this.state, pid, {}, pending) === true;
    const r = this.core.commitImmediate(draft => {
      const res = mutator(draft);
      if (res && res.ok === false) return res;
      if (coveredBefore && pending.length && affordable(draft, pid, {}, pending) !== true) return { ok: false, reason: 'That would spend resources already set aside for your queued orders. Cancel an order first.' };
      return res;
    });
    if (!r || r.ok !== false) { this.updateIntelligence(); this.emit('immediate', r); }
    return r;
  }
  async endTurn() {
    const r = await this.core.advanceTurn();
    if (r.advanced) { this.updateIntelligence(); this.emit('turn', r); }
    else this.emit('error', r);
    return r;
  }
  envelope() { const e = createSaveEnvelope(this.state, { savedAt: new Date().toISOString() }); e.intelligence = this.saveIntelligence(); e.queuedOrders = JSON.parse(JSON.stringify(this.pending)); e.playtimeMs = this.playtimeMs + Math.max(0, Date.now() - this._playStartedAt); return e; }
  /** Saved memory only: current sight is rebuilt on load. */
  saveIntelligence() { const out = {}; for (const [k, v] of Object.entries(this.intelligence || {})) { const { visible, ...rest } = v || {}; out[k] = rest; } return out; }
}

/* ---------- save slots (localStorage; native storage when wrapped for the app stores) ---------- */
export function saveLabel(session) {
  const st = session.state; const p = st.civilizations[st.playerCivilizationId];
  return { nation: p.displayName, turn: st.turn, year: st.calendar, territories: Object.values(st.territories).filter(t => t.owner === p.id).length, build: GAME_BUILD };
}
/** Serialise a campaign to the stored (compressed) text. */
export function encodeSession(session) {
  const env = session.envelope(); env.label = saveLabel(session); env.build = GAME_BUILD;
  return { env, text: compressSave(JSON.stringify(env)) };
}
/** Save a campaign without ever deleting the previous valid copy to make room. */
export function saveToSlot(storage, slot, session) {
  const { env, text } = encodeSession(session);
  const key = SAVE_PREFIX + slot;
  let previous = null;
  try {
    previous = storage.getItem(key);
    storage.setItem(key, text);
    if (storage.getItem(key) !== text) throw new Error('Save verification failed');
  } catch (err) {
    // Web Storage writes are atomic: quota errors leave the old value intact. If a
    // backend did write a different value but failed verification, make a best-effort
    // rollback. Never remove the old save as a quota-recovery strategy.
    try {
      if (storage.getItem(key) !== previous) {
        if (previous == null) storage.removeItem(key);
        else storage.setItem(key, previous);
      }
    } catch { /* keep the original write/verification error */ }
    throw err;
  }
  return env;
}
export function readSlot(storage, slot) {
  const raw = storage?.getItem(SAVE_PREFIX + slot);
  if (raw == null) return null;
  try { return decodeStoredSave(raw); } catch { return { corrupt: true }; }
}
export function deleteSlot(storage, slot) { storage?.removeItem(SAVE_PREFIX + slot); }
/** A save file for the player to keep outside the browser (Export / Import on the Load screen). */
export function exportSlot(storage, slot) { return storage?.getItem(SAVE_PREFIX + slot) ?? null; }
export function importToSlot(storage, slot, text) {
  const env = decodeStoredSave(String(text).trim());
  const r = Session.fromEnvelope(env);
  if (!r.session) throw new Error(r.error || 'This file is not a readable campaign save.');
  saveToSlot(storage, slot, r.session);
  return r.session;
}

```

---

## FILE 16/18 — `src/sim/tech.js`

```js
/** One way for a nation to gain a technology — research, theft or any future grant — so every path applies
 *  the same consequences: the era breakthrough, Future-era hooks, and a clean research queue. */
import { TECH_BY_ID, ERA_BY_ID } from '../data/rules.js';
import { onTechLearned } from './future.js';
import { nextFromQueue } from './research.js';
import { invalidateMods } from './effects.js';

const eraIndex = (id) => ERA_BY_ID[id]?.index ?? 0;

/** Can this nation learn this technology now (it exists, is not locked, is unknown, and its prerequisites are known)? */
export function canLearn(state, civId, techId) {
  const t = TECH_BY_ID[techId]; const R = state.research?.[civId]; const civ = state.civilizations?.[civId];
  if (!t || !R || !civ?.alive || t.locked || !Array.isArray(R.known)) return false;
  const techEra = ERA_BY_ID[t.era];
  const civEra = ERA_BY_ID[civ.eraId];
  if (!techEra || !civEra || techEra.index > civEra.index) return false;
  if (!t.repeatable && R.known.includes(techId)) return false;
  return t.requires.every(x => R.known.includes(x));
}

/** Grant a technology. Returns the era the nation entered, if the tech was a breakthrough, else null. */
export function learnTech(state, civId, techId, newsFn = null) {
  const tech = TECH_BY_ID[techId]; const R = state.research?.[civId]; const civ = state.civilizations?.[civId];
  if (!tech || !R || !civ) return null;
  if (tech.repeatable) R.futureLevel = (R.futureLevel || 0) + 1;
  else {
    if (R.known.includes(techId)) return null;
    R.known.push(techId);
  }
  // a tech gained some other way stops being researched or queued; its progress carries into the next
  if (R.partial) delete R.partial[techId];
  let queueNext = false;
  if (!tech.repeatable) {
    if (Array.isArray(R.queue)) R.queue = R.queue.filter(id => id !== techId);
    if (R.current === techId) { R.current = null; queueNext = true; }
  }
  invalidateMods(civId);
  onTechLearned(state, civId, tech);
  let advancedTo = null;
  if (tech.breakthrough && tech.advancesTo && ERA_BY_ID[tech.advancesTo] && !ERA_BY_ID[tech.advancesTo].locked && eraIndex(tech.advancesTo) > eraIndex(civ.eraId)) {
    civ.eraId = tech.advancesTo;
    advancedTo = tech.advancesTo;
    newsFn?.({ kind: 'era', text: `${civ.displayName} enters the ${ERA_BY_ID[tech.advancesTo].name}.`, civIds: [civId], importance: civ.isPlayer ? 3 : (civ.isTribe ? 0 : 1) });
  }
  if (queueNext && !nextFromQueue(R, state, civId)) R.progress = Math.min(R.progress || 0, 50);
  return advancedTo;
}

```

---

## FILE 17/18 — `src/sim/warfare_24.js`

```js
/**
 * Honor of Empires — Build 2.4 Warfare & Strategic Market Systems
 *  - 1-Tap Air Wing Mission Toggle (Air Superiority / Close Air Support / Strategic Bombing)
 *  - Distinct Drone Warfare Specialty (zero manpower loss on sorties, +1 ring recon)
 *  - Industrial & Modern 3-Choice Military Doctrines (Grand Battleplan / Blitzkrieg / Superior Firepower)
 *  - 1-Tap Strategic Resource Market (buy Iron, Coal, Oil, Uranium, Helium-3, etc. for Gold)
 */
import { STRATEGIC_BY_ID } from '../data/resources.js';

export const AIR_MISSIONS = {
  superiority: {
    id: 'superiority',
    name: 'Air Superiority',
    icon: '✈',
    short: '+25% Sky Control & Interception',
    desc: 'Focus fighter wings on sweeping enemy aircraft and protecting friendly skies (+25% air dominance & interception).',
    airAtMult: 1.25,
    casBonus: 0,
    bombMult: 1.0,
  },
  cas: {
    id: 'cas',
    name: 'Close Air Support',
    icon: '🎯',
    short: '+18% Ground Attack under Air Cover',
    desc: 'Direct strike wings to hammer enemy frontline formations (+18% ground attack under friendly air cover).',
    airAtMult: 1.0,
    casBonus: 0.18,
    bombMult: 1.0,
  },
  bombing: {
    id: 'bombing',
    name: 'Strategic Bombing',
    icon: '💣',
    short: '+40% Enemy City Bomb Damage',
    desc: 'Prioritise enemy factories, rail hubs, and urban centres (+40% strategic bombing damage & devastation).',
    airAtMult: 0.9,
    casBonus: 0,
    bombMult: 1.4,
  },
};

export const INDUSTRIAL_DOCTRINES = {
  trench_attrition: {
    id: 'trench_attrition',
    name: 'Grand Battleplan',
    icon: '🪖',
    short: '+20% Defense · −15% Casualties',
    desc: 'Methodical entrenchment, fortified lines, and disciplined attrition warfare (+20% defense, −15% battle casualties).',
    effects: { defensePct: 20 },
    casualtyMult: 0.85,
  },
  blitzkrieg: {
    id: 'blitzkrieg',
    name: 'Mobile Warfare (Blitzkrieg)',
    icon: '⚡',
    short: '+20% Armor Atk · +1 Armor Speed',
    desc: 'Concentrated armoured spearheads and rapid encirclement (+20% armor/tank attack, +1 speed for armoured armies).',
    effects: {},
    armorAttackPct: 20,
    armorSpeedBonus: 1,
  },
  superior_firepower: {
    id: 'superior_firepower',
    name: 'Superior Firepower',
    icon: '💥',
    short: '+22% Artillery/Air · +20% Siege',
    desc: 'Overwhelming artillery barrages and integrated air-land firepower (+22% artillery & air attack, +20% siege).',
    effects: { siegePct: 20, airPct: 22 },
    artAirAttackPct: 22,
  },
};

export const DRONE_UNIT_IDS = new Set([
  'loitering_drones',
  'combat_ucav',
  'drone_swarm',
  'hunter_drone_hives',
]);

export function isDroneUnit(unitId) {
  if (!unitId) return false;
  if (DRONE_UNIT_IDS.has(unitId)) return true;
  const s = String(unitId).toLowerCase();
  return s.includes('drone') || s.includes('ucav');
}

export function isArmorUnit(unitDef, unitId = '') {
  if (!unitDef) return false;
  const role = unitDef.role || '';
  const id = String(unitId || unitDef.id || '').toLowerCase();
  return role === 'armor' || role === 'tank' || id.includes('tank') || id.includes('panzer') || id.includes('armor') || id.includes('mech') || id.includes('walker') || id.includes('hover');
}

export function isArtilleryOrAirUnit(unitDef, unitId = '') {
  if (!unitDef) return false;
  const role = unitDef.role || '';
  const id = String(unitId || unitDef.id || '').toLowerCase();
  return !!unitDef.air || role === 'arty' || role === 'siege' || role === 'gun' || id.includes('artillery') || id.includes('howitzer') || id.includes('rocket') || id.includes('missile');
}

export const MARKET_PRICES = {
  bronze: 12,
  iron: 16,
  horses: 14,
  gunpowder: 18,
  coal: 20,
  oil: 26,
  uranium: 42,
  helium3: 55,
};

export function setAirMission(state, civId, missionId) {
  const civ = state.civilizations?.[civId];
  if (!civ || !AIR_MISSIONS[missionId]) return { ok: false, reason: 'Invalid air mission' };
  if (!state.research?.[civId]?.known?.includes('aviation')) return { ok: false, reason: 'Requires technology: Aviation' };
  civ.airMission = missionId;
  return { ok: true, missionId };
}

export function setIndustrialDoctrine(state, civId, doctrineId) {
  const civ = state.civilizations?.[civId];
  if (!civ || !INDUSTRIAL_DOCTRINES[doctrineId]) return { ok: false, reason: 'Invalid doctrine' };
  if (!state.research?.[civId]?.known?.includes('telegraph')) return { ok: false, reason: 'Requires technology: Telegraph' };
  civ.industrialDoctrine = doctrineId;
  return { ok: true, doctrineId };
}

export function buyStrategicResource(state, civId, resId, amount = 5) {
  const civ = state.civilizations?.[civId];
  const st = state.resources?.[civId];
  const def = STRATEGIC_BY_ID[resId];
  if (!civ || !st || !def) return { ok: false, reason: 'Unknown strategic resource' };
  if (!state.research?.[civId]?.known?.includes('currency')) return { ok: false, reason: 'Requires technology: Currency' };
  const qty = Math.max(1, Math.min(50, Math.round(amount)));
  const unitPrice = MARKET_PRICES[resId] ?? 20;
  const cost = unitPrice * qty;
  if ((st.gold || 0) < cost) return { ok: false, reason: `Need ${cost} gold (have ${Math.floor(st.gold || 0)})` };
  st.gold = Math.round((st.gold - cost) * 10) / 10;
  st[resId] = (st[resId] || 0) + qty;
  if (civ.shortages && civ.shortages[resId] && st[resId] > 0) delete civ.shortages[resId];
  return { ok: true, resId, bought: qty, cost, newStock: st[resId] };
}

```

---

## FILE 18/18 — `src/sim/wonders.js`

```js
import { paceSetting } from './util.js';
/**
 * World Wonders simulation engine (Build 1.0).
 * Handles placement validation, construction progress, world-unique completion,
 * Civ 6-style 50% salvage refunds for beaten rivals, conquest transfer, and empire bonuses.
 */
import { WONDERS, WONDER_BY_ID, WONDER_REFUND_RATIO } from '../data/wonders.js';
import { TECH_BY_ID, BUILDING_BY_ID } from '../data/rules.js';
import { terr } from './world.js';

export function wondersOf(state) {
  return state.wonders || { built: {}, inProgress: {}, completedThisTurn: [] };
}

export function ensureWonders(state) {
  if (!state.wonders) state.wonders = { built: {}, inProgress: {}, completedThisTurn: [] };
  if (!state.wonders.built) state.wonders.built = {};
  if (!state.wonders.inProgress) state.wonders.inProgress = {};
  if (!Array.isArray(state.wonders.completedThisTurn)) state.wonders.completedThisTurn = [];
  return state.wonders;
}

export function paceBuildMult(state) {
  const p = paceSetting(state);
  return p === 'Quick' ? 0.72 : p === 'Slow' ? 1.6 : 1;
}

/** Check if a territory & city satisfies all placement, tech, uniqueness, and resource requirements for a Wonder. */
export function validateWonderOrder(state, civId, territoryId, wonderId, pending = []) {
  if (!state.civilizations?.[civId]?.alive) return 'Your civilization is no longer active';
  if (!state.resources?.[civId]) return 'Empire resources are unavailable';
  if (state.settings?.wondersEnabled === false) return 'World Wonders are disabled in campaign options';
  const w = WONDER_BY_ID[wonderId];
  if (!w) return 'Unknown wonder';
  const t = state.territories[territoryId];
  const c = state.cities[territoryId];
  if (!t || t.owner !== civId || !c || c.ruins) return 'Must be built in a city you own';
  const W = wondersOf(state);
  if (W.built[wonderId]) {
    const owner = state.civilizations[W.built[wonderId].owner]?.displayName || 'another nation';
    return `Already completed by ${owner}`;
  }
  const activeList = W.inProgress[wonderId] || [];
  if (activeList.some(x => x.civId === civId)) return 'Already under construction in one of your cities';
  if (Object.values(W.inProgress).some(list => list.some(x => x.territoryId === territoryId))) return 'This city is already constructing a World Wonder';
  if (pending.some(o => o.civId === civId && o.type === 'build_wonder' && (o.wonderId === wonderId || o.territoryId === territoryId))) return 'Wonder construction already queued';
  if (w.requires && !state.research[civId]?.known?.includes(w.requires)) return `Requires ${TECH_BY_ID[w.requires]?.name ?? w.requires}`;
  const geo = terr(territoryId);
  if (w.coastal && !geo?.coastal) return 'Must be built in a coastal city';
  if (w.terrains && (!geo || !w.terrains.includes(geo.terrain))) return `Requires ${w.terrains.join(' or ')} terrain`;
  if (w.building && !(c.buildings || []).includes(w.building)) return `Requires a ${BUILDING_BY_ID[w.building]?.name ?? w.building} in this city`;
  const r = state.resources[civId] || {};
  if ((r.gold || 0) < (w.cost.gold || 0)) return `Need ${w.cost.gold} gold`;
  if ((r.stone || 0) < (w.cost.stone || 0)) return `Need ${w.cost.stone} stone`;
  return true;
}

/** Begin constructing a World Wonder in a city. */
export function startWonder(state, civId, territoryId, wonderId, addNews) {
  if (validateWonderOrder(state, civId, territoryId, wonderId, []) !== true) return false;
  const w = WONDER_BY_ID[wonderId];
  if (!w) return false;
  const W = ensureWonders(state);
  const r = state.resources?.[civId];
  if (!r) return false;
  r.gold = Math.max(0, (r.gold || 0) - (w.cost.gold || 0));
  r.stone = Math.max(0, (r.stone || 0) - (w.cost.stone || 0));
  const total = Math.max(2, Math.round(w.turns * paceBuildMult(state)));
  if (!W.inProgress[wonderId]) W.inProgress[wonderId] = [];
  W.inProgress[wonderId].push({
    civId,
    territoryId,
    turnsLeft: total,
    total,
    investedGold: w.cost.gold || 0,
    investedStone: w.cost.stone || 0,
  });
  const civ = state.civilizations[civId];
  const city = state.cities[territoryId];
  if (addNews && civ) {
    addNews('wonder', `${civ.displayName} broke ground on ${w.name} in ${city?.name ?? terr(territoryId)?.name ?? territoryId}.`, [civId], civ.isPlayer ? 2 : 1);
  }
  return true;
}

/** Advance all in-progress Wonders at End Turn, resolve races, sync ownership, and grant 50% salvage refunds. */
export function advanceWonders(state, addNews) {
  const W = ensureWonders(state);
  W.completedThisTurn = [];

  // Sync ownership of built wonders (conquest transfers ownership; razing destroys permanently like Civ 6)
  for (const [wid, b] of Object.entries(W.built)) {
    const t = state.territories[b.territoryId];
    const c = state.cities[b.territoryId];
    if (!c || c.ruins) {
      delete W.built[wid];
      if (addNews) addNews('wonder', `${WONDER_BY_ID[wid]?.name ?? wid} was lost in the razing of ${terr(b.territoryId)?.name ?? b.territoryId}.`, [], 2);
      continue;
    }
    if (t && t.owner && t.owner !== b.owner) {
      b.owner = t.owner;
    }
  }

  for (const [wid, list] of Object.entries(W.inProgress)) {
    const w = WONDER_BY_ID[wid];
    if (!w || !Array.isArray(list) || !list.length) { delete W.inProgress[wid]; continue; }
    // Drop invalid entries (city lost, razed, or civ defeated)
    const valid = list.filter(x => {
      const civ = state.civilizations[x.civId];
      const t = state.territories[x.territoryId];
      const c = state.cities[x.territoryId];
      return civ?.alive && t?.owner === x.civId && c && !c.ruins;
    });
    if (!valid.length) { delete W.inProgress[wid]; continue; }

    for (const x of valid) x.turnsLeft = Math.max(0, x.turnsLeft - 1);
    const finished = valid.filter(x => x.turnsLeft <= 0);
    if (finished.length) {
      // Deterministic winner: first in list (player orders resolve cleanly)
      const win = finished[0];
      W.built[wid] = { id: wid, owner: win.civId, territoryId: win.territoryId, turn: state.turn + 1 };
      W.completedThisTurn.push({ id: wid, owner: win.civId, territoryId: win.territoryId, turn: state.turn + 1 });
      const winCiv = state.civilizations[win.civId];
      const winCity = state.cities[win.territoryId];
      if (winCiv) {
        winCiv.score = (winCiv.score || 0) + (w.legacy || 20);
      }
      if (addNews && winCiv) {
        addNews('wonder', `${winCiv.displayName} completed ${w.name} in ${winCity?.name ?? terr(win.territoryId)?.name ?? win.territoryId}!`, [win.civId], 2);
      }
      // Civ 6 salvage rule: refund 50% of invested gold & stone to rivals beaten in the race
      for (const other of valid) {
        if (other === win) continue;
        const r = state.resources[other.civId];
        if (r) {
          const rg = Math.round((other.investedGold || 0) * WONDER_REFUND_RATIO);
          const rs = Math.round((other.investedStone || 0) * WONDER_REFUND_RATIO);
          r.gold = (r.gold || 0) + rg;
          r.stone = (r.stone || 0) + rs;
          const oc = state.civilizations[other.civId];
          if (addNews && oc) {
            addNews('wonder', `${oc.displayName} was beaten to ${w.name} and salvaged ${rg} gold and ${rs} stone (50% refund).`, [other.civId], oc.isPlayer ? 2 : 0);
          }
        }
      }
      delete W.inProgress[wid];
    } else {
      W.inProgress[wid] = valid;
    }
  }
}

/** Aggregate all empire-wide modifiers from completed World Wonders owned by civId. */
export function wonderEffects(state, civId) {
  const W = wondersOf(state);
  const out = {};
  for (const b of Object.values(W.built || {})) {
    if (b.owner !== civId) continue;
    const w = WONDER_BY_ID[b.id];
    if (!w?.effects) continue;
    for (const [k, v] of Object.entries(w.effects)) {
      if (typeof v === 'number') out[k] = (out[k] || 0) + v;
    }
  }
  return out;
}

/** Return the completed or in-progress Wonder located at a specific territory (for map & city panel). */
export function wonderAtTerritory(state, territoryId) {
  const W = wondersOf(state);
  for (const b of Object.values(W.built || {})) {
    if (b.territoryId === territoryId) return { status: 'built', wonder: WONDER_BY_ID[b.id], record: b };
  }
  for (const [wid, list] of Object.entries(W.inProgress || {})) {
    const m = list.find(x => x.territoryId === territoryId);
    if (m) return { status: 'building', wonder: WONDER_BY_ID[wid], record: m };
  }
  return null;
}

export { WONDERS, WONDER_BY_ID };

```

---
