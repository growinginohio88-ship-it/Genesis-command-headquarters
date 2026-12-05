/**
 * R07 — Religion: gradual multi-faith provinces, tech-only adoption, faith-specific clergy, heads of faith with a
 * unique papacy, missions (missionary vs not), institutions, pilgrimages and a fogged map overlay.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { FAITHS, FAITH_BY_ID } from '../honor-of-empires/web/src/data/faiths.js';
import { CLERGY_LADDERS, FAITH_HEADS, INSTITUTIONS, REL_ACTIONS } from '../honor-of-empires/web/src/data/religion_r07.js';
import { faithShares, shiftFaith, syncShares, religionOverlay } from '../honor-of-empires/web/src/sim/faith_shares.js';
import { clergyLadder, isMissionaryFaith, missionTargetOk, runReligiousAction, religionPressure, updateFaithHeads, faithHeadOf, institutionKindFor, religionEffects, ensureReligionState } from '../honor-of-empires/web/src/sim/religion.js';
import { faithAvailable, faithUnrest, territoryMods } from '../honor-of-empires/web/src/sim/effects.js';
import { careerRankTitle } from '../honor-of-empires/web/src/sim/great_people.js';
import { stabilityBreakdown } from '../honor-of-empires/web/src/sim/administration.js';
import { MAP, terr } from '../honor-of-empires/web/src/sim/world.js';
import { Session, previewWorld } from '../honor-of-empires/web/src/sim/session.js';
import { religionPanelHtml } from '../honor-of-empires/web/src/ui/statecraft_panels.js';

const byName = (n) => MAP.ids.find(id => terr(id).name === n);
function world({ faith = 'REL_CATHOLIC', capName = 'Rome', known = ['theology', 'philosophy', 'polytheism'] } = {}) {
  const cap = byName(capName); const ids = [cap, ...terr(cap).adj.slice(0, 3)];
  const territories = {};
  for (const id of MAP.ids) territories[id] = { id, owner: null, pop: 10, integration: 100, cultureId: terr(id).cultureId, faith: 'REL_EARTH_MOTHER' };
  for (const id of ids) Object.assign(territories[id], { owner: 'c', faith });
  return {
    turn: 40, meta: { seed: 9, nextIds: {} }, playerCivilizationId: 'c',
    civilizations: {
      c: { id: 'c', alive: true, isPlayer: true, displayName: 'Holy Realm', eraId: 'medieval', government: 'monarchy', capitalId: cap, faith, stability: 60 },
      d: { id: 'd', alive: true, displayName: 'Neighbours', eraId: 'medieval', government: 'monarchy', capitalId: terr(cap).adj[5] ?? null, faith: 'REL_CATHOLIC', stability: 60 },
    },
    research: { c: { known: [...known] }, d: { known: [] } }, resources: { c: { influence: 500, gold: 2000, stone: 500, food: 100, wood: 100 }, d: { influence: 100, gold: 100 } },
    territories, cities: { [cap]: { territoryId: cap, name: capName, level: 3, buildings: [], garrison: {} } }, armies: {}, diplomacy: {}, councils: {}, greatPeople: {},
    lawsAndDecisions: { c: { laws: [] }, d: { laws: [] } }, nationTransformations: {}, organisations: {}, wonders: { built: {} },
  };
}

test('every faith has its own five clergy ranks; heads, seats and institutions are valid', () => {
  const generic = ['Novice', 'Priest', 'Bishop', 'Archbishop', 'Patriarch'];
  const seen = new Set();
  for (const f of FAITHS) {
    const l = clergyLadder(f.id); assert.equal(l.length, 5, f.id);
    if (!f.folk) seen.add(l.join('|'));
  }
  assert.ok(seen.size >= 20, `distinct ladders (${seen.size})`);
  assert.ok(!seen.has(generic.join('|')), 'no faith uses the old generic ladder');
  assert.notDeepEqual(clergyLadder('REL_CATHOLIC'), clergyLadder('REL_SUNNI'));
  for (const [fid, H] of Object.entries(FAITH_HEADS)) { assert.ok(FAITH_BY_ID[fid], fid); for (const n of H.seats || []) assert.ok(byName(n), `${fid} seat ${n} is on the map`); }
  assert.equal(Object.values(FAITH_HEADS).filter(h => h.unique).length, 1, 'one unique office: the papacy');
  assert.equal(FAITH_HEADS.REL_CATHOLIC.title, 'Pope');
  for (const f of FAITHS) assert.ok(INSTITUTIONS[institutionKindFor(f.id)], `institution for ${f.id}`);
  assert.ok(Object.keys(REL_ACTIONS).length >= 6, 'six new religious actions');
});

test('provinces hold a gradual mix of faiths; a majority flips only after repeated conversion', () => {
  const t = { faith: 'REL_EARTH_MOTHER' };
  assert.deepEqual(faithShares(t), { REL_EARTH_MOTHER: 1 }, 'old saves read as 100%');
  shiftFaith(t, 'REL_CATHOLIC', 0.35);
  assert.equal(t.faith, 'REL_EARTH_MOTHER'); assert.equal(t.faiths.REL_CATHOLIC, 0.35);
  shiftFaith(t, 'REL_CATHOLIC', 0.35);
  assert.equal(t.faith, 'REL_CATHOLIC', 'majority after two');
  assert.ok(t.faiths.REL_EARTH_MOTHER > 0, 'the old faith lingers');
  t.faith = 'REL_SUNNI'; syncShares(t); assert.equal(t.faith, 'REL_SUNNI', 'direct writes by older code are respected');
  const s = world(); const ids = Object.keys(s.territories).filter(id => s.territories[id].owner === 'c');
  s.territories[ids[1]].faith = 'REL_SUNNI';
  const whole = faithUnrest(s, 'c');
  s.territories[ids[1]].faith = 'REL_CATHOLIC'; s.territories[ids[1]].faiths = { REL_CATHOLIC: 0.5, REL_SUNNI: 0.5 };
  assert.ok(Math.abs(faithUnrest(s, 'c') - whole / 2) < 0.01, 'unrest follows the share of other faiths');
});

test('adoption needs only technology; branches need their parent or a founding', () => {
  const s = world({ known: ['philosophy'] });
  assert.equal(faithAvailable(s, 'c', 'REL_BUDDHISM'), true, 'a faith from far away, once its teaching is known');
  assert.match(String(faithAvailable(s, 'c', 'REL_ABRAHAMIC_ISL')), /Requires/);
  s.civilizations.c.faith = 'REL_HELLENIC'; s.research.c.known.push('printing_press');
  assert.match(String(faithAvailable(s, 'c', 'REL_PROTESTANT')), /grows out of/);
  s.faithsFounded = { REL_PROTESTANT: 10 }; assert.equal(faithAvailable(s, 'c', 'REL_PROTESTANT'), true);
});

test('missions: missionary faiths go abroad, others work at home; they convert gradually and end', () => {
  const s = world(); const cap = s.civilizations.c.capitalId;
  const owned = Object.keys(s.territories).filter(id => s.territories[id].owner === 'c');
  const foreign = owned.flatMap(id => terr(id).adj).find(n => s.territories[n] && s.territories[n].owner !== 'c');
  assert.equal(isMissionaryFaith('REL_CATHOLIC'), true); assert.equal(isMissionaryFaith('REL_HINDUISM'), false);
  assert.equal(missionTargetOk(s, 'c', foreign), true);
  const r = runReligiousAction(s, 'c', 'send_mission', { targetId: foreign }); assert.ok(r.ok, r.reason);
  for (let i = 0; i < 3; i++) { s.turn++; religionPressure(s); }
  const sh = faithShares(s.territories[foreign]).REL_CATHOLIC; assert.ok(sh > 0.1 && sh < 0.5, `gradual (${sh})`);
  s.turn += 10; religionPressure(s); assert.equal(s.territories[foreign].mission, undefined, 'missions end');
  const h = world({ faith: 'REL_HINDUISM', capName: 'Varanasi' });
  const abroad = Object.keys(h.territories).filter(id => h.territories[id].owner === 'c').flatMap(id => terr(id).adj).find(n => h.territories[n] && h.territories[n].owner !== 'c');
  assert.match(String(missionTargetOk(h, 'c', abroad)), /does not seek converts abroad/);
});

test('institutions pull steadily and give a local bonus; clergy titles follow the faith', () => {
  const s = world(); const cap = s.civilizations.c.capitalId;
  s.territories[cap].faiths = { REL_CATHOLIC: 0.6, REL_EARTH_MOTHER: 0.4 };
  const r = runReligiousAction(s, 'c', 'found_institution', { targetId: cap }); assert.ok(r.ok, r.reason);
  assert.equal(s.territories[cap].faithInstitution.kind, 'christian');
  assert.ok(territoryMods(s, cap).research > 0, 'a monastery teaches');
  s.turn++; religionPressure(s); assert.ok(s.territories[cap].faiths.REL_CATHOLIC > 0.6);
  const gp = { id: 'g', civId: 'c', alive: true, trait: 'cleric', role: 'clergy', track: 'clergy', careerXp: 999, tier: 5 };
  assert.equal(careerRankTitle(s, gp), 'Cardinal-Bishop');
  s.civilizations.c.faith = 'REL_SHIA'; assert.equal(careerRankTitle(s, gp), 'Grand Ayatollah');
});

test('heads of faith: the seat decides, the papacy alone excommunicates, blessings steady a realm', () => {
  const s = world(); updateFaithHeads(s, null);
  assert.equal(faithHeadOf(s, 'REL_CATHOLIC'), 'c', 'whoever holds Rome names the Pope');
  ensureReligionState(s, 'c'); assert.ok(religionEffects(s, 'c').influence >= 1.5, 'the office brings influence');
  const before = stabilityBreakdown(s, 'd').total;
  assert.ok(runReligiousAction(s, 'c', 'head_blessing', { targetId: 'd' }).ok);
  assert.ok(stabilityBreakdown(s, 'd').total > before);
  assert.ok(runReligiousAction(s, 'c', 'excommunicate', { targetId: 'd' }).ok);
  const o = world({ faith: 'REL_ORTHODOX', capName: 'Thessaloniki' }); o.civilizations.d.faith = 'REL_ORTHODOX'; updateFaithHeads(o, null);
  assert.equal(faithHeadOf(o, 'REL_ORTHODOX'), 'c');
  assert.match(String(runReligiousAction(o, 'c', 'excommunicate', { targetId: 'd' }).reason), /Only the Pope/);
  // without the seat, the nation with the most faithful holds it
  const f = world({ capName: 'Jerusalem' }); f.civilizations.c.faith = 'REL_CATHOLIC'; updateFaithHeads(f, null);
  assert.equal(faithHeadOf(f, 'REL_CATHOLIC'), 'c');
});

test('pilgrimage needs a holy site and pays its foreign keeper', () => {
  const s = world(); assert.match(String(runReligiousAction(s, 'c', 'pilgrimage', {}).reason), /no holy site/);
  const site = byName('Jerusalem'); s.territories[site].holy = 'REL_ABRAHAMIC_CHR'; s.territories[site].owner = 'd';
  const g = s.resources.d.gold;
  assert.ok(runReligiousAction(s, 'c', 'pilgrimage', {}).ok);
  assert.ok(s.resources.d.gold > g);
});

test('the religious map overlay hides shares in fogged provinces', () => {
  const s = world(); const cap = s.civilizations.c.capitalId; const far = byName('Mecca');
  s.territories[far].faiths = { REL_EARTH_MOTHER: 0.7, REL_SUNNI: 0.3 };
  const ov = religionOverlay(s, 'c', { visible: new Set([cap]), remembered: { [far]: { faith: 'REL_EARTH_MOTHER' } } });
  assert.ok(ov[cap].shares && ov[cap].majority === 'REL_CATHOLIC');
  assert.equal(ov[far].shares, null); assert.equal(ov[far].stale, true);
  assert.equal(Object.keys(ov).length, Object.values(s.territories).filter(t => t.owner === 'c').length + 1, 'only own, visible or remembered provinces');
});

test('live campaign: shares, missions, institutions and heads of faith appear; the panel renders', async () => {
  const opts = { difficulty: 'Classic', aiDensity: 'Low', aiMix: 'Balanced Mix', naturalDisasters: true, wondersEnabled: true, pace: 'Standard', eventsMode: 'Standard', startingResources: 'Standard', customCapitalName: '', customColorHex: '', customFlagMotif: '', customTraits: [], startEra: 'medieval', selectedNationId: null, people: 'Woodland People', seed: 4242 };
  const pv = previewWorld(opts);
  const s = Session.newGame({ settings: opts, people: opts.people, playerName: 'R07', homelandId: pv.eligible[0], seed: pv.seed, world: pv.world });
  for (let i = 0; i < 12; i++) await s.endTurn();
  const st = s.state; const T = Object.values(st.territories);
  assert.ok(T.some(t => t.faiths), 'some provinces hold more than one faith');
  assert.ok(T.some(t => t.mission) || T.some(t => t.faithInstitution), 'the AI sends missions or founds institutions');
  assert.ok(Object.keys(st.faithHeads || {}).length > 0, 'heads of faith are named');
  for (const t of T) if (t.faiths) { const sum = Object.values(t.faiths).reduce((a, b) => a + b, 0); assert.ok(Math.abs(sum - 1) < 0.01, 'shares sum to 1'); }
  const ai = Object.values(st.civilizations).find(c => c.alive && c.faith && !c.isTribe);
  assert.match(religionPanelHtml(st, ai.id), /rel-act/);
});
