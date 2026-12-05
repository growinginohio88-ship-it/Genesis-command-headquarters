/**
 * Honor of Empires — Build 2.0 Multi-Path Victory Conditions & Campaign Legacy Hall.
 * Review fixes: victory is checked in the turn pipeline for every nation (applyVictoryCheck), a rival's win ends
 * the player's campaign, Wonder & Legacy needs the Industrial era, and surviving the Extinction Event is Ascension.
 */
import { ERA_BY_ID } from '../data/rules.js';
import { SPACE } from '../data/future.js';
import { legacyScoreForCiv } from './legacy_score.js';
import { medianEraOf } from './util.js';

/** Victory timing (P0-1, 5 Dec 2026). Seeded 1.1 campaigns ended between turns 361 and 647, often while most of the world
 *  was still in the Iron to Renaissance eras. Peaceful victories now wait for the world, not just the winner, to reach
 *  the late game, so a campaign runs into the Modern and Future eras. */
/** Wonder & Legacy: the winner must be in this era or later (index 6 = Modern)… */
export const LEGACY_MIN_ERA = 6;
/** …and the world's median nation in this one (index 5 = Industrial). */
export const LEGACY_WORLD_MIN_ERA = 5;
/** Legacy score needed; the winner must also hold the highest Legacy score of any living nation. */
export const LEGACY_SCORE_TARGET = 2500;
/** World Hegemony needs the world's median nation in the Renaissance (index 4) or later. */
export const DIPLOMATIC_WORLD_MIN_ERA = 4;
/** Galactic Hegemony: off-world colonies and completed megaprojects needed (the Future era runs longer). */
export const EXODUS_COLONIES = 5, EXODUS_MEGAPROJECTS = 3;

export const VICTORY_PATHS = [
  { id: 'ascension',  name: 'Ascension',           icon: '✦', desc: 'Survive the Extinction Event through colonies beyond Earth.' },
  { id: 'domination', name: 'Imperial Domination', icon: '⚔', desc: 'Control 30% of all inhabited territories (or stand as the sole Great Power).' },
  { id: 'exodus',     name: 'Galactic Hegemony',   icon: '🚀', desc: 'Establish 5+ off-world Space Colonies and complete 3 Future Megaprojects.' },
  { id: 'cultural',   name: 'Wonder & Legacy',     icon: '★', desc: 'Build 5+ World Wonders and lead the world with 2,500+ Legacy, in the Modern era once most of the world is Industrial.' },
  { id: 'diplomatic', name: 'World Hegemony',      icon: '🕊', desc: 'Ally or vassalize 45%+ of living nations while holding 120+ Influence, once most of the world reaches the Renaissance.' },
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
  const worldEraIdx = _cache ? _cache.worldEraIdx : (ERA_BY_ID[medianEraOf(state)]?.index ?? 0);
  const legacyEraOk = eraIdx >= LEGACY_MIN_ERA && worldEraIdx >= LEGACY_WORLD_MIN_ERA;
  const diplomaticEraOk = worldEraIdx >= DIPLOMATIC_WORLD_MIN_ERA;
  // the Legacy leader: computed only when the rest of the Wonder & Legacy test already holds (it scores every nation)
  const leadsLegacy = () => {
    if (_cache) { _cache.legacyBest ??= Math.max(0, ..._cache.livingNonTribe.map(c => legacyScoreForCiv(state, c.id).score)); return legacy >= _cache.legacyBest; }
    return living.every(o => legacyScoreForCiv(state, o.id).score <= legacy);
  };
  const legacyWon = legacyEraOk && builtWonders >= 5 && legacy >= LEGACY_SCORE_TARGET && leadsLegacy();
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
      pct: Math.min(100, Math.round(((Math.min(EXODUS_COLONIES, activeColonies) / EXODUS_COLONIES) * 60) + ((Math.min(EXODUS_MEGAPROJECTS, megas) / EXODUS_MEGAPROJECTS) * 40))),
      detail: `${activeColonies}/${EXODUS_COLONIES} off-world colonies · ${megas}/${EXODUS_MEGAPROJECTS} megaprojects`,
      won: activeColonies >= EXODUS_COLONIES && megas >= EXODUS_MEGAPROJECTS,
    },
    {
      id: 'cultural',
      name: 'Wonder & Legacy',
      icon: '★',
      pct: Math.min(legacyEraOk ? 100 : 99, Math.round(((Math.min(5, builtWonders) / 5) * 50) + ((Math.min(LEGACY_SCORE_TARGET, legacy) / LEGACY_SCORE_TARGET) * 50))),
      detail: `${builtWonders}/5 World Wonders · ${legacy}/${LEGACY_SCORE_TARGET} Legacy${legacyEraOk ? ' · must lead the world in Legacy' : ' · needs the Modern era, with most of the world Industrial'}`,
      won: legacyWon,
    },
    {
      id: 'diplomatic',
      name: 'World Hegemony',
      icon: '🕊',
      pct: Math.min(diplomaticEraOk ? 100 : 99, Math.round(((Math.min(45, dipPct) / 45) * 70) + ((Math.min(120, inf) / 120) * 30))),
      detail: `${dipPct}%/45% allies & vassals · ${inf}/120 Influence${diplomaticEraOk ? '' : ' · needs most of the world in the Renaissance'}`,
      won: diplomaticEraOk && state.turn > 10 && dipPct >= 45 && inf >= 120,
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
  const worldEraIdx = ERA_BY_ID[medianEraOf(state)]?.index ?? 0;
  return { ownedByCiv, inhabited: Math.max(1, inhabited), livingNonTribe, livingNonTribeCount: livingNonTribe.length, wondersByCiv, histWinsByCiv, worldEraIdx, legacyBest: null };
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
export function applyVictoryCheck(state, newsFn) {
  if (state.campaignRetired) return null;
  if (state.victoryRecord || state.victoryStatus?.outcome !== 'undetermined') return null;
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
