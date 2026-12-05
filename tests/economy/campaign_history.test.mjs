import test from 'node:test';
import assert from 'node:assert/strict';

test('campaign history preserves significant national events and retired people without duplicating or exposing foreign news', async () => {
  const { preserveCampaignHistory, campaignHistoryOf } = await import('../../honor-of-empires/web/src/sim/campaign_history.js');
  const previous = { playerCivilizationId: 'c', turn: 9, newsLog: [
    { id: 1, turn: 2, kind: 'tech', text: 'Writing learned', importance: 2, civIds: ['c'] },
    { id: 2, turn: 2, kind: 'intelligence', text: 'Secret foreign plan', importance: 3, civIds: ['rival'] }
  ], greatPeople: { p: { id: 'p', name: 'A Scholar', civId: 'c', alive: true, turnsServed: 12, trait: 'scholar', role: 'council' } } };
  const next = { playerCivilizationId: 'c', turn: 10, newsLog: [], greatPeople: { p: { ...previous.greatPeople.p, alive: false, role: 'none' } } };
  preserveCampaignHistory(previous, next);
  preserveCampaignHistory(previous, next);
  const history = campaignHistoryOf(next, 'c');
  assert.equal(history.events.length, 1);
  assert.equal(history.events[0].text, 'Writing learned');
  assert.equal(history.people.length, 1);
  assert.equal(history.people[0].role, 'council');
  assert.equal(history.people[0].served, 12);
});

test('Hall of Heroes tiers survive save migration and bounded legacy records rotating out', async () => {
  const { preserveCampaignHistory, campaignHistoryOf } = await import('../../honor-of-empires/web/src/sim/campaign_history.js');
  const state = { playerCivilizationId: 'p', turn: 21, newsLog: [], campaignHistory: { events: [], people: [
    { id: 'gp-1', name: 'Scholar', trait: 'scholar', served: 12, recordedTurn: 21 }
  ] }, gpLegacy: { p: [
    { name: 'Scholar', trait: 'scholar', tier: 4, turn: 20 },
    { id: 'gp-2', name: 'Scholar', trait: 'scholar', tier: 5, turn: 14, wins: 3 }
  ], rival: [{ name: 'Foreign adviser', tier: 5 }] } };
  assert.equal(campaignHistoryOf(state, 'p').people.length, 2);
  preserveCampaignHistory(null, state);
  preserveCampaignHistory(null, state);
  delete state.gpLegacy;
  const people = campaignHistoryOf(structuredClone(state), 'p').people;
  assert.deepEqual(people.map(p => [p.id, p.tier]), [['gp-1', 4], ['gp-2', 5]]);
  assert.equal(people[0].served, 12);
});

test('incremental history stays independent across a save reload and two branches', async () => {
  const {preserveCampaignHistory} = await import('../../honor-of-empires/web/src/sim/campaign_history.js');
  const start = {campaignId:'one', playerCivilizationId:'p', turn:1, newsLog:[]};
  const commit = (prev, id) => {
    const next = structuredClone(prev);
    next.newsLog = [{id,turn:id,kind:'era',text:String(id),importance:2,civIds:['p']}];
    preserveCampaignHistory(prev, next);
    return next;
  };
  const first = commit(start,1);
  const left = commit(first,2);
  const right = commit(first,3);
  assert.deepEqual(commit(structuredClone(left),3).campaignHistory.events.map(e=>e.id), [1,2,3]);
  assert.deepEqual(commit(right,2).campaignHistory.events.map(e=>e.id), [1,3,2]);
});
