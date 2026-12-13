import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {cultureBannerKey, CULTURE_BANNER_KINDS} from '../honor-of-empires/web/src/ui/culture_banners.js';

const assets = new URL('../honor-of-empires/web/src/assets/phase102/', import.meta.url);
const ERAS = ['ancient','bronze','iron','medieval','renaissance','industrial','world_wars','modern','future'];
const CULTURES = ['greco_roman','european','nordic','slavic','middle_eastern','east_asian','south_asian','sub_saharan','steppe','mesoamerican','andean','woodland',''];

test('Rome gets Mediterranean faith and Great People art, not East Asian scenes', () => {
  assert.equal(cultureBannerKey('faith','iron','greco_roman'), 'culture/temple_of_artemis');
  assert.equal(cultureBannerKey('people','iron','greco_roman'), 'culture/philosopher_school');
  assert.equal(cultureBannerKey('faith','medieval','greco_roman'), 'culture/hagia_sophia');
});

test('unknown cultures, other pages and the Future era keep the era banner', () => {
  assert.equal(cultureBannerKey('faith','ancient','woodland'), null);
  assert.equal(cultureBannerKey('faith','ancient',''), null);
  assert.equal(cultureBannerKey('military','iron','greco_roman'), null);
  assert.equal(cultureBannerKey('people','future','east_asian'), null);
});

test('every culture banner points at a packaged file', () => {
  for (const kind of CULTURE_BANNER_KINDS) for (const era of ERAS) for (const c of CULTURES) {
    const key = cultureBannerKey(kind, era, c);
    if (key) assert.ok(existsSync(new URL(key + '.webp', assets)), kind+' '+era+' '+c+' -> '+key);
  }
});
