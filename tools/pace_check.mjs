// Pacing check: node tools/pace_check.mjs <Quick|Standard|Slow> <turns> [seed] [density] [difficulty]
// Plays a passive player and reports the turn at which the first nation, and half of all nations, entered each era.
const ROOT = new URL('../', import.meta.url).pathname; const pace = process.argv[2] || 'Standard'; const turns = +(process.argv[3] || 300); const seed = +(process.argv[4] || 11); const density = process.argv[5] || 'Medium'; const diff = process.argv[6] || 'Classic';
const { previewWorld } = await import(ROOT + '/src/sim/session.js');
const { GameCore } = await import(ROOT + '/src/core/game_core_shell.js');
const { createSystems } = await import(ROOT + '/src/sim/systems.js');
const { compareOrders } = await import(ROOT + '/src/sim/orders.js');
const { createInitialState, terr } = await import(ROOT + '/src/sim/world.js');
const { ERAS } = await import(ROOT + '/src/data/rules.js');
const settings = { difficulty: diff, aiDensity: density, naturalDisasters: true, people: 'Plains People', seed, startEra: 'ancient', aiMix: 'Balanced Mix', pace };
const pv = previewWorld(settings);
const home = pv.eligible.find(id => terr(id).adj.length >= 3) ?? pv.eligible[0];
const st = createInitialState({ seed: pv.seed, settings, playerName: 'H', people: settings.people, homelandId: home, world: pv.world });
const core = new GameCore({ initialState: st, systems: createSystems(), compareOrders });
const eraIdx = Object.fromEntries(ERAS.map(e => [e.id, e.index]));
const firstEra = {}, halfEra = {}; const t0 = performance.now(); let tl = []; let warsOnPlayer = 0, victory = null, maxRace = 0;
for (let i = 0; i < turns; i++) {
  const a = performance.now(); const r = await core.advanceTurn(); tl.push(performance.now() - a);
  if (!r.advanced) { console.log('ABORT', r.reason); break; }
  const s = core.getSnapshot().state;
  const nations = Object.values(s.civilizations).filter(c => c.alive && !c.isTribe);
  for (const e of ERAS) { const n = nations.filter(c => eraIdx[c.eraId] >= e.index).length; if (n && firstEra[e.id] == null) firstEra[e.id] = s.turn; if (n >= nations.length / 2 && halfEra[e.id] == null) halfEra[e.id] = s.turn; }
  warsOnPlayer += (s.lastTurnReport?.headlines || []).filter(h => /declares? war on/.test(h)).length;
  if (!victory && s.victoryStatus.outcome !== 'undetermined') victory = { turn: s.turn, ...s.victoryStatus };
}
const s = core.getSnapshot().state;
const nations = Object.values(s.civilizations).filter(c => c.alive && !c.isTribe);
const owned = {}; for (const t of Object.values(s.territories)) if (t.owner) owned[t.owner] = (owned[t.owner] || 0) + 1;
const avg = a => Math.round(a.reduce((x, y) => x + y, 0) / a.length);
console.log(JSON.stringify({ pace, diff, density, turns: s.turn, date: `${s.calendar.year} ${s.calendar.yearEra}`, worldEra: s.calendar.worldEra, firstEra, halfEra, nationsAlive: nations.length,
  topLand: Math.max(...Object.values(owned)), richest: Math.round(Math.max(...nations.map(c => s.resources[c.id].gold))), medianGold: Math.round(nations.map(c => s.resources[c.id].gold).sort((a, b) => a - b)[Math.floor(nations.length / 2)]),
  playerAlive: s.civilizations[s.playerCivilizationId].alive, warsOnPlayer, victory, msAvg: avg(tl), msLast20: avg(tl.slice(-20)), stateKB: Math.round(JSON.stringify(s).length / 1024) }));
