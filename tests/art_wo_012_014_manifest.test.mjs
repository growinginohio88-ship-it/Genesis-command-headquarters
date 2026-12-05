import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { EVENT_BY_ID } from '../honor-of-empires/web/src/data/events.js';
import { eventStillSrc } from '../honor-of-empires/web/src/ui/event_art.js';

const root = 'honor-of-empires/web/src/assets';
const armyEras = ['ancient', 'bronze', 'iron', 'medieval', 'renaissance', 'industrial', 'modern', 'future'];
const sides = ['friendly', 'enemy'];
const sizes = ['small', 'medium', 'large'];

test('all 55 historical and chain event IDs resolve to valid local WebP artwork', () => {
  const ids = Object.keys(EVENT_BY_ID);
  assert.equal(ids.length, 55);
  for (const id of ids) {
    const resolved = eventStillSrc(id, EVENT_BY_ID[id].era);
    const expected = `${root}/events/${resolved.split('/').at(-1)}`;
    assert.match(resolved, /\/events\/[a-z_]+\.webp$/, id);
    assert.equal(existsSync(expected), true, `missing event still: ${expected}`);
    const bytes = readFileSync(expected);
    assert.equal(bytes.toString('ascii', 0, 4), 'RIFF', `invalid WebP container: ${expected}`);
    assert.equal(bytes.toString('ascii', 8, 12), 'WEBP', `invalid WebP signature: ${expected}`);
    assert.ok(statSync(expected).size > 1000, `unexpectedly small event still: ${expected}`);
  }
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
