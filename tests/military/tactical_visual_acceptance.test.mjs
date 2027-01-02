import test from 'node:test';import assert from 'node:assert/strict';
import {renderDomainReportVisual,combatBackground} from '../../honor-of-empires/web/src/ui/tactical_visual.js';
test('orbital and air report visualizations work without cinematic video or network',()=>{for(const domain of ['air','orbital']){const v=renderDomainReportVisual({attackerPower:100,defenderPower:80},domain,false);assert.match(v,new RegExp(domain+' combat schematic'));assert.doesNotMatch(v,/<animate|<video|https:\/\//);}});

test('approved battle backgrounds route by domain, era, and terrain',()=>{
 assert.match(combatBackground('land','industrial','forest'),/bg_land_industrial_woodland\.webp$/);
 assert.match(combatBackground('land','future','snow'),/bg_land_future_snow\.webp$/);
 assert.match(combatBackground('land','iron'),/bg_land_iron\.webp$/);
 assert.match(combatBackground('naval','medieval','coastal',true),/bg_naval_harbor\.webp$/);
 assert.match(combatBackground('air','industrial'),/bg_air_industrial\.webp$/);
 assert.match(combatBackground('orbital','future'),/bg_orbital_earth\.webp$/);
});
