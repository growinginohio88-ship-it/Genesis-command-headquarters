/** New Campaign pages: national traits, the nation list and its search, and how each nation is governed and drawn. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SANDBOX_TRAITS } from '../honor-of-empires/web/src/data/sandbox_traits.js';
import { traitSeal } from '../honor-of-empires/web/src/ui/phase101_art.js';
import { covertOdds } from '../honor-of-empires/web/src/sim/espionage.js';
import { historicalRealms } from '../honor-of-empires/web/src/sim/world.js';
import { HISTORICAL_GOVERNMENT_IDS, HISTORICAL_GOVERNMENT_NAMES } from '../honor-of-empires/web/src/data/historical_governments.js';
import { GOVERNMENT_BY_ID } from '../honor-of-empires/web/src/data/rules.js';
import { eraNations, nationGroups, nationListHtml, nationOptionsHtml, plainText } from '../honor-of-empires/web/src/ui/nation_selection.js';

const LATER = ['bronze', 'iron', 'medieval', 'renaissance', 'industrial', 'modern', 'future'];
const web = 'honor-of-empires/web/';

test('every national trait has its own emblem, a short label and a gain that its full text also states', () => {
  assert.equal(SANDBOX_TRAITS.length, 8);
  const seals = SANDBOX_TRAITS.map(t => traitSeal(t.id).replace(/id="[^"]*"|url\(#[^)]*\)/g, ''));
  assert.equal(new Set(seals).size, 8, 'eight different emblems');
  for (const t of SANDBOX_TRAITS) {
    assert.ok(t.short.length <= 10 && t.gain.length <= 14, `${t.id} fits a small tile`);
    const amount = t.gain.match(/[\d.]+/)[0];
    assert.ok(t.text.includes(amount), `${t.id}: ${t.gain} is part of "${t.text}"`);
    assert.ok(Object.values(t.effects).includes(Number(amount)) || t.covert * 100 === Number(amount), `${t.id}: ${t.gain} is what the trait really gives`);
  }
});

test('Shadow Network really helps covert operations', () => {
  const st = customTraits => ({
    turn: 5, meta: { seed: 1 }, civilizations: { a: { id: 'a', alive: true, eraId: 'iron', government: 'monarchy', customTraits }, b: { id: 'b', alive: true, eraId: 'iron', government: 'monarchy' } },
    research: { a: { known: [] }, b: { known: [] } }, resources: { a: {}, b: {} }, territories: {}, cities: {}, armies: {}, diplomacy: {}, councils: {}, greatPeople: {},
  });
  const plain = covertOdds(st([]), 'a', 'b', 'steal_tech'), spies = covertOdds(st(['spymasters']), 'a', 'b', 'steal_tech');
  assert.ok(Math.abs(spies.success - plain.success - 0.08) < 1e-9);
  assert.ok(spies.detect < plain.detect);
});

test('the nation list holds every nation of an era once, and its search ignores accents', () => {
  for (const era of LATER) {
    const nations = eraNations(era, 'Realistic'), html = nationListHtml(era, 'Realistic');
    const listed = [...html.matchAll(/class="nation-row" data-nation-id="([^"]+)"/g)].map(m => m[1]);
    assert.deepEqual([...listed].sort(), nations.map(n => n.id).sort(), era);
    assert.equal(nationGroups(era, 'Realistic').reduce((n, [, list]) => n + list.length, 0), nations.length);
    assert.equal((html.match(/<svg/g) || []).length >= nations.length, true, `${era}: every row shows a flag`);
    for (const n of nations) assert.ok(nationOptionsHtml(era, 'Realistic').includes(`value="${n.id}"`));
  }
  assert.equal(plainText('Côte d’Ivoire'), 'cote d’ivoire');
  assert.equal(plainText('Türkiye'), 'turkiye');
});

test('the governments of a historical start belong to nations of that start', () => {
  const realms = Object.fromEntries(LATER.map(era => [era, historicalRealms(era)])); realms.interwar = historicalRealms('modern', 1930);
  const ids = new Set(Object.values(realms).flat().map(n => n.id));
  for (const id of HISTORICAL_GOVERNMENT_IDS) assert.ok(ids.has(id), `${id} is a nation of some start`);
  for (const [era, names] of Object.entries(HISTORICAL_GOVERNMENT_NAMES)) for (const [name, form] of Object.entries(names)) {
    assert.ok(GOVERNMENT_BY_ID[form], form);
    assert.ok(realms[era].some(n => n.name === name && n.government === form), `${era}: ${name}`);
  }
  const of = (era, name) => realms[era].find(n => n.name === name)?.government;
  assert.equal(of('industrial', 'German Empire'), 'constitutional_monarchy');
  for (const n of Object.values(realms).flat()) if (n.government) assert.ok(GOVERNMENT_BY_ID[n.government], `${n.name}: ${n.government}`);
});

test('nations with a set building style exist', () => {
  const src = readFileSync(web + 'src/ui/map_sprites.js', 'utf8'), table = src.slice(src.indexOf('const LOOK_OF'), src.indexOf('export function bannerCulture'));
  const ids = new Set(LATER.flatMap(era => historicalRealms(era).map(n => n.id.toLowerCase())));
  const named = [...table.matchAll(/'((?:nat|realm|offshoot)_[a-z0-9_]+)'/g)].map(m => m[1]);
  assert.ok(named.length > 30);
  const roster = readFileSync(web + 'src/data/roster.js', 'utf8') + readFileSync(web + 'src/data/roster_additions.js', 'utf8');
  for (const id of named) assert.ok(ids.has(id) || roster.toLowerCase().includes(id), `${id} is a known nation`);
});

test('Crimea is Ukrainian in 2000 and Russian in 1871', () => {
  const holder = era => historicalRealms(era).find(n => !n.otherCentury && n.territories.includes('416'))?.name;
  assert.equal(holder('modern'), 'Ukraine');
  assert.equal(holder('industrial'), 'Russian Empire');
});
