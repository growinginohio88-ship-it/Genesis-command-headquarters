import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { ERA_SHEET, foundationalCitySpritePath, foundationalWonderSpritePath } from '../honor-of-empires/web/src/ui/map_sprites.js';

const CULTURES = ['woodland', 'mountain', 'plains', 'coastal', 'desert', 'arctic'];
const ERAS = ['ancient', 'bronze', 'iron', 'medieval', 'renaissance', 'industrial', 'modern', 'future'];
const WONDERS = ['great_pyramid', 'stonehenge', 'labyrinth_hawara', 'hanging_gardens'];
const ROOT = 'honor-of-empires/web/src/assets/map_sprites/cultures';

test('all 300 original and approved closeout per-people runtime sprites are present and valid WebP files', () => {
  let total = 0;
  for (const culture of CULTURES) {
    const dir = `${ROOT}/${culture}`;
    const files = readdirSync(dir).filter(file => file.endsWith('.webp') && file !== 'army_stack.webp' && !/_city_tier[123]\.webp$/.test(file));
    assert.equal(files.length, 50, `${culture} must have 46 original plus 4 approved closeout sprites`);
    for (const addition of ['era_07_modern_ship_late','era_08_future_ship_late','era_08_future_research_hub','era_06_industrial_ww2_lumber_mill']) assert.ok(files.includes(addition+'.webp'), `${culture}/${addition}`);
    for (const file of files) {
      const path = `${dir}/${file}`;
      const bytes = readFileSync(path);
      assert.ok(bytes.length > 1000, `unexpectedly small asset: ${path}`);
      assert.equal(bytes.toString('ascii', 0, 4), 'RIFF', `invalid RIFF header: ${path}`);
      assert.equal(bytes.toString('ascii', 8, 12), 'WEBP', `invalid WebP header: ${path}`);
      total++;
    }
  }
  assert.equal(total, 300);
});

test('all 24 named World Wonder files have direct per-people routes and exist', () => {
  for (const culture of CULTURES) {
    for (const wonder of WONDERS) {
      const path = foundationalWonderSpritePath(culture, wonder);
      assert.ok(path, `${culture} / ${wonder} must resolve`);
      assert.ok(existsSync(`honor-of-empires/web/${path.replace(/^\.\//, '')}`), path);
    }
  }
  assert.equal(foundationalWonderSpritePath('unknown_culture', 'great_pyramid'), null);
  assert.equal(foundationalWonderSpritePath('woodland', 'unknown_wonder'), null);
});

test('six foundational peoples map all eight eras and three city tiers to exact direct-file paths', () => {
  let checked = 0;
  for (const culture of CULTURES) {
    for (const era of ERAS) {
      for (const level of [1, 2, 3, 4, 5]) {
        const tier = level >= 4 ? 3 : level >= 3 ? 2 : 1;
        const expected = `./src/assets/map_sprites/cultures/${culture}/${ERA_SHEET[era]}_city_tier${tier}.webp`;
        assert.equal(foundationalCitySpritePath(culture, era, level), expected, `${culture} / ${era} / level ${level}`);
        checked++;
      }
    }
  }
  assert.equal(checked, 240);
});

// WO-020 first copied archetype art into these cards; Phase 10.2 then painted two of them, and the old sources were
// retired. What matters now is that each card is a real picture and none is shared with another unit.
test('the four WO-020 RE-HOME cards are valid WebP pictures of their own', () => {
  const cards = ['units/biplane_fighter', 'units/paratroopers_i', 'ships/nuclear_sub', 'units/orbital_drop_support'];
  const seen = new Set();
  for (const card of cards) {
    const bytes = readFileSync(`honor-of-empires/web/src/assets/cards/${card}.webp`);
    assert.equal(bytes.toString('latin1', 0, 4) + bytes.toString('latin1', 8, 12), 'RIFFWEBP', `${card} must be a WebP`);
    assert.ok(bytes.length > 4000, `${card} must hold a picture`);
    seen.add(bytes.toString('base64', 0, 3000));
  }
  assert.equal(seen.size, cards.length, 'each card has its own picture');
});

test('all 300 per-people runtime sprites have explicit resolver references', () => {
  const resolver = readFileSync('honor-of-empires/web/src/ui/map_sprites.js', 'utf8');
  for (const culture of CULTURES) {
    const dir = `${ROOT}/${culture}`;
    for (const file of readdirSync(dir).filter(name => name.endsWith('.webp') && name !== 'army_stack.webp' && !/_city_tier[123]\.webp$/.test(name))) {
      const base = file.replace(/\.webp$/, '');
      if (base.startsWith('era_01_ancient_mine_')) {
        assert.ok(resolver.includes('`era_01_ancient_mine_${opts.terrain'), `missing terrain-aware mine resolver for ${base}`);
      } else {
        assert.ok(resolver.includes(`'${base}'`), `unreferenced per-people sprite: ${culture}/${file}`);
      }
    }
  }
});
