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
