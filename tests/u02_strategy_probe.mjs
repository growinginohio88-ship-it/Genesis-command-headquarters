/** Legal orders on production Session; no stock, tech, relations or territory grants. */
import assert from 'node:assert/strict';
import { Session, previewWorld } from '../honor-of-empires/web/src/sim/session.js';
import { TECHS } from '../honor-of-empires/web/src/data/rules.js';
import { availableBuildings, availableUnits, realmYield, isFleet, isAirGroup } from '../honor-of-empires/web/src/sim/effects.js';
import { researchPath, validateResearchPlan } from '../honor-of-empires/web/src/sim/research.js';
import { orderCost, findPath } from '../honor-of-empires/web/src/sim/orders.js';
import { terr, historicalRealms } from '../honor-of-empires/web/src/sim/world.js';
import { pairKey, civPace } from '../honor-of-empires/web/src/sim/util.js';
const [mode='short',strategy='builder',era='medieval',people='Woodland People',seedStr='20270111',turnStr='28',placement='Sandbox',orderMode='queued']=process.argv.slice(2);
const seed=Number(seedStr), turns=Number(turnStr);
const nation=placement==='Realistic'?historicalRealms(era,era==='modern'?2026:null).find(x=>x.people===people&&!x.otherCentury):null;
const settings={difficulty:'Classic',aiDensity:'Low',aiMix:'Balanced Mix',naturalDisasters:true,wondersEnabled:true,pace:'Standard',eventsMode:'Standard',startingResources:'Standard',startEra:era,gameLength:mode,people:nation?.people||people,seed,...(nation?{placement:'Realistic',selectedNationId:nation.id,...(era==='modern'?{startYear:2026}:{})}: {})};
const pv=previewWorld(settings); let session=Session.newGame({settings,people,playerName:'Balanced QA',homelandId:nation?.capitalId||pv.eligible[0],seed:pv.seed,world:pv.world});
session.instant=orderMode==='instant';
const pid=session.playerId, metrics={mode,strategy,era,people,seed,placement,orderMode,nation:nation?.name,turns:0,buildOrders:0,recruitOrders:0,moveOrders:0,tradeOrders:0,warOrders:0,peaceOrders:0,loanOrders:0,researchOrders:0,completedBuildings:0,completedUnits:0,warTurns:0,deficitTurns:0,netDeficitTurns:0,eraTransitions:[],activeTradeTurns:0,aiWarTurns:0,aiTradeTurns:0,rejected:0,lowGold:Infinity,lowFood:Infinity};
const tracked=new Map(), seenNews=new Set(); let enemy=null;
function submit(o,key){const result=session.order(o); if(result.accepted){metrics[key]++;return true;}metrics.rejected++;return false;}
function affordable(o,stock){return Object.entries(orderCost(session.state,{...o,civId:pid})).every(([key,v])=>(stock[key]||0)>=v+(key==='gold'?40:key==='food'?35:0));}
for(let i=1;i<=turns;i++){
 const st=session.state,c=st.civilizations[pid],stock=st.resources[pid],r=st.research[pid]; assert.ok(c.alive,'player defeated');
 if(!r.current){const goal=TECHS.find(t=>t.era===c.eraId&&(t.breakthrough&&t.advancesTo||t.endgame)&&!r.known.includes(t.id));if(goal&&validateResearchPlan(st,pid,goal.id,researchPath(st,pid,goal.id)))submit({type:'research',techId:goal.id,path:true},'researchOrders');}
 const cities=Object.values(st.cities).filter(city=>!city.ruins&&st.territories[city.territoryId]?.owner===pid&&!city.siege);
 for(const city of cities.slice(0,2)){
  const tid=city.territoryId;if(st.production[tid]?.queue?.length)continue;
  const buildFirst=strategy==='builder'?i%3!==0:i%3===0;
  const builds=availableBuildings(st,tid,session.pending).sort((a,b)=>((b.effects?.foodPct||0)+(b.effects?.research||0)*10+(b.effects?.gold||0)*5)-((a.effects?.foodPct||0)+(a.effects?.research||0)*10+(a.effects?.gold||0)*5));
  const units=availableUnits(st,pid).filter(u=>!u.naval&&!u.air).sort((a,b)=>a.cost.gold-b.cost.gold);
  const options=[...(buildFirst?builds.map(b=>({type:'build',territoryId:tid,buildingId:b.id})):[]),...units.map(u=>({type:'recruit',territoryId:tid,unitId:u.id,count:1})),...(!buildFirst?builds.map(b=>({type:'build',territoryId:tid,buildingId:b.id})):[])];
  for(const o of options){if(!affordable(o,stock))continue;if(submit(o,o.type==='build'?'buildOrders':'recruitOrders')){tracked.set(`${tid}/${o.buildingId||o.unitId}/${i}`,{o,turn:i,before:o.type==='build'?city.buildings.includes(o.buildingId):city.garrison[o.unitId]||0});break;}}
 }
 const others=Object.values(st.civilizations).filter(x=>x.alive&&!x.isTribe&&x.id!==pid);
 if(i%4===1&&r.known.includes('currency'))for(const other of others){if(st.diplomacy[pairKey(pid,other.id)]?.status==='war'||st.diplomacy[pairKey(pid,other.id)]?.trade||!st.research[other.id]?.known.includes('currency'))continue;if(submit({type:'diplomacy',targetCivId:other.id,action:'propose_trade'},'tradeOrders'))break;}
 if(strategy==='military'){
  const army=Object.values(st.armies).find(a=>a.owner===pid&&!isFleet(a)&&!isAirGroup(a));
  if(army&&i>=3&&i<=15&&(!enemy||!st.civilizations[enemy]?.alive)){
   const border=Object.values(st.territories).find(t=>t.owner===pid&&terr(t.id)?.adj?.some(n=>st.territories[n]?.owner&&others.some(x=>x.id===st.territories[n].owner)));
   const rival=(border&&terr(border.id).adj.map(n=>st.territories[n]?.owner).find(id=>others.some(x=>x.id===id)&&st.diplomacy[pairKey(pid,id)]?.status!=='alliance'))||others.find(x=>st.diplomacy[pairKey(pid,x.id)]?.status!=='alliance')?.id;
   if(rival){if(st.diplomacy[pairKey(pid,rival)]?.status==='war'||submit({type:'diplomacy',targetCivId:rival,action:'declare_war'},'warOrders'))enemy=rival;}
  }
  if(army&&enemy&&st.diplomacy[pairKey(pid,enemy)]?.status==='war'){
   if(i>=16&&i%3===1)submit({type:'diplomacy',targetCivId:enemy,action:'propose_peace'},'peaceOrders');
   else if(!army.order){const targets=Object.values(st.territories).filter(t=>t.owner===enemy);const target=targets.find(t=>terr(army.territoryId)?.adj?.includes(t.id))||targets.find(t=>findPath(st,pid,army.territoryId,t.id,'attack')?.length);if(target)submit({type:'army_move',armyId:army.id,targetId:target.id,stance:'attack'},'moveOrders');}
  } else if(army&&!army.order&&i%3===1){const target=terr(army.territoryId)?.adj?.find(t=>st.territories[t]?.owner===pid);if(target)submit({type:'army_move',armyId:army.id,targetId:target,stance:'move'},'moveOrders');}
 }
 if(i===6&&stock.gold>100&&r.known.includes('currency'))submit({type:'take_loan',amount:10},'loanOrders');
 const result=await session.endTurn();assert.ok(result.advanced,result.reason);const next=session.state, nc=next.civilizations[pid], res=next.resources[pid];metrics.turns=i;
 if(nc.eraId!==c.eraId)metrics.eraTransitions.push({turn:i,from:c.eraId,to:nc.eraId});
 for(const [key,item] of tracked){const city=next.cities[item.o.territoryId];if(!city||next.territories[item.o.territoryId]?.owner!==pid)continue;const completed=item.o.type==='build'?city.buildings.includes(item.o.buildingId):(city.garrison[item.o.unitId]||0)>item.before;if(completed){metrics[item.o.type==='build'?'completedBuildings':'completedUnits']++;tracked.delete(key);}}
 for(const [id,resources] of Object.entries(next.resources))for(const [key,v] of Object.entries(resources))if(typeof v==='number')assert.ok(Number.isFinite(v)&&v>=-1e-8,`${id} ${key} ${v} on turn ${i}`);
 const rels=Object.entries(next.diplomacy);if(rels.some(([k,v])=>k.split('|').includes(pid)&&v.status==='war'))metrics.warTurns++;if(rels.some(([k,v])=>k.split('|').includes(pid)&&v.trade))metrics.activeTradeTurns++;
 if(rels.some(([k,v])=>!k.split('|').includes(pid)&&v.status==='war'))metrics.aiWarTurns++;if(rels.some(([k,v])=>!k.split('|').includes(pid)&&v.trade))metrics.aiTradeTurns++;
 const y=realmYield(next,pid);if(y.gold<y.upkeepGold||y.food<y.foodUse+y.upkeepFood)metrics.netDeficitTurns++;if(res.gold<=0||res.food<=0)metrics.deficitTurns++;
 metrics.lowGold=Math.min(metrics.lowGold,res.gold);metrics.lowFood=Math.min(metrics.lowFood,res.food);
 if(i===10||i===20){const restored=Session.fromEnvelope(session.envelope()).session;assert.equal(restored.state.turn,i);assert.deepEqual(restored.state.research[pid],next.research[pid]);assert.equal(restored.state.settings.gameLength,mode);session=restored;session.instant=orderMode==='instant';}
 if(i%5===0)console.error(JSON.stringify({turn:i,era:nc.eraId,build:metrics.completedBuildings,recruits:metrics.completedUnits,war:metrics.warTurns,trade:metrics.activeTradeTurns,stock:res}));
}
console.log(JSON.stringify({...metrics,finalStock:session.state.resources[pid],alive:session.state.civilizations[pid].alive}));
