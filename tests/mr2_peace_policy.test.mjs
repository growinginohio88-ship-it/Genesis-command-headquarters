import test from 'node:test';
import assert from 'node:assert/strict';
import {willingToSettle} from '../honor-of-empires/web/src/sim/peace_policy.js';
test('peace reflects exhaustion and military position rather than arbitrary war length',()=>{
 const s={turn:30,civilizations:{a:{},b:{}},diplomacy:{'a|b':{status:'war',since:17,warScore:{a:12,b:2}}}};
 assert.equal(willingToSettle(s,'a','b',100,100),false);
 s.civilizations.a.warExhaustion=80;assert.equal(willingToSettle(s,'a','b',100,100),true);
 s.civilizations.a.warExhaustion=0;assert.equal(willingToSettle(s,'b','a',30,100),true);
 s.civilizations.a.isMachine=true;s.civilizations.a.machineUntil=40;assert.equal(willingToSettle(s,'b','a',30,100),false);
 s.diplomacy['a|b'].status='peace';assert.equal(willingToSettle(s,'b','a',30,100),false);
});
