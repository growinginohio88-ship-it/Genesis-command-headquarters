/**
 * Dynamic Historical Events simulation engine (Build 1.0).
 * Evaluates era, technology, war/peace, economy, and wonder triggers each turn,
 * queues player decisions, applies chosen outcomes & timed modifiers, and logs to Chronicle.
 */
import { ERA_BY_ID } from '../data/rules.js';
import { HISTORICAL_EVENTS, EVENT_BY_ID } from '../data/events.js';
import { learningStory } from './isles_rules.js';
import { wondersOf } from './wonders.js';
import { canLearn, learnTech } from './tech.js';
import { invalidateMods } from './effects.js';
import { TECH_BY_ID } from '../data/rules.js';
import { SPACE_BODY_BY_ID } from '../data/future.js';
import { allianceEligibility, mutualOpinion, opinionOf } from './opinion.js';
import { pairKey, withArticle, fillNation, toSigned } from './util.js';
// orders.js imports this module, so it hands its order functions over here instead of being imported
// (a static import back into orders.js creates a load-order cycle through future.js and effects.js).
var ORDERS; // var without a value: it may be filled before this line is reached
import { applyRoad } from './war_road.js';
export function registerOrderApi(api) { ORDERS = api; }
const validateOrder = (...a) => ORDERS ? ORDERS.validateOrder(...a) : 'Government changes are unavailable';
const applyOrder = (...a) => ORDERS?.applyOrder(...a);
const orderCost = (...a) => ORDERS ? ORDERS.orderCost(...a) : {};
const pay = (...a) => ORDERS?.pay(...a);
import { canForgeClaim, startForge, forgeCost } from './claims.js';
import { terr } from './world.js';
import { canalChoiceLock, applyCanalChoice } from './canals.js';
import { applyFriction, frictionLock, frictionNote, registerFriction, advanceFriction } from './friction.js';
import { registerConflicts, spreadConflict, advanceConflicts, conflictCardFits, answerConflictCard } from './conflicts.js';
import { canGainGreatPerson, listCandidates, recruitCandidate, recruitCost } from './great_people.js';

export function ensureHistEvents(state) {
  if (!state.histEvents) state.histEvents = { pending: {}, seen: [], lastTurn: {}, activeMods: {} };
  if (!state.histEvents.pending) state.histEvents.pending = {};
  if (!Array.isArray(state.histEvents.seen)) state.histEvents.seen = [];
  if (!state.histEvents.lastTurn) state.histEvents.lastTurn = {};
  if (!state.histEvents.activeMods) state.histEvents.activeMods = {};
  if (!Array.isArray(state.histEvents.followUps)) state.histEvents.followUps = [];
  if (!state.histEvents.flags) state.histEvents.flags = {};
  if (!state.histEvents.paths) state.histEvents.paths = {};
  if (!state.histEvents.eraEntry) state.histEvents.eraEntry = {};
  if (!state.histEvents.turningPoints) state.histEvents.turningPoints = {};
  if (!state.histEvents.worldConflicts) state.histEvents.worldConflicts = { active: [], history: [], next: 1 };
  return state.histEvents;
}

/** Story flags a civ has set through event-tree choices (flag → turn set). */
export function eventFlags(state, civId) {
  return state.histEvents?.flags?.[civId] || {};
}

/** Observe real, connected wars among industrial-or-later major nations.
 * A shared record describes the conflict; it never creates declarations of war.
 * Overlapping groups inherit one record deterministically; merged records close.
 */
export function observeWorldConflicts(state, addNews) {
  const W = ensureHistEvents(state).worldConflicts;
  W.active ??= []; W.history ??= []; W.next ??= 1;
  const eligible = id => {
    const civ = state.civilizations?.[id];
    return civ?.alive && !civ.isTribe && ['industrial','modern','future'].includes(civ.eraId);
  };
  const graph = new Map();
  for (const [key, rel] of Object.entries(state.diplomacy || {})) {
    if (rel.status !== 'war') continue;
    const [a,b] = key.split('|');
    if (a === b || !eligible(a) || !eligible(b)) continue;
    if (!graph.has(a)) graph.set(a,new Set());
    if (!graph.has(b)) graph.set(b,new Set());
    graph.get(a).add(b); graph.get(b).add(a);
  }
  const seen = new Set(), groups = [];
  for (const id of [...graph.keys()].sort()) {
    if (seen.has(id)) continue;
    const group = [], queue = [id]; seen.add(id);
    while (queue.length) {
      const n = queue.pop(); group.push(n);
      for (const other of graph.get(n)) if (!seen.has(other)) { seen.add(other); queue.push(other); }
    }
    if (group.length >= 4) groups.push(group.sort());
  }
  const old = W.active, used = new Set(), active = [];
  for (const participants of groups) {
    const overlap = x => x.participants.filter(id => participants.includes(id)).length;
    const previous = old.filter(x => !used.has(x.id) && overlap(x) >= 2)
      .sort((a,b) => overlap(b)-overlap(a) || a.id-b.id)[0];
    if (previous) {
      used.add(previous.id);
      active.push({ ...previous, participants, allParticipants: [...new Set([...(previous.allParticipants || previous.participants), ...participants])].sort() });
    } else {
      const record = { id: W.next++, started: state.turn, participants, allParticipants: [...participants] };
      active.push(record);
      addNews?.({ kind: 'event', text: 'A regional war has grown into a multi-nation conflict.', civIds: participants, importance: 3, public: true });
    }
  }
  for (const record of old) if (!used.has(record.id)) {
    W.history.push({ ...record, ended: state.turn });
    addNews?.({ kind: 'event', text: 'A major multi-nation conflict is no longer active at its former scale.', civIds: record.allParticipants || record.participants, importance: 2, public: true });
  }
  W.active = active;
  return W;
}

function flagsMatch(flags, cond = {}) {
  if (cond.flags && !cond.flags.every(f => flags[f] != null)) return false;
  if (cond.anyFlags && !cond.anyFlags.some(f => flags[f] != null)) return false;
  if (cond.notFlags && cond.notFlags.some(f => flags[f] != null)) return false;
  return true;
}

// Only existing, peaceful, independent AI contacts qualify. Never auto-enlist the player.
function treatyPartner(state, civId) {
  return Object.keys(state.civilizations || {}).filter(id => {
    const c = state.civilizations[id];
    const rel = state.diplomacy?.[pairKey(civId, id)];
    return id !== civId && id !== state.playerCivilizationId && c.alive && !c.isTribe && !c.isPlayer && rel?.status === 'peace' && !rel.overlord;
  }).sort((a, b) => opinionOf(state, civId, b) - opinionOf(state, civId, a) || a.localeCompare(b))[0] || null;
}

// Only real adjacent provinces that pass the ordinary claim rules are eligible.
function borderClaimTarget(state, civId) {
  if (!(state.research?.[civId]?.known || []).includes('code_of_laws') || state.claimForge?.[civId]) return null;
  const candidates = new Set();
  for (const t of Object.values(state.territories || {})) if (t.owner === civId) for (const id of [...(terr(t.id)?.adj || []), ...(terr(t.id)?.sea || [])]) candidates.add(id);
  return [...candidates].sort().find(id => {
    const owner = state.territories?.[id]?.owner;
    const rel = owner && state.diplomacy?.[pairKey(civId, owner)];
    return owner && rel?.status === 'peace' && canForgeClaim(state, civId, id) === true;
  }) || null;
}

function governmentOrder(civId, govId) { return { type: 'set_government', civId, govId }; }
function hasEventColony(state, civId, body) {
  return (state.space?.[civId]?.colonies || []).some(c => c.arriveTurn <= state.turn &&
    (body === 'interstellar' ? SPACE_BODY_BY_ID[c.body]?.interstellar : c.body === body));
}
function futureEventOrder(civId, action) {
  // Only non-hostile production and safety projects may be offered by story cards.
  if (!action || !['fortify_colony','build_megaproject','sponsor_treaty'].includes(action.type)) return null;
  return { ...action, civId };
}
function preparedFutureEventOrder(state,civId,action) {
  const o = futureEventOrder(civId,action);
  if (o?.type === 'fortify_colony') {
    const col = state.space?.[civId]?.colonies?.find(c => c.body === o.bodyId);
    o.expectedDefense = col?.defenseLevel || 0;
  }
  return o;
}
function futureEventCostText(state, civId, action) {
  const o = preparedFutureEventOrder(state,civId,action);
  return o ? Object.entries(orderCost(state,o)).filter(([,v])=>v>0).map(([k,v])=>`${v} ${k}`).join(', ') : '—';
}

// Recruit only from the real realm's eligible candidate pool. Do not manufacture
// legendary identities or bypass the shared active-person cap.
function eventCandidate(state, civId, track) {
  if (!state.talent?.[civId]?.pool?.length || !canGainGreatPerson(state, civId)) return null;
  return listCandidates(state, civId).filter(c => c.track === track && (!c.legendId || !state.recruitedLegendIds?.[c.legendId]))
    .sort((a,b) => Number(b.historical)-Number(a.historical) || b.tier-a.tier || a.serial-b.serial)[0] || null;
}

/** Why a choice cannot be taken right now, or null when it can. */
export function choiceLockReason(state, civId, choice, enforceCosts = false, targetId = state.histEvents?.pending?.[civId]?.targetId) {
  const req = choice?.requires || {};
  const r = state.resources?.[civId] || {};
  if (!flagsMatch(eventFlags(state, civId), req)) return req.lockedNote || 'Needs an earlier decision';
  if (req.minGold && (r.gold || 0) < req.minGold) return `Needs ${req.minGold} gold`;
  if (req.minInfluence && (r.influence || 0) < req.minInfluence) return `Needs ${req.minInfluence} influence`;
  if (req.colony && !hasEventColony(state,civId,req.colony)) return 'Requires an arrived colony at this destination';
  if (req.atWar && !isAtWar(state, civId)) return 'Only while at war';
  if (req.worldConflict && !state.histEvents?.worldConflicts?.active?.some(x => x.participants.includes(civId))) return 'Requires an active multi-nation conflict';
  if (req.atPeace && isAtWar(state, civId)) return 'Only while at peace';
  if (req.buildingWonder && !isBuildingWonder(state, civId)) return 'Needs a wonder under construction';
  if (choice?.friction) { const why = frictionLock(state, civId, choice, targetId); if (why) return why; }
  if (choice?.canal) { const why = canalChoiceLock(state, civId, choice.canal); if (why) return why; }
  if (choice?.diplomacy) {
    const target = state.civilizations?.[targetId];
    const rel = targetId && state.diplomacy?.[pairKey(civId, targetId)];
    if (!target?.alive || target.isTribe || target.isPlayer || targetId === civId || targetId === state.playerCivilizationId || rel?.status !== 'peace' || rel.overlord) return 'Needs a living peaceful partner';
    if (choice.diplomacy.alliance && allianceEligibility(state, targetId, civId) !== true) return 'Your partner is not ready for an alliance';
  }
  if (choice?.futureOrder) {
    const o = preparedFutureEventOrder(state,civId,choice.futureOrder);
    if (!o) return 'Unknown future project';
    const result = validateOrder(o,state,[]);
    if (result !== true) return result;
  }
  if (choice?.recruitTrack) {
    const candidate = eventCandidate(state, civId, choice.recruitTrack);
    if (!candidate) return 'Needs an eligible candidate and an open Great Person slot';
    const cost = recruitCost(state, civId, candidate.serial);
    if ((r.influence || 0) < cost) return `Needs ${cost} influence`;
  }
  if (choice?.government) {
    const result = validateOrder(governmentOrder(civId, choice.government), state, []);
    if (result !== true) return result;
  }
  if (choice?.forgeClaim) {
    const owner = state.territories?.[targetId]?.owner;
    const originalOwner = state.histEvents?.pending?.[civId]?.targetOwner;
    if (!targetId || !owner || (originalOwner && owner !== originalOwner)) return 'The border dispute has changed';
    if (state.diplomacy?.[pairKey(civId, owner)]?.status !== 'peace') return 'Requires a peaceful frontier';
    const result = canForgeClaim(state, civId, targetId);
    if (result !== true) return result;
    const cost = forgeCost(state, civId).influence;
    if ((r.influence || 0) < cost) return `Needs ${cost} influence`;
  }
  if (choice?.grantTech) {
    const tech = TECH_BY_ID[choice.grantTech];
    // Story rewards must use the normal unlock rules and cannot skip an era.
    if (!tech || tech.breakthrough || tech.endgame || tech.repeatable || !canLearn(state, civId, tech.id)) {
      return `Cannot learn ${tech?.name || 'this technology'} yet`;
    }
  }
  // Tree costs cannot be silently reduced to the available balance.
  // Standalone legacy events keep their original penalty semantics.
  if (enforceCosts) {
    for (const key of ['gold', 'food', 'stone', 'influence']) {
      const cost = -(choice?.instant?.[key] || 0);
      if (cost > 0 && (r[key] || 0) < cost) return `Needs ${cost} ${key}`;
    }
  }
  return null;
}

function pendingView(state, civId, ev, chainId, turn, targetId = null) {
  const targetName = state.civilizations?.[targetId]?.displayName || state.cities?.[targetId]?.name || terr(targetId)?.name || 'the other realm';
  return {
    id: ev.id, chainId, turn, ...(targetId ? { targetId, ...(ev.condition === 'claim_border' ? { targetOwner: state.territories?.[targetId]?.owner } : {}) } : {}), title: ev.title, subtitle: ev.subtitle, text: typeof ev.text === 'string' ? fillNation(ev.text, 'partner', targetName) : ev.text,
    ...(ev.tree ? { tree: ev.tree, treeName: ev.treeName, history: ev.history, whatIf: ev.whatIf } : ev.canal || ev.conflict ? { history: ev.history } : {}),
    ...(ev.friction ? { friction: true } : {}),
    choices: ev.choices.map(c0 => {
      const c = c0.friction ? { ...c0, note: frictionNote(state, civId, c0) } : c0;
      const locked = choiceLockReason(state, civId, c, !!ev.tree, targetId);
      return { label: ev.friction ? c.label.replaceAll('{partner}', withArticle(targetName)) : c.label, note: typeof c.note === 'string' ? c.note.replaceAll('{projectCost}', c.futureOrder ? futureEventCostText(state,civId,c.futureOrder) : '—').replace(/\{partner\}/g, () => withArticle(targetName)).replaceAll('{cost}', String(c.government ? (orderCost(state, governmentOrder(civId, c.government)).influence || 0) : c.forgeClaim ? forgeCost(state, civId).influence : c.recruitTrack ? (eventCandidate(state, civId, c.recruitTrack) ? recruitCost(state, civId, eventCandidate(state, civId, c.recruitTrack).serial) : '—') : 0)) : c.note, ...(c.historical ? { historical: true } : {}), ...(locked ? { locked } : {}) };
    }),
  };
}

function rootAllowedByFlags(state, civId, ev) {
  if (!ev.tree) return true;
  const E = state.histEvents;
  if (E.paths?.[civId]?.[ev.tree]) return false; // one opening per tree per realm
  const flags = eventFlags(state, civId);
  if (ev.requiresFlags && !ev.requiresFlags.every(f => flags[f] != null)) return false;
  if (ev.requiresAnyFlags && !ev.requiresAnyFlags.some(f => flags[f] != null)) return false;
  if (ev.blockFlags && ev.blockFlags.some(f => flags[f] != null)) return false;
  return true;
}

/** The realm's path through every event tree it has entered, for the chronicle. */
export function eventTreeChronicle(state, civId) {
  const paths = state.histEvents?.paths?.[civId] || {};
  return Object.entries(paths).map(([treeId, steps]) => ({
    treeId, treeName: EVENT_BY_ID[steps[0]?.eventId]?.treeName || treeId, steps,
    divergences: steps.filter(x => !x.historical && EVENT_BY_ID[x.eventId]?.era !== 'future' && EVENT_BY_ID[x.eventId]?.choices?.some(ch=>ch.historical)).length,
  }));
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
  // Overlapping stories can reward a realm, but cannot indefinitely multiply its economy or armies.
  for (const key of ['attackPct','defensePct','navalPct','goldPct','foodPct','tradePct','researchPct']) {
    if (Object.hasOwn(out,key)) out[key] = Math.max(-50,Math.min(60,out[key]));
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

function hasDividedFaith(state, civId) {
  return Object.values(state.territories || {}).some(t => t.owner === civId && t.faiths && Object.keys(t.faiths).length > 1 && (t.faiths[state.civilizations[civId]?.faith] || 0) < 0.75);
}

function hasSpyExposure(state, civId) {
  return Object.values(state.newsLog || []).some(n => n.kind === 'intelligence' && n.turn >= (state.turn || 0) - 2 && n.civIds?.includes(civId) && /detected|exposed/i.test(n.text || ''));
}

function isInDebt(state, civId) {
  return Number(state.civilizations?.[civId]?.debt?.owed || state.treasury?.[civId]?.debt || 0) > 0
    || Number(state.civilizations?.[civId]?.debt || 0) > 0;
}

function conditionMatches(state, civId, event) {
  const civ = state.civilizations[civId];
  if (event.reqColony && !hasEventColony(state,civId,event.reqColony)) return false;
  if (event.cultureMatch && !event.cultureMatch.test(`${civ.displayName || ''} ${civ.people || ''} ${civ.cultureGroup || ''}`)) return false;
  if (event.condition === 'at_war') return isAtWar(state,civId);
  if (event.condition === 'at_peace') return !isAtWar(state,civId);
  if (event.condition === 'rich') return (state.resources?.[civId]?.gold || 0) >= 220;
  if (event.condition === 'building_wonder') return isBuildingWonder(state,civId);
  if (event.condition === 'world_conflict') return !!state.histEvents?.worldConflicts?.active?.some(x => x.participants.includes(civId));
  if (event.condition === 'claim_border') return !!borderClaimTarget(state, civId);
  if (event.condition === 'treaty_partner') return !!treatyPartner(state, civId);
  if (event.condition === 'stability_low') return (civ.stability ?? 60) < 40;
  if (event.condition === 'faith_divided') return hasDividedFaith(state, civId);
  if (event.condition === 'spy_exposed') return hasSpyExposure(state, civId);
  if (event.condition === 'in_debt') return isInDebt(state, civId);
  return true;
}

/** Check and trigger a contextual historical event for the player on End Turn. */
/** Stories of the Modern Era that would be nonsense in the thirties: the year from which each may be told. */
const EVENT_YEARS = { evt_silicon_breakthrough: 1958, evt_global_summit: 1945, evt_modern_space_race: 1955, evt_modern_energy_shock: 1967, tree_modern_reconstruction: 1945, tree_modern_peace: 1946, tree_h_airlift_start: 1947, tree_h_moonrace_start: 1957, tree_h_vaccines_start: 1945, tree_h_container_start: 1955, tree_h_network_start: 1965, tree_h2_energy_crisis_start: 1967, tree_h2_media_satellite_start: 1962, tree_h2_peace_mission_start: 1948 };
export function advanceHistoricalEvents(state, rng, addNews) {
  const mode = state.settings?.eventsMode || 'Standard';
  if (mode === 'Off' || learningStory(state)) return; // the guided story tells its own events first
  const E = ensureHistEvents(state);
  // Retire corrupt/obsolete pending cards and dead-realm queues, including from old saves.
  for (const [id,pending] of Object.entries(E.pending)) {
    const civ = state.civilizations?.[id], ev = EVENT_BY_ID[pending?.id];
    if (!civ?.alive || !ev || (ev.era && ev.era !== civ.eraId)) delete E.pending[id];
  }
  E.followUps = E.followUps.filter(f => state.civilizations?.[f.civId]?.alive && EVENT_BY_ID[f.eventId]);
  observeWorldConflicts(state, addNews);
  advanceAiHistoricalEvents(state, addNews);
  advanceFriction(state, addNews);
  advanceConflicts(state, addNews);
  const pid = state.playerCivilizationId;
  const civ = state.civilizations[pid];
  if (!civ?.alive) return;
  if (E.eraEntry[pid]?.era !== civ.eraId) E.eraEntry[pid] = { era: civ.eraId, turn: state.turn };
  E.turningPoints[pid] ??= {};
  // Restore the slot from saved paths when loading an older save.
  for (const steps of Object.values(E.paths[pid] || {})) {
    const root = EVENT_BY_ID[steps[0]?.eventId];
    if (root?.tree && !root.chainOnly) E.turningPoints[pid][root.era] ??= steps[0].turn;
  }
  advanceFollowUps(state, pid, addNews);

  // Prune expired modifiers
  for (const [cid, list] of Object.entries(E.activeMods)) {
    const active = (list || []).filter(m => m.until > state.turn);
    if (active.length !== (list || []).length) invalidateMods(cid);
    E.activeMods[cid] = active;
  }

  // Don't stack multiple pending events for the player
  if (E.pending[pid]) {
    const pending = E.pending[pid];
    const ev = EVENT_BY_ID[pending.id];
    if (ev?.tree) E.pending[pid] = { ...pendingView(state, pid, ev, pending.chainId, pending.turn, pending.targetId), ...(pending.targetOwner ? { targetOwner: pending.targetOwner } : {}) };
    return;
  }

  const cooldown = mode === 'Rich' ? 5 : 9;
  const last = E.lastTurn[pid] ?? -99;
  const slotDue = E.turningPoints[pid][civ.eraId] == null && state.turn - E.eraEntry[pid].turn >= 8;
  const chance = mode === 'Rich' ? 0.45 : 0.28;
  const ordinaryRoll = state.turn >= 3 && state.turn - last >= cooldown && rng() <= chance;
  if (!slotDue && !ordinaryRoll) return;

  const known = state.research[pid]?.known || [];

  let candidates = HISTORICAL_EVENTS.filter(ev => {
    if (E.seen.includes(ev.id)) return false;
    if (EVENT_YEARS[ev.id] && state.calendar && toSigned(state.calendar) < EVENT_YEARS[ev.id]) return false;
    if (ev.era && ev.era !== civ.eraId) return false;
    if ((ev.fromEra && ERA_BY_ID[civ.eraId].index < ERA_BY_ID[ev.fromEra].index) || (ev.toEra && ERA_BY_ID[civ.eraId].index > ERA_BY_ID[ev.toEra].index)) return false;
    if (ev.minTurn && state.turn < ev.minTurn) return false;
    if (ev.reqTech && !known.includes(ev.reqTech)) return false;
    if (!conditionMatches(state, pid, ev)) return false;
    if (ev.chainOnly) return false;
    if (!rootAllowedByFlags(state, pid, ev)) return false;
    return true;
  });

  if (slotDue) {
    const turningPoints = candidates.filter(ev => ev.tree);
    if (turningPoints.length) candidates = turningPoints;
    else if (!ordinaryRoll) return;
  }
  if (!candidates.length) return;
  // Turning-point trees carry a higher weight so each era's big "what if?" reliably appears.
  const total = candidates.reduce((n, ev) => n + (ev.weight || 1), 0);
  let roll = rng() * total, pick = candidates[candidates.length - 1];
  for (const ev of candidates) { roll -= ev.weight || 1; if (roll < 0) { pick = ev; break; } }
  E.pending[pid] = pendingView(state, pid, pick, pick.id, state.turn + 1, pick.condition === 'treaty_partner' ? treatyPartner(state, pid) : pick.condition === 'claim_border' ? borderClaimTarget(state, pid) : null);
  E.lastTurn[pid] = state.turn;
  if (addNews) addNews({ kind: 'event', text: `Historical Event: ${pick.title} — ${pick.subtitle}.`, civIds: [pid], importance: 2, eventId: pick.id, eventTitle: pick.title, eventSubtitle: pick.subtitle, eventStage: 'triggered' });
}

// Quarrels between nations use the same cards and the same bookkeeping as every other event (sim/friction.js).
const present = (state, civId, eventId, targetId, words = {}) => {
  const E = ensureHistEvents(state), ev = EVENT_BY_ID[eventId], view = pendingView(state, civId, ev, eventId, state.turn, targetId), name = state.civilizations?.[targetId]?.displayName || 'the other nation';
  const fill = x => typeof x === 'string' ? fillNation(fillNation(x, 'partner', name).replaceAll('{matter}', words.matter || ''), 'other', words.other || '') : x;
  E.pending[civId] = { ...view, ...(words.otherId ? { otherId: words.otherId } : {}), title: words.title || view.title, text: fill(words.text || view.text), subtitle: fill(view.subtitle), choices: view.choices.map(c => ({ ...c, label: fill(c.label), note: fill(c.note) })) }; E.lastTurn[civId] = state.turn;
};
export const registerFrictionActions = api => { registerFriction({ ...api, present, resolve: applyEventChoice, spread: spreadConflict }); registerConflicts({ ...api, present, resolve: applyEventChoice }); };

export function validateEventChoice(state, civId, eventId, choiceIdx) {
  if (!state.civilizations?.[civId]?.alive) return 'Your civilization is no longer active';
  const pend = state.histEvents?.pending?.[civId];
  if (!pend || pend.id !== eventId) return 'No matching active event';
  const ev = EVENT_BY_ID[eventId];
  if (!ev || !Number.isInteger(choiceIdx) || !ev.choices[choiceIdx]) return 'Invalid choice';
  const locked = choiceLockReason(state, civId, ev.choices[choiceIdx], !!ev.tree);
  if (locked) return locked;
  return true;
}

export function applyEventChoice(state, civId, eventId, choiceIdx, addNews) {
  if (validateEventChoice(state, civId, eventId, choiceIdx) !== true) return false;
  const E = ensureHistEvents(state);
  const ev = EVENT_BY_ID[eventId];
  const ch = ev?.choices?.[choiceIdx];
  if (!ev || !ch) return false;
  const pend = E.pending[civId];
  const r = state.resources[civId];
  const civ = state.civilizations[civId];
  const inst = ch.instant || {};
  if (ch.recruitTrack) {
    const candidate = eventCandidate(state, civId, ch.recruitTrack);
    if (!candidate) return false;
    const cost = recruitCost(state, civId, candidate.serial);
    const person = recruitCandidate(state, civId, candidate.serial);
    if (!person) return false;
    pay(state, civId, { influence: cost });
    addNews?.({ kind: 'greatperson', text: `${person.name} enters the service of ${civ.displayName}.`, civIds: [civId], importance: 2, public: true });
  }
  if (r) {
    if (inst.gold) r.gold = Math.max(0, (r.gold || 0) + inst.gold);
    if (inst.food) r.food = Math.max(0, (r.food || 0) + inst.food);
    if (inst.stone) r.stone = Math.max(0, (r.stone || 0) + inst.stone);
    if (inst.influence) r.influence = Math.max(0, (r.influence || 0) + inst.influence);
  }
  if (inst.stability && civ) {
    civ.eventStability = Math.max(-25, Math.min(25, (civ.eventStability || 0) + inst.stability));
  }
  if (ch.friction) applyFriction(state, civId, ch.friction.on === 'other' ? pend.otherId : pend.targetId, ev, ch, addNews);
  if (ch.road) applyRoad(state, civId, pend.targetId, ch.road, addNews);
  if (ch.canal) applyCanalChoice(state, civId, ch.canal, addNews);
  if (ch.grantTech) learnTech(state, civId, ch.grantTech, addNews);
  if (ch.government) applyOrder(state, governmentOrder(civId, ch.government), { news: addNews || (() => {}) });
  if (ch.futureOrder) applyOrder(state, preparedFutureEventOrder(state,civId,ch.futureOrder), { news: addNews || (() => {}) });
  if (ch.forgeClaim) {
    pay(state, civId, forgeCost(state, civId));
    startForge(state, civId, pend.targetId, addNews);
  }
  if (ch.diplomacy) {
    const target = pend.targetId;
    const rel = state.diplomacy[pairKey(civId, target)];
    if (ch.diplomacy.opinion) mutualOpinion(state, civId, target, 'agreement', ch.diplomacy.opinion);
    if (ch.diplomacy.alliance) {
      rel.status = 'alliance'; rel.since = state.turn;
      addNews?.({ kind: 'diplomacy', text: `${civ.displayName} and ${state.civilizations[target].displayName} form an alliance.`, civIds: [civId, target], importance: 2, public: true });
    }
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
  if (ch.setFlags?.length) {
    const flags = (E.flags[civId] ??= {});
    for (const f of ch.setFlags) flags[f] = state.turn;
  }
  invalidateMods(civId);
  if (ev.tree) {
    if (!ev.chainOnly) (E.turningPoints[civId] ??= {})[ev.era] ??= state.turn;
    const paths = (E.paths[civId] ??= {});
    (paths[ev.tree] ??= []).push({ eventId: ev.id, title: ev.title, choice: ch.label, historical: !!ch.historical, turn: state.turn });
  }
  // First branch whose flag condition matches wins; otherwise the plain `next`.
  const flagsNow = eventFlags(state, civId);
  const branch = (ch.branches || []).find(b => flagsMatch(flagsNow, b.if));
  const nextId = branch?.next ?? ch.next;
  if (nextId) {
    const next = EVENT_BY_ID[nextId];
    if (next) {
      E.followUps ??= [];
      E.followUps.push({ civId, eventId: next.id, dueTurn: state.turn + ((branch?.delay ?? ch.delay) || 1), chainId: pend.chainId || eventId, ...(pend.targetId ? { targetId: pend.targetId } : {}) });
    }
  }
  // AI realms keep their own stories; only the player's choices retire an event from the shared pool.
  // States without a recorded player id (older saves and fixtures) keep the original behaviour.
  const playerChoice = !state.playerCivilizationId || civId === state.playerCivilizationId;
  if (playerChoice && !ev.repeats && !E.seen.includes(ev.id)) E.seen.push(ev.id);
  delete E.pending[civId];
  if (addNews && civ) {
    const turnTag = ev.tree && ev.era !== 'future' && ev.choices.some(c=>c.historical) ? (ch.historical ? ' History holds its course.' : ' History takes a different turn.') : '';
    addNews({ kind: 'event', text: `${civ.displayName} chose "${pend.choices?.[choiceIdx]?.label || ch.label}" during ${ev.title}.${turnTag}`, civIds: [civId], importance: 1, ...(civId !== state.playerCivilizationId ? { public: true } : {}), eventId: ev.id, eventTitle: ev.title, eventSubtitle: ev.subtitle, eventStage: 'resolved', eventChoice: pend.choices?.[choiceIdx]?.label || ch.label, ...(ev.tree ? { eventTree: ev.tree, historical: !!ch.historical } : {}) });
  }
  return true;
}

function advanceFollowUps(state, civId, addNews) {
  const E = ensureHistEvents(state);
  // Only the earliest due follow-up is delivered; later ones (or all of them while another event is
  // pending) stay queued instead of being discarded, so a chain is never silently cut short.
  if (E.pending[civId]) return;
  const list = E.followUps || [];
  let idx=-1;
  for(let i=0;i<list.length;i++){const f=list[i];if(f.civId===civId&&f.dueTurn<=state.turn&&(idx<0||f.dueTurn<list[idx].dueTurn))idx=i;}
  if (idx < 0) return;
  const [f] = list.splice(idx, 1);
  const ev = EVENT_BY_ID[f.eventId];
  if (!ev || ev.conflict && !conflictCardFits(state, civId, ev, f.targetId)) return;
  // Do not replay a previous era's story after advancement. Explicitly later-era nodes wait.
  if (ev.era && ev.era !== state.civilizations[civId]?.eraId) {
    const eraOrder = ['ancient','bronze','iron','medieval','renaissance','industrial','modern','future'];
    if (eraOrder.indexOf(ev.era) > eraOrder.indexOf(state.civilizations[civId]?.eraId)) {
      E.followUps.push({...f,dueTurn:state.turn+1});
    } else {
      addNews?.({kind:'event',text:`The story of ${ev.treeName || ev.title} has ended as the realm enters a new era.`,civIds:[civId],importance:1});
    }
    return;
  }
  E.pending[civId] = pendingView(state, civId, ev, f.chainId, state.turn, f.targetId);
  E.lastTurn[civId]=state.turn;
  addNews?.({kind:'event',text:`Historical Event: ${ev.title} — ${ev.subtitle}.`,civIds:[civId],importance:2,eventId:ev.id,eventTitle:ev.title,eventSubtitle:ev.subtitle,eventStage:'triggered'});
}

/** Realm-local trees only. Deterministic staggered schedule, at most one new AI tree per turn.
 * Global war and space narratives remain player-only until shared world participants exist. */
function advanceAiHistoricalEvents(state, addNews) {
  const E = ensureHistEvents(state);
  const ids = Object.keys(state.civilizations || {}).sort().filter(id => {
    const c = state.civilizations[id];
    return id !== state.playerCivilizationId && c.alive && !c.isPlayer && !c.isTribe && state.resources?.[id];
  });
  for (const id of ids) {
    advanceFollowUps(state, id, addNews);
    const pending = E.pending[id];
    if (!pending) continue;
    const ev = EVENT_BY_ID[pending.id];
    if (ev?.conflict) { answerConflictCard(state, id); continue; }
    if (!ev?.aiLocal) continue;
    const civ = state.civilizations[id];
    const affordable = ev.choices.map((ch, i) => ({ ch, i })).filter(({ ch }) => !choiceLockReason(state, id, ch, true));
    // Prefer survival in unstable states, otherwise the realm's existing archetype.
    const score = ch => {
      const effects = ch.mod?.effects || {};
      const inst = ch.instant || {};
      const arch = civ.aiArchetype;
      return (inst.stability || 0) * ((civ.stability ?? 60) < 40 ? 4 : 1)
        + (inst.gold || 0) / 15 + (inst.influence || 0) / 12
        + (effects.researchPct || 0) * (arch === 'scientific' ? 1.5 : 0.4)
        + (effects.tradePct || 0) * (arch === 'economic' ? 1.4 : 0.4)
        + (effects.attackPct || 0) * (arch === 'militaristic' ? 1.2 : 0.3)
        + (ch.grantTech ? (arch === 'scientific' ? 30 : 12) : 0)
        + (ch.recruitTrack ? 18 : 0)
        + (ch.diplomacy?.alliance ? (arch === 'diplomatic' ? 40 : 8) : 0);
    };
    affordable.sort((a,b) => score(b.ch)-score(a.ch) || a.i-b.i);
    if (affordable.length) applyEventChoice(state, id, ev.id, affordable[0].i, addNews);
  }
  if (!ids.length || state.turn < 12 || state.turn % 4 !== 0) return;
  const id = ids[Math.floor(state.turn / 4) % ids.length];
  if (E.pending[id] || E.followUps.some(f => f.civId === id) || state.turn - (E.lastTurn[id] ?? -99) < 20) return;
  const civ = state.civilizations[id];
  const known = state.research?.[id]?.known || [];
  const roots = HISTORICAL_EVENTS.filter(ev => ev.aiLocal && !ev.chainOnly && ev.era === civ.eraId
    && (!ev.minTurn || state.turn >= ev.minTurn) && (!ev.reqTech || known.includes(ev.reqTech))
    && conditionMatches(state,id,ev) && rootAllowedByFlags(state,id,ev));
  if (!roots.length) return;
  // Rotate the eligible pool deterministically instead of always picking the first catalog entry.
  const roll = [...id].reduce((n,ch)=>((n*31+ch.charCodeAt(0))>>>0),state.turn>>>0);
  const root = roots[roll % roots.length];
  E.pending[id] = pendingView(state,id,root,root.id,state.turn,root.condition === 'treaty_partner' ? treatyPartner(state,id) : null);
  E.lastTurn[id] = state.turn;
}
