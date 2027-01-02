/**
 * Diplomacy refinement — each nation's own opinion with reasons, claims, war goals and wars of independence.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { MAP, terr } from '../honor-of-empires/web/src/sim/world.js';
import { opinionOf, opinionReasons, addOpinion, opinionYear, opinionContext, grievances } from '../honor-of-empires/web/src/sim/opinion.js';
import { claimsOf, claimOn, noteCapture, startForge, claimsTurn, renounceClaims } from '../honor-of-empires/web/src/sim/claims.js';
import { availableWarGoals, goalHeld, warGoalTurn, peaceCostFactor } from '../honor-of-empires/web/src/sim/war_goals.js';
import { evaluatePeaceDeal } from '../honor-of-empires/web/src/sim/peace.js';
import { declareWar, makePeace } from '../honor-of-empires/web/src/sim/systems.js';
import { validateOrder } from '../honor-of-empires/web/src/sim/orders.js';
import { territoryPeaceCost } from '../honor-of-empires/web/src/sim/peace.js';
import { unrestTurn, stabilityBreakdown } from '../honor-of-empires/web/src/sim/administration.js';
import { SEPARATISTS } from '../honor-of-empires/web/src/data/administration.js';
import { CLAIMS, OPINION } from '../honor-of-empires/web/src/data/diplomacy.js';
import { diplomacyPanelHtml } from '../honor-of-empires/web/src/ui/statecraft_panels.js';

const byName = (n) => MAP.ids.find(id => terr(id).name === n);
/** Two neighbouring realms: c (the player, around Rome) and d (the land just beyond), plus a bystander e. */
function world() {
  const cap = byName('Rome'); const mine = [cap, byName('Apennines')];
  const border = [byName('Florence'), byName('Naples')];
  const far = byName('Parma'); // borders Florence, not the player's land
  const territories = {};
  for (const id of MAP.ids) territories[id] = { id, owner: null, pop: 10, integration: 100, cultureId: terr(id).cultureId, faith: 'REL_CATHOLIC' };
  for (const id of mine) Object.assign(territories[id], { owner: 'c', cultureId: 'player' });
  for (const id of border) territories[id].owner = 'd';
  territories[far].owner = 'e';
  const civ = (id, extra) => ({ id, alive: true, displayName: id.toUpperCase(), eraId: 'medieval', government: 'monarchy', faith: 'REL_CATHOLIC', stability: 60, cultureId: 'italic', ...extra });
  return {
    turn: 40, meta: { seed: 9, nextIds: { news: 1, army: 1, civ: 1 } }, playerCivilizationId: 'c', calendar: { eraId: 'medieval' },
    civilizations: { c: civ('c', { isPlayer: true, capitalId: cap }), d: civ('d', { capitalId: border[0], cultureId: 'germanic' }), e: civ('e', { capitalId: far }) },
    research: { c: { known: ['code_of_laws', 'feudalism'] }, d: { known: [] }, e: { known: [] } },
    resources: { c: { influence: 500, gold: 500 }, d: { influence: 100, gold: 100 }, e: { influence: 100, gold: 100 } },
    territories, cities: {}, armies: {}, diplomacy: {}, councils: {}, greatPeople: {}, organisations: {}, wonders: { built: {} },
    lawsAndDecisions: { c: { laws: [] }, d: { laws: [] }, e: { laws: [] } }, nationTransformations: {}, production: {},
    _ids: { mine, border, far },
  };
}

test('each side has its own opinion, made of reasons that add up; old relations and outside changes are explained', () => {
  const s = world();
  s.diplomacy['c|d'] = { status: 'peace', opinion: 12, trade: false, since: 1 }; // a relation from an older save
  assert.equal(opinionOf(s, 'd', 'c'), 12, 'an old relation reads its old number');
  addOpinion(s, 'd', 'c', 'denounced', -25);
  assert.equal(Math.round(opinionOf(s, 'd', 'c')), -13, 'the denounced side remembers it');
  assert.equal(Math.round(opinionOf(s, 'c', 'd')), 12, 'the other side does not');
  assert.deepEqual(opinionReasons(s, 'd', 'c').map(r => r.label), ['Denounced us', 'Past dealings']);
  s.diplomacy['c|d'].opinion += 4; // a change made elsewhere straight on the shared number
  const r = opinionReasons(s, 'd', 'c');
  assert.ok(r.some(x => x.label === 'Other dealings' && x.value === 4), 'shown as other dealings');
  assert.equal(Math.round(r.reduce((a, x) => a + x.value, 0)), Math.round(opinionOf(s, 'd', 'c')), 'reasons add up to the number');
  assert.equal(grievances(s, 'd', 'c')[0].id, 'denounced', 'a denouncement is a grievance (a cause for retaliation)');
  // gifts are capped at +15 at a time and fade
  for (let i = 0; i < 4; i++) addOpinion(s, 'd', 'c', 'gifts', 18, { cap: OPINION.giftCap });
  assert.equal(s.diplomacy['c|d'].views.d.gifts, OPINION.giftCap);
  // a year of trade and a shared faith builds both sides exactly like the old single number did
  const t = world(); t.diplomacy['c|d'] = { status: 'peace', opinion: 0, trade: true, since: 1 };
  for (const r of Object.values(t.resources)) r.influence = 100; // equal weight in the world: no respect on either side
  const ctx = opinionContext(t); let old = 0;
  for (let i = 0; i < 10; i++) { opinionYear(t, t.diplomacy['c|d'], 'c', 'd', 5, ctx); old = old * Math.pow(0.98, 5) + (0.6 + 0.3) * 5; }
  assert.ok(Math.abs(opinionOf(t, 'c', 'd') - old) < 0.01 && Math.abs(t.diplomacy['c|d'].opinion - old) < 0.01, `same dynamics (${opinionOf(t, 'c', 'd')} vs ${old})`);
});

test('claims: lost land, our people across the border, forging (they know) and renouncing', () => {
  const s = world(); const { border } = s._ids;
  assert.ok(claimsOf(s, 'c', { holder: 'd' }).length === 0);
  // our people across the border, under another people's rule
  s.territories[border[1]].cultureId = 'player';
  assert.equal(claimOn(s, 'c', border[1])?.kind, 'kin');
  // a province lost in war stays claimed
  noteCapture(s, s._ids.mine[1], 'c', 'd'); s.territories[s._ids.mine[1]].owner = 'd';
  assert.equal(claimOn(s, 'c', s._ids.mine[1])?.kind, 'lost');
  assert.equal(s.claims.c[s._ids.mine[1]].until, s.turn + CLAIMS.lostTurns);
  // forging: validated as an order, takes four turns, and the target knows
  const o = { orderId: 'x', expectedTurn: s.turn, civId: 'c', type: 'diplomacy', action: 'fabricate_claim', targetCivId: 'd', territoryId: border[0] };
  assert.equal(validateOrder(o, s, []), true);
  const remote = MAP.ids.find(id => !s.territories[id].owner && ![...(terr(id).adj || []), ...(terr(id).sea || [])].some(n => s.territories[n]?.owner === 'c'));
  s.territories[remote].owner = 'e';
  assert.match(String(validateOrder({ ...o, territoryId: remote, targetCivId: 'e' }, s, [])), /border/);
  startForge(s, 'c', border[0], () => {});
  assert.ok(opinionOf(s, 'd', 'c') <= CLAIMS.forgeOpinion);
  s.turn += CLAIMS.forgeTurns; claimsTurn(s, () => {});
  assert.equal(claimOn(s, 'c', border[0])?.kind, 'forged');
  const before = opinionOf(s, 'd', 'c');
  renounceClaims(s, 'c', 'd', () => {});
  assert.equal(claimsOf(s, 'c', { holder: 'd' }).length, 0, 'stored and living claims are dropped');
  assert.ok(opinionOf(s, 'd', 'c') > before, 'renouncing mends their opinion');
});

test('war goals: a just cause is lighter at home and abroad, holding the claim scores, and the peace table is cheaper', () => {
  const s = world(); const { border } = s._ids;
  s.claims = { c: { [border[1]]: { kind: 'forged', since: 30, until: 80 } } };
  const goals = availableWarGoals(s, 'c', 'd');
  assert.ok(goals.find(g => g.id === 'claim' && g.target === border[1]).ok === true);
  assert.equal(goals.find(g => g.id === 'conquest').ok, true, 'conquest is always open');
  assert.match(String(goals.find(g => g.id === 'retaliation').ok), /grievance/);
  assert.equal(validateOrder({ orderId: 'w', expectedTurn: s.turn, civId: 'c', type: 'diplomacy', action: 'declare_war', targetCivId: 'd', warGoal: 'retaliation' }, s, []) === true, false);
  // a war without a cause: the bystander resents it and the people feel it
  const u = structuredClone(s);
  declareWar(u, 'c', 'd', () => {}, { id: 'conquest' });
  assert.equal(u.diplomacy['c|d'].warGoal.id, 'conquest');
  assert.ok(opinionOf(u, 'e', 'c') <= -10, 'neighbors think less of an aggressor without a cause');
  assert.ok((u.civilizations.c.stabilityMods || []).some(m => m.amount < 0), 'a fading stability hit at home');
  // the same war pressing a claim: no stability hit, a lighter look abroad, and it weighs half on stability
  declareWar(s, 'c', 'd', () => {}); // no goal given: the best just cause is picked
  const rel = s.diplomacy['c|d'];
  assert.equal(rel.warGoal.id, 'claim'); assert.equal(rel.warGoal.target, border[1]);
  assert.ok(!(s.civilizations.c.stabilityMods || []).some(m => m.amount < 0));
  assert.ok(opinionOf(s, 'e', 'c') > opinionOf(u, 'e', 'c'));
  assert.match(stabilityBreakdown(s, 'c').rows.find(r => r.kind === 'war').label, /just cause/);
  assert.equal(stabilityBreakdown(s, 'c').rows.find(r => r.kind === 'war').value, -2);
  // the claimed province is cheaper at the peace table, and holding it builds war score
  assert.ok(territoryPeaceCost(s, border[1], 'd', 'c') < territoryPeaceCost(s, border[1], 'd'));
  assert.equal(peaceCostFactor(s, 'c', 'd', { tid: border[1] }), CLAIMS.peaceDiscount);
  s.territories[border[1]].owner = 'c'; warGoalTurn(s);
  assert.ok(goalHeld(s, rel) && rel.warScore.c === 1);
  // peace: the goal is achieved, influence and a stability lift follow
  const inf = s.resources.c.influence;
  makePeace(s, 'c', 'd');
  assert.ok(s.resources.c.influence > inf && s.civilizations.c.stabilityMods.some(m => m.label === 'War goal achieved'));
  assert.ok(!s.diplomacy['c|d'].warGoal);
  assert.ok(opinionOf(s, 'd', 'c') >= -20, 'peace lifts opinion to at least −20');
});

test('breakaways fight a war of independence: rebel bands become an army, the rulers keep claims, the rebels take peace at once', () => {
  const s = world(); const far = s._ids.mine[1];
  s.civilizations.c.stability = 5; s.civilizations.c.isPlayer = false;
  s.territories[far].integration = 30; s.territories[far].cultureId = 'zz';
  s.territories[far].revolt = { civId: 'c', since: s.turn, turns: 0, progress: 0, idle: 0, causes: [] };
  const spawnArmy = (st, civId, tid, units, name) => { const id = `army-${st.meta.nextIds.army++}`; st.armies[id] = { id, owner: civId, territoryId: tid, units, name }; return id; };
  for (let i = 0; i < SEPARATISTS.revoltTurns + 1; i++) { s.turn++; s.civilizations.c.lastRevolt = s.turn; unrestTurn(s, { say: () => {}, relation: (st, a, b) => (st.diplomacy[[a, b].sort().join('|')] ??= { status: 'peace', opinion: 0 }), declareWar, spawnArmy }); }
  const sep = s.territories[far].owner;
  assert.notEqual(sep, 'c');
  const rel = s.diplomacy[[sep, 'c'].sort().join('|')];
  assert.equal(rel.status, 'war'); assert.equal(rel.warGoal.id, 'independence'); assert.equal(rel.warGoal.by, sep);
  assert.ok(Object.values(s.armies).some(a => a.owner === sep), 'the rebels have an army');
  assert.equal(claimOn(s, 'c', far)?.kind, 'seceded', 'the old rulers can retake it with a just cause');
  assert.equal(evaluatePeaceDeal(s, 'c', sep, {}).willAccept, true, 'the rebels accept peace at once');
});

test('the dossier panel shows both opinions with reasons, claims and the war goals open to the player', () => {
  const s = world(); const { border } = s._ids;
  s.claims = { c: { [border[1]]: { kind: 'lost', since: 30, until: 80 } } };
  addOpinion(s, 'd', 'c', 'denounced', -25);
  const h = diplomacyPanelHtml(s, 'c', 'd', { probe: () => true });
  for (const want of ['THEIR OPINION OF YOU', 'YOUR OPINION OF THEM', 'Denounced us', 'CLAIMS', 'DECLARE WAR · CHOOSE A GOAL', 'RETAKE', 'CONQUEST', 'RENOUNCE CLAIMS']) assert.ok(h.includes(want), want);
  assert.ok(h.includes('"warGoal":"claim"') || h.includes('&quot;warGoal&quot;:&quot;claim&quot;'), 'goal buttons carry the goal in the order');
});

test('saves from the first directional build carry over: per-side reasons, spy-forged claims and old war goals', async () => {
  const { warGoalOf } = await import('../honor-of-empires/web/src/sim/war_goals.js');
  const { diplomaticView } = await import('../honor-of-empires/web/src/sim/diplomacy_depth.js');
  const s = world(); const { border } = s._ids;
  s.diplomacy['c|d'] = { status: 'war', opinion: -20, _directionalBase: -20, since: 30, warScore: {},
    views: { d: { base: -10, reasons: { 'war:30': { label: 'Declared war on us', value: -40, until: 60 } } }, c: { base: -30, reasons: {} } },
    warGoal: { aggressorId: 'c', targetId: 'd', id: 'claim', territoryId: border[1], declaredTurn: 30 } };
  s.claims = { c: { [border[1]]: { targetId: 'd', createdTurn: 30, source: 'espionage' } } };
  assert.equal(opinionOf(s, 'd', 'c'), -20, 'unmigrated pairs read the shared number');
  addOpinion(s, 'd', 'c', 'gifts', 5);
  assert.equal(opinionOf(s, 'd', 'c'), -45, 'd keeps its own base and war reason, plus the gift');
  assert.equal(opinionOf(s, 'c', 'd'), -30);
  assert.ok(diplomaticView(s, 'd', 'c').reasons.some(r => r.id === 'war_declared' && r.value === -40));
  assert.deepEqual(claimOn(s, 'c', border[1]), { tid: border[1], kind: 'forged', holder: 'd', since: 30, until: 30 + CLAIMS.forgedTurns });
  const g = warGoalOf(s.diplomacy['c|d']);
  assert.equal(g.by, 'c'); assert.equal(g.target, border[1]); assert.equal(g.claimKind, 'forged');
  s.territories[border[1]].owner = 'c';
  assert.ok(goalHeld(s, s.diplomacy['c|d']));
});
