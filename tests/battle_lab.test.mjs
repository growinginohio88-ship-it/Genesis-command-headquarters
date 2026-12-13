
import test from 'node:test';
import assert from 'node:assert/strict';
import {ERAS,ERA_BY_ID,TECH_BY_ID} from '../honor-of-empires/web/src/data/rules.js';
import {createBattleLab,stepBattleLab,fullTech,domainAvailable,DOMAINS} from '../honor-of-empires/web/src/lab/battle_lab_model.js';
for(const era of ERAS)for(const domain of DOMAINS.filter(d=>domainAvailable(era.id,d)))test(era.id+' '+domain,()=>{
 const lab=createBattleLab({era:era.id,domain,seed:104});
 assert.equal(Object.keys(lab.state.civilizations).length,2);
 for(const R of Object.values(lab.state.research)){assert.deepEqual(R.known,fullTech(era.id));assert.ok(R.known.every(id=>ERA_BY_ID[TECH_BY_ID[id].era].index<=era.index));}
 stepBattleLab(lab);
 assert.equal(lab.state.turn,1);
 if(['land','naval','trench'].includes(domain))assert.ok(lab.state.activeEngagements[lab.key]?.rounds===1||lab.state.battleReports.length>0);
 if(domain==='air')assert.ok(lab.state.airBattleReports.length>0,'air contact required');
 if(domain==='orbital')assert.ok(lab.state.orbitalBattleReports.length>0,'orbital report required');
 if(domain==='siege')assert.ok(lab.state.cities[lab.target].siege||lab.state.battleReports.length);
});
