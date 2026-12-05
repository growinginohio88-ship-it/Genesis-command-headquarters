import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import {
  ERA_SHEET,
  artCulture,
  expansionSpritePath,
  foundationalArmyStackSpritePath,
  foundationalCitySpritePath,
} from '../honor-of-empires/web/src/ui/map_sprites.js';

const ROOT = 'honor-of-empires/web/src/assets/map_sprites/cultures';
const FOUNDATIONAL = ['woodland', 'mountain', 'plains', 'coastal', 'desert', 'arctic'];
const EXPANSION = ['sub_saharan', 'south_asian', 'slavic', 'steppe', 'austronesian_pacific', 'first_nations', 'circumpolar', 'andean'];
const ERAS = ['ancient', 'bronze', 'iron', 'medieval', 'renaissance', 'industrial', 'modern', 'future'];

function requireWebp(path) {
  assert.ok(existsSync(path), `missing D14 runtime asset: ${path}`);
  const bytes = readFileSync(path);
  assert.ok(bytes.length > 1000, `D14 runtime asset unexpectedly small: ${path}`);
  assert.equal(bytes.toString('ascii', 0, 4), 'RIFF', `invalid WebP RIFF header: ${path}`);
  assert.equal(bytes.toString('ascii', 8, 12), 'WEBP', `invalid WebP signature: ${path}`);
}

test('all six foundational peoples have direct per-people army-stack fallback art', () => {
  for (const culture of FOUNDATIONAL) {
    const expected = `./src/assets/map_sprites/cultures/${culture}/army_stack.webp`;
    assert.equal(foundationalArmyStackSpritePath(culture), expected);
    requireWebp(`honor-of-empires/web/${expected.replace(/^\.\//, '')}`);
  }
  assert.equal(foundationalArmyStackSpritePath('unknown'), null);
});

test('all eight expansion peoples have direct battle-clash and airfield/starport art', () => {
  for (const culture of EXPANSION) {
    const battle = expansionSpritePath('exp_06_damage_siege', culture, 'battle_clash');
    const facility = expansionSpritePath('exp_07_strategic_hubs', culture, 'airfield_starport');
    assert.equal(battle, `./src/assets/map_sprites/cultures/${culture}/improvement_battle_clash.webp`);
    assert.equal(facility, `./src/assets/map_sprites/cultures/${culture}/improvement_airfield_starport.webp`);
    requireWebp(`honor-of-empires/web/${battle.replace(/^\.\//, '')}`);
    requireWebp(`honor-of-empires/web/${facility.replace(/^\.\//, '')}`);
  }
  assert.equal(expansionSpritePath('era_06_industrial_ww2', 'woodland', 'battle_clash'), null);
  assert.equal(expansionSpritePath('era_06_industrial_ww2', 'riverland', 'unmapped_type'), null);
});

test('six foundational peoples retain the complete eight-era three-tier city path matrix', () => {
  let count = 0;
  for (const culture of FOUNDATIONAL) {
    for (const era of ERAS) {
      for (const level of [1, 2, 3, 4, 5]) {
        const tier = level >= 4 ? 3 : level >= 3 ? 2 : 1;
        const path = foundationalCitySpritePath(culture, era, level);
        assert.equal(path, `./src/assets/map_sprites/cultures/${culture}/${ERA_SHEET[era]}_city_tier${tier}.webp`);
        requireWebp(`honor-of-empires/web/${path.replace(/^\.\//, '')}`);
        count++;
      }
    }
  }
  assert.equal(count, 240);
});


test('eight expansion late quarries are distinct transparent direct files, separate from early mine/quarry art', () => {
  const hashes = new Set();
  for (const culture of EXPANSION) {
    const path = expansionSpritePath('exp_02_improvements_late', culture, 'quarry_late', { eraId: 'industrial' });
    assert.equal(path, `./src/assets/map_sprites/cultures/${culture}/exp_02_improvements_late_quarry.webp`);
    assert.notEqual(path, expansionSpritePath('era_06_industrial_ww2', culture, 'mine'));
    assert.notEqual(path, expansionSpritePath('exp_01_improvements_early', culture, 'quarry_early'));
    const local = `honor-of-empires/web/${path.replace(/^\.\//, '')}`;
    requireWebp(local);
    const data = readFileSync(local);
    assert.equal(data.toString('ascii', 12, 16), 'VP8X');
    assert.ok(data[20] & 0x10, 'WebP must declare alpha');
    assert.equal(1 + data.readUIntLE(24, 3), 512);
    assert.equal(1 + data.readUIntLE(27, 3), 512);
    hashes.add(createHash('sha256').update(data).digest('hex'));
  }
  assert.equal(hashes.size, EXPANSION.length);
});


test('explicit expansion art identities route before geographic fallback', () => {
  for (const cultureId of EXPANSION) assert.equal(artCulture({cultureId}), cultureId);
  assert.equal(artCulture({cultureId:'andean',people:'Woodland People'}),'woodland');
});


test('early quarry is a distinct transparent direct file, not a reused mine sprite', () => {
  const hashes = new Set();
  for (const culture of EXPANSION) {
    const path = expansionSpritePath('exp_01_improvements_early', culture, 'quarry_early');
    const mine = expansionSpritePath('era_01_ancient', culture, 'mine');
    assert.equal(path, `./src/assets/map_sprites/cultures/${culture}/exp_01_improvements_early_quarry.webp`);
    assert.notEqual(path,mine);
    const local = `honor-of-empires/web/${path.replace(/^\.\//, '')}`;
    requireWebp(local);
    const data = readFileSync(local);
    assert.equal(data.toString('ascii',12,16),'VP8X');
    assert.ok(data[20] & 0x10);
    assert.equal(1+data.readUIntLE(24,3),512);
    assert.equal(1+data.readUIntLE(27,3),512);
    const hash = createHash('sha256').update(data).digest('hex');
    hashes.add(hash);
    const mineLocal = `honor-of-empires/web/${mine.replace(/^\.\//, '')}`;
    requireWebp(mineLocal);
    assert.notEqual(hash,createHash('sha256').update(readFileSync(mineLocal)).digest('hex'));
  }
  assert.equal(hashes.size,EXPANSION.length);
});
