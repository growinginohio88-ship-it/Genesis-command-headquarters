import test from 'node:test';
import assert from 'node:assert/strict';
import { tariffEffects } from '../honor-of-empires/web/src/sim/taxation.js';
import { pickAiArchetype } from '../honor-of-empires/web/src/data/ai_profiles.js';
test('tariff relief stimulates trade and high tariffs have diminishing gross yield',()=>{
 const t=rate=>tariffEffects({taxes:{trade:rate}});
 assert.equal(t(50).goldMult,1);
 assert.ok(t(25).tradePct>0);
 assert.ok(t(100).goldMult-t(75).goldMult<t(75).goldMult-t(50).goldMult);
 assert.ok(t(100).stability<t(75).stability);
});
test('custom AI mixes override historical tendencies and remain deterministic',()=>{
 for(const mix of ['Conquerors','Builders & Traders','Random'])for(const roll of [0,.15,.35,.55,.75,.95]){
  assert.equal(pickAiArchetype(mix,()=>roll,{name:'Carthage'}),pickAiArchetype(mix,()=>roll));
 }
});
