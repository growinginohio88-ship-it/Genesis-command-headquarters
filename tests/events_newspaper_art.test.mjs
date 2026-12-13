import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { advanceHistoricalEvents, applyEventChoice } from '../honor-of-empires/web/src/sim/events.js';
import { GOVERNMENTS } from '../honor-of-empires/web/src/data/rules.js';
import { dipIcon, govIcon } from '../honor-of-empires/web/src/ui/icons.js';

function eventState() {
  return {
    turn: 4,
    playerCivilizationId: 'civ_player',
    settings: { eventsMode: 'Rich' },
    civilizations: { civ_player: { id: 'civ_player', alive: true, isPlayer: true, eraId: 'ancient', displayName: 'Test Realm' } },
    research: { civ_player: { known: [] } },
    resources: { civ_player: { gold: 100, food: 20, stone: 10, influence: 0 } },
    diplomacy: {},
    wonders: { inProgress: {} },
    histEvents: { pending: {}, seen: [], lastTurn: {}, activeMods: {} },
  };
}

test('historical event trigger emits structured Chronicle metadata with stable event ID', () => {
  const state = eventState();
  const entries = [];
  advanceHistoricalEvents(state, () => 0, item => entries.push(item));
  assert.equal(state.histEvents.pending.civ_player.id, 'evt_fertile_flood');
  assert.equal(entries.length, 1);
  assert.equal(entries[0].kind, 'event');
  assert.equal(entries[0].eventId, 'evt_fertile_flood');
  assert.equal(entries[0].eventStage, 'triggered');
  assert.equal(entries[0].eventTitle, 'The Great River Floods');
  assert.deepEqual(entries[0].civIds, ['civ_player']);
});

test('historical event choice emits matching event ID and resolution metadata', () => {
  const state = eventState();
  const entries = [];
  advanceHistoricalEvents(state, () => 0, item => entries.push(item));
  const eventId = state.histEvents.pending.civ_player.id;
  assert.equal(applyEventChoice(state, 'civ_player', eventId, 0, item => entries.push(item)), true);
  const resolved = entries.at(-1);
  assert.equal(resolved.eventId, eventId);
  assert.equal(resolved.eventStage, 'resolved');
  assert.equal(resolved.eventChoice, 'Expand Granary Stores');
  assert.equal(resolved.kind, 'event');
  assert.equal(state.histEvents.pending.civ_player, undefined);
});

test('government and diplomacy glyph registries cover every live government and action', () => {
  for (const government of GOVERNMENTS) {
    const icon = govIcon(government.id);
    assert.match(icon, /<svg class="gi gi-gov"/, `Missing government glyph for ${government.id}`);
    assert.match(icon, /aria-label=/);
  }
  for (const action of ['peace', 'war', 'denounce', 'trade', 'maps', 'intel', 'alliance', 'gift', 'marriage']) {
    const html=dipIcon(action);
    assert.match(html, /<(svg|img) class="gi gi-dip/, `Missing diplomacy glyph for ${action}`);
    if(html.startsWith('<img')) {
      const src=html.match(/src="([^"]+)"/)?.[1];
      assert.ok(src && existsSync(new URL('../honor-of-empires/web/'+src.replace(/^\.\//,''),import.meta.url)), 'Commissioned icon exists: '+action);
    }
  }
});
