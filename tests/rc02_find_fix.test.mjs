import test from 'node:test';
import assert from 'node:assert/strict';
import { LEGEND_MANIFEST } from '../honor-of-empires/web/src/data/legend_manifest.js';
import { legendFor, legendEraEligible } from '../honor-of-empires/web/src/data/legend_catalog.js';
import { eraStartBriefHtml, nationDossierHtml } from '../honor-of-empires/web/src/ui/nation_selection.js';
import { ROSTER } from '../honor-of-empires/web/src/data/roster.js';
import { beginDemographicTransition, migrateDemographicTransition, populationScaleForCiv, manpowerFactorForCiv } from '../honor-of-empires/web/src/sim/effects.js';
import { awardWarScore, normalizeWarScores } from '../honor-of-empires/web/src/sim/war_score.js';
import { createBattleLab } from '../honor-of-empires/web/src/lab/battle_lab_model.js';
import { dissolveLandlessNations, scoreUpdate, withdrawalPreview, withdrawNow } from '../honor-of-empires/web/src/sim/systems.js';
import { legacyScoreForCiv, rankLegacyScores } from '../honor-of-empires/web/src/sim/legacy_score.js';
import { battlePlansHtml, withdrawalChoices, withdrawalHtml } from '../honor-of-empires/web/src/ui/engagement_orders.js';
import { withdrawalTerms } from '../honor-of-empires/web/src/sim/battle_command.js';
import { applyOrder } from '../honor-of-empires/web/src/sim/orders.js';
import { countArmiesMen } from '../honor-of-empires/web/src/sim/battle_reports.js';

test('F04/F06 keep stable figure IDs while correcting the known anachronistic pools',()=>{
 assert.equal(legendFor('Viracocha Inca').id,'legend_bronze_mountain_viracocha_inca');
 assert.equal(legendFor('Viracocha Inca').homeEra,'medieval');
 assert.equal(legendFor('Topa Inca Yupanqui').homeEra,'renaissance');
 for(const name of ['Viracocha Inca','Topa Inca Yupanqui'])assert.equal(legendEraEligible(legendFor(name),'bronze'),false);
 for(const name of ['Alan Turing','Dwight D. Eisenhower','Georgy Zhukov','Isoroku Yamamoto']){
  assert.equal(legendFor(name).homeEra,'modern');assert.equal(legendEraEligible(legendFor(name),'industrial'),false);
 }
 assert.equal(new Set(LEGEND_MANIFEST.map(r=>r.id)).size,661);
});

test('F05/F07/F08/F09 dossiers distinguish recruitable figures, other-era heritage and flavour origins',()=>{
 const ancient=ROSTER.find(r=>r.era==='ancient'),html=nationDossierHtml(ancient);
 assert.match(html,/Figures of this heritage from other eras/);
 assert.doesNotMatch(html,/How it can rise in play/);
 assert.match(html,/Origins and inspiration \(flavour\)/);
 assert.match(html,/unique worldwide/);
 assert.match(eraStartBriefHtml('ancient',ancient),/What you start with/);
 assert.match(eraStartBriefHtml('ancient',ancient),/village/);
});

test('F15 demographic rescaling is bounded by 2% per turn and older transitions migrate without a jump',()=>{
 const s={turn:0,civilizations:{a:{eraId:'ancient'}}};
 beginDemographicTransition(s,'a','bronze');s.civilizations.a.eraId='bronze';
 let pop=populationScaleForCiv(s,'a'),men=manpowerFactorForCiv(s,'a');
 for(let i=1;i<=100;i++){s.turn=i;const p=populationScaleForCiv(s,'a'),m=manpowerFactorForCiv(s,'a');assert.ok(p<=pop*1.020000001);assert.ok(m<=men*1.020000001);pop=p;men=m;}
 s.turn=3;s.civilizations.a.demographicTransition={eraId:'bronze',startTurn:0,turns:8,fromPopulation:1,fromManpower:1};
 const before=populationScaleForCiv(s,'a');migrateDemographicTransition(s,'a');
 assert.equal(populationScaleForCiv(s,'a'),before);s.turn++;assert.ok(populationScaleForCiv(s,'a')<=before*1.020000001);
});

test('F16 each war side remains on its intended 0–100 scale, including legacy overflow',()=>{
 const rel={status:'war',warScore:{a:261.5,b:5}};
 normalizeWarScores(rel);assert.deepEqual(rel.warScore,{a:100,b:5});
 awardWarScore(rel,'a',50);assert.equal(rel.warScore.a,100);
 awardWarScore(rel,'b',12.5);assert.equal(rel.warScore.b,17.5);
 awardWarScore(rel,'b',-100);assert.equal(rel.warScore.b,17.5);
 rel.warScore.b=-1;normalizeWarScores(rel);assert.equal(rel.warScore.b,0);
});

test('F18/F19 landless AI dissolves after grace; archives reserves and retains consistent canonical score',()=>{
 const lab=createBattleLab({era:'iron',domain:'land',seed:81}),s=lab.state,id=lab.enemyId,c=s.civilizations[id];
 for(const t of Object.values(s.territories))if(t.owner===id)t.owner=null;
 const gold=s.resources[id].gold;dissolveLandlessNations(s);assert.equal(c.alive,true);
 s.turn++;dissolveLandlessNations(s);assert.equal(c.alive,true);
 s.turn++;dissolveLandlessNations(s);scoreUpdate(s);
 assert.equal(c.alive,false);assert.equal(c.defeatRecord.treasury.gold,gold);
 assert.ok(Object.values(s.resources[id]).every(x=>x===0));
 assert.ok(!Object.values(s.armies).some(a=>a.owner===id));
 assert.equal(c.score,legacyScoreForCiv(s,id).score);assert.ok(!rankLegacyScores(s).some(r=>r.civId===id));
});

test('F19 active exile and offworld nations remain alive without Earth territory',()=>{
 for(const mode of ['exile','space']){
  const lab=createBattleLab({era:'iron',domain:'land',seed:82}),s=lab.state,id=lab.enemyId;
  for(const t of Object.values(s.territories))if(t.owner===id)t.owner=null;
  if(mode==='exile')s.civilizations[id].exile={turnsLeft:3};else (s.space??={})[id]={colonies:[{body:'moon',arriveTurn:0}]};
  for(let i=0;i<5;i++){s.turn++;dissolveLandlessNations(s);}
  assert.equal(s.civilizations[id].alive,true);
 }
});

test('F11/F12 battle orders expose plans and withdrawal routes; withdrawal matches preview without a turn or phase',()=>{
 const lab=createBattleLab({era:'medieval',domain:'land',seed:83}),s=lab.state,id=lab.playerId,a=s.armies['lab-blue'];
 assert.match(battlePlansHtml(s,id,a),/data-engage-plan/);assert.match(battlePlansHtml(s,id,a),/Flank &amp; Encircle/);
 const choices=withdrawalChoices(s,id,a);assert.ok(choices.length>0);assert.match(withdrawalHtml(s,id,a),/CONFIRM WITHDRAW TO/);
 const target=choices[0].target,preview=withdrawalPreview(s,a,target,withdrawalTerms(s,a)),men=countArmiesMen([a]),turn=s.turn,rounds=s.activeEngagements[lab.key].rounds;
 applyOrder(s,{type:'army_move',civId:id,armyId:a.id,stance:'retreat',targetId:target},{});
 assert.equal(withdrawNow(s,id,a.id),true);assert.equal(a.territoryId,target);
 assert.ok(Math.abs(men-countArmiesMen([a])-preview.men)<=2);
 assert.equal(s.turn,turn);if(s.activeEngagements[lab.key])assert.equal(s.activeEngagements[lab.key].rounds,rounds);
});
