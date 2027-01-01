/** Co-located formation management. Keep the chosen receiving formation's ID.
 * In battle, reinforce by adding the separate incoming formation to its side;
 * do not erase combat history or join the same unit twice. */
import { UNIT_BY_ID } from '../data/rules.js';
import { armsIn, ARM_RULE } from './air_command.js';
import { unitManpower, unitCount } from './effects.js';
import { maxJuniorCommanders } from './command_structure.js';
import { addToArmy } from './military_xp.js';
import { usedLiftPersonnel } from './sea.js';
import { countArmiesMen } from './battle_reports.js';
import { cancelArmyAutomationRequests } from './automation_approval.js';
const battleOf=(s,id)=>Object.values(s.activeEngagements||{}).find(e=>[...(e.attackerArmyIds||[]),...(e.defenderArmyIds||[])].includes(id));
export function formationJoinMode(s,a,b){return battleOf(s,b?.id)||battleOf(s,a?.id)?'reinforce':'merge';}
export function formationJoinReason(s,o,pending=[]){
 const a=s.armies[o.armyId],b=s.armies[o.intoArmyId];
 if(!a||!b||a.owner!==o.civId||b.owner!==o.civId||a.id===b.id)return 'Choose two of your own formations';
 if(a.territoryId!==b.territoryId)return 'Formations must share a territory';
 const aa=armsIn(a.units),bb=armsIn(b.units);if(aa.length!==1||bb.length!==1||aa[0]!==bb[0])return ARM_RULE;
 if(pending.some(p=>['merge_armies','reinforce_engagement','disband','garrison_army','split_army'].includes(p.type)&&[p.armyId,p.intoArmyId].some(id=>id===a.id||id===b.id)))return 'One of these formations already has a reorganization order';
 const ea=battleOf(s,a.id),eb=battleOf(s,b.id);
 if(o.type==='reinforce_engagement'){
  if(ea)return 'This formation is already in battle';
  if(!eb||eb.territoryId!==a.territoryId||!['land','sea'].includes(aa[0])||!!eb.naval!==(aa[0]==='sea'))return 'Choose a compatible engaged formation here';
  if(![eb.attackerId,eb.defenderId].includes(a.owner))return 'Not your battle';
  return true;
 }
 if(ea||eb)return 'This army is in battle: reinforce the engagement instead or retreat first';
 // Temporary formations can fight together, but cannot merge into permanent service.
 if((a.levyUntil??null)!==(b.levyUntil??null))return 'Levies with different service terms must remain separate';
 // Front assignments are distinct orders: retain the receiving assignment, or inherit the incoming one.
 return true;
}
const valid=(s,a,id)=>{const p=s.greatPeople?.[id];return p?.alive&&p.civId===a.owner&&p.assignment===a.id;};
const weight=a=>Object.entries(a.units||{}).reduce((n,[u,c])=>n+c*unitManpower(u)*Math.max(0,Math.min(1,a.hp?.[u]??1)),0)||unitCount(a.units)||1;
const wings=a=>Object.entries(a.units||{}).reduce((n,[u,c])=>n+c*((UNIT_BY_ID[u]?.carrierAir?.fighters||0)+(UNIT_BY_ID[u]?.carrierAir?.bombers||0)),0);
export function joinFormations(s,o,ctx={}){
 const a=s.armies[o.armyId],b=s.armies[o.intoArmyId];if(!a||!b)return;
 const e=battleOf(s,b.id);
 if(o.type==='reinforce_engagement'&&e){const side=e.attackerId===a.owner?'Attacker':'Defender',ids=e[side==='Attacker'?'attackerArmyIds':'defenderArmyIds'];if(ids.includes(a.id))return;
   ids.push(a.id);e['deployed'+side]=(e['deployed'+side]||0)+countArmiesMen([a]);e['unitStacks'+side]=(e['unitStacks'+side]||0)+unitCount(a.units);
   e[side.toLowerCase()+'Remaining']=countArmiesMen(ids.map(id=>s.armies[id]).filter(Boolean));
   a.order=null;return;
 }
 const aw=weight(a),bw=weight(b),blend=(x,y)=>(aw*x+bw*y)/(aw+bw);
 const liftA=usedLiftPersonnel(a,s.turn),liftB=usedLiftPersonnel(b,s.turn),wA=wings(a),wB=wings(b);
 for(const [k,def] of [['morale',70],['fatigue',0],['organization',70],['combatResolve',70],['withdrawalCapability',50]])if(a[k]!=null||b[k]!=null)b[k]=blend(a[k]??def,b[k]??def);
 if(wA+wB)b.carrierAirLoss=(wA*(a.carrierAirLoss||0)+wB*(b.carrierAirLoss||0))/(wA+wB);
 if(liftA+liftB||a.transportUsedTurn===s.turn||b.transportUsedTurn===s.turn){b.transportUsed=(a.transportUsedTurn===s.turn?a.transportUsed||0:0)+(b.transportUsedTurn===s.turn?b.transportUsed||0:0);b.transportUsedPersonnel=liftA+liftB;b.transportUsedTurn=s.turn;}
 // Keep every once-per-turn clock; merging is not a way to march, bombard or recover twice.
 for(const k of ['marchedTurn','lastCombatTurn','lastReadinessTurn','lastBarrageTurn','lastSupplyTurn','lastWithdrawalTurn'])if(a[k]!=null||b[k]!=null)b[k]=Math.max(a[k]??-1,b[k]??-1);
 b.supplyCutTurns=Math.max(a.supplyCutTurns||0,b.supplyCutTurns||0);b.lowSupply=!!(a.lowSupply||b.lowSupply);if(a.lastSupplyTurn!=null||b.lastSupplyTurn!=null)b.lastSupplyTurn=Math.max(a.lastSupplyTurn??-1,b.lastSupplyTurn??-1);
 // Preserve the latest landing record and references to a merged transport fleet.
 if((a.lastTransportTurn??-1)>(b.lastTransportTurn??-1)){b.lastTransportTurn=a.lastTransportTurn;b.lastTransportFleetId=a.lastTransportFleetId;}
 for(const f of Object.values(s.armies))if(f.lastTransportFleetId===a.id)f.lastTransportFleetId=b.id;
 // Uniform equipment tiers cannot encode mixed kits: use the lower common tier, never grant a free upgrade.
 b.equip={w:Math.min(a.equip?.w||0,b.equip?.w||0),a:Math.min(a.equip?.a||0,b.equip?.a||0)};
 for(const [u,n] of Object.entries(a.units))addToArmy(b,u,n,a.hp?.[u]??1,a.xp?.[u]??0);
 for(const [k,v] of Object.entries(a.stats||{}))if(typeof v==='number') (b.stats??={})[k]=(b.stats[k]||0)+v;
 const officers=[...new Set([b.generalId,...(b.juniorIds||[]),a.generalId,...(a.juniorIds||[])].filter(id=>valid(s,a,id)||valid(s,b,id)))];
 const general=valid(s,b,b.generalId)?b.generalId:valid(s,a,a.generalId)?a.generalId:null;
 b.generalId=general;b.juniorIds=[];
 const reserves=[];for(const id of officers){const p=s.greatPeople[id];if(id===general){p.role='general';p.assignment=b.id;}else if(b.juniorIds.length<maxJuniorCommanders(s,b.owner)){b.juniorIds.push(id);p.role='junior_commander';p.assignment=b.id;}else{p.role='none';p.assignment=null;reserves.push(p.name||id);}}
 for(const p of Object.values(s.greatPeople||{}))if(p.assignment===a.id&&['general','junior_commander'].includes(p.role)){p.role='none';p.assignment=null;}
 if(!b.order&&a.order)b.order=structuredClone(a.order);
 if(!b.battlePlan&&a.battlePlan)b.battlePlan=a.battlePlan;
 if(!b.tactic&&a.tactic)b.tactic=a.tactic;
 if(!b.airOrder&&a.airOrder)b.airOrder=structuredClone(a.airOrder);
 if(!b.supportFrontId&&a.supportFrontId)b.supportFrontId=a.supportFrontId;
 const fronts=Object.values(s.fronts||{}),destFront=fronts.find(f=>f.armies?.includes(b.id)),srcFront=fronts.find(f=>f.armies?.includes(a.id));
 for(const f of fronts)if(f.armies?.includes(a.id)){f.armies=f.armies.filter(id=>id!==a.id);if(!destFront&&f===srcFront&&!f.armies.includes(b.id))f.armies.push(b.id);}
 for(const p of Object.values(s.production||{}))for(const q of p.queue||[])if(q.toArmyId===a.id&&q.recruitOwner===a.owner)q.toArmyId=b.id;
 cancelArmyAutomationRequests(s,a.owner,a.id);
 delete s.armies[a.id];
 if(reserves.length)ctx.news?.({kind:'military',text:`${reserves.join(', ')} returned to reserve after joining ${b.name||b.id}.`,civIds:[b.owner],importance:2});
}
