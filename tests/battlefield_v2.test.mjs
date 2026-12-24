// The shared battlefield: every unit has its own fitting picture, men stand behind walls and in trenches, nothing is clipped.
import test from 'node:test';import assert from 'node:assert/strict';import {existsSync} from 'node:fs';
import {UNITS,UNIT_BY_ID,TECH_BY_ID} from '../honor-of-empires/web/src/data/rules.js';
import {assetFor} from '../honor-of-empires/web/src/lab/bc06_assets.js';
import {formationGroups,fieldShape,renderOverheadField,renderSortieField} from '../honor-of-empires/web/src/lab/battle_overhead.js';
import {createBattleLab,stepBattleLab} from '../honor-of-empires/web/src/lab/battle_lab_model.js';
const web=new URL('../honor-of-empires/web/',import.meta.url);
const art=(id,domain,extra={})=>{const u=UNIT_BY_ID[id],role=formationGroups({[id]:1},{[id]:1},{[id]:1},domain)[0].role;return {role,url:assetFor(domain,TECH_BY_ID[u.requires]?.era||u.era,role,id,{unitRole:u.role,...extra})};};
test('every unit in the game has a picture that exists, in the arm it belongs to',()=>{
 for(const u of UNITS)for(const d of u.naval?['naval']:u.air?['air','orbital']:['land']){const {url}=art(u.id,d);assert.ok(existsSync(new URL(url,web)),u.id+' '+url);assert.ok(url.includes('/'+(u.role==='gunship'||u.id==='awacs_wing'?'air':d)+'/'),u.id+' '+url);}
});
test('siege engines, guns, horses and helpers are drawn as what they are',()=>{
 for(const id of ['log_ram_crew','battering_ram','onager','mangonel','bombard'])assert.match(art(id,'land').url,/_siege\.webp$/,id);
 assert.match(art('railway_siege_gun','land').url,/rail_gun/);assert.match(art('bannermen','land').url,/medieval_support/);assert.match(art('royal_bodyguard_m','land').url,/medieval_cavalry/);
 assert.match(art('mech_infantry','land',{inFiringBay:true}).url,/modern_dug_in/);assert.match(art('mech_infantry','land').url,/modern_mechanized/);
 assert.match(art('ship_of_the_line','naval').url,/ship_of_line/);
});
test('the field takes the shape of its box without losing area, upright or on its side',()=>{
 for(const a of [.9,1.2,1.8,2.6,3.2]){const s=fieldShape(a);assert.ok(Math.abs(s.W/s.H-a)<.03);assert.ok(Math.abs(s.W*s.H-540*186)<900);}
});
const units=html=>[...html.matchAll(/class="ov-formation (blue|red)"[^>]*transform="translate\(([\d.-]+) ([\d.-]+)\)/g)].map(m=>({side:m[1],x:+m[2],y:+m[3]}));
test('every detachment stays inside the field, on its own side of the line',()=>{
 for(const [era,domain] of [['ancient','naval'],['medieval','land'],['industrial','trench'],['modern','land'],['medieval','siege']])for(const aspect of [.95,1.3,2.6]){
  const lab=createBattleLab({era,domain,trenchLevel:3}),{W,H}=fieldShape(aspect),all=units(renderOverheadField(lab,{aspect}));
  assert.ok(all.some(u=>u.side==='blue')&&all.some(u=>u.side==='red'),era+' '+domain);
  for(const u of all)assert.ok(u.x>12&&u.x<W-12&&u.y>20&&u.y<H-4,[era,domain,aspect,u.x,u.y].join(' '));
  assert.ok(Math.max(...all.filter(u=>u.side==='blue').map(u=>u.x))<Math.min(...all.filter(u=>u.side==='red').map(u=>u.x)),era+' '+domain+' '+aspect);
 }
});
test('a garrison stands inside its wall and the besiegers outside it',()=>{
 for(const aspect of [1,2.6]){const lab=createBattleLab({era:'medieval',domain:'siege'}),html=renderOverheadField(lab,{aspect}),wall=+html.match(/class="ov-wall-shadow" x="([\d.]+)"/)[1];
  for(const u of units(html))assert.ok(u.side==='blue'?u.x<wall:u.x>wall,u.side+' '+u.x+' wall '+wall);assert.match(html,/siege_stone_gate/);}
});
test('air and orbital reports draw the craft that really flew, and both sides are named',()=>{
 for(const [era,domain] of [['modern','air'],['future','orbital']]){const lab=createBattleLab({era,domain});stepBattleLab(lab);
  const r=(domain==='air'?lab.state.airBattleReports:lab.state.orbitalBattleReports).at(-1);assert.ok(Object.keys(r.attackerForce).length&&Object.keys(r.defenderForce).length);
  const html=renderSortieField(r,domain,{animate:false,names:['A','B'],view:'attacker'});assert.match(html,/YOU/);assert.doesNotMatch(html,/<animate/);
  for(const id of Object.keys(r.attackerForce))assert.ok(html.includes('data-unit="'+id+'"'),id);}
});
