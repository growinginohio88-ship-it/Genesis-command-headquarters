import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const source = await readFile(new URL('../web/src/ui/map_vfx.js',import.meta.url),'utf8');
const {MapVFXEngine}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
const vp={minX:0,minY:0,maxX:300,maxY:300};
const ctx=new Proxy({}, {get:(o,k)=>o[k]??(()=>{}),set:(o,k,v)=>(o[k]=v,true)});
const live=(e,k)=>e.particles.filter(p=>p.active&&(!k||p.kind===k));
for(const era of ['ancient','bronze','iron','medieval','renaissance','industrial','modern','future']){
 const e=new MapVFXEngine();
 e.spawnCombatBurst(20,30,80,70,era,vp);
 assert.equal(live(e).length,1,era+' begins with only projectile');
 assert.equal(live(e,'impact').length,0);
 for(let i=0;i<10;i++)e.updateAndDraw(ctx,.05,vp);
 assert.ok(live(e,era==='future'?'future_contact':'impact').some(p=>p.x===80&&p.y===70),era+' impact is at target');
 assert.equal(live(e,'beam').length,0,era+' no implicit orbital strike');
 for(let i=0;i<40;i++)e.updateAndDraw(ctx,.05,vp);
 assert.equal(e.active,false);
}
const e=new MapVFXEngine();
e.spawnCombatBurst(5,5,5,5,'ancient',vp);
assert.equal(e.active,false);
e.spawnClash(80,70,'future',vp);
assert.equal(live(e,'future_contact').length,1);
assert.equal(live(e,'beam').length,0);
e.spawnDevelopment(80,70,vp);
assert.equal(live(e,'development').length,1);
e.updateAndDraw(ctx,.05,vp,'strategic');
assert.equal(e.active,false);
e.setPerfMode('minimal');
e.spawnClash(80,70,'future',vp);
e.spawnDevelopment(80,70,vp);
assert.equal(e.active,false);
console.log('Map VFX target, era, LOD, and reduced-motion checks passed');

for(const kind of ['capture','air','naval']){
 const fx=new MapVFXEngine(); fx.spawnCampaignEvent(80,70,kind,vp);
 assert.equal(live(fx,'campaign_event').length,1);
 assert.equal(live(fx,'campaign_event')[0].eventKind,kind);
 fx.updateAndDraw(ctx,.05,vp); fx.setPerfMode('minimal');
 fx.spawnCampaignEvent(80,70,kind,vp);
 assert.equal(fx.active,false);
}
