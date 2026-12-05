import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync } from 'node:fs';
import { BUILDINGS } from '../honor-of-empires/web/src/data/rules.js';
import { buildingCardArt } from '../honor-of-empires/web/src/ui/art.js';

const ASSET_DIR = 'honor-of-empires/web/src/assets/buildings';
const EXPECTED_UNASSIGNED = ['airfield.webp', 'armory.webp', 'media_network.webp', 'power_grid.webp', 'proving_grounds.webp', 'rail_depot.webp', 'stock_exchange.webp', 'war_college.webp', 'war_foundry.webp'];

test('all active building definitions resolve to an existing building-card image', () => {
  assert.equal(BUILDINGS.length, 75); // 56 + 19 added in Build 1.1 (data/expansion_11.js)
  const used = new Set();
  for (const building of BUILDINGS) {
    const path = buildingCardArt(building);
    assert.ok(path.startsWith('./src/assets/buildings/'), `${building.id} resolved outside the building-art directory`);
    const file = path.split('/').pop();
    assert.ok(existsSync(`${ASSET_DIR}/${file}`), `${building.id} resolves to missing art: ${file}`);
    used.add(file);
  }
  assert.equal(used.size, BUILDINGS.length, 'every building must have distinct art');
});

test('legacy placeholder and unassigned building files are inventoried but no longer selected', () => {
  const available = readdirSync(ASSET_DIR).filter(file => file.endsWith('.webp')).sort();
  const used = new Set(BUILDINGS.map(building => buildingCardArt(building).split('/').pop()));
  const unassigned = available.filter(file => !used.has(file)).sort();
  for (const file of EXPECTED_UNASSIGNED) assert.ok(unassigned.includes(file), `${file} should remain preserved but unused`);
});
