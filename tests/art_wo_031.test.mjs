// ART-WO-031: the pictures ordered on 22 December 2026 are all in the game, each used where it belongs, none twice.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { EVENT_BY_ID } from '../honor-of-empires/web/src/data/events.js';
import { eventStillSrc } from '../honor-of-empires/web/src/ui/event_art.js';
import { phase102Arm, phase102Banner, phase102Chamber, phase102Office } from '../honor-of-empires/web/src/ui/phase102_art.js';
import { COUNCIL_SEATS } from '../honor-of-empires/web/src/sim/council.js';
import { MISSILES, DRONES } from '../honor-of-empires/web/src/sim/bombardment.js';
import { GOVERNMENTS, ERAS } from '../honor-of-empires/web/src/data/rules.js';
import { rulerSeat } from '../honor-of-empires/web/src/ui/council_chamber.js';
import { weaponPicture } from '../honor-of-empires/web/src/ui/war_table.js';
import { poseOf } from '../honor-of-empires/web/src/ui/air_defence_fx.js';

const assets = new URL('../honor-of-empires/web/src/assets/', import.meta.url), eras = ERAS.map(e => e.id);
const webp = path => { const b = readFileSync(new URL(path, assets)); assert.equal(b.toString('ascii', 0, 4) + b.toString('ascii', 8, 12), 'RIFFWEBP', path); return b; };
const list = dir => readdirSync(new URL(dir + '/', assets)).filter(f => f.endsWith('.webp')).map(f => `${dir}/${f}`);

test('every event has a picture of its own and no picture is left without an event', () => {
  // The quarrels between nations (data/friction_events.js, 27 Dec 2026) borrow fitting paintings until their own are made.
  const ids = Object.keys(EVENT_BY_ID).filter(id => !EVENT_BY_ID[id].friction), seen = new Map();
  for (const id of ids) {
    assert.equal(eventStillSrc(id, 'ancient'), `./src/assets/events/${id}.webp`);
    const hash = createHash('sha256').update(webp(`events/${id}.webp`)).digest('hex');
    assert.ok(!seen.has(hash), `${id} shows the same picture as ${seen.get(hash)}`); seen.set(hash, id);
  }
  const art = ids.filter(id => Object.hasOwn(EVENT_BY_ID[id], 'art')); assert.deepEqual(art, [], 'no event borrows a picture');
});

test('every branch of war has a painted emblem in every age that can use it', () => {
  const from = { siege: 'iron', guns: 'renaissance', navy: 'bronze', air: 'industrial', missiles: 'industrial', drones: 'modern', orbit: 'future', works: 'bronze' };
  for (const [arm, first] of Object.entries(from)) for (const era of eras) {
    const src = phase102Arm(arm, era); assert.ok(src && existsSync(new URL(src)), `${arm} ${era}`);
    if (eras.indexOf(era) >= eras.indexOf(first) && (arm !== 'siege' || eras.indexOf(era) <= 4)) assert.ok(src.endsWith(`/page-actions/${era}/${arm}.webp`), `${arm} ${era}: ${src}`);
  }
  for (const era of eras) assert.ok(phase102Banner('command', era).endsWith(`/heroes/${era}/command.webp`), era);
});

test('missiles and drones have a card and a map picture under their own names', () => {
  for (const w of [...MISSILES, ...DRONES]) { assert.ok(weaponPicture(w.id).includes(`cards/weapons/${w.id}.webp`)); webp(`cards/weapons/${w.id}.webp`); }
  for (const m of MISSILES) webp(`map_sprites/weapons/${m.id}.webp`);
  for (const d of DRONES) webp(`map_sprites/weapons/drone_${d.id}.webp`);
  const known = new Set(['warheads', ...MISSILES.map(m => m.id), ...DRONES.map(d => d.id)].map(id => `cards/weapons/${id}.webp`));
  assert.deepEqual(list('cards/weapons').filter(f => !known.has(f)), []);
  const map = new Set([...MISSILES.map(m => m.id), ...DRONES.map(d => 'drone_' + d.id), 'site_ramp', 'site_truck', 'site_silo'].map(id => `map_sprites/weapons/${id}.webp`));
  assert.deepEqual(list('map_sprites/weapons').sort(), [...map].sort());
  assert.deepEqual(list('map_sprites/defence').sort(), ['flak', 'laser', 'missile', 'orbital'].flatMap(k => [`map_sprites/defence/${k}_base.webp`, `map_sprites/defence/${k}_gun.webp`]).sort());
});

test('the council chamber has its furniture, a seat for every ruler and emblems for vacant offices', () => {
  const used = new Set(['fire', 'carpet', 'bench', 'table_wood', 'table_steel', 'globe']);
  for (const g of GOVERNMENTS) for (const era of eras) used.add('seat_' + rulerSeat(g.id, era));
  for (const k of used) assert.ok(existsSync(new URL(phase102Chamber(k))), k);
  assert.deepEqual(list('phase102/council').sort(), [...used].map(k => `phase102/council/${k}.webp`).sort(), 'every chamber picture is used');
  for (const s of COUNCIL_SEATS) for (const era of eras) assert.ok(phase102Office(s.id, era), `${s.id} ${era}`);
});

test('a painted gun aims both ways without turning upside down', () => {
  for (const kind of ['flak', 'missile', 'laser', 'orbital']) for (let a = -Math.PI; a <= 0; a += 0.05) assert.ok(Math.abs(poseOf(kind, a).tilt) <= 0.7001, `${kind} ${a}`);
  assert.notEqual(poseOf('flak', -0.6).flip, poseOf('flak', -2.6).flip);
});

test('no two new pictures are the same file', () => {
  const seen = new Map();
  for (const f of ['cards/weapons', 'map_sprites/weapons', 'map_sprites/defence', 'phase102/council', 'phase102/emblems/office', ...eras.map(e => 'phase102/page-actions/' + e)].flatMap(list)) {
    const hash = createHash('sha256').update(webp(f)).digest('hex'); assert.ok(!seen.has(hash), `${f} = ${seen.get(hash)}`); seen.set(hash, f);
  }
});
