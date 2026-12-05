/**
 * Honor of Empires — Build 2.0 Multi-Path Victory Conditions & Campaign Legacy Hall.
 * Review fixes: victory is checked in the turn pipeline for every nation (applyVictoryCheck), a rival's win ends
 * the player's campaign, Wonder & Legacy needs the Industrial era, and surviving the Extinction Event is Ascension.
 */
import { ERA_BY_ID } from '../data/rules.js';
import { SPACE } from '../data/future.js';
import { legacyScoreForCiv } from './legacy_score.js';

/** Wonder & Legacy cannot be won before this era (index 5 = Industrial). */
export const LEGACY_MIN_ERA = 5;
/** Calibrated against 3 seeded 8-era campaigns (low AI density, 80 turns each). */
export const LEGACY_SCORE_TARGET = 2500;
/** Build 1.1 (P0-1): Wonder & Legacy and World Hegemony wait until the median nation reaches this era (6 = Modern),
 *  so a runaway leader cannot end the campaign while the world is still medieval. */
export const WORLD_MIN_ERA = 6;
/** Galactic Hegemony is a race: once a nation has its colonies and megaproject, the world gets this many turns to stop it. */
export const EXODUS_COUNTDOWN = 20;
/** Holding any of these lets a rival at war with the launching nation stall the countdown (strike the launch). */
export const EXODUS_COUNTER_TECHS = ['orbital_bombardment', 'orbital_battlestations', 'void_dreadnoughts'];

export const VICTORY_PATHS = [
  { id: 'ascension',  name: 'Ascension',           icon: '✦', desc: 'Survive the Extinction Event through colonies beyond Earth.' },
  { id: 'domination', name: 'Imperial Domination', icon: '⚔', desc: 'Control 30% of all inhabited territories (or stand as the sole Great Power).' },
  { id: 'exodus',     name: 'Galactic Hegemony',   icon: '🚀', desc: 'Establish 3+ off-world Space Colonies and complete 1 Future Megaproject, then survive a 20-turn public launch countdown. Rivals stall it by taking your capital or striking you with orbital weapons.' },
  { id: 'cultural',   name: 'Wonder & Legacy',     icon: '★', desc: 'Build 5+ World Wonders and reach 2,500+ Legacy score, in the Industrial era or later, once the world has reached the Modern era.' },
  { id: 'diplomatic', name: 'World Hegemony',      icon: '🕊', desc: 'Ally or vassalize 45%+ of living nations while holding 120+ Influence, once the world has reached the Modern era.' },
];

export function evaluateVictoryProgress(state, civId, _cache = null) {
  const civ = state.civilizations?.[civId];
  if (!civ || !civ.alive) return { paths: [], achieved: null };

  let owned, inhabited, rivalsAlive;
  if (_cache) {
    owned = _cache.ownedByCiv.get(civId) || 0;
    inhabited = _cache.inhabited;
    rivalsAlive = _cache.livingNonTribeCount - (civ.isTribe ? 0 : 1);
  } else {
    const allTerrs = Object.values(state.territories || {});
    owned = allTerrs.filter(t => t.owner === civId).length;
    inhabited = Math.max(1, allTerrs.filter(t => t.owner).length);
    rivalsAlive = Object.values(state.civilizations || {}).filter(c => c.alive && !c.isTribe && c.id !== civId).length;
  }
  const domPct = Math.round((owned / inhabited) * 100);

  const sp = state.space?.[civId] || { colonies: [], done: [] };
  const activeColonies = (sp.colonies || []).filter(c => (c.arriveTurn || 0) <= (state.turn || 0)).length;
  const megas = (sp.done || []).length;

  const builtWonders = _cache ? (_cache.wondersByCiv.get(civId) || 0) : Object.values(state.wonders?.built || {}).filter(w => w.owner === civId).length;
  const histWins = _cache ? (_cache.histWinsByCiv.get(civId) || 0) : (state.historicBattles || []).filter(b => b.winnerId === civId).length;
  const legacy = legacyScoreForCiv(state, civId).score;

  const living = _cache ? _cache.livingNonTribe.filter(c => c.id !== civId) : Object.values(state.civilizations || {}).filter(c => c.alive && !c.isTribe && c.id !== civId);
  let partners = 0;
  for (const o of living) {
    const rel = state.diplomacy?.[[civId, o.id].sort().join('|')];
    if (rel && (rel.status === 'alliance' || rel.overlord === civId)) partners++;
  }
  const dipPct = living.length ? Math.round((partners / living.length) * 100) : 100;
  const inf = Math.round(state.resources?.[civId]?.influence || 0);

  const eraIdx = ERA_BY_ID[civ.eraId]?.index ?? 0;
  const worldEra = _cache ? _cache.medianEra : medianEraOf(state);
  const worldOk = worldEra >= WORLD_MIN_ERA;
  const countdown = state.exodusCountdown?.[civId];
  const legacyEraOk = eraIdx >= LEGACY_MIN_ERA;
  const survivedExtinction = !!state.doomsday?.extinct && (sp.colonies || []).some(c => (c.arriveTurn || 0) <= (state.turn || 0) && SPACE.survivesExtinction(c.body));

  const paths = [
    {
      id: 'ascension',
      name: 'Ascension',
      icon: '✦',
      pct: survivedExtinction ? 100 : 0,
      detail: survivedExtinction ? 'Survived the Extinction Event among the stars' : 'Survive the Extinction Event with a colony beyond Earth',
      won: survivedExtinction,
    },
    {
      id: 'domination',
      name: 'Imperial Domination',
      icon: '⚔',
      pct: rivalsAlive === 0 && state.turn > 5 ? 100 : Math.min(100, Math.round((domPct / 30) * 100)),
      detail: `${owned} provinces (${domPct}% / 30% goal)`,
      won: (state.turn > 5 && (domPct >= 30 || rivalsAlive === 0)),
    },
    {
      id: 'exodus',
      name: 'Galactic Hegemony',
      icon: '🚀',
      pct: countdown ? 99 : Math.min(98, Math.round(((Math.min(3, activeColonies) / 3) * 60) + (Math.min(1, megas) * 40))),
      detail: `${activeColonies}/3 off-world colonies · ${megas}/1 megaproject${countdown ? ` · LAUNCH IN ${Math.max(0, countdown.at - (state.turn || 0))} TURNS${countdown.stalled ? ' (stalled: under attack)' : ''}` : ''}`,
      ready: activeColonies >= 3 && megas >= 1,
      won: !!countdown && activeColonies >= 3 && megas >= 1 && (state.turn || 0) >= countdown.at,
    },
    {
      id: 'cultural',
      name: 'Wonder & Legacy',
      icon: '★',
      pct: Math.min(legacyEraOk && worldOk ? 100 : 99, Math.round(((Math.min(5, builtWonders) / 5) * 50) + ((Math.min(LEGACY_SCORE_TARGET, legacy) / LEGACY_SCORE_TARGET) * 50))),
      detail: `${builtWonders}/5 World Wonders · ${legacy}/${LEGACY_SCORE_TARGET} Legacy${legacyEraOk ? '' : ' · needs the Industrial era'}${worldOk ? '' : ' · the world must reach the Modern era'}`,
      won: legacyEraOk && worldOk && builtWonders >= 5 && legacy >= LEGACY_SCORE_TARGET,
    },
    {
      id: 'diplomatic',
      name: 'World Hegemony',
      icon: '🕊',
      pct: Math.min(100, Math.round(((Math.min(45, dipPct) / 45) * 70) + ((Math.min(120, inf) / 120) * 30))),
      detail: `${dipPct}%/45% allies & vassals · ${inf}/120 Influence${worldOk ? '' : ' · the world must reach the Modern era'}`,
      won: worldOk && state.turn > 10 && dipPct >= 45 && inf >= 120,
    },
  ];

  const achieved = paths.find(p => p.won) || null;
  const grade = legacy >= 900 ? 'S' : legacy >= 550 ? 'A' : legacy >= 250 ? 'B' : 'C';
  return { paths, achieved, legacy, grade, owned, builtWonders };
}

/** The first nation to meet a victory condition this turn: the player is checked first, then rivals in id order. */
export function findVictor(state) {
  const pid = state.playerCivilizationId;
  const ids = Object.values(state.civilizations || {}).filter(c => c.alive && !c.isTribe).map(c => c.id)
    .sort((a, b) => (a === pid ? -1 : b === pid ? 1 : a.localeCompare(b)));
  const _cache = victoryCache(state);
  for (const id of ids) {
    const v = evaluateVictoryProgress(state, id, _cache);
    if (v.achieved) return { civId: id, pathId: v.achieved.id, pathName: v.achieved.name };
  }
  return null;
}

/** Single-pass lookups shared by every nation's victory evaluation this turn. */
export function victoryCache(state) {
  const ownedByCiv = new Map();
  let inhabited = 0;
  for (const t of Object.values(state.territories || {})) {
    if (t.owner) { inhabited++; ownedByCiv.set(t.owner, (ownedByCiv.get(t.owner) || 0) + 1); }
  }
  const livingNonTribe = Object.values(state.civilizations || {}).filter(c => c.alive && !c.isTribe);
  const wondersByCiv = new Map();
  for (const w of Object.values(state.wonders?.built || {})) {
    if (w?.owner) wondersByCiv.set(w.owner, (wondersByCiv.get(w.owner) || 0) + 1);
  }
  const histWinsByCiv = new Map();
  for (const b of (state.historicBattles || [])) {
    if (b?.winnerId) histWinsByCiv.set(b.winnerId, (histWinsByCiv.get(b.winnerId) || 0) + 1);
  }
  return { medianEra: medianEraOf(state), ownedByCiv, inhabited: Math.max(1, inhabited), livingNonTribe, livingNonTribeCount: livingNonTribe.length, wondersByCiv, histWinsByCiv };
}

/** How close every nation is to winning: its best path (ascension aside, which is not a race) and that path's %. */
const _raceFrozen = new WeakMap();
export function victoryRace(state) {
  if (Object.isFrozen(state) && _raceFrozen.has(state)) return _raceFrozen.get(state);
  const cache = victoryCache(state); const out = new Map();
  for (const c of cache.livingNonTribe) {
    const v = evaluateVictoryProgress(state, c.id, cache);
    const best = v.paths.filter(p => p.id !== 'ascension').sort((a, b) => b.pct - a.pct)[0];
    out.set(c.id, { pct: best?.pct ?? 0, path: best?.id ?? null, paths: v.paths });
  }
  if (Object.isFrozen(state)) _raceFrozen.set(state, out);
  return out;
}

/** Turn pipeline hook: record the first victory once. The player's own win is 'victory'; a rival's win is a loss. */
/** Era index of the median living nation (tribes excluded). */
export function medianEraOf(state) {
  const idx = Object.values(state.civilizations || {}).filter(c => c.alive && !c.isTribe).map(c => ERA_BY_ID[c.eraId]?.index ?? 0).sort((a, b) => a - b);
  return idx.length ? idx[idx.length >> 1] : 0;
}

/** The Galactic Hegemony race: start, stall or cancel each nation's launch countdown, and warn the world. */
export function advanceExodusCountdowns(state, newsFn) {
  state.exodusCountdown ??= {};
  const _cache = victoryCache(state);
  for (const civ of _cache.livingNonTribe) {
    const v = evaluateVictoryProgress(state, civ.id, _cache);
    const ready = v.paths.find(p => p.id === 'exodus')?.ready;
    const cd = state.exodusCountdown[civ.id];
    if (!ready) { if (cd) { delete state.exodusCountdown[civ.id]; newsFn?.({ kind: 'victory', text: `${civ.displayName}'s launch to the stars is broken off.`, civIds: [civ.id], importance: 3, public: true }); } continue; }
    if (!cd) {
      state.exodusCountdown[civ.id] = { at: (state.turn || 0) + EXODUS_COUNTDOWN, started: state.turn || 0 };
      newsFn?.({ kind: 'victory', text: `${civ.displayName} begin${civ.isPlayer ? '' : 's'} the final launch to the stars: Galactic Hegemony in ${EXODUS_COUNTDOWN} turns unless the launch is stopped. Break their colonies or megaproject, or strike them with orbital weapons while at war.`, civIds: Object.keys(state.civilizations), importance: 3, public: true });
      continue;
    }
    // rivals at war with the launching nation who hold an orbital counter-weapon stall the clock a turn
    const stalled = Object.entries(state.diplomacy || {}).some(([k, r]) => r.status === 'war' && k.split('|').includes(civ.id)
      && EXODUS_COUNTER_TECHS.some(t => state.research?.[k.split('|').find(x => x !== civ.id)]?.known?.includes(t)));
    const capitalLost = civ.capitalId && state.territories?.[civ.capitalId]?.owner !== civ.id;
    cd.stalled = stalled || capitalLost;
    if (cd.stalled) cd.at += 1;
  }
}

export function applyVictoryCheck(state, newsFn) {
  if (state.campaignRetired) return null;
  if (state.victoryRecord || state.victoryStatus?.outcome !== 'undetermined') return null;
  advanceExodusCountdowns(state, newsFn);
  const w = findVictor(state);
  if (!w) return null;
  const turn = (state.turn || 0) + 1;
  const pid = state.playerCivilizationId;
  state.victoryRecord = { ...w, turn };
  state.victoryStatus = { outcome: w.civId === pid ? 'victory' : 'rival_victory', path: w.pathId, civId: w.civId, turn };
  const civ = state.civilizations[w.civId];
  newsFn?.({ kind: 'victory', text: `${civ.displayName} achieve${w.civId === pid ? '' : 's'} victory: ${w.pathName}.`, civIds: [w.civId], importance: 3 });
  return state.victoryRecord;
}
