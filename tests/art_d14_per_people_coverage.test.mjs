import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import {
  ERA_SHEET,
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
