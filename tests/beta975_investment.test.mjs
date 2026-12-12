import test from 'node:test';
import assert from 'node:assert/strict';
import {BUILDING_BY_ID,BALANCE} from '../honor-of-empires/web/src/data/rules.js';
import {researchPointsPerTurn} from '../honor-of-empires/web/src/sim/research_pace.js';
test('B975-12: stock exchange creates a real incremental gold and trade benefit',()=>{
 const market=BUILDING_BY_ID.market,exchange=BUILDING_BY_ID.stock_exchange;
 assert.equal(exchange.replaces,'market');
 assert.equal(exchange.effects.goldPct-market.effects.goldPct,25);
 assert.ok(exchange.effects.tradeRoutes>0);
});
test('B975-10: sustained investment improves actual RP even at high output, with diminishing returns',()=>{
 const st={settings:{pace:'Standard'},civilizations:{c:{alive:true,eraId:'iron'}}};
 const pop=100,base=(BALANCE.researchBasePerYear+BALANCE.researchSqrtPop*Math.sqrt(pop))*1.5;
 const rp=ratio=>researchPointsPerTurn(st,'c',{pop,research:ratio*base},2);
 assert.ok(rp(0.5)<rp(1)&&rp(1)<rp(2)&&rp(2)<rp(4)&&rp(4)<rp(8));
 assert.ok(rp(8)-rp(4)>0);
 assert.ok(rp(4)-rp(3)<rp(2)-rp(1));
});
