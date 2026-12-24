import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { ERAS } from '../honor-of-empires/web/src/data/rules.js';
import { createBattleLab, domainAvailable } from '../honor-of-empires/web/src/lab/battle_lab_model.js';
import { siegeArtPaths } from '../honor-of-empires/web/src/ui/siege_mode.js';

const web = new URL('../honor-of-empires/web/', import.meta.url), tool = readFileSync(new URL('../honor-of-empires/native/tools/prepare_www.mjs', import.meta.url), 'utf8');
const retired = new RegExp(tool.match(/retiredMapArt = relative => \/(.+)\/\.test\(relative\)/)[1]);

test('every picture of the siege scene exists and stays in the Android package', () => {
  let n = 0;
  for (const era of ERAS) if (domainAvailable(era.id, 'siege')) {
    const { state, target, home, playerId } = createBattleLab({ era: era.id, domain: 'siege' });
    for (const level of [1, 2, 3, 4, 5]) for (const tid of [target, home]) for (const walled of [true, false])
      for (const file of Object.values(siegeArtPaths(state, { tid, t: state.territories[tid], city: { ...state.cities[tid], level }, walled, siege: { by: playerId } }))) {
        assert.ok(existsSync(new URL(file, web)), file); assert.ok(!retired.test(file.replace('./', '')), `left out of the package: ${file}`); n++;
      }
  }
  assert.ok(n > 100);
});
