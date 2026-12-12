import test from 'node:test';
import assert from 'node:assert/strict';
import {addOpinion,allianceEligibility} from '../honor-of-empires/web/src/sim/opinion.js';
import {OPINION} from '../honor-of-empires/web/src/data/diplomacy.js';
function fixture(){return {turn:10,civilizations:{a:{alive:true},b:{alive:true},c:{alive:true}},diplomacy:{'a|b':{status:'peace',opinion:0,trade:false}}};}
test('B975-06: gifts alone cannot purchase an alliance; trade and trust can',()=>{
 const s=fixture();
 for(let i=0;i<5;i++)addOpinion(s,'b','a','gifts',18,{cap:OPINION.giftCap});
 assert.equal(s.diplomacy['a|b'].views.b.gifts,15);
 assert.notEqual(allianceEligibility(s,'b','a'),true);
 s.diplomacy['a|b'].trade=true;
 addOpinion(s,'b','a','trade',25);
 assert.equal(allianceEligibility(s,'b','a'),true);
 assert.equal(allianceEligibility(s,'a','b',{manual:true}),true);
 assert.notEqual(allianceEligibility(s,'a','b'),true);
 s.diplomacy['a|b'].status='war';
 assert.notEqual(allianceEligibility(s,'b','a'),true);
});
