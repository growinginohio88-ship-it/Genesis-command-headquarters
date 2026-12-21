import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync,readdirSync,statSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {assetFor} from '../honor-of-empires/web/src/lab/bc06_assets.js';
import {combatBackground} from '../honor-of-empires/web/src/ui/tactical_visual.js';
import {unitCardArt,shipCardArt} from '../honor-of-empires/web/src/ui/art.js';
import {UNIT_BY_ID,TECH_BY_ID} from '../honor-of-empires/web/src/data/rules.js';
const web=new URL('../honor-of-empires/web/',import.meta.url);
const root=new URL('src/assets/',web);
const hash=b=>createHash('sha256').update(b).digest('hex');
const exists=p=>assert.ok(existsSync(new URL(p,web)),p);
const eras=['ancient','bronze','iron','medieval','renaissance','industrial','modern','future'];
test('Alpha 1.1 Muse manifest: all 158 exact binaries, no duplicates',()=>{
 const rows=readFileSync(new URL('../honor-of-empires/docs/art-manifests/alpha11-art-manifest.csv',import.meta.url),'utf8').trim().split(/\r?\n/).slice(1);
 assert.equal(rows.length,158);const seen=new Set();let total=0;
 for(const row of rows){const [p,w,h,bytes,sha]=row.split(',');const path=p.startsWith('grounds/')?'combat/backgrounds/'+p.slice(8):'combat/bc06/'+p;const b=readFileSync(new URL(path,root));assert.equal(b.length,+bytes,path);assert.equal(hash(b),sha,path);assert.ok(!seen.has(sha),path);seen.add(sha);total+=b.length;}
 assert.equal(total,7802984);
});
test('every background selection resolves and ordinary plains retain era-specific art',()=>{
 for(const e of eras){assert.match(combatBackground('land',e,'plains'),new RegExp('bg_land_'+e+'\\.webp));for(const d of ['land','naval','air','orbital','siege','trench'])for(const t of [undefined,'plains','forest','desert','arctic','coastal','mountains'])for(const port of [false,true])exists(combatBackground(d,e,t,port));}
});
test('all unit selector combinations and canonical duplicate aliases resolve',()=>{
 for(const u of Object.values(UNIT_BY_ID)){const e=TECH_BY_ID[u.requires]?.era||u.era||'ancient';const d=u.naval?'naval':u.air?'air':'land';for(const role of ['line','ranged','armor','artillery','cavalry','support','ship','air','bomber'])exists(assetFor(d,e,role,u.id));exists(assetFor('orbital',e,'orbital',u.id));}
 for(const e of eras)for(const role of ['line','ranged','armor','artillery','cavalry','support'])exists(assetFor('land',e,role,'',{inFiringBay:true}));
 exists(shipCardArt({id:'unknown_submarine',era:'modern'}));exists(unitCardArt({id:'unknown_drop_pod',era:'future'}));
 assert.equal(shipCardArt({id:'unknown_submarine',era:'modern'}),'./src/assets/cards/ships/nuclear_sub.webp');
 assert.equal(unitCardArt({id:'unknown_drop_pod',era:'future'}),'./src/assets/cards/units/orbital_drop_support.webp');
 assert.ok(!existsSync(new URL('ships/submarine.webp',root)));assert.ok(!existsSync(new URL('units/drop_pod.webp',root)));
});
));for(const d of ['land','naval','air','orbital','siege','trench'])for(const t of [undefined,'plains','forest','desert','arctic','coastal','mountains'])for(const port of [false,true])exists(combatBackground(d,e,t,port));}
});
test('all unit selector combinations and canonical duplicate aliases resolve',()=>{
 for(const u of Object.values(UNIT_BY_ID)){const e=TECH_BY_ID[u.requires]?.era||u.era||'ancient';const d=u.naval?'naval':u.air?'air':'land';for(const role of ['line','ranged','armor','artillery','cavalry','support','ship','air','bomber'])exists(assetFor(d,e,role,u.id));exists(assetFor('orbital',e,'orbital',u.id));}
 for(const e of eras)for(const role of ['line','ranged','armor','artillery','cavalry','support'])exists(assetFor('land',e,role,'',{inFiringBay:true}));
 exists(shipCardArt({id:'unknown_submarine',era:'modern'}));exists(unitCardArt({id:'unknown_drop_pod',era:'future'}));
 assert.equal(shipCardArt({id:'unknown_submarine',era:'modern'}),'./src/assets/cards/ships/nuclear_sub.webp');
 assert.equal(unitCardArt({id:'unknown_drop_pod',era:'future'}),'./src/assets/cards/units/orbital_drop_support.webp');
 assert.ok(!existsSync(new URL('ships/submarine.webp',root)));assert.ok(!existsSync(new URL('units/drop_pod.webp',root)));
});
