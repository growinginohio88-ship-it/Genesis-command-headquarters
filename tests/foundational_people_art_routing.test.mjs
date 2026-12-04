// Android QA branch: this test also exercises the people-to-art routing contract.
import test from 'node:test';
import assert from 'node:assert/strict';
import { MAP, generateWorld } from '../honor-of-empires/web/src/sim/world.js';
import { peopleOfLand } from '../honor-of-empires/web/src/sim/transform.js';
import { artCulture } from '../honor-of-empires/web/src/ui/map_sprites.js';

const PEOPLE_TO_ART_CULTURE = new Map([
  ['Woodland People', 'woodland'],
  ['Mountain People', 'mountain'],
  ['Plains People', 'plains'],
  ['Coastal People', 'coastal'],
  ['Desert People', 'desert'],
  ['Arctic People', 'arctic'],
]);

for (const aiDensity of ['Low', 'Medium', 'Full']) {
  test(`Ancient-start AI civilizations receive a foundational people and matching art route (${aiDensity})`, () => {
    const { civs } = generateWorld({
      seed: `foundational-art-routing-${aiDensity}`,
      aiDensity,
      startEra: 'ancient',
    });

    const civilizations = Object.values(civs);
    assert.ok(civilizations.length > 0, 'world generation should create AI civilizations');

    for (const civ of civilizations) {
      assert.ok(
        PEOPLE_TO_ART_CULTURE.has(civ.people),
        `${civ.displayName} has invalid foundational people: ${String(civ.people)}`,
      );
      assert.equal(
        artCulture(civ),
        PEOPLE_TO_ART_CULTURE.get(civ.people),
        `${civ.displayName} should route map art through its foundational people`,
      );
    }
  });
}

test('legacy civilizations without stored people still use the foundational art route', () => {
  const examples = new Map();
  for (const id of MAP.ids) {
    const territory = MAP.byId.get(id);
    const people = peopleOfLand(territory);
    if (!examples.has(people)) examples.set(people, id);
  }
  assert.equal(examples.size, 6, 'the frozen map should provide all six foundational land groups');

  for (const [people, capitalId] of examples) {
    const legacyCiv = { cultureId: 'nile', capitalId };
    assert.equal(
      artCulture(legacyCiv),
      PEOPLE_TO_ART_CULTURE.get(people),
      `legacy civilization at ${capitalId} should infer ${people} for map art`,
    );
  }
});
