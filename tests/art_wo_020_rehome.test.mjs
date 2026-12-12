import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const root = 'honor-of-empires/web/src/assets';
const rehomes = [
  ['biplane_fighter', 'units/biplane.webp', 'cards/units/biplane_fighter.webp'],
  ['paratroopers_i', 'units/paratroopers.webp', 'cards/units/paratroopers_i.webp'],
  ['nuclear_sub', 'ships/submarine.webp', 'cards/ships/nuclear_sub.webp'],
  ['orbital_drop_support', 'units/drop_pod.webp', 'cards/units/orbital_drop_support.webp'],
];

test('WO-020 re-homed unit cards preserve the exact approved existing archetype pixels', () => {
  for (const [unitId, sourceRel, targetRel] of rehomes) {
    const source = `${root}/${sourceRel}`;
    const target = `${root}/${targetRel}`;
    assert.equal(existsSync(source), true, `${unitId}: missing source archetype ${source}`);
    assert.equal(existsSync(target), true, `${unitId}: missing re-homed card ${target}`);
    assert.deepEqual(readFileSync(target), readFileSync(source), `${unitId}: re-home changed the source bytes`);
  }
  assert.equal(rehomes.length, 4);
});

// CEO-approved dedicated replacement supersedes the former repair-drone placeholder.
test('medical dropship is the exact approved dedicated replacement',()=>{
 const bytes=readFileSync(root+'/cards/units/med_pod_dropship.webp');
 assert.equal(createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex'),'0b744aad15a513b358bcd6b623cbe0dfc78bd9ad');
 assert.notDeepEqual(bytes,readFileSync(root+'/units/repair_drone.webp'));
});
