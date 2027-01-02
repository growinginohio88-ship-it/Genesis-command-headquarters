/** Reproducible full-turn campaign sample, no resources, troops or technologies granted. */
import assert from 'node:assert/strict';
import {Session,previewWorld} from '../honor-of-empires/web/src/sim/session.js';
import {realmYield,availableBuildings,availableUnits,unitCost} from '../honor-of-empires/web/src/sim/effects.js';
import {civPace,pairKey} from '../honor-of-empires/web/src/sim/util.js';
import {TECHS,ERA_BY_ID} from '../honor-of-empires/web/src/data/rules.js';
import {researchPath,validateResearchPlan} from '../honor-of-empires/web/src/sim/research.js';
import {orderCost} from '../honor-of-empires/web/src/sim/orders.js';
import {loanLimit} from '../honor-of-empires/web/src/sim/taxation.js';
const [era='ancient',year='',mode='short',people='Woodland People',seedStr='20270117',length='50',strategy='builder']=process.argv.slice(2),seed=Number(seedStr),turns=Number(length);
const opts={startEra:era,gameLength:mode,people,seed,difficulty:'Classic',aiDensity:'Low',aiMix:'Balanced Mix',pace:'Standard',startingResources:'Standard',naturalDisasters:true,wondersEnabled:true,eventsMode:'Standard',...(year?{startYear:Number(year)}:{})};
const pv=previewWorld(opts);let game=Session.newGame({settings:opts,people,playerName:'Economy QA',homelandId:pv.eligible[0],seed:pv.seed,world:pv.world});const pid=game.playerId;
const q=(a,p)=>{a=a.filter(Number.isFinite).sort((x,y)=>x-y);return a[Math.floor((a.length-1)*p)]??null;};
const ratio=(s,id)=>{const c=s.civilizations[id],y=realmYield(s,id),units=availableUnits(s,id).filter(u=>!u.naval&&!u.air&&!u.levy&&(u.era||TECHS.find(t=>t.id===u.requires)?.era)===c.eraId),cost=q(units.map(u=>unitCost(s,id,u.id).gold||0).filter(n=>n>0),.5);return {net:(y.gold-y.upkeepGold)*civPace(s,id),income:y.gold*civPace(s,id),cost,ratio:cost?(y.gold-y.upkeepGold)*civPace(s,id)/cost:null,lands:Object.values(s.territories).filter(t=>t.owner===id).length};};
const samples=s=>Object.values(s.civilizations).filter(c=>c.alive&&!c.isTribe&&!c.isPlayer).map(c=>ratio(s,c.id));
const distrib=rows=>({count:rows.length,net:[0,.25,.5,.75,1].map(p=>q(rows.map(x=>x.net),p)),ratio:[0,.25,.5,.75,1].map(p=>q(rows.map(x=>x.ratio),p)),perLand:[.25,.5,.75].map(p=>q(rows.map(x=>x.net/Math.max(1,x.lands)),p))});
const opening={player:ratio(game.state,pid),ai:distrib(samples(game.state))};let executed=0,accepted=0,rejected=0,warTurns=0,aiWarTurns=0,arrearsTurns=0,aiArrearsTurns=0,zeroGold=0,zeroFood=0,aiDefaultTurns=0,loans=0,builds=0,recruits=0,transition=null,dead=false,maxDebt=0,ledgerChecks=0;const traces=[];
const submit=o=>{const r=game.order(o);if(r.accepted){accepted++;return true;}rejected++;return false;};
for(let i=1;i<=turns;i++){
 const s=game.state,c=s.civilizations[pid],stock=s.resources[pid],r=s.research[pid];if(!c.alive){dead=true;break;}
 const y=realmYield(s,pid),pace=civPace(s,pid),net=(y.gold-y.upkeepGold)*pace;
 if(!r.current){const goal=TECHS.find(t=>t.era===c.eraId&&(t.breakthrough&&t.advancesTo||t.endgame)&&!r.known.includes(t.id));if(goal&&validateResearchPlan(s,pid,goal.id,researchPath(s,pid,goal.id)))submit({type:'research',techId:goal.id,path:true});}
 if(i===3&&strategy==='military'){const foe=Object.values(s.civilizations).find(x=>x.alive&&!x.isTribe&&x.id!==pid);if(foe)submit({type:'diplomacy',action:'declare_war',targetCivId:foe.id});}
 if(i%7===0&&!c.debt&&stock.gold<Math.max(35,y.gold*pace*2)&&net>0){const amount=Math.min(loanLimit(s,pid,y.gold*pace),Math.floor(y.gold*pace));if(amount>=10&&submit({type:'take_loan',amount}))loans++;}
 if(c.debt?.owed&&stock.gold>c.debt.owed+Math.max(35,y.upkeepGold*pace*2))submit({type:'repay_loan'});
 if(i%3===0&&c.economyStatus?.unpaid>0&&c.taxRate<70&&c.stability>50)submit({type:'set_tax',rate:Math.min(70,c.taxRate+5)});
 const cities=Object.values(s.cities).filter(x=>!x.ruins&&!x.siege&&s.territories[x.territoryId]?.owner===pid);const reserve=Math.max(15,y.upkeepGold*pace*.5),budget={...stock};
 if(net>0||stock.gold>reserve*4)for(const city of cities.slice(0,2)){
  const tid=city.territoryId;if(s.production[tid]?.queue?.length)continue;
  const buildings=availableBuildings(s,tid,game.pending).filter(b=>b.effects?.gold||b.effects?.foodPct||b.effects?.research||b.effects?.wood||b.effects?.stone).sort((a,b)=>(a.cost.gold||0)-(b.cost.gold||0));
  const units=availableUnits(s,pid).filter(u=>!u.naval&&!u.air&&!u.levy).sort((a,b)=>Number(b.era===c.eraId)-Number(a.era===c.eraId)||(a.cost.gold||0)-(b.cost.gold||0));
  const bs=buildings.map(b=>({type:'build',territoryId:tid,buildingId:b.id})),us=units.map(u=>({type:'recruit',territoryId:tid,unitId:u.id,count:1}));
  const opts=(strategy==='military'?i%3!==0:i%3===0)?[...us,...bs]:[...bs,...us];
  for(const o of opts){const cost=orderCost(s,{...o,civId:pid});if(!Object.entries(cost).every(([k,v])=>(budget[k]||0)>=v+(k==='gold'?reserve:k==='food'?10:0)))continue;if(submit(o)){for(const [k,v] of Object.entries(cost))budget[k]-=v;if(o.type==='build')builds++;else recruits++;break;}}
 }
 const result=await game.endTurn();assert.ok(result.advanced,result.reason);executed++;const ns=game.state,nc=ns.civilizations[pid],res=ns.resources[pid],l=ns.lastResourceLedger;assert.ok(l);assert.equal(l.turn,ns.turn);
 for(const id of new Set([...Object.keys(l.opening),...Object.keys(l.closing)])){const a=l.opening[id]||{},b=l.closing[id]||{};for(const k of new Set([...Object.keys(a),...Object.keys(b)])){const value=(a[k]||0)+Object.values(l.stages).reduce((n,d)=>n+(d[id]?.[k]||0),0);assert.ok(Math.abs(value-(b[k]||0))<1e-6,`${id}/${k} ${value} != ${b[k]}`);assert.ok((b[k]||0)>=-1e-8);ledgerChecks++;}}
 for(const civ of Object.values(ns.civilizations)){if(!civ.alive||civ.isTribe)continue;if(civ.economyStatus?.arrears>0&&civ.id!==pid)aiArrearsTurns++;if(civ.debt?.restructured&&civ.id!==pid)aiDefaultTurns++;}
 if(Object.entries(ns.diplomacy).some(([k,v])=>k.split('|').includes(pid)&&v.status==='war'))warTurns++;if(Object.entries(ns.diplomacy).some(([k,v])=>!k.split('|').includes(pid)&&v.status==='war'))aiWarTurns++;
 if(nc.economyStatus?.arrears>0)arrearsTurns++;if(res.gold<=0)zeroGold++;if(res.food<=0)zeroFood++;maxDebt=Math.max(maxDebt,(nc.debt?.owed||0)+(nc.economyStatus?.arrears||0));if(!transition&&nc.eraId!==era)transition=i;
 if(i%10===0||i===turns){traces.push({turn:i,era:nc.eraId,gold:res.gold,food:res.food,arrears:nc.economyStatus?.arrears||0,debt:nc.debt?.owed||0,pressure:nc.financialPressure?.stress||0,ai:distrib(samples(ns))});const re=Session.fromEnvelope(game.envelope()).session;assert.ok(re);assert.deepEqual(re.state.lastResourceLedger,l);game=re;}
}
console.log(JSON.stringify({era,year,mode,people,seed,strategy,opening,executed,dead:dead||!game.state.civilizations[pid].alive,accepted,rejected,warTurns,aiWarTurns,arrearsTurns,aiArrearsTurns,aiDefaultTurns,zeroGold,zeroFood,loans,builds,recruits,maxDebt,ledgerChecks,transition,traces,final:game.state.resources[pid]}));
