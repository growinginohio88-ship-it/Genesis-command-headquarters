/** B975-28: ordinary terrestrial conquest is distinct from global extinction.
 * Exile uses real colony holdings, paid training/transport, and the normal Earth combat pipeline.
 */
import { SPACE_BODY_BY_ID } from '../data/future.js';
import { UNIT_BY_ID } from '../data/rules.js';
import { unitCost, unitManpower, knows } from './effects.js';
import { hasActivePlanetaryShield, hasOrbitalSupremacy } from './galactic_war.js';
import { pairKey } from './util.js';
import { isVisibleToCiv } from './intelligence.js';
import { RETURN_ORDERS } from '../data/return_to_earth.js';
export { RETURN_ORDERS } from '../data/return_to_earth.js';
export const RETURN_UNITS=['odst_troopers','powered_armour','neural_commandos'];
import { RETURN_EVENT_TITLES } from '../data/return_to_earth.js';
export { RETURN_EVENT_TITLES } from '../data/return_to_earth.js';
const sum=units=>Object.values(units||{}).reduce((a,n)=>a+Math.max(0,Number(n)||0),0);
const war=(s,a,b)=>s.diplomacy?.[pairKey(a,b)]?.status==='war';
const announce=(s,id,eventId,detail,news)=>news?.({kind:'space',eventId,eventTitle:RETURN_EVENT_TITLES[eventId],eventStage:'resolved',text:RETURN_EVENT_TITLES[eventId]+': '+detail,civIds:[id],importance:s.civilizations[id]?.isPlayer?3:1});
export function viableColonies(s,id){
 return (s.space?.[id]?.colonies||[]).filter(c=>SPACE_BODY_BY_ID[c.body]&&!SPACE_BODY_BY_ID[c.body].station&&Number.isFinite(c.arriveTurn)&&c.arriveTurn<=s.turn&&c.level>=1).sort((a,b)=>b.level-a.level||SPACE_BODY_BY_ID[a.body].voyage-SPACE_BODY_BY_ID[b.body].voyage||a.body.localeCompare(b.body));
}
const colony=(s,id,body)=>viableColonies(s,id).find(c=>c.body===body);
const activeBattle=(s,armyId)=>Object.values(s.activeEngagements||{}).some(e=>[...(e.attackerArmyIds||[]),...(e.defenderArmyIds||[])].includes(armyId));
export function enterExile(s,id,lostTerritory,news){
 const civ=s.civilizations[id],base=viableColonies(s,id)[0];
 if(!civ?.alive||civ.eraId!=='future'||!base||Object.values(s.territories||{}).some(t=>t.owner===id))return false;
 civ.capitalId=null;
 if(!civ.exile){
  civ.exile={since:s.turn,capitalBody:base.body,homeTerritory:lostTerritory,stage:'rebuilding',retryTurn:s.turn};
  announce(s,id,'rte_civilization_in_exile',civ.displayName+' loses its last Earth province but endures beyond Earth.',news);
  announce(s,id,'rte_provisional_capital',SPACE_BODY_BY_ID[base.body].name+' becomes the seat of government.',news);
 }
 return true;
}
function knownTarget(s,id,tid){
 const ex=s.civilizations[id]?.exile;
 return tid===ex?.homeTerritory||!!s.claims?.[id]?.[tid]||isVisibleToCiv(s,id,tid);
}
function targetLegal(s,id,tid){
 const t=s.territories?.[tid];
 if(!t?.owner||t.owner===id||!s.civilizations?.[t.owner]?.alive||!war(s,id,t.owner)||!knownTarget(s,id,tid))return 'Choose a known hostile Earth province';
 if(hasActivePlanetaryShield(s,tid))return 'Planetary shield blocks the landing';
 return true;
}
/** Rank accessible landing sites using information visible to this nation.
 * Hidden garrisons are not treated as undefended; unknown sites receive
 * a conservative prior. The player can still select the homeland manually. */
export function returnLandingScore(s,id,tid){
 const t=s.territories?.[tid];if(!t)return Infinity;
 if(!isVisibleToCiv(s,id,tid))return 50;
 const city=s.cities?.[tid];
 const defense=Object.entries(city?.garrison||{}).reduce((n,[u,k])=>n+(UNIT_BY_ID[u]?.defense||0)*Math.max(0,k),0);
 const field=Object.values(s.armies||{}).filter(a=>a.owner===t.owner&&a.territoryId===tid).reduce((n,a)=>n+Object.entries(a.units||{}).reduce((v,[u,k])=>v+(!UNIT_BY_ID[u]?.naval&&!UNIT_BY_ID[u]?.air?(UNIT_BY_ID[u]?.defense||0)*Math.max(0,k):0),0),0);
 return defense+field+Math.max(0,(city?.walls||0)*(city?.wallHp??100)/100)*12+Math.min(20,(t.pop||0)/6)+(city?.level||0)*2;
}
export function returnTargets(s,id){
 const ex=s.civilizations[id]?.exile;if(!ex)return [];
 // Preserve the homeland as an option, then prioritize legal targets with
 // actual orbital access. Otherwise the 12-item cap can hide every viable landing.
 const access=new Map();
 const targets=Object.values(s.territories||{}).filter(t=>targetLegal(s,id,t.id)===true);
 for(const t of targets)if(!access.has(t.owner))access.set(t.owner,hasOrbitalSupremacy(s,id,t.owner));
 return targets.sort((a,b)=>Number(b.id===ex.homeTerritory)-Number(a.id===ex.homeTerritory)||Number(access.get(b.owner))-Number(access.get(a.owner))||returnLandingScore(s,id,a.id)-returnLandingScore(s,id,b.id)||String(a.id).localeCompare(String(b.id))).slice(0,12);
}
export function returnCost(s,o){
 const ex=s.civilizations[o.civId]?.exile;
 const body=SPACE_BODY_BY_ID[ex?.originBody||o.bodyId||ex?.capitalBody];
 switch(o.type){
 case 'rte_authorize':return {gold:100,influence:10};
 case 'rte_train':return RETURN_UNITS.includes(o.unitId)&&UNIT_BY_ID[o.unitId]?{...unitCost(s,o.civId,o.unitId),manpower:unitManpower(o.unitId)}:{};
 case 'rte_transport':return {gold:Math.max(150,Math.ceil((body?.cost.gold||1200)*0.12)),stone:30};
 case 'rte_launch':return {gold:Math.max(80,Math.ceil((body?.voyage||2)*25)),helium3:Math.max(1,Math.ceil((body?.voyage||2)/2)),food:10};
 case 'rte_withdraw':return {gold:80,helium3:1};
 default:return {};
 }
}
export function validateReturn(s,o,dup){
 const id=o.civId,c=s.civilizations[id],ex=c?.exile;
 if(!c?.alive||c.eraId!=='future'||!ex||!viableColonies(s,id).length)return 'Requires a surviving Future Era civilization in exile';
 if(dup.any(p=>Object.hasOwn(RETURN_ORDERS,p.type)))return 'One expedition decision per turn';
 const base=colony(s,id,ex.originBody||ex.capitalBody);
 switch(o.type){
 case 'rte_authorize':
  if(ex.stage!=='rebuilding'||s.turn<(ex.retryTurn||0))return 'Expedition unavailable until recovery is complete';
  if(!base||base.level<2)return 'Develop the provisional capital to level 2';
  if(!knows(s,id,'orbital_mechanics')||!knows(s,id,'orbital_logistics')||!knows(s,id,SPACE_BODY_BY_ID[base.body].requires))return 'Requires orbital logistics and colony transport technology';
  return true;
 case 'rte_train':
  if(ex.stage!=='preparing'||!base||base.level<2||ex.training)return 'Ground training is not ready';
  if(!RETURN_UNITS.includes(o.unitId)||!UNIT_BY_ID[o.unitId]||!knows(s,id,UNIT_BY_ID[o.unitId].requires))return 'Choose a researched ground regiment';
  if(sum(base.returnGround)>=base.level*2)return 'Colony ground staging capacity reached';
  return true;
 case 'rte_transport':
  if(ex.stage!=='preparing'||!base||ex.transport||ex.transportReadyTurn)return 'Transport already prepared or unavailable';
  return true;
 case 'rte_target':
  if(ex.stage!=='preparing'||!base||!ex.transport||!sum(base.returnGround))return 'Train ground forces and build transport first';
  return targetLegal(s,id,o.territoryId);
 case 'rte_launch':
  if(ex.stage!=='preparing'||!base||!ex.transport||ex.training||!sum(base.returnGround)||sum(base.returnGround)>ex.transport||!ex.targetId)return 'Prepare the actual force, transport and landing site';
  if(s.territories[ex.targetId]?.owner!==ex.targetOwner)return 'Landing site changed ownership; select it again';
  if(!hasOrbitalSupremacy(s,id,ex.targetOwner))return 'Establish orbital superiority before launch';
  return targetLegal(s,id,ex.targetId);
 case 'rte_withdraw': {
  const a=s.armies?.[ex.armyId];
  if(ex.stage!=='landed'||!a||a.owner!==id||!sum(a.units)||activeBattle(s,a.id))return 'Withdraw only a surviving expedition outside an active engagement';
  const holder=s.territories[a.territoryId]?.owner;
  if(holder&&holder!==id&&(hasActivePlanetaryShield(s,a.territoryId)||!hasOrbitalSupremacy(s,id,holder)))return 'Secure orbital access for evacuation';
  return true;
 }
 case 'rte_cancel':return ex.stage==='preparing'&&!ex.training?true:'Cannot cancel an active transit or battle';
 default:return 'Unknown return decision';
 }
}
export function applyReturn(s,o,news){
 const id=o.civId,c=s.civilizations[id],ex=c.exile,base=colony(s,id,ex.originBody||ex.capitalBody);
 switch(o.type){
 case 'rte_authorize':
  ex.stage='preparing';ex.originBody=base.body;announce(s,id,'rte_expedition_authorized',c.displayName+' authorizes a paid expedition to Earth.',news);break;
 case 'rte_train':ex.training={unitId:o.unitId,completeTurn:s.turn+2};break;
 case 'rte_transport':ex.transportReadyTurn=s.turn+2;break;
 case 'rte_target':ex.targetId=o.territoryId;ex.targetOwner=s.territories[o.territoryId].owner;announce(s,id,'rte_landing_site_chosen','The landing site has been selected.',news);break;
 case 'rte_launch':
  ex.units={...base.returnGround};base.returnGround={};
  ex.hp=Object.fromEntries(Object.keys(ex.units).map(u=>[u,base.returnHp?.[u]??1]));base.returnHp={};
  ex.xp=Object.fromEntries(Object.keys(ex.units).map(u=>[u,base.returnXp?.[u]??0]));base.returnXp={};
  ex.stage='transit';ex.arriveTurn=s.turn+Math.max(2,SPACE_BODY_BY_ID[base.body].voyage);ex.transport=0;break;
 case 'rte_withdraw':{
  const a=s.armies[ex.armyId];ex.units={...a.units};ex.hp={...a.hp};ex.xp={...a.xp};
  if(a.generalId&&s.greatPeople?.[a.generalId]){const g=s.greatPeople[a.generalId];g.role='none';g.assignment=null;}
  for(const gp of Object.values(s.greatPeople||{}))if(gp.assignment===a.id){gp.role='none';gp.assignment=null;}
  delete s.armies[a.id];delete ex.armyId;ex.stage='returning';ex.arriveTurn=s.turn+2;
  for(const u of Object.keys(ex.units))ex.hp[u]=Math.max(0.12,(ex.hp[u]??1)*0.8);
  announce(s,id,'rte_failed_return','The expedition withdraws under orbital cover; surviving troops are evacuated.',news);break;
 }
 case 'rte_cancel':
  ex.stage='rebuilding';ex.retryTurn=s.turn+2;delete ex.targetId;delete ex.targetOwner;delete ex.transport;delete ex.transportReadyTurn;delete ex.originBody;break;
 }
}
export function returnOptions(s,id){
 const ex=s.civilizations[id]?.exile;if(!ex)return [];
 if(ex.stage==='rebuilding')return [{type:'rte_authorize'}];
 if(ex.stage==='landed')return [{type:'rte_withdraw'}];
 if(ex.stage!=='preparing')return [];
 return [...RETURN_UNITS.map(unitId=>({type:'rte_train',unitId})),{type:'rte_transport'},...returnTargets(s,id).map(t=>({type:'rte_target',territoryId:t.id})),{type:'rte_launch'},{type:'rte_cancel'}];
}
function reset(s,id,news,detail){
 const ex=s.civilizations[id].exile;
 for(const key of ['originBody','targetId','targetOwner','transport','transportReadyTurn','training','units','hp','xp','arriveTurn','armyId'])delete ex[key];
 ex.stage='rebuilding';ex.retryTurn=s.turn+5;
 announce(s,id,'rte_failed_return',detail,news);
}
export function restoreFromExile(s,id,tid,news){
 const c=s.civilizations[id],ex=c?.exile;
 if(!ex||s.territories[tid]?.owner!==id)return false;
 c.capitalId=tid;
 announce(s,id,'rte_beachhead_secured','A real Earth province is secured.',news);
 announce(s,id,'rte_homeland_restored',c.displayName+' restores terrestrial government.',news);
 c.lastReturnToEarth={turn:s.turn,territoryId:tid,exiledSince:ex.since};
 delete c.exile;return true;
}
/** Runs once per turn following normal colony development and combat. */
export function advanceExiles(s,news,{destroyCiv,spawnArmy}){
 for(const c of Object.values(s.civilizations||{})){
  const id=c.id,ex=c.exile;if(!c.alive||!ex)continue;
  const earth=Object.values(s.territories||{}).find(t=>t.owner===id);
  if(earth){restoreFromExile(s,id,earth.id,news);continue;}
  const colonies=viableColonies(s,id);
  if(!colonies.length){destroyCiv(s,id,null);continue;}
  if(!colony(s,id,ex.capitalBody)){
   ex.capitalBody=colonies[0].body;
   announce(s,id,'rte_provisional_capital',SPACE_BODY_BY_ID[ex.capitalBody].name+' replaces the lost capital.',news);
  }
  const base=colony(s,id,ex.originBody||ex.capitalBody);
  if(ex.stage==='preparing'){
   if(!base){reset(s,id,news,'The staging colony was lost.');continue;}
   if(ex.training&&ex.training.completeTurn<=s.turn+1){
    const u=ex.training.unitId;base.returnGround??={};base.returnHp??={};base.returnXp??={};
    const n=base.returnGround[u]||0;
    base.returnHp[u]=(n*(base.returnHp[u]??1)+1)/(n+1);base.returnXp[u]=n*(base.returnXp[u]||0)/(n+1);base.returnGround[u]=n+1;delete ex.training;
    announce(s,id,'rte_force_mobilized',UNIT_BY_ID[u].name+' completes ground training.',news);
   }
   if(ex.transportReadyTurn&&ex.transportReadyTurn<=s.turn+1){ex.transport=base.level*2;delete ex.transportReadyTurn;}
  }else if(ex.stage==='transit'&&ex.arriveTurn<=s.turn+1){
   const t=s.territories?.[ex.targetId];
   if(!t||t.owner!==ex.targetOwner||targetLegal(s,id,ex.targetId)!==true||!hasOrbitalSupremacy(s,id,t.owner)){
    ex.stage='returning';ex.arriveTurn=s.turn+2;
    for(const u of Object.keys(ex.units||{})){ex.hp[u]=(ex.hp[u]??1)*0.75;if(ex.hp[u]<0.1)delete ex.units[u];}
    announce(s,id,'rte_failed_return','Landing blocked; surviving troops are returning to the colony.',news);
    continue;
   }
   if(!sum(ex.units)){reset(s,id,news,'The expedition has no surviving troops.');continue;}
   const armyId=spawnArmy(s,id,t.id,ex.units,c.displayName+' Return Expedition'),army=s.armies[armyId];
   army.hp={...ex.hp};army.xp={...ex.xp};army.equip={w:0,a:0};army.morale=75;
   const commander=Object.values(s.greatPeople||{}).filter(g=>g.civId===id&&g.alive&&g.role==='none'&&(g.track==='military'||['tactician','conqueror'].includes(g.trait))).sort((a,b)=>(b.level||0)-(a.level||0)||a.id.localeCompare(b.id))[0];
   if(commander){army.generalId=commander.id;commander.role='general';commander.assignment=armyId;}
   // Do not automatically storm intact walls with a small landing party.
   const city=s.cities?.[t.id];
   army.order={stance:'attack',targetId:t.id,fate:'occupy',assault:!(city?.walls>0&&(city.wallHp??100)>0)};
   army.returnSupplyUntil=s.turn+3;ex.armyId=armyId;ex.stage='landed';delete ex.units;delete ex.hp;delete ex.xp;
   announce(s,id,'rte_earth_landing','The expedition lands and must win normal ground combat.',news);
  }else if(ex.stage==='returning'&&ex.arriveTurn<=s.turn+1){
   const dest=base||colonies[0];
   dest.returnGround??={};dest.returnHp??={};dest.returnXp??={};
   for(const [u,n] of Object.entries(ex.units||{}))if(n>0){
    const old=dest.returnGround[u]||0,add=Math.min(n,Math.max(0,dest.level*2-sum(dest.returnGround)));if(!add)continue;
    dest.returnHp[u]=(old*(dest.returnHp[u]??1)+add*(ex.hp?.[u]??1))/(old+add);
    dest.returnXp[u]=(old*(dest.returnXp[u]||0)+add*(ex.xp?.[u]||0))/(old+add);dest.returnGround[u]=old+add;
   }
   reset(s,id,news,'Survivors return; another expedition requires new funding.');
  }else if(ex.stage==='landed'&&!s.armies?.[ex.armyId])reset(s,id,news,'The expedition has been defeated. The colonies endure.');
 }
}
