import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

const root = 'honor-of-empires/web/src/assets';
const rehomes = [
  ['biplane_fighter', 'units/biplane.webp', 'cards/units/biplane_fighter.webp'],
  ['paratroopers_i', 'units/paratroopers.webp', 'cards/units/paratroopers_i.webp'],
  ['nuclear_sub', 'ships/submarine.webp', 'cards/ships/nuclear_sub.webp'],
  ['med_pod_dropship', 'units/repair_drone.webp', 'cards/units/med_pod_dropship.webp'],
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
  assert.equal(rehomes.length, 5);
});
