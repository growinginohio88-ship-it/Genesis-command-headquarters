import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { ATLAS } from '../honor-of-empires/web/src/ui/map_atlas.js';
import { UNIT_BY_ID } from '../honor-of-empires/web/src/data/rules.js';

const assetRoot = 'honor-of-empires/web/src/assets/map_sprites';
const archiveRoot = 'honor-of-empires/docs/art-archive/WO-023/cultures';
const cultures = ['andean', 'austronesian_pacific', 'circumpolar', 'first_nations', 'slavic', 'south_asian', 'steppe', 'sub_saharan'];
const archivedFiles = [
  'exp_05_air_orbital_units_drone.webp',
  'exp_06_siege_damage_city_damaged_light.webp',
  'exp_07_strategic_wonders_wonder_2.webp',
  'exp_07_strategic_wonders_wonder_3.webp',
  'exp_07_strategic_wonders_wonder_4.webp',
  'exp_08_civic_research_civic_center.webp',
  'exp_09_nodes_support_support_camp.webp',
];

test('Atlas registry integrity: all registered sheets exist and sprite rectangles are valid', () => {
  const sheets = Object.entries(ATLAS);
  assert.ok(sheets.length > 0, 'atlas registry must not be empty');
  for (const [sheet, entries] of sheets) {
    assert.ok(existsSync(`${assetRoot}/${sheet}.webp`), `missing atlas sheet: ${sheet}`);
    assert.ok(Object.keys(entries).length > 0, `atlas sheet has no registered sprites: ${sheet}`);
    for (const [key, rect] of Object.entries(entries)) {
      assert.match(key, /^[a-z0-9_]+$/, `invalid atlas key: ${sheet}/${key}`);
      assert.equal(Array.isArray(rect), true, `${sheet}/${key}: rectangle must be an array`);
      assert.equal(rect.length, 4, `${sheet}/${key}: rectangle must be [x,y,width,height]`);
      assert.ok(rect.every(Number.isFinite), `${sheet}/${key}: rectangle values must be finite`);
      assert.ok(rect[0] >= 0 && rect[1] >= 0 && rect[2] > 0 && rect[3] > 0,
        `${sheet}/${key}: rectangle must have non-negative origin and positive dimensions`);
    }
  }
});

test('IMP-08: all 56 WO-023 ARCHIVE sprites are preserved outside the web runtime tree', () => {
  let count = 0;
  for (const culture of cultures) {
    for (const file of archivedFiles) {
      const archived = `${archiveRoot}/${culture}/${file}`;
      const runtime = `${assetRoot}/cultures/${culture}/${file}`;
      assert.ok(existsSync(archived), `missing archived source: ${archived}`);
      assert.equal(existsSync(runtime), false, `dead asset still present in runtime tree: ${runtime}`);
      count++;
    }
  }
  assert.equal(count, 56);
});

test('ENG-027 named near-duplicate naval and artillery units remain individually identifiable', () => {
  const expected = {
    dromon: 'Greek-Fire Dromon',
    fireship_dromon: 'Greek-Fire Fireship Dromon',
    railway_gun: 'Super-Heavy Railway Gun',
    railway_siege_gun: 'Super-Heavy Railway Siege Gun',
  };
  const names = [];
  for (const [id, expectedName] of Object.entries(expected)) {
    assert.ok(UNIT_BY_ID[id], `missing unit definition: ${id}`);
    assert.equal(UNIT_BY_ID[id].name, expectedName, `${id} display name drifted`);
    names.push(UNIT_BY_ID[id].name.trim().toLowerCase());
  }
  assert.equal(new Set(names).size, names.length, 'ENG-027 display names must be unique across these pairs');
});
