import test from 'node:test';
import assert from 'node:assert/strict';
import { logistic } from '../honor-of-empires/web/src/sim/systems.js';
import { unitManpower } from '../honor-of-empires/web/src/sim/effects.js';
import { applyOrder } from '../honor-of-empires/web/src/sim/orders.js';
import { UNIT_BY_ID } from '../honor-of-empires/web/src/data/rules.js';
import { casualtiesToPopulation } from '../honor-of-empires/web/src/sim/statecraft.js';

test('population decline respects fractional calendar years',()=>{
  assert.equal(logistic(100,200,-0.004,0.25),99.9);
  assert.equal(logistic(100,200,-0.004,0.5),99.8);
  assert.equal(logistic(100,200,-0.004,1),99.6);
  assert.equal(logistic(100,200,-0.004,0),100);
  assert.ok(logistic(100,200,0.004,0.25)<logistic(100,200,0.004,1));
});

test('disbanding returns half of surviving paid manpower in all three military domains',()=>{
  const defs=Object.values(UNIT_BY_ID);
  for(const unit of [defs.find(u=>!u.naval&&!u.air&&unitManpower(u.id)>0),defs.find(u=>u.naval&&unitManpower(u.id)>0),defs.find(u=>u.air&&unitManpower(u.id)>0)]){
    assert.ok(unit);
    const s={civilizations:{c:{id:'c'}},resources:{c:{manpower:0}},armies:{a:{id:'a',owner:'c',units:{[unit.id]:4},hp:{[unit.id]:0.5}}},greatPeople:{}};
    applyOrder(s,{type:'disband',civId:'c',armyId:'a'},{});
    assert.ok(Math.abs(s.resources.c.manpower-unitManpower(unit.id))<1e-8);
    assert.equal(s.armies.a,undefined);
  }
});

test('recorded deaths reduce actual people at era-appropriate population scale',()=>{
  for(const [era,scale] of [['ancient',1],['industrial',100],['future',300]]){
    const s={civilizations:{c:{id:'c',eraId:era}},territories:{a:{owner:'c',pop:20},b:{owner:'c',pop:30},foreign:{owner:'e',pop:10}}};
    casualtiesToPopulation(s,'c',1000);
    assert.ok(Math.abs((50-s.territories.a.pop-s.territories.b.pop)*scale-1)<1e-8);
    assert.equal(s.territories.foreign.pop,10);
  }
});
