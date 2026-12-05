import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

import { HISTORICAL_EVENTS } from '../../honor-of-empires/web/src/data/events.js';
import { WONDERS, WONDER_BY_ID } from '../../honor-of-empires/web/src/data/wonders.js';
import { DOOM_TRACKS } from '../../honor-of-empires/web/src/data/future.js';
import { clockDrift, trackHolders } from '../../honor-of-empires/web/src/sim/future.js';
import { TECH_BY_ID, ERA_BY_ID } from '../../honor-of-empires/web/src/data/rules.js';
import { MAP, terr } from '../../honor-of-empires/web/src/sim/world.js';
import { validateEventChoice, applyEventChoice } from '../../honor-of-empires/web/src/sim/events.js';
import { validateFuture } from '../../honor-of-empires/web/src/sim/future.js';
import { setGalacticDoctrine, executeGalacticOp } from '../../honor-of-empires/web/src/sim/galactic_war.js';
import { validateWonderOrder, startWonder } from '../../honor-of-empires/web/src/sim/wonders.js';
import { evaluateVictoryProgress, findVictor, applyVictoryCheck, LEGACY_SCORE_TARGET, EXODUS_COLONIES, EXODUS_MEGAPROJECTS } from '../../honor-of-empires/web/src/sim/victory.js';

test('historical event choices require a matching pending event and can only be applied once', () => {
  const event = HISTORICAL_EVENTS.find(e => e.id === 'evt_fertile_flood');
  assert.ok(event);
  const state = {
    turn: 4,
    civilizations: { c: { id: 'c', alive: true, displayName: 'Civ C' }, dead: { id: 'dead', alive: false } },
    resources: { c: { food: 10, gold: 0, influence: 0 }, dead: { food: 10, gold: 0, influence: 0 } },
    histEvents: { pending: { c: { id: event.id, turn: 4 }, dead: { id: event.id, turn: 4 } }, seen: [], lastTurn: {}, activeMods: {} },
  };
  assert.equal(validateEventChoice(state, 'c', event.id, 0), true);
  assert.equal(applyEventChoice(state, 'c', event.id, 0), true);
  assert.equal(state.resources.c.food, 55);
  assert.equal(state.civilizations.c.eventStability, 4);
  assert.equal(state.histEvents.pending.c, undefined);
  assert.ok(state.histEvents.seen.includes(event.id));

  const afterFirstChoice = structuredClone(state.resources.c);
  assert.equal(applyEventChoice(state, 'c', event.id, 0), false);
  assert.deepEqual(state.resources.c, afterFirstChoice);
  assert.equal(applyEventChoice(state, 'dead', event.id, 0), false);
});

test('WMD counter treaties require their counter technology and World Assembly membership', () => {
  const [trackId, track] = Object.entries(DOOM_TRACKS)[0];
  assert.ok(track?.counter && TECH_BY_ID[track.counter]);
  const state = {
    turn: 50,
    civilizations: { c: { id: 'c', alive: true, eraId: 'future' } },
    research: { c: { known: [] } },
    organisations: { world_assembly: { kind: 'world', members: ['c'] } },
    doomsday: { treaties: {}, lastStrike: {} },
  };
  const order = { type: 'sponsor_treaty', civId: 'c', track: trackId };
  assert.match(validateFuture(state, order, state.civilizations.c, () => false), /Requires/);
  state.research.c.known.push(track.counter);
  assert.equal(validateFuture(state, order, state.civilizations.c, () => false), true);
  state.civilizations.c.alive = false;
  assert.match(validateFuture(state, order, state.civilizations.c, () => false), /no longer active/i);
});


test('counter technologies remove unprotected doomsday pressure and reduce clock drift', () => {
  const [trackId, track] = Object.entries(DOOM_TRACKS)[0];
  const state = {
    turn: 100,
    civilizations: { c: { id: 'c', alive: true, isTribe: false } },
    research: { c: { known: [...track.techs] } },
    doomsday: { clock: 90, treaties: {}, holders: {}, warned: 0, events: [], lastStrike: {} },
    organisations: {},
  };
  assert.ok(trackHolders(state, trackId).unprotected.includes('c'));
  const exposed = clockDrift(state);
  state.research.c.known.push(track.counter);
  assert.equal(trackHolders(state, trackId).unprotected.length, 0);
  const protectedDrift = clockDrift(state);
  assert.ok(protectedDrift.net < exposed.net,
    'researching the counter technology must reduce the pressure toward midnight');
});

test('WMD strikes cannot target territories belonging to eliminated civilizations', () => {
  const state = {
    turn: 80,
    civilizations: {
      c: { id: 'c', alive: true, eraId: 'future' },
      dead: { id: 'dead', alive: false },
    },
    research: { c: { known: ['fusion_warheads'] } },
    territories: { target: { id: 'target', owner: 'dead' } },
    diplomacy: { 'c|dead': { status: 'war' } },
    doomsday: { lastStrike: {}, treaties: {} },
    space: { c: { colonies: [], done: [] } },
  };
  const result = validateFuture(state, { type: 'wmd_strike', civId: 'c', territoryId: 'target' }, state.civilizations.c, () => false);
  assert.match(result, /living enemy/i);
});

test('galactic operations reject dead actors and eliminated targets before spending resources', () => {
  const state = {
    turn: 20,
    civilizations: {
      c: { id: 'c', alive: true, eraId: 'future', displayName: 'Civ C' },
      dead: { id: 'dead', alive: false, eraId: 'future', displayName: 'Fallen' },
    },
    research: { c: { known: ['orbital_mechanics'] }, dead: { known: ['orbital_mechanics'] } },
    resources: { c: { gold: 1000, influence: 100 }, dead: { gold: 1000, influence: 100 } },
    territories: { target: { id: 'target', owner: 'dead' } },
    diplomacy: { 'c|dead': { status: 'war' } },
    armies: {}, cities: {}, space: {}, galacticOpCd: {},
  };
  const deadBefore = structuredClone(state.resources.dead);
  assert.equal(setGalacticDoctrine(state, 'dead', 'grand_republic').ok, false);
  assert.deepEqual(state.resources.dead, deadBefore);
  assert.equal(executeGalacticOp(state, 'dead', 'target', 'orbital_drop').ok, false);
  const before = structuredClone(state.resources.c);
  assert.equal(executeGalacticOp(state, 'c', 'target', 'orbital_drop').ok, false);
  assert.deepEqual(state.resources.c, before);
});

test('all 24 World Wonders have valid technology references and matching WebP artwork', () => {
  assert.equal(WONDERS.length, 24);
  const artDir = resolve(process.cwd(), 'honor-of-empires/web/src/assets/wonders');
  const ids = new Set();
  for (const wonder of WONDERS) {
    assert.ok(wonder.id && !ids.has(wonder.id), `duplicate or missing wonder ID: ${wonder.id}`);
    ids.add(wonder.id);
    assert.equal(WONDER_BY_ID[wonder.id], wonder);
    if (wonder.requires) assert.ok(TECH_BY_ID[wonder.requires], `${wonder.id} has a missing technology prerequisite`);
    assert.ok(existsSync(resolve(artDir, `${wonder.id}.webp`)), `missing wonder artwork: ${wonder.id}.webp`);
  }
});

test('wonder construction revalidates ownership, era-independent prerequisites and resource affordability', () => {
  const wonder = WONDER_BY_ID.great_pyramid;
  const tid = MAP.ids.find(id => ['desert', 'plains'].includes(terr(id)?.terrain));
  assert.ok(tid);
  const state = {
    turn: 10,
    civilizations: { c: { id: 'c', alive: true, eraId: 'ancient' }, dead: { id: 'dead', alive: false } },
    resources: { c: { gold: 200, stone: 100 }, dead: { gold: 200, stone: 100 } },
    territories: { [tid]: { id: tid, owner: 'c' } },
    cities: { [tid]: { territoryId: tid, ruins: false, buildings: [] } },
    research: { c: { known: ['masonry'] }, dead: { known: ['masonry'] } },
    settings: { wondersEnabled: true, pace: 'Normal' },
    wonders: { built: {}, inProgress: {}, completedThisTurn: [] },
  };
  assert.equal(validateWonderOrder(state, 'c', tid, wonder.id, []), true);
  const before = structuredClone(state.resources.c);
  assert.equal(startWonder(state, 'dead', tid, wonder.id), false);
  assert.deepEqual(state.resources.c, before);
  assert.equal(startWonder(state, 'c', tid, wonder.id), true);
  assert.equal(state.resources.c.gold, before.gold - wonder.cost.gold);
  assert.equal(state.resources.c.stone, before.stone - wonder.cost.stone);
  assert.equal(state.wonders.inProgress[wonder.id].length, 1);
});

function victoryState() {
  const territories = {};
  for (let i = 0; i < 10; i++) territories[`p${i}`] = { id: `p${i}`, owner: i === 0 ? 'player' : 'rival' };
  return {
    turn: 20,
    playerCivilizationId: 'player',
    civilizations: {
      player: { id: 'player', alive: true, isTribe: false, eraId: 'future', legacy: 0, displayName: 'Player' },
      rival: { id: 'rival', alive: true, isTribe: false, eraId: 'future', legacy: 0, displayName: 'Rival' },
    },
    territories,
    resources: { player: { influence: 0 }, rival: { influence: 0 } },
    diplomacy: {},
    space: { player: { colonies: [], done: [] }, rival: { colonies: [], done: [] } },
    wonders: { built: {} },
    historicBattles: [],
    doomsday: { extinct: false },
    victoryStatus: { outcome: 'undetermined' },
  };
}

test('all five victory paths evaluate their defining conditions', () => {
  const domination = victoryState();
  domination.turn = 6;
  domination.civilizations.rival.alive = false;
  assert.equal(evaluateVictoryProgress(domination, 'player').paths.find(p => p.id === 'domination').won, true);

  const exodus = victoryState();
  assert.equal(EXODUS_COLONIES, 5); assert.equal(EXODUS_MEGAPROJECTS, 3);
  exodus.space.player.colonies = ['moon', 'mars', 'asteroids'].map(body => ({ body, arriveTurn: 1 }));
  exodus.space.player.done = ['orbital_ring'];
  assert.equal(evaluateVictoryProgress(exodus, 'player').paths.find(p => p.id === 'exodus').won, false,
    'three colonies and one megaproject no longer end the Future era');
  exodus.space.player.colonies.push({ body: 'venus', arriveTurn: 1 }, { body: 'outer_moons', arriveTurn: 1 });
  exodus.space.player.done.push('dyson_swarm', 'global_mind');
  assert.equal(evaluateVictoryProgress(exodus, 'player').paths.find(p => p.id === 'exodus').won, true);

  const cultural = victoryState();
  cultural.civilizations.player.eraId = 'modern';
  cultural.territories = Object.fromEntries(Array.from({ length: 20 }, (_, i) => [`t${i}`, { id: `t${i}`, owner: 'player', pop: 10 }]));
  cultural.wonders.built = Object.fromEntries(['a','b','c','d','e'].map(id => [id, { owner: 'player' }]));
  cultural.research = { player: { known: Array(300).fill('calibration_tech'), futureLevel: 10 } };
  assert.equal(LEGACY_SCORE_TARGET, 2500);
  assert.equal(evaluateVictoryProgress(cultural, 'player').paths.find(p => p.id === 'cultural').won, true);
  cultural.research.player.known = Array(100).fill('calibration_tech');
  assert.equal(evaluateVictoryProgress(cultural, 'player').paths.find(p => p.id === 'cultural').won, false,
    'five Wonders alone must not bypass the calibrated 2,500 Legacy score target');
  cultural.research.player.known = Array(300).fill('calibration_tech');
  cultural.civilizations.player.eraId = 'industrial';
  assert.equal(evaluateVictoryProgress(cultural, 'player').paths.find(p => p.id === 'cultural').won, false,
    'Wonder & Legacy needs the Modern era');
  cultural.civilizations.player.eraId = 'modern';
  cultural.civilizations.rival.eraId = 'renaissance';
  cultural.civilizations.third = { id: 'third', alive: true, isTribe: false, eraId: 'renaissance', displayName: 'Third' };
  const outsiders = Object.fromEntries(Array.from({ length: 10 }, (_, i) => [`x${i}`, { id: `x${i}`, owner: i % 2 ? 'rival' : 'third', pop: 30 }]));
  const playerLands = cultural.territories;
  cultural.territories = { ...playerLands, ...outsiders };
  assert.equal(evaluateVictoryProgress(cultural, 'player').paths.find(p => p.id === 'cultural').won, false,
    'Wonder & Legacy waits until most of the world reaches the Industrial era');
  cultural.civilizations.rival.eraId = 'future'; delete cultural.civilizations.third;
  cultural.territories = { ...playerLands, ...Object.fromEntries(Array.from({ length: 400 }, (_, i) => [`r${i}`, { id: `r${i}`, owner: 'rival', pop: 30 }])) };
  cultural.research.rival = { known: Array(300).fill('calibration_tech'), futureLevel: 10 };
  assert.equal(evaluateVictoryProgress(cultural, 'player').paths.find(p => p.id === 'cultural').won, false,
    'the Wonder & Legacy winner must lead the world in Legacy');

  const diplomatic = victoryState();
  diplomatic.turn = 11;
  diplomatic.resources.player.influence = 120;
  diplomatic.diplomacy['player|rival'] = { status: 'alliance' };
  assert.equal(evaluateVictoryProgress(diplomatic, 'player').paths.find(p => p.id === 'diplomatic').won, true);

  const ascension = victoryState();
  ascension.doomsday.extinct = true;
  ascension.space.player.colonies = [{ body: 'moon', arriveTurn: 1 }];
  assert.equal(evaluateVictoryProgress(ascension, 'player').paths.find(p => p.id === 'ascension').won, true);
});

test('player is prioritized in simultaneous victory checks and victory is recorded once', () => {
  const state = victoryState();
  state.turn = 6;
  state.space.player.colonies = ['moon', 'mars', 'asteroids', 'venus', 'outer_moons'].map(body => ({ body, arriveTurn: 1 }));
  state.space.player.done = ['orbital_ring', 'dyson_swarm', 'global_mind'];
  state.space.rival.colonies = ['moon', 'mars', 'asteroids', 'venus', 'outer_moons'].map(body => ({ body, arriveTurn: 1 }));
  state.space.rival.done = ['orbital_ring', 'dyson_swarm', 'global_mind'];
  const victor = findVictor(state);
  assert.equal(victor.civId, 'player');
  const first = applyVictoryCheck(state);
  assert.equal(first.civId, 'player');
  assert.equal(applyVictoryCheck(state), null);
});
