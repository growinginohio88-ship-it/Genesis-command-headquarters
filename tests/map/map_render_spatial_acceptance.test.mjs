import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { MAP } from '../../honor-of-empires/web/src/sim/world.js';
import { geometry, visibleGeometry } from '../../honor-of-empires/web/src/ui/map_view.js';

test('map renderer geometry remains aligned with the frozen 807-territory source', () => {
  assert.equal(geometry.list.length, 807);
  assert.equal(geometry.byId.size, 807);
  assert.equal(new Set(geometry.list.map(g => g.id)).size, 807);
  assert.equal(new Set(MAP.ids).size, 807);
  for (const id of MAP.ids) assert.ok(geometry.byId.has(id), `renderer geometry missing territory ${id}`);
});

test('viewport spatial query returns exactly the same visible territories in canonical draw order', () => {
  const boxes = [
    [-100, 2200, -100, 700],
    [0, 360, 0, 240],
    [500, 900, 120, 440],
    [1200, 1700, 80, 360],
    [180, 520, 260, 520],
    [850, 1100, 180, 360],
  ];
  for (const [x0, x1, y0, y1] of boxes) {
    const expected = geometry.list.filter(g => g.x1 >= x0 && g.x0 <= x1 && g.y1 >= y0 && g.y0 <= y1);
    const actual = visibleGeometry(x0, x1, y0, y1);
    assert.deepEqual(actual.map(g => g.id), expected.map(g => g.id));
    assert.equal(new Set(actual.map(g => g.id)).size, actual.length);
  }
});

test('every territory bounding box is indexed in every spatial cell it overlaps', () => {
  const { grid, CELL } = geometry;
  for (const g of geometry.list) {
    for (let cx = Math.floor(g.x0 / CELL); cx <= Math.floor(g.x1 / CELL); cx++) {
      for (let cy = Math.floor(g.y0 / CELL); cy <= Math.floor(g.y1 / CELL); cy++) {
        assert.ok(grid.get(cx * 1000 + cy)?.includes(g), `spatial grid misses territory ${g.id}`);
      }
    }
  }
});

test('static maps do not retain an unconditional requestAnimationFrame loop', () => {
  const source = readFileSync(resolve(process.cwd(), 'honor-of-empires/web/src/ui/map_view.js'), 'utf8');
  assert.match(source, /scheduleFrame\(\)/);
  assert.match(source, /invalidate\(\)/);
  assert.doesNotMatch(source, /requestAnimationFrame\(loop\)/);
});
