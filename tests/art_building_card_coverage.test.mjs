import { ART_ON_ORDER } from '../honor-of-empires/web/src/data/art_on_order.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync } from 'node:fs';
import { BUILDINGS } from '../honor-of-empires/web/src/data/rules.js';
import { buildingCardArt } from '../honor-of-empires/web/src/ui/art.js';

const ASSET_DIR = 'honor-of-empires/web/src/assets/buildings';
// Phase 10.2 delivered dedicated painted replacements for these former placeholders.
const PAINTED_REPLACEMENTS = ['armory','media_network','power_grid','proving_grounds','stock_exchange','war_college','war_foundry'];
const EXPECTED_UNASSIGNED = ['rail_depot.webp','barracks.webp'];

test('all active building definitions resolve to an existing building-card image', () => {
  assert.equal(BUILDINGS.length, 84); // the five Future buildings of ART-WO-033 came last
  const used = new Set();
  for (const building of BUILDINGS) {
    const path = buildingCardArt(building);
    assert.ok(path.startsWith('./src/assets/buildings/'), `${building.id} resolved outside the building-art directory`);
    const file = path.split('/').pop();
    assert.ok(existsSync(`${ASSET_DIR}/${file}`), `${building.id} resolves to missing art: ${file}`);
    if (!ART_ON_ORDER.buildings[building.id]) used.add(file);
  }
  assert.equal(used.size, BUILDINGS.length - Object.keys(ART_ON_ORDER.buildings).length, 'every building must have distinct art');
});

test('approved painted replacements are active; remaining legacy building files are not selected', () => {
  for(const id of PAINTED_REPLACEMENTS){
    const building=BUILDINGS.find(b=>b.id===id);
    assert.ok(building,'missing active building '+id);
    assert.equal(buildingCardArt(building),'./src/assets/buildings/'+id+'.webp');
    assert.ok(existsSync(ASSET_DIR+'/'+id+'.webp'),'missing painted card '+id);
  }
  const available = readdirSync(ASSET_DIR).filter(file => file.endsWith('.webp')).sort();
  const used = new Set(BUILDINGS.map(building => buildingCardArt(building).split('/').pop()));
  const unassigned = available.filter(file => !used.has(file)).sort();
  for (const file of EXPECTED_UNASSIGNED) assert.ok(unassigned.includes(file), `${file} should remain preserved but unused`);
});

test('MC-12 military facilities reuse the existing dedicated artwork',()=>{for(const [id,file] of [['airfield','airfield.webp'],['naval_dockyard','shipyard.webp']])assert.equal(buildingCardArt(BUILDINGS.find(b=>b.id===id)).split('/').pop(),file);});
