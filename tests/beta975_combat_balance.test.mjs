import test from 'node:test';
import assert from 'node:assert/strict';
import {supportOf,siteDefenseBonus} from '../honor-of-empires/web/src/sim/effects.js';
import {combatReadinessMultiplier} from '../honor-of-empires/web/src/sim/combat_operations.js';
import {chooseBattleCommand,phaseArmyMultiplier} from '../honor-of-empires/web/src/sim/battle_command.js';
import {setArmyBattlePlan} from '../honor-of-empires/web/src/sim/war_depth.js';
test('defenses remain useful without infinite stacking and medical support cannot heal damage',()=>{
 assert.equal(siteDefenseBonus(30),30);
 assert.equal(siteDefenseBonus(60),60);
 assert.ok(siteDefenseBonus(90)>60&&siteDefenseBonus(90)<90);
 assert.equal(siteDefenseBonus(1000),95);
 const units={rifle_division:6,field_surgeons:8,medical_corps:8,nanite_medics:8,machine_gun_company:8,shield_projector:8,engineer_battalion:8,siege_engineers:8};
 const support=supportOf(units);
 assert.ok(support.casualtyPct>=-55&&support.casualtyPct<0);
 assert.ok(support.defensePct<=45&&support.siegePct<=85);
 assert.equal(supportOf({medical_corps:8}).casualtyPct,0);
});
test('readiness is weighted by fighting force, not army ID count',()=>{
 const s={research:{a:{known:[]}},civilizations:{a:{eraId:'industrial'}},greatPeople:{}};
 const big={owner:'a',units:{rifle_division:100},morale:25,fatigue:85,lowSupply:true};
 const small={owner:'a',units:{rifle_division:1},morale:100,fatigue:0};
 const baseline=combatReadinessMultiplier(s,[big]);
 const combined=combatReadinessMultiplier(s,[big,small]);
 const split=combatReadinessMultiplier(s,[{...big,units:{rifle_division:50}},{...big,units:{rifle_division:50}},small]);
 assert.ok(combined>=baseline&&combined-baseline<0.01);
 assert.ok(Math.abs(combined-split)<1e-10);
});
test('fleet commands and phase bonuses cannot use land battle plans',()=>{
 const fleet={id:'f',owner:'a',units:{battleship:2},name:'Fleet'};
 const s={turn:10,civilizations:{a:{eraId:'industrial'}},research:{a:{known:['chivalry','total_war','dreadnoughts','ocean_navigation']}},armies:{f:fleet},greatPeople:{}};
 assert.equal(setArmyBattlePlan(s,'a','f','hold_line').ok,false);
 const cmd=chooseBattleCommand(s,fleet,{phaseId:'opening',defending:true,pressure:30,tacticMult:()=>1});
 assert.equal(cmd.plan,'standard');
 assert.equal(phaseArmyMultiplier(s,fleet,'maneuver',{plan:'flank_encircle'}),phaseArmyMultiplier(s,fleet,'maneuver',{plan:'standard'}));
});
