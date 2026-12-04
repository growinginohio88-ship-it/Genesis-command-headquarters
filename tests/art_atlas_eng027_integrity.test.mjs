import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { ATLAS } from '../honor-of-empires/web/src/ui/map_atlas.js';
import { UNIT_BY_ID } from '../honor-of-empires/web/src/data/rules.js';

const assetRoot = 'honor-of-empires/web/src/assets/map_sprites';

test('D14 atlas integrity guard: every registered atlas sheet exists and has valid sprite rectangles', () => {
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
