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
  if (!Array.isArray(state.histEvents.followUps)) state.histEvents.followUps = [];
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
  if (event.condition === 'stability_low') return (civ.stability ?? 60) < 40;
  if (event.condition === 'faith_divided') return hasDividedFaith(state, civId);
  if (event.condition === 'spy_exposed') return hasSpyExposure(state, civId);
  if (event.condition === 'in_debt') return isInDebt(state, civId);
  return true;
}

/** Check and trigger a contextual historical event for the player on End Turn. */
export function advanceHistoricalEvents(state, rng, addNews) {
  const mode = state.settings?.eventsMode || 'Standard';
  if (mode === 'Off') return;
  const E = ensureHistEvents(state);
  const pid = state.playerCivilizationId;
  const civ = state.civilizations[pid];
  if (!civ?.alive) return;
  advanceFollowUps(state, pid, addNews);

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
    if (!conditionMatches(state, pid, ev)) return false;
    if (ev.chainOnly) return false;
    return true;
  });

  if (!candidates.length) return;
  const pick = candidates[Math.floor(rng() * candidates.length)];
  E.pending[pid] = {
    id: pick.id,
    chainId: pick.id,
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
  const pend = E.pending[civId];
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
  if (ch.next) {
    const next = EVENT_BY_ID[ch.next];
    if (next) {
      E.followUps ??= [];
      E.followUps.push({ civId, eventId: next.id, dueTurn: state.turn + (ch.delay || 1), chainId: pend.chainId || eventId });
    }
  }
  if (!E.seen.includes(ev.id)) E.seen.push(ev.id);
  delete E.pending[civId];
  if (addNews && civ) {
    addNews({ kind: 'event', text: `${civ.displayName} chose "${ch.label}" during ${ev.title}.`, civIds: [civId], importance: 1, eventId: ev.id, eventTitle: ev.title, eventSubtitle: ev.subtitle, eventStage: 'resolved', eventChoice: ch.label });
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
  if (!ev) return;
  E.pending[civId] = { id: ev.id, chainId: f.chainId, turn: state.turn, title: ev.title, subtitle: ev.subtitle, text: ev.text, choices: ev.choices.map(c => ({ label: c.label, note: c.note })) };
  E.lastTurn[civId]=state.turn;
  addNews?.({kind:'event',text:`Historical Event: ${ev.title} — ${ev.subtitle}.`,civIds:[civId],importance:2,eventId:ev.id,eventTitle:ev.title,eventSubtitle:ev.subtitle,eventStage:'triggered'});
}
