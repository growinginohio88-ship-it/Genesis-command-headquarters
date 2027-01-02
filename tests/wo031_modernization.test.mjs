import test from 'node:test';
import assert from 'node:assert/strict';
import { MODERNIZATIONS, MODERNIZATION_BY_ID } from '../honor-of-empires/web/src/data/modernization.js';
import { TECHS, TECH_BY_ID, UNIT_BY_ID } from '../honor-of-empires/web/src/data/rules.js';
import { STRATEGIC_BY_ID } from '../honor-of-empires/web/src/data/resources.js';
import { airDefenseAdjustedPower, platformClassOf, modernizationEffects, modernizationLockReason, applyModernization, airSuperiorityCap, orbitalSupremacyCap, orbitalSupremacyMultipliers, aiModernizationPick, fleetRoleShares, navalRoleModernizationPct } from '../honor-of-empires/web/src/sim/modernization.js';
import { airMissionCombatMultipliers } from '../honor-of-empires/web/src/sim/warfare_24.js';
import { unitsStrength } from '../honor-of-empires/web/src/sim/effects.js';
import { validateOrder, orderCost, applyOrder } from '../honor-of-empires/web/src/sim/orders.js';
import { airAgeFactor, orbitalPresence, orbitalSkyMults, tacticMult, airBases } from '../honor-of-empires/web/src/sim/systems.js';
import { tacticsFor } from '../honor-of-empires/web/src/sim/tactics.js';
import { chooseBattleCommand } from '../honor-of-empires/web/src/sim/battle_command.js';
import { domainForceProfile, domainPhaseModifier } from '../honor-of-empires/web/src/sim/combat_operations.js';
import { hasOrbitalSupremacy, orbitalPower } from '../honor-of-empires/web/src/sim/galactic_war.js';
import { Session, previewWorld } from '../honor-of-empires/web/src/sim/session.js';

const U=id=>UNIT_BY_ID[id];
const allTech=TECHS.filter(t=>!t.locked).map(t=>t.id);
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} != ${b}`);
const small=()=>({turn:1,civilizations:{c:{id:'c',alive:true,eraId:'modern'},d:{id:'d',alive:true,eraId:'modern'}},
 research:{c:{known:allTech.slice()},d:{known:allTech.slice()}},resources:{c:{gold:10000,iron:100,coal:100,oil:100,uranium:100,helium3:100},d:{}},
 territories:{},cities:{},armies:{},space:{},diplomacy:{},greatPeople:{}});
function newSession(){
 const settings={difficulty:'Classic',aiDensity:'Low',aiMix:'Balanced Mix',naturalDisasters:false,wondersEnabled:true,pace:'Standard',eventsMode:'Standard',startingResources:'Standard',customTraits:[],startEra:'ancient',selectedNationId:null,people:'Woodland People',seed:31031};
 const p=previewWorld(settings);
 return Session.newGame({settings,people:settings.people,playerName:'Refit test',homelandId:p.eligible[0],seed:p.seed,world:p.world});
}
function fitThrough(s,id,refitId){
 const m=MODERNIZATION_BY_ID[refitId];
 for(const x of MODERNIZATIONS.filter(x=>x.cls===m.cls&&x.step<=m.step))assert.equal(applyModernization(s,id,x.id),true,x.id);
}
test('WO031: every refit has a real technology, stock resource and unique ordered track',()=>{
 assert.equal(MODERNIZATIONS.length,27);
 assert.equal(new Set(MODERNIZATIONS.map(m=>m.id)).size,27);
 for(const m of MODERNIZATIONS){
   assert.ok(TECH_BY_ID[m.requires],m.requires);
   for(const [k,v] of Object.entries(m.cost)){assert.ok(k==='gold'||STRATEGIC_BY_ID[k],k);assert.ok(v>0);}
   if(m.step>1)assert.ok(MODERNIZATIONS.some(x=>x.cls===m.cls&&x.step===m.step-1));
 }
 assert.equal(platformClassOf(U('main_battle_tank')),'armor');
 assert.equal(platformClassOf(U('artillery_corps')),'artillery');
 assert.equal(platformClassOf(U('stealth_fighter')),'air');
 assert.equal(platformClassOf(U('fleet_carrier_i')),'naval');
 assert.equal(platformClassOf(U('starfighter_wing')),'orbital');
 for(const id of ['rifle_division','spearmen','machine_gun_company','knights'])assert.equal(platformClassOf(U(id)),null,id);
});
test('WO031: refits use the real order lifecycle, charge once, reserve resources and prohibit bypasses',()=>{
 const s=small(),order={type:'modernize',civId:'c',refitId:'armor_radio',expectedTurn:1,orderId:'m1'};
 s.research.c.known=[];
 assert.notEqual(validateOrder(order,s),true);
 s.research.c.known=['electronics','mechanized_warfare'];
 assert.notEqual(validateOrder({...order,refitId:'armor_sloped'},s),true);
 assert.notEqual(validateOrder({...order,refitId:'__proto__'},s),true);
 s.resources.c.iron=3;assert.notEqual(validateOrder(order,s),true);s.resources.c.iron=100;
 assert.equal(validateOrder(order,s),true);
 assert.notEqual(validateOrder({...order,orderId:'m2'},s,[order]),true);
 assert.deepEqual(orderCost(s,order),{gold:220,iron:4});
 applyOrder(s,order,{news:()=>{}});assert.deepEqual(s.civilizations.c.modernization,['armor_radio']);
 assert.equal(s.resources.c.gold,9780);assert.equal(s.resources.c.iron,96);
 assert.notEqual(validateOrder(order,s),true);applyOrder(s,order,{news:()=>{}});
 assert.equal(s.resources.c.gold,9780);assert.equal(s.resources.c.iron,96);
 assert.equal(validateOrder({...order,refitId:'armor_sloped',orderId:'m2'},s),true);
});
test('WO031: strength uses national refits on the correct class, never soldiers or support troops',()=>{
 const session=newSession(),s=structuredClone(session.state),id=s.playerCivilizationId;
 s.research[id].known=allTech.slice();s.civilizations[id].eraId='modern';
 const strength=(unit,opts={})=>unitsStrength(s,id,{[unit]:2},{attacking:true,...opts});
 const units=[['main_battle_tank',{},'armor_radio',1.08],['artillery_corps',{},'art_rifled',1.10],['fighter_wing',{air:true},'air_droptanks',1.10],['fleet_carrier_i',{naval:true,side:true},'naval_firecontrol',1.10]];
 // side: the attack value alone; in a battle at sea a fleet counts the average of attack and defence
 const infantry=strength('rifle_division'),support=strength('machine_gun_company');
 for(const [unit,opts,refit,ratio] of units){
   const before=strength(unit,opts);assert.ok(before>0,unit);assert.ok(applyModernization(s,id,refit));const gain=strength(unit,opts)/before;
   // at sea a fleet fights with the mean of attack and defence, so an attack refit counts for its share of the two, whoever sailed in
   if(opts.naval){assert.ok(gain>1+(ratio-1)*.5&&gain<ratio,`${gain}`);near(strength(unit,{...opts,attacking:false}),strength(unit,opts));}
   else near(gain,ratio);
 }
 near(strength('rifle_division'),infantry);near(strength('machine_gun_company'),support);
 assert.equal(modernizationEffects(s,id).armor.atkPct,8);
});
test('WO031: phase-specific machine refits use machine shares and preserve the 25 percent ceiling',()=>{
 const s=small();fitThrough(s,'c','armor_radio');fitThrough(s,'c','art_fdc');
 const armor=domainForceProfile(s,'c',{main_battle_tank:4});
 const infantry=domainForceProfile(s,'c',{rifle_division:4});
 assert.ok(armor.refitArmor>.99);assert.equal(infantry.refitArmor,0);
 const base=domainPhaseModifier(s,'d',armor,infantry,'maneuver','land');
 const fitted=domainPhaseModifier(s,'c',armor,infantry,'maneuver','land');
 assert.ok(fitted>base&&fitted<=1.25);
 near(domainPhaseModifier(s,'c',infantry,armor,'maneuver','land'),domainPhaseModifier(s,'d',infantry,armor,'maneuver','land'));
 const art=domainForceProfile(s,'c',{artillery_corps:4});
 assert.ok(domainPhaseModifier(s,'c',art,infantry,'opening','land')>domainPhaseModifier(s,'d',art,infantry,'opening','land'));
});
test('WO031: ceilings, legal airfield networks and CAS respect the winning side',()=>{
 const s=small();assert.equal(airSuperiorityCap(s,'c'),25);
 fitThrough(s,'c','air_gci');assert.equal(airSuperiorityCap(s,'c'),30);
 for(const id of ['air_cas','air_awacs'])assert.ok(applyModernization(s,'c',id));assert.equal(airSuperiorityCap(s,'c'),35);
 for(let i=0;i<4;i++){s.territories[i]={owner:'c'};s.cities[i]={territoryId:String(i),buildings:['airfield']};}
 s.cities[3].siege={by:'d'};assert.equal(airSuperiorityCap(s,'c'),40);
 s.cities[2].ruins=true;assert.equal(airSuperiorityCap(s,'c'),35);
 near(airMissionCombatMultipliers(100,0,'superiority','superiority',25).attacker,1.25);
 near(airMissionCombatMultipliers(100,0,'superiority','superiority',25).defender,.8);
 near(airMissionCombatMultipliers(100,100,'cas','superiority',25).attacker,1.18);
 for(const [a,d] of [[0,100],[100,0]]){
  const m=airMissionCombatMultipliers(a,d,'superiority','superiority',25,{attackerCap:40,defenderCap:40});
  near(Math.max(m.attacker,m.defender),1.4);near(m.attacker*m.defender,1);
 }
 for(const [a,d,expected] of [[1,3,0],[2,2,0],[3,1,.08],[.3,.1,.08]]){
  const opts={attackerCap:40,defenderCap:25};
  const base=airMissionCombatMultipliers(a,d,'cas','superiority',25,opts);
  const improved=airMissionCombatMultipliers(a,d,'cas','superiority',25,{...opts,attackerCasPct:8});
  near(improved.attacker-base.attacker,expected);
 }
});
test('WO031: later fighters gain dogfighting power per gold; age is not applied to bomber bands',()=>{
 const b=U('biplane_fighter'),m=U('stealth_fighter');
 near(airAgeFactor(b),1);assert.ok(airAgeFactor(m)>1);
 assert.ok(m.attack*airAgeFactor(m)/m.cost.gold>b.attack*airAgeFactor(b)/b.cost.gold);
 const s=small();assert.ok(applyModernization(s,'c','air_droptanks'));
 assert.equal(modernizationEffects(s,'c').air.atkPct,10);
});
test('WO031: fleet tactics are era legal, share-driven and available to delegated admirals',()=>{
 const s=small(),fleet={id:'fleet',owner:'c',units:{submarine:4},auto:true};
 s.civilizations.c.eraId='industrial';
 const industrial=tacticsFor(s,fleet).map(([id])=>id).sort();
 assert.deepEqual(industrial,['asw_hunt','carrier_strike','escort_screen','line_of_battle','standoff_fire','wolfpack']);
 s.civilizations.c.eraId='modern';assert.equal(tacticsFor(s,fleet).length,6);
 near(tacticMult('wolfpack',null,fleet.units,false),1.3);
 near(tacticMult('wolfpack',null,{submarine:1,fleet_carrier_i:1},false),1.15);
 assert.ok(tacticMult('wolfpack','carrier_strike',fleet.units,false)>tacticMult('wolfpack','asw_hunt',fleet.units,false));
 const choice=chooseBattleCommand(s,fleet,{phaseId:'naval_position',tacticMult});
 assert.equal(choice.tactic,'wolfpack');
 fitThrough(s,'c','naval_sonar');
 const escort=Object.values(UNIT_BY_ID).find(u=>u.naval&&/destroyer|frigate/.test(u.id));
 assert.ok(escort);near(navalRoleModernizationPct(modernizationEffects(s,'c').naval,escort,fleetRoleShares(fleet.units,UNIT_BY_ID)),25);
});
test('WO031: satellites contest the second sky without unlocking galactic operations',()=>{
 const s=small();s.research.c.known=['satellite_recon'];s.research.d.known=[];
 assert.equal(orbitalPresence(s,'c'),0);assert.equal(orbitalSupremacyCap(s,'c'),10);
 assert.ok(applyModernization(s,'c','orb_satellites'));assert.equal(orbitalPresence(s,'c'),40);
 assert.equal(orbitalPower(s,'c'),0);assert.equal(hasOrbitalSupremacy(s,'c'),false);
 near(orbitalSkyMults(s,'c','d').attacker,1.10);
 near(orbitalSkyMults(s,'d','c').defender,1.10);
 s.research.c.known=allTech.slice();
 for(const id of ['orb_gps','orb_kinetic','orb_shields','orb_logistics'])assert.ok(applyModernization(s,'c',id));
 assert.equal(orbitalSupremacyCap(s,'c'),20);
 near(orbitalSkyMults(s,'d','c').defender,1.20);
 assert.deepEqual(orbitalSupremacyMultipliers(50,50,20,20),{attacker:1,defender:1});
 near(orbitalSupremacyMultipliers(0,1,99,99).defender,1.2);
});
test('WO031: AI only purchases field-relevant affordable refits and retains a double-price reserve',()=>{
 const s=small();
 assert.equal(aiModernizationPick(s,'c',{armor:true,naval:true}).id,'armor_radio');
 assert.equal(aiModernizationPick(s,'c',{}),null);
 assert.equal(aiModernizationPick(s,'c',{armor:true},{gold:659,iron:100}),null);
 assert.equal(aiModernizationPick(s,'c',{armor:true},{gold:660,iron:4}).id,'armor_radio');
 assert.equal(aiModernizationPick(s,'c',{armor:true},{gold:10000,iron:0}),null);
});
test('WO031: save/load preserves refit ownership and legacy saves default to no refits',()=>{
 const s=newSession(),id=s.playerId;
 const legacy=Session.fromEnvelope(JSON.parse(JSON.stringify(s.envelope())));
 assert.ok(legacy.session);assert.deepEqual(modernizationEffects(legacy.session.state,id),{});
 const result=s.commitImmediate(d=>{d.research[id].known=[...new Set([...d.research[id].known,'electronics'])];assert.ok(applyModernization(d,id,'armor_radio'));return {ok:true};});
 assert.ok(result.ok);
 const restored=Session.fromEnvelope(JSON.parse(JSON.stringify(s.envelope())));
 assert.ok(restored.session,restored.error);assert.deepEqual(restored.session.state.civilizations[id].modernization,['armor_radio']);
 near(modernizationEffects(restored.session.state,id).armor.atkPct,8);
});

test('WO031: stealth counters air defense and naval flak is applied exclusively at sea',()=>{
 near(airDefenseAdjustedPower(100,0,70,0,false),100);
 near(airDefenseAdjustedPower(100,0,70,0,true),100/1.7);
 near(airDefenseAdjustedPower(100,60,0,35,false),100/1.39);
 assert.ok(airDefenseAdjustedPower(100,60,70,35,true)>airDefenseAdjustedPower(100,60,70,0,true));
 assert.equal(airDefenseAdjustedPower(0,60,70,35,true),0);
});
test('WO031: actual fighter bands gain the age factor, bomber bands retain normal attack power',()=>{
 const session=newSession(),s=structuredClone(session.state),id=s.playerCivilizationId,home=s.civilizations[id].capitalId;
 s.research[id].known=allTech.slice();s.armies={};
 for(const c of Object.values(s.cities))c.garrison={};
 const city=s.cities[home];city.buildings=['airfield'];city.garrison={biplane_fighter:1,stealth_fighter:1,strategic_bomber:1};
 s.civilizations[id].shortages={};
 const base=airBases(s).get(id).find(b=>b.id===home);
 assert.equal(base.fighterBands.length,2);assert.equal(base.bomberBands.length,1);
 near(base.fight,U('biplane_fighter').attack+U('stealth_fighter').attack*airAgeFactor(U('stealth_fighter')));
 near(base.bomb,U('strategic_bomber').attack);
 assert.ok(applyModernization(s,id,'air_droptanks'));
 const fitted=airBases(s).get(id).find(b=>b.id===home);
 near(fitted.fight/base.fight,1.1);near(fitted.bomb/base.bomb,1.1);
});
