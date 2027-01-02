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
const { beginStory, storyBeat, storyNext, storyChoose, prizeOf, storyFor, storyFight, storyBattleEnd } = await import(B + 'sim/isles_story.js');
const { fightBattleRound } = await import(B + 'sim/systems.js');
const { tacticsFor } = await import(B + 'sim/tactics.js');
const { UNIT_BY_ID } = await import(B + 'data/rules.js');
const { availableUnits } = await import(B + 'sim/effects.js');
const { ISLES_ARMORY, ISLES_UNITS } = await import(B + 'data/isles_units.js');
const { islesSceneArt } = await import(B + 'ui/art.js');
const { storyFieldArt } = await import(B + 'ui/tactical_visual.js');
const { existsSync } = await import('node:fs');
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

test('every nation offered can be played, and each province belongs to a realm of 1297', () => {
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

/** Fight the story's battle in one formation until somebody leaves the field. */
const fight = (d, pick) => {
  const f = storyFight(d); assert.equal(f.ok, true, f.reason); const ours = d.story.battle.ours;
  for (let n = 0; n < 30 && d.activeEngagements[f.key]; n++) { if (d.armies[ours]) Object.assign(d.armies[ours], { tactic: pick, battleControl: 'command' }); assert.equal(fightBattleRound(d, d.playerCivilizationId, f.key).ok, true); }
  return storyBattleEnd(d);
};
test('each of five nations has its own story, and every entry of it can be reached whichever way the player chooses', () => {
  assert.equal(new Set(ISLES_CHOICES.map(c => STORIES[c.id])).size, 5);
  for (const c of ISLES_CHOICES) { const met = new Set();
    for (const road of ['history', 'other', 'last']) {
      const s = open(c.id), d = structuredClone(s.state), seen = []; beginStory(d); const st = STORIES[c.id]; assert.equal(storyFor(d), st); let left = 140;
      while (left--) {
        const b = storyBeat(d); if (!b) { const next = st.years.find(x => !d.story.seen.includes(x.scene || x.battle) && x.year > d.calendar.year); if (!next) break; d.story.closed = false; d.calendar.year = next.year; d.turn++; continue; }
        seen.push(b.id); met.add(b.id); assert.ok(!/undefined|null|NaN|\{\w+\}/.test([b.title, b.text, b.goal, b.was, b.lesson].filter(Boolean).join(' ')), `${c.name} ${b.id}`);
        if (b.kind === 'task') { d.story.at++; if (d.story.at >= st.beats.length) d.story.closed = true; d.turn++; continue; }
        if (b.kind === 'battle') { const r = fight(d, 'shield_wall'); assert.equal(r.ok, true, b.id); continue; }
        assert.ok(b.choices.length >= 2 && b.choices.some(x => x.history) && b.choices.some(x => !x.history), `${c.name} ${b.id} lets history change`);
        const pick = road === 'history' ? b.choices.find(x => x.history) : road === 'other' ? b.choices.find(x => !x.history) : b.choices.at(-1), r = storyChoose(d, pick.i); assert.equal(r.ok, true, `${c.name} ${b.id} ${pick.label} ${r.reason}`); d.turn++;
      }
      assert.ok(left > 0 && seen.length >= 20, `${c.name} reaches its end (${seen.length})`); assert.equal(new Set(d.story.seen).size, d.story.seen.length);
    }
    assert.ok(met.size >= 24, `${c.name}: ${met.size}`);
  }
  for (const [id, t] of Object.entries(TASKS)) assert.ok(t.goal && (t.at?.length || t.on === 'map' || id === 'win'), id);
});

test('the formation a captain teaches wins the historic battle, and the wrong one can lose it', () => {
  const named = { 'Shield Wall': 'shield_wall', Charge: 'charge', Flank: 'flank', Skirmish: 'skirmish', 'Ramming Attack': 'ramming' }; let battles = 0, lost = 0;
  for (const c of ISLES_CHOICES) { const st = STORIES[c.id], start = open(c.id, 'Classic').state;
    for (const b of [...st.beats, ...st.years].filter(x => x.battle)) {
      const ready = () => { const d = structuredClone(start); beginStory(d); const at = st.beats.indexOf(b); if (at >= 0) d.story.at = at; else { d.calendar.year = b.year; d.story.seen = st.years.filter(x => x !== b).map(x => x.scene || x.battle); } for (const w of [b.when || []].flat()) d.story.flags[w] = 1; return d; };
      const taught = Object.entries(named).filter(([name]) => b.lesson.includes(name)).map(x => x[1]); if (b.battle === 'bannockburn_e') taught.push('flank'); assert.equal(taught.length, 1, b.battle); battles++;
      const probe = ready(), f = storyFight(probe); assert.equal(f.ok, true, b.battle); const choices = tacticsFor(probe, probe.armies[probe.story.battle.ours]).map(x => x[0]); assert.ok(choices.includes(taught[0]), `${b.battle}: ${taught[0]} can be chosen`);
      assert.equal(fight(ready(), taught[0]).won, true, `${b.battle} is won with ${taught[0]}`);
      if (choices.filter(x => x !== taught[0]).some(x => !fight(ready(), x).won)) lost++;
    } }
  assert.equal(battles, 10); assert.equal(lost, battles);
});

test('leaving the field of a story battle is not a victory', () => {
  const s = open('nat_medieval_094'), d = structuredClone(s.state), st = STORIES.nat_medieval_094; beginStory(d); d.story.at = st.beats.findIndex(b => b.battle); assert.equal(storyFight(d).ok, true);
  const k = d.story.battle; delete d.activeEngagements[k.key]; d.armies[k.ours].territoryId = Object.values(d.territories).find(t => t.owner === s.playerId && t.id !== k.at).id; assert.equal(storyBattleEnd(d).won, false);
});

test('the Isles raise only the soldiers of their own time, and every scene and field has a picture', () => {
  for (const c of ISLES_CHOICES) { const s = open(c.id); for (const u of availableUnits(s.state, s.playerId)) assert.ok(u.special || ISLES_ARMORY.has(u.id), `${c.name}: ${u.id}`); }
  for (const id of ISLES_ARMORY) assert.ok(UNIT_BY_ID[id], id); assert.equal(ISLES_UNITS.length, 8);
  const file = p => existsSync(new URL(B + '..' + p.slice(1), import.meta.url));
  for (const st of Object.values(STORIES)) for (const b of [...st.beats, ...st.years]) { const id = b.scene || b.battle; if (!id) continue; assert.ok(file(islesSceneArt(b.art || id)), `${id} has a scene`); if (b.battle && storyFieldArt(id)) assert.ok(file(storyFieldArt(id)), `${id} has a field`); }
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
  const homage = evaluateVictoryProgress(kings, pid); assert.equal(homage.paths.find(p => p.id === 'isles_overlord').won, true); assert.ok(homage.achieved); // sworn land counts toward the goal too, so either name may win the day
});

test('rulers and heirs carry the names of their own people through the years', async () => {
  const s = open('nat_medieval_094');
  for (let i = 0; i < 40; i++) await s.endTurn();
  const strange = /Shen|Abi-|Qin|Ramses|Hanno|Khufu|Sun Tzu|Zimri/;
  for (const [id, g] of Object.entries(s.state.governance)) for (const p of [g.ruler, ...(g.heirs || [])]) if (p) assert.ok(!strange.test(p.name), `${s.state.civilizations[id]?.displayName}: ${p.name}`);
});
