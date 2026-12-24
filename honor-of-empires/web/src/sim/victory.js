/**
 * Honor of Empires — Build 2.0 Multi-Path Victory Conditions & Campaign Legacy Hall.
 * Review fixes: victory is checked in the turn pipeline for every nation (applyVictoryCheck), a rival's win ends
 * the player's campaign, Wonder & Legacy needs the Industrial era, and surviving the Extinction Event is Ascension.
 */
import { ERA_BY_ID } from '../data/rules.js';
import { DOOM, SPACE, SPACE_BODY_BY_ID, MEGAPROJECT_BY_ID } from '../data/future.js';
import { pairKey } from './util.js';
import { campaignOf } from '../data/active_map.js';
import { ISLES_GOAL } from '../data/isles_campaign.js';
import { legacyScoreForCiv } from './legacy_score.js';
import { advanceVictoryWatch } from './victory_watch.js';

/** Wonder & Legacy cannot be won before this era (index 5 = Industrial). */
export const LEGACY_MIN_ERA = 5;
/** Calibrated against 3 seeded 8-era campaigns (low AI density, 80 turns each). */
export const LEGACY_SCORE_TARGET = 2500;
/** Build 1.1 (P0-1): Wonder & Legacy and World Hegemony wait until the median nation reaches this era (6 = Modern),
 *  so a runaway leader cannot end the campaign while the world is still medieval. */
export const WORLD_MIN_ERA = 6;

export const VICTORY_PATHS = [
  { id: 'ascension',  name: 'Ascension',           icon: '✦', desc: 'Survive the Extinction Event through colonies beyond Earth.' },
  { id: 'domination', name: 'Imperial Domination', icon: '⚔', desc: 'Control 30% of all inhabited territories (or stand as the sole Great Power). In a later-era start: 30% more than you began with.' },
  { id: 'exodus',     name: 'Galactic Hegemony',   icon: '🚀', desc: 'Build an off-world civilization and complete Future Megaprojects. Later starts also require developed colonies and interstellar settlements.' },
  { id: 'cultural',   name: 'Wonder & Legacy',     icon: '★', desc: 'Build 5+ World Wonders and reach 2,500+ Legacy score, in the Industrial era or later, once the world has reached the Modern era. A nation of a later-era start must also raise its own Legacy by half.' },
  { id: 'diplomatic', name: 'World Hegemony',      icon: '🕊', desc: 'Ally or vassalize 45%+ of living nations while holding 120+ Influence, once the world has reached the Modern era.' },
];

/** True when this nation's own strikes would be (or were) the end of the world (see raiseClock in future.js). */
export const endedTheWorld = (state, civId) => { const D = state.doomsday; return !!D && (D.extinct ? !!D.culprits?.includes(civId) : (D.blame?.[civId] || 0) >= DOOM.guilt); };

/** Wonders that already stood when a historical campaign opened count for their holder's economy, not for victory. */
const raisedInPlay = (w) => (w.turn ?? 1) > 0;

export function evaluateVictoryProgress(state, civId, _cache = null) {
  const civ = state.civilizations?.[civId];
  if (!civ || !civ.alive) return { paths: [], achieved: null };

  if (campaignOf(state) === 'isles') return islesProgress(state, civId, _cache);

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
  // Ending the world with one's own weapons is no victory: such a nation wins nothing by surviving or by being the
  // only one left, and its share of land is measured against the whole Earth it must repopulate.
  const guilty = endedTheWorld(state, civId), ruined = guilty && !!state.doomsday.extinct;
  if (ruined) inhabited = Object.keys(state.territories || {}).length;
  const domPct = (owned / Math.max(1, inhabited)) * 100;
  const difficulty=state.meta?.settings?.difficulty??state.settings?.difficulty??'Classic';
  // Difficulty adjusts player objectives, not rival rules or hidden economic bonuses.
  const tier=civId===state.playerCivilizationId?difficulty:'Classic';
  const scale=({Story:.85,Classic:1,Legendary:1.15,Grandmaster:1.3})[tier]??1;
  // A nation of a later-era start begins with its true size, so victory is measured from there: great powers and
  // small states alike must gain the same ground (civ.victoryStart is recorded in createInitialState).
  const origin=civ.victoryStart||{};
  const domStart=Math.min(domPct,origin.land||0);
  const dominationGoal=Math.round(30*scale+(origin.land||0)), influenceGoal=Math.round(120*scale);

  const sp = state.space?.[civId] || { colonies: [], done: [] };
  const arrived=(sp.colonies||[]).filter(c=>SPACE_BODY_BY_ID[c.body]&&!SPACE_BODY_BY_ID[c.body].station&&(c.arriveTurn||0)<=(state.turn||0));
  const activeColonies=new Set(arrived.map(c=>c.body)).size;
  const developedColonies=new Set(arrived.filter(c=>(c.level||1)>=SPACE.maxLevel).map(c=>c.body)).size;
  const interstellarColonies=new Set(arrived.filter(c=>SPACE_BODY_BY_ID[c.body].interstellar).map(c=>c.body)).size;
  const megas = new Set((sp.done || []).filter(id => MEGAPROJECT_BY_ID[id])).size;

  const builtWonders = _cache ? (_cache.wondersByCiv.get(civId) || 0) : Object.values(state.wonders?.built || {}).filter(w => w.owner === civId && raisedInPlay(w)).length;
  const histWins = _cache ? (_cache.histWinsByCiv.get(civId) || 0) : (state.historicBattles || []).filter(b => b.winnerId === civId).length;
  const legacy = legacyScoreForCiv(state, civId).score;

  const living = _cache ? _cache.livingNonTribe.filter(c => c.id !== civId) : Object.values(state.civilizations || {}).filter(c => c.alive && !c.isTribe && c.id !== civId);
  let partners = 0;
  for (const o of living) {
    const rel = state.diplomacy?.[pairKey(civId, o.id)];
    if (rel && (rel.status === 'alliance' || rel.overlord === civId)) partners++;
  }
  const dipPct = living.length ? (partners / living.length) * 100 : 0;
  const inf = state.resources?.[civId]?.influence || 0;

  const eraIdx = ERA_BY_ID[civ.eraId]?.index ?? 0;
  const worldEra = _cache ? _cache.medianEra : medianEraOf(state);
  const worldOk = worldEra >= WORLD_MIN_ERA;
  const legacyEraOk = eraIdx >= LEGACY_MIN_ERA;
  // Later-era scenarios still need a meaningful campaign before peaceful endgame wins.
  // Conquest and extinction remain unrestricted by this pacing gate.
  const start = state.settings?.startEra ?? state.meta?.settings?.startEra;
  const lateStart=['industrial','modern','future'].includes(start);
  // Achievement-based gates, not turn numbers. A Future scenario already starts
  // with advanced technology; it must build a mature and genuinely interstellar civilization.
  const futureStart=start==='future';
  const colonyGoal=futureStart?8:lateStart?6:3,megaGoal=futureStart?4:lateStart?3:1;
  const developedGoal=futureStart?6:lateStart?4:0,interstellarGoal=futureStart?2:lateStart?1:0;
  const share=(n,goal)=>goal?Math.min(1,n/goal):1;
  const exodusProgress=lateStart?40*share(activeColonies,colonyGoal)+30*share(megas,megaGoal)+20*share(developedColonies,developedGoal)+10*share(interstellarColonies,interstellarGoal):60*share(activeColonies,colonyGoal)+40*share(megas,megaGoal);
  const wonderGoal=Math.ceil((lateStart?7:5)*scale), legacyStart=origin.legacy||0;
  const legacyGoal=Math.round(Math.max(lateStart?3500:LEGACY_SCORE_TARGET,Math.ceil(legacyStart*1.5/100)*100)*scale);
  const wonderShare=Math.min(1,builtWonders/wonderGoal), legacyShare=share(Math.max(0,legacy-legacyStart),Math.max(1,legacyGoal-legacyStart));
  const allianceGoal=Math.min(90,Math.round((lateStart?60:45)*scale));
  const futureReady=civ.eraId==='future';
  const exodusWon=futureReady&&activeColonies>=colonyGoal&&megas>=megaGoal&&developedColonies>=developedGoal&&interstellarColonies>=interstellarGoal;
  const survivedExtinction = !!state.doomsday?.extinct && (sp.colonies || []).some(c => (c.arriveTurn || 0) <= (state.turn || 0) && SPACE.survivesExtinction(c.body));

  const paths = [
    {
      id: 'ascension',
      name: 'Ascension',
      icon: '✦',
      pct: survivedExtinction && !guilty ? 100 : 0,
      detail: ruined ? 'Your own weapons ended the world: there is no Ascension from its ashes' : survivedExtinction ? 'Survived the Extinction Event among the stars' : guilty ? 'Your own strikes drove the Doomsday Clock: surviving midnight would be no victory' : 'Survive the Extinction Event with a colony beyond Earth',
      won: survivedExtinction && !guilty,
    },
    {
      id: 'domination',
      name: 'Imperial Domination',
      icon: '⚔',
      pct: owned>0 && rivalsAlive === 0 && !ruined ? 100 : Math.min(domPct >= dominationGoal ? 100 : 99, Math.max(0, Math.round(((domPct - domStart) / Math.max(1, dominationGoal - domStart)) * 100))),
      detail: `${owned} provinces (${domPct.toFixed(1)}% / ${dominationGoal}% goal)`,
      won: owned>0 && (domPct >= dominationGoal || (rivalsAlive === 0 && !ruined)),
    },
    {
      id: 'exodus',
      name: 'Galactic Hegemony',
      icon: '🚀',
      pct: Math.min(exodusWon?100:99,Math.round(exodusProgress)),
      detail: `${activeColonies}/${colonyGoal} off-world colonies · ${megas}/${megaGoal} megaprojects${lateStart?` · ${developedColonies}/${developedGoal} fully developed · ${interstellarColonies}/${interstellarGoal} interstellar`:''}${futureReady?'':' · needs the Future era'}`,
      won: exodusWon,
    },
    {
      id: 'cultural',
      name: 'Wonder & Legacy',
      icon: '★',
      pct: Math.min(legacyEraOk && worldOk ? 100 : 99, Math.round(wonderShare * 50 + legacyShare * 50)),
      detail: `${builtWonders}/${wonderGoal} World Wonders built · ${legacy}/${legacyGoal} Legacy${legacyEraOk ? '' : ' · needs the Industrial era'}${worldOk ? '' : ' · the world must reach the Modern era'}`,
      won: legacyEraOk && worldOk && builtWonders >= wonderGoal && legacy >= legacyGoal,
    },
    {
      id: 'diplomatic',
      name: 'World Hegemony',
      icon: '🕊',
      pct: Math.min(worldOk && dipPct >= allianceGoal && inf >= influenceGoal ? 100 : 99, Math.round((Math.min(allianceGoal, dipPct) / allianceGoal) * 70 + Math.min(Math.min(allianceGoal, dipPct) / allianceGoal, Math.min(influenceGoal, inf) / influenceGoal) * 30)),   // influence counts only as far as there is a bloc to lead
      detail: `${dipPct.toFixed(1)}%/${allianceGoal}% allies & vassals · ${inf.toFixed(1)}/${influenceGoal} Influence${worldOk ? '' : ' · the world must reach the Modern era'}`,
      won: living.length>0 && worldOk && dipPct >= allianceGoal && inf >= influenceGoal,
    },
  ];

  const achieved = paths.find(p => p.won) || null;
  const grade = legacy >= 900 ? 'S' : legacy >= 550 ? 'A' : legacy >= 250 ? 'B' : 'C';
  return { paths, achieved, legacy, grade, owned, builtWonders };
}

/** The War for the Isles is won by land or by submission: 75% of all provinces, or every rival conquered or sworn to you. */
function islesProgress(state, civId, cache) {
  const all = Object.values(state.territories), goal = state.story?.goal && civId === state.playerCivilizationId ? state.story.goal : Math.ceil(all.length * ISLES_GOAL);
  const owned = cache ? cache.ownedByCiv.get(civId) || 0 : all.filter(t => t.owner === civId).length;
  const others = Object.values(state.civilizations).filter(c => c.id !== civId && !c.isTribe);
  const free = others.filter(c => c.alive && state.diplomacy?.[pairKey(civId, c.id)]?.overlord !== civId), subdued = others.length - free.length;
  const answers = Object.entries(state.diplomacy || {}).some(([k, r]) => r.overlord && r.overlord !== civId && k.split('|').includes(civId)); // a vassal rules nobody's isles
  const legacy = legacyScoreForCiv(state, civId).score;
  const paths = [
    { id: 'isles_crown', name: 'Crown of the Isles', icon: '♛', pct: owned >= goal ? 100 : Math.min(99, Math.round(owned / goal * 100)), detail: `${owned} of the ${goal} provinces you need, out of ${all.length}`, won: owned >= goal },
    { id: 'isles_overlord', name: 'High King', icon: '⚔', pct: !free.length && !answers ? 100 : Math.min(99, Math.round(subdued / Math.max(1, others.length) * 100)), detail: answers ? 'Win your own freedom first: a vassal cannot be High King' : `${subdued} of ${others.length} rivals conquered or sworn to you`, won: owned > 0 && !free.length && !answers },
  ];
  return { paths, achieved: paths.find(p => p.won) || null, legacy, grade: legacy >= 900 ? 'S' : legacy >= 550 ? 'A' : legacy >= 250 ? 'B' : 'C', owned, builtWonders: 0 };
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
    if (w?.owner && raisedInPlay(w)) wondersByCiv.set(w.owner, (wondersByCiv.get(w.owner) || 0) + 1);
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

export function applyVictoryCheck(state, newsFn) {
  if (state.campaignRetired) return null;
  if (state.victoryRecord || state.victoryStatus?.outcome !== 'undetermined') return null;
  advanceVictoryWatch(state, newsFn);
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
