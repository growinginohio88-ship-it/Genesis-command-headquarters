import test from 'node:test';
import assert from 'node:assert/strict';
import { Session, previewWorld } from '../honor-of-empires/web/src/sim/session.js';
import { cityProductionWork, availableUnits } from '../honor-of-empires/web/src/sim/effects.js';
import { productionTurns } from '../honor-of-empires/web/src/sim/production_eta.js';
import { createSystems } from '../honor-of-empires/web/src/sim/systems.js';
import { loanLimit, takeLoan, treasuryTurn } from '../honor-of-empires/web/src/sim/taxation.js';
import { LOANS } from '../honor-of-empires/web/src/data/taxation.js';
import { CLAIMS } from '../honor-of-empires/web/src/data/diplomacy.js';
import { startForge, claimsTurn, claimOn } from '../honor-of-empires/web/src/sim/claims.js';
import { shortDuration } from '../honor-of-empires/web/src/sim/util.js';
const setup={difficulty:'Classic',aiDensity:'Low',aiMix:'Balanced Mix',naturalDisasters:false,wondersEnabled:true,pace:'Standard',eventsMode:'Standard',startingResources:'Standard',startEra:'medieval',people:'Woodland People',seed:107};
const pv=previewWorld(setup);
const make=mode=>Session.newGame({settings:{...setup,gameLength:mode},people:setup.people,playerName:'U02 completion',homelandId:pv.eligible[0],seed:pv.seed,world:structuredClone(pv.world)});

test('mixed construction and training countdowns include intervening work and count real production turns',()=>{
 for(const mode of ['long','short']){
  const s=structuredClone(make(mode).state),id=s.playerCivilizationId,tid=s.civilizations[id].capitalId,city=s.cities[tid],budget=cityProductionWork(s,tid);s.territories[tid].automation=false;
  const u=availableUnits(s,id).find(u=>!u.naval&&!u.air&&u.years>0);assert.ok(u);
  // Existing mixed queue, with an earlier unit that must be counted in the city page forecast.
  const q=s.production[tid].queue=[{qid:'a',kind:'unit',id:u.id,count:1,yearsLeft:budget*2.2,totalYears:budget*2.2},{qid:'b',kind:'building',id:'granary',yearsLeft:budget*.2,totalYears:budget*.2}];
  const expected=productionTurns(s,tid,q[1]);assert.ok(expected>=2);const prior=JSON.stringify(q);
  assert.equal(productionTurns(s,tid,q[1],[{type:'cancel_queue',territoryId:tid,qid:'a',civId:id}]),1);
  assert.equal(JSON.stringify(q),prior,'forecast must be pure');
  const systems=createSystems();for(let t=1;t<=expected;t++){systems.productionAndConstruction(s);assert.equal(s.production[tid].queue.some(x=>x.qid==='b'),t<expected);}
  assert.ok(city.buildings.includes('granary'));
 }
});
test('a new recruit forecast includes already submitted construction, not just current unit work',()=>{
 const s=structuredClone(make('short').state),id=s.playerCivilizationId,tid=s.civilizations[id].capitalId,u=availableUnits(s,id).find(u=>!u.naval&&!u.air&&u.years>0);
 s.production[tid].queue=[];const target={type:'recruit',territoryId:tid,unitId:u.id,count:3};const alone=productionTurns(s,tid,target);const pending=Array.from({length:4},(_,i)=>({type:'build_road',territoryId:tid,civId:id,orderId:'road'+i}));
 assert.ok(productionTurns(s,tid,target,pending)>alone);
});
test('Short loans keep the same borrowing limit and principal, with half the repayment term',()=>{
 const a={turn:0,settings:{gameLength:'long'},civilizations:{c:{}},research:{c:{known:['currency']}},resources:{c:{gold:1000}}},b=structuredClone(a);b.settings.gameLength='short';
 assert.equal(loanLimit(a,'c',100),loanLimit(b,'c',200));
 assert.ok(takeLoan(a,'c',100,100));assert.ok(takeLoan(b,'c',100,200));
 assert.equal(a.civilizations.c.debt.owed,b.civilizations.c.debt.owed);assert.equal(a.civilizations.c.inflation,b.civilizations.c.inflation);
 for(const [s,gross] of [[a,100],[b,200]]){const term=shortDuration(s,LOANS.term);assert.equal(s.civilizations.c.debt.turnsLeft,term);for(let t=0;t<term;t++){s.turn=t;treasuryTurn(s,'c',gross);if(t<term-1)assert.ok(s.civilizations.c.debt);}assert.equal(s.civilizations.c.debt,undefined);}
});
test('forging a claim in both modes completes on the quoted turn, preserving time to use it',()=>{
 for(const mode of ['long','short']){
  const s=structuredClone(make(mode).state),id=s.playerCivilizationId,other=Object.values(s.civilizations).find(c=>c.alive&&c.id!==id&&!c.isTribe),tid=other.capitalId;
  startForge(s,id,tid,()=>{});const due=shortDuration(s,CLAIMS.forgeTurns);assert.equal(s.claimForge[id].done,s.turn+due);
  for(let i=1;i<=due;i++){s.turn=i;claimsTurn(s,()=>{});assert.equal(!!s.claimForge[id],i<due);}assert.equal(claimOn(s,id,tid)?.kind,'forged');assert.equal(s.claims[id][tid].until,due+CLAIMS.forgedTurns);
 }
});

test('decision cooldown, effect-duration text and actual spy growth agree in both modes',async()=>{
 const { decisionsPanelHtml, espionagePanelHtml }=await import('../honor-of-empires/web/src/ui/statecraft_panels.js');
 const { networkGrowth, espionageTurn }=await import('../honor-of-empires/web/src/sim/espionage.js');
 for(const mode of ['long','short']){
  const s=structuredClone(make(mode).state),id=s.playerCivilizationId,other=Object.values(s.civilizations).find(c=>c.alive&&c.id!==id&&!c.isTribe).id;
  const text=decisionsPanelHtml(s,id,{probe:()=>true});
  assert.match(text,new RegExp('\\+12 stability for '+shortDuration(s,5)+' turns'));
  assert.match(text,new RegExp('cooldown '+shortDuration(s,12)+' turns'));
  s.spyNetworks={[id]:{[other]:{strength:10,since:s.turn}}};
  const delta=networkGrowth(s,id,other); assert.ok(espionagePanelHtml(s,id,other).includes('Grows by '+delta+' a turn'));
  espionageTurn(s,()=>{}); assert.equal(s.spyNetworks[id][other].strength,Math.round((10+delta)*10)/10);
 }
});
