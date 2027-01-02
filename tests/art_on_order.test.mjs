import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { ART_ON_ORDER } from '../honor-of-empires/web/src/data/art_on_order.js';
import { ISLES_UNITS } from '../honor-of-empires/web/src/data/isles_units.js';
import { BUILDING_BY_ID, TECH_BY_ID, UNIT_BY_ID } from '../honor-of-empires/web/src/data/rules.js';

test('every picture still on order belongs to something in the game and shows a finished painting meanwhile', () => {
  const owners = { buildings: BUILDING_BY_ID, techs: TECH_BY_ID, cards: { ...UNIT_BY_ID, ...Object.fromEntries(ISLES_UNITS.map(u => [u.id, u])) } };
  for (const [kind, list] of Object.entries(ART_ON_ORDER)) for (const [id, file] of Object.entries(list)) {
    if (owners[kind]) assert.ok(owners[kind][id], `${kind} ${id} is not in the game`);
    assert.ok(existsSync('honor-of-empires/web/src/assets/' + file), `${id}: ${file} is missing`);
  }
});
