import test from 'node:test';import assert from 'node:assert/strict';
import {frontArmyReady} from '../honor-of-empires/web/src/sim/front_ops.js';
test('front offensive readiness uses supply, morale and fatigue, defaults remain save-compatible',()=>{
 assert.equal(frontArmyReady({}),true);
 assert.equal(frontArmyReady({lowSupply:true,morale:100,fatigue:0}),false);
 assert.equal(frontArmyReady({morale:24}),false);
 assert.equal(frontArmyReady({fatigue:75}),false);
 assert.equal(frontArmyReady({lowSupply:false,morale:50,fatigue:25}),true);
});
