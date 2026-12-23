import test from 'node:test';
import assert from 'node:assert/strict';
import { createBattleLab } from '../honor-of-empires/web/src/lab/battle_lab_model.js';
import { MISSILES, strikeReach, strikeEstimate, strikeTarget, interceptChance, aiStrikes, missilesOf, DRONES, dronesOf, droneLosses } from '../honor-of-empires/web/src/sim/bombardment.js';
import { armyArtilleryPower, barrageTargets, gunReach, fieldWorkTier, BARRAGE } from '../honor-of-empires/web/src/sim/field_works.js';
import { terr } from '../honor-of-empires/web/src/sim/world.js';
import { pointOf, zonesOf } from '../honor-of-empires/web/src/sim/sea.js';
import { developmentShare, DEVELOPMENT } from '../honor-of-empires/web/src/data/spending.js';
import { realmYield } from '../honor-of-empires/web/src/sim/effects.js';
import { existsSync } from 'node:fs';
import { buildAiFieldWorks } from '../honor-of-empires/web/src/sim/systems.js';
import { TECH_BY_ID, UNITS, UNIT_BY_ID, TECHS } from '../honor-of-empires/web/src/data/rules.js';
import { drawShot, shotLife, shotCues, impactAt } from '../honor-of-empires/web/src/ui/bombard_fx.js';

const lab = (era = 'modern') => {
  const l = createBattleLab({ era, domain: 'land', seed: 3 }), s = l.state, me = l.playerId, foe = l.enemyId;
  const k = [me, foe].sort().join('|'); s.diplomacy[k] = { ...(s.diplomacy[k] || {}), status: 'war' };
  Object.assign(s.resources[me], { gold: 1e5, influence: 1e4, uranium: 100 }); s.doomsday ??= { clock: 0, lastStrike: {}, treaties: {} };
  return { l, s, me, foe, home: l.home, target: l.target, mine: s.armies['lab-blue'], theirs: s.armies['lab-red'] };
};
const learn = (s, civ, ...t) => { s.research[civ].known = [...new Set([...s.research[civ].known, ...t])]; };
const men = a => Object.entries(a?.units || {}).reduce((n, [u, k]) => n + k * (a.hp?.[u] ?? 1), 0);

test('cannon reach only the land next door; stronger artillery reaches further, railway guns furthest of its age', () => {
  for (const id of ['cannon', 'field_artillery', 'demi_culverin']) assert.equal(gunReach(id), 0, id);
  assert.ok(gunReach('artillery_corps') > 0 && gunReach('railway_gun') > gunReach('artillery_corps'));
  assert.ok(gunReach('mlrs_battery') > gunReach('sp_artillery') && gunReach('orbital_rail_bat') > gunReach('mlrs_battery'));
  assert.equal(gunReach('trebuchet'), -1);
  const { s, me, foe, home, target, mine } = lab(), far = Object.keys(s.territories).filter(id => id !== home && !terr(home).adj.includes(id)).map(id => [Math.hypot(terr(id).lx - terr(home).lx, terr(id).ly - terr(home).ly), id]).sort((a, b) => a[0] - b[0])[0];
  s.territories[far[1]].owner = foe; mine.territoryId = home; mine.units = { cannon: 10 }; mine.hp = {};
  assert.deepEqual(barrageTargets(s, mine).tids.includes(far[1]), false);
  mine.units = { railway_siege_gun: 10 }; assert.equal(barrageTargets(s, mine).tids.includes(far[1]), far[0] <= gunReach('railway_siege_gun'));
  assert.ok(barrageTargets(s, mine).tids.includes(target)); assert.ok(me);
});

test('only the guns whose range covers the target fire', () => {
  const { s, foe, home, mine } = lab(); mine.territoryId = home; mine.units = { cannon: 10, orbital_rail_bat: 1 }; mine.hp = {};
  const far = Object.keys(s.territories).find(id => { const d = Math.hypot(terr(id).lx - terr(home).lx, terr(id).ly - terr(home).ly); return !terr(home).adj.includes(id) && d > 60 && d < 100; });
  s.territories[far].owner = foe;
  assert.ok(armyArtilleryPower(mine, far) > 0 && armyArtilleryPower(mine, far) < armyArtilleryPower(mine));
});

test('a bombardment wears down troops, morale, walls, city and field works, and never past the limit for one turn', () => {
  const { s, me, foe, home, target, mine, theirs } = lab();
  mine.territoryId = home; mine.units = { sp_howitzer: 20 }; mine.hp = {}; theirs.territoryId = target; theirs.units = { mech_infantry: 20 }; theirs.hp = {}; theirs.morale = 70;
  Object.assign(s.cities[target], { walls: 2, wallHp: 100, damage: 0, garrison: { mech_infantry: 20 } }); s.territories[target].fieldWorks = { aa_nest: 1 };
  const before = men(theirs), r = strikeTarget(s, me, { kind: 'guns', id: mine.id }, target);
  assert.ok(r.ok, r.reason); assert.ok(men(theirs) < before); assert.ok(theirs.morale < 70);
  assert.ok(s.cities[target].wallHp < 100 && s.cities[target].damage > 0 && s.cities[target].garrison.mech_infantry < 20 && s.territories[target].devastation > 0);
  assert.equal(strikeTarget(s, me, { kind: 'guns', id: mine.id }, target).ok, false, 'once a turn');
  for (let i = 0; i < 6; i++) { const id = 'g' + i; s.armies[id] = { ...structuredClone(mine), id, lastBarrageTurn: -1 }; strikeTarget(s, me, { kind: 'guns', id }, target); }
  assert.ok(men(theirs) >= before * (1 - BARRAGE.most) - 1.5, `${men(theirs)} of ${before}`);
  assert.equal(s.territories[target].owner, foe); assert.ok(s.bombardFire.length >= 1);
});

test('friends, allies and nations at peace are never targets', () => {
  const { s, me, foe, home, target, mine } = lab(); mine.territoryId = home; mine.units = { sp_howitzer: 20 };
  learn(s, me, 'total_war'); s.territories[home].fieldWorks = { missile_site: 1 };
  s.cities[home].garrison = { strategic_bomber: 4 };
  const k = [me, foe].sort().join('|');
  for (const status of ['peace', 'alliance']) { s.diplomacy[k].status = status; for (const src of [{ kind: 'guns', id: mine.id }, { kind: 'air', id: home, city: true }, { kind: 'missile', id: home, missile: 'rocket' }]) { assert.equal(strikeReach(s, me, src).ok, false); assert.equal(strikeTarget(s, me, src, target).ok, false); } }
});

test('ships shell the coasts of their own waters', () => {
  const { s, me, foe, mine } = lab(); const coast = Object.keys(s.territories).find(id => zonesOf(id).length), z = zonesOf(coast)[0];
  s.territories[coast].owner = foe; mine.territoryId = z; mine.units = { battleship: 6 }; mine.hp = {};
  const q = strikeReach(s, me, { kind: 'guns', id: mine.id }); assert.ok(q.ok, q.reason); assert.ok(q.tids.includes(coast));
  assert.ok(strikeTarget(s, me, { kind: 'guns', id: mine.id }, coast).ok); assert.equal(s.bombardFire.at(-1).kind, 'ship');
  assert.equal(gunReach('ship_of_the_line'), 0); assert.ok(gunReach('missile_cruiser') > gunReach('battleship'));
});

test('aircraft strike within flying range, once a turn, and anti-aircraft guns make them pay', () => {
  const run = guns => { const { s, me, foe, home, target, theirs } = lab(); delete s.armies[theirs.id]; for (const c of Object.values(s.cities)) if (s.territories[c.territoryId].owner === foe) c.garrison = {}; s.cities[home].garrison = { strategic_bomber: 3 }; s.territories[target].fieldWorks = guns ? { aa_nest: 1 } : {}; const src = { kind: 'air', id: home, city: true }, e = strikeEstimate(s, me, src, target), r = strikeTarget(s, me, src, target); assert.ok(r.ok, r.reason); assert.equal(strikeReach(s, me, src).ok, false); return [e, s.cities[home].garrison.strategic_bomber || 0, s.cities[target].damage]; };
  const [open, left, hurt] = run(false), [met, left2] = run(true);
  assert.equal(open.loss, 0); assert.equal(left, 3); assert.ok(hurt > 0); assert.ok(met.loss > 0 && met.structure < open.structure); assert.ok(left2 <= 3);
});

test('missiles: five types, each with its own technology, each reaching further, up to the whole world', () => {
  assert.deepEqual(MISSILES.map(m => m.id), ['rocket', 'tactical', 'cruise', 'medium', 'icbm']);
  for (let i = 1; i < MISSILES.length; i++) { assert.ok(MISSILES[i].radius > MISSILES[i - 1].radius); assert.ok(MISSILES[i].cost.gold > MISSILES[i - 1].cost.gold); }
  for (const m of MISSILES) assert.ok(TECH_BY_ID[m.requires], m.requires);
  const { s, me, home, target } = lab(); s.research[me].known = s.research[me].known.filter(t => !MISSILES.some(m => m.requires === t));
  const src = { kind: 'missile', id: home, missile: 'rocket' };
  assert.equal(strikeReach(s, me, src).ok, false, 'no site'); s.territories[home].fieldWorks = { missile_site: 1 };
  assert.equal(strikeReach(s, me, src).ok, false, 'no technology'); assert.equal(missilesOf(s, me).length, 0);
  learn(s, me, 'total_war'); assert.equal(fieldWorkTier(s, me, 'missile_site').level, 0);
  const gold = s.resources[me].gold; const r = strikeTarget(s, me, src, target); assert.ok(r.ok, r.reason); assert.equal(s.resources[me].gold, gold - MISSILES[0].cost.gold);
  assert.equal(strikeReach(s, me, src).ok, false, 'one launch a turn');
  s.turn++; learn(s, me, 'satellite_recon_3'); const far = Object.keys(s.territories).map(id => [Math.abs(pointOf(id).x - pointOf(home).x), id]).sort((a, b) => b[0] - a[0])[0][1]; s.territories[far].owner = s.territories[target].owner;
  assert.ok(strikeReach(s, me, { ...src, missile: 'icbm' }).tids.includes(far)); assert.equal(fieldWorkTier(s, me, 'missile_site').level, 2);
});

test('nuclear warheads need the deterrent and the longer missiles, devastate, and move the Doomsday Clock', () => {
  const { s, me, foe, home, target, theirs } = lab(); learn(s, me, 'satellite_recon_3', 'guided_missiles'); s.territories[home].fieldWorks = { missile_site: 1 };
  s.research[foe].known = s.research[foe].known.filter(t => !['guided_missiles', 'laser_weapons', 'planetary_shield'].includes(t));
  theirs.territoryId = target; const src = { kind: 'missile', id: home, missile: 'icbm', nuclear: true };
  s.civilizations[me].nuclear = false; assert.match(strikeReach(s, me, src).reason, /Deterrent/);
  s.civilizations[me].nuclear = true; assert.match(strikeReach(s, me, { ...src, missile: 'tactical' }).reason, /cannot carry/);
  const pop = s.territories[target].pop, n = men(theirs), clock = s.doomsday.clock || 0;
  const r = strikeTarget(s, me, src, target, () => {}); assert.ok(r.ok, r.reason);
  assert.ok(s.territories[target].pop < pop * 0.7); assert.ok(men(s.armies[theirs.id]) < n * 0.6); assert.ok(s.doomsday.clock > clock);
  s.turn++; assert.match(strikeReach(s, me, src).reason, /ready again/);
});

test('missile defences shoot some missiles down, cruise missiles more often, and flak never', () => {
  const { s, me, foe, target } = lab(), m = id => MISSILES.find(x => x.id === id); s.territories[target].fieldWorks = { aa_nest: 1 };
  s.research[foe].known = s.research[foe].known.filter(t => !['guided_missiles', 'laser_weapons'].includes(t)); assert.equal(interceptChance(s, me, target, m('cruise')), 0);
  learn(s, foe, 'guided_missiles'); assert.ok(interceptChance(s, me, target, m('cruise')) > interceptChance(s, me, target, m('medium'))); assert.equal(interceptChance(s, me, target, m('icbm')), 0);
  learn(s, foe, 'laser_weapons'); assert.ok(interceptChance(s, me, target, m('icbm')) > 0 && interceptChance(s, me, target, m('icbm')) <= 0.6);
});

test('computer nations fire back, but use a nuclear warhead only in answer to one', () => {
  const { s, me, foe, home, target, mine, theirs } = lab(); mine.territoryId = home; theirs.territoryId = target; theirs.units = { sp_howitzer: 20 }; theirs.hp = {}; theirs.owner = foe;
  Object.assign(s.resources[foe], { gold: 1e5, influence: 1e4, uranium: 100 }); learn(s, foe, 'satellite_recon_3'); s.civilizations[foe].nuclear = true; s.civilizations[foe].isPlayer = false; s.civilizations[me].isPlayer = true; s.territories[target].fieldWorks = { missile_site: 1 };
  for (let i = 0; i < 4; i++) { s.turn++; s.bombardFire = []; aiStrikes(s, () => true, () => {}); assert.ok(!s.bombardFire.some(x => x.kind === 'nuclear')); if (!i) assert.ok(s.bombardFire.some(x => x.owner === foe)); }
  s.doomsday.struckBy = { [foe]: { by: me, turn: s.turn } }; s.turn++; s.bombardFire = []; aiStrikes(s, () => true, () => {}); assert.ok(s.bombardFire.some(x => x.kind === 'nuclear' && x.owner === foe));
});

test('every kind of shot draws from launch to smoke and then ends', () => {
  const g = new Proxy({}, { get: (o, k) => k in o ? o[k] : /^create\w+Gradient$/.test(k) ? () => ({ addColorStop() {} }) : (...a) => { for (const v of a) if (typeof v === 'number') assert.ok(Number.isFinite(v), String(k)); }, set: (o, k, v) => { o[k] = v; return true; } });
  for (const kind of ['guns', 'ship', 'air', 'rocket', 'tactical', 'cruise', 'medium', 'icbm', 'nuclear', ...DRONES.map(d => 'drone_' + d.id)]) for (const down of [false, true]) { const shot = { kind, seed: 3, a: { x: 0, y: 0 }, b: { x: 200, y: 40 }, k: 1, down }; for (let s = 0; s < shotLife(kind); s += .1) assert.equal(drawShot(g, shot, s), true); assert.equal(drawShot(g, shot, shotLife(kind) + .1), false); }
});
test('guns named here exist', () => assert.ok(UNITS.some(u => u.id === 'railway_siege_gun')));

test('drones: four generations, each opened by its technology, each reaching further, hitting harder and more often', () => {
  assert.deepEqual(DRONES.map(d => d.id), ['loitering', 'armed', 'swarm', 'hunter']);
  for (let i = 1; i < 4; i++) for (const k of ['radius', 'share', 'structure', 'aim', 'stealth']) assert.ok(DRONES[i][k] > DRONES[i - 1][k], k);
  assert.deepEqual(DRONES.map(d => TECH_BY_ID[d.requires].era), ['modern', 'modern', 'future', 'future']);
  const { s, me, home, target, mine } = lab(); mine.territoryId = home; s.research[me].known = s.research[me].known.filter(t => !DRONES.some(d => d.requires === t));
  const src = { kind: 'drone', id: mine.id, drone: 'loitering' };
  assert.equal(dronesOf(s, me).length, 0); assert.match(strikeReach(s, me, src).reason, /Requires/);
  learn(s, me, 'computers'); const gold = s.resources[me].gold, r = strikeTarget(s, me, src, target); assert.ok(r.ok, r.reason); assert.equal(s.resources[me].gold, gold - DRONES[0].cost.gold);
  assert.equal(strikeReach(s, me, src).ok, false, 'once a turn'); assert.equal(s.bombardFire.at(-1).kind, 'drone_loitering');
});
test('drones are the cheap alternative: less harm, poorer aim and a small part of the price of the missiles of their time', () => {
  const m = id => MISSILES.find(x => x.id === id), d = id => DRONES.find(x => x.id === id);
  for (const [a, b] of [['loitering', 'tactical'], ['armed', 'medium'], ['swarm', 'icbm'], ['hunter', 'icbm']]) { assert.ok(d(a).cost.gold * 5 <= m(b).cost.gold); assert.ok(d(a).share < m(b).share && d(a).structure < m(b).structure); }
  assert.ok(d('loitering').aim < m('tactical').aim && d('armed').aim < m('medium').aim && d('swarm').aim < m('icbm').aim);
});
test('land the drones reached is marked: guns hit harder there until the turn ends; friends are never targets', () => {
  const { s, me, foe, home, target, mine } = lab(); mine.territoryId = home; mine.units = { sp_howitzer: 4 }; mine.hp = {}; learn(s, me, 'computers'); s.territories[target].fieldWorks = {};
  s.research[foe].known = s.research[foe].known.filter(t => t !== 'guided_missiles');
  const guns = { kind: 'guns', id: mine.id }, plain = strikeEstimate(s, me, guns, target).effective;
  assert.ok(strikeTarget(s, me, { kind: 'drone', id: mine.id, drone: 'loitering' }, target).ok); assert.ok(strikeEstimate(s, me, guns, target).effective > plain * 1.15);
  s.turn++; assert.ok(Math.abs(strikeEstimate(s, me, guns, target).effective - plain) < plain * .05);
  s.diplomacy[[me, foe].sort().join('|')].status = 'peace'; assert.equal(strikeReach(s, me, { kind: 'drone', id: mine.id, drone: 'loitering' }).ok, false);
});
test('anti-aircraft fire stops drones, later generations far less, and only thins a swarm', () => {
  const { s, me, foe, target, home, mine } = lab(); mine.territoryId = home; learn(s, me, ...DRONES.map(d => d.requires)); s.territories[target].fieldWorks = { aa_nest: 1 };
  const l = DRONES.map(d => droneLosses(s, me, target, d)); for (let i = 1; i < 4; i++) assert.ok(l[i] < l[i - 1], l.join()); assert.ok(l[0] > .2 && l[0] <= .7);
  const e = strikeEstimate(s, me, { kind: 'drone', id: mine.id, drone: 'swarm' }, target); assert.ok(e.thinned > 0 && e.share < DRONES[2].share && !e.intercept);
});
test('missiles go wide sometimes and then do little; the first rockets most often', () => {
  assert.ok(MISSILES[0].aim < Math.min(...MISSILES.slice(1).map(m => m.aim)));
  const { s, me, foe, home, target } = lab(); learn(s, me, 'total_war'); s.territories[home].fieldWorks = { missile_site: 1 }; s.research[foe].known = s.research[foe].known.filter(t => !['guided_missiles', 'laser_weapons'].includes(t));
  let wide = 0; for (let i = 0; i < 60; i++) { s.turn++; const r = strikeTarget(s, me, { kind: 'missile', id: home, missile: 'rocket' }, target); assert.ok(r.ok, r.reason); if (r.wide) wide++; } assert.ok(wide > 10 && wide < 40, String(wide));
});
test('every shot has sounds that exist, timed with the picture, and the hit is heard when it lands', () => {
  const dir = new URL('../honor-of-empires/web/src/assets/combat/bc06/sfx/', import.meta.url);
  for (const kind of ['guns', 'ship', 'air', ...MISSILES.map(m => m.id), 'nuclear', ...DRONES.map(d => 'drone_' + d.id)]) for (const age of [4, 5, 6, 7]) for (const down of [false, true]) {
    const cues = shotCues({ kind, age, down, thinned: .4 }); assert.ok(cues.length > 1);
    for (const [t, name, loud, speed] of cues) { assert.ok(t >= 0 && t < shotLife(kind) && loud > 0 && speed > 0); if (name[0] !== '~') assert.ok(existsSync(new URL(/_1760$/.test(name) ? name + '.ogg' : `sfx_${name}.ogg`, dir)), name); }
    if (!down) assert.ok(cues.some(c => Math.abs(c[0] - impactAt(kind)) < .1), kind);
  }
});
test('higher technology costs more: development, equipment and works', () => {
  const mid = era => { const v = TECHS.filter(t => t.era === era && t.cost).map(developmentShare).sort((a, b) => a - b); return v[v.length >> 1]; };
  assert.equal(mid('renaissance'), 0); assert.ok(mid('industrial') > 0 && mid('modern') > mid('industrial') && mid('future') > mid('modern')); assert.ok(Math.max(...TECHS.map(developmentShare)) <= DEVELOPMENT.future.share * DEVELOPMENT.most + 1e-9);
  const { s, me } = lab(); s.research[me].current = null; const free = realmYield(s, me); s.research[me].current = 'space_flight'; const paid = realmYield(s, me);
  assert.ok(paid.developmentGold > 0 && Math.abs(paid.upkeepGold - free.upkeepGold - paid.developmentGold) < .01);
  assert.ok(UNIT_BY_ID.starfighter_wing.cost.gold > UNIT_BY_ID.jet_fighter.cost.gold * 2);
});
test('computer nations at war build a launch site when they can afford one, and fire the strongest missile that is a small part of their treasury', () => {
  const run = gold => {
    const { s, me, foe, home, target, mine, theirs } = lab(); mine.territoryId = home; theirs.territoryId = target; s.civilizations[foe].isPlayer = false; s.civilizations[me].isPlayer = true;
    s.research[foe].known = s.research[foe].known.filter(t => !MISSILES.some(m => m.requires === t)); learn(s, foe, 'total_war', 'guided_missiles', 'smart_munitions'); s.territories[target].fieldWorks = {};
    Object.assign(s.resources[foe], { gold, stone: 1e4, wood: 1e4 }); for (let i = 0; i < 9; i++) buildAiFieldWorks(s);
    if (!Object.values(s.territories).some(t => t.owner === foe && t.fieldWorks?.missile_site)) return 'no site';
    s.resources[foe].gold = gold; for (let i = 0; i < 4; i++) { s.turn++; s.bombardFire = []; aiStrikes(s, () => true, () => {}); const q = s.bombardFire.find(x => MISSILES.some(m => m.id === x.kind)); if (q) return q.kind; } return 'none';
  };
  assert.equal(run(1500), 'no site'); assert.equal(run(50000), 'cruise');
});
test('computer guns fire first at the land their own army is attacking', () => {
  const { s, me, foe, home, target, mine, theirs } = lab(); s.civilizations[foe].isPlayer = false; s.civilizations[me].isPlayer = true; theirs.territoryId = target; theirs.units = { sp_howitzer: 12 }; theirs.hp = {}; s.resources[foe].gold = 2000;
  const other = terr(target).adj.find(id => id !== home); s.territories[other].owner = me; mine.territoryId = other; if (s.cities[home]) s.cities[home].garrison = {};
  const fire = () => { s.turn++; s.bombardFire = []; aiStrikes(s, () => true, () => {}); return s.bombardFire.find(x => x.kind === 'guns')?.target; };
  theirs.order = null; const usual = fire(); assert.ok([home, other].includes(usual)); const next = usual === home ? other : home; theirs.order = { stance: 'attack', targetId: next }; assert.equal(fire(), next);
});
test('a nation the computer plays fires without officials, even when it is the player’s own', () => {
  const { s, me, foe, home, target, mine, theirs } = lab(); s.civilizations[foe].isPlayer = false; s.civilizations[me].isPlayer = false; s.councilSeats = {}; for (const g of Object.values(s.greatPeople || {})) if (g.civId === me) g.alive = false;
  mine.territoryId = home; mine.units = { sp_howitzer: 20 }; mine.hp = {}; theirs.territoryId = target; learn(s, me, ...MISSILES.map(m => m.requires), ...DRONES.map(d => d.requires)); s.territories[home].fieldWorks = { missile_site: 1 };
  const kinds = new Set(); for (let i = 0; i < 6; i++) { s.turn++; s.bombardFire = []; aiStrikes(s, () => true, () => {}); for (const x of s.bombardFire) if (x.owner === me) kinds.add(x.kind); }
  assert.ok(kinds.has('guns')); assert.ok(kinds.size > 1, [...kinds].join());
});
