import { combatFormationOptions, combatPlanOptions } from './battle_options.js';
import { formationPicture } from './field_formation.js';
import { tacticEligibility } from '../sim/tactics.js';
import { setArmyBattlePlan } from '../sim/war_depth.js';
import { tacticOf, withdrawNow } from '../sim/systems.js';
import { withdrawalHtml } from './engagement_orders.js';
import { TACTICS } from '../data/rules.js';
/**
 * The siege as its own war mode. The painted scene (siege_field.js) carries the orders: every siege work is a place on
 * the ground, tapped to see what it would change and to build it. Below it runs the race every siege comes down to:
 * do the walls fall first, or does the food run out? The rules and the numbers come from sim/, never from here.
 */
import { phaseCost,phaseCostText } from '../sim/combat_cost.js';
import { siegeSceneSvg, siegeLayout } from './siege_field.js';
import { siegeOutlook, stormOutlook } from '../sim/systems.js';
import { siegeWorksOpen, siegeAnswersOpen, siegeWorkCost, siegeAnswerCost, siegeEffectText, formOf } from '../sim/siege_works.js';
import { SIEGE_WORK_BY_ID, SIEGE_ANSWER_BY_ID } from '../data/siege_works.js';
import { SIEGE, UNIT_BY_ID, ERA_BY_ID } from '../data/rules.js';
import { countArmiesMen } from '../sim/battle_reports.js';
import { garrisonForce } from '../sim/military_xp.js';
import { isFleet, isAirGroup, armySpeed } from '../sim/effects.js';
import { campaignMovementBudget } from '../sim/util.js';
import { findPath } from '../sim/orders.js';
import { terr } from '../sim/world.js';
import { flagSvg } from './art.js';
import { optionHelp } from './option_help.js';
import { artCulture, townArtCulture, ERA_SHEET, foundationalCitySpritePath, expansionSpritePath, spriteFile, trimmedSprite, onSpriteLoad } from './map_sprites.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const knows = (s, id, t) => !!s.research?.[id]?.known?.includes(t), n = (v) => Math.round(v).toLocaleString('en-US'), pct = (v) => `${Math.round(v * 100)}%`;
const turns = (v) => v >= 100 ? 'over 100 turns' : v === 1 ? '1 turn' : `${v} turns`, phases = (v) => turns(v).replace('turn', 'phase'), short = (v) => v >= 100 ? '100+' : String(v);
const costHtml = (c) => Object.entries(c || {}).filter(([, v]) => v).map(([k, v]) => `<span>${n(v)} ${esc(k)}</span>`).join('');
/** The painting on a site's card, by its age form. */
const CARD = {
  breach: ['battering_ram', 'siege_miners_m', 'bombard', 'heavy_howitzer', 'strategic_bomber', 'kinetic_artillery'],
  storm: ['siege_ladders', 'siege_tower', 'grenadiers', 'stormtroopers', 'heavy_tank_bn', 'siege_mech'],
  ring: ['pioneer_fortifiers', 'castle_garrison', 'pioneer_engineers_r', 'trench_infantry', 'logistics_battalion', 'hunter_drone_hives'],
  fire: ['fire_archers', 'mangonel', 'bombard_mortar', 'chemical_artillery', 'cruise_missile_bat', 'tactical_laser_ciws'],
  gate: ['city_watch_b', 'city_watch_b', 'mercenary_company', 'colonial_militia', 'sas_tier1', 'cyber_warfare_unit'],
  repair: ['castle_garrison', 'pioneer_fortifiers', 'pioneer_engineers_r', 'engineer_battalion', 'shield_projector'],
  sally: ['fire_archers', 'sapper_corps', 'stormtroopers', 'commando_unit', 'drone_swarm'],
};
const STORM_TIER = { medieval: 2, renaissance: 3, industrial: 4, modern: 5, future: 6 }, round2 = (v) => { const p = 10 ** Math.max(0, Math.floor(Math.log10(Math.max(1, v))) - 1); return n(Math.round(v / p) * p); };
export const sitePicture = (id, tier) => `./src/assets/cards/units/${CARD[id]?.[tier - 1] || 'siege_engineers'}.webp`;

/* ---------- what is true ---------- */
const besiegersOf = (s, tid) => { const by = s.cities[tid]?.siege?.by; return Object.values(s.armies || {}).filter(a => a.owner === by && a.territoryId === tid && !isFleet(a) && !isAirGroup(a)); };
/** The same siege with other works, another plan or other walls: what an order would change. */
function altered(s, tid, { works, plan, wallHp } = {}) {
  const city = s.cities[tid], siege = { ...city.siege, works: { ...(city.siege.works || {}), ...works } }; if (plan !== undefined) siege.plan = plan;
  return { ...s, cities: { ...s.cities, [tid]: { ...city, siege, ...(wallHp === undefined ? {} : { wallHp }) } } };
}
/** Everything the siege screen shows, worked out from the campaign and this turn's orders. */
export function siegeModel(s, tid, civId, { pending = [], probe = () => true } = {}) {
  const city = s.cities?.[tid], t = s.territories?.[tid], siege = city?.siege; if (!siege || !t || ![siege.by, t.owner].includes(civId)) return null;
  const attacking = siege.by === civId, mine = pending.filter(o => o.territoryId === tid), armies = besiegersOf(s, tid);
  const ordered = Object.fromEntries(mine.filter(o => o.type === 'siege_work').map(o => [o.workId, formOf(s, civId, SIEGE_WORK_BY_ID[o.workId])?.tier || 1]));
  const plan = mine.find(o => o.type === 'siege_plan')?.plan ?? siege.plan, repair = mine.find(o => o.type === 'siege_answer' && o.answerId === 'repair');
  const walls = city.wallHp ?? 100, mended = repair ? Math.min(100, walls + (formOf(s, civId, SIEGE_ANSWER_BY_ID.repair)?.effect.wall || 0)) : undefined;
  const base = altered(s, tid, { works: ordered, plan, wallHp: mended }), out = siegeOutlook(base, tid), storm = stormOutlook(base, tid), walled = (city.walls || 0) > 0;
  const relief = Object.values(s.armies || {}).filter(a => a.territoryId === tid && a.owner === t.owner && !isFleet(a) && !isAirGroup(a));
  const compare = (patch) => { const next = altered(base, tid, patch); return { out: siegeOutlook(next, tid), storm: stormOutlook(next, tid) }; };
  const sites = [], site = (kind, { line, form }, cost, order) => {
    const q = pending.find(p => Object.entries(order).every(([k, v]) => p[k] === v)), have = kind === 'work' ? siege.works?.[line.id] || 0 : 0, v = q ? true : probe(order);
    sites.push({ id: line.id, kind, line, form, cost, order, state: q ? 'ordered' : have >= form.tier ? 'built' : 'open', have, orderId: q?.orderId, why: v === true ? '' : v, changes: changesOf(line.id, form, { out, compare, siege, city }) });
  };
  if (attacking) for (const x of siegeWorksOpen(s, civId, city)) site('work', x, siegeWorkCost(s, civId, tid, x.line.id), { type: 'siege_work', territoryId: tid, workId: x.line.id });
  else for (const x of siegeAnswersOpen(s, civId, city)) site('answer', x, siegeAnswerCost(s, civId, tid, x.line.id), { type: 'siege_answer', territoryId: tid, answerId: x.line.id });
  // works that stand: the enemy's when we defend, and our own where the line itself is closed by now
  for (const [id, tier] of Object.entries(siege.works || {})) if (!sites.some(x => x.id === id)) {
    const line = SIEGE_WORK_BY_ID[id], form = { ...line.ages[tier - 1], tier };
    sites.push({ id, kind: attacking ? 'work' : 'enemy', line, form, cost: null, order: null, state: 'built', have: tier, why: '', changes: [siegeEffectText(form.effect)] });
  }
  const stormOrder = armies.map(a => ({ type: 'assault', armyId: a.id })).find(o => probe(o) === true), queued = pending.find(o => o.type === 'assault' && armies.some(a => a.id === o.armyId)) || null;
  const storming = !!queued || armies.some(a => a.order?.assault), breached = !walled || walls <= 0 || !!siege.opened;
  return { tid, civId, city, t, siege, attacking, armies,phaseCost:phaseCost(attacking?armies:[garrisonForce(city)],{food:attacking}), relief, walled, wall: walled ? walls : null, breached, plan, out, storm, sites, storming, queued, stormOrder, now: siegeOutlook(s, tid),
    stage: storming ? 3 : breached ? 2 : siege.turns <= 1 && walls >= 100 ? 0 : 1,
    canPlan: attacking && walled && walls > 0 && knows(s, civId, SIEGE.planTech), plans: Object.entries(SIEGE.plans).map(([id, p]) => ({ id, ...p, out: siegeOutlook(altered(base, tid, { plan: id }), tid) })),
    men: countArmiesMen(armies), garrison: countArmiesMen([garrisonForce(city)]) };
}
/** What a site would change, in the terms of this siege: turns, odds and men. */
function changesOf(id, form, { out, compare, siege, city }) {
  const e = form.effect, list = [], wall = city.wallHp ?? 100; if (!out) return [siegeEffectText(e)];
  if (id === 'repair') { const after = Math.min(100, wall + e.wall), o = compare({ wallHp: after }).out; return [`Walls ${Math.round(wall)}% → <b>${Math.round(after)}%</b>`, o?.wallTurns ? `They hold for about <b>${phases(o.wallTurns)}</b>` : ''].filter(Boolean); }
  if (id === 'sally') { const k = Object.keys(siege.works || {}).length; return [`<b>${pct(e.sally)}</b> chance to destroy ${k === 1 ? 'the enemy’s siege work' : `one of the enemy’s ${k} siege works`}`, `Costs about <b>${pct(e.loss)}</b> of the garrison`]; }
  const before = compare({ works: { [id]: siege.works?.[id] || 0 } }), after = compare({ works: { [id]: form.tier } }), move = (label, a, b) => a === b ? '' : `${label} ${phases(a)} → <b>${phases(b)}</b>`;
  if (e.engines) list.push(move('Walls fall in', before.out.wallTurns, after.out.wallTurns) || `Strikes like <b>${e.engines}</b> more siege engines`);
  if (e.eat || e.sea) list.push(move('Food lasts', before.out.foodTurns, after.out.foodTurns) || 'Food runs out sooner');
  if (e.camp) list.push(`<b>${pct(e.camp)}</b> fewer men lost in camp`);
  if (e.storm || e.daze) { const a = pct(before.storm.chance), b = pct(after.storm.chance); list.push(a !== b ? `Chance to storm the city now: ${a} → <b>${b}</b>` : e.storm ? `Overcomes <b>${pct(e.storm)}</b> of the walls in a storm` : `The garrison fights <b>${pct(e.daze)}</b> weaker in a storm`); }
  if (e.burn) list.push(`The garrison loses <b>${pct(e.burn)}</b> a phase`);
  if (e.gate) { const left = Math.min(out.wallTurns || out.foodTurns, out.foodTurns); list.push(`<b>${pct(e.gate)}</b> chance each phase that a gate opens`, `About <b>${pct(1 - (1 - e.gate) ** left)}</b> before this siege would end anyway`); }
  return list;
}
/** The defender's own armies that could march to break the siege, nearest first. */
export function reliefOptions(s, tid, civId, probe) {
  return Object.values(s.armies || {}).filter(a => a.owner === civId && !isFleet(a) && !isAirGroup(a) && a.territoryId !== tid).map(a => {
    const path = findPath(s, civId, a.territoryId, tid, 'attack'); if (!path) return null;
    const tried = ['attack', 'defend', 'move'].map(stance => ({ type: 'army_move', armyId: a.id, targetId: tid, stance })).map(o => [o, probe(o)]), ok = tried.find(([, v]) => v === true);
    return { army: a, men: countArmiesMen([a]), turns: Math.max(1, Math.ceil((path.length - 1) / Math.max(1,campaignMovementBudget(s,armySpeed(s,a))))), order: ok?.[0] || null, why: ok ? '' : tried[0][1], from: s.cities[a.territoryId]?.name || terr(a.territoryId)?.name || '' };
  }).filter(Boolean).sort((a, b) => a.turns - b.turns || b.men - a.men).slice(0, 4);
}

/* ---------- pictures ---------- */
const CUT = new Map();
/** A loaded sprite as the scene needs it: cut to its edges, with the line of its foot (for walls) measured once. */
function cutout(img, clean) {
  if (!img || !(img.width > 0)) return null;
  const key = `${img.spriteKey || img.src}|${clean ? 1 : 0}`; if (CUT.has(key)) return CUT.get(key);
  let out = null;
  try {
    const src = clean ? trimmedSprite(img) : img, W = src.width, H = src.height, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const c = cv.getContext('2d', { willReadFrequently: true }); c.drawImage(src, 0, 0);
    const d = c.getImageData(0, 0, W, H).data, solid = (x, y, a) => d[(y * W + x) * 4 + 3] > a; let x0 = W, x1 = 0, y0 = H, y1 = 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (solid(x, y, 60)) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    const w = x1 - x0 + 1, h = y1 - y0 + 1, foot = []; let peak = 0; while (peak < w - 1 && !solid(x0 + peak, y0 + 1, 60)) peak++;
    for (let i = 0; i <= 40; i++) { const x = Math.min(x1, x0 + Math.round(i / 40 * (w - 1))); let y = y1; while (y > y0 && !solid(x, y, 150)) y--; foot.push((y - y0 + 1) / h); }
    const cut = document.createElement('canvas'); cut.width = w; cut.height = h; cut.getContext('2d').drawImage(cv, x0, y0, w, h, 0, 0, w, h);
    out = { href: cut.toDataURL('image/webp', 0.93), w, h, foot, peak: peak / w };
  } catch { out = null; }
  CUT.set(key, out); return out;
}
const SPR = './src/assets/map_sprites/cultures/';
/** Snowbound cities belong in the snow, and seaside pictures end in a strip of sea that has no place in the middle of a field. */
const sceneCulture = (art, tid) => { const ground = terr(tid)?.terrain; return ground === 'arctic' && ['arctic', 'coastal'].includes(art) ? 'circumpolar' : ['arctic', 'coastal'].includes(art) ? { desert: 'desert', mountains: 'mountain', plains: 'plains' }[ground] || 'woodland' : art; };
/** The besieged city as its own people built it, always with its walls when it has any. */
export function siegeCityPath(s, m) {
  const civ = s.civilizations[m.t.owner], level = Math.max(m.walled ? 3 : 1, civ?.capitalId === m.tid ? 5 : m.city.level || 1), art = artCulture(civ, m.tid), own = sceneCulture(art, m.tid), sheet = ERA_SHEET[civ?.eraId] || ERA_SHEET.ancient;
  return expansionSpritePath(sheet, own, 'city', { eraId: civ?.eraId, level }) || foundationalCitySpritePath(own, sheet, level) || foundationalCitySpritePath(sceneCulture(townArtCulture(civ, m.tid), m.tid), sheet, level);
}
/** The besiegers' own camp. The icy and seaside ones would stand out on dry land, and from the industrial age on all nations dig in alike. */
export function siegeCampPath(s, m) {
  const civ = s.civilizations[m.siege.by], late = ['industrial', 'modern', 'future'].includes(civ?.eraId), art = artCulture(civ, m.tid), ground = terr(m.tid)?.terrain;
  const own = late || ['circumpolar', 'austronesian_pacific'].includes(art) ? null : expansionSpritePath('era_01_ancient', art, 'siege_camp', { eraId: civ?.eraId });
  return own || `${SPR}${ground === 'desert' || art === 'desert' ? 'desert' : late ? 'plains' : 'woodland'}/${late ? 'era_06_industrial_ww2' : 'era_01_ancient'}_siege_camp.webp`;
}
/** Every map picture the scene draws; the Battle Lab package keeps exactly these (native/tools/prepare_battle_lab.mjs). */
export const siegeArtPaths = (s, m) => ({ city: siegeCityPath(s, m), camp: siegeCampPath(s, m), mine: `${SPR}plains/era_01_ancient_mine_mountain.webp`, fort: `${SPR}woodland/era_01_ancient_fortification.webp` });
function sceneArt(s, m) {
  const art = siegeArtPaths(s, m), path = art.city, snowy = /arctic|circumpolar/.test(path || '');
  return { city: cutout(spriteFile(path), !snowy), camp: cutout(spriteFile(art.camp), true), mine: cutout(spriteFile(art.mine), true), fort: cutout(spriteFile(art.fort), true) };
}
const forces = (units, only) => Object.entries(units).filter(([id, k]) => k > 0 && UNIT_BY_ID[id] && only(UNIT_BY_ID[id])).sort((a, b) => b[1] - a[1]).map(([id]) => ({ id, role: UNIT_BY_ID[id].role }));

/* ---------- the screen ---------- */
const STAGES = ['Encircled', 'Under siege', 'Breached', 'Storm'];
const GLYPH = {
  wall: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M2 18V6h3v2h3V6h4v2h3V6h3v12z" fill="currentColor"/><path d="M11 8l-2 4 3 1-2 5" stroke="#1a130a" stroke-width="1.5" fill="none"/></svg>',
  food: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 19V6" stroke="currentColor" stroke-width="1.6"/><path d="M10 7c-3 0-4-2-4-5 3 0 4 2 4 5zm0 0c3 0 4-2 4-5-3 0-4 2-4 5zm0 5c-3 0-4-2-4-4 3 0 4 1 4 4zm0 0c3 0 4-2 4-4-3 0-4 1-4 4zm0 5c-3 0-4-2-4-4 3 0 4 1 4 4zm0 0c3 0 4-2 4-4-3 0-4 1-4 4z" fill="currentColor"/></svg>',
};
/** The strip under the scene: how this siege ends if nothing changes, and which end the besieger works towards. */
export function raceHtml(m) {
  const o = m.out; if (!o) return '';
  if (m.relief.length) return '<section class="sg-race"><p class="sg-race-head"><b>A relief army holds the field.</b> <span>The siege waits until one side is beaten.</span></p></section>';
  const w = m.breached ? 0 : o.wallTurns, f = o.foodTurns, first = m.breached || (w && w <= f) ? 'wall' : 'food', far = Math.max(8, Math.min(60, Math.ceil(Math.max(w || 0, f) * 1.12))), at = (v) => `${(Math.min(1, v / far) * 100).toFixed(1)}%`;
  const head = m.breached || m.storming ? `<b>${m.breached ? 'The way in is open.' : 'The ladders are ready.'}</b> <span>${m.attacking ? 'Your men storm' : 'They storm'} the city in the next phase.</span>`
    : w === f ? `<b>Walls and food both give out in about ${phases(f)}.</b>`
    : first === 'wall' ? `<b>The walls fall first, in about ${phases(w)}.</b> <span>Food would last ${phases(f)}${o.bySea ? ', some of it by sea' : ''}.</span>`
      : `<b>Hunger ends it first, in about ${phases(f)}.</b> <span>${w ? `The walls would stand ${phases(w)}` : 'There are no walls'}${o.bySea ? '. Ships still bring food' : ''}.</span>`;
  const side = (id, label) => { const p = m.plans.find(x => x.id === id), on = m.plan === id; return m.canPlan ? `<button class="sg-plan ${on ? 'on' : ''}" data-siege-plan="${id}" aria-pressed="${on}" title="${esc(p.text)}"><i>${GLYPH[id === 'walls' ? 'wall' : 'food']}</i><b>${label}</b><small>${id === 'walls' ? `Walls ${short(p.out.wallTurns)}, hunger ${short(p.out.foodTurns)}` : `Hunger ${short(p.out.foodTurns)}, walls ${short(p.out.wallTurns)}`}</small></button>` : ''; };
  const mark = (id, v, text) => `<i class="sg-mark ${id}${first === id ? ' first' : ''}" style="left:${at(v)}">${GLYPH[id]}<b>${text}</b></i>`;
  return `<section class="sg-race${m.canPlan ? ' with-plans' : ''}"><p class="sg-race-head">${head} <small>Local phase supplies: ${esc(phaseCostText(m.phaseCost))}.</small></p><div class="sg-race-row">${side('walls', 'Go for the walls')}<div class="sg-track" role="img" aria-label="Phases until the walls fall: ${w || 'open'}. Phases until the food is gone: ${f}."><small class="sg-now">Now</small><span class="sg-run"><span class="sg-line"><em style="width:${at(first === 'wall' ? w : f)}"></em></span>${m.walled ? mark('wall', w, m.breached ? 'open' : short(w)) : ''}${mark('food', f, short(f))}</span><small class="sg-far">${far} phases</small></div>${side('starve', 'Starve them out')}</div></section>`;
}
const bar = (label, v, was, cls) => `<div class="sg-bar ${cls}"><span>${label}</span><u style="--v:${Math.max(0, Math.min(100, v)).toFixed(1)}%;--was:${Math.max(0, Math.min(100, was ?? v)).toFixed(1)}%"><i></i></u><b>${Math.round(v)}%</b></div>`;
const delta = (v) => v ? `<em class="${v < 0 ? 'down' : 'up'}">${v > 0 ? '+' : '−'}${n(Math.abs(v))}</em>` : '';
function bannersHtml(s, m, past) {
  const d = past || {}, o = m.now, stores = o ? o.stores * 100 : 0, engines = o?.engines || 0, loss = o && !m.relief.length ? Math.round(m.men * o.campLoss) : 0;
  const head = (id, you, role) => `<header>${flagSvg(s.civilizations[id], 'sm')}<div><b>${esc(s.civilizations[id]?.displayName)}</b><small>${role}${you ? ' · you' : ''}</small></div></header>`;
  return `<aside class="sg-force att">${head(m.siege.by, m.attacking, 'Besieging')}<p><b>${n(m.men)}</b> men ${delta(d.men == null ? 0 : m.men - d.men)}</p><p class="sg-fine">${engines === 1 ? '1 siege engine' : `${engines || 'No'} siege engines`}</p>${loss ? `<p class="sg-fine">Camp loses about ${n(loss)} a phase</p>` : ''}</aside>`
    + `<aside class="sg-force def">${head(m.t.owner, !m.attacking, 'Holding the city')}<p><b>${n(m.garrison)}</b> in the garrison ${delta(d.garrison == null ? 0 : m.garrison - d.garrison)}</p>${m.walled ? bar('Walls', m.wall, d.wall, 'wall') : ''}${bar('Food', stores, d.stores, 'food')}</aside>`;
}
const tagText = (x) => x.kind === 'enemy' ? 'Enemy work' : x.state === 'ordered' ? (x.kind === 'answer' || x.id === 'gate' ? 'Ordered' : 'Being built') : x.state === 'built' ? 'In place' : x.why ? 'Not now' : x.have ? 'Improve' : x.kind === 'answer' ? 'Give the order' : x.id === 'gate' ? 'Arrange it' : 'Build here';
const NEAR = { breach: [0, 26], storm: [0, 40], ring: [0, 34], fire: [0, 48], gate: [0, 22], repair: [-18, 14], sally: [44, 22] };
/** The places on the scene that can be tapped: a name on a ribbon, standing under the thing itself. */
function placesHtml(m, g, selected) {
  const u = g.cw / 340;
  return m.sites.map(x => { const p = g[x.id], [dx, dy] = NEAR[x.id] || [0, 0], on = selected === x.id;
    return `<button class="sg-place ${x.kind} ${x.state}${x.why ? ' shut' : ''}${on ? ' on' : ''}" data-siege-site="${x.id}" aria-pressed="${on}" style="left:${((p.x + dx * u) / g.W * 100).toFixed(2)}%;top:${((p.y + dy * u) / g.H * 100).toFixed(2)}%"><span><b>${esc(x.form.name)}</b><small>${tagText(x)}</small></span></button>`; }).join('');
}
/** The card of one place: what it is, what it changes in this siege, what it costs. */
export function siteCardHtml(x) {
  const act = x.kind === 'enemy' ? '<p class="sg-why">Only a sortie from the gate can destroy it.</p>'
    : x.state === 'ordered' ? `<button class="act" data-siege-undo="${esc(x.orderId)}">CANCEL</button><span class="sg-cost">${x.kind === 'answer' ? 'Done' : 'Ready'} next phase</span>`
      : x.state === 'built' ? '<p class="sg-why">In place until the siege ends.</p>'
        : `<button class="act primary" data-siege-work='${esc(JSON.stringify(x.order))}' ${x.why ? 'disabled' : ''}>${x.id === 'sally' ? 'ORDER THE SALLY' : x.id === 'repair' ? 'BEGIN REPAIRS' : x.have ? 'IMPROVE' : x.id === 'gate' ? 'ARRANGE' : '<i class="hammer" role="img" aria-label="Build"></i>'}</button><span class="sg-cost">${costHtml(x.cost)}</span>${x.why ? `<p class="sg-why">${esc(x.why)}.</p>` : ''}`;
  return `<img src="${sitePicture(x.id, x.form.tier)}" alt=""><div class="sg-card-main"><small>${esc(x.kind === 'enemy' ? 'Enemy siege work' : x.line.name)}</small><h3>${esc(x.form.name)}</h3><p>${esc(x.form.text)}</p><ul>${x.changes.filter(Boolean).map(c => `<li>${c}</li>`).join('')}</ul><div class="sg-card-acts">${act}</div></div>`;
}
function stormCardHtml(m, era) {
  const o = m.storm; if (!o) return '';
  const text = m.relief.length ? `${m.attacking ? 'An enemy' : 'Your'} army holds the field before the city. No assault can go in until it is beaten.` : m.breached ? 'The breach is open. Every besieging army goes in with the next phase.' : m.attacking ? 'Every besieging army attacks at once. Storm works, hunger and a breach all raise the odds.' : 'What an assault would bring them today. Whole walls, food and a strong garrison keep the odds down.';
  const act = !m.attacking ? '' : m.queued ? `<button class="act" data-siege-undo="${esc(m.queued.orderId)}">CANCEL</button><span class="sg-cost">They go in next phase</span>` : m.breached || m.storming ? '<p class="sg-why">The assault goes in with the next phase.</p>' : `<button class="act danger" data-siege-assault ${m.stormOrder ? '' : 'disabled'}>SOUND THE ASSAULT</button>`;
  return `<img src="${sitePicture('storm', STORM_TIER[era] || 1)}" alt=""><div class="sg-card-main"><small>The assault</small><h3>${m.attacking ? 'Storm' : 'A storm on'} ${esc(m.city.name)}</h3><p>${text}</p><div class="sg-odds" style="--v:${pct(o.chance)}"><i></i><b>${pct(o.chance)} chance to take the city</b></div><ul><li>${m.attacking ? 'Costs' : 'Costs them'} about <b>${o.chance>0?round2(m.men * o.winLoss)+'</b> men if it succeeds, <b>':''}${round2(m.men * o.failLoss)}</b> men if it is thrown back</li></ul><div class="sg-card-acts">${act}</div></div>`;
}
const armyRow = (name, line, act) => `<div class="sg-army"><span><b>${esc(name)}</b><small>${line}</small></span>${act}</div>`;
function campCardHtml(m) {
  return `<div class="sg-card-main wide"><small>Your camp</small><h3>${m.armies.length === 1 ? 'One army' : `${m.armies.length} armies`} at ${esc(m.city.name)}</h3>${m.armies.map(a => armyRow(a.name, `${n(countArmiesMen([a]))} men · fighting spirit ${Math.round(a.combatResolve ?? 70)}${a.lowSupply ? ' · short of supplies' : ''}`, a.owner === m.civId ? `<button class="act sm" data-siege-army="${esc(a.id)}">MANAGE</button>` : '')).join('')}</div>`;
}
function reliefCardHtml(s, m, probe, pending) {
  const rows = reliefOptions(s, m.tid, m.civId, probe).map(x => { const q = pending.find(o => o.type === 'army_move' && o.armyId === x.army.id && o.targetId === m.tid);
    return armyRow(x.army.name, `${n(x.men)} men${x.from ? ` near ${esc(x.from)}` : ''} · about ${turns(x.turns)} away${!q && x.why ? `<br>${esc(x.why)}` : ''}`, q ? `<button class="act sm" data-siege-undo="${esc(q.orderId)}">UNDO</button>` : `<button class="act sm" data-siege-march='${esc(JSON.stringify(x.order || {}))}' ${x.order ? '' : 'disabled'}>MARCH</button>`); });
  return `<div class="sg-card-main wide"><small>Break the siege from outside</small><h3>Relief for ${esc(m.city.name)}</h3>${m.relief.length ? `<p>${esc(m.relief[0].name)} already holds the field.</p>` : ''}${rows.join('') || '<p>No army of yours can reach the city. Raise one, or ask an ally.</p>'}</div>`;
}
/** What has happened in this siege so far, newest first. */
export const siegeDiary = (s, m) => (s.newsLog || []).filter(x => x.kind === 'siege' && x.territoryId === m.tid && x.turn >= (m.siege.since ?? s.turn - Math.max(1, m.siege.turns || 0) + 1)).slice(-8).reverse()
  .map(x => ({ text: x.text, turn: x.phase ?? siegeTurnOf(s, m, x.turn) }));
/** The diary counts the phases of the siege, like the header. News from an older save knows only its turn. */
const siegeTurnOf = (s, m, turn) => { const n = m.siege.turns || 0; return Math.max(Math.min(1, n), Math.min(n, n - (s.turn - turn))); };
const diaryCardHtml = (s, m) => `<div class="sg-card-main wide"><small>What has happened</small><h3>The siege so far</h3>${siegeDiary(s, m).map(d => `<p class="sg-entry"><b>Phase ${d.turn}</b> ${esc(d.text)}</p>`).join('') || '<p>Nothing to tell yet.</p>'}</div>`;

const SIEGE_HELP = {
  attack: ['The city is surrounded. It falls when the walls come down and you storm it, or when its food runs out.', { steps: ['Tap a place in the picture to see what you can build there.', 'Watch the bar below: it shows whether walls or food give out first.', 'Press NEXT PHASE to go on, or STORM when the odds are good. The date stands still.'], tip: 'Storming whole walls costs many men. A breach or hunger makes it far easier.' }],
  defend: ['An enemy surrounds your city. Hold out until help comes or they give up.', { steps: ['Tap a place in the picture to repair the walls or strike their siege works.', 'Press RELIEF to send an army.', 'Press NEXT TURN to let time pass and help arrive, or NEXT PHASE to fight on today.'], tip: 'The bar below shows whether walls or food give out first.' }],
};
export function siegeScreenHtml(s, m) {
  const era = [m.siege.by, m.t.owner].map(id => ERA_BY_ID[s.civilizations[id]?.eraId]).filter(Boolean).sort((a, b) => b.index - a.index)[0]?.id || 'ancient';
  return `<div class="card hoe-combat-deck siege-deck" data-era="${esc(era)}" data-domain="siege"><header class="deck-header"><div class="deck-title"><h2>SIEGE · ${esc(m.city.name.toUpperCase())} ${optionHelp('Siege', ...SIEGE_HELP[m.attacking ? 'attack' : 'defend'])}</h2><div class="yr" data-siege-stage></div></div><button class="act sm" data-siege-close>CLOSE</button></header><main class="sg-main"><section class="sg-scene" data-siege-scene><div class="sg-canvas"></div><div class="sg-banners"></div><div class="sg-places"></div><div class="rc10-siege-preview" data-siege-preview hidden></div><button class="sg-news" data-siege-open="diary"></button></section><div class="sg-lower"></div><section class="sg-card" hidden></section></main><footer class="deck-footer"></footer></div>`;
}

/** Opens the siege, keeps it open from turn to turn and closes it when the siege is over. */
export function openSiegeMode(ui, tid) {
  const pid = ui.s.playerId, ctx = () => ({ pending: ui.s.pending, probe: (o) => ui.probe(o) });
  if (!siegeModel(ui.st, tid, pid)) { ui.toast('No active siege to command.', true); return null; }
  ui.siegeMode?.close();
  const m = document.createElement('div'); m.className = 'modal hoe-battle-overlay siege-mode';
  let model, shown = 0, selected = null, past = null, before = null, due = 0, managedArmy=null, previewArmy=null;
  const still = () => !!ui.prefs?.motion || document.body.classList.contains('no-motion') || !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
  const $ = (q) => m.querySelector(q), read = () => (model = siegeModel(ui.st, tid, pid, ctx()));
  /** Names that would cover each other step aside, also from the two banners. */
  function settle(box) {
    const at = (el) => { const r = el.getBoundingClientRect(); return { x: r.left - box.left, y: r.top - box.top, w: r.width, h: r.height }; };
    const fixed = [...m.querySelectorAll('.sg-force,.sg-news')].map(at).filter(r => r.w), names = [...m.querySelectorAll('.sg-place')].map(el => ({ el, mx: 0, my: 0, ...at(el.firstElementChild) }));
    const apart = (a, b, share) => { const ox = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) + 4, oy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) + 4; if (ox <= 0 || oy <= 0) return;
      const k = ox < oy ? 'x' : 'y', by = Math.min(ox, oy) * share, sign = a[k] + a[k === 'x' ? 'w' : 'h'] / 2 < b[k] + b[k === 'x' ? 'w' : 'h'] / 2 ? -1 : 1; a[k] += sign * by; if (share < 1) b[k] -= sign * by; };
    const start = names.map(q => [q.x, q.y]);
    for (let i = 0; i < 14; i++) { names.forEach((a, j) => { for (const b of names.slice(j + 1)) apart(a, b, 0.5); for (const b of fixed) apart(a, b, 1); a.x = Math.max(2, Math.min(box.width - a.w - 4, a.x)); a.y = Math.max(2, Math.min(box.height - a.h - 4, a.y)); }); }
    names.forEach((q, i) => { q.el.style.marginLeft = `${Math.round(q.x - start[i][0])}px`; q.el.style.marginTop = `${Math.round(q.y - start[i][1])}px`; });
  }
  function paint() {
    const box = $('[data-siege-scene]').getBoundingClientRect(); if (!(box.width > 0 && box.height > 0)) return;
    const st = ui.st, art = sceneArt(st, model), bars = Math.min(0.4, ($('.sg-banners').offsetHeight + 4) / box.height), upright = box.width < box.height * 1.2 || [...m.querySelectorAll('.sg-force')].reduce((w, x) => w + x.offsetWidth, 0) > box.width * 0.8; shown = box.width / box.height;
    const geo = siegeLayout(shown, art.city, { top: upright ? Math.min(0.34, bars) : 0, sides: upright ? 0 : bars, low: box.height < 360 }), units = {}; for (const a of model.armies) for (const [id, k] of Object.entries(a.units || {})) units[id] = (units[id] || 0) + k;
    const standing = Object.entries(model.siege.works || {}).filter(([id, tier]) => !model.sites.some(x => x.kind === 'work' && x.id === id && x.state === 'built' && x.form.tier === tier)).map(([id, tier]) => ({ id, tier, state: 'built' }));
    $('.sg-canvas').innerHTML = siegeSceneSvg({ terrain: terr(tid)?.terrain, era: st.civilizations[model.siege.by]?.eraId, defenderEra: st.civilizations[model.t.owner]?.eraId, wall: model.wall, opened: !!model.siege.opened, storming: model.storming || model.breached, selected, animate: !still(), art,
      works: [...standing, ...model.sites.filter(x => x.kind !== 'enemy').map(x => ({ id: x.id, tier: x.form.tier, state: x.state }))],
      engines: forces(units, u => u.siege).map(x => x.id), troops: forces(units, u => !u.siege && u.role !== 'support'), garrison: forces(model.city.garrison || {}, u => !u.siege).flatMap(x => [x, x, x]) }, geo);
    const flag = (id, x, y) => `<span class="sg-flag" style="left:${(x / geo.W * 100).toFixed(2)}%;top:${(y / geo.H * 100).toFixed(2)}%">${flagSvg(st.civilizations[id], 'sm')}</span>`;
    $('.sg-places').innerHTML = flag(model.t.owner, geo.x0 + geo.cw * (art.city?.peak ?? 0.5), Math.max((upright ? bars * geo.H : 0) + 40 * geo.H / box.height, geo.y0 + 8)) + flag(model.siege.by, geo.camp.x + Math.min(176, geo.W * 0.32) * 0.3, geo.camp.y - 36) + placesHtml(model, geo, selected); settle(box);
  }
  function card() {
    const a=ui.st.armies?.[managedArmy], management=selected==='manage'&&a?.owner===pid?'<div class="sg-card-main wide"><b>'+esc(a.name)+'</b><details open><summary>FORMATION</summary>'+combatFormationOptions(ui.st,a,{defending:!model.attacking})+'</details><details><summary>TACTICS</summary>'+combatPlanOptions(ui.st,a)+'</details>'+withdrawalHtml(ui.st,pid,a)+ui.battleManagementHtml(a.id)+'</div>':'';
    const x = model.sites.find(s => s.id === selected), html = management || (x ? siteCardHtml(x) : selected === 'assault' ? stormCardHtml(model, ui.st.civilizations[model.siege.by]?.eraId) : selected === 'camp' ? campCardHtml(model) : selected === 'relief' ? reliefCardHtml(ui.st, model, ctx().probe, ui.s.pending) : selected === 'diary' ? diaryCardHtml(ui.st, model) : '');
    const el = $('.sg-card'); el.hidden = !html; el.style.setProperty('--low', `${$('.sg-lower').offsetHeight + 4}px`); el.dataset.at = ['breach', 'fire', 'repair', 'sally'].includes(selected) ? 'right' : 'left'; el.innerHTML = html ? `<button class="sg-x" data-siege-unpick aria-label="Close this card">×</button>${html}` : '';
  }
  function render() {
    if (!read()) return close();
    $('.siege-deck').dataset.side = model.attacking ? 'attacker' : 'defender';
    $('[data-siege-stage]').innerHTML = `<ol class="sg-stages">${STAGES.map((x, i) => `<li class="${i === model.stage ? 'on' : i < model.stage ? 'past' : ''}"${i === model.stage ? ' aria-current="step"' : ''}>${x}</li>`).join('')}</ol><span>Phase ${model.siege.turns ?? 0}</span>`;
    $('.sg-banners').innerHTML = bannersHtml(ui.st, model, past); $('.sg-lower').innerHTML = raceHtml(model);
    const last = siegeDiary(ui.st, model)[0], news = $('.sg-news'); news.hidden = !last; news.innerHTML = last ? `<b>Phase ${last.turn}</b> ${esc(last.text)}` : '';
    const foot = (id, label, sub = '', cls = '') => `<button class="act ${cls}${selected === id ? ' on' : ''}" data-siege-open="${id}">${label}${sub ? `<small>${sub}</small>` : ''}</button>`, odds = model.relief.length ? 'After the battle' : model.storm ? `${pct(model.storm.chance)} chance` : '';
    $('.deck-footer').innerHTML = (model.attacking ? foot('camp', 'CAMP', `${model.armies.length === 1 ? '1 army' : `${model.armies.length} armies`}`) + foot('assault', model.storming || model.breached ? 'STORMING' : 'STORM', odds, 'danger') : foot('relief', 'RELIEF', 'Call an army') + foot('assault', 'IF STORMED', odds)) + `<button class="act${model.attacking ? '' : ' primary'}" data-siege-next>NEXT TURN</button><button class="act${model.attacking ? ' primary' : ''}" data-siege-phase ${model.relief.length ? 'disabled' : ''}>NEXT PHASE</button>`;
    card(); paint();
    const preview=$('[data-siege-preview]'),a=ui.st.armies?.[previewArmy];preview.hidden=!a;if(a)preview.innerHTML='<small>'+esc(a.name)+' · next phase formation</small>'+formationPicture(a.units,tacticOf(ui.st,a,a.units),ui.st.civilizations[a.owner].eraId,true,{chart:true});
  }
  const pick = (id) => { selected = selected === id ? null : id; render(); };
  const say = (o) => { const r=ui.order(o);if(r?.accepted)selected=null;render(); };
  const undo = (id) => { ui.s.cancel(id);selected=null;ui.refresh();render(); };
  m.addEventListener('click',e=>{if(!selected||e.target.closest('.sg-card,[data-siege-site],[data-siege-open]'))return;e.preventDefault();e.stopImmediatePropagation();selected=null;card();},true);
  m.addEventListener('keydown',e=>{if(e.key==='Escape'&&selected){e.preventDefault();e.stopPropagation();selected=null;card();}},true);
  m.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) { if (selected && e.target.closest('.sg-canvas')) pick(selected); return; }
    if (b.disabled) return; const d = b.dataset;
    if ('siegeClose' in d) close(); else if (d.siegeSite) pick(d.siegeSite); else if (d.siegeOpen) pick(d.siegeOpen); else if ('siegeUnpick' in d) pick(selected);
    else if (d.siegeWork) say(JSON.parse(d.siegeWork)); else if (d.siegeMarch) say(JSON.parse(d.siegeMarch)); else if ('siegeAssault' in d) say(model.stormOrder); else if (d.siegeUndo) undo(d.siegeUndo);
    else if (d.siegePlan) { for (const o of ui.pendingFor(o => o.type === 'siege_plan' && o.territoryId === tid)) ui.s.cancel(o.orderId); if (d.siegePlan === model.siege.plan) { selected=null;ui.refresh(); render(); } else say({ type: 'siege_plan', territoryId: tid, plan: d.siegePlan }); }
    else if(d.siegeArmy){managedArmy=d.siegeArmy;selected='manage';card();}
    else if(selected==='manage'){
      const a=ui.st.armies?.[managedArmy];if(!a||a.owner!==pid)return;
      if(d.engageTactic||d.engagePlan){const r=ui.s.commitImmediate(s=>{const live=s.armies?.[a.id];if(!live||live.owner!==pid)return {ok:false,reason:'Force unavailable'};if(d.engagePlan){const r=setArmyBattlePlan(s,pid,a.id,d.plan);if(r.ok)live.battleControl='command';return r;}const why=tacticEligibility(s,live,d.tactic,{defending:!model.attacking});if(why!==true)return {ok:false,reason:why};live.tactic=d.tactic;delete live.battlePlan;live.battleControl='command';return {ok:true,summary:live.name+' forms '+TACTICS[d.tactic].name};});ui.toast(r.summary||r.reason,!r.ok);if(r.ok){previewArmy=a.id;selected=null;render();}return;}
      if(d.engageRetreat){const o={type:'army_move',armyId:a.id,stance:'retreat',targetId:d.target};const r=ui.order(o);if(r?.accepted){ui.s.commitImmediate(s=>{withdrawNow(s,pid,a.id);return {ok:true};});selected=null;render();}return;}
      const r=ui.applyBattleManagement(e,a.id);if(r?.accepted){selected=null;render();}return;
    }
    else if ('siegeNext' in d || 'siegePhase' in d) {
      before = { men: model.men, garrison: model.garrison, wall: model.wall, stores: (model.now?.stores ?? 0) * 100, turn: ui.st.turn, phase: model.siege.turns }; selected = null; card();
      if ('siegeNext' in d) ui.reviewThenEnd(); else if (ui.siegePhase(tid)) afterTurn();
    }
  });
  const turned = () => { if (!m.isConnected) return close(); const r = $('[data-siege-scene]').getBoundingClientRect(); if (r.height > 0 && Math.abs(r.width / r.height - shown) > 0.02) paint(); };
  const loaded = onSpriteLoad(() => { clearTimeout(due); due = setTimeout(() => { if (m.isConnected && model) paint(); }, 60); });
  function close() { m.remove(); loaded(); clearTimeout(due); globalThis.removeEventListener?.('resize', turned); if (ui.siegeMode === mode) ui.siegeMode = null; }
  /** After a turn the screen stays with the siege and shows what the turn cost. It leaves once the city's fate is decided. */
  function afterTurn() {
    if (!m.isConnected || !read()) return close();
    past = before && (before.turn < ui.st.turn || before.phase !== model.siege.turns) ? before : null; before = null; render(); if (!past) return;
    m.classList.remove('sg-turn'); void m.offsetWidth; m.classList.add('sg-turn');
    if (past.wall > model.wall) ui.playCue('battle', ui.st.civilizations[model.siege.by]?.eraId, { domain: 'siege', siege: true });
  }
  const mode = { tid, node: m, close, render, afterTurn };
  m.dismissOutside = () => selected ? pick(selected) : close();
  read(); m.innerHTML = siegeScreenHtml(ui.st, model); ui.setPlay(0); ui.root.append(m); ui.siegeMode = mode; globalThis.addEventListener?.('resize', turned); render();
  return mode;
}
