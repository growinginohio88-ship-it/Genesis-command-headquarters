import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

const ROOT = 'honor-of-empires/web/src/assets/map_armies';
const ERAS = ['ancient', 'bronze', 'iron', 'medieval', 'renaissance', 'industrial', 'modern', 'future'];
const SIDES = ['friendly', 'enemy'];
const SIZES = ['small', 'medium', 'large'];

test('all 48 WO-014 RTK13 formations exist for eight eras, two sides and three sizes', () => {
  let count = 0;
  for (const era of ERAS) {
    for (const side of SIDES) {
      for (const size of SIZES) {
        const path = `${ROOT}/${side}_${era}_${size}.png`;
        assert.ok(existsSync(path), `missing army formation: ${path}`);
        const bytes = readFileSync(path);
        assert.equal(bytes.toString('hex', 0, 8), '89504e470d0a1a0a', `invalid PNG: ${path}`);
        count++;
      }
    }
  }
  assert.equal(count, 48);
});

test('legacy army fallback assets remain available during RTK13 image loading and for unsupported eras', () => {
  for (const side of SIDES) {
    for (const era of ['ancient', 'classical', 'medieval', 'renaissance', 'industrial', 'future']) {
      const path = `${ROOT}/${side}_${era}.png`;
      assert.ok(existsSync(path), `missing legacy fallback: ${path}`);
    }
  }
});
