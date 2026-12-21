import test from 'node:test';
import assert from 'node:assert/strict';
import {createBattleLab} from '../../honor-of-empires/web/src/lab/battle_lab_model.js';
import {renderOverheadField} from '../../honor-of-empires/web/src/lab/battle_overhead.js';
import {renderDomainReportVisual} from '../../honor-of-empires/web/src/ui/tactical_visual.js';
import {fieldCaption,fieldWorks,citadel} from '../../honor-of-empires/web/src/ui/battle_scene.js';

for(const [era,domain] of [['medieval','land'],['renaissance','naval'],['industrial','trench'],['medieval','siege']]){
 test(domain+' keeps the same engine totals in detailed and symbol views',()=>{
  const lab=createBattleLab({era,domain,seed:214});
  const snapshot=JSON.stringify(lab.state);
  const totals=svg=>{
   const out={};
   for(const [,side,id,n] of svg.matchAll(/class="ov-formation (blue|red)"[^>]*data-unit="([^"]+)"[^>]*data-after="(\d+)"/g))
    out[side+id]=(out[side+id]||0)+Number(n);
   return out;
  };
  const a=renderOverheadField(lab), b=renderOverheadField(lab,{mode:'symbols'});
  assert.ok(Object.keys(totals(a)).length);
  assert.deepEqual(totals(a),totals(b));
  assert.match(a,/field-standard/);
  assert.doesNotMatch(b,/field-standard/);
  assert.doesNotMatch(a,/NaN|Infinity/);
  if(domain==='trench')assert.match(a,/field-trenches/);
  if(domain==='naval')assert.match(a,/efffff/);
  assert.equal(JSON.stringify(lab.state),snapshot);
 });
}
test('siege and trench art follows built defenses',()=>{
 assert.equal(fieldWorks(0),'');
 assert.match(fieldWorks(5),/data-level="3"/);
 assert.match(citadel(null,'ancient'),/open-town/);
 assert.doesNotMatch(citadel(null,'ancient'),/field-citadel/);
 assert.notEqual(citadel(0,'medieval'),citadel(1,'medieval'));
 assert.notEqual(citadel(100,'medieval'),citadel(50,'medieval'));
 const city={walls:true,wallHp:0};
 const lab={state:{cities:{x:city}},target:'x',roundHistory:[],domain:'siege'};
 assert.match(fieldCaption(lab,false),/breached/);
 city.walls=false;
 assert.match(fieldCaption(lab,false),/no walls/);
});
test('next orders never repeat the previous loss caption',()=>{
 const lab={domain:'naval',roundHistory:[{trace:{attackerLost:3,defenderLost:12}}]};
 assert.match(fieldCaption(lab,true),/Red lost more crew/);
 assert.doesNotMatch(fieldCaption(lab,false),/lost/);
});
for(const domain of ['air','orbital'])test(domain+' supports still reports, empty opposition and replay without state changes',()=>{
 const report={attackerPower:100,defenderPower:0,attackerLost:2,attackerLossShare:.04};
 const one=renderDomainReportVisual(report,domain,false);
 assert.equal(one.match(/battle-contact/g).length,1);
 assert.doesNotMatch(one,/animate|NaN|Infinity|undefined/);
 report.defenderPower=80;
 const snapshot=JSON.stringify(report), movie=renderDomainReportVisual(report,domain,true);
 assert.equal(movie.match(/battle-contact/g).length,2);
 assert.match(movie,/animateMotion/);
 assert.match(movie,domain==='air'?/−2 aircraft/:/4% fleet loss/);
 assert.equal(JSON.stringify(report),snapshot);
});
