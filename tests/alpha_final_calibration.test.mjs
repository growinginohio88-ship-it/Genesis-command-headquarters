import test from 'node:test';
import assert from 'node:assert/strict';
import { DIFFICULTY, BUILDING_BY_ID, TECH_BY_ID, BALANCE } from '../honor-of-empires/web/src/data/rules.js';
import { INDUSTRIAL_DOCTRINES } from '../honor-of-empires/web/src/sim/warfare_24.js';
import { researchPaceMultiplier } from '../honor-of-empires/web/src/sim/research_pace.js';
import { advanceCulturalIntegration } from '../honor-of-empires/web/src/sim/systems.js';
test('approved difficulty bonuses are small, no starting or economic advantage',()=>{
 for(const d of Object.values(DIFFICULTY)){assert.equal(d.aiBonusPct,0);assert.equal(d.aiYieldPct,0);assert.equal(d.playerCombat,1);}
 assert.equal(DIFFICULTY.Classic.aiCombat,1);
 assert.equal(DIFFICULTY.Legendary.aiCombat,1.03);assert.equal(DIFFICULTY.Grandmaster.aiCombat,1.06);
});
test('industrial Stock Exchange and later defensive doctrine',()=>{
 assert.equal(BUILDING_BY_ID.stock_exchange.requires,'stock_exchanges');assert.equal(TECH_BY_ID.stock_exchanges.era,'industrial');
 assert.equal(INDUSTRIAL_DOCTRINES.future_defense.effects.defensePct,30);
 assert.equal(INDUSTRIAL_DOCTRINES.trench_attrition.effects.defensePct??0,0,'trench defense is contextual, never a global bonus');
 assert.equal(INDUSTRIAL_DOCTRINES.future_defense.casualtyMult,0.85);
});
test('emerging tribes have bounded research catch-up, not free era skips',()=>{
 const state={civilizations:{tribe:{eraId:'iron',isTribe:true},lead:{eraId:'modern'}}};
 assert.equal(researchPaceMultiplier(state,'tribe',2),1);assert.equal(researchPaceMultiplier(state,'tribe',6),1.4);
});
test('economic integration does not instantly erase local identity',()=>{
 const t={id:'province',owner:'x',cultureId:'foreign',integration:100,culturalIntegration:{owner:'x',culture:'home',progress:0}};
 const state={meta:{settings:{pace:'Standard'}},civilizations:{x:{id:'x',capitalId:'capital',stability:60}},territories:{capital:{cultureId:'home'},province:t},cities:{},resources:{},corruption:{}};
 assert.equal(advanceCulturalIntegration(state,t,BALANCE.integrationPerYear),false);assert.equal(t.cultureId,'foreign');
 const before=t.culturalIntegration.progress;t.revolt={};assert.equal(advanceCulturalIntegration(state,t,100),false);assert.equal(t.culturalIntegration.progress,before);delete t.revolt;
 for(let i=0;i<60&&t.cultureId==='foreign';i++)advanceCulturalIntegration(state,t,BALANCE.integrationPerYear);
 assert.equal(t.cultureId,'home');assert.equal(t.culturalIntegration,undefined);
});
