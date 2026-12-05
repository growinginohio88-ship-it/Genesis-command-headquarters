import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { WONDERS } from '../honor-of-empires/web/src/data/wonders.js';
import { eraBannerArt, wonderArt } from '../honor-of-empires/web/src/ui/art.js';

const ROOT = 'honor-of-empires/web/src/assets';
const ERAS = ['ancient', 'bronze', 'iron', 'medieval', 'renaissance', 'industrial', 'modern', 'future'];
const PEOPLE = ['woodland', 'mountain', 'plains', 'coastal', 'desert', 'arctic'];
const LEGACY_PORTRAITS = ['desert_queen.webp', 'jarl.webp', 'khan.webp', 'pharaoh.webp', 'samurai.webp'];

test('all 24 World Wonder definitions have a matching visible wonder image', () => {
  assert.equal(WONDERS.length, 24);
  for (const wonder of WONDERS) {
    const src = wonderArt(wonder);
    assert.equal(src, `./src/assets/wonders/${wonder.id}.webp`);
    assert.ok(existsSync(`honor-of-empires/web/${src.replace(/^\.\//, '')}`), `missing wonder art: ${wonder.id}`);
  }
});

test('all eight era banners resolve to existing artwork', () => {
  for (const era of ERAS) {
    const src = eraBannerArt(era);
    assert.ok(existsSync(`honor-of-empires/web/${src.replace(/^\.\//, '')}`), `missing era banner: ${era}`);
  }
});

test('all 32 legacy technology plates are referenced by the technology art resolver', () => {
  const resolver = readFileSync('honor-of-empires/web/src/ui/art.js', 'utf8');
  const files = readdirSync(`${ROOT}/tech`).filter(file => file.endsWith('.webp'));
  assert.equal(files.length, 32);
  for (const file of files) {
    assert.ok(resolver.includes(`tech/${file}`), `unreferenced legacy technology plate: ${file}`);
    assert.ok(existsSync(`${ROOT}/tech/${file}`));
  }
});

test('the portrait catalog includes 102 forge faces, 16 historical portraits and five retained legacy files', () => {
  const forge = readFileSync('honor-of-empires/web/src/ui/portrait_forge.js', 'utf8');
  assert.ok(forge.includes('./src/assets/portraits/${group}_${pad}.webp'));
  const files = readdirSync(`${ROOT}/portraits`).filter(file => file.endsWith('.webp')).sort();
  const expected = PEOPLE.flatMap(group => [...Array.from({ length: 16 }, (_, i) => `${group}_${String(i + 1).padStart(2, '0')}.webp`), `wo002_${group}.webp`]);
  for (const file of expected) assert.ok(files.includes(file), `missing active portrait: ${file}`);
  const historical = files.filter(file => /^gp\d{2}_.*_512x683\.webp$/.test(file));
  assert.equal(historical.length, 16);
  for (const file of historical) assert.ok(forge.includes(file), `unused historical portrait: ${file}`);
  const unassigned = files.filter(file => !expected.includes(file) && !historical.includes(file));
  assert.deepEqual(unassigned, LEGACY_PORTRAITS);
});

test('all legacy unit, ship and map-ship images remain referenced by the art resolver', () => {
  const resolver = readFileSync('honor-of-empires/web/src/ui/art.js', 'utf8');
  for (const category of ['units', 'ships']) {
    const files = readdirSync(`${ROOT}/${category}`).filter(file => file.endsWith('.webp'));
    for (const file of files) {
      assert.ok(resolver.includes(`${category}/${file}`), `unreferenced legacy ${category} art: ${file}`);
    }
  }
  const mapShips = readdirSync(`${ROOT}/map_ships`).filter(file => file.endsWith('.png'));
  assert.equal(mapShips.length, 6);
  for (const file of mapShips) {
    assert.ok(resolver.includes(`map_ships/${file}`), `unreferenced map ship: ${file}`);
    assert.ok(existsSync(`${ROOT}/map_ships/${file}`));
  }
});
