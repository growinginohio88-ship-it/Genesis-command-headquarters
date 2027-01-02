import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LITE_LAST, store, isLocked, openStore, watchRewardAd, storeHtml } from '../honor-of-empires/web/src/ui/store.js';
import { GIFT, giftQuote, takeGift } from '../honor-of-empires/web/src/sim/gift.js';
import { Session, previewWorld } from '../honor-of-empires/web/src/sim/session.js';
import { historicalRealms } from '../honor-of-empires/web/src/sim/world.js';
import { ERAS } from '../honor-of-empires/web/src/data/rules.js';
const N = 'honor-of-empires/native/android-templates/', read = f => readFileSync(f, 'utf8');
test('without a store nothing is locked and nothing is offered', async () => {
  await openStore(); assert.equal(store.active, false);
  for (const e of ERAS) assert.equal(isLocked(e.id), false, e.id);
});
test('a Lite player has the first three eras, a buyer has all of them, a refund closes them again', async () => {
  let tell, result = 'closed'; const s = { active: true, owned: false, price: '$2.99', ready: true, ads: true };
  globalThis.Capacitor = { Plugins: { HoeStore: { addListener: (_, f) => { tell = f; }, status: async () => s, reward: async () => ({ ...s, result }) } } };
  await openStore();
  assert.deepEqual(ERAS.filter(e => !isLocked(e.id)).map(e => e.id), ['ancient', 'bronze', 'iron']); assert.equal(LITE_LAST, 'iron');
  assert.match(storeHtml(), /\$2\.99/); for (const line of ['First three eras', 'All eight eras', 'No advertisements, except reward ads', 'Keep existing campaigns', 'Permanent ownership']) assert.ok(storeHtml().includes(line), line);
  assert.equal((await watchRewardAd()).ok, false); result = 'rewarded'; assert.equal((await watchRewardAd()).ok, true);
  tell({ owned: true }); assert.ok(ERAS.every(e => !isLocked(e.id))); tell({ owned: false }); assert.ok(isLocked('modern'));
  delete globalThis.Capacitor;
});
test('the gift is small, comes every ten turns, and is saved with the campaign', () => {
  const n = historicalRealms('medieval').find(x => /France/.test(x.name)), settings = { difficulty: 'Classic', aiDensity: 'Medium', eventsMode: 'Standard', startingResources: 'Standard', customTraits: [], startEra: 'medieval', seed: 7, placement: 'Realistic', nationSize: 'Historical', selectedNationId: n.id, people: n.people }, p = previewWorld(settings);
  const session = Session.newGame({ settings, people: n.people, playerName: n.name, homelandId: p.eligible[0], seed: p.seed, world: p.world });
  const st = structuredClone(session.state), id = session.playerId, before = st.resources[id].gold, q = giftQuote(st, id);
  assert.ok(q.ok); assert.deepEqual(takeGift(st, id), { ok: true, gold: q.gold }); assert.equal(st.resources[id].gold, Math.round((before + q.gold) * 10) / 10);
  assert.equal(takeGift(st, id).ok, false); st.turn += GIFT.turns - 1; assert.equal(giftQuote(st, id).wait, 1); st.turn++; assert.ok(giftQuote(structuredClone(st), id).ok);
});
test('the phone build: demo ads and a pretend purchase only in the test build, receipts checked, no secrets', () => {
  const gradle = read(N + 'store.gradle'), java = read(N + 'HoeStorePlugin.java'), props = read(N + 'store.properties'), flow = read('.github/workflows/build-honor-apk.yml');
  assert.match(gradle, /debug \{[\s\S]*?demoRewarded[\s\S]*?release \{/); assert.match(gradle, /billing:9\./);
  assert.match(java, /private static final String PRODUCT = "honor_premium"/); assert.match(java, /if \(test\(\)\) \{ owned = saved/); assert.match(java, /if \(test\(\)\) setTestOwned\(false\)/); assert.match(java, /SHA1withRSA/);
  assert.doesNotMatch(props, /storePassword|PRIVATE KEY/); assert.match(flow, /HoeStorePlugin\.java/); assert.match(flow, /STORE-NOT-SET-UP/); assert.match(flow, /ads\.APPLICATION_ID/);
});
test('a banner is shown to free players on the title page and the pages, and nowhere else', async () => {
  const { bannerAllowed } = await import('../honor-of-empires/web/src/ui/ad_banner.js'), free = { active: true, owned: false, banners: true };
  assert.ok(bannerAllowed({ ...free, title: true })); assert.ok(bannerAllowed({ ...free, page: true })); assert.ok(!bannerAllowed(free));
  for (const no of [{ owned: true }, { active: false }, { banners: false }, { tutorial: true }, { covered: true }]) assert.ok(!bannerAllowed({ ...free, page: true, title: true, ...no }), JSON.stringify(no));
  const gradle = read(N + 'store.gradle'), java = read(N + 'HoeStorePlugin.java'), props = read(N + 'store.properties');
  assert.match(gradle.match(/debug \{[\s\S]*?release \{/)[0], /demoBanner/); assert.doesNotMatch(gradle.match(/debug \{[\s\S]*?release \{/)[0], /live\(/); assert.match(java, /!owned && !BuildConfig\.BANNER_AD_UNIT_ID/);
  assert.match(props, /^admobAppId=ca-app-pub-\d+~\d+$/m); for (const k of ['rewardedAdUnitId', 'bannerAdUnitId']) assert.match(props, new RegExp('^' + k + '=ca-app-pub-\\d+/\\d+$', 'm'));
});
test('the Basic Army: plain troops of its own era, Future included, once every twenty turns', async () => {
  const { VOLUNTEERS, volunteerQuote, takeVolunteers } = await import('../honor-of-empires/web/src/sim/gift.js'), { UNIT_BY_ID } = await import('../honor-of-empires/web/src/data/rules.js');
  const base = era => ({ turn: 5, meta: {}, armies: {}, civilizations: { a: { alive: true, eraId: era, capitalId: 't' } }, territories: { t: { owner: 'a' } }, cities: { t: {} } });
  assert.equal(VOLUNTEERS.turns, 20);
  for (const e of ERAS) { const st = base(e.id), q = volunteerQuote(st, 'a'); assert.ok(q.ok && q.count === 6, e.id); for (const u of Object.keys(q.units)) assert.ok(UNIT_BY_ID[u], u); }
  const fut = base('future'); fut.research = { a: { known: ['powered_armour'] } }; assert.deepEqual(volunteerQuote(fut, 'a').units, { powered_armour: 6 }); assert.deepEqual(volunteerQuote(base('future'), 'a').units, { mech_infantry: 6 });
  const st = base('ancient'), r = takeVolunteers(st, 'a'); assert.ok(r.ok); assert.deepEqual(st.armies[r.armyId].units, { warriors: 4, archers: 2 }); assert.equal(takeVolunteers(st, 'a').ok, false);
  st.turn += 19; assert.equal(volunteerQuote(st, 'a').wait, 1); st.turn++; assert.ok(volunteerQuote(st, 'a').ok); st.cities.t.siege = {}; assert.equal(takeVolunteers(st, 'a').ok, false);
});

test('the Lite game ends with the Iron Era for its player only, and Premium continues the same campaign', async () => {
  const { setAgeLimit, ageReady } = await import('../honor-of-empires/web/src/ui/age_gate.js'), { techEraAvailable, ageHeld } = await import('../honor-of-empires/web/src/sim/research.js'), { canLearn } = await import('../honor-of-empires/web/src/sim/tech.js'), { validateOrder } = await import('../honor-of-empires/web/src/sim/orders.js'), { TECHS } = await import('../honor-of-empires/web/src/data/rules.js');
  const n = historicalRealms('iron')[0], settings = { difficulty: 'Classic', aiDensity: 'Low', eventsMode: 'Standard', startingResources: 'Standard', customTraits: [], startEra: 'iron', seed: 7, placement: 'Realistic', nationSize: 'Historical', selectedNationId: n.id, people: n.people }, p = previewWorld(settings);
  const session = Session.newGame({ settings, people: n.people, playerName: n.name, homelandId: p.eligible[0], seed: p.seed, world: p.world }), pid = session.playerId, rival = Object.keys(session.state.civilizations).find(id => id !== pid);
  Object.assign(store, { active: false, owned: false });
  setAgeLimit(session); assert.equal(session.state.ageLimit, undefined, 'no store, no limit');
  Object.assign(store, { active: true, owned: false });
  try {
    setAgeLimit(session); assert.equal(session.state.ageLimit, 'iron'); assert.equal(ageReady(session.state), null, 'not before the age is mastered');
    assert.ok(ageHeld(session.state, pid, 'feudalism')); assert.ok(!ageHeld(session.state, rival, 'feudalism')); assert.ok(!ageHeld(session.state, pid, 'iron_working'));
    session.commitImmediate(d => { for (const t of TECHS) if (['ancient', 'bronze', 'iron'].includes(t.era) && !t.repeatable && t.id !== 'feudalism' && !d.research[pid].known.includes(t.id)) d.research[pid].known.push(t.id); d.research[pid].current = null; });
    const order = { type: 'research', techId: 'feudalism', civId: pid, orderId: 'x', expectedTurn: session.state.turn };
    assert.equal(ageReady(session.state).id, 'feudalism'); assert.ok(!canLearn(session.state, pid, 'feudalism')); assert.match(validateOrder(order, session.state, []), /Premium/); assert.ok(!techEraAvailable(session.state, pid, 'feudalism'));
    const loaded = Session.fromEnvelope(session.envelope()).session; assert.equal(loaded.state.ageLimit, 'iron');
    store.owned = true; setAgeLimit(loaded); assert.equal(loaded.state.ageLimit, undefined); assert.equal(validateOrder(order, loaded.state, []), true); assert.ok(canLearn(loaded.state, pid, 'feudalism'));
  } finally { Object.assign(store, { active: false, owned: false }); }
});
