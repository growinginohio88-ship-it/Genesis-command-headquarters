/**
 * National paths: every people can evolve from the Ancient era to the Future along historical or what-if nations, what a
 * nation asks for can be done in its own age, and a campaign that opens in a later age continues from there.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { TRANSFORMATIONS, leadsTo, CULTURE_NATIONS_MISSING } from '../honor-of-empires/web/src/data/transformations.js';
import { CULTURE_LINES, LINE_NATIONS, culturesOfRealm } from '../honor-of-empires/web/src/data/nation_lines.js';
import { FICTIONAL_NATIONS } from '../honor-of-empires/web/src/data/fictional_nations.js';
import { ABILITIES } from '../honor-of-empires/web/src/data/nation_bonuses.js';
import { TECH_BY_ID, ERA_BY_ID, ERAS, LAW_BY_ID, DECISION_BY_ID, GOVERNMENT_BY_ID, BUILDING_BY_ID, PEOPLES } from '../honor-of-empires/web/src/data/rules.js';
import { transformOptions, pathPosition, applyTransformation, canTransform, nationCultures, nationsAhead } from '../honor-of-empires/web/src/sim/transform.js';
import { historicalRealms, generateHistoricalWorld } from '../honor-of-empires/web/src/sim/world.js';
import { Session } from '../honor-of-empires/web/src/sim/session.js';

const live = TRANSFORMATIONS.filter(n => !n.retired);
const eraOf = (tech) => ERA_BY_ID[TECH_BY_ID[tech].era].index;

test('every nation leads onward until the Future era, in every people', () => {
  const stuck = live.filter(n => n.tier > 0 && n.tier < 7 && !live.some(x => x.from.includes(n.id)));
  assert.deepEqual(stuck.map(n => `${n.people}: ${n.name}`), []);
  for (const people of Object.keys(PEOPLES)) for (let tier = 1; tier <= 7; tier++) {
    const here = live.filter(n => n.people === people && n.tier === tier);
    assert.ok(here.some(n => n.fictional), `${people} has no what-if nation in tier ${tier}`);
    if (tier < 7) assert.ok(here.filter(n => !n.fictional).length >= 2, `${people} has too few historical nations in tier ${tier}`);
  }
});

test('a nation asks only for what its own age offers, and for a goal or two rather than a list of errands', () => {
  const bad = [];
  for (const n of live) {
    const r = n.requires || {}, era = ERAS[n.tier].id;
    for (const t of r.techs || []) if (!TECH_BY_ID[t]) bad.push(`${n.name}: no technology ${t}`);
    for (const b of Object.keys(r.buildings || {})) if (!BUILDING_BY_ID[b]) bad.push(`${n.name}: no building ${b}`);
    if (r.government && !GOVERNMENT_BY_ID[r.government]) bad.push(`${n.name}: no government ${r.government}`);
    if (r.government && GOVERNMENT_BY_ID[r.government]?.eras && !GOVERNMENT_BY_ID[r.government].eras.includes(era)) bad.push(`${n.name}: ${r.government} is not offered in the ${era} era`);
    if (r.government && GOVERNMENT_BY_ID[r.government]?.requires && eraOf(GOVERNMENT_BY_ID[r.government].requires) > n.tier) bad.push(`${n.name}: ${r.government} comes later`);
    for (const id of r.laws || []) {
      const l = LAW_BY_ID[id]; if (!l) { bad.push(`${n.name}: no law ${id}`); continue; }
      if (l.requires && eraOf(l.requires) > n.tier) bad.push(`${n.name}: the law ${id} comes later`);
      if (r.government && ((l.govs && !l.govs.includes(r.government)) || l.notGovs?.includes(r.government))) bad.push(`${n.name}: ${id} is not allowed under ${r.government}`);
      if (l.requiresLaw && n.fictional) bad.push(`${n.name}: ${id} needs another law first`);
    }
    for (const id of r.decisions || []) {
      const d = DECISION_BY_ID[id]; if (!d || d.hidden) { bad.push(`${n.name}: no decision ${id}`); continue; }
      if (d.requires && eraOf(d.requires) > n.tier) bad.push(`${n.name}: the decision ${id} comes later`);
    }
    const goals = (r.laws?.length || 0) + (r.decisions?.length || 0) + (r.government ? 1 : 0) + Object.keys(r.buildings || {}).length;
    if (goals > 2) bad.push(`${n.name}: ${goals} goals`);
  }
  assert.deepEqual(bad, []);
});

test('what-if nations are written out in full and never copy a historical name', () => {
  const names = new Set(live.filter(n => !n.fictional).map(n => n.name));
  for (const list of Object.values(FICTIONAL_NATIONS)) for (const f of list) {
    assert.ok(ABILITIES[f.ability], `${f.name}: ${f.ability}`);
    assert.ok(!names.has(f.name), f.name);
    assert.ok(f.story.length > 30 && f.flag && /^#[0-9a-f]{6}$/.test(f.color), f.name);
  }
  assert.equal(new Set(live.map(n => n.id)).size, live.length, 'every nation has its own id');
});

const later = (era, find) => {
  const all = historicalRealms(era), nation = all.find(find);
  const settings = { startEra: era, startYear: era === 'modern' ? 2026 : undefined, placement: 'Realistic', selectedNationId: nation.id, difficulty: 'Classic', aiDensity: 'Full', nationSize: 'Historical', aiMix: 'Historical', startingResources: 'Standard' };
  return Session.newGame({ settings, people: nation.people, playerName: nation.name, homelandId: nation.capitalId, seed: 5, world: generateHistoricalWorld({ seed: 5, ...settings }) });
};

test('a campaign that opens in a later age evolves from that age, not from the Bronze Age', () => {
  for (const [era, find] of [['bronze', n => n.power >= 4], ['iron', n => n.name.includes('Rom')], ['medieval', n => n.power >= 4], ['industrial', n => n.name === 'British Empire'], ['modern', n => n.name === 'United States']]) {
    const s = later(era, find), index = ERAS.findIndex(e => e.id === era), next = transformOptions(s.state, s.playerId).filter(o => o.isNext);
    assert.equal(pathPosition(s.state, s.playerId).tier, index, era);
    assert.ok(next.length >= 3, `${era}: ${next.length} choices`);
    assert.ok(next.some(o => o.node.tier === index + 1), era);
    assert.deepEqual(next.filter(o => o.node.tier !== index + 1 && !o.node.offshoot).map(o => o.node.name), [], era); // an offshoot may break away within the age
  }
});

test('one nation can walk the whole path through technology, law, government and decision', () => {
  for (const wantFiction of [false, true]) for (const people of Object.keys(PEOPLES)) {
    const s = later('bronze', n => n.power >= 4), st = structuredClone(s.state), id = s.playerId;
    st.settings.startEra = 'ancient'; Object.assign(st.civilizations[id], { people, foundingLands: 1, nationId: null, rosterId: null, historicalRealmId: null }); // a people with no history yet
    st.resources[id].influence = 1e6;
    for (let tier = 1; tier <= 7; tier++) {
      const step = transformOptions(st, id).filter(o => o.isNext && o.node.tier === tier).sort((a, b) => (!!b.node.fictional === wantFiction) - (!!a.node.fictional === wantFiction))[0];
      assert.ok(step, `${people} stops before tier ${tier}`);
      const r = step.node.requires;
      st.civilizations[id].eraId = ERAS[tier].id; // fixture models a completed era breakthrough
      st.research[id].known.push(...(r.techs || []));
      if (r.government) st.civilizations[id].government = r.government;
      const LD = st.lawsAndDecisions[id]; LD.laws = [...(r.laws || [])]; LD.lastUsed = Object.fromEntries((r.decisions || []).map(d => [d, 1]));
      for (const b of Object.keys(r.buildings || {})) Object.values(st.territories).filter(t => t.owner === id && st.cities[t.id]).slice(0, 3).forEach(t => st.cities[t.id].buildings.push(b));
      assert.equal(canTransform(st, id, step.node.id), true, `${people} → ${step.node.name}`);
      applyTransformation(st, id, step.node.id);
      assert.equal(st.civilizations[id].displayName, step.node.name);
    }
  }
});

/** Every nation that can ever follow this one, through nations of history and what-if nations alike. */
const byName = (name) => live.find(n => n.name === name);
function everReached(name) {
  const seen = new Set(), queue = [[byName(name), byName(name).cultureLines]];
  while (queue.length) {
    const [a, cultures] = queue.pop(), key = a.id + '|' + cultures; if (seen.has(key)) continue; seen.add(key);
    for (const b of live) if (leadsTo(a, b, cultures)) queue.push([b, b.keepsCulture ? cultures : b.cultureLines]);
  }
  return new Set([...seen].map(k => live.find(n => n.id === k.split('|')[0]).name));
}

test('every nation of history has a culture, and every culture names real nations', () => {
  assert.deepEqual(CULTURE_NATIONS_MISSING, []);
  assert.deepEqual(live.filter(n => !n.fictional && !n.cultureLines).map(n => n.name), []);
  for (const [id, line] of Object.entries(CULTURE_LINES)) for (const f of line.from) assert.ok(CULTURE_LINES[f.id], `${id} from ${f.id}`);
  assert.equal(new Set(live.map(n => n.name)).size, live.length, 'no two nations share a name');
  for (const f of LINE_NATIONS) assert.ok(ABILITIES[f.ability] && f.story.length > 30 && /^#[0-9a-f]{6}$/.test(f.color), f.name);
});

test('every nation can be reached, and offers a real choice of what to become', () => {
  const bad = [];
  for (const n of live) {
    if (n.tier > 1 && !live.some(a => leadsTo(a, n))) bad.push(`nothing leads to ${n.name}`);
    if (n.tier > 0 && n.tier < 7 && live.filter(b => leadsTo(n, b)).length < 2) bad.push(`${n.name} has no choice`);
    if (n.tier < 7 && !n.keepsCulture && ![...everReached(n.name)].some(x => x !== n.name && !byName(x).keepsCulture)) bad.push(`${n.name} leaves its culture for good`);
  }
  assert.deepEqual(bad, []);
});

test('the Picts can become Scotland, and Scotland the Scottish Empire or Great Britain', () => {
  const next = (name) => live.filter(b => leadsTo(byName(name), b)).map(b => b.name);
  assert.ok(next('Picts').includes('Kingdom of Alba') && next('Picts').includes('Scots'));
  assert.ok(next('Kingdom of Alba').includes('Kingdom of Scotland'));
  assert.ok(next('Kingdom of Scotland').includes('Scottish Empire') && next('Kingdom of Scotland').includes('Great Britain'));
  assert.ok(!next('Kingdom of Scotland').includes('Commonwealth of England'));
  assert.ok(next('Great Britain').includes('British Empire') && !next('Scottish Empire').includes('British Empire'), 'the two roads part');
  assert.notDeepEqual(byName('Scottish Empire').requires, byName('Great Britain').requires, 'the choice decides which');
});

test('no culture turns into a stranger to it', () => {
  for (const [from, never] of [
    ['Shang', ['Roman Republic', 'Roman Empire', 'Mongol Empire', 'Great Britain', 'Empire of Japan', 'United States']],
    ['Roman Republic', ['Mongol Empire', 'Ming Dynasty', 'Kingdom of Scotland', 'Ottoman Empire', 'Göktürk Khaganate']],
    ['Picts', ['Inca Empire', 'Ottoman Empire', 'Roman Empire', 'Swiss Confederation']],
    ['Maya', ['Kingdom of France', 'Kingdom of Kongo', 'Russian Federation']],
    ['Zulu Kingdom', ['Italian Republic', "People's Republic of China"]],
    ['Egyptians', ['Republic of India', 'Mughal Empire']],
  ]) { const all = everReached(from); for (const name of never) { assert.ok(byName(name), name); assert.ok(!all.has(name), `${from} → ${name}`); } }
});

test('every realm of every dated start knows its culture', () => {
  const lost = [];
  for (const [era, year] of [['bronze'], ['iron'], ['medieval'], ['renaissance'], ['industrial'], ['modern', 1930], ['modern', 2026], ['future']])
    for (const r of historicalRealms(era, year)) {
      const node = TRANSFORMATIONS.find(n => n.id === r.id || (r.rosterId && n.rosterId === r.rosterId) || n.name === r.name), c = node?.cultureLines || culturesOfRealm(r.name);
      if (!c?.length || !c.every(id => CULTURE_LINES[id])) lost.push(`${era}: ${r.name}`);
      const tier = ERAS.findIndex(e => e.id === era), next = tier < 7 && c ? live.filter(n => leadsTo({ id: node?.id, tier, people: r.people }, n, c)) : null;
      if (next && next.length < 2) lost.push(`${era}: ${r.name} has ${next.length} paths`);
    }
  assert.deepEqual(lost, []);
});

test('a dated start follows its culture in the game itself, wherever its capital lies', () => {
  const usa = later('modern', n => n.name === 'United States'), names = transformOptions(usa.state, usa.playerId).filter(o => o.isNext).map(o => o.node.name);
  assert.ok(names.includes('Sol Concordance (Americas)') && names.includes('Lunar Charter Republic'), names.join(', '));
  assert.ok(!names.includes('Neo-Mongol Void-Horde') && !names.includes('Celestial Sino-Steppe Mandate'), names.join(', '));

  const s = later('medieval', n => n.name === 'Kingdom of Scotland'), id = s.playerId, st = structuredClone(s.state);
  st.civilizations[id].capitalId = historicalRealms('medieval').find(r => r.name === 'Song Dynasty').capitalId;
  const next = transformOptions(st, id).filter(o => o.isNext).map(o => o.node.name);
  assert.ok(next.includes('Scottish Empire') && next.includes('Great Britain'), next.join(', '));
  assert.ok(!next.includes('Ming Dynasty') && !next.includes('Ottoman Empire'), next.join(', '));
  assert.notEqual(canTransform(st, id, byName('Ming Dynasty').id), true);
});

test('a what-if step does not change the culture of a nation', () => {
  const s = later('medieval', n => n.name === 'Kingdom of Scotland'), id = s.playerId, st = structuredClone(s.state), step = byName('Perpetual Neutral League');
  const before = nationCultures(st, id), ahead = nationsAhead(st, id);
  assert.ok(ahead.has(byName('Republic of Scotland').id) && !ahead.has(byName('Roman Federation').id));
  st.nationTransformations[id] = { current: step.id, history: [{ id: step.id, from: 'Kingdom of Scotland' }] };
  assert.deepEqual(nationCultures(st, id), before);
  const next = transformOptions(st, id).filter(o => o.isNext).map(o => o.node.name);
  assert.ok(next.includes('Caledonian Commonwealth') && next.includes('Scottish Overseas Dominion') && !next.includes('Kingdom of Italy (Risorgimento)'), next.join(', '));
});
