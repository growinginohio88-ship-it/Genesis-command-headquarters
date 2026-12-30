import test from 'node:test';
import assert from 'node:assert/strict';
import { setTimeout as wait } from 'node:timers/promises';
import { playShotCues, stopShots } from '../honor-of-empires/web/src/ui/sfx.js';

test('map shots share a decode, cap pending voices, cancel late samples and fall back on decoder failure', async (t) => {
  let requests = 0, starts = 0, fallback = 0, complete;
  const context = {
    destination: {},
    createGain: () => ({ gain: {}, connect() {}, disconnect() {} }),
    createBufferSource: () => ({ playbackRate: {}, connect() {}, disconnect() {}, start() { starts++; }, stop() {} }),
    decodeAudioData: async () => ({ length: 44100, numberOfChannels: 1 })
  };
  const globals = ['document', 'window', 'Audio', 'fetch'];
  const previous = Object.fromEntries(globals.map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
  t.after(() => {
    stopShots();
    for (const key of globals) {
      if (previous[key]) Object.defineProperty(globalThis, key, previous[key]);
      else delete globalThis[key];
    }
  });
  globalThis.document = { hidden: false };
  globalThis.window = { AudioContext: class { constructor() { return context; } } };
  globalThis.Audio = class { async play() { fallback++; } pause() {} };
  globalThis.fetch = async () => {
    requests++;
    return new Promise(resolve => { complete = () => resolve({ ok: true, arrayBuffer: async () => new ArrayBuffer(4) }); });
  };
  const shot = [0, 'rifle_burst', 1, 1];
  playShotCues(Array(20).fill(shot));
  await wait(20);
  assert.equal(requests, 1);
  complete();
  await wait(10);
  assert.equal(starts, 14);
  stopShots();
  playShotCues([shot]);
  await wait(20);
  assert.equal(requests, 1);
  assert.equal(starts, 15);
  playShotCues([[0, 'water_impact', 1, 1]]);
  await wait(20);
  stopShots();
  complete();
  await wait(10);
  assert.equal(starts, 15);
  globalThis.fetch = async () => ({ ok: false });
  playShotCues([[0, 'artillery_fire', 1, 1]]);
  await wait(20);
  assert.equal(fallback, 1);
  globalThis.document.hidden = true;
  playShotCues([shot]);
  await wait(20);
  assert.equal(starts, 15);
});
