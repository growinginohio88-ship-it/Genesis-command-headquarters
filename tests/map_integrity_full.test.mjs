/** P0 map-integrity regression — Local, pinned 814-territory map suite. No network access. */
import { strict as assert } from 'node:assert';
import { createHash } from 'node:crypto';
import { TERRITORIES, MAP_WIDTH, MAP_HEIGHT } from '../honor-of-empires/web/src/data/map_data.js';
import { SEA_ZONES, TERRITORY_ZONES } from '../honor-of-empires/web/src/data/sea_zones.js';

const EXPECTED_TERRITORIES = 814;
const EXPECTED_ID_SHA256 = 'adc38190c0b407ca44a2c8c9f778a08f04d4ec147d010003fadbdc24f57dcbe5';
// HOE-MAP-BETA-01 (Dec 2026): geometry re-frozen after the approved map correction (tools/map_geometry_repair.py); ids unchanged.
// 2026-12-22: re-frozen again after the CEO approved 28 redrawn borders and seven new US states (tools/map_border_redraw.py). No old id changed meaning.
const EXPECTED_GEOMETRY_SHA256 = 'c34c726de033da83b25eded28cc044bfbd1c605bf13a58835d80054204b71c37';
const byId = new Map(TERRITORIES.map(t => [t.id, t]));
const zoneById = new Map(SEA_ZONES.map(z => [z.id, z]));
let passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); console.log('  PASS  ' + name); passed++; }
  catch (e) { console.error('  FAIL  ' + name + '\n         ' + (e.stack || e.message)); failed++; }
}
function sha(text) { return createHash('sha256').update(text).digest('hex'); }
function polygonArea(path, id) {
  const tokens = path.match(/[MLZ]|-?(?:\d+(?:\.\d*)?|\.\d+)/g) || [];
  const residue = path.replace(/[MLZ]|-?(?:\d+(?:\.\d*)?|\.\d+)/g, '').replace(/[\s,]/g, '');
  assert.equal(residue, '', 'Unparsed SVG path characters on ' + id);
  assert.ok(tokens.length >= 7 && tokens[0] === 'M', 'Invalid SVG path start on ' + id);
  let points = [], totalArea = 0, i = 0;
  while (i < tokens.length) {
    const command = tokens[i++];
    if (command === 'Z') {
      assert.ok(points.length >= 3, 'Degenerate path ring on ' + id);
      let area = 0;
      for (let p = 0; p < points.length; p++) {
        const a = points[p], b = points[(p + 1) % points.length];
        area += a[0] * b[1] - b[0] * a[1];
      }
      totalArea += Math.abs(area) / 2;
      points = [];
      continue;
    }
    assert.ok(command === 'M' || command === 'L', 'Unsupported SVG command ' + command + ' on ' + id);
    assert.ok(i + 1 < tokens.length && !['M','L','Z'].includes(tokens[i]) && !['M','L','Z'].includes(tokens[i+1]), 'Missing coordinate pair on ' + id);
    const x = Number(tokens[i++]), y = Number(tokens[i++]);
    assert.ok(Number.isFinite(x) && Number.isFinite(y), 'Non-finite coordinate on ' + id);
    assert.ok(x >= -0.5 && x <= MAP_WIDTH + 0.5 && y >= -0.5 && y <= MAP_HEIGHT + 0.5, 'Out-of-bounds geometry on ' + id);
    if (command === 'M' && points.length) {
      assert.ok(points.length >= 3, 'Degenerate open ring before move on ' + id);
      points = [];
    }
    points.push([x,y]);
  }
  assert.equal(points.length, 0, 'Unclosed SVG path ring on ' + id);
  assert.ok(totalArea > 0, 'Zero-area geometry on ' + id);
}
console.log('=== CODE-WO-019 Local Frozen Map Integrity ===\n');

test('Exactly 814 canonical territories and unique non-empty IDs', () => {
  assert.equal(TERRITORIES.length, EXPECTED_TERRITORIES);
  assert.equal(byId.size, EXPECTED_TERRITORIES);
  for (const t of TERRITORIES) assert.ok(typeof t.id === 'string' && t.id.length > 0);
});
test('Canonical territory IDs match the pinned baseline digest', () => {
  const sorted = [...TERRITORIES].sort((a,b) => a.id.localeCompare(b.id));
  assert.equal(sha(sorted.map(t => t.id).join('\n')), EXPECTED_ID_SHA256);
});
test('All 814 SVG geometries parse, close, have area, and remain in map bounds', () => {
  assert.ok(Number.isFinite(MAP_WIDTH) && MAP_WIDTH > 0);
  assert.ok(Number.isFinite(MAP_HEIGHT) && MAP_HEIGHT > 0);
  for (const t of TERRITORIES) polygonArea(t.d, t.id);
});
test('All territory geometries match the frozen geometry digest', () => {
  const sorted = [...TERRITORIES].sort((a,b) => a.id.localeCompare(b.id));
  assert.equal(sha(sorted.map(t => t.id + '\0' + t.d).join('\n')), EXPECTED_GEOMETRY_SHA256);
});
test('Land adjacency has no dangling IDs, self-loops, or asymmetric edges', () => {
  for (const t of TERRITORIES) {
    assert.ok(Array.isArray(t.adj), 'Missing adjacency array on ' + t.id);
    assert.ok(!t.adj.includes(t.id), 'Self-loop on ' + t.id);
    for (const n of t.adj) {
      assert.ok(byId.has(n), 'Dangling land adjacency ' + t.id + '->' + n);
      assert.ok(byId.get(n).adj.includes(t.id), 'Asymmetric land adjacency ' + t.id + '->' + n);
    }
  }
});
test('Cross-sea territory links resolve and are reciprocal', () => {
  for (const t of TERRITORIES) {
    assert.ok(Array.isArray(t.sea), 'Missing sea adjacency array on ' + t.id);
    for (const n of t.sea) {
      assert.ok(byId.has(n), 'Dangling sea-crossing territory ' + t.id + '->' + n);
      assert.ok(byId.get(n).sea.includes(t.id), 'Asymmetric sea-crossing link ' + t.id + '->' + n);
    }
  }
});
test('Sea-zone IDs, neighbours, land links, and territory-zone index all resolve', () => {
  assert.equal(SEA_ZONES.length, 263); // HOE-MAP-BETA-01 split 32 oversized coastal zones into 97 named seas
  assert.equal(zoneById.size, SEA_ZONES.length);
  for (const z of SEA_ZONES) {
    assert.ok(typeof z.id === 'string' && z.id.length > 0);
    assert.ok(Array.isArray(z.nb) && Array.isArray(z.land));
    for (const n of z.nb) {
      assert.ok(zoneById.has(n), 'Dangling sea-zone neighbour ' + z.id + '->' + n);
      assert.ok(zoneById.get(n).nb.includes(z.id), 'Asymmetric sea-zone edge ' + z.id + '->' + n);
    }
    for (const tid of z.land) {
      assert.ok(byId.has(tid), 'Dangling sea-zone land reference ' + z.id + '->' + tid);
      assert.ok((TERRITORY_ZONES[tid] || []).includes(z.id), 'Missing reverse territory-zone link ' + tid + '->' + z.id);
    }
  }
  for (const [tid,zones] of Object.entries(TERRITORY_ZONES)) {
    assert.ok(byId.has(tid), 'Territory-zone index has unknown territory ' + tid);
    assert.ok(Array.isArray(zones));
    for (const zid of zones) assert.ok(zoneById.has(zid), 'Territory ' + tid + ' references unknown sea zone ' + zid);
  }
});
test('Every territory has recognized terrain and in-bounds label coordinates', () => {
  const terrain = new Set(['plains','mountains','woodland','desert','arctic','jungle']);
  for (const t of TERRITORIES) {
    assert.ok(terrain.has(t.terrain), 'Unknown terrain on ' + t.id + ': ' + t.terrain);
    assert.ok(Number.isFinite(t.lx) && t.lx >= 0 && t.lx <= MAP_WIDTH, 'Invalid lx on ' + t.id);
    assert.ok(Number.isFinite(t.ly) && t.ly >= 0 && t.ly <= MAP_HEIGHT, 'Invalid ly on ' + t.id);
  }
});
console.log('\n' + passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);
