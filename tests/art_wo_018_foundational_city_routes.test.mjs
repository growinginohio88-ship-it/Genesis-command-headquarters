import test from 'node:test';
import assert from 'node:assert/strict';
import { ERA_SHEET, foundationalCitySpritePath } from '../honor-of-empires/web/src/ui/map_sprites.js';

const CULTURES = ['woodland', 'mountain', 'plains', 'coastal', 'desert', 'arctic'];
const ERAS = ['ancient', 'bronze', 'iron', 'medieval', 'renaissance', 'industrial', 'modern', 'future'];

test('all six foundational peoples map all eight eras and three city tiers to exact direct-file paths', () => {
  let checked = 0;
  for (const culture of CULTURES) {
    for (const era of ERAS) {
      for (const level of [1, 2, 3, 4, 5]) {
        const tier = level >= 4 ? 3 : level >= 3 ? 2 : 1;
        const expected = `./src/assets/map_sprites/cultures/${culture}/${ERA_SHEET[era]}_city_tier${tier}.webp`;
        assert.equal(foundationalCitySpritePath(culture, era, level), expected, `${culture} / ${era} / level ${level}`);
        checked += 1;
      }
    }
  }
  assert.equal(checked, 240);
});

test('city path resolver accepts era-sheet IDs and rejects unsupported cultures or eras', () => {
  assert.equal(
    foundationalCitySpritePath('woodland', 'era_08_future', 5),
    './src/assets/map_sprites/cultures/woodland/era_08_future_city_tier3.webp'
  );
  assert.equal(foundationalCitySpritePath('unknown_culture', 'ancient', 1), null);
  assert.equal(foundationalCitySpritePath('woodland', 'unmapped_era', 1), null);
});
