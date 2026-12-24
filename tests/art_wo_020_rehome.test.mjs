import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { unitCardArt } from '../honor-of-empires/web/src/ui/art.js';

const root = 'honor-of-empires/web/src/assets';
// Pin the actual integrated Alpha 1.1 source binaries from the completed
// per-file audit rather than demanding removed or superseded legacy masters.
const rehomes = [
 ['biplane_fighter','cards/units/biplane_fighter.webp','151927b483a60746cc2a2c6c7e2d3aeeb21b5177576d5922f2fc06644ea91ce1'],
 ['paratroopers_i','cards/units/paratroopers_i.webp','153358c754d27bd3273cfa4d5adf011f9bd4883e27d51b9148682d9602fc8eca'],
 ['nuclear_sub','cards/ships/nuclear_sub.webp','a6e2d75290ab14d33319f8aaa3c1a9c26cbca104f8b0ee81b8b4c0525f4c9bc2'],
 ['orbital_drop_support','cards/units/orbital_drop_support.webp','921f60ab13c093c1ea87fa57f60ea9c0014218864ee221126e6dfd7c0ea4f145'],
];
test('WO-020 re-homed unit cards select and preserve audited Alpha 1.1 source binaries',()=>{
 for(const [id,rel,sha] of rehomes){
   assert.equal(unitCardArt({id},null),'./src/assets/'+rel,id);
   assert.equal(createHash('sha256').update(readFileSync(root+'/'+rel)).digest('hex'),sha,id);
 }
 for(const rel of ['ships/submarine.webp','units/drop_pod.webp'])assert.ok(!existsSync(root+'/'+rel),rel);
});

// Phase 10.2 M1 art integration (739e63583e3edb9adf4dfa6c124fda9be13226d0)
// replaced the earlier approved medical dropship file; keep this later binary pinned.
test('medical dropship selects the later Phase 10.2 dedicated replacement',()=>{
 assert.equal(unitCardArt({id:'med_pod_dropship'},null),'./src/assets/cards/units/med_pod_dropship.webp');
 const bytes=readFileSync(root+'/cards/units/med_pod_dropship.webp');
 assert.equal(createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex'),'ac79dfa3c6c565a4ac47b6ea5261c4343d43dd7a');
 assert.notDeepEqual(bytes,readFileSync(root+'/units/repair_drone.webp'));
});
