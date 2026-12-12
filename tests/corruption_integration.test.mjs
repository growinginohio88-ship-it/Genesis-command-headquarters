import test from 'node:test';
import assert from 'node:assert/strict';
import { GOVERNMENTS,PEOPLES,TECH_BY_ID,LAW_BY_ID,DECISION_BY_ID } from '../honor-of-empires/web/src/data/rules.js';
import { FAITHS } from '../honor-of-empires/web/src/data/faiths.js';
import { CORRUPTION_GOVERNMENTS,CORRUPTION_CULTURES,CORRUPTION_FAITHS,CORRUPTION_FAITH_PRACTICES,CORRUPTION_TECHS,CORRUPTION_LAWS,CORRUPTION_DECISIONS } from '../honor-of-empires/web/src/data/corruption.js';
import { corruptionOf,corruptionPressure,corruptionEffects,corruptionRisk,advanceCorruption,corruptionDecisionReady,applyCorruptionDecision,corruptionDecisionValue } from '../honor-of-empires/web/src/sim/corruption.js';
function fixture(stability=80){return {turn:1,settings:{eventsMode:'Off'},civilizations:{c:{id:'c',alive:true,stability,government:'tribal_council',people:'Woodland People',taxRate:50}},territories:{a:{id:'a',owner:'c',integration:100}},research:{c:{known:[]}},greatPeople:{},lawsAndDecisions:{c:{laws:[]}},resources:{c:{gold:100,influence:100}}};}
test('complete government, culture, faith and policy registry coverage',()=>{
 for(const g of GOVERNMENTS)assert.ok(CORRUPTION_GOVERNMENTS[g.id],g.id);
 for(const p of Object.keys(PEOPLES))assert.ok(CORRUPTION_CULTURES[p],p);
 for(const f of FAITHS){assert.ok(CORRUPTION_FAITHS[f.family],f.id);assert.ok(CORRUPTION_FAITH_PRACTICES[f.id],f.id);assert.ok(TECH_BY_ID[CORRUPTION_FAITH_PRACTICES[f.id][1]],f.id+' oversight tech');}
 for(const p of [...CORRUPTION_LAWS,...CORRUPTION_DECISIONS])assert.ok(TECH_BY_ID[p.requires],p.id+' prerequisite');
 for(const p of CORRUPTION_LAWS)assert.ok(LAW_BY_ID[p.id]);
 for(const p of CORRUPTION_DECISIONS)assert.ok(DECISION_BY_ID[p.id]);
});
test('instability and overload raise corruption, technologies and oversight counter it',()=>{
 const s=fixture(),a=corruptionPressure(s,'c',{over:0}).target;
 s.civilizations.c.stability=20;
 const b=corruptionPressure(s,'c',{over:20}).target;assert.ok(b>a+30);
 s.research.c.known=Object.keys(CORRUPTION_TECHS);s.lawsAndDecisions.c.laws=['press_freedom','provincial_administration'];
 assert.ok(corruptionPressure(s,'c',{over:20},{corruptionResistance:17}).target<b-20);
 assert.ok(corruptionRisk(20,35)>corruptionRisk(90,35));assert.equal(corruptionRisk(20,35,'Off'),0);
});
test('old saves neutral; bounded drift, same-turn idempotence, save roundtrip and recovery',()=>{
 const s=fixture(20);assert.equal(corruptionOf(s,'c'),0);assert.equal(corruptionEffects(s,'c').gold,0);
 for(let i=1;i<100;i++){s.turn=i;advanceCorruption(s,'c',{over:20},{},null);const first=corruptionOf(s,'c');advanceCorruption(s,'c',{over:20},{},null);assert.equal(corruptionOf(s,'c'),first);}
 assert.ok(corruptionOf(s,'c')>30);assert.ok(corruptionEffects(s,'c').gold<=.195);assert.ok(corruptionEffects(s,'c').stability<=5);
 const restored=JSON.parse(JSON.stringify(s));assert.deepEqual(restored.civilizations.c.corruption,s.civilizations.c.corruption);
 restored.civilizations.c.stability=100;restored.research.c.known=Object.keys(CORRUPTION_TECHS);
 for(let i=100;i<150;i++){restored.turn=i;advanceCorruption(restored,'c',{over:0},{corruptionResistance:17},null);}
 assert.ok(corruptionOf(restored,'c')<5);
});
test('scandal costs and reform response are bounded and accessible to AI and player',()=>{
 const s=fixture(40);s.civilizations.c.corruption={level:50,scandal:{sector:'gold',until:7}};
 assert.ok(corruptionEffects(s,'c').gold>0);const d=DECISION_BY_ID.integrity_inquiry;
 assert.equal(corruptionDecisionReady(s,'c',d),true);assert.ok(corruptionDecisionValue(s,'c',d)>8);
 assert.equal(applyCorruptionDecision(s,'c',d),true);assert.equal(corruptionOf(s,'c'),42);assert.equal(s.civilizations.c.corruption.scandal,undefined);
});

test('every institutional penalty stays bounded, scandals expire and stable states are safer',()=>{
 const s=fixture(90);s.civilizations.c.corruption={level:100,scandal:{sector:'faith',until:3}};
 const before=corruptionEffects(s,'c');assert.ok(before.faith>.05);
 s.turn=3;assert.ok(corruptionEffects(s,'c').faith<=.05);
 for(const v of Object.values(corruptionEffects(s,'c')))assert.ok(Number.isFinite(v)&&v>=0);
 assert.ok(corruptionRisk(90,10)<corruptionRisk(30,10));
});

test('real paid decision pipeline deducts once and enforces cooldown',async()=>{
 const {validateOrder,applyOrder,orderCost}=await import('../honor-of-empires/web/src/sim/orders.js');
 const s=fixture(70);s.research.c.known=['elders_council'];s.civilizations.c.eraId='ancient';s.civilizations.c.corruption={level:30};s.lawsAndDecisions.c={laws:[],active:[],lastUsed:{}};
 const o={type:'decision',decisionId:'integrity_inquiry',civId:'c',orderId:'integrity',expectedTurn:s.turn};
 const cost=orderCost(s,o);
 assert.equal(validateOrder(o,s,[]),true);
 applyOrder(s,o,{news:()=>{}});
 assert.equal(s.resources.c.gold,100-cost.gold);assert.equal(s.resources.c.influence,100-cost.influence);
 assert.equal(corruptionOf(s,'c'),22);
 assert.match(validateOrder(o,s,[]),/Available again/);
});
test('government confidence follows its own meter and corruption penalties refresh after reform',()=>{
 const s=fixture(80);s.governance={c:{system:'dynasty',legitimacy:15,approval:95}};
 const a=corruptionPressure(s,'c').target;s.governance.c.legitimacy=95;
 assert.ok(a>corruptionPressure(s,'c').target);
 s.civilizations.c.corruption={level:70};
 const x=corruptionEffects(s,'c').gold;s.civilizations.c.corruption.level=30;
 assert.ok(corruptionEffects(s,'c').gold<x);
});
