#!/usr/bin/env node
/**
 * Repeatable campaign turn benchmark.
 * Usage: npm run pace -- --seed=20261201 --era=ancient --density=Medium --turns=50
 * Reports measurements only; no performance pass threshold is assumed.
 */
import { performance } from 'node:perf_hooks';
import { ERAS } from '../../web/src/data/rules.js';
import { Session, previewWorld } from '../../web/src/sim/session.js';

function readArgs(argv) {
  const out = { seed: 20261201, era: 'ancient', density: 'Medium', turns: 50 };
  for (const arg of argv) {
    if (arg === '--help' || arg === '-h') { out.help = true; continue; }
    const match = /^--([a-z-]+)=(.+)$/.exec(arg);
    if (!match) throw new Error('Expected --name=value, received: ' + arg);
    const [, key, value] = match;
    if (key === 'seed' || key === 'turns') out[key] = Number(value);
    else if (key === 'era') out.era = value.toLowerCase();
    else if (key === 'density') out.density = value[0].toUpperCase() + value.slice(1).toLowerCase();
    else throw new Error('Unknown option: --' + key);
  }
  return out;
}
function percentile(values, p) {
  if (!values.length) return 0;
  const sorted = [...values].sort((a,b)=>a-b);
  return sorted[Math.min(sorted.length-1, Math.ceil(p*sorted.length)-1)];
}
function median(values) {
  if (!values.length) return 0;
  const sorted = [...values].sort((a,b)=>a-b);
  const mid = Math.floor(sorted.length/2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid-1]+sorted[mid])/2;
}
const args = readArgs(process.argv.slice(2));
if (args.help) {
  console.log('Options: --seed=INTEGER --era=ERA_ID --density=Low|Medium|Full --turns=INTEGER');
  process.exit(0);
}
if (!Number.isSafeInteger(args.seed) || args.seed < 0) throw new Error('--seed must be a non-negative safe integer');
if (!Number.isInteger(args.turns) || args.turns < 1 || args.turns > 5000) throw new Error('--turns must be an integer from 1 to 5000');
if (!['Low','Medium','Full'].includes(args.density)) throw new Error('--density must be Low, Medium, or Full');
const era = ERAS.find(item => item.id === args.era);
if (!era) throw new Error('Unknown era "' + args.era + '". Available: ' + ERAS.map(x=>x.id).join(', '));

const settings = {
  difficulty: 'Classic',
  aiDensity: args.density,
  aiMix: 'Balanced Mix',
  naturalDisasters: true,
  wondersEnabled: true,
  pace: 'Standard',
  eventsMode: 'Standard',
  startingResources: 'Standard',
  customCapitalName: '',
  customColorHex: '',
  customFlagMotif: '',
  customTraits: [],
  startEra: era.id,
  selectedNationId: null,
  people: 'Woodland People',
  seed: args.seed,
};
const setupStart = performance.now();
const preview = previewWorld(settings);
if (!preview.eligible.length) throw new Error('No eligible player homeland for benchmark setup');
const session = Session.newGame({
  settings,
  people: settings.people,
  playerName: 'Pace Benchmark',
  homelandId: preview.eligible[0],
  seed: preview.seed,
  world: preview.world,
});
const setupMs = performance.now() - setupStart;
const turnTimes = [];
for (let i=0; i<args.turns; i++) {
  const start = performance.now();
  const result = await session.endTurn();
  const elapsed = performance.now() - start;
  if (!result.advanced) throw new Error('Turn ' + (i+1) + ' failed: ' + (result.reason || 'unknown reason'));
  turnTimes.push(elapsed);
}
const totalTurnMs = turnTimes.reduce((sum,n)=>sum+n,0);
const state = session.state;
console.log(JSON.stringify({
  benchmark: 'honor-of-empires-turn-pace',
  seed: args.seed,
  era: era.id,
  density: args.density,
  requestedTurns: args.turns,
  completedTurns: turnTimes.length,
  civilizationCount: Object.keys(state.civilizations || {}).length,
  territoryCount: Object.keys(state.territories || {}).length,
  setupMs: Number(setupMs.toFixed(2)),
  totalTurnMs: Number(totalTurnMs.toFixed(2)),
  meanTurnMs: Number((totalTurnMs/turnTimes.length).toFixed(2)),
  medianTurnMs: Number(median(turnTimes).toFixed(2)),
  p95TurnMs: Number(percentile(turnTimes,.95).toFixed(2)),
  maxTurnMs: Number(Math.max(...turnTimes).toFixed(2)),
  note: 'Measurement only; no pass threshold is configured.',
}, null, 2));
