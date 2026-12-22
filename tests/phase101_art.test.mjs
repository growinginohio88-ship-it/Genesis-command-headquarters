import test from 'node:test';
import { existsSync } from 'node:fs';
import assert from 'node:assert/strict';
import { ROSTER } from '../honor-of-empires/web/src/data/roster.js';
import { flagSvg } from '../honor-of-empires/web/src/ui/art.js';
import { detailedCharge,traitSeal,commanderSvg,defringeAdvisor } from '../honor-of-empires/web/src/ui/phase101_art.js';
import { navIcon } from '../honor-of-empires/web/src/ui/icons.js';
import { SANDBOX_TRAITS } from '../honor-of-empires/web/src/data/sandbox_traits.js';
test('every roster flag is painted artwork or crisp scalable cloth',()=>{for(const n of ROSTER){const svg=flagSvg(n,'lg');assert.match(svg,/viewBox="0 0 36 24"/,n.id);const painted=svg.match(/href="\.\/(src\/assets\/flags\/[^"]+)"/)?.[1];if(painted)assert.ok(existsSync(new URL('../honor-of-empires/web/'+painted,import.meta.url)),n.id+' painted flag '+painted);else assert.match(svg,/hoe-cloth-/,n.id);assert.doesNotMatch(svg,/undefined|NaN/,n.id);}});
test('all eight custom traits and all 48 era/culture commander miniatures are distinct',()=>{assert.equal(new Set(SANDBOX_TRAITS.map(t=>traitSeal(t.id))).size,8);const era=['ancient','bronze','iron','medieval','renaissance','industrial','modern','future'],culture=['Woodland','Mountain','Plains','Coastal','Desert','Arctic'];assert.equal(new Set(era.flatMap(e=>culture.map(c=>commanderSvg(e,c+' People')))).size,48);assert.notEqual(detailedCharge('Golden eagle on red','#fff','#000'),detailedCharge('Silver wheel on blue','#fff','#000'));});
test('advisor edge cleanup removes white halo without changing dark opaque interior',()=>{const d=new Uint8ClampedArray(5*5*4);for(let y=1;y<=3;y++)for(let x=1;x<=3;x++){const i=(y*5+x)*4;d.set([255,255,255,200],i);}d.set([40,35,30,255],(2*5+2)*4);assert.equal(defringeAdvisor(d,5,5),true);assert.deepEqual([...d.slice(48,52)],[40,35,30,255]);assert.ok(d[(1*5+1)*4+3]<200);});

test('bottom navigation uses era-specific vector emblems',()=>{const eras=['ancient','bronze','iron','medieval','renaissance','industrial','modern','future'];for(const e of eras)for(const k of ['realm','cities','military','research','diplomacy'])assert.match(navIcon(k,e),/<path|<circle/);assert.equal(new Set(eras.map(e=>navIcon('military',e))).size,8);});

import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { phase102Assets } from '../honor-of-empires/web/src/ui/phase102_asset_index.js';
import { phase102Header,phase102Banner,phase102Emblem,phase102Resource } from '../honor-of-empires/web/src/ui/phase102_art.js';
test('Phase 10.2 approved expanded inventory: exact indexed artwork bytes',()=>{
 const prefix='honor-of-empires/web/src/assets/phase102/';
 const manifest=JSON.parse(readFileSync(new URL('../honor-of-empires/docs/art-manifests/phase102-runtime-inventory.json',import.meta.url),'utf8'));
 assert.equal(phase102Assets.size,625);
 assert.equal(manifest.count,625);
 assert.deepEqual([...phase102Assets].sort(),manifest.entries.map(x=>x.path));
 let bytes=0;
 for(const entry of manifest.entries){
  const b=readFileSync(new URL('../'+prefix+entry.path,import.meta.url));
  assert.equal(b.subarray(0,4).toString(),'RIFF',entry.path);
  assert.equal(b.subarray(8,12).toString(),'WEBP',entry.path);
  assert.equal(b.length,entry.bytes,entry.path);
  assert.equal(createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex'),entry.gitBlob,entry.path);
  bytes+=b.length;
 }
 assert.equal(bytes,manifest.bytes);
});
test('approved artwork selected by page, era, government and action without reusing generic graphics',()=>{
 const eras=['ancient','bronze','iron','medieval','renaissance','industrial','modern','future'];
 const urls=eras.map(e=>phase102Header('realm',e));
 assert.equal(new Set(urls).size,8);
 for(const e of eras){
  for(const k of ['realm','cities','military','research','diplomacy','army-orders','army-organization','army-roster'])assert.ok(phase102Header(k,e).endsWith('/headers/'+e+'/'+k+'.webp'),k+' '+e);
  for(const k of ['move','attack','defend','raid'])assert.ok(phase102Emblem(k,e).endsWith('/page-actions/'+e+'/'+k+'.webp'),k+' '+e);
 }
 assert.ok(phase102Banner('army-orders','iron').endsWith('/heroes/iron/army-orders.webp'));
 assert.ok(phase102Resource('gold').endsWith('/resources/gold.webp'));
 for(const p of phase102Assets){
  const m=p.match(/^heroes\/([^/]+)\/council-(.+)\.webp$/);
  if(m)assert.ok(phase102Banner('council',m[1],m[2]).endsWith('/'+p),p);
 }
});
