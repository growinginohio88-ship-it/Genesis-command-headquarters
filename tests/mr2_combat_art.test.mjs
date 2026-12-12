import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {battleBackground,renderTacticalVisual,renderDomainReportVisual} from '../honor-of-empires/web/src/ui/tactical_visual.js';
const root=new URL('../honor-of-empires/web/src/assets/combat/backgrounds/',import.meta.url);
test('all eight era backgrounds and contextual domain art resolve to packaged source files',()=>{
 const ids=['ancient','bronze','iron','medieval','renaissance','industrial','modern','future'].map(era=>battleBackground('land',{era}));
 ids.push(battleBackground('land',{territory:{terrain:'mountains'}}),battleBackground('land',{territory:{terrain:'woodland'}}),battleBackground('land',{territory:{terrain:'desert'}}),battleBackground('land',{territory:{terrain:'arctic'}}),battleBackground('land',{territory:{terrain:'plains'}}),battleBackground('land',{territory:{coastal:true}}),battleBackground('naval',{}),battleBackground('naval',{territory:{coastal:true}}),battleBackground('naval',{harbor:true}),battleBackground('air',{era:'industrial'}),battleBackground('air',{era:'modern'}),battleBackground('orbital'));
 assert.equal(new Set(ids).size,20);for(const id of ids)assert.ok(existsSync(new URL(id+'.webp',root)),id);
 assert.equal(battleBackground('air',{}),null);
});
test('actual battle and domain renderer includes art, recorded trenches and reduced motion',()=>{
 const state={civilizations:{a:{eraId:'industrial'},b:{eraId:'industrial'}},research:{a:{known:[]},b:{known:[]}},territories:{}};
 const eng={attackerId:'a',defenderId:'b',visualCues:{trenches:3},lastRound:{attackerAirPower:20}};
 const html=renderTacticalVisual(state,eng,[],[],false);
 assert.match(html,/bg_land_industrial\.webp/);assert.equal((html.match(/stroke-width="12"/g)||[]).length,3);assert.doesNotMatch(html,/<animate/);
 const naval=renderTacticalVisual(state,{...eng,naval:true},[],[],false);assert.match(naval,/bg_naval_open_sea\.webp/);assert.doesNotMatch(naval,/stroke-width="12"/);
 const report=renderDomainReportVisual({attackerEra:'modern',attackerPower:1,defenderPower:1},'air',false);
 assert.match(report,/bg_air_modern\.webp/);assert.doesNotMatch(report,/<animate/);
 assert.match(renderDomainReportVisual({},'orbital',false),/bg_orbital_earth\.webp/);
});

test('legacy battle without territory or side metadata remains safe',()=>{
 assert.doesNotThrow(()=>renderTacticalVisual({research:{}},{},[],[],false));
});
test('eligible ancient infantry uses actual approved atlas, not unrelated equipment',()=>{
 const s={civilizations:{a:{eraId:'ancient',cultureId:'woodland'}},research:{a:{known:['archery','bronze_working','spear_making','hunting']}},territories:{}};
 const u=[{owner:'a',units:{militia:3}}];
 const html=renderTacticalVisual(s,{attackerId:'a'},u,[],false);
 assert.match(html,/bg_land_ancient/);assert.match(html,/hoe-army-culture-atlas\.webp/);
});
