import { corruptionOf,corruptionScandal } from './corruption.js';
/**
 * Honor of Empires — Build 2.1 Skill-Based State Council Automation.
 * Any system that requires ongoing effort can be handed to an appointed Council Minister
 * via a 1-tap AUTO toggle. Effectiveness scales with the Great Person's level and trait match.
 */
import { TECHS, ERA_BY_ID } from '../data/rules.js';
import { COUNCIL_SEAT_BY_ID } from '../data/council.js';
import { councilOf, gpLevel, isSeatUnlocked } from './council.js';
import { canLearn } from './tech.js';
import { setResearch, nextFromQueue } from './research.js';
import { validateOrder, orderCost, applyOrder, upgradeTarget } from './orders.js';
import { missionTargetOk, quoteReligiousMission, runReligiousAction } from './religion.js';
import { faithShares } from './faith_shares.js';
import { opinionOf } from './opinion.js';
import { invalidateMods } from './effects.js';
import { governanceAutomationProposal, quoteGovernanceAutomation, runGovernanceAction } from './governance.js';
import { authorizeAutomationOrder, automationRequests, cancelSeatAutomationRequests } from './automation_approval.js';
import { SPACE_BODIES } from '../data/future.js';
import { spaceOf, COLONY_UNITS, colonyExpeditionCandidates } from './future.js';

export const COUNCIL_AUTO_DESC = {
  steward:        'Proposes political stabilization and anti-corruption reforms, uses paid integration and domestic missions; proposes foreign missions to established communities with permission, preserving reserves.',
  war:            'Auto-upgrades outdated army regiments & rearms armies parked in Smithy/Armorer/Foundry cities.',
  treasury:       'Proposes trade through normal bilateral rules and trade capacity.',
  science:        'Auto-selects the next optimal technology (prioritizing Era Breakthroughs) whenever research is idle.',
  infrastructure: 'Invests surplus in reconstruction using the national decision and cooldown.',
  diplomacy:      'Runs validated reconnaissance against wartime enemies, keeping reserves.',
  logistics:      'Improves reinforcement speed in supplied friendly land; replacements consume manpower.',
  space:          'Coordinates arrivals and proposes satellite development, launches and wartime defense using normal costs and separate approval permissions.',
};

// B975-25: the two founding offices can execute routine duties before Code of Laws.
export const councilAutomationUnlocked=(state,civId,seatId)=>['steward','war'].includes(seatId)||!!state.research?.[civId]?.known?.includes('code_of_laws');
export function isCouncilAuto(state, civId, seatId) {
  const seat = COUNCIL_SEAT_BY_ID[seatId];
  const gp = state.greatPeople?.[councilOf(state,civId)[seatId]];
  if (!seat || !gp?.alive || gp.civId !== civId || !isSeatUnlocked(state,civId,seat) || !councilAutomationUnlocked(state,civId,seatId)) return false;
  return state.councilAuto?.[civId]?.[seatId] !== false;
}

export function toggleCouncilAuto(state, civId, seatId) {
  if (!state?.civilizations?.[civId]?.alive) return { ok: false, reason: 'Your civilization is no longer active.' };
  const seat = COUNCIL_SEAT_BY_ID[seatId];
  if (!seat || !isSeatUnlocked(state, civId, seat)) return { ok: false, reason: 'This Council seat is not unlocked yet.' };
  if (!councilAutomationUnlocked(state,civId,seatId)) return { ok: false, reason: 'Requires technology: Code of Laws.' };
  state.councilAuto ??= {};
  state.councilAuto[civId] ??= {};
  const seats = councilOf(state, civId);
  if (!seats[seatId]) return { ok: false, reason: 'Appoint a Great Person to this Council seat first.' };
  const next = !isCouncilAuto(state, civId, seatId);
  state.councilAuto[civId][seatId] = next;
  if(!next)cancelSeatAutomationRequests(state,civId,seatId);
  return { ok: true, enabled: next, summary: `${COUNCIL_SEAT_BY_ID[seatId]?.area || seatId}: Auto-management ${next ? 'ENABLED' : 'PAUSED'}.` };
}

/** Run automated actions each turn for every staffed Council seat with AUTO enabled. */
export function runCouncilAutomation(state, newsFn, ctx = {}) {
  const pid = state.playerCivilizationId;
  const civ = state.civilizations?.[pid];
  if (!civ?.alive) return;
  const res = state.resources?.[pid];
  if (!res) return;

  const skillOf = seatId => councilAutomationSkill(state,pid,seatId);
  const era = ERA_BY_ID[civ.eraId]?.index || 0;
  const spending=civ.automationPolicy?.spending??3, reserveFactor=[2.2,1.7,1.3,1,.75,.5][spending]??1;
  const reserve = Object.fromEntries(Object.entries({gold:60+25*era,influence:20+5*era,food:20,wood:20,stone:20}).map(([k,v])=>[k,Math.ceil(v*reserveFactor)]));
  const spare = cost => Object.entries(cost || {}).every(([k,v])=>(res[k]||0)>=v+(reserve[k]||0));
  const attempt = (payload, sourceSeat) => {
    const o={...payload,civId:pid,expectedTurn:state.turn,orderId:'council-'+state.turn+'-'+payload.type};
    const cost = orderCost(state,o);
    if (validateOrder(o,state,[])!==true || !spare(cost)) return false;
    if ((o.type==='diplomacy'&&!ctx.diplomacy)||(o.type==='covert_op'&&!ctx.covertOp)) return false;
    if (!authorizeAutomationOrder(state,pid,o,cost,sourceSeat)) return false;
    applyOrder(state,o,{...ctx,news:newsFn||(()=>{})});
    invalidateMods(pid);
    return true;
  };
  if (skillOf('science')>0) {
    const R=state.research?.[pid];
    if (R&&!R.current&&!nextFromQueue(R,state,pid)) {
      const avail=TECHS.filter(t=>canLearn(state,pid,t.id));
      avail.sort((a,b)=>Number(!!b.breakthrough)-Number(!!a.breakthrough)||(a.cost||0)-(b.cost||0));
      if (avail.length) setResearch(R,avail[0].id);
    }
  }
  if (skillOf('war')>0) {
    let done=false;
    for (const a of Object.values(state.armies||{})) {
      if (a.owner!==pid||a.automationOverride===false||state.territories?.[a.territoryId]?.owner!==pid||state.cities?.[a.territoryId]?.siege||a.lowSupply) continue;
      if (attempt({type:'rearm_army',armyId:a.id},'war')) {done=true;break;}
      for (const uid of Object.keys(a.units||{})) {
        if (upgradeTarget(state,pid,uid)&&attempt({type:'upgrade_units',armyId:a.id,unitId:uid},'war')) {done=true;break;}
      }
      if (done) break;
    }
  }
  if (skillOf('steward')>0) {
    if(corruptionOf(state,pid)>=25||corruptionScandal(state,pid)){
      // One anti-corruption proposal at a time: the steward asks once, not four times in a row.
      const asking=()=>automationRequests(state,pid).some(r=>String(r.category).startsWith('decision:integrity_'));
      for(const decisionId of ['integrity_reform','integrity_inquiry','integrity_pay','integrity_faith']){if(asking()||attempt({type:'decision',decisionId},'steward'))break;}
    }
    const political=state.research?.[pid]?.known?.includes('code_of_laws')?governanceAutomationProposal(state,pid):null;
    if(political){
      const q=quoteGovernanceAutomation(state,pid,political.action,political.system);
      if(q.ok&&spare(q.cost)&&authorizeAutomationOrder(state,pid,political,q.cost,'steward')){
        const result=runGovernanceAction(state,pid,political.action);
        if(result.ok){invalidateMods(pid);newsFn?.({kind:'politics',text:result.summary,civIds:[pid],importance:1});}
      }
    }
    const owned=Object.values(state.territories||{}).filter(t=>t.owner===pid);
    const target=owned.filter(t=>(t.integration??100)<100).sort((a,b)=>(a.integration??100)-(b.integration??100)||a.id.localeCompare(b.id))[0];
    if (target) attempt({type:'integrate',territoryId:target.id},'steward');
    if(civ.faith){
      const targets=owned.filter(t=>missionTargetOk(state,pid,t.id)===true).sort((a,b)=>(faithShares(a)[civ.faith]||0)-(faithShares(b)[civ.faith]||0)||a.id.localeCompare(b.id));
      // Domestic unity takes priority. Only consider foreign missions to known peaceful
      // nations, and let the same mission quote enforce border/community and faith rules.
      const foreignTargets=targets.length||!state.research?.[pid]?.known?.includes('code_of_laws')?[]:Object.values(state.territories||{}).filter(t=>{
        if(!t.owner||t.owner===pid||!state.civilizations?.[t.owner]?.alive)return false;
        const relation=state.diplomacy?.[[pid,t.owner].sort().join('|')];
        return !!relation&&relation.status!=='war'&&relation.status!=='unknown'&&
          (faithShares(t)[civ.faith]||0)>0&&missionTargetOk(state,pid,t.id)===true;
      }).sort((a,b)=>(faithShares(b)[civ.faith]||0)-(faithShares(a)[civ.faith]||0)||a.id.localeCompare(b.id));
      const mission=targets[0]||foreignTargets[0];
      if(mission){
        const q=quoteReligiousMission(state,pid,mission.id);
        const payload={type:'religious_mission',targetId:mission.id,faith:civ.faith,foreign:mission.owner!==pid,targetOwner:mission.owner};
        if(q.ok&&spare(q.cost)&&authorizeAutomationOrder(state,pid,payload,q.cost,'steward')){
          const result=runReligiousAction(state,pid,'send_mission',{targetId:mission.id},newsFn);
          if(result.ok){invalidateMods(pid);newsFn?.({kind:'faith',text:result.summary,civIds:[pid],territoryId:mission.id,importance:1});}
        }
      }
    }
  }
  if (skillOf('diplomacy')>0) {
    for (const [key,rel] of Object.entries(state.diplomacy||{})) {
      if (rel.status!=='war'||!key.split('|').includes(pid)) continue;
      const other=key.split('|').find(id=>id!==pid);
      if ((state.spyReveals?.[pid]?.[other]||0)<=state.turn&&attempt({type:'covert_op',targetCivId:other,opId:'recon'},'diplomacy')) break;
    }
  }
  if (skillOf('infrastructure')>0&&Object.values(state.territories||{}).some(t=>t.owner===pid&&!state.cities?.[t.id]?.siege&&((t.devastation||0)>=20||(state.cities?.[t.id]?.damage||0)>=20))) attempt({type:'decision',decisionId:'rebuild_lands'},'infrastructure');
  if (skillOf('treasury')>0) {
    for (const [key,rel] of Object.entries(state.diplomacy||{})) {
      if (!key.split('|').includes(pid)||rel.status==='war'||rel.trade) continue;
      const other=key.split('|').find(id=>id!==pid);
      if (opinionOf(state,other,pid)>=15&&attempt({type:'diplomacy',action:'propose_trade',targetCivId:other},'treasury')) break;
    }
  }
  // Logistics uses the ordinary manpower-backed reinforcement pipeline.
  // SPACE MINISTER: routine travel coordination plus a single lawful investment proposal.
  if(skillOf('space')>0){
    const colonies=spaceOf(state,pid).colonies;
    for(const col of colonies)if(col.arriveTurn>state.turn+1&&state.turn%2===0)col.arriveTurn-=1;
    const wartime=Object.entries(state.diplomacy||{}).some(([k,r])=>k.split('|').includes(pid)&&r.status==='war');
    const defenses=wartime?colonies.flatMap(col=>[{type:'fortify_colony',bodyId:col.body,expectedDefense:col.defenseLevel||0},...COLONY_UNITS.map(unitId=>({type:'recruit_colony',bodyId:col.body,unitId}))]):[];
    const transfers=wartime?colonies.flatMap(col=>colonyExpeditionCandidates(state,pid,col).filter(o=>o.type==='transfer_colony_force'&&(spaceOf(state,pid).colonies.find(c=>c.body===o.targetBodyId)?.defenseLevel||0)> (col.defenseLevel||0))):[];
    const candidates=[...defenses,...transfers,...colonies.map(col=>({type:'develop_colony',bodyId:col.body,expectedLevel:col.level})),...SPACE_BODIES.map(b=>({type:'launch_colony',bodyId:b.id}))];
    const ready=candidates.find(p=>{const o={...p,civId:pid,orderId:'space-probe'};return validateOrder(o,state,[])===true&&spare(orderCost(state,o));});
    if(ready)attempt(ready,'space');
  }
}

/** Skill improves lawful execution, not permission to evade costs. */
export function councilAutomationSkill(state,civId,seatId) {
  if (!isCouncilAuto(state,civId,seatId)) return 0;
  const gp=state.greatPeople?.[councilOf(state,civId)[seatId]],seat=COUNCIL_SEAT_BY_ID[seatId];
  if (!gp?.alive||gp.civId!==civId||!seat||!isSeatUnlocked(state,civId,seat)) return 0;
  return Math.max(1,gpLevel(gp,state,civId)||1)*(seat.preferredTraits?.includes(gp.trait)?1.3:1);
}
