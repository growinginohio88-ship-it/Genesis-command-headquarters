/**
 * Fronts & trench lines.
 *
 * A front is a group of armies that holds one border and, on command, attacks across it.
 *  - Trench Warfare (the First World War) opens the older system: a TRENCH LINE. It only ever defends.
 *  - Mechanised Warfare (the Second World War) opens FRONTS: HOLD and FALL BACK. Total War adds ADVANCE,
 *    SPEARHEAD and an objective to drive for.
 *  - Trenches are never free: they stand only where they were built. They can be built along a whole
 *    front in one step (quoteFrontWorks in field_works.js).
 *
 * The planner (planFronts) and the screens use the same functions, so what the player is told
 * ("can attack 3 of 5") is what the armies will do at End Turn.
 */
import { setFrontOrder, releaseFrontMember, committedContact } from './army_orders.js';
import { ERA_BY_ID } from '../data/rules.js';
import { campaignMovementBudget } from './util.js';
import { FRONT, UNIT_BY_ID } from '../data/rules.js';
import { terr, pushNews } from './world.js';
import { unitsStrength, knows, isFleet, isAirGroup, effectiveWalls, armySpeed, unitCount } from './effects.js';
import { atWar, findPath } from './orders.js';
import { isVisibleToCiv } from './intelligence.js';
import { formationLed } from './duties.js';
import { garrisonForce } from './military_xp.js';
import { frontCommander, frontSectorAssignment, releaseFrontCommander } from './command_structure.js';

export const FRONT_STANCES = ['hold', 'fallback', 'advance', 'spearhead'];
const OFFENSIVE = new Set(['advance', 'spearhead']);

/** What this nation's research allows its army groups to do. */
export function frontPowers(state, civId) {
  const fronts = knows(state, civId, FRONT.tech), totalWar = knows(state, civId, FRONT.offensiveTech), trenchLine = knows(state, civId, FRONT.trenchTech);
  return {
    fronts,
    trenchLine,
    any: fronts || trenchLine,
    fallback: fronts,
    advance: fronts && totalWar,
    objective: fronts && totalWar,
    spearhead: fronts && totalWar,
  };
}

/** Provisional readiness thresholds: commanders never throw isolated or exhausted armies into offensives. */
export function frontArmyReady(army) {
  return !army.lowSupply && (army.morale ?? 70) >= 25 && (army.fatigue ?? 0) < 75;
}

const groundArmy = (a) => a && !isFleet(a) && !isAirGroup(a);
const distance = (a, b) => { const p = terr(a), q = terr(b); return p && q ? Math.hypot(p.lx - q.lx, p.ly - q.ly) : Infinity; };

/** Every land border between two nations: own territories on it, and the enemy's opposite them. */
export function sharedBorder(state, owner, enemy) {
  const line = [], enemyLine = [];
  for (const t of Object.values(state.territories)) {
    if (t.owner !== owner) continue;
    let touches = false;
    for (const n of terr(t.id)?.adj || []) if (state.territories[n]?.owner === enemy) { touches = true; if (!enemyLine.includes(n)) enemyLine.push(n); }
    if (touches) line.push(t.id);
  }
  return { line, enemyLine };
}

/** The part of the border this front answers for, and what its commander knows of the other side. */
export function frontSituation(state, front, fronts = Object.values(state.fronts || {})) {
  const border = sharedBorder(state, front.owner, front.enemy);
  let { line, enemyLine } = border;
  const peers = fronts.filter(x => x.owner === front.owner && x.enemy === front.enemy && x.armies?.some(id => state.armies[id]?.owner === x.owner));
  if (peers.length > 1 && peers.some(x => x.id === front.id)) {
    line = frontSectorAssignment(peers, line, terr)[front.id] || [];
    enemyLine = frontSectorAssignment(peers, enemyLine, terr)[front.id] || [];
  }
  const seen = new Map();
  for (const x of Object.values(state.armies)) {
    if (!groundArmy(x) || !atWar(state, front.owner, x.owner) || !isVisibleToCiv(state, front.owner, x.territoryId)) continue;
    if (!seen.has(x.territoryId)) seen.set(x.territoryId, []);
    seen.get(x.territoryId).push(x);
  }
  // Real units only where this commander can see them; otherwise what is publicly known of the land.
  const field = new Map(); // the part of the defence that is an army in the open
  const estimate = new Map(enemyLine.map(tid => {
    const t = state.territories[tid], visible = isVisibleToCiv(state, front.owner, tid), city = visible ? state.cities[tid] : null;
    let d = 1 + (visible ? (t.pop || 0) : (terr(tid)?.pop || 0)) / 12;
    if (city) d += unitsStrength(state, t.owner, city.garrison || {}, { attacking: false, health: garrisonForce(city), terrainId: tid, walls: effectiveWalls(city, { era: ERA_BY_ID[state.civilizations[front.owner]?.eraId]?.index ?? 0 }) });
    const open = (seen.get(tid) || []).reduce((n, x) => n + unitsStrength(state, x.owner, x.units, { attacking: false, terrainId: tid }), 0);
    field.set(tid, open);
    return [tid, d + open];
  }));
  const threat = new Map(line.map(tid => [tid, 1 + (terr(tid)?.adj || []).reduce((n, adj) => n + (seen.get(adj) || [])
    .filter(x => x.owner === front.enemy).reduce((v, x) => v + unitsStrength(state, x.owner, x.units, { attacking: true }), 0), 0)]));
  const crowded = peers.length > 1 && !line.length && !enemyLine.length && border.line.length > 0;
  return { line, enemyLine, estimate, field, threat, crowded, planned: 1 + (front.plan || 0) / 100 };
}

/** The next line of our own land behind the border, for FALL BACK. */
export function secondLine(state, front, line) {
  const onBorder = new Set(line), out = [];
  for (const tid of line) for (const n of terr(tid)?.adj || []) {
    if (onBorder.has(n) || out.includes(n) || state.territories[n]?.owner !== front.owner) continue;
    if ((terr(n)?.adj || []).some(x => state.territories[x]?.owner === front.enemy)) continue;
    out.push(n);
  }
  return out;
}

/** Steps over land from the objective, through the two warring nations only. */
function stepsFrom(state, front, goal) {
  const steps = new Map([[goal, 0]]), q = [goal];
  for (let i = 0; i < q.length; i++) for (const n of terr(q[i])?.adj || []) {
    const o = state.territories[n]?.owner;
    if (steps.has(n) || (o !== front.enemy && o !== front.owner)) continue;
    steps.set(n, steps.get(q[i]) + 1); q.push(n);
  }
  return steps;
}

/** An army's strength against one territory. As in the battles themselves, an army in the open is met in the field,
 *  and only the garrison behind it feels the siege guns; the two are weighed by how much of the defence each one is. */
function armyPowerOf(state, a, tid, situation) {
  const planned = situation.planned || 1;
  const strength = siege => planned * unitsStrength(state, a.owner, a.units, { attacking: true, siege, army: a, general: state.greatPeople?.[a.generalId] || null });
  const open = strength(false); if (!state.cities[tid]) return open;
  const all = Math.max(1, situation.estimate.get(tid) ?? 1), part = Math.min(1, (situation.field?.get(tid) || 0) / all), siege = strength(true);
  return open > 0 && siege > 0 ? 1 / (part / open + (1 - part) / siege) : 0;
}
const isFast = (a) => Object.keys(a.units || {}).some(u => UNIT_BY_ID[u]?.role === 'armor' || UNIT_BY_ID[u]?.mounted || (UNIT_BY_ID[u]?.speed || 1) >= 2);

/** Territories the front would take next, in order: toward the objective first, then the weakest. */
export function frontTargets(state, front, situation) {
  const { enemyLine, estimate } = situation;
  const byNeed = (x, y) => estimate.get(x) - estimate.get(y) || String(x).localeCompare(String(y));
  const goal = front.objectiveId && state.territories[front.objectiveId]?.owner === front.enemy ? front.objectiveId : null;
  if (goal) {
    const steps = stepsFrom(state, front, goal), reach = enemyLine.filter(t => steps.has(t));
    if (reach.length) {
      const nearest = Math.min(...reach.map(t => steps.get(t)));
      return reach.filter(t => steps.get(t) <= nearest + (front.stance === 'spearhead' ? 0 : 1)).sort((x, y) => steps.get(x) - steps.get(y) || byNeed(x, y));
    }
  }
  return enemyLine.slice().sort(byNeed);
}

/**
 * Which armies attack where. An attack is only ordered when the armies that can strike this turn have the
 * strength for it (FRONT.advanceRatio times the defence); if the group has the strength but not yet in place,
 * it gathers first. Everyone else holds. Returns { attacks: Map(armyId → order), gather: Map(armyId → territory),
 * targets: [{ tid, need, defence }], best: strength ÷ defence at the first target }.
 */
export function planAttacks(state, front, armies, situation) {
  const attacks = new Map(), gather = new Map(), spear = front.stance === 'spearhead';
  const ratio = front.ratio ?? (spear ? FRONT.spearheadRatio : FRONT.advanceRatio);
  const order = frontTargets(state, front, situation), targets = [];
  const powers = new Map();
  const powerAt = (a, tid) => { const key = a.id + '>' + tid; if (!powers.has(key)) powers.set(key, armyPowerOf(state, a, tid, situation)); return powers.get(key); };
  const paths = new Map();
  const pathLen = (a, tid) => {
    const key = a.territoryId + '>' + tid;
    if (!paths.has(key)) paths.set(key, (findPath(state, front.owner, a.territoryId, tid, 'attack')?.length ?? Infinity) - 1);
    return paths.get(key);
  };
  let free = armies.slice();
  // keep pressing a siege that is already under way
  for (const a of armies) if (state.cities[a.territoryId]?.siege?.by === front.owner && a.order?.targetId === a.territoryId) {
    attacks.set(a.id, a.order); free = free.filter(x => x !== a);
  }
  const total = free.reduce((n, a) => n + powerAt(a, order[0]), 0);
  const list = spear ? order.slice(0, 2) : order;
  for (const tid of list) {
    const defence = situation.estimate.get(tid) ?? 1;
    // armies already fighting there count toward what is needed
    let need = defence * ratio - Object.values(state.armies).filter(x => x.owner === front.owner && x.territoryId === tid && groundArmy(x)).reduce((n, x) => n + armyPowerOf(state, x, tid, situation), 0);
    targets.push({ tid, defence, need: Math.max(0, need) });
    if (!free.length) continue;
    const able = free.map(a => ({ a, d: pathLen(a, tid), p: powerAt(a, tid) })).filter(x => Number.isFinite(x.d))
      .sort((x, y) => (spear ? Number(isFast(y.a)) - Number(isFast(x.a)) : 0) || x.d - y.d || y.p - x.p || x.a.id.localeCompare(y.a.id));
    const near = able.filter(x => x.d <= campaignMovementBudget(state, armySpeed(state, x.a)));
    const take = (from) => { const picked = []; let sum = 0; for (const x of from) { if (sum >= need && (picked.length || need <= 0) && !(spear && tid === list[0])) break; picked.push(x); sum += x.p; } return sum >= need && picked.length ? picked : null; };
    const now = take(near);
    if (now) {
      for (const x of now) { attacks.set(x.a.id, { stance: 'attack', targetId: tid, fate: 'occupy', ...(spear ? { spearhead: isFast(x.a) } : {}) }); free = free.filter(a => a !== x.a); }
      continue;
    }
    const later = take(able);
    if (later) {
      const posts = situation.line.filter(t => terr(t)?.adj?.includes(tid));
      for (const x of later) {
        const post = posts.slice().sort((p, q) => distance(x.a.territoryId, p) - distance(x.a.territoryId, q))[0];
        if (post) { gather.set(x.a.id, post); free = free.filter(a => a !== x.a); }
      }
    }
  }
  const first = targets[0];
  return { attacks, gather, targets, best: first ? total / Math.max(1, first.defence) : 0, total };
}

/** Coverage reflects actual troops, not a colored planning line. An assigned army covers only its current province. */
export function frontCoverage(state, front, line) {
  const armies=Object.values(state.armies||{}).filter(a=>a.owner===front.owner&&groundArmy(a)&&unitCount(a.units)>0);
  return line.map(tid=>{
    const present=armies.filter(a=>a.territoryId===tid&&a.order?.stance!=='retreat');
    const assigned=present.filter(a=>front.armies.includes(a.id));
    const incoming=armies.filter(a=>front.armies.includes(a.id)&&a.territoryId!==tid&&a.order?.targetId===tid&&a.order.stance==='defend');
    const garrison=state.cities?.[tid]?.ruins?0:unitCount(state.cities?.[tid]?.garrison||{});
    const contested=Object.values(state.armies||{}).some(a=>a.territoryId===tid&&groundArmy(a)&&unitCount(a.units)>0&&atWar(state,front.owner,a.owner));
    return {tid,edges:(terr(tid)?.adj||[]).filter(n=>state.territories[n]?.owner===front.enemy),assigned:assigned.map(a=>a.id),present:present.map(a=>a.id),incoming:incoming.map(a=>a.id),garrison,covered:present.length>0||garrison>0,contested,trenches:state.territories[tid]?.fieldWorks?.trenches||0};
  });
}
/** Plain-language odds for the player: the group's ready strength against the first territory in its way. */
export function frontOutlook(state, front, fronts) {
  const sit = frontSituation(state, front, fronts), war = atWar(state, front.owner, front.enemy);
  const armies = front.armies.map(id => state.armies[id]).filter(a => a?.owner === front.owner && groundArmy(a));
  const pinned=new Set(Object.values(state.activeEngagements||{}).filter(e=>atWar(state,e.attackerId,e.defenderId)).flatMap(e=>[...(e.attackerArmyIds||[]),...(e.defenderArmyIds||[])].filter(id=>state.armies[id]?.territoryId===e.territoryId)));
  const ready = armies.filter(a=>frontArmyReady(a)&&!pinned.has(a.id)&&a.order?.stance!=='retreat'&&!committedContact(state,a));
  const plan = sit.enemyLine.length ? planAttacks(state, OFFENSIVE.has(front.stance) ? front : { ...front, stance: 'advance' }, ready, sit) : { attacks: new Map(), gather: new Map(), targets: [], best: 0, total: 0 };
  const struck = new Set([...plan.attacks.values()].map(o => o.targetId));
  const odds = !sit.enemyLine.length ? 'none' : plan.best >= FRONT.advanceRatio ? 'strong' : plan.best >= FRONT.spearheadRatio ? 'even' : 'weak';
  const goalLost = front.objectiveId && state.territories[front.objectiveId]?.owner !== front.enemy;
  const us = ready.reduce((n, a) => n + unitsStrength(state, a.owner, a.units, { attacking: true, army: a, general: state.greatPeople?.[a.generalId] || null }), 0) * sit.planned;
  const them = [...sit.estimate.values()].reduce((n, v) => n + v, 0);
  const mean = (fn) => armies.length ? Math.round(armies.reduce((n, a) => n + fn(a), 0) / armies.length) : 0;
  const staff = front.plan || 0, change = front.isNew ? 0 : planChange(state, { ...front, objectiveId: goalLost ? null : front.objectiveId }, OFFENSIVE.has(front.stance) && war && struck.size > 0);
  return { us: Math.round(us), them: Math.round(them), organisation: mean(a => a.combatResolve ?? a.morale ?? 70), supplied: mean(a => a.lowSupply ? 0 : 100), staff, staffChange: change, ...sit, coverage:frontCoverage(state,front,sit.line), war, armies, ready: ready.length, plan, odds, best: plan.best, attacking: struck.size, gathering: plan.gather.size, objectiveId: goalLost ? null : front.objectiveId || null, second: front.stance === 'fallback' ? secondLine(state, front, sit.line) : [] };
}

/** Free ground armies, nearest to the shared border first, with the number of steps to it. */
export function frontCandidates(state, civId, enemyId, taken = new Set()) {
  const { line } = sharedBorder(state, civId, enemyId), steps = new Map(line.map(t => [t, 0])), q = [...line];
  for (let i = 0; i < q.length; i++) for (const n of terr(q[i])?.adj || []) if (!steps.has(n) && state.territories[n]?.owner === civId) { steps.set(n, steps.get(q[i]) + 1); q.push(n); }
  return Object.values(state.armies).filter(a => a.owner === civId && groundArmy(a) && !a.levyUntil && !taken.has(a.id))
    .map(a => ({ army: a, steps: steps.get(a.territoryId) ?? Infinity })).sort((a, b) => a.steps - b.steps || a.army.id.localeCompare(b.army.id));
}

/** Group names; the number of groups a nation already has decides the next one. */
export function frontName(state, civId, index) {
  const n = index ?? Object.values(state.fronts || {}).filter(f => f.owner === civId).length;
  if (!knows(state, civId, FRONT.tech)) return `Trench Line ${['One', 'Two', 'Three', 'Four', 'Five', 'Six'][n] ?? n + 1}`;
  return `Army Group ${['North', 'South', 'East', 'West', 'Center', 'Reserve'][n] ?? n + 1}`;
}

/** The player's fronts as they will stand at End Turn: queued orders are already counted in. */
export function plannedFronts(state, civId, pending = []) {
  const own = pending.filter(o => (o.civId ?? civId) === civId);
  const views = Object.values(state.fronts || {}).filter(f => f.owner === civId).map(f => ({ ...f, armies: f.armies.filter(id => state.armies[id]?.owner === civId), queued: [] }));
  for (const o of own) {
    if (['army_move','army_stop'].includes(o.type)&&(!o.delegatedCommand||o.stance==='retreat')) {
      for(const f of views)f.armies=f.armies.filter(id=>id!==o.armyId);
    } else if (o.type === 'set_front') {
      const f = views.find(x => x.id === o.frontId); if (!f) continue;
      f.queued.push(o.orderId);
      if (o.stance) { f.stanceNow = f.stanceNow ?? f.stance; f.stance = o.stance; f.delegated = false; }
      if ('objectiveId' in o) f.objectiveId = o.objectiveId || undefined;
      f.armies = f.armies.filter(id => !(o.removeArmyIds || []).includes(id));
      for (const id of o.addArmyIds || []) if (!f.armies.includes(id)) f.armies.push(id);
    } else if (o.type === 'disband_front') { const i = views.findIndex(x => x.id === o.frontId); if (i >= 0) views[i].closing = o.orderId; }
    else if (o.type === 'create_front') views.push({ id: 'new:' + o.orderId, orderId: o.orderId, isNew: true, owner: civId, enemy: o.enemyCivId, armies: o.armyIds.slice(), stance: o.stance, objectiveId: o.objectiveId, sectorAnchor: state.armies[o.armyIds[0]]?.territoryId, name: o.name || frontName(state, civId, views.length), queued: [o.orderId] });
  }
  return views;
}

/** The orders that turn the front the player sees into the one the player wants (one order per front, never a pile). */
export function frontEditOrder(state, view, patch) {
  const next = { ...view, ...patch }, armies = [...new Set(next.armies)].filter(id => state.armies[id]);
  if (view.isNew) return { cancel: view.queued, order: armies.length ? { type: 'create_front', enemyCivId: view.enemy, armyIds: armies, stance: next.stance, ...(next.objectiveId ? { objectiveId: next.objectiveId } : {}) } : null };
  const real = state.fronts[view.id], add = armies.filter(id => !real.armies.includes(id)), remove = real.armies.filter(id => !armies.includes(id));
  const o = { type: 'set_front', frontId: view.id };
  if (next.stance !== real.stance) o.stance = next.stance;
  if ((next.objectiveId || null) !== (real.objectiveId || null)) o.objectiveId = next.objectiveId || null;
  if (add.length) o.addArmyIds = add;
  if (remove.length) o.removeArmyIds = remove;
  return { cancel: view.queued, order: Object.keys(o).length > 2 ? o : null };
}

/** What the staff plan does this turn: + while an objective is set and the group waits, − while it attacks or has nothing to plan for. */
export function planChange(state, front, attacking, objective = front.objectiveId) {
  const P = FRONT.plan, now = front.plan || 0;
  if (attacking) return -Math.min(now, P.spend);
  if (!frontPowers(state, front.owner).advance || !objective || !front.armies?.length || front.stance === 'fallback') return -Math.min(now, P.spend);
  return Math.min(P.max - now, P.perTurn + (frontCommander(state, front) ? P.officer : 0));
}

/* ---------- End Turn ---------- */
/** Each front orders its armies: HOLD spreads them along the border, most where the enemy masses; FALL BACK
 *  gives up the border and holds the land behind it; ADVANCE and SPEARHEAD attack where the odds are good. */
export function planFronts(s) {
  const pinned = new Set(Object.values(s.activeEngagements || {}).filter(e => atWar(s, e.attackerId, e.defenderId)).flatMap(e => [...(e.attackerArmyIds || []), ...(e.defenderArmyIds || [])].filter(id => s.armies[id]?.territoryId === e.territoryId)));
  const say = (item) => pushNews(s, { ...item, turn: s.turn + 1 });
  const all = Object.values(s.fronts || {});
  for (const f of all) if (!f.sectorAnchor) f.sectorAnchor = s.armies[f.armies?.[0]]?.territoryId;
  for (const f of all) {
    const owner = s.civilizations[f.owner], enemy = s.civilizations[f.enemy];
    if (!owner?.alive || !enemy?.alive) { for(const id of [...f.armies])releaseFrontMember(s,f,id);releaseFrontCommander(s, f); delete s.fronts[f.id]; if (owner?.isPlayer) say({ kind: 'front', text: `${f.name} stands down: the enemy is no more.`, civIds: [f.owner], importance: 2 }); continue; }
    f.armies = f.armies.filter(id => s.armies[id]?.owner === f.owner && groundArmy(s.armies[id]));
    if (f.delegated && owner.isPlayer) {
      const released = f.armies.filter(id => !s.armies[id]?.auto || !formationLed(s, s.armies[id]));
      for (const id of released) releaseFrontMember(s,f,id);
      if (!f.armies.length) { releaseFrontCommander(s, f); delete s.fronts[f.id]; continue; }
    }
    if (!f.armies.length) {releaseFrontCommander(s,f);delete s.fronts[f.id];continue;}
    if (f.objectiveId && s.territories[f.objectiveId]?.owner !== f.enemy) {
      if (s.territories[f.objectiveId]?.owner === f.owner) { if (OFFENSIVE.has(f.stance)) f.stance = 'hold'; if (owner.isPlayer) say({ kind: 'front', text: `${f.name} has taken its objective, ${s.cities[f.objectiveId]?.name || terr(f.objectiveId)?.name}, and now holds the line.`, civIds: [f.owner], territoryId: f.objectiveId, importance: 3 }); }
      delete f.objectiveId;
    }
    const sit = frontSituation(s, f, Object.values(s.fronts));
    f.line = sit.line; f.enemyLine = sit.enemyLine;
    if (sit.crowded) { for (const id of f.armies) if (!pinned.has(id))setFrontOrder(s,f,s.armies[id],null); continue; }
    const powers = frontPowers(s, f.owner);
    if(!powers.any){for(const id of [...f.armies])releaseFrontMember(s,f,id);releaseFrontCommander(s,f);delete s.fronts[f.id];continue;}
    const armies = f.armies.map(id => s.armies[id]).filter(a => !pinned.has(a.id) && a.order?.stance !== 'retreat' && !committedContact(s,a)).sort((a, b) => unitsStrength(s, b.owner, b.units, { attacking: true }) - unitsStrength(s, a.owner, a.units, { attacking: true }));
    const load = new Map(), post = (posts) => (a) => {
      // the most threatened, least held post; an army already standing on one is not moved for a small difference
      const worth = t => (sit.threat.get(t) ?? 1) / (1 + (load.get(t) || 0)) * (a.territoryId === t ? 1.25 : 1);
      const pick = posts.slice().sort((x, y) => worth(y) - worth(x) || String(x).localeCompare(String(y))).find(tid => a.territoryId === tid || findPath(s, f.owner, a.territoryId, tid, 'defend'));
      if (pick) { load.set(pick, (load.get(pick) || 0) + Math.max(1, unitsStrength(s, a.owner, a.units, { attacking: false, terrainId: pick }))); setFrontOrder(s,f,a,{ stance: 'defend', targetId: pick }); }
      else setFrontOrder(s,f,a,null); // no unreachable or stale offensive order
    };
    const hold = post(sit.line); let attacks = 0;
    const offensive = atWar(s, f.owner, f.enemy) && sit.enemyLine.length && (f.stance === 'advance' && powers.advance || f.stance === 'spearhead' && powers.spearhead);
    if (offensive) {
      const plan = planAttacks(s, f, armies.filter(frontArmyReady), sit); attacks = plan.attacks.size;
      for (const a of armies) {
        if (plan.attacks.has(a.id)) setFrontOrder(s,f,a,plan.attacks.get(a.id));
        else if (plan.gather.has(a.id)) setFrontOrder(s,f,a,{ stance: 'defend', targetId: plan.gather.get(a.id) });
        else hold(a);
      }
    } else if (sit.line.length) {
      const back = f.stance === 'fallback' ? secondLine(s, f, sit.line) : [];
      for (const a of armies) (back.length ? post(back) : hold)(a);
    } else {
      f.plan = Math.max(0, (f.plan || 0) - FRONT.plan.spend);
      // no shared border: gather at our territory nearest the enemy
      const theirs = Object.values(s.territories).filter(t => t.owner === f.enemy); if (!theirs.length) continue;
      const cap = terr(theirs[0].id), away = t => Math.hypot(terr(t.id).lx - cap.lx, terr(t.id).ly - cap.ly);
      const muster = Object.values(s.territories).filter(t => t.owner === f.owner).sort((x, y) => away(x) - away(y))[0];
      if (muster) for (const a of armies) setFrontOrder(s,f,a,a.territoryId!==muster.id?{stance:'move',targetId:muster.id}:null);
      continue;
    }
    // Computer staffs always plan for the weakest point before them; a player names the objective.
    const engaged = f.armies.some(id => pinned.has(id) && s.territories[s.armies[id].territoryId]?.owner === f.enemy);
    f.plan = (f.plan || 0) + planChange(s, f, attacks > 0 || engaged, f.objectiveId || (owner.isPlayer && !f.delegated ? null : sit.enemyLine[0]));
  }
}
