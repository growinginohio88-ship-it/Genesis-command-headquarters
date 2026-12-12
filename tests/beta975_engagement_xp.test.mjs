import test from 'node:test';
import assert from 'node:assert/strict';
import {engagementTrainingAward,grantArmyExperience,pruneEngagementTraining} from '../honor-of-empires/web/src/sim/military_xp.js';
test('B975-07: repeated rounds, fresh army IDs, brief retreat and saved reload cannot reset front training',()=>{
 let s={turn:0};const e={key:'tile|land|a|b',attackerId:'a',defenderId:'b',rounds:0};
 const army={units:{spearmen:5}};
 for(let t=0;t<12;t++){s.turn=t;const n=engagementTrainingAward(s,e,'a',true,1.5);grantArmyExperience(army,true,1.5,n);e.rounds++;}
 assert.equal(army.xp.spearmen,1);
 s=JSON.parse(JSON.stringify(s));s.turn=13;assert.equal(engagementTrainingAward(s,{...e,rounds:0},'a',true),0);
 const other={...e,key:'other|land|a|b',rounds:0};assert.ok(engagementTrainingAward(s,other,'a',true)>0);
 s.turn=18;pruneEngagementTraining(s);assert.ok(engagementTrainingAward(s,{...e,rounds:0},'a',true)>0);
});
