import test from 'node:test';
import assert from 'node:assert/strict';
import {TECHS,UNIT_BY_ID,TACTICS} from '../honor-of-empires/web/src/data/rules.js';
import {tacticEligibility,builtTrenchLevel} from '../honor-of-empires/web/src/sim/tactics.js';
import {fieldWorkDefensePct,trenchProtectionFactor} from '../honor-of-empires/web/src/sim/field_works.js';
import {eraWarfareBonus} from '../honor-of-empires/web/src/sim/military_xp.js';
import {tacticMult} from '../honor-of-empires/web/src/sim/systems.js';
import {airMissionCombatMultipliers} from '../honor-of-empires/web/src/sim/warfare_24.js';
import {aircraftRemaining,loseAirframes,loseGarrisonWings} from '../honor-of-empires/web/src/sim/air_attrition.js';
import {aircraftPerWing,navalRole} from '../honor-of-empires/web/src/sim/military_industry.js';
import {orbitalPower} from '../honor-of-empires/web/src/sim/galactic_war.js';
import {createBattleLab} from '../honor-of-empires/web/src/lab/battle_lab_model.js';
import {campaignBattleView,renderCampaignBattle} from '../honor-of-empires/web/src/ui/campaign_battle_view.js';
const state=()=>({turn:1,civilizations:{a:{id:'a',alive:true,eraId:'modern'},b:{id:'b',alive:true,eraId:'modern'}},research:{a:{known:TECHS.map(t=>t.id)},b:{known:TECHS.map(t=>t.id)}},territories:{t:{owner:'a',fieldWorks:{}}},cities:{},armies:{},activeEngagements:{},space:{}});
const army=(units={rifle_division:4})=>({id:'army',owner:'a',territoryId:'t',units});
test('Trench Defense requires technology, existing friendly trenches, and a defensive posture',()=>{
 const s=state(),a=army();
 assert.notEqual(tacticEligibility(s,a,'trench_defense'),true);
 s.territories.t.fieldWorks.trenches=1;
 assert.equal(tacticEligibility(s,a,'trench_defense'),true);
 assert.notEqual(tacticEligibility(s,a,'trench_defense',{defending:false}),true);
 s.activeEngagements.x={status:'active',territoryId:'t',attackerId:'a',defenderId:'b',attackerArmyIds:['army'],defenderArmyIds:[]};
 assert.notEqual(tacticEligibility(s,a,'trench_defense'),true);
 delete s.activeEngagements.x;
 s.territories.t.owner='b';assert.notEqual(tacticEligibility(s,a,'trench_defense'),true);
 s.territories.t.owner='a';s.research.a.known=[];assert.notEqual(tacticEligibility(s,a,'trench_defense'),true);
});
test('Rifling no longer supplies phantom trenches; built lines have counterplay and do not stack obsolete fortifications',()=>{
 const s=state();s.research.a.known=['rifling','trench_warfare'];
 assert.equal(eraWarfareBonus(s,'a',{rifle_division:4},{attacking:false}).pct,0);
 s.territories.t.fieldWorks={trenches:3,watchtower:1,star_redoubt:1};
 assert.equal(fieldWorkDefensePct(s,'t'),45);
 assert.equal(trenchProtectionFactor({rifle_division:6}),1);
 assert.ok(trenchProtectionFactor({main_battle_tank:6})<.5);
 assert.ok(fieldWorkDefensePct(s,'t',{attackerUnits:{main_battle_tank:6}})<45);
 assert.equal(builtTrenchLevel(s,'t','b'),0);
});
test('Battle presentation shows constructed trenches on the initial screen, and removes them when destroyed',()=>{
 const lab=createBattleLab({era:'industrial',domain:'trench',trenchLevel:2}),s=lab.state,e=s.activeEngagements[lab.key];
 const a=[s.armies['lab-blue']],b=[s.armies['lab-red']];
 const view=campaignBattleView(s,e,a,b,lab.playerId);
 assert.equal(view.domain,'trench');
 assert.match(renderCampaignBattle(view),/works\/trench_zigzag\.webp/);
 s.territories[lab.target].fieldWorks.trenches=0;e.visualCues={trenches:2};
 const after=campaignBattleView(s,e,a,b,lab.playerId);
 assert.equal(after.domain,'land');
 assert.doesNotMatch(renderCampaignBattle(after),/works\/trench_/);
});
test('Specialist naval tactics require corresponding vessels and researched weapons, air groups cannot use land tactics',()=>{
 const s=state();
 const find=pred=>Object.values(UNIT_BY_ID).find(pred).id;
 const sub=find(u=>navalRole(u)==='submarine'),screen=find(u=>navalRole(u)==='screen'),carrier=find(u=>navalRole(u)==='carrier'),missile=find(u=>u.naval&&/missile/.test(u.id));
 assert.equal(tacticEligibility(s,army({[sub]:2}),'wolfpack'),true);
 assert.notEqual(tacticEligibility(s,army({[screen]:2}),'wolfpack'),true);
 assert.equal(tacticEligibility(s,army({[screen]:2}),'asw_hunt'),true);
 assert.equal(tacticEligibility(s,army({[carrier]:2}),'carrier_strike'),true);
 assert.notEqual(tacticEligibility(s,army({[sub]:2}),'carrier_strike'),true);
 assert.equal(tacticEligibility(s,army({[missile]:2}),'missile_salvo'),true);
 assert.notEqual(tacticEligibility(s,army({[sub]:2}),'missile_salvo'),true);
 assert.notEqual(tacticEligibility(s,army({fighter_wing:2}),'charge'),true);
 assert.notEqual(tacticEligibility(s,army(),'armored_breakthrough'),true);
 s.research.a.known=[];assert.notEqual(tacticEligibility(s,army({[sub]:2}),'wolfpack'),true);
 for(const id of Object.keys(TACTICS))for(const against of Object.keys(TACTICS))for(const defending of [true,false]){
  const value=tacticMult(id,against,{[sub]:4},defending);
  assert.ok(value>=.75&&value<=1.4);
 }
});
test('Live CAS needs strike aircraft, even with a dominant fighter force',()=>{
 const no=airMissionCombatMultipliers(100,0,'cas','superiority',25,{attackerCap:40,defenderCap:25,attackerStrike:0,attackerCasPct:8});
 const yes=airMissionCombatMultipliers(100,0,'cas','superiority',25,{attackerCap:40,defenderCap:25,attackerStrike:100,attackerCasPct:8});
 assert.equal(no.attacker,1.4);assert.ok(yes.attacker>no.attacker);
});
test('Campaign aircraft attrition persists and cannot indefinitely round small losses to zero',()=>{
 const a=army({fighter_wing:1}),id='fighter_wing',per=aircraftPerWing(UNIT_BY_ID[id]);
 let lost=0;
 for(let i=0;i<20;i++)lost+=loseAirframes(a,id,.02).lost;
 assert.ok(lost>0);assert.equal(lost+aircraftRemaining(a,id),per);
 const city={garrison:{fighter_wing:1}};
 for(let i=0;i<20;i++)loseGarrisonWings(city,id,.1);
 assert.equal(city.garrison[id],undefined);
});
test('Damaged orbital ships contribute less orbital presence than healthy ships',()=>{
 const s=state(),id='starfighter_wing';
 s.armies.orb={owner:'a',units:{[id]:2},hp:{[id]:1}};
 const full=orbitalPower(s,'a');assert.ok(full>0);
 s.armies.orb.hp[id]=.5;
 assert.equal(orbitalPower(s,'a'),Math.round(full/2));
});
