import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildingCardArt } from '../honor-of-empires/web/src/ui/art.js';

// These seven buildings once showed a flat glyph, then a vector illustration. Phase 10.2 delivered paintings under
// the original names, and those are the approved art now.
const BUILDINGS = ['armory', 'media_network', 'power_grid', 'proving_grounds', 'stock_exchange', 'war_college', 'war_foundry'];
const bytesOf = path => readFileSync(new URL(path.replace('./src/assets/', '../honor-of-empires/web/src/assets/'), import.meta.url));

test('all seven former placeholder buildings resolve to their painted card', () => {
  for (const id of BUILDINGS) assert.equal(buildingCardArt({ id, name: id }), `./src/assets/buildings/${id}.webp`);
});

test('the painted cards are full pictures, not the small flat glyphs they replaced', () => {
  const seen = new Set();
  for (const id of BUILDINGS) {
    const bytes = bytesOf(buildingCardArt({ id, name: id }));
    assert.equal(bytes.toString('latin1', 0, 4) + bytes.toString('latin1', 8, 12), 'RIFFWEBP', `${id} must be a WebP`);
    assert.ok(bytes.length > 60000, `${id} must be a painting (${bytes.length} bytes)`);
    seen.add(bytes.toString('base64', 0, 3000));
  }
  assert.equal(seen.size, BUILDINGS.length, 'each building has its own painting');
});
