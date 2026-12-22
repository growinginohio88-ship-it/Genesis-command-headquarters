import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { LATER_FLAG_PATH_BY_NATION_ID, LATER_EMBLEM_PATH_BY_NATION_ID } from '../honor-of-empires/web/src/data/later_heraldry.js';
import { historicalRealms } from '../honor-of-empires/web/src/sim/world.js';
import { eventScene, eventStillSrc } from '../honor-of-empires/web/src/ui/event_art.js';
import { cultureBannerKey, CULTURE_BANNER_KINDS } from '../honor-of-empires/web/src/ui/culture_banners.js';
import { HISTORICAL_EVENTS } from '../honor-of-empires/web/src/data/events.js';

const web = new URL('../honor-of-empires/web/', import.meta.url);
const file = src => new URL(String(src).replace(/^\.\//, ''), web);

test('every painted later-era flag and shield exists and belongs to a real starting nation', () => {
  const ids = new Set(['bronze', 'iron', 'medieval', 'renaissance', 'industrial', 'modern', 'future'].flatMap(e => historicalRealms(e).map(n => n.id)));
  for (const table of [LATER_FLAG_PATH_BY_NATION_ID, LATER_EMBLEM_PATH_BY_NATION_ID]) for (const [id, src] of Object.entries(table)) {
    assert.ok(ids.has(id), id); assert.ok(existsSync(file(`src/assets/${src}`)), src);
  }
  assert.ok(Object.keys(LATER_FLAG_PATH_BY_NATION_ID).length >= 160); assert.ok(Object.keys(LATER_EMBLEM_PATH_BY_NATION_ID).length >= 220);
});

test('every story event shows a painting that exists, and later-age events never an ancient one', () => {
  for (const e of HISTORICAL_EVENTS) {
    const src = eventStillSrc(e.id, e.era || 'ancient'), scene = eventScene(e.id);
    assert.ok(src && existsSync(file(src)), `${e.id}: ${src}`);
    if (scene && ['industrial', 'modern', 'future'].includes(e.era)) assert.doesNotMatch(src, /heroes\/(ancient|bronze|iron)\//, e.id);
  }
});

test('eleven cultures have their own faith and people strips in every age before the Future', () => {
  for (const kind of CULTURE_BANNER_KINDS) for (const culture of ['andean', 'european', 'nordic', 'steppe', 'sub_saharan']) {
    const seen = ['ancient', 'medieval', 'modern'].map(era => cultureBannerKey(kind, era, culture));
    assert.equal(new Set(seen).size, 3, `${kind} ${culture}`);
    for (const key of seen) assert.ok(existsSync(file(`src/assets/phase102/${key}.webp`)), key);
    assert.equal(cultureBannerKey(kind, 'future', culture), null);
  }
});
