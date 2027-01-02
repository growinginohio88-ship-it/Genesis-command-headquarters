import { isFleet, isAirGroup, unitCount, unitsStrength } from './effects.js';
import { countArmiesMen } from './battle_reports.js';
import { pairKey } from './util.js';
const live=(s,e,a,id)=>a?.owner===id&&a.territoryId===e.territoryId&&!isAirGroup(a)&&isFleet(a)===!!e.naval&&unitCount(a.units)>0;
export const engagementAtWar=(s,e)=>s.diplomacy[pairKey(e.attackerId,e.defenderId)]?.status==='war';
/** Membership is historical; presence is local. Returning formations are not counted as new deployments. */
export function reconcileEngagement(s,e,local=null){
 if(!engagementAtWar(s,e))return [];
 const arrivals=[],armies=local||Object.values(s.armies);
 for(const side of ['attacker','defender']){
  const id=e[side+'Id'],cap=side[0].toUpperCase()+side.slice(1),ids=e[side+'ArmyIds']??=[];
  for(const a of armies){if(!live(s,e,a,id)||ids.includes(a.id))continue;ids.push(a.id);e['deployed'+cap]=(e['deployed'+cap]||0)+countArmiesMen([a]);e['unitStacks'+cap]=(e['unitStacks'+cap]||0)+unitCount(a.units);arrivals.push(a.id);}
  const current=ids.map(aid=>s.armies[aid]).filter(a=>live(s,e,a,id));
  e[side+'Remaining']=countArmiesMen(current);
  const men=e[side+'Remaining'];e[side+'Resolve']=men?Math.round(current.reduce((n,a)=>n+countArmiesMen([a])*(a.combatResolve??70),0)/men):0;
 }
 if(arrivals.length){
  const strength=(side,attacking)=>e[side+'ArmyIds'].map(id=>s.armies[id]).filter(a=>live(s,e,a,e[side+'Id'])).reduce((n,a)=>n+unitsStrength(s,a.owner,a.units,{attacking,naval:!!e.naval,terrainId:attacking?null:e.territoryId,army:a,general:s.greatPeople?.[a.generalId]}),0);
  e.reinforcementPressure=Math.round(100*strength('attacker',true)/Math.max(1,strength('defender',false)));
 }
 return arrivals;
}
export function reconcileAt(s,tid,engagedIds=null,local=null){
 for(const e of Object.values(s.activeEngagements||{}))if(e.territoryId===tid&&engagementAtWar(s,e)){
   reconcileEngagement(s,e,local);
   if(engagedIds)for(const id of [...e.attackerArmyIds,...e.defenderArmyIds])if(s.armies[id]?.territoryId===tid)engagedIds.add(id);
 }
}
