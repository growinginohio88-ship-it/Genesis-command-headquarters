import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {wo026BattleScene} from '../honor-of-empires/web/src/ui/wo026_cinematics.js';
import {battleClipId} from '../honor-of-empires/web/src/ui/wo025_cinematics.js';
import {battleReportRows,battleReportsFlyoutHtml,popupHeader} from '../honor-of-empires/web/src/ui/rc09_presentation.js';
import {createBattleLab,stepBattleLab,domainAvailable,DOMAINS} from '../honor-of-empires/web/src/lab/battle_lab_model.js';
import {fightBattleRound} from '../honor-of-empires/web/src/sim/systems.js';
import {recordBattleReport} from '../honor-of-empires/web/src/sim/battle_reports.js';
import {victoryWav} from '../honor-of-empires/tools/rc09_victory_synth.mjs';
const eras=['ancient','bronze','iron','medieval','renaissance','industrial','modern','future'];
const clips={land:'cin-001-ground-battle',air:'cin-002-air-battle',naval:'cin-003-naval-battle',orbital:'cin-004-orbital-battle',siege:'cin-011-future-siege'};
test('RC09 actual installed future clips map to each domain and obey motion preferences',()=>{
 for(const [domain,stem] of Object.entries(clips)){
  const r={eraId:'future',domain};
  const h=wo026BattleScene(r,{},false);assert.ok(h.includes(stem+'.mp4'),h);
  assert.ok(h.includes(stem+'.webp'));assert.doesNotMatch(wo026BattleScene(r,{},true),/<video/);
  assert.equal(wo026BattleScene(r,{cinematics:false},false),'');
  const root='honor-of-empires/web/src/assets/cinematics/wo026/';
  assert.equal(readFileSync(root+stem+'.mp4').toString('ascii',4,8),'ftyp');
  assert.equal(readFileSync(root+stem+'.webp').toString('ascii',8,12),'WEBP');
 }
 assert.equal(battleClipId({eraId:'modern',sceneEraId:'future'}),null);
 assert.match(wo026BattleScene({eraId:'modern',sceneEraId:'future',domain:'land'},{},false),/cin-001/);
});
for(const era of eras)for(const domain of DOMAINS.filter(d=>domainAvailable(era,d)))test('RC09 engine '+era+' '+domain+' real battle phase',()=>{
 const lab=createBattleLab({era,domain,seed:104});
 const s=lab.state;
 if(['land','naval','trench'].includes(domain)){
  const turn=s.turn,calendar=JSON.stringify(s.calendar);
  const r=fightBattleRound(s,lab.playerId,lab.key);
  assert.equal(r.ok,true,r.reason);assert.equal(s.turn,turn);assert.equal(JSON.stringify(s.calendar),calendar);
  assert.ok(s.activeEngagements[lab.key]?.rounds>=1||s.battleReports.length>0);
 }else{
  stepBattleLab(lab);
  if(domain==='air')assert.ok(s.airBattleReports.length);
  else if(domain==='orbital')assert.ok(s.orbitalBattleReports.length);
  else assert.ok(s.cities[lab.target].siege||s.battleReports.length);
 }
});
test('RC09 report history retains unread and visibility; domain reports are separate and accessible',()=>{
 const state={playerCivilizationId:'p',civilizations:{x:{displayName:'Rival'}},pendingBattleReports:['new','private'],battleReports:[{id:'old',turn:1,attackerId:'p'},{id:'new',turn:2,attackerId:'p',name:'Battle & siege'},{id:'private',turn:4}],airBattleReports:[{attackerId:'p',defenderId:'x',turn:3}],orbitalBattleReports:[{attackerId:'x',defenderId:'p',turn:2}]};
 const rows=battleReportRows(state,r=>r.attackerId==='p');assert.equal(rows.length,4);assert.equal(rows[0].id,'new');assert.ok(rows[0].unread);
 const h=battleReportsFlyoutHtml(rows);assert.match(h,/Battle &amp; siege/);assert.doesNotMatch(h,/private/);assert.match(h,/data-report-domain="air"/);assert.match(h,/data-report-domain="orbital"/);
});
test('RC09 era headers have readable escaped title and art',()=>{for(const era of eras){const h=popupHeader(era,'military','Declare <war>');assert.ok(h.includes('data-era="'+era+'"'));assert.match(h,/Declare &lt;war&gt;/);assert.match(h,/\.webp|data:image/);}});
test('RC09 exact victory audio reproducible and unclipped',()=>{const wav=readFileSync('honor-of-empires/web/src/assets/combat/bc06/sfx/rc09_victory.wav');assert.deepEqual(wav,Buffer.from(victoryWav()));let peak=0;for(let i=44;i<wav.length;i+=2)peak=Math.max(peak,Math.abs(wav.readInt16LE(i))/32768);assert.ok(peak>.5&&peak<=.75);});
