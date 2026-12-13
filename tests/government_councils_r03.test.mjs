/**
 * R03 — Government-specific councils built on the 8 existing seat functions.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { GOVERNMENTS, LAWS, DECISIONS, BUILDINGS } from '../honor-of-empires/web/src/data/rules.js';
import { COUNCIL_SEATS } from '../honor-of-empires/web/src/data/council.js';
import { GREAT_PERSON_TRAITS } from '../honor-of-empires/web/src/data/cultures.js';
import { GOVERNMENT_COUNCILS } from '../honor-of-empires/web/src/data/government_councils.js';
import { councilNameFor, councilSeatTitle, governmentSeats, unlockedGovernmentSeats, remapCouncilOnGovernmentChange, seatDef } from '../honor-of-empires/web/src/sim/government_councils.js';
import { councilEffects, assignCouncilSeat } from '../honor-of-empires/web/src/sim/council.js';
import { postsOf, clergyPosts } from '../honor-of-empires/web/src/sim/great_people.js';
import { validateOrder } from '../honor-of-empires/web/src/sim/orders.js';
import { Session, previewWorld } from '../honor-of-empires/web/src/sim/session.js';
import { governmentCouncilPanelHtml } from '../honor-of-empires/web/src/ui/statecraft_panels.js';

const FUNCTIONS = COUNCIL_SEATS.map(s => s.id);
const STATECRAFT_KEYS = new Set(['clergyPosts', 'gpTalent', 'lawSlots', 'adminCapacity']);
const knownKeys = new Set(STATECRAFT_KEYS);
for (const list of [GOVERNMENTS, LAWS, DECISIONS, BUILDINGS]) for (const x of list) for (const k of Object.keys(x.effects || {})) knownKeys.add(k);
for (const s of COUNCIL_SEATS) for (const k of Object.keys(s.baseEffects)) knownKeys.add(k);
for (const t of GREAT_PERSON_TRAITS) for (const k of Object.keys(t.leader || {})) knownKeys.add(k);

function state(gov = 'republic', era = 'iron') {
  return {
    turn: 5, meta: { seed: 1, nextIds: { gp: 100 } }, playerCivilizationId: 'c',
    civilizations: { c: { id: 'c', alive: true, eraId: era, government: gov, displayName: 'C', capitalId: null } },
    research: { c: { known: [] } }, resources: { c: { influence: 500 } }, territories: {}, cities: {}, armies: {},
    lawsAndDecisions: { c: { laws: [] } }, councils: {},
    greatPeople: {
      a: { id: 'a', civId: 'c', alive: true, name: 'A', trait: 'administrator', role: 'none' },
      b: { id: 'b', civId: 'c', alive: true, name: 'B', trait: 'unifier', role: 'none' },
      d: { id: 'd', civId: 'c', alive: true, name: 'D', trait: 'cleric', role: 'none' },
    },
  };
}

test('all 18 governments have a distinct council on the 8 existing functions', () => {
  assert.equal(GOVERNMENTS.length, 18);
  const names = new Set();
  for (const g of GOVERNMENTS) {
    const def = GOVERNMENT_COUNCILS[g.id];
    assert.ok(def, `${g.id} has a council`);
    names.add(def.name);
    for (const f of FUNCTIONS) assert.ok(def.titles[f], `${g.id} titles ${f}`);
    assert.ok(def.seats.length >= 2 && def.seats.length <= 3, `${g.id} has 2-3 unique seats`);
    assert.ok(Object.keys(def.functionBonus).every(f => FUNCTIONS.includes(f)));
    for (const s of def.seats) {
      assert.ok(s.title && s.area && s.text && s.preferredTraits.length && s.unlockEra, `${g.id}:${s.id}`);
      for (const k of Object.keys(s.effects)) assert.ok(knownKeys.has(k), `${g.id}:${s.id} uses unconsumed key ${k}`);
    }
  }
  assert.equal(names.size, 18, 'no two governments share a council name');
});

test('titles change with government and era; unique seats resolve', () => {
  const st = state('republic', 'iron');
  assert.equal(councilNameFor(st, 'c'), 'Senate');
  assert.equal(councilSeatTitle(st, 'c', 'steward'), 'Consul');
  assert.equal(councilSeatTitle(st, 'c', 'treasury'), 'Quaestor');
  assert.ok(seatDef(st, 'c', 'g:censor'));
  st.civilizations.c.government = 'tribal_council'; st.civilizations.c.eraId = 'ancient';
  assert.equal(councilSeatTitle(st, 'c', 'steward'), 'Chief');
  assert.equal(seatDef(st, 'c', 'g:censor'), null);
  st.civilizations.c.government = 'theocracy'; st.civilizations.c.eraId = 'modern';
  assert.equal(councilSeatTitle(st, 'c', 'g:high_priest'), 'Supreme Cleric');
});

test('unique seats add their effects and statecraft hooks have consumers', () => {
  const st = state('theocracy', 'bronze');
  const before = clergyPosts(st, 'c');
  assert.ok(assignCouncilSeat(st, 'c', 'g:high_priest', 'd'));
  const fx = councilEffects(st, 'c');
  assert.ok(fx.conversion > 0 && fx.stability > 0);
  assert.equal(clergyPosts(st, 'c'), before + Math.round(fx.clergyPosts));
  assert.ok(postsOf(st, 'c').rows.find(r => r.id === 'council').value >= 2 + unlockedGovernmentSeats(st, 'c').length);
});

test('function bonuses differ by government for the same appointee', () => {
  const a = state('republic', 'iron'), b = state('despotic_empire', 'iron');
  a.research.c.known = ['currency']; b.research.c.known = ['currency'];
  assert.ok(assignCouncilSeat(a, 'c', 'treasury', 'a'));
  assert.ok(assignCouncilSeat(b, 'c', 'treasury', 'a'));
  assert.notDeepEqual(councilEffects(a, 'c'), councilEffects(b, 'c'));
});

test('changing government keeps function seats and remaps unique seats', () => {
  const st = state('republic', 'iron');
  assignCouncilSeat(st, 'c', 'steward', 'a');
  assignCouncilSeat(st, 'c', 'g:tribune', 'b');
  st.civilizations.c.government = 'despotic_empire';
  const moved = remapCouncilOnGovernmentChange(st, 'c', 'republic', 'despotic_empire');
  assert.equal(st.councils.c.steward, 'a', 'function seat kept');
  assert.equal(moved.length, 1);
  assert.equal(moved[0].to, 'g:satrapies', 'the unifier moves to a fitting seat');
  assert.equal(st.greatPeople.b.assignment, 'g:satrapies');
  st.civilizations.c.government = 'military_junta';
  remapCouncilOnGovernmentChange(st, 'c', 'despotic_empire', 'military_junta');
  assert.equal(st.greatPeople.b.role, 'none', 'no fitting seat: back to the reserve');
});

test('orders accept the current government\'s seats only', () => {
  const st = state('republic', 'iron');
  assert.equal(validateOrder({ type: 'assign_council', civId: 'c', seatId: 'g:censor', gpId: 'a', orderId: 'o', expectedTurn: 5 }, st, []), true);
  assert.match(String(validateOrder({ type: 'assign_council', civId: 'c', seatId: 'g:high_priest', gpId: 'a', orderId: 'o2', expectedTurn: 5 }, st, [])), /Unknown council seat/);
});

test('a live campaign: AI councils fill unique seats and the panel renders', async () => {
  const opts = { difficulty: 'Classic', aiDensity: 'Low', aiMix: 'Balanced Mix', naturalDisasters: true, wondersEnabled: true, pace: 'Standard', eventsMode: 'Standard', startingResources: 'Standard', customCapitalName: '', customColorHex: '', customFlagMotif: '', customTraits: [], startEra: 'medieval', selectedNationId: null, people: 'Woodland People', seed: 303 };
  const pv = previewWorld(opts);
  const s = Session.newGame({ settings: opts, people: opts.people, playerName: 'R03', homelandId: pv.eligible[0], seed: pv.seed, world: pv.world });
  for (let i = 0; i < 3; i++) await s.endTurn();
  const st = s.state;
  const filled = Object.values(st.councils || {}).flatMap(c => Object.keys(c)).filter(k => k.startsWith('g:')).length;
  assert.ok(filled > 0, 'some AI nation staffed a government seat');
  assert.match(governmentCouncilPanelHtml(st, s.playerId, { probe: () => true }), /assign_council/);
  assert.ok(governmentSeats('feudal_monarchy').every(x => x.id.startsWith('g:')));
});

test('Realm displays government offices, real appointment orders and automation on supported seats', async () => {
  const { GameUI } = await import('../honor-of-empires/web/src/ui/game_ui.js');
  const st = state('republic', 'future');
  const seat = unlockedGovernmentSeats(st, 'c')[0];
  assert.ok(seat);
  let dispatched;
  const ui = Object.assign(Object.create(GameUI.prototype), {
    s: { state: st, playerId: 'c' },
    campaignPageHtml: (_kind, body) => body,
    probe: () => true,
    tab: {realm:'council'}, openPanel(panel) { this.panel=panel; },
    order: order => { dispatched = order; return {accepted:true}; },
    endPick() { this.pickLeader=null; this.tab.realm='council'; }
  });
  const html = ui.vCouncil();
  assert.ok(html.toUpperCase().includes(councilNameFor(st, 'c').toUpperCase()));
  assert.ok(html.toUpperCase().includes(councilSeatTitle(st, 'c', seat.id).toUpperCase()));
  assert.ok(html.includes(`data-a="council-seat" data-seat="${seat.id}"`));
  ui.onSheetClick({ target: { closest: () => ({ dataset: { a: 'council-seat', seat: seat.id } }) } });
  assert.equal(ui.tab.realm,'people');
  assert.equal(ui.pickLeader.kind,'council');
  const appointmentHtml=ui.vPickLeader(Object.values(st.greatPeople));
  assert.match(appointmentHtml, /data-a="pick-leader" data-gp="b"/);
  assert.match(appointmentHtml, /Statecraft/);
  ui.onSheetClick({ target: { closest: () => ({ dataset: { a: 'pick-leader', gp: 'b' } }) } });
  assert.deepEqual(dispatched, { type: 'assign_council', seatId: seat.id, gpId: 'b' });
  assert.ok(assignCouncilSeat(st, 'c', seat.id, 'b'));
  assert.ok(!ui.vCouncil().includes(`data-a="council-auto" data-seat="${seat.id}"`));
});


test('four leadership attributes are stable across rename and grow with career progression', async()=>{
  const {personAttributes,attributeFactor}=await import('../honor-of-empires/web/src/sim/person_attributes.js');
  const gp={id:'stable',name:'One',trait:'scholar',tier:1,careerXp:0};
  const a=personAttributes(gp);assert.deepEqual(Object.keys(a),['statecraft','military','education','faith']);
  assert.ok(a.education>a.military);assert.deepEqual(personAttributes({...gp,name:'Two'}),a);
  const b=personAttributes({...gp,tier:5,careerXp:800});for(const k of Object.keys(a)){assert.ok(b[k]>=a[k]);assert.ok(b[k]<=100);}
  assert.ok(attributeFactor(gp,'education')>attributeFactor(gp,'military'));
});

test('army automation intent is independent of appointments, but commanderless armies remain manual',async()=>{
  const {applyOrder,delegatedCommandActive,assignGreatPerson}=await import('../honor-of-empires/web/src/sim/orders.js');
  const s=state();s.civilizations.c.isPlayer=true;s.civilizations.c.automationPolicy={military:false};
  s.armies.army={id:'army',owner:'c',units:{warriors:1},generalId:null,auto:false};
  const ctx={news:()=>{}};const auto={type:'set_army_auto',civId:'c',armyId:'army',enabled:true};
  applyOrder(s,auto,ctx);assert.equal(s.armies.army.automationOverride,true);assert.equal(delegatedCommandActive(s,s.armies.army),false);
  assignGreatPerson(s,{gpId:'b',role:'general',targetId:'army'});assert.equal(delegatedCommandActive(s,s.armies.army),true);
  applyOrder(s,{...auto,enabled:false},ctx);assert.equal(s.armies.army.generalId,'b');assert.equal(delegatedCommandActive(s,s.armies.army),false);
});

test('changing an office holder cancels only that former official’s proposals',()=>{
 const st=state();
 assignCouncilSeat(st,'c','steward','a');
 st.automationApproval={c:{requests:[{id:'old',sourceSeat:'steward'},{id:'other',sourceSeat:'war'}]}};
 assert.ok(assignCouncilSeat(st,'c','steward','a'));assert.equal(st.automationApproval.c.requests.length,2);
 assert.ok(assignCouncilSeat(st,'c','steward','b'));assert.deepEqual(st.automationApproval.c.requests.map(r=>r.id),['other']);
});
