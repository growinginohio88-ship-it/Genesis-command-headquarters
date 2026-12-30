import test from 'node:test';
import assert from 'node:assert/strict';
import { MAP_ACTIONS, mapActionIcon, mapActionButton, isHostileAction } from '../honor-of-empires/web/src/ui/map_buttons.js';

test('every action on the map has its own drawing, in one solid style', () => {
  assert.equal(MAP_ACTIONS.length, 23);
  assert.equal(new Set(MAP_ACTIONS.map(mapActionIcon)).size, 23, 'no two actions share a drawing');
  for (const a of MAP_ACTIONS) {
    const svg = mapActionIcon(a);
    assert.match(svg, /^<svg viewBox="0 0 24 24" fill="currentColor"/, a); assert.doesNotMatch(svg, /NaN|undefined/, a);
    assert.equal((svg.match(/<svg/g) || []).length, 1, a);
  }
});

test('buttons keep their action, their name and the red plate of an attack', () => {
  const html = mapActionButton('attack', 'Attack', true, String, 'No enemy near');
  assert.match(html, /data-mc="attack"/); assert.match(html, /aria-label="Attack"/); assert.match(html, /title="No enemy near"/); assert.match(html, /ma-hostile/);
  assert.equal(isHostileAction('build'), false); assert.equal(isHostileAction('fly:bombing'), true);
});
