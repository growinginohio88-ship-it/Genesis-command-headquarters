import test from 'node:test';
import assert from 'node:assert/strict';

import { TERRITORIES } from '../honor-of-empires/web/src/data/map_data.js';
import { WONDERS, WONDER_BY_ID } from '../honor-of-empires/web/src/data/wonders.js';
import { orderCost, affordable, applyOrder } from '../honor-of-empires/web/src/sim/orders.js';

test('promote officer cost is reserved through the shared order-cost path', () => {
  const state = {
    civilizations: { c: { id: 'c', alive: true } },
    resources: { c: { influence: 15 } },
    territories: {},
    armies: {},
  };
  const order = { type: 'promote_officer', civId: 'c', armyId: 'army-1', orderId: 'promotion-1' };
  assert.deepEqual(orderCost(state, order), { influence: 15 });
  assert.equal(affordable(state, 'c', orderCost(state, order), []), true);
  assert.match(
    affordable(state, 'c', orderCost(state, order), [order]),
    /Not enough influence/,
    'a second queued promotion must reserve against the first',
  );
});

test('rearming an army deducts its order cost once', () => {
  const state = {
    civilizations: { c: { id: 'c', alive: true } },
    resources: { c: { gold: 1000 } },
    territories: { t: { id: 't', owner: 'c' } },
    cities: { t: { territoryId: 't', buildings: ['barracks'] } },
    research: { c: { known: ['steel'] } },
    armies: { a: { id: 'a', owner: 'c', territoryId: 't', units: { spearman: 1 }, equip: { w: 0, a: 0 } } },
  };
  const order = { type: 'rearm_army', civId: 'c', armyId: 'a' };
  const cost = orderCost(state, order).gold;
  assert.ok(cost > 0);
  applyOrder(state, order, { news: () => {} });
  assert.equal(state.resources.c.gold, 1000 - cost);
  assert.equal(state.armies.a.equip.w, 2);
  assert.equal(state.armies.a.equip.a, 2);
});

test('starting a World Wonder charges its resources exactly once', () => {
  const wonder = WONDER_BY_ID.great_pyramid;
  assert.ok(wonder);
  const location = TERRITORIES.find(t => wonder.terrains.includes(t.terrain));
  assert.ok(location, 'test requires a Great Pyramid-eligible territory');
  const gold = wonder.cost.gold + 10;
  const stone = wonder.cost.stone + 10;
  const state = {
    turn: 1,
    civilizations: { c: { id: 'c', alive: true, displayName: 'Civ C', eraId: 'ancient' } },
    resources: { c: { gold, stone } },
    territories: { [location.id]: { id: location.id, owner: 'c' } },
    cities: { [location.id]: { territoryId: location.id, name: 'Test City', buildings: [], level: 1 } },
    research: { c: { known: [wonder.requires] } },
    wonders: { built: {}, inProgress: {}, completedThisTurn: [] },
  };
  const order = { type: 'build_wonder', civId: 'c', territoryId: location.id, wonderId: wonder.id };
  applyOrder(state, order, { news: () => {} });
  assert.equal(state.resources.c.gold, 10);
  assert.equal(state.resources.c.stone, 10);
  assert.equal(state.wonders.inProgress[wonder.id].length, 1);
});


test('army merge tolerates a removed commander and preserves units', () => {
 const state={civilizations:{c:{id:'c',alive:true,eraId:'industrial'}},resources:{c:{}},research:{c:{known:[]}},greatPeople:{},armies:{a:{id:'a',owner:'c',generalId:'missing',units:{spearman:2}},b:{id:'b',owner:'c',generalId:null,units:{spearman:3}}}};
 applyOrder(state,{type:'merge_armies',civId:'c',armyId:'a',intoArmyId:'b'},{news(){}});
 assert.equal(state.armies.a,undefined);
 assert.equal(state.armies.b.generalId,null);
 assert.equal(state.armies.b.units.spearman,5);
});
