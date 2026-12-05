import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { UNITS, BUILDINGS } from '../../honor-of-empires/web/src/data/rules.js';
import { unitCardArt, buildingCardArt } from '../../honor-of-empires/web/src/ui/art.js';
const file=src=>'honor-of-empires/web/'+src.replace(/^\.\//,'');
test('all 364 active unit and ship definitions resolve to distinct physically packaged illustrations',()=>{
 assert.equal(UNITS.length,364);
 const used=new Map(), hashGroups=new Map();
 for(const u of UNITS){
  const src=unitCardArt(u,null,null),path=file(src);
  assert.ok(existsSync(path),u.id+': '+src);
  assert.ok(!used.has(src),u.id+' shares '+src+' with '+used.get(src));
  used.set(src,u.id);
  const hash=createHash('sha256').update(readFileSync(path)).digest('hex');
  if(!hashGroups.has(hash)) hashGroups.set(hash,[]);
  hashGroups.get(hash).push(u.id);
 }
 const duplicates=[...hashGroups.values()].filter(ids=>ids.length>1);
 console.log('WO025 unit coverage: '+used.size+' distinct files; '+hashGroups.size+' distinct byte hashes; exact-byte duplicate groups: '+JSON.stringify(duplicates));
});
test('eight previously unverified ancient building illustrations are routed to their dedicated files',()=>{
 const ids=['farmstead','storehouse','barracks','guild_hall','market','shrine','temple','workshop'];
 const paths=ids.map(id=>{const b=BUILDINGS.find(x=>x.id===id);assert.ok(b,id);const src=buildingCardArt(b);assert.ok(id==='guild_hall' ? src.endsWith('/guild_hall_illustration.svg') : src.includes('hoe_ancient_'),id);assert.ok(existsSync(file(src)),src);return src;});
 assert.equal(new Set(paths).size,8);
});
