import test from 'node:test';
import assert from 'node:assert/strict';
import {automationCategory,authorizeAutomationOrder,automationRequests,urgentAutomationRequests,automationOverflow,resolveAutomationRequest} from '../honor-of-empires/web/src/sim/automation_approval.js';
const fixture=()=>({turn:1,playerCivilizationId:'c',resources:{c:{gold:250,stone:100}},automationIncome:{c:{gold:50}}});
test('routine development is not blocked by a small stock; extraordinary cost is an inbox item',()=>{
 const s=fixture();const o={type:'build',territoryId:'x',buildingId:'market'};
 assert.equal(automationCategory(o,{gold:80},{gold:100}),null);
 assert.equal(authorizeAutomationOrder(s,'c',o,{gold:180}),true);
 assert.equal(authorizeAutomationOrder(s,'c',o,{gold:220}),false);
 assert.equal(automationRequests(s,'c').length,1);assert.equal(urgentAutomationRequests(s,'c').length,0);
 assert.equal(authorizeAutomationOrder(s,'c',{type:'diplomacy',action:'declare_war',targetCivId:'e'},{}),false);
 assert.equal(urgentAutomationRequests(s,'c').length,1);
 assert.equal(automationRequests(s,'c')[0].category,'diplomacy:declare_war');
 const first=automationRequests(s,'c')[0];resolveAutomationRequest(s,'c',first.id,false);
 assert.equal(authorizeAutomationOrder(s,'c',first.payload,{}),false);
 assert.equal(urgentAutomationRequests(s,'c').length,0);
});
test('urgent proposals retain priority, queue overflow is visible, and no rejected proposal pays',()=>{
 const s=fixture();
 for(let i=0;i<100;i++)authorizeAutomationOrder(s,'c',{type:'build',territoryId:String(i)},{gold:250});
 assert.equal(automationRequests(s,'c').length,96);
 assert.equal(automationOverflow(s,'c'),4);
 authorizeAutomationOrder(s,'c',{type:'diplomacy',action:'declare_war',targetCivId:'e'},{});
 assert.equal(urgentAutomationRequests(s,'c').length,1);
 assert.equal(automationOverflow(s,'c'),5);assert.equal(s.resources.c.gold,250);
});
