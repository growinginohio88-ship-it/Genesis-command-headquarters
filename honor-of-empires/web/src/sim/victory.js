import { culturalTargets, LEGACY_SCORE_TARGET, LEGACY_WONDERS } from './cultural_victory.js';
export { LEGACY_SCORE_TARGET, LEGACY_WONDERS } from './cultural_victory.js';
/**
 * Honor of Empires — Build 2.0 Multi-Path Victory Conditions & Campaign Legacy Hall.
 * Review fixes: victory is checked in the turn pipeline for every nation (applyVictoryCheck), a rival's win ends
 * the player's campaign, Wonder & Legacy needs the Industrial era, and surviving the Extinction Event is Ascension.
 */
import { ERA_BY_ID } from '../data/rules.js';
import { DOOM, SPACE, SPACE_BODY_BY_ID, MEGAPROJECT_BY_ID, FUTURE_TECH } from '../data/future.js';
import { pairKey } from './util.js';
import { campaignOf } from '../data/active_map.js';
import { ISLES_GOAL } from '../data/isles_campaign.js';
import { legacyScoreForCiv, victoryScores } from './legacy_score.js';
import { advanceVictoryWatch } from './victory_watch.js';

/**
 * The campaign is decided at the end of history (CEO, 27 Dec 2026): no path can be won before a nation is itself in the
 * Modern era (index 6) and the median nation has reached it too. A nation already in the Future need not wait for the rest.
 * One road stays open in every age, and it is meant to be very hard: conquer nearly the whole world.
 */
export const ENDGAME_ERA = 6;
export const LEGACY_MIN_ERA = ENDGAME_ERA;
export const WORLD_MIN_ERA = ENDGAME_ERA;
/** Share of ALL land on Earth, settled or not, that wins before the endgame. */
export const WORLD_CONQUEST_PCT = 75;
/** Share of inhabited land that wins once the endgame is open. Later starts add what they began with. */
export const DOMINATION_PCT = 40, DOMINATION_GAIN_PCT = 35;
export const HEGEMONY_PCT = 50, HEGEMONY_INFLUENCE = 5000;
/** Every victory is absolute: on the winner's own field no rival may come closer than this share of what the winner has. */
export const RIVAL_SHARE = { domination: .5, exodus: .5, cultural: 2 / 3, diplomatic: .5 };
/** While a path is closed its bar stops here, so nobody is called a front-runner for a race that has not begun. */
export const CLOSED_PATH_CAP = 45;
export const endgameOpen = (eraIdx, worldEra) => eraIdx >= 7 || (eraIdx >= ENDGAME_ERA && worldEra >= WORLD_MIN_ERA);

export const VICTORY_PATHS = [
  { id: 'ascension',  name: 'Ascension',           icon: '✦', desc: 'Survive the Extinction Event through colonies beyond Earth.' },
  { id: 'domination', name: 'Imperial Domination', icon: '⚔', desc: 'From the Modern era: hold 40% of all inhabited land (a later start: at least 35% more than you began with), with no free rival more than half as strong or as large. In any earlier age only the conquest of 75% of the whole world wins.' },
  { id: 'exodus',     name: 'Galactic Hegemony',   icon: '🚀', desc: 'Build an off-world civilization and complete Future Megaprojects. Later starts also require developed colonies and interstellar settlements. No independent rival may have more than half your operational space capacity (developed colonies and completed megaprojects).' },
  { id: 'cultural',   name: 'Wonder & Legacy',     icon: '★', desc: 'From the Modern era: raise 8 new World Wonders, or all that remain buildable in a dated start. Earn at least 2,000 new Legacy and, for larger starts, half your opening Legacy. Difficulty adjusts the new achievements. No rival may have more than two thirds of your Legacy.' },
  { id: 'diplomatic', name: 'World Hegemony',      icon: '🕊', desc: 'From the Modern era: half of all living nations are your allies or vassals, you earn 5,000 Influence beyond your opening reserves, and no nation outside your bloc has more than half as much.' },
];

/** True when this nation's own strikes would be (or were) the end of the world (see raiseClock in future.js). */
export const endedTheWorld = (state, civId) => { const D = state.doomsday; return !!D && (D.extinct ? !!D.culprits?.includes(civId) : (D.blame?.[civId] || 0) >= DOOM.guilt); };

/** Wonders that already stood when a historical campaign opened count for their holder's economy, not for victory. */
const raisedInPlay = (w) => (w.turn ?? 1) > 0;

export function evaluateVictoryProgress(state, civId, _cache = null) {
  const civ = state.civilizations?.[civId];
  if (!civ || !civ.alive) return { paths: [], achieved: null };

  if (campaignOf(state) === 'isles') return islesProgress(state, civId, _cache);

  _cache ??= victoryCache(state);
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
  const eraIdx = ERA_BY_ID[civ.eraId]?.index ?? 0;
  const worldEra = _cache ? _cache.medianEra : medianEraOf(state);
  const open = endgameOpen(eraIdx, worldEra);
  const waits = eraIdx < ENDGAME_ERA ? ' · opens in the Modern era' : open ? '' : ' · opens when most of the world is Modern';
  const allLand = Math.max(1, Object.keys(state.territories || {}).length), worldPct = owned / allLand * 100;
  const conquestGoal = Math.min(90, Math.round(WORLD_CONQUEST_PCT * (1 + (scale - 1) / 2)));
  const dominationGoal=Math.min(90,Math.round(Math.max(DOMINATION_PCT*scale,DOMINATION_GAIN_PCT*scale+(origin.land||0)))), influenceGoal=Math.round(HEGEMONY_INFLUENCE*scale);

  const sp = state.space?.[civId] || { colonies: [], done: [] };
  const arrived=(sp.colonies||[]).filter(c=>SPACE_BODY_BY_ID[c.body]&&!SPACE_BODY_BY_ID[c.body].station&&(c.arriveTurn||0)<=(state.turn||0));
  const activeColonies=new Set(arrived.map(c=>c.body)).size;
  const developedColonies=new Set(arrived.filter(c=>(c.level||1)>=SPACE.maxLevel).map(c=>c.body)).size;
  const interstellarColonies=new Set(arrived.filter(c=>SPACE_BODY_BY_ID[c.body].interstellar).map(c=>c.body)).size;
  const megas = new Set((sp.done || []).filter(id => MEGAPROJECT_BY_ID[id])).size;

  const builtWonders = _cache ? (_cache.wondersByCiv.get(civId) || 0) : Object.values(state.wonders?.built || {}).filter(w => w.owner === civId && raisedInPlay(w)).length;
  const histWins = _cache ? (_cache.histWinsByCiv.get(civId) || 0) : (state.historicBattles || []).filter(b => b.winnerId === civId).length;
  const legacy = legacyScoreForCiv(state, civId).score;

  const others = Math.max(0, _cache.livingNonTribeCount - (civ.isTribe ? 0 : 1)), partners = _cache.partners.get(civId) || 0;
  const dipPct = others ? (partners / others) * 100 : 0;
  const inf = state.resources?.[civId]?.influence || 0;
  const subject=_cache.subjects.has(civId);
  const earnedInfluence=Math.max(0,inf-(origin.influence||0));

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
  const {wonderGoal,legacyStart,legacyGoal,available:culturalAvailable}=culturalTargets(state,civId,scale);
  const wonderShare=wonderGoal>0?Math.min(1,builtWonders/wonderGoal):0, legacyShare=share(Math.max(0,legacy-legacyStart),Math.max(1,legacyGoal-legacyStart));
  const allianceGoal=Math.min(90,Math.round((lateStart?60:HEGEMONY_PCT)*scale));
  const futureReady=eraIdx>=7;
  const shut = (pct) => open ? pct : Math.min(CLOSED_PATH_CAP, pct);
  const exodusWon=futureReady&&activeColonies>=colonyGoal&&megas>=megaGoal&&developedColonies>=developedGoal&&interstellarColonies>=interstellarGoal;
  const survivedExtinction = !!state.doomsday?.extinct && (sp.colonies || []).some(c => (c.arriveTurn || 0) <= (state.turn || 0) && SPACE_BODY_BY_ID[c.body] && SPACE.survivesExtinction(c.body));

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
      pct: owned>0 && open && rivalsAlive === 0 && !ruined ? 100 : open ? Math.min(domPct >= dominationGoal ? 100 : 99, Math.max(0, Math.round(((domPct - domStart) / Math.max(1, dominationGoal - domStart)) * 100)))
        : Math.min(worldPct >= conquestGoal ? 100 : 99, Math.round(worldPct / conquestGoal * 100)),
      detail: open ? `${owned} provinces: ${domPct.toFixed(1)}% of inhabited land, ${dominationGoal}% needed` : `${owned} of the world's ${allLand} provinces (${worldPct.toFixed(1)}%). Before the Modern era only ${conquestGoal}% of the whole world wins; after that, ${dominationGoal}% of inhabited land`,
      won: !subject && owned>0 && ((open ? domPct >= dominationGoal : worldPct >= conquestGoal && !ruined) || (open && rivalsAlive === 0 && !ruined)),
    },
    {
      id: 'exodus',
      name: 'Galactic Hegemony',
      icon: '🚀',
      pct: shut(Math.min(exodusWon?100:99,Math.round(exodusProgress))),
      detail: `${activeColonies}/${colonyGoal} off-world colonies · ${megas}/${megaGoal} megaprojects${lateStart?` · ${developedColonies}/${developedGoal} fully developed · ${interstellarColonies}/${interstellarGoal} interstellar`:''} · ${spaceCapacity(state,civId)} space capacity${futureReady?'':' · needs the Future era'}`,
      won: exodusWon,
    },
    {
      id: 'cultural',
      name: 'Wonder & Legacy',
      icon: '★',
      pct: shut(Math.round(wonderShare * 50 + legacyShare * 50)),
      detail: culturalAvailable ? `${builtWonders}/${wonderGoal} new World Wonders built · ${Math.max(0,legacy-legacyStart)}/${legacyGoal-legacyStart} Legacy earned (${legacy}/${legacyGoal} total)${waits}` : 'Wonder & Legacy is unavailable: no new World Wonders can be built in this campaign.',
      won: culturalAvailable && open && builtWonders >= wonderGoal && legacy >= legacyGoal,
    },
    {
      id: 'diplomatic',
      name: 'World Hegemony',
      icon: '🕊',
      pct: shut(Math.min(dipPct >= allianceGoal && earnedInfluence >= influenceGoal ? 100 : 99, Math.round((Math.min(allianceGoal, dipPct) / allianceGoal) * 70 + Math.min(Math.min(allianceGoal, dipPct) / allianceGoal, Math.min(influenceGoal, earnedInfluence) / influenceGoal) * 30))),   // influence counts only as far as there is a bloc to lead
      detail: `${dipPct.toFixed(1)}%/${allianceGoal}% allies & vassals · ${earnedInfluence.toFixed(1)}/${influenceGoal} Influence earned since opening${waits}`,
      won: !subject && others>0 && open && dipPct >= allianceGoal && earnedInfluence >= influenceGoal,
    },
  ];

  // Absolute victory: whoever still stands in the way on that field is named, and the path is not won until he falls behind.
  const bond = (id) => { const x = state.diplomacy?.[pairKey(civId, id)]; return x?.overlord === civId ? 'vassal' : x?.status === 'alliance' ? 'ally' : null; };
  const me = _cache.field.get(civId) || {};
  const FIELD = { domination: [['power', 'strength'], ['land', 'land']], exodus: [['spaceCapacity', 'space capacity']], cultural: [['legacy', 'Legacy']], diplomatic: [['influence', 'influence']] };
  for (const p of paths) {
    const tests = FIELD[p.id]; if (!tests || (p.id === 'domination' && rivalsAlive === 0)) continue;
    const limit = RIVAL_SHARE[p.id]; let worst = null;
    for (const [key, word] of tests) for (const id of _cache.leaders[key]) {
      if (id === civId) continue; const tie = bond(id); if (tie === 'vassal' || (tie === 'ally' && ['domination', 'diplomatic'].includes(p.id))) continue;
      const share = (_cache.field.get(id)?.[key] || 0) / Math.max(1, me[key] || 0); if (!worst || share / limit > worst.over) worst = { civId: id, name: state.civilizations[id].displayName, word, pct: Math.round(share * 100), limit: Math.round(limit * 100), over: share / limit };
      break; // the first free rival in the list is the strongest
    }
    if (!worst) continue;
    p.rival = worst; if (worst.over <= 1) continue;
    if (p.won) { p.won = false; p.contested = true; }
    p.pct = Math.min(p.pct, p.contested ? 97 : 95);
    p.detail += ` · In your way: ${worst.name}, with ${worst.pct >= 150 ? `${(worst.pct / 100).toFixed(1)} times` : `${worst.pct}% of`} your ${worst.word}. No free rival may have more than ${worst.limit}%`;
  }

  if(subject)for(const p of paths.filter(p=>['domination','diplomatic'].includes(p.id))){p.won=false;p.pct=Math.min(p.pct,95);p.detail+=' · Win independence first';}
  const achieved = paths.find(p => p.won) || null;
  const grade = campaignGrade(legacy - legacyStart);
  return { paths, achieved, legacy, grade, owned, builtWonders };
}

/** The grade weighs the Legacy made in play: a nation that opens in a later age begins with thousands, and they earn it nothing. */
export const campaignGrade = earned => earned >= 900 ? 'S' : earned >= 550 ? 'A' : earned >= 250 ? 'B' : 'C';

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
  return { paths, achieved: paths.find(p => p.won) || null, legacy, grade: campaignGrade(legacy - (state.civilizations?.[civId]?.victoryStart?.legacy || 0)), owned, builtWonders: 0 };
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
/** Sites are finite, but a mature settlement and a megaproject are more than a flag.
 * Count only arrived, real nonstation bodies, highest actual level once per body,
 * and unique completed projects weighted by their published construction investment.
 * Existing repeatable Future Tech adds its actual productivity multiplier to the
 * operational programme, never capacity from research alone. Absolute achievement gates
 * and the two-to-one superiority rule remain unchanged. */
export function spaceCapacity(state,id){
  const sp=state.space?.[id]||{}, levels=new Map();
  for(const c of sp.colonies||[]){if(!SPACE_BODY_BY_ID[c.body]||SPACE_BODY_BY_ID[c.body].station||(c.arriveTurn||0)>state.turn)continue;
    const level=Math.max(1,Math.min(SPACE.maxLevel,Number(c.level)||1));levels.set(c.body,Math.max(levels.get(c.body)||0,level));}
  const projects=[...new Set((sp.done||[]).filter(k=>MEGAPROJECT_BY_ID[k]))].reduce((n,k)=>n+MEGAPROJECT_BY_ID[k].cost.gold/500,0);
  const development=[...levels.values()].reduce((n,v)=>n+v,0);
  const tech=Math.max(0,Math.min(FUTURE_TECH.cap,state.research?.[id]?.futureLevel||0));
  return Math.round((development+projects)*(1+tech*FUTURE_TECH.perLevel.goldPct/100)*10)/10;
}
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
  // What each nation has on every field of victory, and who leads it.
  const field = new Map(), scores = victoryScores(state);
  for (const c of livingNonTribe) { const l = scores.get(c.id) || {}; field.set(c.id, { power: l.power || 0, legacy: l.score || 0, land: ownedByCiv.get(c.id) || 0, influence: state.resources?.[c.id]?.influence || 0, spaceCapacity: spaceCapacity(state,c.id), colonies: new Set((state.space?.[c.id]?.colonies || []).filter(x => SPACE_BODY_BY_ID[x.body] && !SPACE_BODY_BY_ID[x.body].station && (x.arriveTurn || 0) <= (state.turn || 0)).map(x => x.body)).size }); }
  const leaders = {}; for (const key of ['power', 'legacy', 'land', 'influence', 'colonies', 'spaceCapacity']) leaders[key] = [...field.keys()].sort((a, b) => field.get(b)[key] - field.get(a)[key] || a.localeCompare(b));
  // Allies count for both sides, a vassal only for its overlord. Tribes are no partners.
  const partners = new Map(), subjects=new Set(), counted = new Set(livingNonTribe.map(c => c.id));
  for (const k in state.diplomacy || {}) { const r = state.diplomacy[k]; if (r.status !== 'alliance' && !r.overlord) continue; const [a, b] = k.split('|'); if(counted.has(r.overlord)&&(r.overlord===a||r.overlord===b))subjects.add(r.overlord===a?b:a); for (const [x, y] of [[a, b], [b, a]]) if (counted.has(y) && (r.overlord ? r.overlord === x : r.status === 'alliance')) partners.set(x, (partners.get(x) || 0) + 1); }
  return { partners, subjects, field, leaders, medianEra: medianEraOf(state), ownedByCiv, inhabited: Math.max(1, inhabited), livingNonTribe, livingNonTribeCount: livingNonTribe.length, wondersByCiv, histWinsByCiv };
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

/** Era index of the median living nation (tribes excluded). */
export function medianEraOf(state) {
  const idx = Object.values(state.civilizations || {}).filter(c => c.alive && !c.isTribe).map(c => ERA_BY_ID[c.eraId]?.index ?? 0).sort((a, b) => a - b);
  return idx.length ? idx[idx.length >> 1] : 0;
}

/**
 * Turn pipeline hook. The first nation to win is recorded, and the world goes on: whoever wants to may end the campaign
 * there, or play on. A player who plays on after a rival's win can still win, on any path: that victory then stands.
 */
export function applyVictoryCheck(state, newsFn) {
  if (state.campaignRetired) return null;
  const pid = state.playerCivilizationId, rec = state.victoryRecord;
  if (rec ? rec.civId === pid || !['rival_victory'].includes(state.victoryStatus?.outcome) : state.victoryStatus?.outcome !== 'undetermined') return null;
  // Campaigns begun before Legacy was reweighed (27 Dec 2026) measure their gain on the new scale.
  for (const c of Object.values(state.civilizations || {})) if (c.victoryStart && c.victoryStart.scale !== 2) { c.victoryStart = { ...c.victoryStart, legacy: Math.min(c.victoryStart.legacy || 0, c.score || 0), scale: 2 }; }
  advanceVictoryWatch(state, newsFn);
  let w = null;
  if (rec) { const v = state.civilizations?.[pid]?.alive ? evaluateVictoryProgress(state, pid) : null; if (v?.achieved) w = { civId: pid, pathId: v.achieved.id, pathName: v.achieved.name }; }
  else w = findVictor(state);
  if (!w) return null;
  const turn = (state.turn || 0) + 1;
  if (rec) { state.victoryHistory = [...(state.victoryHistory || []), rec]; delete state.victoryClaimed; }
  state.victoryRecord = { ...w, turn };
  state.victoryStatus = { outcome: w.civId === pid ? 'victory' : 'rival_victory', path: w.pathId, civId: w.civId, turn };
  const civ = state.civilizations[w.civId];
  newsFn?.({ kind: 'victory', text: `${civ.displayName} achieve${w.civId === pid ? '' : 's'} victory: ${w.pathName}.`, civIds: [w.civId], importance: 3 });
  return state.victoryRecord;
}
