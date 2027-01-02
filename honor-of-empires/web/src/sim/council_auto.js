import { personAttributes } from './person_attributes.js';
import { corruptionOf,corruptionScandal } from './corruption.js';
/**
 * Honor of Empires — Build 2.1 Skill-Based State Council Automation.
 * Any system that requires ongoing effort can be handed to an appointed Council Minister
 * via a 1-tap AUTO toggle. Effectiveness scales with the Great Person's level and trait match.
 */
import { TECHS, ERA_BY_ID, UNIT_BY_ID, DECISION_BY_ID, LAW_BY_ID } from '../data/rules.js';
import { COUNCIL_SEAT_BY_ID, COUNCIL_SEATS } from '../data/council.js';
import { governmentSeats } from './government_councils.js';
import { councilOf, isSeatUnlocked } from './council.js';
import { canLearn } from './tech.js';
import { setResearch, nextFromQueue } from './research.js';
import { validateOrder, orderCost, applyOrder, upgradeTarget } from './orders.js';
import { missionTargetOk, quoteReligiousMission, runReligiousAction, religiousLeader, wiseStance } from './religion.js';
import { faithShares } from './faith_shares.js';
import { opinionOf } from './opinion.js';
import { invalidateMods, isFleet, isAirGroup, strategicIncome, nationStability, knows } from './effects.js';
import { aiLawChoice, aiDecisionChoice } from './laws.js';
import { aiTreasuryOrders, landTaxWish } from './taxation.js';
import { dutyActor, holderOf, seatActs, officeCanAct, noteDeed } from './duties.js';
import { aiSpyChoice, COVERT_OP_BY_ID } from './espionage.js';
import { bestCandidate, canGainGreatPerson, recruitCost } from './great_people.js';
import { aiMissileSeries, MISSILE_BY_ID } from './bombardment.js';
import { quoteStrategicPurchase, sellResource } from './resource_market.js';
import { buyStrategicResource, buyMaterials, materialsCost, MATERIALS } from './warfare_24.js';
import { grossGold, aiSpendingOrders } from './spending.js';
import { PROGRAMME_BY_ID } from '../data/spending.js';
import { setGalacticDoctrine, galacticOpEligibility, galacticOpCost, executeGalacticOp, GALACTIC_OP_BY_ID } from './galactic_war.js';
import { governanceAutomationProposal, quoteGovernanceAutomation, runGovernanceAction } from './governance.js';
import { authorizeAutomationOrder, automationRequests, cancelSeatAutomationRequests } from './automation_approval.js';
import { SPACE_BODIES } from '../data/future.js';
import { spaceOf, COLONY_UNITS, colonyExpeditionCandidates } from './future.js';

export const COUNCIL_AUTO_DESC = {
  steward:        'Keeps the country calm, fights corruption, settles new land and sends missions. Asks you before going abroad.',
  war:            'Gives better weapons to armies that stand in a city with a smith or an arms factory.',
  treasury:       'Offers trade to nations that like you, as long as you have room for more routes.',
  science:        'Picks the next technology when nothing is being researched, first those that lead to the next age.',
  infrastructure: 'Uses spare gold to rebuild damaged land.',
  diplomacy:      'Sends spies to look at your enemies in war.',
  logistics:      'Fills up losses faster while an army stands on your own land.',
  space:          'Runs your outposts and suggests launches and defenses in space.',
};

// B975-25: the founding offices can execute routine duties before Code of Laws.
export const councilAutomationUnlocked=officeCanAct;
export const isCouncilAuto=(state,civId,seatId)=>!!holderOf(state,civId,seatId)&&officeCanAct(state,civId,seatId)&&seatActs(state,civId,seatId);
/** One line for the official's desk about an order they gave. */
function deedText(state,o) {
  const place=state.cities?.[o.territoryId||o.targetId]?.name||state.armies?.[o.armyId]?.name||state.civilizations?.[o.targetCivId]?.displayName||'';
  const what={recruit:`Raised ${o.count} × ${UNIT_BY_ID[o.unitId]?.name} in`,form_army:'Sent an army into the field from',seek_great_person:'Called a new person into service',toggle_law:o.on?`Passed a law: ${LAW_BY_ID[o.lawId]?.name}`:`Repealed a law: ${LAW_BY_ID[o.lawId]?.name}`,set_tax:`Set the ${o.kind||'land'} tax to ${o.rate}%`,repay_loan:'Paid back the loan',rush_work:'Paid overtime in',rush_wonder:'Paid overtime on the wonder',integrate:'Joined to the realm:',rearm_army:'Rearmed',upgrade_units:`Upgraded ${UNIT_BY_ID[o.unitId]?.name||'troops'} of`,decision:DECISION_BY_ID[o.decisionId]?.name,covert_op:`${COVERT_OP_BY_ID[o.opId]?.name}:`,
    set_programme:`${o.level?'Set':'Ended'} a program: ${PROGRAMME_BY_ID[o.programmeId]?.name}`,build_missiles:`Built a series: ${MISSILE_BY_ID[o.kind]?.name||'Nuclear warheads'}`,diplomacy:{propose_trade:'Proposed trade to',propose_map_exchange:'Offered to exchange maps with',propose_intelligence_sharing:'Offered shared intelligence to'}[o.action]}[o.type]||o.type.replace(/_/g,' ');
  return `${what} ${place}`.trim();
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
  return { ok: true, enabled: next, summary: `${COUNCIL_SEAT_BY_ID[seatId]?.area || seatId}: ${next ? 'runs by itself now' : 'waits for your orders'}.` };
}

/** Run automated actions each turn for every staffed Council seat with AUTO enabled. */
export function runCouncilAutomation(state, newsFn, ctx = {}) {
  const pid = state.playerCivilizationId;
  const civ = state.civilizations?.[pid];
  if (!civ?.alive||civ.isPlayer===false) return;   // a nation the computer plays plans for itself
  const res = state.resources?.[pid];
  if (!res) return;

  const duty = id => dutyActor(state,pid,id);
  const era = ERA_BY_ID[civ.eraId]?.index || 0;
  const spending=civ.automationPolicy?.spending??3, reserveFactor=[2.2,1.7,1.3,1,.75,.5][spending]??1;
  const baseReserve = Object.fromEntries(Object.entries({gold:60+25*era,influence:20+5*era,food:20,wood:20,stone:20}).map(([k,v])=>[k,Math.ceil(v*reserveFactor)]));
  // each official keeps back as much as you told them to
  const spare = (cost, who) => Object.entries(cost || {}).every(([k,v])=>v<=0||(res[k]||0)>=v+(baseReserve[k]||0)*(who?.approach?.reserve??1));
  const attempt = (payload, who) => {
    const sourceSeat = who.seatId;
    const o={...payload,civId:pid,expectedTurn:state.turn,orderId:'council-'+state.turn+'-'+payload.type};
    const cost = orderCost(state,o);
    if (validateOrder(o,state,[])!==true || !spare(cost,who)) return false;
    if ((o.type==='diplomacy'&&!ctx.diplomacy)||(o.type==='covert_op'&&!ctx.covertOp)) return false;
    if (!authorizeAutomationOrder(state,pid,o,cost,sourceSeat)) return false;
    applyOrder(state,o,{...ctx,news:newsFn||(()=>{})});
    noteDeed(state,pid,sourceSeat,deedText(state,o));
    invalidateMods(pid);
    return true;
  };
  let who;
  if (who=duty('research')) {
    const R=state.research?.[pid];
    if (R&&!R.current&&!nextFromQueue(R,state,pid)) {
      const avail=TECHS.filter(t=>canLearn(state,pid,t.id));
      avail.sort((a,b)=>Number(!!b.breakthrough)-Number(!!a.breakthrough)||(a.cost||0)-(b.cost||0));
      if (avail.length) { setResearch(R,avail[0].id); noteDeed(state,pid,who.seatId,`Began to study ${avail[0].name}`); }
    }
  }
  // new weapons: each service looks after its own
  for (const [id,mine] of [['equip',a=>!isFleet(a)&&!isAirGroup(a)],['refit',isFleet],['jets',isAirGroup]]) {
    who=duty(id); if(!who)continue;
    let done=false;
    for (const a of Object.values(state.armies||{})) {
      if (a.owner!==pid||!mine(a)||a.automationOverride===false||state.territories?.[a.territoryId]?.owner!==pid||state.cities?.[a.territoryId]?.siege||a.lowSupply) continue;
      if (attempt({type:'rearm_army',armyId:a.id},who)) {done=true;break;}
      for (const uid of Object.keys(a.units||{})) {
        if (upgradeTarget(state,pid,uid)&&attempt({type:'upgrade_units',armyId:a.id,unitId:uid},who)) {done=true;break;}
      }
      if (done) break;
    }
  }
  // whoever fills the vacant posts also calls new people, while the influence lasts
  const vacant=duty('court')&&canGainGreatPerson(state,pid)&&[...COUNCIL_SEATS,...governmentSeats(civ.government)].some(x=>isSeatUnlocked(state,pid,x)&&!holderOf(state,pid,x.id));
  const forPeople=vacant?recruitCost(state,pid)+baseReserve.influence:0;   // decrees leave this much for the next official
  if ((who=duty('court'))&&ctx.spawnGreatPerson&&canGainGreatPerson(state,pid)&&!Object.values(state.greatPeople||{}).some(g=>g.alive&&g.civId===pid&&(!g.role||g.role==='none'))) {
    const pick=bestCandidate(state,pid,Math.max(0,(res.influence||0)-baseReserve.influence*who.approach.reserve));
    if (pick) attempt({type:'seek_great_person',candidate:pick.serial},who);
  }
  const atWarNow=Object.entries(state.diplomacy||{}).some(([k,r])=>r.status==='war'&&k.split('|').includes(pid));
  if ((who=duty('muster'))&&ctx.muster) {
    const plan=ctx.muster(state,pid,{reserve:who.approach.reserve});
    if (who.alone) for (const o of plan) attempt(o,atWarNow?{...who,approach:{...who.approach,reserve:who.approach.reserve*.25}}:who);   // in war the last gold goes to the army
    else if (plan.length&&!automationRequests(state,pid).some(r=>r.sourceSeat===who.seatId)&&state.turn%3===0) attempt(plan[0],who);
  }
  if (who=duty('realm')) {
    if(corruptionOf(state,pid)>=25||corruptionScandal(state,pid)){
      // One anti-corruption proposal at a time: the steward asks once, not four times in a row.
      const asking=()=>automationRequests(state,pid).some(r=>String(r.category).startsWith('decision:integrity_'));
      for(const decisionId of ['integrity_reform','integrity_inquiry','integrity_pay','integrity_faith']){if(asking()||attempt({type:'decision',decisionId},who))break;}
    }
    const political=state.research?.[pid]?.known?.includes('code_of_laws')?governanceAutomationProposal(state,pid):null;
    if(political){
      const q=quoteGovernanceAutomation(state,pid,political.action,political.system);
      if(q.ok&&spare(q.cost,who)&&authorizeAutomationOrder(state,pid,political,q.cost,who.seatId)){
        const result=runGovernanceAction(state,pid,political.action);
        if(result.ok){invalidateMods(pid);newsFn?.({kind:'politics',text:result.summary,civIds:[pid],importance:1});}
      }
    }
    const owned=Object.values(state.territories||{}).filter(t=>t.owner===pid);
    const target=owned.filter(t=>(t.integration??100)<100).sort((a,b)=>(a.integration??100)-(b.integration??100)||a.id.localeCompare(b.id))[0];
    if (target) attempt({type:'integrate',territoryId:target.id},who);
  }
  if (who=duty('faith')) {
    const owned=Object.values(state.territories||{}).filter(t=>t.owner===pid);
    if(civ.faith){
      // a good religious leader also chooses how the state treats the faiths of its people
      const best=religiousLeader(state,pid),want=best&&(personAttributes(best).faith??50)>=60?wiseStance(state,pid):null;
      if(want&&spare({influence:10},who)&&want!==(state.religion?.[pid]?.stance||'balanced')&&authorizeAutomationOrder(state,pid,{type:'religious_stance',stance:want},{influence:10},who.seatId)){
        const result=runReligiousAction(state,pid,'set_rel_stance',{stance:want},newsFn);if(result.ok)invalidateMods(pid);
      }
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
        if(q.ok&&spare(q.cost,who)&&authorizeAutomationOrder(state,pid,payload,q.cost,who.seatId)){
          const result=runReligiousAction(state,pid,'send_mission',{targetId:mission.id},newsFn);
          if(result.ok){invalidateMods(pid);newsFn?.({kind:'faith',text:result.summary,civIds:[pid],territoryId:mission.id,importance:1});}
        }
      }
    }
  }
  if (who=duty('spies')) {
    for (const [key,rel] of Object.entries(state.diplomacy||{})) {
      if (rel.status!=='war'||!key.split('|').includes(pid)) continue;
      const other=key.split('|').find(id=>id!==pid);
      if ((state.spyReveals?.[pid]?.[other]||0)<=state.turn&&attempt({type:'covert_op',targetCivId:other,opId:'recon'},who)) break;
    }
    // a spy service of its own also builds networks in peace
    if (!who.covering&&state.turn%4===0) { const o=aiSpyChoice(state,pid); if (o) attempt({type:'covert_op',targetCivId:o.targetId,opId:o.opId},who); }
  }
  if ((who=duty('envoys'))&&state.turn%5===0) {
    const friends=Object.entries(state.diplomacy||{}).filter(([k,r])=>k.split('|').includes(pid)&&r.status==='peace').map(([k])=>k.split('|').find(x=>x!==pid)).filter(o=>state.civilizations?.[o]?.alive&&!state.civilizations[o].isTribe).sort((a,b)=>opinionOf(state,b,pid)-opinionOf(state,a,pid)||a.localeCompare(b)).slice(0,3);
    for (const o of friends) if (opinionOf(state,o,pid)>=35&&attempt({type:'diplomacy',action:'propose_intelligence_sharing',targetCivId:o},who)||opinionOf(state,o,pid)>=15&&attempt({type:'diplomacy',action:'propose_map_exchange',targetCivId:o},who)) break;
  }
  const waiting=kind=>automationRequests(state,pid).some(r=>String(r.category).startsWith(kind));   // one question of a kind at a time
  // an official who asks first brings one question at a time, and none on the turn you said no
  const patient=w=>w.alone||!automationRequests(state,pid).some(r=>r.sourceSeat===w.seatId)&&!Object.values(state.automationApproval?.[pid]?.declined||{}).some(until=>until===state.turn+5);
  // The same judgement the computer's nations use, for a player who leaves this to an official
  if ((who=duty('laws'))&&patient(who)) {
    if (state.turn%3===0&&!waiting('order:toggle_law')) { const law=aiLawChoice(state,pid,atWarNow,{official:true}); if (law) attempt({type:'toggle_law',...law},who); }
    if ((who.alone||state.turn%4===0)&&patient(who)&&!waiting('decision:')) {
      const possible=d=>{const o={type:'decision',decisionId:d.id,civId:pid,expectedTurn:state.turn,orderId:'council-probe'};const cost=orderCost(state,o);return validateOrder(o,state,[])===true&&spare(cost,who)&&(!cost.influence||(res.influence||0)-cost.influence>=forPeople)&&(!atWarNow||(cost.gold||0)<=(res.gold||0)*.1);};
      const act=aiDecisionChoice(state,pid,possible,atWarNow,{official:true}); if (act) attempt({type:'decision',...act},who);
    }
  }
  if ((who=duty('rebuild'))&&Object.values(state.territories||{}).some(t=>t.owner===pid&&!state.cities?.[t.id]?.siege&&((t.devastation||0)>=20||(state.cities?.[t.id]?.damage||0)>=20))) attempt({type:'decision',decisionId:'rebuild_lands'},who);
  if (who=duty('trade')) {
    for (const [key,rel] of Object.entries(state.diplomacy||{})) {
      if (!key.split('|').includes(pid)||rel.status==='war'||rel.trade) continue;
      const other=key.split('|').find(id=>id!==pid);
      if (opinionOf(state,other,pid)>=(who.alone?-5:15)&&attempt({type:'diplomacy',action:'propose_trade',targetCivId:other},who)) break;
    }
  }
  const income=()=>Math.max(1,grossGold(state,pid));
  if ((who=duty('taxes'))&&patient(who)) {
    const mine=Object.values(state.territories||{}).filter(t=>t.owner===pid).length, tax=civ.taxRate??50;
    if (knows(state,pid,'currency')) {
      const wish=landTaxWish({stability:nationStability(state,pid),stress:res.gold<Math.max(35,mine*5),atWar:atWarNow,perProvince:res.gold/Math.max(1,mine)}), rate=tax+Math.max(-5,Math.min(5,wish-tax));
      if (rate!==tax&&(who.alone||Math.abs(wish-tax)>=10)) attempt({type:'set_tax',rate:who.alone?rate:wish},who);
    }
    for (const o of aiTreasuryOrders(state,pid,income(),{official:true})) if (o.type!=='take_loan'&&patient(who)) attempt(o,who);   // borrowing stays with the player
  }
  if (who=duty('programmes')) {
    const plan=aiSpendingOrders(state,pid,income()*who.approach.reserve,{official:true});
    for (const o of who.alone?plan:patient(who)?plan.slice(0,1):[]) attempt(o,who);
  }
  if ((who=duty('buying'))&&!civ.isTribe) {
    const si=strategicIncome(state,pid);
    for (const id of new Set([...Object.keys(civ.shortages||{}),...si.revealed.filter(k=>(si.burn[k]||0)>0&&(res[k]||0)<si.burn[k]*2)])) {
      const q=quoteStrategicPurchase(state,pid,id,5,[],si); if (!q.ok||!spare({gold:q.cost},who)||q.cost>res.gold*0.25) continue;
      if (buyStrategicResource(state,pid,id,5).ok) noteDeed(state,pid,who.seatId,`Bought 5 ${id} for ${q.cost} gold`);
    }
    if ((res.stone||0)<200&&ctx.storeCap) { const lots=10,price=materialsCost(state,pid,'stone',lots); if (price<=res.gold*0.1&&spare({gold:price},who)&&buyMaterials(state,pid,'stone',lots,ctx.storeCap(state,pid)-(res.stone||0)).ok) noteDeed(state,pid,who.seatId,`Bought ${lots*MATERIALS.lot} stone for ${price} gold`); }
  }
  if ((who=duty('selling'))&&ctx.storeCap) {
    const room=ctx.storeCap(state,pid);
    for (const id of ['food','wood','stone']) if ((res[id]||0)>room*0.95&&sellResource(state,pid,id,50).ok) noteDeed(state,pid,who.seatId,`Sold 50 ${id} from full stores`);
  }
  if ((who=duty('arsenal'))&&state.turn%2===0) { const o=aiMissileSeries(state,pid,res.gold-income()*6*who.approach.reserve); if (o) attempt({type:'build_missiles',kind:o.kind},who); }
  if (who=duty('orbit')) {
    if (!civ.galacticDoctrine&&(res.influence||0)>=60&&setGalacticDoctrine(state,pid,'imperial_armada').ok) noteDeed(state,pid,who.seatId,'Chose a doctrine for the orbital fleets');
    const foes=Object.entries(state.diplomacy||{}).filter(([k,r])=>r.status==='war'&&k.split('|').includes(pid)).map(([k])=>k.split('|').find(x=>x!==pid));
    if (foes.length) {
      const aims=new Set(Object.values(state.armies||{}).filter(a=>a.owner===pid&&a.order?.stance==='attack').map(a=>a.order.targetId));
      const spots=[...aims,...foes.map(f=>state.civilizations[f]?.capitalId)].filter(t=>foes.includes(state.territories?.[t]?.owner)&&(!ctx.sees||ctx.sees(state,pid,t)));
      strike: for (const tid of spots) for (const op of ['turbolaser_barrage','orbital_drop','orbital_blockade']) if (galacticOpEligibility(state,pid,tid,op)===true&&spare(galacticOpCost(state,pid,op),who)) { const r=executeGalacticOp(state,pid,tid,op,newsFn); if (r.ok) { invalidateMods(pid); noteDeed(state,pid,who.seatId,r.summary||GALACTIC_OP_BY_ID[op].name); break strike; } }
    }
  }
  // Logistics uses the ordinary manpower-backed reinforcement pipeline.
  // SPACE MINISTER: routine travel coordination plus a single lawful investment proposal.
  if(who=duty('colonies')){
    const colonies=spaceOf(state,pid).colonies;
    for(const col of colonies)if(col.arriveTurn>state.turn+1&&state.turn%2===0)col.arriveTurn-=1;
    const wartime=Object.entries(state.diplomacy||{}).some(([k,r])=>k.split('|').includes(pid)&&r.status==='war');
    const defenses=wartime?colonies.flatMap(col=>[{type:'fortify_colony',bodyId:col.body,expectedDefense:col.defenseLevel||0},...COLONY_UNITS.map(unitId=>({type:'recruit_colony',bodyId:col.body,unitId}))]):[];
    const transfers=wartime?colonies.flatMap(col=>colonyExpeditionCandidates(state,pid,col).filter(o=>o.type==='transfer_colony_force'&&(spaceOf(state,pid).colonies.find(c=>c.body===o.targetBodyId)?.defenseLevel||0)> (col.defenseLevel||0))):[];
    const candidates=[...defenses,...transfers,...colonies.map(col=>({type:'develop_colony',bodyId:col.body,expectedLevel:col.level})),...SPACE_BODIES.map(b=>({type:'launch_colony',bodyId:b.id}))];
    const ready=candidates.find(p=>{const o={...p,civId:pid,orderId:'space-probe'};return validateOrder(o,state,[])===true&&spare(orderCost(state,o),who);});
    if(ready)attempt(ready,who);
  }
}

