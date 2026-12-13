
import {UNIT_BY_ID} from '../data/rules.js';
import {aircraftPerWing,airRoleProfile} from '../sim/military_industry.js';
import {orbitalFleetPower} from '../sim/galactic_war.js';
import {airBases} from '../sim/systems.js';
import {AIR_MISSIONS} from '../sim/warfare_24.js';
import {countArmiesMen} from '../sim/battle_reports.js';
export const isSortieDomain=d=>d==='air'||d==='orbital';
// Production air reports are keyed by sorted civ IDs, not by the human player's side.
export function blueRedReport(r,playerId){
 if(!r||r.attackerId===playerId)return r;
 if(r.defenderId!==playerId)return r;
 const copy={...r};
 for(const k of Object.keys(r))if(k.startsWith('attacker')){
  const other='defender'+k.slice(8);if(other in r){copy[k]=r[other];copy[other]=r[k];}
 }
 return copy;
}
export function forceSnapshot(lab,side){
 const s=lab.state,id=side==='blue'?lab.playerId:lab.enemyId,a=s.armies[side==='blue'?'lab-blue':'lab-red'];
 const holder=side==='red'&&lab.domain==='siege'?{units:s.territories[lab.target]?.owner===lab.enemyId?s.cities[lab.target]?.garrison||{}:{},hp:{}}:a;
 const entries=Object.entries(holder?.units||{}).filter(([,n])=>n>0);
 const stacks=entries.reduce((n,[,v])=>n+v,0);
 const effective=entries.reduce((n,[u,v])=>n+v*Math.max(0,Math.min(1,holder?.hp?.[u]??1)),0);
 const aircraft=entries.reduce((n,[u,v])=>n+Math.min(v*aircraftPerWing(UNIT_BY_ID[u]),holder?.labAircraft?.[u]??v*aircraftPerWing(UNIT_BY_ID[u])),0);
 const fighters=entries.reduce((n,[u,v])=>n+v*Math.max(0,Math.min(1,holder?.hp?.[u]??1))*(airRoleProfile(UNIT_BY_ID[u]).fighter||0),0);
 let power=0;
 if(lab.domain==='orbital')power=orbitalFleetPower(s,id);
 if(lab.domain==='air'){const bases=airBases(s).get(id)||[];const m=AIR_MISSIONS[s.civilizations[id]?.airMission||'superiority']||AIR_MISSIONS.superiority;power=bases.reduce((n,b)=>n+(b.fight||0)*(b.radar||1)*(m.airAtMult||1),0);}
 return {stacks,effective,aircraft,fighters,power,personnel:countArmiesMen(holder?[holder]:[])};
}
export function initialBattleMetrics(lab){return {blue:forceSnapshot(lab,'blue'),red:forceSnapshot(lab,'red')};}
export function sortieOutcome(lab,after,report){
 const d=lab.domain,turn=lab.state.turn;
 const start=lab.initialMetrics;
 const blue=after.blue,red=after.red;
 const strength=x=>d==='air'?x.fighters:x.effective;
 const initialBlue=strength(start.blue),initialRed=strength(start.red);
 const br=initialBlue>0?strength(blue)/initialBlue:0,rr=initialRed>0?strength(red)/initialRed:0;
 const winner=side=>side==='blue'?lab.playerId:lab.enemyId;
 if(!report||report.turn!==turn){
  // No interceptor/fleet contact is an honest terminal result, not an invisible endless loop.
  return {status:'complete',reason:'No opposing combat contact',winnerId:null};
 }
 if(br<=.25||rr<=.25){
  const side=br<=.25&&rr<=.25?null:rr<=.25?'blue':'red';
  return {status:'complete',reason:side?(d==='air'?'Opposing fighters combat-ineffective':'Opposing fleet disengages'):'Both forces combat-ineffective',winnerId:side?winner(side):null};
 }
 const ratio=blue.power/Math.max(1,red.power);
 const decisive=ratio>=1.75?'blue':ratio<=1/1.75?'red':null;
 lab.dominantRounds=decisive&&lab.dominantSide===decisive?(lab.dominantRounds||0)+1:decisive?1:0;lab.dominantSide=decisive;
 // Finish an orbital phase cycle before declaring superiority; sorties already resolve a full cycle.
 const atAssessment=d==='air'||turn%4===0;
 if(atAssessment&&lab.dominantRounds>=2)return {status:'complete',reason:d==='air'?'Air superiority secured':'Orbital superiority secured',winnerId:winner(decisive)};
 // An isolated engagement has a limited sortie/operations window. A contested battle ends
 // inconclusively rather than inventing victory or destroying intact reserves.
 const limit=d==='air'?6:8;
 if(turn>=limit){const edge=ratio>=1.25?'blue':ratio<=.8?'red':null;return {status:'complete',reason:edge?'Operational window ended: advantage secured':'Operational window ended: contested',winnerId:edge?winner(edge):null};}
 return null;
}
export function recordLabRound(lab,before){
 const after=initialBattleMetrics(lab),s=lab.state,d=lab.domain;
 const raw=d==='air'?s.airBattleReports.at(-1):d==='orbital'?s.orbitalBattleReports.at(-1):s.battleReports.at(-1);
 const report=blueRedReport(raw,lab.playerId);
 const e=lab.key?s.activeEngagements?.[lab.key]:null;
 const losses={};
 for(const side of ['blue','red']){
  const a=after[side],b=before[side],i=lab.initialMetrics[side];
  const kind=d==='air'?'aircraft':d==='orbital'?'stacks':'personnel';
  losses[side]={round:Math.max(0,b[kind]-a[kind]),total:Math.max(0,i[kind]-a[kind]),effectiveDamage:Math.max(0,b.effective-a.effective),remaining:a[kind],readiness:i.effective?100*a.effective/i.effective:0};
 }
 const power=isSortieDomain(d)?{blue:after.blue.power,red:after.red.power}:e?.lastRound?{blue:e.lastRound.attackerStrength,red:e.lastRound.defenderStrength}:null;
 const round={turn:s.turn,losses,power,report:report?.turn===s.turn?report:null,metrics:{before,after}};
 lab.roundHistory.push(round);
 if(isSortieDomain(d))lab.outcome=sortieOutcome(lab,after,report);
 return round;
}
