import test from 'node:test';
import assert from 'node:assert/strict';

import { citySprite, siegeCampSprite } from '../honor-of-empires/web/src/ui/map_sprites.js';

const PEOPLE = [
  ['Woodland People', 'woodland'],
  ['Mountain People', 'mountain'],
  ['Plains People', 'plains'],
  ['Coastal People', 'coastal'],
  ['Desert People', 'desert'],
  ['Arctic People', 'arctic'],
];
const ERAS = [
  ['ancient', 'era_01_ancient'], ['bronze', 'era_02_bronze'],
  ['iron', 'era_03_iron'], ['medieval', 'era_04_medieval'],
  ['renaissance', 'era_05_renaissance'], ['industrial', 'era_06_industrial_ww2'],
  ['modern', 'era_07_modern'], ['future', 'era_08_future'],
];
const LEVELS = [[1, 'city_tier1'], [3, 'city_tier2'], [4, 'city_tier3']];

test('normal city art routes through exactly six foundational people across all eras and tiers', () => {
  const previousImage = globalThis.Image;
  const previousDocument = globalThis.document;
  const requested = [];
  globalThis.Image = class {
    constructor() { this.complete = false; this.naturalWidth = 0; }
    set src(value) { this._src = value; requested.push(value); this.complete = true; this.naturalWidth = 512; this.onload?.(); }
    get src() { return this._src; }
  };
  globalThis.document = {
    createElement() {
      return { width: 0, height: 0, getContext: () => ({ drawImage() {} }) };
    },
  };
  try {
    for (const [people, culture] of PEOPLE) {
      for (const [eraId, sheet] of ERAS) {
        for (const [level, tier] of LEVELS) {
          citySprite({ people, eraId, capitalId: null }, 'missing-territory', { level });
          const expected = `./src/assets/map_sprites/cultures/${culture}/${sheet}_${tier}.webp`;
          assert.ok(requested.includes(expected), `missing six-people city route: ${expected}`);
        }
      }
    }
    assert.equal(new Set(PEOPLE.map(([, culture]) => culture)).size, 6);
    assert.equal(requested.filter(path => path.includes('/cultures/')).length, 144,
      'each of the 6 × 8 × 3 combinations should request one unique people-specific city asset');
    assert.equal(requested.some(path => path.endsWith('/era_01_ancient.webp')), false,
      'normal city art must not request the legacy shared atlas when direct people-specific files are present');
    assert.equal(requested.some(path => /cultures\/(european|nordic|greco_roman|middle_eastern|east_asian|mesoamerican)\//.test(path)), false,
      'normal city art must not route through regional/subculture asset folders');
    citySprite({ people: 'Arctic People', eraId: 'modern' }, 'missing-territory', { level: 3, siege: true });
    citySprite({ people: 'Desert People', eraId: 'medieval' }, 'missing-territory', { level: 2, ruins: true });
    siegeCampSprite({ people: 'Coastal People' }, 'missing-territory');
    assert.ok(requested.includes('./src/assets/map_sprites/cultures/arctic/improvement_city_damaged_heavy.webp'),
      'siege-damaged cities should use the Arctic People direct asset');
    assert.ok(requested.includes('./src/assets/map_sprites/cultures/desert/improvement_city_ruins.webp'),
      'ruined cities should use the Desert People direct asset');
    assert.ok(requested.includes('./src/assets/map_sprites/cultures/coastal/era_01_ancient_siege_camp.webp'),
      'siege camps should use the Coastal People direct asset');
  } finally {
    if (previousImage === undefined) delete globalThis.Image;
    else globalThis.Image = previousImage;
    if (previousDocument === undefined) delete globalThis.document;
    else globalThis.document = previousDocument;
  }
});

