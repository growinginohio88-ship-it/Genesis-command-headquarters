import test from 'node:test';
import assert from 'node:assert/strict';
import { buildingCardArt } from '../honor-of-empires/web/src/ui/art.js';

const cases = [
  ['armory', './src/assets/buildings/barracks.webp'],
  ['media_network', './src/assets/buildings/library.webp'],
  ['power_grid', './src/assets/buildings/nuclear_plant.webp'],
  ['proving_grounds', './src/assets/buildings/barracks.webp'],
  ['stock_exchange', './src/assets/buildings/mint.webp'],
  ['war_college', './src/assets/buildings/university.webp'],
  ['war_foundry', './src/assets/buildings/factory.webp'],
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
