import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
const src=readFileSync(new URL('../../honor-of-empires/web/src/ui/game_ui.js',import.meta.url),'utf8');
import { SECTIONS } from '../../honor-of-empires/web/src/ui/ui_map.js';
// CEO, 24 December 2026: the market needs an area of its own, so ECONOMY became the sixth section.
test('CEO HUD contract: exactly six navigation tabs and separate top-left menu/news',()=>{const nav=src.slice(src.indexOf('<nav class="hud-nav"'),src.indexOf('</nav>',src.indexOf('<nav class="hud-nav"')));assert.match(nav,/SECTIONS\.map/);assert.deepEqual(SECTIONS.map(x=>x.id),['realm','economy','military','cities','research','diplomacy']);assert.match(src,/class="campaign-shortcuts"[\s\S]*id="campaign-menu"[\s\S]*id="campaign-news"/);assert.match(src,/campaign-menu'\)\.addEventListener/);assert.match(src,/campaign-news'\)\.addEventListener/);});
test('campaign menu contains ordered, wired independent entries',()=>{const menu=src.slice(src.indexOf('  gameMenu(){'),src.indexOf('  async openSaveLoad(){'));const items=menu.slice(menu.indexOf('const items='),menu.indexOf('m.innerHTML='));assert.deepEqual([...items.matchAll(/\['([\w-]+)','[^']+'\]/g)].map(m=>m[1]),['victory','saves','tutorial','handbook','encyclopedia','options','store','history','timelapse','era-map','credits','new','exit']);for(const id of ['saves','tutorial','handbook','options','store','history','timelapse','era-map','credits','new','exit'])assert.ok(menu.includes("k==='"+id+"'"));assert.match(menu,/openTimelapseModal\(\)/);});
test('military domains are gated and city manage links exist',()=>{assert.match(src,/naval\?\[\['fleet','FLEET'\]\]/);assert.match(src,/air\?\[\['air','AIR'\]\]/);for(const id of ['city-territory','city-towns','choose-commander'])assert.ok(src.includes("a==='"+id+"'"));});

test('recruitment, city expansion and rename acceptance',()=>{assert.doesNotMatch(src,/<select id="rec-destination"/);assert.match(src,/rec-support-list/);assert.match(src,/a==='rec-dest'/);assert.match(src,/a==='city-expansion'/);assert.match(src,/a === 'rename'|a==='rename'|'rename'/);assert.doesNotMatch(src,/VICTORY PATHS · GRADE/);});

test('army cards expose automation, clickable commander and confirmed disband; detail tabs',()=>{assert.match(src,/data-a="choose-commander"[\s\S]*?autoBox\(this,'army',a.id\)/);assert.match(src,/data-a="disband-confirm"/);assert.match(src,/modal\('Disband '\+ar.name\+'\?'/);assert.match(src,/\['roster','COMMAND'\]/);assert.match(src,/\['formation','FORMATION'\]/);assert.doesNotMatch(src,/\['orders','ALL ORDERS'\]/);assert.doesNotMatch(src,/<select id="roster-train-unit"/);assert.match(src,/data-a="roster-recruit-menu"/);assert.match(src,/a==='roster-recruit-menu'/);});

import { PAGE_HELP,pageHelpFor } from '../../honor-of-empires/web/src/ui/page_help.js';
test('every registered page has its own nonempty how-to guide and resolves correctly',()=>{
 for(const [key,entry] of Object.entries(PAGE_HELP)){
   const [panel,tab,sub]=key.split(':');
   const context=panel==='cityview'?{cityPage:tab}:panel==='army'&&tab==='foreign'?{foreign:true}:sub?{domain:tab}:panel==='diplomacy'&&tab==='nation'?{selectedNation:true}:{};
   const tabs={[panel]:sub?'orders':tab==='nation'?'all':tab};
   const actual=pageHelpFor(panel,tabs,context);
   assert.equal(actual?.key,key);assert.equal(actual?.what,entry.what);assert.ok(entry.title&&entry.what.length>=20&&entry.what.length<=190,key);assert.ok(entry.steps.length>=2&&entry.steps.length<=4,key+' needs two to four steps');for(const line of [...entry.steps,entry.tip])assert.ok(line.length>=10&&line.length<=190,key+': '+line);
 }
 assert.equal(new Set(Object.values(PAGE_HELP).map(x=>x.what+x.steps.join())).size,Object.keys(PAGE_HELP).length);
 assert.equal(pageHelpFor('unknown'),null);
 assert.match(src,/data-city-help-page/);
});
test('literal sheet buttons have a dispatch route',()=>{
 const handler=src.slice(src.indexOf('  onSheetClick(e)'),src.indexOf('  onSheetChange(e)'));
 for(const [,action] of src.matchAll(/data-a=["']([a-z][\w-]*)["']/g))assert.ok(handler.includes("'"+action+"'")||handler.includes('"'+action+'"'),'Missing handler: '+action);
});

test('map taps consume the first dismissal before picking land or units, except during targeting',async()=>{
 const {MapView}=await import('../../honor-of-empires/web/src/ui/map_view.js');
 let picked=0,closed=0,selected=0;
 const map={pop:{hidden:false},hideInfo(){this.pop.hidden=true;closed++},onBeforeTap(){closed++;return true},pickAt(){picked++;return {territoryId:'x'}},clearCityFocus(){},onTap(){selected++},isTargeting:()=>false};
 MapView.prototype.handleTap.call(map,1,1);assert.equal(closed,1);assert.equal(picked,0);
 MapView.prototype.handleTap.call(map,1,1);assert.equal(closed,2);assert.equal(picked,0);
 map.isTargeting=()=>true;MapView.prototype.handleTap.call(map,1,1);assert.equal(picked,1);assert.equal(selected,1);
});
test('backdrop closes only a safe action and never confirms a historical decision',async()=>{
 const {GameUI}=await import('../../honor-of-empires/web/src/ui/game_ui.js');let safe=0;
 const fn=GameUI.prototype.dismissModalOutside;
 assert.equal(fn.call({}, {classList:{contains:()=>true},dismissOutside(){safe++}}),false);
 assert.equal(fn.call({}, {classList:{contains:()=>false},querySelector:()=>null}),false);
 assert.equal(fn.call({}, {classList:{contains:()=>false},querySelector:()=>null,dismissOutside(){safe++}}),true);
 assert.equal(safe,1);
});

test('outside map tap returns to the map without selecting a new target',async()=>{
 const {GameUI}=await import('../../honor-of-empires/web/src/ui/game_ui.js');
 let closed=0,cleared=0,redrawn=0;
 const ui={panel:'realm',root:{querySelector:()=>null,querySelectorAll:()=>[]},closeTransientOverlay:()=>false,clearMapCommand(){cleared++},closeSheet(){this.panel=null;closed++},map:{selected:'p',selectedArmy:'a',invalidate(){redrawn++}}};
 assert.equal(GameUI.prototype.dismissMapOverlays.call(ui),true);
 assert.equal(closed,1);assert.equal(cleared,1);assert.equal(redrawn,1);assert.equal(ui.map.selected,null);assert.equal(ui.map.selectedArmy,null);
 assert.equal(GameUI.prototype.dismissMapOverlays.call(ui),false);
 ui.targeting={};ui.panel='army';assert.equal(GameUI.prototype.dismissMapOverlays.call(ui),false);assert.equal(ui.panel,'army');
});
