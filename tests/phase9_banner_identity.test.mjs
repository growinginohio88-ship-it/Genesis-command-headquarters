import test from 'node:test';
import assert from 'node:assert/strict';
import { flagSvg } from '../honor-of-empires/web/src/ui/art.js';
import { ROSTER } from '../honor-of-empires/web/src/data/roster.js';
import { TRANSFORMATIONS } from '../honor-of-empires/web/src/data/transformations.js';
import { applyTransformation } from '../honor-of-empires/web/src/sim/transform.js';
import { previewWorld, Session, encodeSession } from '../honor-of-empires/web/src/sim/session.js';
import { decodeStoredSave } from '../honor-of-empires/web/src/sim/save_codec.js';

test('historical flags remain the default; explicitly customized banner wins over historical artwork',()=>{
 const n=ROSTER.find(n=>n.id==='nat_modern_191');
 const original=flagSvg(n);
 const customized=flagSvg({...n,customBanner:true,flagDescription:'mountain',color:{h:270,s:50,l:35}});
 assert.notEqual(customized,original);
 assert.match(customized,/hsl\(270 50% 35%\)/);
 assert.match(customized,/M9\.5 17\.5 L15\.5 8/);
 assert.doesNotMatch(customized,/#b22234/);
 const ancient=ROSTER.find(n=>n.era==='ancient');
 assert.notEqual(flagSvg({...ancient,customBanner:true,flagDescription:'mountain',color:{h:123,s:50,l:40}}),flagSvg(ancient));
});
test('evolution changes display identity without overwriting custom banner or founding roster',()=>{
 const n=TRANSFORMATIONS.find(n=>n.id==='kingdom_scotland');
 const c={id:'c',displayName:'Founding nation',rosterId:'NAT_MODERN_191',nationId:'nat_modern_191',color:{h:270,s:50,l:35},flagDescription:'mountain',customBanner:true};
 const st={turn:50,civilizations:{c},nationTransformations:{},resources:{c:{influence:1000}},research:{c:{known:[]}}};
 applyTransformation(st,'c',n.id);
 assert.equal(c.displayName,n.name);assert.equal(c.nodeId,n.id);assert.equal(c.rosterId,'NAT_MODERN_191');
 assert.equal(c.flagDescription,'mountain');assert.deepEqual(c.color,{h:270,s:50,l:35});
 assert.match(flagSvg(c),/hsl\(270 50% 35%\)/);
 delete c.customBanner;
 assert.notEqual(flagSvg(c),flagSvg(ROSTER.find(n=>n.id===c.nationId)));
});
test('custom banners from setup and normal paid-turn orders persist through save and load',async()=>{
 const settings={seed:902,aiDensity:'Low',placement:'Historical',nationSize:'Single',startEra:'iron',selectedNationId:'nat_iron_081',people:'Coastal People',difficulty:'Classic',customColorHex:'#7856a3',customFlagMotif:'mountain'};
 const p=previewWorld(settings),s=Session.newGame({settings,people:settings.people,playerName:'Banner QA',homelandId:p.eligible[0],world:p.world,seed:p.seed});
 assert.equal(s.state.civilizations[s.playerId].customBanner,true);
 assert.match(flagSvg(s.state.civilizations[s.playerId]),/M9\.5 17\.5 L15\.5 8/);
 const result=s.order({type:'customize_banner',colorHex:'#119955',flagDescription:'tree'});
 assert.equal(result.accepted,true,result.reason);
 const turn=await s.endTurn();assert.equal(turn.advanced,true,turn.reason);
 const loaded=Session.fromEnvelope(decodeStoredSave(encodeSession(s).text));
 assert.ok(loaded.session,loaded.error);
 const c=loaded.session.state.civilizations[s.playerId];
 assert.equal(c.flagDescription,'tree');assert.equal(c.customBanner,true);
 assert.match(flagSvg(c),/18,5\.5 12\.5,14\.5 23\.5,14\.5/);
});
