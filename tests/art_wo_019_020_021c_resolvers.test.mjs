import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { artCulture, sprite } from '../honor-of-empires/web/src/ui/map_sprites.js';
import { MAP } from '../honor-of-empires/web/src/sim/world.js';
import { unitCardArt } from '../honor-of-empires/web/src/ui/art.js';
import { WO020_UNIT_CARD_IDS, WO020_SHIP_CARD_IDS, WO020_CARD_COUNT } from '../honor-of-empires/web/src/ui/unit_card_manifest.js';
import { UNIT_BY_ID, GOVERNMENTS } from '../honor-of-empires/web/src/data/rules.js';
import { COVERT_OPS } from '../honor-of-empires/web/src/sim/espionage.js';
import { dipIcon, govIcon } from '../honor-of-empires/web/src/ui/icons.js';

test('WO-019 maps each foundational people to its own art culture', () => {
  const expected = {
    'Woodland People': 'woodland',
    'Mountain People': 'mountain',
    'Plains People': 'plains',
    'Coastal People': 'coastal',
    'Desert People': 'desert',
    'Arctic People': 'arctic',
  };
  for (const [people, culture] of Object.entries(expected)) {
    assert.equal(artCulture({ people }, 'unused'), culture, people);
  }
});


test('WO-019 unowned resource nodes resolve by their land type', () => {
  const expected = { woodland: 'woodland', jungle: 'woodland', mountains: 'mountain', plains: 'plains', desert: 'desert', arctic: 'arctic' };
  for (const [terrain, peopleCulture] of Object.entries(expected)) {
    const tile = [...MAP.byId.values()].find(t => t.terrain === terrain && !t.coastal);
    if (tile) assert.equal(artCulture(null, tile.id), peopleCulture, terrain);
  }
  const coast = [...MAP.byId.values()].find(t => t.coastal);
  if (coast) assert.equal(artCulture(null, coast.id), 'coastal');
});

test('WO-020 registers all 310 manifest IDs and routes each to its exact card directory', () => {
  assert.equal(WO020_UNIT_CARD_IDS.size, 263);
  assert.equal(WO020_SHIP_CARD_IDS.size, 47);
  assert.equal(WO020_CARD_COUNT, 310);
  const deliveredUnitArt = {
    cavalry: 'cavalry.webp', horsemen: 'horsemen.webp',
    spearmen: 'spearmen.webp', swordsmen: 'hoe_iron_swordsman.webp',
    crossbowmen: 'hoe_medieval_crossbowman.webp', knights: 'hoe_medieval_knight.webp',
    men_at_arms: 'hoe_medieval_man_at_arms.webp', trebuchet: 'hoe_medieval_trebuchet.webp',
    cannon: 'hoe_renaissance_cannon.webp', cuirassiers: 'hoe_renaissance_cuirassier.webp',
    musketeers: 'hoe_renaissance_musketeer.webp', pike_and_shot: 'hoe_renaissance_pike_and_shot.webp',
    artillery_corps: 'hoe_industrial_artillery.webp', fighter_wing: 'hoe_industrial_interceptor.webp',
    jet_fighter: 'jet_fighter.webp', rifle_division: 'hoe_industrial_rifle_division.webp',
    armored_division: 'hoe_industrial_tank.webp', drone_swarm: 'hoe_modern_drone_swarm.webp',
    main_battle_tank: 'hoe_modern_mbt.webp', mech_infantry: 'hoe_modern_mech_infantry.webp',
    orbital_drop_support: 'hoe_future_drop_pod.webp', powered_armour: 'hoe_future_exosuit.webp',
    hover_tank: 'hoe_future_hover_tank.webp', assault_walker: 'hoe_future_mech_walker.webp',
    galley: 'hoe_bronze_galley.webp', trireme: 'hoe_iron_trireme.webp', cog: 'hoe_medieval_cog.webp',
    galleon: 'hoe_renaissance_galleon.webp', battleship: 'hoe_industrial_battleship.webp',
    missile_cruiser: 'hoe_modern_missile_cruiser.webp', void_dreadnought: 'hoe_future_void_dreadnought.webp',
    longship: 'longship.webp',
  };
  for (const id of WO020_UNIT_CARD_IDS) {
    assert.ok(UNIT_BY_ID[id], `missing game unit definition: ${id}`);
    const expected = deliveredUnitArt[id] || `${id}.webp`;
    assert.equal(unitCardArt({ id }, null), `./src/assets/cards/units/${expected}`, id);
  }
  for (const id of WO020_SHIP_CARD_IDS) {
    assert.ok(UNIT_BY_ID[id], `missing game ship definition: ${id}`);
    const expected = deliveredUnitArt[id] || `${id}.webp`;
    assert.equal(unitCardArt({ id }, null), `./src/assets/cards/ships/${expected}`, id);
  }
});

test('WO-021c routes every approved diplomacy asset to its named glyph', () => {
  const ids = ['trade','alliance','marriage','recon','steal_tech','sabotage','incite_rebels','sponsor_privateers','end_trade','break_alliance','end_intel'];
  for (const id of ids) {
    const html = dipIcon(id);
    assert.ok(html.includes(`./src/assets/glyphs/dip_${id}.svg`), id);
  }
  for (const op of COVERT_OPS) {
    assert.ok(dipIcon(op.id).includes(`./src/assets/glyphs/dip_${op.id}.svg`) || op.icon, op.id);
  }
  for (const id of ['peace','war','denounce','maps','intel','gift','fabricate_claim','renounce_claims']) {
    const path = `./src/assets/phase104/diplomacy_action_${id}.webp`;
    assert.ok(dipIcon(id).includes(path), id);
    assert.equal(readFileSync('honor-of-empires/web/'+path.slice(2)).toString('ascii',8,12),'WEBP',id);
  }
});

test('WO-021c gives all 18 governments their own named glyph', () => {
  const ids = ['absolute_monarchy','chiefdom','city_state','constitutional_monarchy','corporate_directorate','democratic_republic','despotic_empire','feudal_monarchy','military_junta','monarchy','planetary_hegemony','republic','synth_collective','theocracy','tribal_council','tribal_despotism','tribal_horde','vanguard_state'];
  for (const id of ids) {
    assert.ok(govIcon(id).includes(`./src/assets/glyphs/gov_${id}.svg`), id);
  }
  assert.equal(GOVERNMENTS.length, 18);
  for (const government of GOVERNMENTS) {
    assert.ok(govIcon(government.id).includes(`./src/assets/glyphs/gov_${government.id}.svg`), government.id);
  }
});


test('WO-019 routes late quarry art to the industrial quarry asset for all six foundational peoples', () => {
  const previousImage = globalThis.Image;
  const requested = [];
  globalThis.Image = class {
    set src(value) { this._src = value; requested.push(value); }
    get src() { return this._src; }
  };
  try {
    for (const culture of ['woodland', 'mountain', 'plains', 'coastal', 'desert', 'arctic']) {
      sprite('era_06_industrial_ww2', culture, 'quarry_late', { eraId: 'industrial' });
      assert.ok(
        requested.includes(`./src/assets/map_sprites/cultures/${culture}/era_06_industrial_ww2_quarry.webp`),
        `${culture} late quarry should use its industrial quarry art`,
      );
    }
  } finally {
    if (previousImage === undefined) delete globalThis.Image;
    else globalThis.Image = previousImage;
  }
});
