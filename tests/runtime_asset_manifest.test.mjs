import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';

import { ATLAS } from '../honor-of-empires/web/src/ui/map_atlas.js';
import { ERA_SHEET } from '../honor-of-empires/web/src/ui/map_sprites.js';
import { MENU_TRACK, PLAYLISTS } from '../honor-of-empires/web/src/ui/music.js';
import { eventStillSrc } from '../honor-of-empires/web/src/ui/event_art.js';
import { EVENT_BY_ID } from '../honor-of-empires/web/src/data/events.js';
import { TECH_ICON_PATH_BY_ID, ANCIENT_FLAG_PATH_BY_ROSTER_ID } from '../honor-of-empires/web/src/data/art_asset_paths.js';

const WEB = 'honor-of-empires/web';
const ASSETS = `${WEB}/src/assets`;
const LEGACY_CULTURE_SPRITE_FAMILIES = [
  'sub_saharan', 'south_asian', 'slavic', 'steppe',
  'austronesian_pacific', 'first_nations', 'circumpolar', 'andean',
];
const CINEMATICS = [
  'era_advance.mp4', 'heroic_victory.mp4', 'orbital_strike.mp4',
  'peace_treaty.mp4', 'victory_exodus.mp4', 'war_declared.mp4', 'wonder_built.mp4',
];
const LOCAL_FONTS = [
  'Cardo-Bold.woff', 'CrimsonText-Italic.woff',
  'CrimsonText-Regular.woff', 'CrimsonText-SemiBold.woff',
];

function requireFile(path, minBytes = 1) {
  assert.equal(existsSync(path), true, `missing runtime asset: ${path}`);
  assert.ok(statSync(path).size >= minBytes, `runtime asset is unexpectedly small: ${path}`);
  return readFileSync(path);
}
function requireWebp(path) {
  const bytes = requireFile(path, 1000);
  assert.equal(bytes.toString('ascii', 0, 4), 'RIFF', `invalid WebP RIFF header: ${path}`);
  assert.equal(bytes.toString('ascii', 8, 12), 'WEBP', `invalid WebP signature: ${path}`);
}
function requirePng(path) {
  const bytes = requireFile(path, 1000);
  assert.equal(bytes.toString('hex', 0, 8), '89504e470d0a1a0a', `invalid PNG signature: ${path}`);
  return bytes;
}

test('every declared map atlas sheet exists as a valid local WebP', () => {
  const sheets = Object.keys(ATLAS);
  assert.ok(sheets.length >= 17, 'expected the full map atlas sheet registry');
  assert.equal(new Set(sheets).size, sheets.length, 'map atlas sheet IDs must be unique');
  for (const sheet of sheets) requireWebp(`${ASSETS}/map_sprites/${sheet}.webp`);
});

test('legacy regional map-sprite files remain intact while normal cities use the six foundational peoples', () => {
  assert.equal(new Set(LEGACY_CULTURE_SPRITE_FAMILIES).size, LEGACY_CULTURE_SPRITE_FAMILIES.length);
  for (const culture of LEGACY_CULTURE_SPRITE_FAMILIES) {
    const dir = `${ASSETS}/map_sprites/cultures/${culture}`;
    const files = readdirSync(dir).filter(file => file.endsWith('.webp'));
    assert.ok(files.length > 0, `missing legacy map-sprite family: ${culture}`);
    for (const file of files) requireWebp(`${dir}/${file}`);
  }
});

test('every historical and chain event resolves to a valid local still', () => {
  // The event trees and the canals came with ART-WO-031 (see tests/art_wo_031.test.mjs).
  const ids = Object.keys(EVENT_BY_ID).filter(id => !EVENT_BY_ID[id].tree && !EVENT_BY_ID[id].canal && !EVENT_BY_ID[id].friction);
  assert.equal(ids.length, 63);
  assert.equal(ids.filter(id => id.startsWith('chain_')).length, 11);
  assert.equal(new Set(ids).size, ids.length);
  const paths = ids.map(id => eventStillSrc(id, EVENT_BY_ID[id].era));
  assert.equal(new Set(paths).size, 63, 'each event must have dedicated artwork');
  for (const id of ids) {
    assert.equal(eventStillSrc(id, EVENT_BY_ID[id].era), `./src/assets/events/${id}.webp`);
    requireWebp(`${ASSETS}/events/${id}.webp`);
  }
});

test('all menu and era playlist music references resolve to local WebM files', () => {
  const files = new Set([MENU_TRACK.file]);
  for (const era of Object.values(PLAYLISTS)) {
    for (const mood of ['peace', 'war']) {
      for (const track of era[mood] || []) files.add(track.file);
    }
  }
  assert.equal(files.size, 25, 'CEO-approved curated title theme and 24 campaign tracks');
  for (const era of Object.values(PLAYLISTS)) for (const mood of ['peace','war']) assert.ok(era[mood].length >= 3, 'each era and mood needs a complete curated playlist');
  for (const file of files) requireFile(`${WEB}/src/audio/${file}`, 1000);
});

test('all registered cinematic videos and local UI fonts exist', () => {
  for (const file of CINEMATICS) {
    const path = `${ASSETS}/cinematics/${file}`;
    const bytes = requireFile(path, 1000);
    assert.equal(bytes.toString('ascii', 4, 8), 'ftyp', `invalid MP4 container: ${path}`);
  }
  for (const file of LOCAL_FONTS) {
    const path = `${WEB}/src/fonts/${file}`;
    const bytes = requireFile(path, 1000);
    assert.equal(bytes.toString('ascii', 0, 4), 'wOFF', `invalid WOFF font: ${path}`);
  }
});

test('all 48 RTK13 army formations resolve to valid 128x128 PNGs', () => {
  const eras = ['ancient', 'bronze', 'iron', 'medieval', 'renaissance', 'industrial', 'modern', 'future'];
  const sides = ['friendly', 'enemy'];
  const sizes = ['small', 'medium', 'large'];
  let count = 0;
  for (const era of eras) for (const side of sides) for (const size of sizes) {
    const path = `${ASSETS}/map_armies/${side}_${era}_${size}.png`;
    const bytes = requirePng(path);
    assert.equal(bytes.readUInt32BE(16), 128, `incorrect width: ${path}`);
    assert.equal(bytes.readUInt32BE(20), 128, `incorrect height: ${path}`);
    count++;
  }
  assert.equal(count, 48);
});

const PHASE1_MANIFEST = 'projects/HONOR_OF_EMPIRES/Production/manifests/PHASE1_RUNTIME_ASSET_MANIFEST.json';

test('staged Phase 1 technology, heraldry and six-people city payload matches its manifest', {
  skip: !existsSync(PHASE1_MANIFEST),
}, () => {
  const manifest = JSON.parse(readFileSync(PHASE1_MANIFEST, 'utf8'));
  const rows = manifest.runtime_assets || [];
  assert.equal(manifest.asset_count, 538);
  assert.equal(rows.length, 538);
  assert.equal(new Set(rows.map(row => row.asset_id)).size, 538, 'asset IDs must be unique');
  assert.equal(new Set(rows.map(row => row.runtime_path)).size, 538, 'runtime paths must be unique');
  assert.equal(new Set(rows.map(row => row.sha256)).size, 538, 'approved artwork must not contain duplicate file content');
  const stagedPaths = new Set(rows.map(row => row.runtime_path));
  // eight icons came later, with ART-WO-033, and have to be real files of their own
  const later = new Set(['COLONY_CHARTERS', 'DROP_DENIAL', 'DROP_DOCTRINE', 'EARTH_ACCORD', 'GLOBAL_LIFT', 'JUMP_PACKS', 'SHIELD_BREAKING', 'VOID_BOARDING'].map(id => `tech/icons/future/HOE_ICON_TECH_${id}_01.webp`));
  for (const path of Object.values(TECH_ICON_PATH_BY_ID)) {
    const file = `honor-of-empires/web/src/assets/${path}`;
    assert.ok(later.has(path) ? existsSync(file) && !stagedPaths.has(file) : stagedPaths.has(file), `missing technology mapping: ${path}`);
  }
  for (const path of Object.values(ANCIENT_FLAG_PATH_BY_ROSTER_ID)) {
    assert.ok(stagedPaths.has(`honor-of-empires/web/src/assets/${path}`), `missing Ancient flag mapping: ${path}`);
  }
  const counts = rows.reduce((out, row) => {
    out[row.work_order] = (out[row.work_order] || 0) + 1;
    return out;
  }, {});
  assert.deepEqual(counts, { 'ART-WO-009': 334, 'ART-WO-010': 60, 'ART-WO-018': 144 });
  // the painted shields of that delivery were drawn nowhere and left the game on 2 January 2027 (Git keeps them)
  const inGame = rows.filter(row => !row.runtime_path.includes('/assets/emblems/'));
  assert.equal(inGame.length, 508);
  for (const row of inGame) {
    assert.ok(row.runtime_path.startsWith('honor-of-empires/web/src/assets/'), row.runtime_path);
    const bytes = requireFile(row.runtime_path, 1000);
    assert.equal(bytes.length, row.bytes, `byte count mismatch: ${row.runtime_path}`);
    assert.equal(createHash('sha256').update(bytes).digest('hex'), row.sha256, `SHA-256 mismatch: ${row.runtime_path}`);
    if (row.format === 'webp') {
      assert.equal(bytes.toString('ascii', 0, 4), 'RIFF', row.runtime_path);
      assert.equal(bytes.toString('ascii', 8, 12), 'WEBP', row.runtime_path);
    } else if (row.format === 'png') {
      assert.equal(bytes.toString('hex', 0, 8), '89504e470d0a1a0a', row.runtime_path);
    } else {
      assert.fail(`unexpected runtime format: ${row.format}`);
    }
  }
});
