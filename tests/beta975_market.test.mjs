import test from 'node:test';
import assert from 'node:assert/strict';
import {strategicPurchaseCost,buyStrategicResource} from '../honor-of-empires/web/src/sim/warfare_24.js';
import {quoteStrategicPurchase,purchaseStrategic} from '../honor-of-empires/web/src/sim/resource_market.js';
function fixture(){return {turn:0,civilizations:{a:{alive:true},b:{alive:true}},resources:{a:{gold:10000,oil:0},b:{gold:10000,oil:0}},research:{a:{known:['currency','combustion']},b:{known:['currency','combustion']}},territories:{},cities:{},armies:{},space:{}};}
test('B975-08: split orders pay the same marginal total and market recovery persists in saves',()=>{
 const s=fixture();const initial=strategicPurchaseCost(s,'a','oil',10);
 const a=buyStrategicResource(s,'a','oil',5);const b=buyStrategicResource(s,'a','oil',5);
 assert.ok(a.ok&&b.ok&&b.cost>a.cost);assert.equal(a.cost+b.cost,initial);
 assert.equal(s.resources.a.gold,10000-initial);
 const saved=JSON.parse(JSON.stringify(s));assert.ok(strategicPurchaseCost(saved,'a','oil',5)>a.cost);
 saved.turn=5;assert.equal(strategicPurchaseCost(saved,'a','oil',5),a.cost);
 assert.equal(strategicPurchaseCost(s,'b','oil',5),a.cost);
 assert.equal(buyStrategicResource(s,'a','oil',-1).ok,false);
});
test('shared purchase quote preserves funding and respects discovery',()=>{
 const s=fixture();const q=quoteStrategicPurchase(s,'a','oil',5,[],{cap:{oil:40}});
 assert.equal(q.cost,strategicPurchaseCost(s,'a','oil',5));
 s.resources.a.gold=0;assert.equal(buyStrategicResource(s,'a','oil',5).ok,false);
 s.resources.a.gold=10000;s.research.a.known=['currency'];
 assert.equal(buyStrategicResource(s,'a','oil',5).ok,false);
});
