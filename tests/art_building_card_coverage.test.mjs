import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { BUILDINGS } from '../honor-of-empires/web/src/data/rules.js';
import { buildingCardArt } from '../honor-of-empires/web/src/ui/art.js';

const ASSET_DIR = 'honor-of-empires/web/src/assets/buildings';
const EXPECTED_UNASSIGNED = ['airfield.webp', 'armory.webp', 'harbor.webp', 'hoe_ancient_council_hall.webp', 'media_network.webp', 'oil_derrick.webp', 'power_grid.webp', 'proving_grounds.webp', 'rail_depot.webp', 'stock_exchange.webp', 'war_college.webp', 'war_foundry.webp'];

test('all active building definitions resolve to an existing building-card image', () => {
  assert.equal(BUILDINGS.length, 56);
  const used = new Set();
  for (const building of BUILDINGS) {
    const path = buildingCardArt(building);
    assert.ok(path.startsWith('./src/assets/buildings/'), `${building.id} resolved outside the building-art directory`);
    const file = path.split('/').pop();
    assert.ok(existsSync(`${ASSET_DIR}/${file}`), `${building.id} resolves to missing art: ${file}`);
    used.add(file);
  }
  assert.equal(used.size, 40, 'expected 40 distinct building-card illustrations');
});

test('legacy placeholder and unassigned building files are inventoried but no longer selected', () => {
  const available = readdirSync(ASSET_DIR).filter(file => file.endsWith('.webp')).sort();
  const used = new Set(BUILDINGS.map(building => buildingCardArt(building).split('/').pop()));
  const unassigned = available.filter(file => !used.has(file)).sort();
  assert.equal(available.length, 45);
  assert.deepEqual(unassigned, EXPECTED_UNASSIGNED);
});

const SPECIALIZED = ['fishing_huts', 'refinery', 'guild_hall', 'fusion_reactor', 'antimatter_reactor', 'quantum_vault'];
test('specialized buildings select six unique 4:3 illustrations by their live definition IDs', () => {
  const contents = new Set();
  for (const id of SPECIALIZED) {
    const building = BUILDINGS.find(b => b.id === id);
    assert.ok(building, id);
    const filename = id + '_illustration.svg';
    assert.equal(buildingCardArt(building), './src/assets/buildings/' + filename);
    const art = readFileSync(ASSET_DIR + '/' + filename, 'utf8');
    assert.match(art, /viewBox="0 0 1024 768"/);
    assert.match(art, /<svg[\s>]/);
    assert.ok(!contents.has(art), id + ' reused identical artwork');
    contents.add(art);
  }
  assert.equal(contents.size, 6);
  for (const id of ['nuclear_plant', 'power_grid', 'harbor']) {
    const path = buildingCardArt(BUILDINGS.find(b => b.id === id));
    assert.ok(!SPECIALIZED.some(s => path.endsWith(s + '_illustration.svg')), id);
  }
});
