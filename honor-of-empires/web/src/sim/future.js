import {targetImpact,targetKindReason,usefulImpact,hitTerritory,noteBombardment} from './field_works.js';
/** Future Era systems (Chief Engineer, Core Build 0.9).
 *  - The Doomsday Clock: doomsday technologies push the world toward midnight; counters, treaties and time pull it back.
 *  - Six catastrophes, one per doomsday track; the Extinction Event at midnight (off-world colonies survive: the Exodus).
 *  - The space programme: launches to orbit, the planets and the stars; colonies grow and ship goods home.
 *  - Megaprojects, WMD strikes and disarmament treaties.
 *  Orders are validated and applied here and wired into orders.mjs; futureUpdates runs each turn after diplomacy. */
import { strikeSnapshot, strikeDamage, damageText } from './strike_damage.js';
import { DOOM, DOOM_TRACKS, DOOM_START_TECHS, SPACE_BODIES, SPACE_BODY_BY_ID, SPACE, MEGAPROJECT_BY_ID, futureTechCost, minutesToMidnight } from '../data/future.js';
import { victoryClockPressure } from './victory_watch.js';
import { knownInEra, hasResearchInfrastructure } from './research.js';
import { DOCTRINE_GROUP_OF, DOCTRINE_EXTRA_MULT, INFRA_DISCOUNT } from '../data/tech_tiers.js';
import { TECH_BY_ID, UNIT_BY_ID, ERAS, ERA_BY_ID, START_YEAR } from '../data/rules.js';
import { TECH_YEAR, AHEAD_OF_TIME } from '../data/tech_dates.js';
import { changeRuler, knows, civMods, withModsCache, unitCost, unitManpower, obsoleteRecruitmentTarget } from './effects.js';
import { withLegacyCache } from './legacy_score.js';
import { terr, makeCiv } from './world.js';
import { pairKey, clamp, toSigned, releaseGeneral, shortDuration } from './util.js';
import { addOpinion, boundOpinion } from './opinion.js';
import { applyArmyCasualties, garrisonCasualties, setGarrison } from './military_xp.js';
import { RETURN_ORDERS } from '../data/return_to_earth.js';
import { returnCost, validateReturn, applyReturn, advanceExiles } from './exile.js';

const EMPTY_DOOM = { clock: 0, treaties: {}, holders: {}, warned: 0, events: [], lastStrike: {} };
/** Read-only view (validation and UI must not mutate state). */
export const doomOf = (s) => s.doomsday ?? EMPTY_DOOM;
const doomW = (s) => (s.doomsday ??= structuredClone(EMPTY_DOOM));
export const spaceOf = (s, civId) => s.space?.[civId] ?? { colonies: [], project: null, done: [] };
const spaceW = (s, civId) => { s.space ??= {}; return (s.space[civId] ??= { colonies: [], project: null, done: [] }); };
const alive = (s) => Object.values(s.civilizations).filter(c => c.alive);
const owned = (s, civId) => Object.values(s.territories).filter(t => t.owner === civId);
const atWar = (s, a, b) => s.diplomacy[pairKey(a, b)]?.status === 'war';
const rel = (s, a, b) => (s.diplomacy[pairKey(a, b)] ??= { status: 'peace', opinion: 0, trade: false, since: s.turn });

/** Nations holding a track's technology, and those of them without its counter. */
export function trackHolders(s, track) {
  const T = DOOM_TRACKS[track]; const holders = [], unprotected = [];
  for (const c of alive(s)) {
    if (track === 'wmd' && c.nuclearDisarmed) continue;
    // Build 1.1: a nation with nuclear weapons (the Nuclear Deterrent, or the bomb from Fusion Warheads) is a WMD threat from the Modern era
    if (!T.techs.some(t => knows(s, c.id, t)) && !(track === 'wmd' && c.nuclear)) continue;
    holders.push(c.id); if (!knows(s, c.id, T.counter) && !(track === 'ai' && c.isMachine)) unprotected.push(c.id);
  }
  return { holders, unprotected };
}
/** A nation's own act pushes the clock; its share of the countdown is remembered (D.blame) and fades as the clock falls. */
function raiseClock(D, civId, points) {
  D.clock = clamp(D.clock + points, 0, DOOM.midnight);
  D.blame = { ...(D.blame || {}), [civId]: Math.round(((D.blame?.[civId] || 0) + points) * 100) / 100 };
}

/** The clock fell from `before`: every nation's share of it falls alike. */
function coolBlame(D, before) {
  if (!D.blame || D.clock >= before) return;
  for (const id of Object.keys(D.blame)) { D.blame[id] = Math.round(D.blame[id] * D.clock / before * 100) / 100; if (D.blame[id] < 0.5) delete D.blame[id]; }
  if (!Object.keys(D.blame).length) delete D.blame;
}

/** Per-turn pressure on the clock (positive pushes toward midnight). */
export function clockDrift(s) {
  const D = doomOf(s); let rise = 0; const parts = {};
  const nations = Math.max(1, alive(s).filter(c => !c.isTribe).length);
  for (const k of Object.keys(DOOM_TRACKS)) {
    const { unprotected } = trackHolders(s, k);
    // a lone holder already matters; the whole world holding it unguarded is the maximum
    const share = unprotected.length ? Math.max(Math.min(1, unprotected.length / nations), Math.min(0.35, 0.12 * unprotected.length)) : 0;
    const v = DOOM.trackMax * Math.sqrt(share) * (D.treaties[k] ? DOOM.treatyMult : 1);
    parts[k] = v; rise += v;
  }
  const counters = alive(s).filter(c => !c.isTribe && Object.values(DOOM_TRACKS).some(T => knows(s, c.id, T.counter))).length;
  const signers = alive(s).filter(c => !c.isTribe && knows(s, c.id, 'earth_accord')).length;
  const vaults = Object.values(s.cities || {}).filter(c => !c.ruins && c.buildings?.includes('containment_vault')).length;
  const assembly = Object.values(s.organisations || {}).some(g => g.kind === 'world');
  const armsReductionCount = Object.values(s.diplomacy || {}).filter(r => r?.armsReduction && r.status !== 'war').length;
  const armsReductionFall = Math.min(3, armsReductionCount) * 0.5;
  // Build 1.1: a nation marching toward victory raises world tension
  const marching = withModsCache(s, () => withLegacyCache(s, () => victoryClockPressure(s, DOOM.victoryMax))); parts.victory = marching; rise += marching;
  // The race for supremacy: once a nation has entered the Future, every turn makes the world a little more dangerous. It will be decided.
  parts.race = D.raceSince != null ? Math.max(0, (s.turn || 0) - D.raceSince) * DOOM.racePerTurn : 0; rise += parts.race;
  const fall = DOOM.decay + D.clock * DOOM.decayPct + DOOM.counterMax * Math.sqrt(counters / nations) + DOOM.accordMax * Math.sqrt(signers / nations) + Math.min(DOOM.vaultMax, DOOM.vault * vaults) + (assembly ? DOOM.assemblyFall : 0) + armsReductionFall;
  return { rise, fall, net: rise - fall, parts };
}
export const hasLaunchComplex = (s, civId) => Object.values(s.cities).some(c => !c.ruins && c.buildings.includes('launch_complex') && s.territories[c.territoryId]?.owner === civId);
const hasBody = (s, civId, body) => spaceOf(s, civId).colonies.some(c => c.body === body);
const arrived = (s, civId, body) => spaceOf(s, civId).colonies.some(c => c.body === body && c.arriveTurn <= s.turn);
/** Which strike a nation would use: orbital (no fallout) if it can, else fusion warheads. */
export function strikeWeapon(s, civId) {
  if (s.civilizations?.[civId]?.nuclearDisarmed) return null;
  if (knows(s, civId, 'orbital_bombardment') && arrived(s, civId, 'orbit')) return 'orbital_bombardment';
  if (knows(s, civId, 'fusion_warheads')) return 'fusion_warheads';
  return null;
}
export const offWorld = (s, civId) => spaceOf(s, civId).colonies.filter(c => c.arriveTurn <= s.turn && SPACE_BODY_BY_ID[c.body] && SPACE.survivesExtinction(c.body));

/* ---------- orders ---------- */
export const COLONY_UNITS=['starfighter_wing','orbital_battlestation','void_dreadnought'];
export const colonyCapacity=col=>Math.max(1,col.level||1)*2;
export const colonyDefenseCost=col=>({gold:250*(col.defenseLevel||0)+350,stone:100*(1+(col.defenseLevel||0))});
/** Satellite territory operations use real stationed craft, normal paid orders,
 * stored transit and a single arrival resolution. Stations stay where built. */
const MOBILE_COLONY_UNITS=['starfighter_wing','void_dreadnought'];
const colAt=(s,id,body)=>spaceOf(s,id).colonies.find(c=>c.body===body&&c.arriveTurn<=s.turn);
const craftCount=units=>Object.values(units||{}).reduce((n,v)=>n+Math.max(0,Number(v)||0),0);
export function colonyIncoming(s,id,body){
  return (spaceOf(s,id).expeditions||[]).filter(e=>e.targetCivId===id&&e.targetBodyId===body).reduce((n,e)=>n+e.count,0);
}
export function colonyDefensePower(col){
  return (col.level||1)*40+(col.defenseLevel||0)*150+Object.entries(col.units||{}).reduce((n,[u,k])=>n+(UNIT_BY_ID[u]?.defense||0)*k*(col.hp?.[u]??1),0);
}
const expeditionDuration=(from,to)=>Math.max(2,Math.ceil(Math.abs(from.voyage-to.voyage)/2)+2+(from.interstellar||to.interstellar?2:0));
function expeditionCost(s,o){
  const a=SPACE_BODY_BY_ID[o.bodyId],b=SPACE_BODY_BY_ID[o.targetBodyId];
  if(!a||!b||!Number.isInteger(o.count)||o.count<1)return {};
  return {gold:Math.ceil((a.cost.gold+b.cost.gold)*.035*o.count),stone:Math.ceil(8*o.count)};
}
function validateExpedition(s,o,dup){
  const id=o.civId,a=colAt(s,id,o.bodyId),b=SPACE_BODY_BY_ID[o.targetBodyId],from=SPACE_BODY_BY_ID[o.bodyId],targetId=o.targetCivId;
  const target=colAt(s,targetId,o.targetBodyId),u=UNIT_BY_ID[o.unitId];
  if(!a||!from||!b||!target||o.bodyId===o.targetBodyId)return 'Choose distinct arrived outposts';
  if(!knows(s,id,'orbital_mechanics')||!knows(s,id,b.requires)||!knows(s,id,from.requires))return 'Requires destination and orbital technology';
  if((b.interstellar||from.interstellar)&&!knows(s,id,'hyperspace_navigation'))return 'Requires hyperspace navigation';
  if(!MOBILE_COLONY_UNITS.includes(o.unitId)||!knows(s,id,u?.requires)||!Number.isInteger(o.count)||o.count<1||o.count>(a.units?.[o.unitId]||0))return 'Choose available mobile orbital craft';
  if(dup.any(p=>p.bodyId===a.body&&['transfer_colony_force','assault_colony'].includes(p.type)))return 'An expedition is already ordered from this outpost';
  if((spaceOf(s,id).expeditions||[]).some(e=>e.originBodyId===a.body&&!e.returning))return 'An expedition is already underway from this outpost';
  if(o.type==='transfer_colony_force'){
    if(targetId!==id)return 'Transfer only to your own outpost';
    const reserved=(dup.orders||[]).filter(p=>p.type==='transfer_colony_force'&&p.targetBodyId===target.body).reduce((n,p)=>n+p.count,0);
    if(craftCount(target.units)+colonyIncoming(s,id,target.body)+reserved+o.count+(target.militaryProject?.kind==='unit'?1:0)>colonyCapacity(target))return 'Destination military capacity reached';
  }else{
    if(targetId===id||!s.civilizations[targetId]?.alive||!atWar(s,id,targetId))return 'Assault requires an active war with the target';
    if(b.station||hasBody(s,id,b.id))return 'Cannot conquer an orbital station or duplicate an existing outpost';
    if(o.count>colonyCapacity(target))return 'Expedition exceeds target military capacity';
    if(dup.any(p=>p.targetBodyId===b.id&&['assault_colony','transfer_colony_force'].includes(p.type)))return 'Destination already assigned an expedition';
  }
  return true;
}
/** UI and AI use one candidate generator; the order validator remains authoritative. */
export function colonyExpeditionCandidates(s,id,source){
  if(!source||source.arriveTurn>s.turn)return [];
  const out=[];
  for(const u of MOBILE_COLONY_UNITS){
    const n=source.units?.[u]||0;if(!n)continue;
    for(const target of spaceOf(s,id).colonies){
      if(target.body===source.body||target.arriveTurn>s.turn)continue;
      const free=colonyCapacity(target)-craftCount(target.units)-colonyIncoming(s,id,target.body)-(target.militaryProject?.kind==='unit'?1:0);
      if(free>0)out.push({type:'transfer_colony_force',bodyId:source.body,targetBodyId:target.body,targetCivId:id,unitId:u,count:Math.min(n,free)});
    }
    for(const enemy of Object.values(s.civilizations||{}).filter(c=>c.alive&&c.id!==id&&atWar(s,id,c.id))){
      for(const target of spaceOf(s,enemy.id).colonies){
        if(target.body===source.body||target.arriveTurn>s.turn||SPACE_BODY_BY_ID[target.body]?.station||hasBody(s,id,target.body))continue;
        out.push({type:'assault_colony',bodyId:source.body,targetBodyId:target.body,targetCivId:enemy.id,unitId:u,count:Math.min(n,colonyCapacity(target))});
      }
    }
  }
  return out;
}
function departExpedition(s,o,ctx){
  const S=spaceW(s,o.civId),a=colAt(s,o.civId,o.bodyId),n=o.count,u=o.unitId;
  const e={originBodyId:a.body,targetBodyId:o.targetBodyId,targetCivId:o.targetCivId,unitId:u,count:n,hp:a.hp?.[u]??1,xp:a.xp?.[u]||0,assault:o.type==='assault_colony',arriveTurn:s.turn+shortDuration(s,expeditionDuration(SPACE_BODY_BY_ID[a.body],SPACE_BODY_BY_ID[o.targetBodyId]))};
  a.units[u]-=n;if(!a.units[u]){delete a.units[u];if(a.hp)delete a.hp[u];if(a.xp)delete a.xp[u];}
  (S.expeditions??=[]).push(e);
  ctx.news({kind:'space',text:SPACE_BODY_BY_ID[a.body].name+' dispatches '+n+' '+UNIT_BY_ID[u].name+' to '+SPACE_BODY_BY_ID[e.targetBodyId].name+'.',civIds:[o.civId],importance:s.civilizations[o.civId].isPlayer?2:0});
}
function returnExpedition(s,id,e){
  e.returning=true;e.assault=false;e.targetCivId=id;e.targetBodyId=e.originBodyId;e.arriveTurn=s.turn+2;
}
function landExpedition(col,e){
  const u=e.unitId,n=col.units?.[u]||0;col.units??={};col.hp??={};col.xp??={};
  col.hp[u]=(n*(col.hp[u]??1)+e.count*e.hp)/(n+e.count);
  col.xp[u]=(n*(col.xp[u]||0)+e.count*e.xp)/(n+e.count);
  col.units[u]=n+e.count;
}
export function resolveColonyExpeditions(s,news){
  for(const [id,S] of Object.entries(s.space||{})){
    if(!s.civilizations[id]?.alive||!S.expeditions?.length)continue;
    const remaining=[];
    for(const e of S.expeditions){
      if(e.arriveTurn>s.turn+1){remaining.push(e);continue;}
      const target=colAt(s,e.targetCivId,e.targetBodyId);
      if(e.assault){
        if(!target||!s.civilizations[e.targetCivId]?.alive||!atWar(s,id,e.targetCivId)||hasBody(s,id,e.targetBodyId)){
          returnExpedition(s,id,e);remaining.push(e);continue;
        }
        const attack=(UNIT_BY_ID[e.unitId]?.attack||0)*e.count*e.hp*(1+Math.min(.25,e.xp*.025));
        const defense=colonyDefensePower(target);
        if(attack>defense*1.15){
          const loser=e.targetCivId,other=spaceW(s,loser);
          other.colonies=other.colonies.filter(c=>c!==target);
          // Captured infrastructure persists; defeated defenders and unfinished hostile projects do not.
          const captured={...target,units:{},hp:{},xp:{},defenseLevel:Math.max(0,(target.defenseLevel||0)-1)};
          delete captured.militaryProject;delete captured.development;
          delete captured.returnGround;delete captured.returnHp;delete captured.returnXp;
          e.count=Math.max(1,e.count-Math.floor(e.count*Math.min(.75,defense/Math.max(1,attack)*.55)));
          e.hp=Math.max(.25,e.hp*.75);e.xp+=1;
          landExpedition(captured,e);S.colonies.push(captured);
          news({kind:'space',text:s.civilizations[id].displayName+' takes control of '+SPACE_BODY_BY_ID[target.body].name+'.',civIds:[id,loser],importance:3});
        }else{
          e.count=Math.floor(e.count*.6);e.hp=Math.max(.2,e.hp*.65);
          if(e.count>0){returnExpedition(s,id,e);remaining.push(e);}
          news({kind:'space',text:'The defense of '+SPACE_BODY_BY_ID[target.body].name+' repels an expedition.',civIds:[id],importance:2});
        }
        continue;
      }
      if(target&&e.targetCivId===id&&craftCount(target.units)+e.count+(target.militaryProject?.kind==='unit'?1:0)<=colonyCapacity(target)){
        landExpedition(target,e);
        news({kind:'space',text:SPACE_BODY_BY_ID[target.body].name+' receives orbital reinforcements.',civIds:[id],importance:s.civilizations[id].isPlayer?2:0});
      }else if(!e.returning){
        returnExpedition(s,id,e);remaining.push(e);
      }else{
        // No disappearing ships on a lost or full base. Wait for a berth or redirect to an arrived friendly base.
        const fallback=S.colonies.find(c=>c.arriveTurn<=s.turn&&craftCount(c.units)+e.count+(c.militaryProject?.kind==='unit'?1:0)<=colonyCapacity(c));
        if(fallback)e.targetBodyId=fallback.body;e.arriveTurn=s.turn+2;remaining.push(e);
      }
    }
    S.expeditions=remaining;
  }
}
export function futureCost(s, o) {
  if(Object.hasOwn(RETURN_ORDERS,o.type))return returnCost(s,o);
  switch (o.type) {
    case 'launch_colony': {
      const b = SPACE_BODY_BY_ID[o.bodyId]; if (!b) return {};
      const pct = civMods(s, o.civId).launchPct || 0; const m = Math.max(0.25, 1 + pct / 100);
      const out = {}; for (const [k, v] of Object.entries(b.cost)) out[k] = k === 'manpower' ? v : Math.round(v * m); return out;
    }
    case 'develop_colony': {
      const b=SPACE_BODY_BY_ID[o.bodyId],col=spaceOf(s,o.civId).colonies.find(c=>c.body===o.bodyId);
      if(!b||!col)return {};
      return {gold:Math.ceil(b.cost.gold*0.3*col.level),stone:Math.ceil(b.cost.stone*0.4*col.level)};
    }
    case 'fortify_colony': {const col=spaceOf(s,o.civId).colonies.find(c=>c.body===o.bodyId);return col?colonyDefenseCost(col):{};}
    case 'recruit_colony': {if(!COLONY_UNITS.includes(o.unitId))return {};return {...unitCost(s,o.civId,o.unitId),manpower:unitManpower(o.unitId)};}
    case 'transfer_colony_force': case 'assault_colony': return expeditionCost(s,o);
    case 'build_megaproject': return { ...(MEGAPROJECT_BY_ID[o.projectId]?.cost || {}) };
    case 'sponsor_treaty': return { ...DOOM.treaty.cost };
    case 'wmd_strike': { const w=strikeWeapon(s,o.civId); return {...DOOM.strike.cost,...(w==='fusion_warheads'?{uranium:8}:w==='orbital_bombardment'?{helium3:6}:{})}; }
    case 'cyber_strike': return { ...DOOM.cyber.cost };
    case 'proxy_arms': return { ...DOOM.proxy.cost };
    case 'kinetic_strike': return { ...DOOM.kinetic.cost };
    default: return {};
  }
}
export function validateFuture(s, o, civ, dup) {
  if (!civ?.alive) return 'Your civilization is no longer active';
  if(Object.hasOwn(RETURN_ORDERS,o.type))return validateReturn(s,o,dup);
  switch (o.type) {
    case 'transfer_colony_force': case 'assault_colony': return validateExpedition(s,o,dup);
    case 'launch_colony': {
      const b = SPACE_BODY_BY_ID[o.bodyId]; if (!b) return 'Unknown destination';
      if (!knows(s, o.civId, b.requires)) return `Requires ${TECH_BY_ID[b.requires].name}`;
      if (!hasLaunchComplex(s, o.civId)) return 'Build a Launch Complex in one of your cities first';
      if (!b.station && !arrived(s, o.civId, 'orbit')) return 'Put a Low Orbit Station in orbit first';
      if (hasBody(s, o.civId, b.id)) return 'You already have an outpost there';
      return dup(p => p.bodyId === b.id) ? 'Already ordered' : true;
    }
    case 'develop_colony': {
      const b=SPACE_BODY_BY_ID[o.bodyId],col=spaceOf(s,o.civId).colonies.find(c=>c.body===o.bodyId);
      if(!b||!col)return 'Choose your own outpost';
      if(!knows(s,o.civId,b.requires))return 'Requires destination technology';
      if(col.arriveTurn>s.turn)return 'Outpost is still en route';
      if(col.level>=SPACE.maxLevel)return 'Outpost is fully developed';
      if(col.development)return 'Development already underway';
      if(naturalColonyGrowthTurn(col,s)<=s.turn+shortDuration(s,4))return `Natural growth will finish within ${shortDuration(s,4)} turns`;
      if(o.expectedLevel!==col.level)return 'Outpost level has changed; review the development cost';
      return dup(p=>p.bodyId===b.id)?'Development already ordered':true;
    }
    case 'fortify_colony':
    case 'recruit_colony': {
      const col=spaceOf(s,o.civId).colonies.find(c=>c.body===o.bodyId),b=SPACE_BODY_BY_ID[o.bodyId];
      if(!col||!b||col.arriveTurn>s.turn)return 'Choose an arrived outpost';
      if(!knows(s,o.civId,b.requires)||!knows(s,o.civId,'orbital_mechanics'))return 'Requires destination and orbital technology';
      if(col.level<2)return 'Develop this outpost to level 2';
      if(col.militaryProject||dup.any(p=>['fortify_colony','recruit_colony'].includes(p.type)&&p.bodyId===col.body))return 'Military construction already underway';
      if(o.type==='fortify_colony'){
        if(!knows(s,o.civId,'planetary_shield'))return 'Requires Planetary Shield';
        if((col.defenseLevel||0)>=col.level-1)return 'Develop this outpost further to expand defenses';
        if(o.expectedDefense!==(col.defenseLevel||0))return 'Defense level changed';
      }else{
        const u=UNIT_BY_ID[o.unitId];
        if(!COLONY_UNITS.includes(o.unitId)||!u||!knows(s,o.civId,u.requires))return 'Requires researched orbital craft';
        if(o.unitId==='void_dreadnought'&&col.level<3)return 'Dreadnoughts require a level 3 outpost';
        if(obsoleteRecruitmentTarget(s,o.civId,o.unitId))return 'This craft is obsolete';
        if(craftCount(col.units)+colonyIncoming(s,o.civId,col.body)+(dup.orders||[]).filter(p=>p.type==='transfer_colony_force'&&p.targetBodyId===col.body).reduce((n,p)=>n+p.count,0)>=colonyCapacity(col))return 'Outpost military capacity reached';
      }
      return true;
    }
    case 'build_megaproject': {
      const p = MEGAPROJECT_BY_ID[o.projectId]; if (!p) return 'Unknown megaproject';
      const miss = p.requires.find(t => !knows(s, o.civId, t)); if (miss) return `Requires ${TECH_BY_ID[miss].name}`;
      const S = spaceOf(s, o.civId);
      if (S.done.includes(p.id)) return 'Already built';
      if (S.project) return `Already building the ${MEGAPROJECT_BY_ID[S.project.id].name}`;
      if (!hasLaunchComplex(s, o.civId) && p.id !== 'global_mind') return 'Needs a Launch Complex';
      if (p.ark && !SPACE_BODIES.some(b => b.interstellar && !hasBody(s, o.civId, b.id))) return 'Your people already settle every known star';
      return dup(() => true) ? 'One megaproject at a time' : true;
    }
    case 'sponsor_treaty': {
      const T = DOOM_TRACKS[o.track]; if (!T) return 'Unknown treaty';
      if (!knows(s, o.civId, T.counter)) return `Requires ${TECH_BY_ID[T.counter].name}`;
      if (!Object.values(s.organisations || {}).some(g => g.kind === 'world' && g.members.includes(o.civId))) return 'Only a member of the World Assembly can sponsor a treaty';
      if (doomOf(s).treaties[o.track]) return 'That treaty is already in force';
      return dup(p => p.track === o.track) ? 'Already ordered' : true;
    }
    case 'wmd_strike': {
      const w = strikeWeapon(s, o.civId); if (!w) return 'Requires Fusion Warheads or Orbital Bombardment';
      const t = s.territories[o.territoryId]; if (!t?.owner || !s.civilizations?.[t.owner]?.alive) return 'Choose territory held by a living enemy nation';
      if (!atWar(s, o.civId, t.owner)) return 'You can only strike a nation you are at war with';
      const last = doomOf(s).lastStrike[o.civId];
      if (last != null && s.turn - last < DOOM.strike.cooldown) return `Your arsenal is ready again on turn ${last + DOOM.strike.cooldown}`;
      return dup(() => true) ? 'One strike a turn' : true;
    }
    case 'cyber_strike': {
      if (!knows(s, o.civId, 'computers')) return 'Requires Computers';
      const target = s.civilizations[o.targetCivId];
      if (!target || !target.alive || target.id === o.civId) return 'Unknown target nation';
      const last = doomOf(s).lastCyber?.[o.civId];
      if (last != null && s.turn - last < DOOM.cyber.cooldown) return `Cyber ops ready on turn ${last + DOOM.cyber.cooldown}`;
      return dup(p => p.type === 'cyber_strike') ? 'One cyber operation per turn' : true;
    }
    case 'proxy_arms': {
      if (!knows(s, o.civId, 'mass_media')) return 'Requires Mass Media';
      const target = s.civilizations[o.targetCivId];
      if (!target || !target.alive || target.id === o.civId) return 'Unknown recipient nation';
      if (atWar(s, o.civId, target.id)) return 'Cannot ship proxy arms to an active enemy';
      const last = doomOf(s).lastProxy?.[o.civId];
      if (last != null && s.turn - last < DOOM.proxy.cooldown) return `Next proxy shipment ready on turn ${last + DOOM.proxy.cooldown}`;
      return dup(p => p.type === 'proxy_arms') ? 'One proxy arms transfer per turn' : true;
    }
    case 'kinetic_strike': {
      if (civ.eraId!=='future'||!knows(s, o.civId, 'orbital_mechanics') || !arrived(s, o.civId, 'orbit')) return 'Requires a Low Orbit Station';
      const t = s.territories[o.territoryId]; if (!t?.owner || !s.civilizations?.[t.owner]?.alive) return 'Choose territory held by a living enemy nation';
      if (!atWar(s, o.civId, t.owner)) return 'You can only strike a nation you are at war with';
      const kind=o.targetKind||'combined',why=targetKindReason(s,t.id,kind);if(why!==true)return why;
      if(!usefulImpact(targetImpact(s,t.id,kineticEstimate(s,t.id),kind),kind))return 'No useful orbital damage remains this turn.';
      const last = doomOf(s).lastKinetic?.[o.civId];
      if (last != null && s.turn - last < DOOM.kinetic.cooldown) return `Orbital rods reload on turn ${last + DOOM.kinetic.cooldown}`;
      return dup(p => p.type === 'kinetic_strike') ? 'One orbital strike per turn' : true;
    }
  }
  return 'Unknown order';
}
export function applyFuture(s, o, ctx) {
  if(Object.hasOwn(RETURN_ORDERS,o.type)){applyReturn(s,o,ctx.news);return;}
  const civ = s.civilizations[o.civId];
  switch (o.type) {
    case 'transfer_colony_force': case 'assault_colony': departExpedition(s,o,ctx);break;
    case 'launch_colony': {
      const b = SPACE_BODY_BY_ID[o.bodyId];
      spaceW(s, o.civId).colonies.push({ body: b.id, level: 1, launchTurn: s.turn, arriveTurn: s.turn + shortDuration(s,b.voyage) });
      ctx.news({ kind: 'space', cinematic: b.interstellar ? 'hyperspace' : 'launch', text: `${civ.displayName} launch${civ.isPlayer ? '' : 'es'} a mission to ${b.ring === 'Interstellar' ? b.name : b.ring}: ${b.name}. Arrival in ${shortDuration(s,b.voyage)} turn${shortDuration(s,b.voyage) > 1 ? 's' : ''}.`, civIds: [civ.id], importance: civ.isPlayer ? 2 : (b.interstellar ? 1 : 0) });
      break;
    }
    case 'develop_colony': {
      const col=spaceW(s,o.civId).colonies.find(c=>c.body===o.bodyId);
      col.development={targetLevel:col.level+1,completeTurn:s.turn+shortDuration(s,4)};
      ctx.news({kind:'space',text:SPACE_BODY_BY_ID[col.body].name+' begins expansion to level '+col.development.targetLevel+'.',civIds:[o.civId],importance:civ.isPlayer?2:0});
      break;
    }
    case 'fortify_colony':
    case 'recruit_colony': {
      const col=spaceW(s,o.civId).colonies.find(c=>c.body===o.bodyId);
      col.militaryProject=o.type==='fortify_colony'?{kind:'defense',completeTurn:s.turn+shortDuration(s,3),targetLevel:(col.defenseLevel||0)+1}:{kind:'unit',unitId:o.unitId,completeTurn:s.turn+shortDuration(s,Math.max(2,UNIT_BY_ID[o.unitId].years||2))};
      ctx.news({kind:'space',text:SPACE_BODY_BY_ID[col.body].name+' begins '+(o.type==='fortify_colony'?'shield construction':UNIT_BY_ID[o.unitId].name+' production')+'.',civIds:[o.civId],importance:civ.isPlayer?2:0});
      break;
    }
    case 'build_megaproject': {
      const p = MEGAPROJECT_BY_ID[o.projectId];
      spaceW(s, o.civId).project = { id: p.id, turnsLeft: shortDuration(s,p.turns), total: shortDuration(s,p.turns) };
      ctx.news({ kind: 'space', text: `${civ.displayName} begin${civ.isPlayer ? '' : 's'} the ${p.name}.`, civIds: [civ.id], importance: civ.isPlayer ? 2 : 1 });
      break;
    }
    case 'sponsor_treaty': {
      const D = doomW(s), before = D.clock; D.treaties[o.track] = s.turn; D.clock = clamp(D.clock + DOOM.treaty.clock, 0, DOOM.midnight); coolBlame(D, before);
      ctx.news({ kind: 'doom', text: `The World Assembly signs the ${DOOM_TRACKS[o.track].name} Treaty, sponsored by ${civ.displayName}. The Doomsday Clock steps back.`, civIds: alive(s).map(c => c.id), importance: 2 });
      break;
    }
    case 'wmd_strike': {
      const w = strikeWeapon(s, o.civId); const t = s.territories[o.territoryId];
      warheadFalls(s, o.civId, t.id, w, ctx.news);
      break;
    }
    case 'cyber_strike': {
      const target = s.civilizations[o.targetCivId];
      const D = doomW(s);
      D.lastCyber = { ...(D.lastCyber || {}), [o.civId]: s.turn };
      raiseClock(D, o.civId, DOOM.cyber.clock);
      if (s.research[target.id]) s.research[target.id].progress = Math.max(0, (s.research[target.id].progress || 0) * 0.7);
      target.cyberDisruptedUntil = s.turn + DOOM.cyber.turns;
      if (s.space?.[target.id]?.project) s.space[target.id].project.turnsLeft += 1; // Build 1.1: delays a Megaproject under way
      addOpinion(s, target.id, o.civId, 'cyber', DOOM.cyber.opinion);
      ctx.news({ kind: 'war', text: `Cyber & electronic warfare disrupts ${target.displayName}'s networks and research (${DOOM.cyber.turns} turns).`, civIds: [o.civId, target.id], importance: 1 });
      break;
    }
    case 'proxy_arms': {
      const target = s.civilizations[o.targetCivId];
      const D = doomW(s);
      D.lastProxy = { ...(D.lastProxy || {}), [o.civId]: s.turn };
      raiseClock(D, o.civId, DOOM.proxy.clock);
      if (s.resources[target.id]) {
        s.resources[target.id].gold = (s.resources[target.id].gold || 0) + DOOM.proxy.grantGold;
        s.resources[target.id].manpower = (s.resources[target.id].manpower || 0) + DOOM.proxy.grantManpower;
      }
      addOpinion(s, target.id, o.civId, 'proxy', DOOM.proxy.opinion);
      ctx.news({ kind: 'diplomacy', text: `${civ.displayName} sends covert proxy arms and funding to ${target.displayName}.`, civIds: [o.civId, target.id], importance: 1, public: false });
      break;
    }
    case 'kinetic_strike': {
      const t = s.territories[o.territoryId]; const victim = s.civilizations[t.owner];
      const city=s.cities[t.id],kind=o.targetKind||'combined',damage=applyKineticImpact(s,o.civId,t.id,kind);
      noteBombardment(s,{kind:'orbital',from:t.id,target:t.id,owner:o.civId,enemyId:t.owner,damage,targetKind:kind});
      const D = doomW(s);
      D.lastKinetic = { ...(D.lastKinetic || {}), [o.civId]: s.turn };
      raiseClock(D, o.civId, DOOM.kinetic.clock);
      addOpinion(s, victim.id, o.civId, 'orbital', DOOM.kinetic.opinion);
      ctx.news({ kind: 'war', text: `Kinetic orbital rods strike ${city?.name ?? terr(t.id).name} (${victim.displayName}), shattering fortifications without fallout. ${damageText(damage)}.`, civIds: [o.civId, victim.id], importance: 2 });
      break;
    }
  }
}
/** A weapon of mass destruction falls: the harm, the Doomsday Clock, and what the world thinks of it. */
function warheadFalls(s, civId, tid, w, news, intercepted = false) {
  const civ = s.civilizations[civId], victim = s.civilizations[s.territories[tid].owner], D = doomW(s);
  if (!intercepted) strike(s, tid, w, news, civId);
  D.lastStrike[civId] = s.turn; raiseClock(D, civId, DOOM.strikeClock[w] * (D.treaties.wmd ? 1.5 : 1) * (intercepted ? 0.5 : 1));
  D.struckBy = { ...(D.struckBy || {}), [victim.id]: { by: civId, turn: s.turn } };
  for (const c of alive(s)) if (c.id !== civId) addOpinion(s, c.id, civId, 'wmd', DOOM.strike.opinion * (D.treaties.wmd ? 2 : 1)); // every nation's view of the striker
  const wa = Object.values(s.organisations || {}).find(g => g.kind === 'world');
  if (wa?.members.includes(civId)) { s.resources[civId].influence = Math.max(0, s.resources[civId].influence - DOOM.strike.condemnInfluence); news({ kind: 'diplomacy', text: `The World Assembly condemns ${civ.displayName} for the use of weapons of mass destruction.`, civIds: [civ.id], importance: 2, public: true }); }
}
/** Whether a nation can put a nuclear warhead on a missile now: true, or the reason it cannot. */
export function nuclearReady(s, civId) {
  const c = s.civilizations?.[civId]; if (c?.nuclearDisarmed) return 'Your nuclear arsenal has been stood down by treaty.';
  if (!c?.nuclear) return 'Build a Nuclear Deterrent first (Decisions).';
  const last = doomOf(s).lastStrike?.[civId];
  return last != null && s.turn - last < DOOM.strike.cooldown ? `Your arsenal is ready again on turn ${last + DOOM.strike.cooldown}` : true;
}
export function launchNuclearStrike(s, civId, tid, news, intercepted = false) { warheadFalls(s, civId, tid, knows(s, civId, 'fusion_warheads') ? 'fusion_warheads' : 'atomic', news || (() => {}), intercepted); }
/** A WMD strike (or a catastrophe's warhead) on one territory. */
/** Conventional orbital rods retain their separate station, defense, cost and reload rules. */
export function kineticEstimate(s,tid){const t=s.territories[tid],city=s.cities[tid];const sam=(city?.garrison?.sam_battery||0)>0||Object.values(s.armies).some(a=>a.territoryId===tid&&a.owner===t.owner&&(a.units?.sam_battery||0)>0);const mult=(knows(s,t.owner,'planetary_shield')?.35:1)*(sam?.7:1);return {share:DOOM.kinetic.armyLoss*mult,structure:45*mult,digs:true,precise:true,mult};}
function applyKineticImpact(s,id,tid,kind){const t=s.territories[tid],before=strikeSnapshot(s,tid,t.owner),e=kineticEstimate(s,tid),impact=targetImpact(s,tid,e,kind);hitTerritory(s,tid,id,{...e,targetKind:kind});if(kind==='combined')t.pop=Math.max(0,t.pop*(1-DOOM.kinetic.popLoss*e.mult*Math.min(1,impact.structure/Math.max(1,e.structure))));return strikeDamage(before,strikeSnapshot(s,tid,t.owner));}
export function forecastKineticDamage(s,id,tid,kind){return applyKineticImpact(structuredClone(s),id,tid,kind);}
function strike(s, tid, weapon, news, by = null) {
  const t = s.territories[tid]; const owner = t.owner; const mt = terr(tid);const before=strikeSnapshot(s,tid,owner,true);
  const hasSam = owner && (((s.cities[tid]?.garrison?.sam_battery || 0) + (s.cities[tid]?.garrison?.aa_battery || 0)) > 0 || Object.values(s.armies).some(a => a.territoryId === tid && a.owner === owner && ((a.units?.sam_battery || 0) + (a.units?.aa_battery || 0)) > 0));
  const m = (owner && knows(s, owner, 'planetary_shield') ? DOOM.strike.shieldMult : 1) * (hasSam ? 0.65 : 1) * (weapon === 'atomic' ? DOOM.atomic.mult : 1);
  t.pop = Math.max(0, t.pop * (1 - DOOM.strike.popLoss * m));
  t.devastation = Math.min(100, (t.devastation || 0) + DOOM.strike.devastation * m * (weapon === 'orbital_bombardment' ? 0.4 : 1));
  const city = s.cities[tid];
  if (city && !city.ruins) {
    city.damage = Math.min(100, (city.damage || 0) + 80 * m);
    const lose = Math.round(city.buildings.length * 0.5 * m); city.buildings.splice(0, lose);
    garrisonCasualties(city, DOOM.strike.armyLoss * m);
    if (city.damage >= 100 && m === 1) { city.ruins = true; city.buildings = []; city.walls = 0; }
  }
  for (const a of Object.values(s.armies)) if (a.territoryId === tid) applyArmyCasualties(a, DOOM.strike.armyLoss * m);
  for (const a of Object.values(s.armies)) if (a.territoryId === tid && !Object.keys(a.units).length) { releaseGeneral(s, a); delete s.armies[a.id]; }
  const who = by ? s.civilizations[by] : null;
  const what = weapon === 'orbital_bombardment' ? 'Kinetic rods fall from orbit on' : weapon === 'atomic' ? 'A nuclear warhead strikes' : 'A fusion warhead strikes';
  news({ kind: 'doom', text: `${who ? `${who.displayName}: ` : ''}${what} ${city?.name ?? mt.name}${owner ? ` (${s.civilizations[owner].displayName})` : ''}.${owner && knows(s, owner, 'planetary_shield') ? ' The planetary shield takes most of the blow.' : ''} ${damageText(strikeDamage(before,strikeSnapshot(s,tid,owner,true)))}.`, civIds: [by, owner].filter(Boolean), territoryId: tid, importance: s.civilizations[owner]?.isPlayer || who?.isPlayer ? 3 : 2 });
}

/* ---------- research hook: Future Tech is repeatable ---------- */
/** Research needed for a tech (0.15): its listed cost, rising KNOWN_STEP for every tech of the same era already
 *  known — so collecting an era's bonuses makes the rest of it dearer, and racing to the breakthrough stays cheap. */
export const KNOWN_STEP = 0.002;
/** Tech diffusion (Tech pacing plan): a node already known by nations you are in contact with costs DIFFUSION_STEP less
 *  for each of them, up to DIFFUSION_CAP. One of several counters to falling behind; it applies to the AI alike. */
export const DIFFUSION_STEP = 0.05, DIFFUSION_CAP = 0.30;
let contactCache = { diplomacy: null, turn: null, map: null };
function contactsOf(s, civId) {
  if (contactCache.diplomacy !== s.diplomacy || contactCache.turn !== s.turn) {
    const map = {};
    for (const k of Object.keys(s.diplomacy || {})) { const [a, b] = k.split('|'); (map[a] ??= []).push(b); (map[b] ??= []).push(a); }
    contactCache = { diplomacy: s.diplomacy, turn: s.turn, map };
  }
  return contactCache.map[civId] || [];
}
export function diffusionDiscount(s, civId, techId) {
  let n = 0;
  for (const o of contactsOf(s, civId)) if (s.civilizations?.[o]?.alive && knows(s, o, techId)) n++;
  return Math.min(DIFFUSION_CAP, n * DIFFUSION_STEP);
}
/** Year a technology belongs to: its own (data/tech_dates.js), its first tier's, or the start of its era. */
export const techYear = (tech) => TECH_YEAR[tech.id] ?? TECH_YEAR[String(tech.id).replace(/_[23]$/, '')] ?? ERA_BY_ID[tech.era]?.startYear ?? -Infinity;
/** Extra cost (0 to AHEAD_OF_TIME.max) of studying a technology before its time. */
export function aheadOfTime(s, tech) {
  if (!s.calendar || !tech || tech.repeatable) return 0;
  const i = ERA_BY_ID[tech.era]?.index ?? 0, start = ERAS[i].startYear ?? START_YEAR, end = ERAS[i + 1]?.startYear;
  const early = techYear(tech) - toSigned(s.calendar); if (!(early > 0)) return 0;
  // measured against the age it is studied in: a century is little in the Stone Age and long in the Renaissance
  const length = Math.max(60, (end ?? start + 200) - start);
  return Math.min(AHEAD_OF_TIME.max, early / length * AHEAD_OF_TIME.perEra);
}
export const techCost = (s, civId, tech) => {
  if (tech.repeatable) return futureTechCost(s.research[civId]?.futureLevel || 0);
  if (!tech.cost) return 0;
  const n = knownInEra(s, civId, tech.era);
  return Math.round(tech.cost * (1 + KNOWN_STEP * n) * (1 - diffusionDiscount(s, civId, tech.id)) * doctrineMult(s, civId, tech) * (1 - infraDiscount(s, civId, tech)) * (1 + aheadOfTime(s, tech)));
};
/** Doctrine forks: after a nation's first doctrine in a group, its other doctrines cost more (never locked). */
export function doctrineMult(s, civId, tech) {
  const g = tech.doctrine && DOCTRINE_GROUP_OF[tech.id];
  if (!g) return 1;
  return g.options.some(o => o.id !== tech.id && knows(s, civId, o.id)) ? DOCTRINE_EXTRA_MULT : 1;
}
/** Soft gate: Tier II is cheaper when the related building stands in the realm or the related law is enacted. */
export function infraDiscount(s, civId, tech) {
  if (!tech.infraBuilding && !tech.infraLaw) return 0;
  if (tech.infraBuilding && hasResearchInfrastructure(s, civId, tech.infraBuilding)) return INFRA_DISCOUNT;
  if (tech.infraLaw && s.lawsAndDecisions?.[civId]?.laws?.includes(tech.infraLaw)) return INFRA_DISCOUNT;
  return 0;
}
export function onTechLearned(s, civId, tech) {
  if (tech.id === 'fusion_warheads' && !s.civilizations[civId].nuclearDisarmed) s.civilizations[civId].nuclear = true; // the deterrent comes with the bomb unless a disarmament treaty is active
}

/* ---------- per-turn ---------- */
export function futureUpdates(s, r, news, { destroyCiv, spawnArmy }) {
  // Build 1.1: the Clock starts the first time any nation researches an endgame technology (Modern or Future)
  const starter = s.doomsday ? null : alive(s).find(c => DOOM_START_TECHS.some(t => knows(s, c.id, t)));
  const anyFuture = alive(s).some(c => c.eraId === 'future') || s.doomsday || s.space || starter;
  if (!anyFuture) return;
  const fresh = !s.doomsday;
  const D = doomW(s);
  if (fresh && starter && s.turn <= 2 && s.realEconomy) news({ kind: 'doom', text: 'The great powers already hold weapons that could end the world. The Doomsday Clock is running: war between them, doomsday technologies and strikes push it toward midnight; treaties and counter-technologies turn it back.', civIds: [], importance: 2, public: true });
  else if (fresh && starter) {
    const t = DOOM_START_TECHS.find(x => knows(s, starter.id, x));
    news({ kind: 'doom', text: `THE DOOMSDAY CLOCK STARTS: ${starter.displayName} master${starter.isPlayer ? '' : 's'} ${TECH_BY_ID[t]?.name ?? t}. From now on weapons of mass destruction, doomsday technologies and nations marching toward victory push the world toward midnight; counter-technologies, treaties, arms reduction and the World Assembly pull it back.`, civIds: alive(s).map(c => c.id), importance: 3 });
  }
  for (const c of alive(s)) if (!c.nuclear && !c.nuclearDisarmed && knows(s, c.id, 'fusion_warheads')) c.nuclear = true; // the bomb is its own deterrent unless disarmed by treaty
  spaceProgramme(s, news);
  advanceExiles(s,news,{destroyCiv,spawnArmy});
  // new holders of a doomsday technology make the world jump
  D.unprot ??= {};
  for (const k of Object.keys(DOOM_TRACKS)) {
    const { holders, unprotected } = trackHolders(s, k);
    // proliferation: the first holder shocks the world; every unguarded copy adds to the fear
    const jump = (!(D.holders[k] > 0) && holders.length ? DOOM.researchJump : 0) + DOOM.spreadJump * Math.max(0, unprotected.length - (D.unprot[k] || 0));
    if (jump) D.clock = clamp(D.clock + jump * Math.max(0.2, 1 - D.clock / 120), 0, DOOM.midnight);
    D.unprot[k] = unprotected.length;
    if (holders.length > (D.holders[k] || 0)) {
      if ((D.holders[k] || 0) === 0) news({ kind: 'doom', text: `${DOOM_TRACKS[k].icon} ${s.civilizations[holders[0]].displayName} master${s.civilizations[holders[0]].isPlayer ? '' : 's'} ${DOOM_TRACKS[k].name}. The Doomsday Clock moves forward.`, civIds: alive(s).map(c => c.id), importance: 2 });
    }
    D.holders[k] = holders.length;
  }
  ongoingCatastrophes(s, r, news, D);
  // the clock
  if (D.raceSince == null && alive(s).some(c => !c.isTribe && c.eraId === 'future')) { D.raceSince = s.turn; if (s.turn > 1) news({ kind: 'doom', text: 'The race for supremacy has begun. From now on the Doomsday Clock is pushed a little harder every turn: somebody will win, or everybody will lose.', civIds: alive(s).map(c => c.id), importance: 3 }); }
  const drift = clockDrift(s);
  const before = D.clock;
  D.clock = clamp(D.clock + drift.net, 0, DOOM.midnight);
  coolBlame(D, before);
  const level = DOOM.warnAt.filter(x => D.clock >= x).length;
  if (level > D.warned) news({ kind: 'doom', text: `THE DOOMSDAY CLOCK: ${minutesToMidnight(D.clock)} minutes to midnight. ${level >= 3 ? 'The end is near. Only colonies beyond Earth will survive midnight.' : level === 2 ? 'Catastrophe is now likely. Research the counter-technologies, sponsor treaties, or reach for the stars.' : 'The world grows dangerous.'}`, civIds: alive(s).map(c => c.id), importance: 3 });
  if (level > D.warned) D.warned = level;
  if (D.clock < DOOM.warnAt[0] - 10) D.warned = 0;
  // catastrophes
  for (const k of Object.keys(DOOM_TRACKS)) {
    const { unprotected } = trackHolders(s, k); if (!unprotected.length) continue;
    const p = DOOM.chanceBase * Math.sqrt(unprotected.length) * (0.25 + Math.pow(D.clock / 50, 2)) * (D.treaties[k] ? 0.5 : 1);
    if (!r.chance(p)) continue;
    catastrophe(s, k, r.pick(unprotected.slice().sort()), r, news, { destroyCiv, spawnArmy });
    D.clock = clamp(D.clock + DOOM.afterCatastrophe, 0, DOOM.midnight);
    D.events.push({ turn: s.turn + 1, track: k });
  }
  if (D.clock >= DOOM.midnight) extinction(s, news, destroyCiv);
}

/** Passive growth remains available; paid development advances the next level sooner. */
export function naturalColonyGrowthTurn(col,state=null){
  return Math.max(col.arriveTurn+shortDuration(state,SPACE.growTurns*col.level),(col.lastDevelopmentTurn??col.arriveTurn)+shortDuration(state,SPACE.growTurns));
}
export function spaceProgramme(s, news) {
  for (const [civId, S] of Object.entries(s.space || {})) {
    const c = s.civilizations[civId]; if (!c?.alive) continue;
    for (const col of S.colonies) {
      const b = SPACE_BODY_BY_ID[col.body];if(!b)continue;
      if (col.arriveTurn === s.turn + 1) news({ kind: 'space', cinematic: b.id==='moon'?'moon':b.id==='asteroids'?'asteroids':b.interstellar?'hyperspace':b.station?'launch':'planet', text: `${b.name}: ${c.displayName}${b.station ? '’s station reaches orbit' : '’s colonists land'}.`, civIds: [civId], importance: c.isPlayer ? 3 : (b.interstellar ? 1 : 0) });
      if(col.arriveTurn>s.turn)continue;
      const military=col.militaryProject;
      if(military&&s.turn+1>=military.completeTurn){
        if(military.kind==='defense')col.defenseLevel=Math.max(col.defenseLevel||0,military.targetLevel);
        else if(military.kind==='unit'&&COLONY_UNITS.includes(military.unitId)){const u=military.unitId;col.units??={};col.hp??={};col.xp??={};const n=col.units[u]||0;col.hp[u]=(n*(col.hp[u]??1)+1)/(n+1);col.xp[u]=n*(col.xp[u]||0)/(n+1);col.units[u]=n+1;}
        delete col.militaryProject;
        if(c.isPlayer)news({kind:'space',text:b.name+' completes military construction.',civIds:[civId],importance:2});
      }
      if(col.development){
        if(s.turn+1>=col.development.completeTurn){
          col.level=Math.min(SPACE.maxLevel,Math.max(col.level,col.development.targetLevel));
          col.lastDevelopmentTurn=s.turn+1;delete col.development;
          if(c.isPlayer)news({kind:'space',text:b.name+' development completed (level '+col.level+').',civIds:[civId],importance:2});
        }
      }else if(col.level<SPACE.maxLevel&&s.turn+1>=naturalColonyGrowthTurn(col,s)){
        col.level++;
        if(c.isPlayer)news({kind:'space',text:b.name+' grows (level '+col.level+').',civIds:[civId],importance:2});
      }
    }
    if (S.project && --S.project.turnsLeft <= 0) {
      const p = MEGAPROJECT_BY_ID[S.project.id]; S.done.push(p.id); S.project = null;
      news({ kind: 'space', cinematic: p.id, text: `${c.displayName} complete${c.isPlayer ? '' : 's'} the ${p.name}.`, civIds: [civId], importance: c.isPlayer ? 3 : 1 });
      if (p.ark) {
        const star = SPACE_BODIES.find(b => b.interstellar && !S.colonies.some(x => x.body === b.id));
        if (star) { S.colonies.push({ body: star.id, level: 1, launchTurn: s.turn, arriveTurn: s.turn + 1, ark: true }); news({ kind: 'space', text: `The Generation Ark of ${c.displayName} reaches ${star.name}.`, civIds: [civId], importance: c.isPlayer ? 3 : 1 }); }
      }
    }
  }
  resolveColonyExpeditions(s,news);
}

function capitalOf(s, civId) { const c = s.civilizations[civId]; return c.capitalId && s.territories[c.capitalId]?.owner === civId ? c.capitalId : owned(s, civId)[0]?.id; }
function catastrophe(s, k, origin, r, news, helpers) {
  const c = s.civilizations[origin]; const T = DOOM_TRACKS[k]; const D = doomW(s); const cap = capitalOf(s, origin);
  news({ kind: 'doom', text: `${T.icon} CATASTROPHE — ${T.catastrophe.toUpperCase()} in ${c.displayName}. ${T.text}`, civIds: alive(s).map(x => x.id), territoryId: cap, importance: 3 });
  if (k === 'wmd') {
    const rival = alive(s).filter(x => x.id !== origin && capitalOf(s, x.id)).sort((a, b) => (atWar(s, origin, b.id) - atWar(s, origin, a.id)) || ((s.diplomacy[pairKey(origin, a.id)]?.opinion ?? 0) - (s.diplomacy[pairKey(origin, b.id)]?.opinion ?? 0)) || a.id.localeCompare(b.id))[0];
    if (cap) strike(s, cap, 'fusion_warheads', news);
    if (rival) strike(s, capitalOf(s, rival.id), 'fusion_warheads', news);
    D.winterUntil = s.turn + 1 + DOOM.winter.turns;
  } else if (k === 'plague') {
    D.plague = { tids: cap ? [cap] : [], until: s.turn + 1 + DOOM.plague.turns };
  } else if (k === 'climate') {
    D.climateUntil = s.turn + 1 + DOOM.climate.turns;
  } else if (k === 'nanites') {
    const seed = owned(s, origin).find(t => s.cities[t.id]?.buildings.includes('nanoforge'))?.id ?? cap;
    D.tide = { tids: seed ? [seed] : [], until: s.turn + 1 + DOOM.tide.turns };
    if (seed) waste(s, seed);
  } else if (k === 'vacuum') {
    if (cap) {
      const t = s.territories[cap]; t.pop = Math.max(0.3, t.pop * 0.1); t.devastation = 100;
      const city = s.cities[cap]; if (city) { city.ruins = true; city.buildings = []; city.walls = 0; city.level = 1; }
      for (const n of terr(cap).adj) {
        const nt = s.territories[n];
        const shielded = nt.owner && knows(s, nt.owner, 'containment_fields');
        const loss = shielded ? DOOM.cascade.neighbourLoss * 0.4 : DOOM.cascade.neighbourLoss;
        nt.pop = Math.max(0.3, nt.pop * (1 - loss));
        if (s.cities[n]) s.cities[n].damage = Math.min(100, (s.cities[n].damage || 0) + (shielded ? 15 : 50));
      }
    }
  } else if (k === 'ai') uprising(s, origin, r, news, helpers);
}
function waste(s, tid) {
  const t = s.territories[tid]; t.wasteUntil = s.turn + 1 + DOOM.tide.recover; t.pop = Math.max(0.3, t.pop * 0.3); t.devastation = 100;
  const city = s.cities[tid]; if (city && !city.ruins) { city.ruins = true; city.buildings = []; city.walls = 0; }
}
function ongoingCatastrophes(s, r, news, D) {
  const turn = s.turn + 1;
  for (const t of Object.values(s.territories)) if (t.wasteUntil > turn) t.devastation = 100;
  if (D.plague && D.plague.until > turn) {
    const next = new Set();
    for (const tid of D.plague.tids) {
      const t = s.territories[tid]; if (t.owner && knows(s, t.owner, 'universal_immunisation')) continue;
      t.pop = Math.max(0.3, t.pop * (1 - DOOM.plague.loss)); next.add(tid);
      for (const n of terr(tid).adj) { const o = s.territories[n].owner; if (o && !knows(s, o, 'universal_immunisation') && r.chance(DOOM.plague.spread)) next.add(n); }
    }
    D.plague.tids = [...next].sort();
  } else if (D.plague) { news({ kind: 'doom', text: 'The pandemic burns out.', civIds: alive(s).map(c => c.id), importance: 1 }); D.plague = null; }
  if (D.tide && D.tide.until > turn) {
    const add = [];
    for (const tid of D.tide.tids) for (const n of terr(tid).adj) {
      const nt = s.territories[n]; if (nt.wasteUntil > turn || (nt.owner && knows(s, nt.owner, 'nanite_immune_lattice'))) continue;
      if (r.chance(DOOM.tide.spread)) { waste(s, n); add.push(n); if (nt.owner && s.civilizations[nt.owner].isPlayer) news({ kind: 'doom', text: `The Gray Tide consumes ${terr(n).name}.`, civIds: [nt.owner], territoryId: n, importance: 2 }); break; }
    }
    D.tide.tids = [...new Set([...D.tide.tids, ...add])].sort();
  } else if (D.tide) { news({ kind: 'doom', text: 'The nanite swarm burns itself out. The gray lands will slowly heal.', civIds: alive(s).map(c => c.id), importance: 1 }); D.tide = null; }
  if (D.climateUntil > turn) for (const t of Object.values(s.territories)) if (t.owner && terr(t.id).coastal && !knows(s, t.owner, 'climate_restoration')) t.pop = Math.max(0.3, t.pop * (1 - DOOM.climate.coastLoss));
}
function uprising(s, origin, r, news, { spawnArmy }) {
  const o = s.civilizations[origin]; const lands = owned(s, origin); if (lands.length < 2) return;
  const cap = capitalOf(s, origin);
  const seed = lands.find(t => t.id !== cap && (s.cities[t.id]?.buildings.includes('quantum_vault') || s.cities[t.id]?.buildings.includes('research_lab')))?.id ?? lands.filter(t => t.id !== cap).sort((a, b) => b.pop - a.pop)[0].id;
  const want = Math.max(1, Math.round(lands.length * DOOM.uprising.share));
  const take = [seed]; const seen = new Set(take);
  for (let i = 0; i < take.length && take.length < want; i++) for (const n of terr(take[i]).adj) if (take.length < want && !seen.has(n) && n !== cap && s.territories[n].owner === origin) { seen.add(n); take.push(n); }
  const used = new Set(alive(s).map(c => c.displayName));
  const name = DOOM.machineNames.find(n => !used.has(n)) ?? `Machine Collective ${s.meta.nextIds.civ}`;
  const id = `civ-ai-${String(s.meta.nextIds.civ++).padStart(3, '0')}`;
  const c = makeCiv({ id, displayName: name, cultureId: terr(seed).cultureId, hue: 190, sat: 8, light: 72, rng: r });
  Object.assign(c, { capitalId: seed, foundedTurn: s.turn + 1, eraId: 'future', government: 'synth_collective', isMachine: true, machineUntil: s.turn + 1 + DOOM.uprising.peaceAfter, ideology: 'IDEO_TECHNOCRACY' });
  c.ai.aggression = 1; c.ai.expansion = 1;
  s.civilizations[id] = c;
  s.resources[id] = { food: 600, wood: 400, stone: 800, gold: 2000, influence: 100, manpower: 40 };
  s.research[id] = { known: s.research[origin].known.filter(t => t !== 'alignment_protocols'), current: null, progress: 0, futureLevel: s.research[origin].futureLevel || 0 };
  s.lawsAndDecisions[id] = { laws: [] };
  for (const tid of take) {
    const t = s.territories[tid];
    if (t.governorId && s.greatPeople[t.governorId]) { s.greatPeople[t.governorId].role = 'none'; s.greatPeople[t.governorId].assignment = null; }
    changeRuler(s, t, id); t.integration = 100; t.governorId = null; t.automation = true; t.colony = undefined;
    const city = s.cities[tid]; if (city) { city.siege = null; setGarrison(city, { hover_tank: 1, drone_swarm: 1 }); s.production[tid] = { queue: [] }; }
  }
  for (const a of Object.values(s.armies)) if (a.owner === origin && take.includes(a.territoryId)) a.order = null;
  const best = (ids) => ids.find(u => UNIT_BY_ID[u] && s.research[id].known.includes(UNIT_BY_ID[u].requires)) ?? ids[ids.length - 1];
  spawnArmy(s, id, seed, { [best(['assault_walker', 'hover_tank', 'main_battle_tank'])]: 4, [best(['powered_armour', 'mech_infantry'])]: 4 }, 'Awakened Legion');
  const enemies = new Set([origin]);
  for (const tid of take) for (const n of terr(tid).adj) { const ow = s.territories[n].owner; if (ow && ow !== id) enemies.add(ow); }
  for (const e of enemies) { const R = rel(s, id, e); R.status = 'war'; R.since = s.turn + 1; R.warGoal = { by: id, id: 'uprising', target: null, since: s.turn, taken: 0, score: 0 }; boundOpinion(s, id, e, 'uprising', { atMost: -100 }); boundOpinion(s, e, id, 'uprising', { atMost: -100 }); }
  news({ kind: 'war', text: `${name} rises from the machines of ${o.displayName}, seizes ${take.length} territories, and makes war on ${enemies.size} nation${enemies.size > 1 ? 's' : ''}. It will not make peace for ${DOOM.uprising.peaceAfter} turns.`, civIds: [id, ...enemies], territoryId: seed, importance: 3 });
}
function extinction(s, news, destroyCiv) {
  const D = doomW(s); const ex = DOOM.extinction;
  const survivors = alive(s).filter(c => offWorld(s, c.id).length).map(c => c.id);
  const player = s.playerCivilizationId; const playerSurvives = survivors.includes(player);
  news({ kind: 'doom', text: `MIDNIGHT. The Extinction Event. Earth's nations fall in a single season of fire. ${survivors.length ? `${survivors.length} nation${survivors.length > 1 ? 's' : ''} endure${survivors.length > 1 ? '' : 's'} through colonies beyond Earth.` : 'None had reached the stars.'}`, civIds: alive(s).map(c => c.id), importance: 3 });
  for (const c of alive(s)) {
    const lands = owned(s, c.id);
    if (survivors.includes(c.id)) {
      for (const t of lands) { t.pop = Math.max(0.3, t.pop * ex.survivorPop); t.devastation = Math.max(t.devastation || 0, ex.survivorDevastation); if (s.cities[t.id]) s.cities[t.id].damage = Math.max(s.cities[t.id].damage || 0, 60); }
      for (const a of Object.values(s.armies)) if (a.owner === c.id) for (const u of Object.keys(a.units)) a.units[u] = Math.max(1, Math.floor(a.units[u] / 2));
    } else {
      for (const t of lands) { t.owner = null; t.pop = Math.max(0.3, t.pop * 0.1); t.devastation = 100; t.governorId = null; const city = s.cities[t.id]; if (city) { city.ruins = true; city.buildings = []; city.walls = 0; setGarrison(city); city.siege = null; } }
      destroyCiv(s, c.id, null);
    }
  }
  D.culprits = Object.keys(D.blame || {}).filter(id => D.blame[id] >= DOOM.guilt).sort(); delete D.blame;
  D.extinct = s.turn + 1; D.clock = ex.resetClock; D.warned = 0; D.plague = null; D.tide = null;
  if (playerSurvives) { D.exodus = s.turn + 1; s.victoryStatus = { outcome: 'undetermined' }; }
  else s.victoryStatus = { outcome: 'extinction', turn: s.turn + 1 };
}
