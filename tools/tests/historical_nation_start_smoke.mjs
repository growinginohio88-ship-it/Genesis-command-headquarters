import assert from 'node:assert/strict';
import { ROSTER } from '../../src/data/roster.js';
import { previewWorld, Session } from '../../src/sim/session.js';
import { terr, historicalNationAnchor } from '../../src/sim/world.js';
import { GOVERNMENTS } from '../../src/data/rules.js';
import { FAITH_BY_ID, IDEOLOGY_BY_ID } from '../../src/data/faiths.js';

const eras = ['bronze', 'iron', 'medieval', 'renaissance', 'industrial', 'modern', 'future'];
const distance = (territory, anchor) => {
  let dx = Math.abs(territory.lon - anchor[0]) % 360;
  if (dx > 180) dx = 360 - dx;
  dx *= Math.cos(((territory.lat + anchor[1]) / 2) * Math.PI / 180);
  const dy = territory.lat - anchor[1];
  return Math.sqrt(dx * dx + dy * dy);
};

// Sweep every later-era nation, not only a handful of representative countries.
for (const era of eras) {
  const eraRoster = ROSTER.filter(n => n.era === era);
  assert.ok(eraRoster.length > 0, `${era} has a nation roster`);
  for (const nation of eraRoster) {
    const preview = previewWorld({ seed: 456, startEra: era, selectedNationId: nation.id, selectedNationName: nation.name, people: nation.people, aiDensity: 'Medium', difficulty: 'Classic' });
    assert.ok(preview.eligible.length > 0, `${nation.name} has eligible homeland choices`);
    const anchor = historicalNationAnchor(nation);
    assert.ok(preview.eligible.every(id => distance(terr(id), anchor) <= 35.1), `${nation.name} homeland choices remain geographically bounded`);
    assert.ok(!Object.values(preview.world.civs).some(c => c.displayName === nation.name), `${nation.name} is not duplicated as AI`);
  }
}

const selected = ROSTER.find(n => n.era === 'modern' && n.name === 'Canada');
assert.ok(selected, 'modern roster includes Canada');
const settings = { startEra: 'modern', selectedNationId: selected.id, selectedNationName: selected.name, people: selected.people, aiDensity: 'Full', difficulty: 'Classic', naturalDisasters: false, seed: 321 };
const preview = previewWorld(settings);
assert.ok(preview.eligible.length > 0, 'historical player homeland has eligible land');
assert.ok(preview.eligible.some(id => terr(id).country === 'Canada'), 'Canada player start includes Canadian homeland');
const ai = Object.values(preview.world.civs);
assert.equal(ai.length, 29, 'all other modern roster nations are represented at Full density');
assert.ok(ai.every(c => ROSTER.some(n => n.era === 'modern' && n.name === c.displayName)), 'AI nations use the selected era roster');
assert.ok(!ai.some(c => c.displayName === selected.name), 'selected player nation is not duplicated as AI');
const byName = name => ai.find(c => c.displayName === name);
assert.equal(terr(byName('United States').capitalId).country, 'United States of America', 'USA starts in North America');
assert.equal(terr(byName('Japan').capitalId).country, 'Japan', 'Japan starts in Japan');
assert.equal(terr(byName('Russian Federation').capitalId).country, 'Russia', 'Russia starts in Russia');
const session = Session.newGame({ settings, people: selected.people, playerName: selected.name, homelandId: preview.eligible[0], seed: preview.seed, world: preview.world });
const player = session.state.civilizations['civ-player'];
assert.equal(player.displayName, 'Canada', 'selected nation name carries into campaign');
assert.equal(player.eraId, 'modern', 'player begins in selected era');
assert.ok(GOVERNMENTS.some(g => g.id === player.government), 'selected nation maps to a valid playable government');
assert.equal(player.ideology, 'IDEO_LIBERALISM', 'modern nation ideology is carried into campaign');
assert.equal(player.nationId, selected.id, 'selected nation identity is preserved');
assert.equal(player.flagDescription, selected.flag, 'flag description is retained for future UI use');
assert.ok(player.uniqueUnit?.name, 'unique unit metadata is retained');
assert.ok(Math.abs(player.color.h - 7) < 3, 'Canada roster red is converted to a red map hue');
assert.equal(byName('United States').nationId, ROSTER.find(n => n.era === 'modern' && n.name === 'United States').id, 'AI nation identity is preserved');
console.log('Historical nation starts: all later-era homeland options bounded; roster identities, government, ideology, color, and AI anchors verified');
