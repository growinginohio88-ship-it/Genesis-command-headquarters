import test from 'node:test';
import assert from 'node:assert/strict';
import {foundingFlagDrawing,foundingFlagMarkup,isFoundingBanner} from '../honor-of-empires/web/src/ui/founding_flags.js';
import {flagSvg} from '../honor-of-empires/web/src/ui/art.js';
import {FOUNDING_PEOPLES,foundingCardHtml,foundingFlagHtml} from '../honor-of-empires/web/src/ui/nation_selection.js';
import {ROSTER} from '../honor-of-empires/web/src/data/roster.js';
import {Session,previewWorld} from '../honor-of-empires/web/src/sim/session.js';
import {writeFileSync} from 'node:fs';
const inner=h=>h.match(/<svg[\s\S]*?<\/svg>/)?.[0];
const fake=p=>({id:'civ-player',isPlayer:true,people:p,displayName:'A new realm',eraId:'ancient',color:{h:214,s:70,l:48}});
test('all six approved designs are distinct, vector-only and consistent across selection and realm pages',()=>{
 assert.equal(FOUNDING_PEOPLES.length,6);const drawings=new Set();
 for(const p of FOUNDING_PEOPLES){const drawing=foundingFlagDrawing(p);assert.ok(drawing.length>1000);assert.ok(!drawings.has(drawing));drawings.add(drawing);assert.doesNotMatch(drawing,/<image|<filter|url\(|undefined|NaN|<svg/);assert.match(foundingCardHtml(p),/data-founding-flag/);assert.equal(inner(foundingFlagHtml(p)),inner(flagSvg(fake(p),'lg')));assert.notEqual(inner(flagSvg(fake(p),'lg')),inner(flagSvg(fake(p),'sm')));assert.match(inner(flagSvg(fake(p),'lg')),/data-flag-finish/);assert.doesNotMatch(inner(flagSvg(fake(p),'sm')),/data-flag-finish/);}
 for(const p of ['constructor','__proto__','unknown']){assert.equal(foundingFlagDrawing(p),'');assert.equal(isFoundingBanner(fake(p)),false);}
});
test('explicit identity and custom flags take precedence; generated AI retain their own identity',()=>{
 const base=fake('Woodland People');for(const fields of [{isPlayer:false},{isTribe:true},{customBanner:true},{nodeId:'kingdom_scotland'},{nationId:'nat_ancient_001'},{rosterId:'NAT_ANCIENT_001'},{historicalRealmId:'realm_modern_austria'},{proceduralRealm:true},{flagDescription:'custom tree'}]){const c={...base,...fields};assert.equal(isFoundingBanner(c),false);assert.doesNotMatch(flagSvg(c),/data-founding-flag/);}
 for(const n of ROSTER)assert.doesNotMatch(flagSvg({...n,isPlayer:true}),/data-founding-flag/,n.name);
 assert.match(foundingFlagMarkup('Woodland People','sm','<test>"'),/title="&lt;test&gt;&quot;"/);
});
test('ordinary Ancient founding campaigns retain the chosen culture flag on save and reload',()=>{
 for(const people of FOUNDING_PEOPLES){const settings={seed:107,startEra:'ancient',gameLength:'short',people,placement:'Historical',aiDensity:'Low',difficulty:'Classic'};const p=previewWorld(settings);const s=Session.newGame({settings,people,playerName:'Flag QA',homelandId:p.eligible[0],seed:p.seed,world:p.world});const civ=s.state.civilizations[s.playerId];assert.equal(civ.people,people);assert.ok(isFoundingBanner(civ),JSON.stringify(civ));assert.equal(inner(flagSvg(civ,'lg')),inner(foundingFlagHtml(people)));const loaded=Session.fromEnvelope(s.envelope()).session;assert.ok(loaded);assert.equal(flagSvg(loaded.state.civilizations[loaded.playerId]),flagSvg(civ));}
});
if(process.env.HOE_FLAG_EXPORT)writeFileSync(process.env.HOE_FLAG_EXPORT,JSON.stringify(Object.fromEntries(FOUNDING_PEOPLES.map(p=>[p,inner(foundingFlagHtml(p)).replace('<svg ','<svg xmlns="http://www.w3.org/2000/svg" ')]))));
