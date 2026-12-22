import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { EVENT_BY_ID } from '../honor-of-empires/web/src/data/events.js';
import { eventStillSrc } from '../honor-of-empires/web/src/ui/event_art.js';

const root = 'honor-of-empires/web/src/assets';
const armyEras = ['ancient', 'bronze', 'iron', 'medieval', 'renaissance', 'industrial', 'modern', 'future'];
const sides = ['friendly', 'enemy'];
const sizes = ['small', 'medium', 'large'];

test('all 55 historical and chain event IDs resolve to valid local WebP artwork', () => {
  // Branching event trees use era banners until illustrated (see tests/event_trees.test.mjs).
  // The four canal events name a picture the game already has.
  const borrowed = Object.values(EVENT_BY_ID).filter(e => e.art);
  assert.deepEqual(borrowed.map(e => e.id).sort(), ['canal_panama_dig', 'canal_panama_open', 'canal_suez_dig', 'canal_suez_open']);
  for (const e of borrowed) assert.equal(existsSync(`${root.replace('/src/assets', '')}/${eventStillSrc(e.id, e.era).replace(/^\.\//, '')}`), true, `missing picture: ${e.id}`);
  const ids = Object.keys(EVENT_BY_ID).filter(id => !EVENT_BY_ID[id].tree && !EVENT_BY_ID[id].art);
  assert.equal(ids.length, 55);
  assert.equal(ids.filter(id => id.startsWith('chain_')).length, 11);
  const chainHashes = new Set();
  for (const id of ids) {
    const resolved = eventStillSrc(id, EVENT_BY_ID[id].era);
    assert.equal(resolved, `./src/assets/events/${id}.webp`, `dedicated illustration required: ${id}`);
    const expected = `${root}/events/${id}.webp`;
    assert.match(resolved, /\/events\/[a-z_]+\.webp$/, id);
    assert.equal(existsSync(expected), true, `missing event still: ${expected}`);
    const bytes = readFileSync(expected);
    assert.equal(bytes.toString('ascii', 0, 4), 'RIFF', `invalid WebP container: ${expected}`);
    assert.equal(bytes.toString('ascii', 8, 12), 'WEBP', `invalid WebP signature: ${expected}`);
    assert.ok(statSync(expected).size > 1000, `unexpectedly small event still: ${expected}`);
    if (id.startsWith('chain_')) {
      assert.ok(bytes.length < 150000, `WO-028 size budget: ${id}`);
      const hash = createHash('sha256').update(bytes).digest('hex');
      assert.ok(!chainHashes.has(hash), `duplicate chain artwork: ${id}`);
      chainHashes.add(hash);
    }
  }
  assert.equal(chainHashes.size, 11);
  const fallback = eventStillSrc('future_unregistered_event', 'modern');
  assert.ok(fallback, 'unknown event must return a non-empty fallback');
  assert.equal(fallback.includes('/events/'), false, 'unknown event must not point at a missing event still');
});

test('all 48 RTK13 army formations exist as 128x128 PNGs', () => {
  let count = 0;
  for (const era of armyEras) for (const side of sides) for (const size of sizes) {
    const path = `${root}/map_armies/${side}_${era}_${size}.png`;
    assert.equal(existsSync(path), true, `missing RTK13 army sprite: ${path}`);
    const bytes = readFileSync(path);
    assert.equal(bytes.toString('hex', 0, 8), '89504e470d0a1a0a', `invalid PNG signature: ${path}`);
    assert.equal(bytes.readUInt32BE(16), 128, `incorrect width: ${path}`);
    assert.equal(bytes.readUInt32BE(20), 128, `incorrect height: ${path}`);
    count++;
  }
  assert.equal(count, 48);
});
