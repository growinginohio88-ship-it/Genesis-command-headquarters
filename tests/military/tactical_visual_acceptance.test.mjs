import test from 'node:test';import assert from 'node:assert/strict';
import {renderTacticalVisual,renderDomainReportVisual,combatBackground} from '../../honor-of-empires/web/src/ui/tactical_visual.js';
test('live visual only draws aircraft and animated projectiles when supported by actual telemetry',()=>{const s={research:{a:{known:['archery']},b:{known:['archery']}}};const a=[{owner:'a',units:{archers:3}}],b=[{owner:'b',units:{archers:3}}];const noMotion=renderTacticalVisual(s,{lastRound:{attackerAirPower:0,defenderAirPower:0}},a,b,false);assert.doesNotMatch(noMotion,/<animate/);assert.match(noMotion,/combat schematic/);const pending=renderTacticalVisual(s,{lastRound:{attackerAirPower:1}},a,b,true);assert.doesNotMatch(pending,/<animateMotion/);assert.match(pending,/<animateTransform/);const active=renderTacticalVisual(s,{lastRound:{phase:'offensive',attackerAirPower:1}},a,b,true);assert.match(active,/<animateMotion/);assert.match(active,/<animateTransform/);});
test('orbital and air report visualizations work without cinematic video or network',()=>{for(const domain of ['air','orbital']){const v=renderDomainReportVisual({attackerPower:100,defenderPower:80},domain,false);assert.match(v,new RegExp(domain+' combat schematic'));assert.doesNotMatch(v,/<animate|<video|https:\/\//);}});

test('approved battle backgrounds route by domain, era, and terrain',()=>{
 assert.match(combatBackground('land','industrial','forest'),/bg_land_industrial_woodland\.webp$/);
 assert.match(combatBackground('land','future','snow'),/bg_land_future_snow\.webp$/);
 assert.match(combatBackground('land','iron'),/bg_land_iron\.webp$/);
 assert.match(combatBackground('naval','medieval','coastal',true),/bg_naval_harbor\.webp$/);
 assert.match(combatBackground('air','industrial'),/bg_air_industrial\.webp$/);
 assert.match(combatBackground('orbital','future'),/bg_orbital_earth\.webp$/);
});
test('actual battle markup uses original approved artwork and only displays recorded trenches',()=>{
 const s={civilizations:{a:{eraId:'industrial'},b:{eraId:'industrial'}},research:{a:{known:['archery']},b:{known:['archery']}}};
 const a=[{owner:'a',units:{archers:3}}],b=[{owner:'b',units:{archers:3}}];
 const clean=renderTacticalVisual(s,{},a,b,false);
 assert.match(clean,/bg_land_industrial\.webp/);assert.doesNotMatch(clean,/fw_trench_|works\/trench_/);
 const engagement={territoryId:'test-trench',defenderId:'b',visualCues:{trenches:2},lastRound:{phase:'offensive'}};
 assert.doesNotMatch(renderTacticalVisual(s,engagement,a,b,false),/fw_trench_|works\/trench_/,'a visual hint must not invent trenches');
 s.territories={'test-trench':{owner:'b',fieldWorks:{trenches:2}}};
 const fortified=renderTacticalVisual(s,engagement,a,b,false);
 assert.match(fortified,/bc06\/works\/trench_zigzag\.webp/);assert.match(fortified,/bc06\/works\/trench_revetment\.webp/);assert.match(fortified,/fx_arrow_impact\.webp/);assert.doesNotMatch(fortified,/<animate/);
});

test('eligible ancient infantry displays the approved Alpha 1.1 miniature',()=>{
 const s={civilizations:{a:{eraId:'ancient',cultureId:'woodland'}},research:{a:{known:['archery','bronze_working','spear_making','hunting']}}};
 const html=renderTacticalVisual(s,{attackerId:'a'},[{owner:'a',units:{militia:3}}],[],false);
 assert.match(html,/bg_land_ancient/);assert.match(html,/bc06\/miniatures\/land\/land_ancient_spear\.webp/);
});
