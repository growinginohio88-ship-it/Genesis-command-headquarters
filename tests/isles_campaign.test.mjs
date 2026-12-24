import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.__HOE_CAMPAIGN = 'isles';
const B = '../honor-of-empires/web/src/';
const { Session } = await import(B + 'sim/session.js');
const { historicalRealms, generateHistoricalWorld, terr } = await import(B + 'sim/world.js');
const { evaluateVictoryProgress } = await import(B + 'sim/victory.js');
const { TERRITORIES, IS_ISLES } = await import(B + 'data/active_map.js');
const { ISLES_CHOICES, ISLES_GOAL } = await import(B + 'data/isles_campaign.js');
const { ISLES_LESSONS, firstPrize } = await import(B + 'ui/isles_lessons.js');
const { pairKey } = await import(B + 'sim/util.js');

const open = (id, difficulty = 'Story') => {
  const nation = historicalRealms('medieval').find(n => n.id === id);
  const settings = { startEra: 'medieval', placement: 'Realistic', campaign: 'isles', selectedNationId: id, difficulty, aiDensity: 'Full', nationSize: 'Historical', aiMix: 'Historical', startingResources: 'Standard', disastersEnabled: true, wondersEnabled: true };
  return Session.newGame({ settings, people: nation.people, playerName: nation.name, homelandId: nation.capitalId, seed: 7, world: generateHistoricalWorld({ seed: 7, ...settings }) });
};

test('the map has 55 provinces, every link works both ways, and only Man needs a ship', () => {
  assert.equal(IS_ISLES, true); assert.equal(TERRITORIES.length, 55);
  for (const t of TERRITORIES) for (const n of t.adj) assert.ok(terr(n).adj.includes(t.id), `${t.name} and ${terr(n)?.name}`);
  const seen = new Set([TERRITORIES[0].id]), todo = [...seen]; while (todo.length) for (const n of terr(todo.pop()).adj) if (!seen.has(n)) { seen.add(n); todo.push(n); }
  assert.deepEqual(TERRITORIES.filter(t => !seen.has(t.id)).map(t => t.name), ['Isle of Man']);
});

test('every nation offered can be played, and each province belongs to a realm of 1300', () => {
  for (const c of ISLES_CHOICES) {
    const s = open(c.id), st = s.state;
    assert.equal(st.civilizations[s.playerId].displayName, c.name);
    assert.ok(Object.values(st.territories).every(t => t.owner), c.name);
    assert.ok(firstPrize(st, s.playerId), `${c.name} has a first prize`);
  }
});

test('Scotland opens with Wallace and Bruce, and the first prize is Edinburgh', () => {
  const s = open('nat_medieval_094'), st = s.state, names = Object.values(st.greatPeople).filter(g => g.civId === s.playerId).map(g => g.name);
  assert.ok(names.includes('William Wallace') && names.includes('Robert the Bruce'));
  const prize = firstPrize(st, s.playerId); assert.equal(st.cities[prize.id].name, 'Edinburgh');
  assert.equal(st.civilizations[prize.owner].displayName, 'Kingdom of England');
});

test('every lesson can be read at any moment and has a way to be finished', () => {
  const s = open('realm_medieval_kingdom_of_connacht');
  for (const l of ISLES_LESSONS) {
    const text = l.message(s.state, s.playerId); assert.ok(text.length > 30 && !/undefined|null|NaN/.test(text), l.id);
    assert.ok(l.look || l.orders.length || l.check || l.since || l.gain, l.id);
  }
  assert.equal(new Set(ISLES_LESSONS.map(l => l.id)).size, ISLES_LESSONS.length);
});

test('victory is 75% of the provinces, or homage or conquest of every rival', () => {
  const s = open('nat_medieval_094'), pid = s.playerId;
  assert.equal(evaluateVictoryProgress(s.state, pid).achieved, null);
  const land = structuredClone(s.state), goal = Math.ceil(55 * ISLES_GOAL); let n = Object.values(land.territories).filter(t => t.owner === pid).length;
  for (const t of Object.values(land.territories)) if (n < goal && t.owner !== pid) { t.owner = pid; n++; }
  assert.equal(evaluateVictoryProgress(land, pid).achieved.id, 'isles_crown');
  const kings = structuredClone(s.state);
  for (const c of Object.values(kings.civilizations)) if (c.id !== pid) kings.diplomacy[pairKey(pid, c.id)] = { ...kings.diplomacy[pairKey(pid, c.id)], overlord: pid };
  for (const r of Object.values(kings.diplomacy)) if (r.overlord && r.overlord !== pid) delete r.overlord;
  assert.equal(evaluateVictoryProgress(kings, pid).achieved.id, 'isles_overlord');
});

test('rulers and heirs carry the names of their own people through the years', async () => {
  const s = open('nat_medieval_094');
  for (let i = 0; i < 40; i++) await s.endTurn();
  const strange = /Shen|Abi-|Qin|Ramses|Hanno|Khufu|Sun Tzu|Zimri/;
  for (const [id, g] of Object.entries(s.state.governance)) for (const p of [g.ruler, ...(g.heirs || [])]) if (p) assert.ok(!strange.test(p.name), `${s.state.civilizations[id]?.displayName}: ${p.name}`);
});
