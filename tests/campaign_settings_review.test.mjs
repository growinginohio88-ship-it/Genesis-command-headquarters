import test from 'node:test';
import assert from 'node:assert/strict';
import { GameUI } from '../honor-of-empires/web/src/ui/game_ui.js';
import { playShotCues, stopActionSfx } from '../honor-of-empires/web/src/ui/sfx.js';

test('campaign orientation changes reach Android, including returning to auto', t => {
  const calls = [];
  globalThis.window = {Capacitor:{Plugins:{HoeExport:{async setOrientation({mode}) { calls.push(mode); }}}},dispatchEvent() {}};
  globalThis.document = {documentElement:{classList:{toggle() {}}}};
  t.after(() => { delete globalThis.window; delete globalThis.document; });
  const ui = {prefs:{orient:'auto'}};
  for (const mode of ['landscape','portrait','auto']) {
    GameUI.prototype.togglePref.call(ui, {dataset:{pref:'orient'}});
    assert.equal(ui.prefs.orient, mode);
  }
  assert.deepEqual(calls, ['landscape','portrait','auto']);
});

test('turning action sounds off clears queued map shots before they load', async t => {
  let requests = 0;
  globalThis.document = {hidden:false};
  globalThis.Audio = class { async play() { requests++; } };
  t.after(() => { stopActionSfx(); delete globalThis.document; delete globalThis.Audio; });
  playShotCues([[0, 'artillery_fire', 1, 1]], .02);
  const ui = {prefs:{sfx:true}};
  GameUI.prototype.togglePref.call(ui, {dataset:{pref:'sfx'}});
  await new Promise(resolve => setTimeout(resolve, 50));
  assert.equal(ui.prefs.sfx, false);
  assert.equal(requests, 0);
});
