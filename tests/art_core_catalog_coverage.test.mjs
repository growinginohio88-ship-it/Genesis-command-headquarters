import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { PORTRAIT_MANIFEST } from '../honor-of-empires/web/src/data/portrait_manifest.js';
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

test('painted Great People catalog has real unique files and all era/culture/presentation pools', () => {
  assert.ok(PORTRAIT_MANIFEST.length >= 1734, 'painted library must not shrink from integrated baseline');
  const ids=new Set(), files=new Set(), pools=new Set();
  for (const row of PORTRAIT_MANIFEST) {
    assert.ok(!ids.has(row.id), 'duplicate portrait ID '+row.id); ids.add(row.id);
    assert.ok(!files.has(row.file), 'duplicate portrait file '+row.file); files.add(row.file);
    const data=readFileSync(`${ROOT}/great_people/${row.file}`);
    assert.equal(data.length,row.bytes,row.file);
    assert.equal(createHash('sha256').update(data).digest('hex'),row.sha256,row.file);
    assert.equal(data.toString('ascii',8,12),'WEBP',row.file);
    if(!row.named)pools.add([row.era,row.culture,row.presentation].join('|'));
  }
  for(const era of ERAS)for(const group of PEOPLE)for(const presentation of ['male','female'])
    assert.ok(pools.has([era,group,presentation].join('|')), 'missing painted pool '+[era,group,presentation]);
});

test('all legacy unit and ship images remain referenced by the art resolver; the retired map ships stay in Git but out of the package', () => {
  const resolver = readFileSync('honor-of-empires/web/src/ui/art.js', 'utf8');
  for (const category of ['units', 'ships']) {
    const files = readdirSync(`${ROOT}/${category}`).filter(file => file.endsWith('.webp'));
    for (const file of files) {
      assert.ok(resolver.includes(`${category}/${file}`), `unreferenced legacy ${category} art: ${file}`);
    }
  }
  const mapShips = readdirSync(`${ROOT}/map_ships`).filter(file => file.endsWith('.png'));
  assert.equal(mapShips.length, 6);
  const packaging = readFileSync('honor-of-empires/native/tools/prepare_www.mjs', 'utf8');
  assert.match(packaging, /map_ships/, 'the package leaves them out');
  for (const file of mapShips) {
    assert.ok(existsSync(`${ROOT}/map_ships/${file}`));
  }
});
