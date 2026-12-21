import { MODERNIZATIONS } from '../data/modernization.js';
import { applyModernization, modernizationLockReason } from '../sim/modernization.js';

import {ERAS,ERA_BY_ID,TECHS,TECH_BY_ID,UNIT_BY_ID} from '../data/rules.js';
import {createInitialState,createCity,terr,MAP} from '../sim/world.js';
import {ZONES} from '../sim/sea.js';
import {initializeBattleLabEngagement,advanceBattleLab} from '../sim/systems.js';
import {fieldOrders} from './battle_overhead.js';
import {initialBattleMetrics,recordLabRound} from './battle_lab_results.js';
export const ORBITAL_IDS=new Set(['starfighter_wing','stealth_starfighter','orbital_battlestation','void_dreadnought','carrier_dreadnought','aegis_orbital_ship','orbital_bomber','orbital_gunship','drone_swarm','hunter_drone_hives']);
export const DOMAINS=['land','naval','air','orbital','siege','trench'];
export const fullTech=era=>TECHS.filter(t=>!t.repeatable&&!t.locked&&ERA_BY_ID[t.era]?.index<=ERA_BY_ID[era].index).map(t=>t.id);
export function unitOptions(era,domain){
 const known=new Set(fullTech(era));
 return Object.values(UNIT_BY_ID).filter(u=>!u.levy&&(!u.requires||known.has(u.requires))&&
   (domain==='orbital'?ORBITAL_IDS.has(u.id):domain==='naval'?u.naval&&!ORBITAL_IDS.has(u.id):domain==='air'?u.air&&(!ORBITAL_IDS.has(u.id)||['drone_swarm','hunter_drone_hives'].includes(u.id)):!u.naval&&!u.air&&!ORBITAL_IDS.has(u.id)));
}
export function domainAvailable(era,domain){
 const known=fullTech(era);
 return unitOptions(era,domain).length>0&&(domain!=='air'||known.includes('aviation'))&&(domain!=='orbital'||known.includes('orbital_mechanics'))&&(domain!=='trench'||known.includes('trench_warfare'));
}
export function defaultForce(era,domain){
 const options=unitOptions(era,domain);
 const combat=options.filter(u=>u.attack>0&&u.defense>0&&(!['air'].includes(domain)||/fighter|intercept|drone/i.test(u.id)));
 // Keep the trench fixture representative. The strongest three units alone
 // were often all vehicles, making the infantry line impossible to inspect.
 if(domain==='trench'){
   const lineup={
    industrial:['trench_infantry','machine_gun_company','field_artillery'],
    modern:['rifle_division','marine_meu','main_battle_tank'],
    future:['plasma_infantry','grav_infantry','assault_walker']
   }[era];
   if(lineup?.every(id=>options.some(u=>u.id===id)))return Object.fromEntries(lineup.map(id=>[id,12]));
 }
 const ranked=(combat.length?combat:options).slice().sort((a,b)=>{
  const e=u=>ERA_BY_ID[TECH_BY_ID[u.requires]?.era]?.index??0;
  return e(b)-e(a)||(b.attack+b.defense)-(a.attack+a.defense);
 });
 return Object.fromEntries(ranked.slice(0,Math.min(3,ranked.length)).map(u=>[u.id,domain==='air'?3:domain==='orbital'?5:domain==='naval'?8:12]));
}
const PID='civ-player', EID='civ-lab-enemy';
export function createBattleLab({era='industrial',domain='land',seed=104,attacker=defaultForce(era,domain),defender=defaultForce(era,domain),trenchLevel=2,attackerRefits='none',defenderRefits='none'}={}){
 if(!domainAvailable(era,domain))throw Error('This domain is not unlocked in that era.');
 const allowed=new Set(unitOptions(era,domain).map(u=>u.id));
 const clean=units=>Object.fromEntries(Object.entries(units).filter(([id,n])=>allowed.has(id)&&Number.isInteger(n)&&n>0&&n<=200));
 const aUnits=clean(attacker),dUnits=clean(defender);
 if(!Object.keys(aUnits).length||!Object.keys(dUnits).length)throw Error('Both forces need at least one eligible unit.');
 const zone=[...ZONES.values()].find(z=>z.kind==='coastal'&&z.land?.length>=2&&z.land.every(id=>terr(id)));
 if(!zone)throw Error('No suitable test coastal zone.');
 let [home,target]=zone.land;
 if(domain==='air'){ // adjacent real bases, within even the earliest fighter's actual range
  let best=Infinity;
  for(const id of MAP.ids){const t=terr(id);for(const j of t.adj||[]){const o=terr(j);if(!o)continue;const dist=Math.hypot(t.lx-o.lx,t.ly-o.ly);if(dist<best&&dist>0){best=dist;home=id;target=j;}}}
 }
 const settings={startEra:era,difficulty:'Classic',aiDensity:'Low',startingResources:'Sandbox'};
 const s=createInitialState({seed,settings,playerName:'Blue Force',people:'Coastal People',homelandId:home,world:{civs:{},owners:new Map(),playerTerritories:[home]}});
 const p=s.civilizations[PID], enemy=structuredClone(p);
 enemy.id=EID;enemy.displayName='Red Force';enemy.isPlayer=false;enemy.capitalId=target;enemy.color={h:5,s:75,l:48};enemy.leaderGpId=null;enemy.automationPolicy={military:false,cities:false};
 s.civilizations[EID]=enemy;
 s.resources[EID]=structuredClone(s.resources[PID]);s.lawsAndDecisions[EID]={laws:[]};s.research[EID]={known:fullTech(era),current:null,progress:0};s.research[PID]={known:fullTech(era),current:null,progress:0};
 // The lab uses the real legal refit ladder. No refit is granted beyond the chosen era.
 const fit=(id,selection)=>{
  if(selection==='none')return;
  const selected=selection==='all'?new Set(MODERNIZATIONS.map(m=>m.id)):Array.isArray(selection)?new Set(selection):null;
  if(!selected)throw Error('Invalid modernization selection.');
  for(const m of MODERNIZATIONS)if(selected.has(m.id)&&modernizationLockReason(s,id,m.id)===true)applyModernization(s,id,m.id);
  if(Array.isArray(selection)&&selection.some(x=>!s.civilizations[id].modernization?.includes(x)))throw Error('A selected refit is unavailable in this era or missing an earlier step.');
 };
 fit(PID,attackerRefits);fit(EID,defenderRefits);
 s.territories[target].owner=EID;s.territories[target].integration=100;s.territories[target].automation=false;
 const c=createCity(s,target,Math.max(3,s.cities[home].level));
 for(const id of [home,target]){
  const city=s.cities[id];city.level=Math.max(3,city.level);city.garrison={};city.buildings=[...new Set([...city.buildings,'harbor','barracks','storehouse',...(fullTech(era).includes('aviation')?['airfield']:[]),...(era==='future'?['launch_complex']:[])])];city.foodStore=100;
 }

 s.diplomacy={[[PID,EID].sort().join('|')]:{status:'war',opinion:-100,trust:0,warSince:0}};
 s.armies={};s.activeEngagements={};s.fronts={};s.battleReports=[];s.airBattleReports=[];s.orbitalBattleReports=[];s.newsLog=[];
 const playerGp=Object.values(s.greatPeople||{}).find(g=>g.alive&&g.civId===PID);
 const commander=(id,civ,source)=>{const g=source?structuredClone(source):{alive:true,level:1,trait:'brave',xp:0};Object.assign(g,{id,civId:civ,name:civ===PID?'Blue Commander':'Red Commander',role:'general',assignment:civ===PID?'lab-blue':'lab-red',alive:true});s.greatPeople[id]=g;return id;};
 const place=domain==='naval'?zone.id:target;
 const army=(id,owner,units,territoryId,generalId)=>({id,owner,name:owner===PID?'Blue Force':'Red Force',units,territoryId,generalId,order:null,auto:false,battleControl:'command',battlePlan:'standard',morale:85,combatResolve:85,fatigue:0,lowSupply:false,hp:{},xp:{}});
 const a=army('lab-blue',PID,aUnits,domain==='air'||domain==='orbital'?home:place,commander('lab-blue-general',PID,playerGp));
 const d=army('lab-red',EID,dUnits,domain==='air'||domain==='orbital'?target:place,commander('lab-red-general',EID,playerGp));
 s.armies[a.id]=a;s.armies[d.id]=d;
 if(domain==='siege'){delete s.armies[d.id];c.garrison=dUnits;c.walls=2;c.wallHp=100;a.order={stance:'attack',targetId:target,fate:'occupy'};}
 if(domain==='trench')s.territories[target].fieldWorks={trenches:Math.max(1,Math.min(3,trenchLevel))};
 for(const id of [PID,EID]){for(const k of Object.keys(s.resources[id]))s.resources[id][k]=100000; s.civilizations[id].shortages={};}
 const key=['land','naval','trench'].includes(domain)?initializeBattleLabEngagement(s,a,d,domain==='naval'):null;
 const lab={state:s,domain,era,key,home,target,playerId:PID,enemyId:EID,roundHistory:[],outcome:null};lab.initialMetrics=initialBattleMetrics(lab);lab.initialFormations=formationSnapshot(lab);return lab;
}
export function formationSnapshot(lab){
 const s=lab.state,out={};
 for(const side of ['blue','red']){
  const a=side==='red'&&lab.domain==='siege'?{units:s.territories[lab.target]?.owner===lab.enemyId?s.cities[lab.target]?.garrison||{}:{}}:s.armies['lab-'+side];
  out[side]={units:{...(a?.units||{})},hp:{...(a?.hp||{})},aircraft:{...(a?.labAircraft||{})}};
 }return out;
}
export function stepBattleLab(lab){if(lab.outcome)return lab.state;const before=initialBattleMetrics(lab),beforeFormations=formationSnapshot(lab);const orders=fieldOrders(lab);lab.state.battleLabTrace={};const beforePositions={blue:lab.state.armies['lab-blue']?.territoryId,red:lab.state.armies['lab-red']?.territoryId};advanceBattleLab(lab.state,lab.domain);const trace=lab.state.battleLabTrace.round||null;if(lab.domain==='trench')lab.trenchRecord=lab.state.battleLabTrace.trench;delete lab.state.battleLabTrace;const row=recordLabRound(lab,before);row.orders=orders;row.trace=trace;row.formations={before:beforeFormations,after:formationSnapshot(lab)};row.withdrawn={};for(const [side,key] of [['blue','attacker'],['red','defender']]){const a=lab.state.armies['lab-'+side];row.withdrawn[side]=!!a&&a.territoryId!==beforePositions[side];if(trace)trace[key+'Withdrawn']=row.withdrawn[side];}if(trace)row.power={blue:trace.attackerStrength,red:trace.defenderStrength};return lab.state;}
