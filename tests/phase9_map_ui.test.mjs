
import test from 'node:test';
import assert from 'node:assert/strict';
import { CITY_DOT_ZOOM, CITY_MODEL_ZOOM, cityMiniatureWidth, spriteZoomFactor, layoutCityMarkers } from '../honor-of-empires/web/src/ui/city_visuals.js';
import { MapView } from '../honor-of-empires/web/src/ui/map_view.js';

test('city models grow after tilt begins and remain constrained to the same land anchor',()=>{
 const a=cityMiniatureWidth(3,7,100),b=cityMiniatureWidth(3,10,150),c=cityMiniatureWidth(3,13,200);
 assert.ok(a<b&&b<c);
 assert.equal(spriteZoomFactor(7),1);
 assert.ok(cityMiniatureWidth(5,13,20)<=14.4);
 const city={id:'1',x:12,y:22,width:25,height:32,level:3,hasArt:true};
 assert.equal(layoutCityMarkers([city],CITY_DOT_ZOOM-.01).get('1').mode,'hidden');
 assert.equal(layoutCityMarkers([city],CITY_DOT_ZOOM).get('1').mode,'dot');
 const m=layoutCityMarkers([city],CITY_MODEL_ZOOM).get('1');assert.equal(m.mode,'sprite');assert.equal(m.x,12);assert.equal(m.y,22);
});
test('city taps select first; magnifier opens Build callback; outside clears focus; targeting remains possible',()=>{
 const v=Object.create(MapView.prototype);
 let hit,opened=[],tapped=[],popups=0,redraws=0;
 Object.assign(v,{state:{playerCivilizationId:'p',territories:{a:{owner:'p'},b:{owner:'q'}},cities:{a:{},b:{}}},selected:null,cityFocus:null,selectedArmy:null,pickAt:()=>hit,hideInfo:()=>{},showInfo:()=>popups++,invalidate:()=>redraws++,onTap:id=>tapped.push(id),onCityOpen:id=>opened.push(id),isTargeting:()=>false});
 hit={sprite:{kind:'city',tid:'a'}};v.handleTap(0,0);
 assert.equal(v.selected,'a');assert.equal(v.cityFocus,'a');assert.deepEqual(opened,[]);assert.equal(popups,0);assert.ok(redraws>0);
 hit={sprite:{kind:'city_open',tid:'a'}};v.handleTap(0,0);
 assert.deepEqual(opened,['a']);assert.equal(v.cityFocus,null);
 hit={sprite:{kind:'city',tid:'a'}};v.handleTap(0,0);hit=null;v.handleTap(0,0);
 assert.equal(v.cityFocus,null);assert.equal(v.selected,null);assert.deepEqual(tapped,[null]);
 hit={sprite:{kind:'city',tid:'b'}};v.handleTap(0,0);assert.equal(popups,1);
 v.isTargeting=()=>true;v.handleTap(0,0);assert.deepEqual(tapped,[null,'b']);assert.equal(popups,1);
});
test('magnifier hit wins over nearby army badges and a stale owned-city shortcut cannot open enemy city',()=>{
 const v=Object.create(MapView.prototype);let opened=0;
 Object.assign(v,{state:{playerCivilizationId:'p',territories:{a:{owner:'q'}},cities:{a:{}}},unTiltScreen:()=>({x:10,y:10}),hits:[{x:10,y:10,r:13,info:{kind:'city_open',tid:'a'}}],badges:[{x:10,y:10,r:10,armyId:'army'}],activeBattleMarkers:[],battleMarkers:[],cityFocus:'a',selected:'a',isTargeting:()=>false,hideInfo:()=>{},invalidate:()=>{},onCityOpen:()=>opened++});
 assert.equal(v.pickAt(10,10).sprite.kind,'city_open');
 v.handleTap(10,10);assert.equal(opened,0);assert.equal(v.cityFocus,null);
});
