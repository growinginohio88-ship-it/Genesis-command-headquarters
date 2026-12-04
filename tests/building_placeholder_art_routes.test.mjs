import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { buildingCardArt } from '../honor-of-empires/web/src/ui/art.js';

const cases = [
  ['armory', './src/assets/buildings/armory_illustration.svg'],
  ['media_network', './src/assets/buildings/media_network_illustration.svg'],
  ['power_grid', './src/assets/buildings/power_grid_illustration.svg'],
  ['proving_grounds', './src/assets/buildings/proving_grounds_illustration.svg'],
  ['stock_exchange', './src/assets/buildings/stock_exchange_illustration.svg'],
  ['war_college', './src/assets/buildings/war_college_illustration.svg'],
  ['war_foundry', './src/assets/buildings/war_foundry_illustration.svg'],
];

test('all seven former placeholder buildings resolve to finished illustrations', () => {
  for (const [id, expected] of cases) {
    assert.equal(buildingCardArt({ id, name: id }), expected, `${id} should use its approved subject-matched art`);
  }
});

test('placeholder replacement routes do not point at the seven flat glyph files', () => {
  const formerPlaceholders = [
    'armory.webp', 'media_network.webp', 'power_grid.webp',
    'proving_grounds.webp', 'stock_exchange.webp', 'war_college.webp', 'war_foundry.webp',
  ];
  for (const [id] of cases) {
    assert.ok(!formerPlaceholders.some(file => buildingCardArt({ id, name: id }).endsWith(file)));
  }
});

test('all seven replacement SVGs are present, parseable vector assets with the approved 4:3 canvas', () => {
  for (const [id, path] of cases) {
    const relative = path.replace('./src/assets/', '../honor-of-empires/web/src/assets/');
    const file = fileURLToPath(new URL(relative, import.meta.url));
    assert.ok(existsSync(file), `${id} replacement asset should exist at ${path}`);
    const svg = readFileSync(file, 'utf8');
    assert.match(svg, /<svg[^>]+viewBox="0 0 1024 768"/, `${id} should use the 4:3 building master canvas`);
    assert.match(svg, /<title>|aria-label=/, `${id} should include accessible identifying text`);
  }
});
