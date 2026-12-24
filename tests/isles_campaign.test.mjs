import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.__HOE_CAMPAIGN = 'isles';
const B = '../honor-of-empires/web/src/';
const { Session } = await import(B + 'sim/session.js');
const { historicalRealms, generateHistoricalWorld, terr } = await import(B + 'sim/world.js');
const { evaluateVictoryProgress } = await import(B + 'sim/victory.js');
const { TERRITORIES, IS_ISLES } = await import(B + 'data/active_map.js');
const { ISLES_CHOICES } = await import(B + 'data/isles_campaign.js');
const { STORIES, TASKS } = await import(B + 'data/isles_story.js');
const { beginStory, storyBeat, storyNext, storyChoose, prizeOf, storyFor } = await import(B + 'sim/isles_story.js');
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
    assert.ok(prizeOf(st), `${c.name} has a first prize`);
  }
});

test('Scotland opens with Wallace and Bruce, and the first prize is Edinburgh', () => {
  const s = open('nat_medieval_094'), st = s.state, names = Object.values(st.greatPeople).filter(g => g.civId === s.playerId).map(g => g.name);
  assert.ok(names.includes('William Wallace') && names.includes('Robert the Bruce'));
  const prize = prizeOf(st); assert.equal(st.cities[prize.id].name, 'Edinburgh');
  assert.equal(st.civilizations[prize.owner].displayName, 'Kingdom of England');
});

test('each nation has its own story, and every beat of it can be reached whichever way the player chooses', () => {
  assert.equal(new Set(ISLES_CHOICES.map(c => STORIES[c.id])).size, 4);
  for (const c of ISLES_CHOICES) for (const road of ['history', 'other']) {
    const s = open(c.id), seen = []; s.commitImmediate(d => { beginStory(d); return { ok: true }; });
    assert.equal(storyFor(s.state), STORIES[c.id]); let left = 60;
    for (let b; left-- && (b = storyBeat(s.state));) {
      seen.push(b.id); assert.ok(!/undefined|null|NaN|\{\w+\}/.test([b.title, b.text, b.goal, b.was].filter(Boolean).join(' ')), `${c.name} ${b.id}`);
      if (b.kind === 'task') { s.commitImmediate(d => { storyNext(d, true); return { ok: true }; }); continue; }
      assert.ok(b.choices.length >= 2 && b.choices.some(x => x.history) && b.choices.some(x => !x.history), `${c.name} ${b.id} lets history change`);
      const pick = b.choices.find(x => road === 'history' ? x.history : !x.history);
      assert.equal(s.commitImmediate(d => storyChoose(d, pick.i))?.ok, true, `${c.name} ${b.id} ${pick.label}`);
    }
    assert.ok(left > 0 && seen.length >= 15, `${c.name} reaches its end`);
    assert.ok(s.state.story.path.length >= 3 && s.state.story.path.every(x => !!x.history === (road === 'history')));
  }
  for (const [id, t] of Object.entries(TASKS)) assert.ok(t.goal && (t.at?.length || t.on === 'map' || id === 'win'), id);
});

test('victory comes at the number of provinces the story asks for, or by homage or conquest of every rival', () => {
  const s = open('nat_medieval_094'), pid = s.playerId; s.commitImmediate(d => { beginStory(d); return { ok: true }; });
  assert.equal(evaluateVictoryProgress(s.state, pid).achieved, null);
  const land = structuredClone(s.state), goal = STORIES.nat_medieval_094.goal; let n = Object.values(land.territories).filter(t => t.owner === pid).length;
  assert.ok(n < goal);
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
