import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const root='honor-of-empires/web/';
const html=readFileSync(root+'index.html','utf8');
const css=readFileSync(root+'src/ui/menu_polish.css','utf8');
const pages=readFileSync(root+'src/ui/campaign_setup.css','utf8');
const setup=html.split('id="stage-setup"')[1].split('<!-- STAGE 2')[0];
test('original menu and campaign options are preserved',()=>{
 for(const id of ['nation-name','era-slider','difficulty-slider','density-seg','sw-disasters','sw-wonders','pace-seg','events-seg','res-seg','trait-grid','capital-name','banner-color-setup','banner-motif-setup','setup-next']) assert.match(setup,new RegExp('id="'+id+'"'));
 assert.match(setup, /id="era-slider" type="range" min="0" max="7" step="1"/);
 assert.match(setup, /id="difficulty-slider" type="range" min="0" max="3" step="1"/);
 assert.match(setup, /<summary>ADVANCED OPTIONS<\/summary>/);
 for(const [key,values] of Object.entries({density:['Low','Medium','Full'],pace:['Quick','Standard','Slow'],events:['Off','Standard','Rich'],res:['Modest','Standard','Abundant','Sandbox']})){
  assert.deepEqual([...setup.matchAll(new RegExp('data-'+key+'="([^"]+)"','g'))].map(m=>m[1]),values);
 }
 for(const target of ['panel-new','panel-continue','panel-load','panel-settings','panel-encyclopedia','panel-exit','panel-credits']) assert.match(html,new RegExp('data-open="'+target+'"'));
 assert.match(html,/<figure class="hero">\s*<img src="data:image\/jpeg;base64,/);
 assert.match(html,/src\/ui\/menu_polish\.css/);
 assert.match(setup,/<details class="setup-block setup-custom">/);
});
test('menu motion can be disabled and long labels have responsive layout',()=>{
 assert.match(css,/prefers-reduced-motion:reduce/);
 assert.match(css,/body\.no-motion #stage::before/);
 assert.match(pages,/minmax\(0,1fr\)/);
 assert.match(pages,/prefers-reduced-motion:reduce/);
 assert.match(html,/src\/ui\/campaign_setup\.css/);
 // every nation is reachable by picture, by search and by the plain list behind them
 for(const id of ['era-tiles','difficulty-tiles','trait-note','nation-search','nation-list','era-nation-select','nation-tabs']) assert.match(html,new RegExp('id="'+id+'"'));
 assert.match(readFileSync(root+'src/assets/ui/menu_velvet.svg','utf8'),/id="scorch"/);
});
