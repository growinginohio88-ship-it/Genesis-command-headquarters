import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { needsHtml, urgentCount } from '../honor-of-empires/web/src/ui/needs.js';
test('the bell lists what needs you, counts what cannot wait, and nothing lies over the map', () => {
  const list = [{ level: 3, text: 'A <siege>', act: 'RELIEVE' }, { level: 2, text: 'An offer', act: 'READ' }, { level: 1, text: 'Research is idle.', act: 'CHOOSE', help: true }];
  assert.equal(urgentCount(list), 2); assert.equal(needsHtml([]), '');
  const h = needsHtml(list); assert.equal(h.match(/data-needs=/g).length, 4); assert.ok(h.includes('&lt;siege&gt;')); assert.ok(h.includes('data-needs="council"')); assert.ok(!/END TURN/.test(h));
  const ui = readFileSync(new URL('../honor-of-empires/web/src/ui/game_ui.js', import.meta.url), 'utf8'); assert.ok(!ui.includes('id="needs"')); assert.ok(ui.includes('hq-count'));
});
