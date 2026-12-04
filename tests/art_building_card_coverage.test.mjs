import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync } from 'node:fs';
import { BUILDINGS } from '../honor-of-empires/web/src/data/rules.js';
import { buildingCardArt } from '../honor-of-empires/web/src/ui/art.js';

const ASSET_DIR = 'honor-of-empires/web/src/assets/buildings';
const EXPECTED_UNASSIGNED = [
  'airfield.webp',
  'embassy.webp',
  'mine.webp',
  'mint.webp',
  'rail_depot.webp',
  'stud_farm.webp',
];

test('all active building definitions resolve to an existing building-card image', () => {
  assert.equal(BUILDINGS.length, 46);
  const used = new Set();
  for (const building of BUILDINGS) {
    const path = buildingCardArt(building);
    assert.ok(path.startsWith('./src/assets/buildings/'), `${building.id} resolved outside the building-art directory`);
    const file = path.split('/').pop();
    assert.ok(existsSync(`${ASSET_DIR}/${file}`), `${building.id} resolves to missing art: ${file}`);
    used.add(file);
  }
  assert.equal(used.size, 31, 'expected 31 distinct shared building-card illustrations');
});

test('six currently unassigned building illustrations are explicitly inventoried, not silently lost', () => {
  const available = readdirSync(ASSET_DIR).filter(file => file.endsWith('.webp')).sort();
  const used = new Set(BUILDINGS.map(building => buildingCardArt(building).split('/').pop()));
  const unassigned = available.filter(file => !used.has(file)).sort();
  assert.equal(available.length, 37);
  assert.deepEqual(unassigned, EXPECTED_UNASSIGNED);
});
