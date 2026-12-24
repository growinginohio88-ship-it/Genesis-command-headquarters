import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { ROSTER } from '../honor-of-empires/web/src/data/roster.js';
import { TECH_BY_ID } from '../honor-of-empires/web/src/data/rules.js';
import {
  TECH_ICON_PATH_BY_ID,
  ANCIENT_FLAG_PATH_BY_ROSTER_ID,
  ANCIENT_EMBLEM_PATH_BY_ROSTER_ID,
} from '../honor-of-empires/web/src/data/art_asset_paths.js';
import { techSquareArt, techSquareArtFallback, flagSvg, ancientEmblemArt } from '../honor-of-empires/web/src/ui/art.js';

test('WO-009 exact icon manifest covers every active technology ID', () => {
  const ids = Object.keys(TECH_ICON_PATH_BY_ID);
  // Preserve the 334 base manifest entries and verify all 702 delivered icons.
  const activeIds = Object.keys(TECH_BY_ID).filter(id => !TECH_BY_ID[id].tierOf && !TECH_BY_ID[id].doctrine);
  const selected = new Set();
  for (const t of Object.values(TECH_BY_ID)) {
    const route=techSquareArt(t);
    assert.equal(route.split('/').at(-1), `HOE_ICON_TECH_${t.id.toUpperCase()}_01.webp`, t.id);
    assert.ok(existsSync('honor-of-empires/web/'+route.slice(2)),route);
    selected.add(route);
  }
  assert.equal(selected.size,702,'each active technology has its own artwork');
  assert.equal(ids.length, 334);
  assert.equal(activeIds.length, 334);
  assert.equal(new Set(ids).size, 334);
  assert.deepEqual(ids.slice().sort(), activeIds.slice().sort(), 'every live technology must have exactly one approved icon');
  for (const [id, path] of Object.entries(TECH_ICON_PATH_BY_ID)) {
    assert.match(path, /^tech\/icons\/(ancient|bronze|iron|medieval|renaissance|industrial|modern|future)\/HOE_ICON_TECH_[A-Z0-9_]+_01\.webp$/);
    assert.equal(path.split('/').at(-1), `HOE_ICON_TECH_${id.toUpperCase()}_01.webp`);
  }
});

test('WO-010 maps all 30 Ancient roster nations to paired flag and shield-emblem assets', () => {
  const ids = Object.keys(ANCIENT_FLAG_PATH_BY_ROSTER_ID);
  assert.equal(ids.length, 30);
  assert.equal(new Set(ids).size, 30);
  assert.deepEqual(ids.slice().sort(), Object.keys(ANCIENT_EMBLEM_PATH_BY_ROSTER_ID).sort());
  const ancient = ROSTER.filter(n => n.era === 'ancient');
  assert.equal(ancient.length, 30);
  for (const nation of ancient) {
    assert.ok(ANCIENT_FLAG_PATH_BY_ROSTER_ID[nation.rosterId], `Missing flag for ${nation.rosterId}`);
    assert.ok(ANCIENT_EMBLEM_PATH_BY_ROSTER_ID[nation.rosterId], `Missing emblem for ${nation.rosterId}`);
    assert.match(ANCIENT_FLAG_PATH_BY_ROSTER_ID[nation.rosterId], /^flags\/ancient\/HOE_FLAG_NAT_ANCIENT_\d{3}\.png$/);
    assert.match(ANCIENT_EMBLEM_PATH_BY_ROSTER_ID[nation.rosterId], /^emblems\/ancient\/HOE_EMBLEM_NAT_ANCIENT_\d{3}\.png$/);
  }
});

test('technology resolver prefers exact new art and retains legacy fallback', () => {
  assert.equal(techSquareArt({ id: 'agriculture', era: 'ancient', name: 'Agriculture' }), './src/assets/tech/icons/ancient/HOE_ICON_TECH_AGRICULTURE_01.webp');
  const legacy = { id: 'unknown_legacy_tech', era: 'ancient', branch: 'economy' };
  assert.equal(techSquareArt(legacy), techSquareArtFallback(legacy));
});

test('Ancient flag resolver keeps a procedural SVG fallback and exposes the matching shield emblem', () => {
  const nation = ROSTER.find(n => n.rosterId === 'NAT_ANCIENT_001');
  assert.ok(nation);
  const flag = flagSvg(nation, 'md');
  assert.match(flag, /HOE_FLAG_NAT_ANCIENT_001\.png/);
  assert.match(flag, /hoe-flag/);
  assert.equal(ancientEmblemArt(nation), './src/assets/emblems/ancient/HOE_EMBLEM_NAT_ANCIENT_001.png');
  const later = ROSTER.find(n => n.era !== 'ancient');
  assert.equal(ancientEmblemArt(later), '');
});
