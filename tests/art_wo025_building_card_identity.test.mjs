import { ART_ON_ORDER } from '../honor-of-empires/web/src/data/art_on_order.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {BUILDINGS,UNIT_BY_ID} from '../honor-of-empires/web/src/data/rules.js';
import {buildingCardArt,unitCardArt} from '../honor-of-empires/web/src/ui/art.js';
const ids=['fortress_walls','printing_house','smithy','star_fort','fortified_line','monastery','observatory','amphitheatre','monument'];
const root='honor-of-empires/web/';
test('nine historical buildings have individually painted and uniquely routed artwork',()=>{
 const hashes=new Set(),all=new Map(BUILDINGS.map(b=>[b.id,buildingCardArt(b)]));
 for(const id of ids){const path=all.get(id);assert.equal(path,'./src/assets/buildings/wo025_'+id+'.webp');assert.equal([...all.values()].filter(x=>x===path).length,1);const b=readFileSync(root+path.slice(2));assert.equal(b.toString('ascii',8,12),'WEBP');hashes.add(createHash('sha256').update(b).digest('hex'))}
 assert.equal(hashes.size,ids.length);
 for(const [id,dir] of [['horsemen','units'],['spearmen','units'],['cavalry','units'],['jet_fighter','units'],['longship','ships']]){
 const path=unitCardArt(UNIT_BY_ID[id],null);assert.equal(path,'./src/assets/cards/'+dir+'/'+id+'.webp');assert.equal(readFileSync(root+path.slice(2)).toString('ascii',8,12),'WEBP');
 }
});
test('all current building card routes are backed by existing assets and remaining reuse is explicit',()=>{
 const byPath=new Map();
 for(const b of BUILDINGS){const path=buildingCardArt(b);assert.ok(readFileSync(root+path.slice(2)).length>0);if(ART_ON_ORDER.buildings[b.id])continue;if(!byPath.has(path))byPath.set(path,[]);byPath.get(path).push(b.id)}
 const shared=[...byPath.values()].filter(x=>x.length>1).map(x=>x.sort().join(',')).sort();
 assert.deepEqual(shared,[],'each building must have an individually routed illustration');
});

test('nine specialized building cards select the approved distinct painted WebP illustrations',()=>{
 const ids=["fishing_huts","refinery","guild_hall","fusion_reactor","antimatter_reactor","quantum_vault","research_lab","gene_clinic","nanoforge"];
 const all=BUILDINGS.map(b=>buildingCardArt(b));const hashes=new Set();
 for(const id of ids){const b=BUILDINGS.find(b=>b.id===id);assert.ok(b,id);const path=buildingCardArt(b);assert.equal(path,'./src/assets/buildings/'+id+'.webp');assert.equal(all.filter(x=>x===path).length,1);const bytes=readFileSync(root+path.slice(2));assert.equal(bytes.toString('ascii',0,4),'RIFF');assert.equal(bytes.toString('ascii',8,12),'WEBP');hashes.add(createHash('sha256').update(bytes).digest('hex'));}
 assert.equal(hashes.size,ids.length);
});

test('Harbor selects its original dedicated harbor artwork, not a shipyard or fishing hut',()=>{
 assert.equal(buildingCardArt(BUILDINGS.find(b=>b.id==='harbor')),'./src/assets/buildings/harbor.webp');
});
