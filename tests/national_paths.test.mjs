/**
 * National paths: every people can evolve from the Ancient era to the Future along historical or what-if nations, what a
 * nation asks for can be done in its own age, and a campaign that opens in a later age continues from there.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { TRANSFORMATIONS } from '../honor-of-empires/web/src/data/transformations.js';
import { FICTIONAL_NATIONS } from '../honor-of-empires/web/src/data/fictional_nations.js';
import { ABILITIES } from '../honor-of-empires/web/src/data/nation_bonuses.js';
import { TECH_BY_ID, ERA_BY_ID, ERAS, LAW_BY_ID, DECISION_BY_ID, GOVERNMENT_BY_ID, BUILDING_BY_ID, PEOPLES } from '../honor-of-empires/web/src/data/rules.js';
import { transformOptions, pathPosition, applyTransformation, canTransform } from '../honor-of-empires/web/src/sim/transform.js';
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
    assert.deepEqual([...new Set(next.map(o => o.node.tier))], [index + 1], era);
  }
});

test('one nation can walk the whole path through technology, law, government and decision', () => {
  for (const wantFiction of [false, true]) for (const people of Object.keys(PEOPLES)) {
    const s = later('bronze', n => n.power >= 4), st = structuredClone(s.state), id = s.playerId;
    st.settings.startEra = 'ancient'; Object.assign(st.civilizations[id], { people, foundingLands: 1 });
    st.resources[id].influence = 1e6;
    for (let tier = 1; tier <= 7; tier++) {
      const step = transformOptions(st, id).filter(o => o.isNext && o.node.tier === tier).sort((a, b) => (!!b.node.fictional === wantFiction) - (!!a.node.fictional === wantFiction))[0];
      assert.ok(step, `${people} stops before tier ${tier}`);
      const r = step.node.requires;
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

test('a nation of history evolves into nations of its own part of the world, or into a what-if nation', () => {
  const s = later('modern', n => n.name === 'United States'), next = transformOptions(s.state, s.playerId).filter(o => o.isNext).map(o => o.node.name);
  assert.ok(next.includes('Sol Concordance (Americas)') && next.includes('Lunar Charter Republic'), next.join(', '));
  assert.ok(!next.includes('Neo-Mongol Void-Horde') && !next.includes('Celestial Sino-Steppe Mandate'), next.join(', '));
});

test('the rule of its own part of the world still holds after a nation has changed its form', () => {
  const s = later('medieval', n => n.name === 'Kingdom of France'), id = s.playerId;
  const st = structuredClone(s.state), first = transformOptions(st, id).filter(o => o.isNext && !o.node.fictional)[0].node;
  st.nationTransformations[id] = { current: first.id, history: [{ id: first.id, from: 'Kingdom of France' }] };
  const next = transformOptions(st, id).filter(o => o.isNext && o.far > 0).sort((a, b) => a.far - b.far);
  assert.ok(next.length >= 1); assert.ok(next.slice(1).every(o => o.far <= 40), next.map(o => `${o.node.name} ${Math.round(o.far)}`).join(', '));
});
