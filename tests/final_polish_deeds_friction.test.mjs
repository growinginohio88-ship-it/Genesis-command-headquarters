import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
const R = '../honor-of-empires/web/src/', root = new URL('../honor-of-empires/web/', import.meta.url);
const { DEED_TRAITS, traitText } = await import(R + 'data/deed_traits.js');
const { Session, previewWorld } = await import(R + 'sim/session.js');
const { historicalRealms } = await import(R + 'sim/world.js');
const { deed, earnedTraits, deedStrengthPct, deedAttributes, deedNationEffects } = await import(R + 'sim/deeds.js');
const { FRICTION_EVENTS } = await import(R + 'data/friction_events.js');
const { plunder, plunderValue } = await import(R + 'sim/plunder.js');
const { TEMPERS, temperIdOf } = await import(R + 'sim/temperament.js');
const { TACTICS, tacticBeats, ERAS } = await import(R + 'data/rules.js');
const { tacticsFor } = await import(R + 'sim/tactics.js');
const { evaluateVictoryProgress, HEGEMONY_INFLUENCE } = await import(R + 'sim/victory.js');
const { eventStillSrc } = await import(R + 'ui/event_art.js');
const { councilHandles } = await import(R + 'sim/council_help.js');

function start(era = 'iron', extra = {}) {
  const base = { difficulty: 'Classic', aiDensity: 'Medium', aiMix: 'Balanced Mix', naturalDisasters: true, wondersEnabled: true, pace: 'Standard', eventsMode: 'Standard', startingResources: 'Standard', customCapitalName: '', customColorHex: '', customFlagMotif: '', customTraits: [], startEra: era, seed: 77, people: 'Plains People', selectedNationId: null, ...extra };
  if (era === 'ancient') Object.assign(base, { placement: 'Historical', nationSize: 'Single' });
  else { const n = historicalRealms(era).filter(x => !x.otherCentury && x.power === 1).at(-1); Object.assign(base, { placement: 'Realistic', nationSize: 'Historical', selectedNationId: n.id, people: n.people, startYear: null }); }
  const pv = previewWorld(base); return Session.newGame({ settings: base, people: base.people, playerName: 'Test', homelandId: pv.eligible[0], seed: pv.seed, world: pv.world });
}
test('every earned trait has a deed, three rising grades and a real effect', () => {
  assert.ok(DEED_TRAITS.length >= 80); assert.equal(new Set(DEED_TRAITS.map(t => t.id)).size, DEED_TRAITS.length);
  for (const t of DEED_TRAITS) { assert.ok(t.at.length === 3 && t.at[0] < t.at[1] && t.at[1] < t.at[2], t.id); assert.ok(traitText(t, 1).length > 4 && traitText(t, 3) !== traitText(t, 1), t.id); }
});
test('a commander becomes a Night Fighter by winning at night, and is stronger only at night', () => {
  const S = start(), s = structuredClone(S.state), id = s.playerCivilizationId, a = Object.values(s.armies).find(x => x.owner === id), gp = Object.values(s.greatPeople).find(g => g.civId === id && g.alive);
  a.generalId = gp.id; const before = deedAttributes(gp).military; deed(s, gp, 'win_night', 1); assert.equal(earnedTraits(gp)[0].trait.id, 'night_fighter'); deed(s, gp, 'win_night', 2); assert.equal(gp.earned.night_fighter, 2);
  assert.equal(deedStrengthPct(s, a, { circumstance: 'night' }), 18); assert.equal(deedStrengthPct(s, a, { circumstance: null }), 0);
  gp.commanderRank = 5; assert.ok(deedAttributes(gp).military > before); // rank raises the commander too
});
test('a ruler’s name changes the nation, and the nation keeps the fame', () => {
  const s = structuredClone(start().state), id = Object.keys(s.civilizations).find(k => s.greatPeople[s.civilizations[k].leaderGpId]), gp = s.greatPeople[s.civilizations[id].leaderGpId];
  const had = s.civilizations[id].renown || 0; deed(s, gp, 'laws', 3); assert.ok(deedNationEffects(s, id).stability > 0); assert.ok(s.civilizations[id].renown > had);
});
test('a sack takes real gold from the victim, and soldiers can be given it', () => {
  const s = structuredClone(start().state), id = s.playerCivilizationId, t = Object.values(s.territories).find(x => x.owner && x.owner !== id && s.civilizations[x.owner].capitalId === x.id), a = Object.values(s.armies).find(x => x.owner === id); s.resources[t.owner].gold = 1000;
  const v = plunderValue(s, t.id, 'sack'); assert.ok(v.gold > 300); a.morale = 40; const mine = s.resources[id].gold; s.civilizations[id].spoils = 'soldiers';
  const p = plunder(s, { by: id, tid: t.id, kind: 'sack', armies: [a] }); assert.equal(s.resources[id].gold, mine); assert.ok(p.soldiers > 300 && a.morale > 40); assert.ok(Math.abs(s.resources[t.owner].gold - (1000 - v.gold)) < 1);
});
test('leaders differ: most are careful, some love war, and the same person always leads the same way', () => {
  const s = structuredClone(start('modern').state), n = {}; for (const c of Object.values(s.civilizations)) if (!c.isPlayer) { const t = temperIdOf(s, c.id); assert.equal(t, temperIdOf(s, c.id)); n[t] = (n[t] || 0) + 1; }
  assert.ok(n.cautious > n.bold && n.cautious > (n.warmonger || 0) * 3); assert.ok(n.warmonger >= 1 && n.bold >= 3); assert.ok(Object.keys(n).length >= 5 && Object.keys(n).every(k => TEMPERS[k]));
});
test('every quarrel offers three ways out, one of them peaceful, and has a painting', () => {
  for (const e of FRICTION_EVENTS) { assert.equal(e.choices.length, 3, e.id); assert.ok(e.choices.some(c => !c.friction.war && !(c.friction.provoke > .3)), e.id); assert.ok(existsSync(new URL(eventStillSrc(e.id).slice(2), root)), e.id); }
  for (const era of ERAS) assert.ok(FRICTION_EVENTS.filter(e => e.eras.includes(era.id)).length >= 3, era.id);
});
test('a young nation is offered its first quarrel, and can win a city with it', async () => {
  const S = start('ancient'), pid = S.state.playerCivilizationId; await S.endTurn(); const ev = S.state.histEvents.pending[pid];
  if (!ev) return; // an island start has no neighbour to quarrel with
  assert.equal(ev.id, 'fr_smoke'); S.instant = true; const r = S.order({ type: 'resolve_event', eventId: ev.id, choiceIdx: 0 }); assert.ok(r.accepted, r.reason);
  assert.ok(Object.values(S.state.diplomacy).some(x => x.status === 'war')); const a = Object.values(S.state.armies).find(x => x.owner === pid); assert.ok(a.units.warriors >= 4);
});
test('every land tactic of an age beats something and is beaten by something', () => {
  for (const era of ERAS) { const pool = tacticsFor({ civilizations: { a: { eraId: era.id } } }, { owner: 'a', units: { warriors: 1 } }).map(x => x[0]);
    for (const id of pool) { assert.ok(pool.some(x => tacticBeats(id, x)), `${era.id}: ${id} beats nothing`); assert.ok(pool.some(x => tacticBeats(x, id)), `${era.id}: nothing beats ${id}`); } }
  assert.ok(TACTICS.charge);
});
test('victory is absolute: a rival who comes close stands in the way, and influence must be earned', () => {
  assert.ok(HEGEMONY_INFLUENCE >= 5000); const s = structuredClone(start('modern').state), id = s.playerCivilizationId, foe = Object.keys(s.civilizations).find(x => x !== id);
  for (const o of Object.keys(s.civilizations)) if (o !== id && o !== foe) { const k = [id, o].sort().join('|'); s.diplomacy[k] = { ...(s.diplomacy[k] || { opinion: 50 }), status: 'alliance' }; }
  s.resources[id].influence = 6000; s.resources[foe].influence = 4000; const path = () => evaluateVictoryProgress(s, id).paths.find(p => p.id === 'diplomatic');
  assert.equal(path().won, false); assert.equal(path().rival.civId, foe); s.resources[foe].influence = 100; assert.equal(path().won, true);
});
test('the council can take the everyday work, and never starts a war', () => {
  const S = start('medieval'), id = S.state.playerCivilizationId, wars = JSON.stringify(Object.entries(S.state.diplomacy).filter(([, r]) => r.status === 'war').map(x => x[0])); let r; S.commitImmediate(d => (r = councilHandles(d, id)));
  assert.ok(r.done.length); assert.ok(S.state.research[id].current); assert.equal(JSON.stringify(Object.entries(S.state.diplomacy).filter(([, x]) => x.status === 'war').map(x => x[0])), wars);
});

test('a battle fought before Christ is dated BC in its report', async () => {
  const src = (await import('node:fs')).readFileSync(new URL('../honor-of-empires/web/src/sim/battle_reports.js', import.meta.url), 'utf8');
  const year = new Function(src.match(/function formatYear\(cal\) \{[\s\S]*?\n\}/)[0] + 'return formatYear')();
  assert.equal(year({ year: 4429, yearEra: 'BC' }), '4429 BC'); assert.equal(year({ year: 1200, yearEra: 'AD' }), 'AD 1200');
});
