import test from 'node:test';import assert from 'node:assert/strict';
import { UNIT_BY_ID } from '../honor-of-empires/web/src/data/rules.js';
import { militaryProductionWork,militaryProductionSpeed,productionFacility,airRoleProfile,navalCompositionModifier,canRefitPlatform,airBaseCapacity,airBaseReadiness,aircraftPerWing } from '../honor-of-empires/web/src/sim/military_industry.js';
test('paid batches require extra production work; barracks do not build ships or aircraft',()=>{const ship=UNIT_BY_ID.battleship,plane=UNIT_BY_ID.fighter_wing,inf=UNIT_BY_ID.rifle_division;assert.ok(militaryProductionWork(ship,20)>militaryProductionWork(ship,1));assert.equal(militaryProductionSpeed({buildings:['barracks']},ship),1);assert.equal(militaryProductionSpeed({buildings:['barracks']},plane),1);assert.equal(militaryProductionSpeed({buildings:['barracks']},inf),2);assert.ok(militaryProductionSpeed({buildings:['naval_dockyard']},ship)>1);});
test('facility requirements and replacement restrictions apply by domain',()=>{assert.ok(productionFacility({buildings:['harbor']},UNIT_BY_ID.battleship));assert.equal(productionFacility({buildings:['harbor','naval_dockyard']},UNIT_BY_ID.battleship),null);assert.ok(productionFacility({buildings:[]},UNIT_BY_ID.fighter_wing));assert.equal(productionFacility({buildings:['airfield']},UNIT_BY_ID.fighter_wing),null);assert.equal(canRefitPlatform(UNIT_BY_ID.galleon,UNIT_BY_ID.battleship),false);});
test('aircraft roles differentiate naval strike, CAS and strategic bombing',()=>{assert.equal(airRoleProfile(UNIT_BY_ID.torpedo_bomber).sea,1);assert.equal(airRoleProfile(UNIT_BY_ID.tactical_dive_bomber).land,1);assert.equal(airRoleProfile(UNIT_BY_ID.tactical_dive_bomber).bomb,0);assert.equal(airRoleProfile(UNIT_BY_ID.heavy_bomber_i).bomb,1);assert.ok(airRoleProfile(UNIT_BY_ID.recon_biplane).fighter<1);});
test('naval counter modifiers are bounded and escorts counter submarines',()=>{const foe={submarine:4};assert.ok(navalCompositionModifier({escort_destroyer:4},foe,UNIT_BY_ID)>navalCompositionModifier({battleship:4},foe,UNIT_BY_ID));assert.ok(navalCompositionModifier({escort_destroyer:4},foe,UNIT_BY_ID)<=1.18);});

import { NATIONAL_EQUIPMENT,nationalEquipmentFor } from '../honor-of-empires/web/src/data/cultural_uniques.js';
test('historical models require correct nation and research gate',()=>{const state={civilizations:{a:{nationId:'nat_industrial_171'},b:{nationId:'nat_industrial_162'},c:{cultureId:'east_asian'}},research:{a:{known:['aviation']},b:{known:['mechanized_warfare']}}};assert.equal(nationalEquipmentFor(state,'a','fighter_wing'),null);state.research.a.known.push('mechanized_warfare');assert.equal(nationalEquipmentFor(state,'a','fighter_wing').name,'A6M Zero Fighter Wing');assert.equal(nationalEquipmentFor(state,'b','armored_division').name,'Panzer IV Armoured Division');assert.equal(nationalEquipmentFor(state,'c','fighter_wing'),null);for(const list of Object.values(NATIONAL_EQUIPMENT))for(const v of list)assert.ok(UNIT_BY_ID[v.replaces],v.replaces);});
test('airfield capacity scales existing wing power without inventing aircraft',()=>{const bare={level:1,buildings:[]},base={level:1,buildings:['airfield']};assert.equal(airBaseCapacity(bare),2);assert.equal(airBaseReadiness(bare,4),.5);assert.equal(airBaseReadiness(base,4),1);assert.equal(airBaseReadiness({...base,siege:true},4),0);assert.equal(aircraftPerWing(UNIT_BY_ID.fighter_wing),48);assert.equal(aircraftPerWing(UNIT_BY_ID.orbital_battlestation),1);});
test('advanced motorized units no longer bypass material and fuel costs',()=>{for(const id of ['biplane_fighter','tactical_dive_bomber','heavy_tank_bn','escort_destroyer','troopship_convoy','stealth_fighter','cloaked_sub_cruiser']){const u=UNIT_BY_ID[id];assert.ok(Object.values(u.fuel||{}).some(v=>v>0),id);assert.ok(['iron','coal','oil','helium3','uranium'].some(k=>u.cost[k]>0),id);}});

import { airBases } from '../honor-of-empires/web/src/sim/systems.js';
import { MAP } from '../honor-of-empires/web/src/sim/world.js';
test('grounded hostile and technology-locked aircraft cannot consume an operational airbase capacity',()=>{
 const id=MAP.byId.keys().next().value,unit=UNIT_BY_ID.fighter_wing;
 const state={cities:{[id]:{territoryId:id,level:1,buildings:[],garrison:{fighter_wing:2}}},territories:{[id]:{owner:'a'}},civilizations:{a:{people:'Woodland People'},b:{people:'Woodland People'}},research:{a:{known:['aviation',unit.requires]},b:{known:['aviation',unit.requires]}},armies:{}};
 const power=()=>airBases(state).get('a').reduce((n,x)=>n+x.fight,0);
 const baseline=power();assert.ok(baseline>0);
 state.armies.hostile={id:'hostile',owner:'b',territoryId:id,units:{fighter_wing:100}};
 assert.equal(power(),baseline);assert.equal(airBases(state).has('b'),false);
 state.cities[id].garrison.starfighter_wing=100;
 assert.equal(power(),baseline);
 state.armies.friendly={id:'friendly',owner:'a',territoryId:id,units:{fighter_wing:2}};
 const own=airBases(state).get('a');assert.equal(own.length,2);assert.ok(Math.abs(power()-baseline)<1e-8);
});
