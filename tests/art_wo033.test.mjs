import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync } from 'node:fs';
import { assetFor, batch8Fallen, batch8Vehicle } from '../honor-of-empires/web/src/lab/bc06_assets.js';
import { ISLES_UNITS } from '../honor-of-empires/web/src/data/isles_units.js';
import { islesFace } from '../honor-of-empires/web/src/data/isles_portraits.js';
import { UNITS, TECH_BY_ID } from '../honor-of-empires/web/src/data/rules.js';
import { HISTORICAL_EVENTS } from '../honor-of-empires/web/src/data/events.js';
import { unitCardArt, shipCardArt, techSquareArt, vacantArt } from '../honor-of-empires/web/src/ui/art.js';
import { eventStillSrc } from '../honor-of-empires/web/src/ui/event_art.js';

const WEB = 'honor-of-empires/web/', A = WEB + 'src/assets/', there = p => assert.ok(existsSync(p.startsWith('./') ? WEB + p.slice(2) : p), p);
const FUTURE = ['dropship_assault', 'dropship_heavy', 'jump_troopers', 'void_marines', 'desert_raiders', 'oath_guard', 'synth_hunters', 'shield_breaker', 'colony_militia', 'boarding_frigate'];

test('each new unit of the Future and of the Isles has its own card and its own battle figure', () => {
  const units = [...FUTURE.map(id => UNITS.find(u => u.id === id)), ...ISLES_UNITS], seen = new Set();
  assert.equal(units.length, 18);
  for (const u of units) {
    const card = unitCardArt(u, null, null); there(card); assert.ok(card.endsWith(`/${u.id}.webp`), card); if (u.naval) assert.equal(shipCardArt(u), card);
    const figure = assetFor(u.naval ? 'naval' : 'land', u.era || 'future', 'line', u.id, { unitRole: u.role }); there(figure); assert.ok(figure.endsWith(`_${u.id}.webp`), figure); seen.add(figure);
    const down = batch8Fallen(figure); if (down) there(down); else assert.ok(batch8Vehicle(figure), `${u.id} neither falls nor breaks`);
  }
  assert.equal(seen.size, 18);
});

test('landing technologies, future scenes and map pictures are in place, and every scene is used', async () => {
  for (const id of ['drop_doctrine', 'global_lift', 'jump_packs', 'drop_denial', 'void_boarding', 'colony_charters', 'shield_breaking', 'earth_accord'])
    for (const t of Object.values(TECH_BY_ID).filter(x => x.id === id || x.tierOf === id)) { const p = techSquareArt(t); there(p); assert.ok(p.includes(id.toUpperCase()), p); }
  const shown = new Set(HISTORICAL_EVENTS.map(e => eventStillSrc(e.id, 'future').split('/').pop()));
  for (const s of ['drop_launch', 'drop_city', 'drop_repelled', 'far_invasion']) shown.add(`future_${s}.webp`); // ui/newspaper.js
  const scenes = readdirSync(A + 'events').filter(f => f.startsWith('future_')); assert.equal(scenes.length, 4);
  for (const f of scenes) assert.ok(shown.has(f), f);
  for (const n of ['dropship_flying', 'dropship_landed', 'drop_zone', 'orbital_fleet', 'colony_ship', 'shield_dome']) there(`${A}map_sprites/future/${n}.webp`);
});

test('the people of the Isles wear their own faces once they are grown, and empty posts show an empty seat', () => {
  assert.equal(readdirSync(A + 'great_people/isles').length, 18);
  for (const n of ['King Edward I', 'Edward II', 'Isabella of France', 'Llywelyn Bren', 'James Douglas', 'Andrew Moray', 'Marion Braidfute']) there(islesFace(n));
  assert.equal(islesFace('Roger Mortimer', 10), null); there(islesFace('Roger Mortimer', 30)); assert.equal(islesFace('William Wallace'), null);
  there(vacantArt()); there(vacantArt(true)); there(A + 'keyart/title_isles.webp');
});
