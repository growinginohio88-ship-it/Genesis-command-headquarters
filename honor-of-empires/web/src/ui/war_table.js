/**
 * The war table: the whole war on one page. One card for each arm that technology has opened, each with a dropdown or a
 * slider and one button. An ancient chief sees one card and a head count; a modern staff sees nine.
 * Who fights is one slider: you, your officials with your word, or your officials alone (the Council's own settings).
 * Orders come from sim/war_table.js. Single armies, fleets and wings can still be ordered one by one below and on the map.
 */
import { ERA_BY_ID, SIEGE } from '../data/rules.js';
import { APPROACH, MODES } from '../data/council_duties.js';
import { knows, isFleet, menOf } from '../sim/effects.js';
import { atWar } from '../sim/orders.js';
import { FIELD_WORK_BY_ID, FRONT_WORKS, fieldWorkTier, quoteFrontWorks, buildFrontWorks, quoteFieldWork, buildFieldWork } from '../sim/field_works.js';
import { frontPowers, frontCandidates, sharedBorder } from '../sim/front_ops.js';
import { missilesOf, dronesOf, MISSILE_BY_ID, seriesOffer, canBuildSeries, launchSitePlace } from '../sim/bombardment.js';
import { arsenalOf } from '../sim/real_powers.js';
import { AIR_MISSIONS, setAirMission } from '../sim/warfare_24.js';
import { GALACTIC_DOCTRINES, galacticOpCost, executeGalacticOp, setGalacticDoctrine } from '../sim/galactic_war.js';
import { tacticsFor, tacticEligibility } from '../sim/tactics.js';
import { applyPlayerAutomationPolicy, orbitalPresence } from '../sim/systems.js';
import { AIMS, LAND_PLANS, SEA_PLANS, armsOpen, fireAll, firePlan, fireSources, forcesFacing, landOrders, orbitalOps, orbitalTarget, seaOrders, setWarBoldness, setWarMode, tableArmies, warBoldness, warFoes, warMode } from '../sim/war_table.js';
import { STANCE_LABEL, editFront, openFrontArmies, frontView, refreshFronts, showFront, frontForecast } from './front_command.js';
import { phase102Banner, phase102Emblem, phase102Arm } from './phase102_art.js';
import { flagSvg } from './art.js';
import { optionHelp } from './option_help.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const big = n => n >= 1e6 ? `${(n / 1e6).toFixed(2)} million` : Math.round(n).toLocaleString('en-US');
const some = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;
/** Each age has its own way of war, and says so in one line. */
export const WAR_AGES = {
  ancient: ['War Band', 'Numbers decide. Bring more spears than they have.'], bronze: ['The Host', 'Chariots and bronze. Choose how the line fights.'],
  iron: ['The Legions', 'Discipline beats numbers. Formations matter now.'], medieval: ['Banners and Sieges', 'Castles hold the land. Starve them out or break the walls.'],
  renaissance: ['Pike, Shot and Cannon', 'Guns speak first. Soften them, then advance.'], industrial: ['The General Staff', 'Railways, trenches and long guns. Attack costs dearly.'],
  modern: ['Theatre Command', 'Fronts, air power, missiles and drones, all at once.'], future: ['Joint Orbital Command', 'The war is won above the clouds.'],
};
const memory = ui => ui.warTable ??= { plan: 'guard', sea: 'blockade', share: 100, aim: 'armies', drones: 3, missiles: 1, front: 'hold' };

const select = (key, label, options, value, extra = '') => `<label class="wt-f"><span>${esc(label)}</span><select data-wt="${key}" ${extra}>${options.map(([id, name, off]) => `<option value="${esc(id)}" ${id === value ? 'selected' : ''} ${off ? 'disabled' : ''}>${esc(name)}</option>`).join('')}</select></label>`;
const slider = (key, label, show, min, max, step, value) => `<label class="wt-f"><span>${esc(label)} <output>${esc(show)}</output></span><input type="range" data-wt="${key}" min="${min}" max="${max}" step="${step}" value="${value}"></label>`;
const button = (act, text, on, why = '', cls = 'primary') => `<button class="act sm ${cls}" data-a="war-act" data-act="${act}" ${on ? '' : `disabled title="${esc(why)}"`}>${esc(text)}</button>`;
/** What the question mark on each card says. */
export const CARD_HELP = {
  land: ['Orders for all armies that are not on a front.', { steps: ['Choose an order.', 'Choose how many armies to send.', 'Press GIVE ORDERS. They march when the turn ends.'], tip: 'They attack only where they are strong enough. “How bold” sets how much risk they take.' }],
  front: ['Armies that hold or push along the whole border together.', { steps: ['Form the front with the armies near the border.', 'Choose an order, such as hold or advance.'], tip: 'Trenches stand only where you build them. Attacks along a front open with Total War.' }],
  siege: ['Every city you have surrounded.', { steps: ['Break the walls or starve the city.', 'Storm it once the walls are open.'], tip: 'Tap the name of a city to lead that siege yourself.' }],
  works: ['Trenches, bunkers and guns along your border with this nation.', { steps: ['Choose what to build.', 'Press BUILD to place it along the whole border.'], tip: 'For a single place, tap that land on the map.' }],
  guns: ['Cannon fire from your armies into nearby enemy land.', { steps: ['Choose what to aim at in the list above.', 'Fire once each turn, best just before an attack.'], tip: 'The first cannon reach only the land next door. Later guns shoot further.' }],
  sea: ['Orders for all your warships.', { steps: ['Close their harbours, hunt their ships or sail home.', 'Shell the coast when your ships are close enough.'], tip: 'Ships that carry soldiers stay out of these orders.' }],
  air: ['What your aircraft do each turn, and bombing now.', { steps: ['Choose the task they fly every turn.', 'Press STRIKE to bomb what is within reach.'], tip: 'Enemy fighters and anti-aircraft guns shoot some of them down.' }],
  drones: ['Cheap machines your armies and fleets send out. They cost no lives.', { steps: ['Choose a type and how many to send.', 'Press SEND, then let your guns fire at the same place.'], tip: 'Your guns hit land that drones have reached 20% harder.' }],
  missiles: ['Expensive weapons that strike far away.', { steps: ['Build a missile site.', 'Fill your store in peace.', 'Choose a type and launch.'], tip: 'Better types reach further, up to the ICBM. Enemy missile defences can shoot them down.' }],
  orbit: ['Strikes from space on the enemy.', { steps: ['Choose a doctrine for the war in space.', 'Choose a strike and press STRIKE.'], tip: 'The more ships and stations you have in orbit, the more you can do.' }],
};
const card = (id, art, title, count, body, foot, acts) => `<section class="wt-card" data-arm="${id}"><header>${art}<b>${esc(title)}</b>${optionHelp(title, ...CARD_HELP[id])}<span>${esc(count)}</span></header>${body ? `<div class="wt-body">${body}</div>` : ''}<footer><p>${esc(foot)}</p><div>${acts}</div></footer></section>`;
const arm = (k, x) => `<img class="wt-ico arm" src="${phase102Arm(k, x.st.civilizations[x.pid].eraId)}" alt="">`;
/** The painting of a missile or a drone (assets/cards/weapons). */
export const weaponPicture = id => `<img class="wt-weapon" src="./src/assets/cards/weapons/${id}.webp" alt="" loading="lazy">`;
const emblem = (k, era) => `<img class="wt-ico" src="${phase102Emblem(k, era)}" alt="">`;
const priceText = c => Object.entries(c || {}).filter(([, n]) => n).map(([k, n]) => `${Math.round(n).toLocaleString('en-US')} ${k}`).join(' · ');

/** What the cards act on now: the opponent, the plan and the boldness. */
function setup(ui) {
  const st = ui.st, pid = ui.s.playerId, m = memory(ui), foes = warFoes(st, pid), foe = foes.some(f => f.id === m.foe) ? m.foe : foes[0]?.id || null;
  return { st, pid, m, foes, foe, war: !!foe && atWar(st, pid, foe), bold: m.bold ?? warBoldness(st, pid), arms: armsOpen(st, pid), pending: ui.s.pending };
}
const landOpts = x => ({ foe: x.foe, plan: x.m.plan, share: x.m.share / 100, bold: x.bold });
const newest = (list, id) => list.find(d => d.id === id) || list.at(-1);

function landCard(ui, x) {
  const { st, pid, m, arms } = x, era = st.civilizations[pid].eraId, free = tableArmies(st, pid), p = landOrders(st, pid, landOpts(x));
  const known = new Map(); for (const a of free) for (const [id, t] of tacticsFor(st, a)) if (!known.has(id) && tacticEligibility(st, a, id) === true) known.set(id, t.name);
  const now = free[0]?.tactic || '', body = select('plan', 'Order', Object.entries(LAND_PLANS).map(([id, v]) => [id, v.name]), m.plan)
    + (known.size > 1 ? select('tactic', 'Fight by', [['', 'Each its own way'], ...known], known.has(now) && free.every(a => a.tactic === now) ? now : '') : '') + slider('share', 'Send', `${m.share}%`, 25, 100, 25, m.share);
  const foot = p.reason || (p.attacks ? `${some(p.armies, 'army', 'armies')}: ${m.plan === 'raid' ? 'raid' : 'attack'} ${some(p.attacks, 'territory', 'territories')}${p.gather ? `, ${p.gather} gathering` : ''}.${p.tired ? ` ${p.tired} must rest.` : ''}` : p.gather ? `${some(p.gather, 'army', 'armies')} on the way.` : `${some(p.armies, 'army', 'armies')} will march.`);
  return card('land', emblem(m.plan === 'raid' ? 'raid' : m.plan === 'march' ? 'attack' : 'defend', era), arms.fronts ? 'Free armies' : 'Armies', some(free.length, 'army', 'armies'), body, foot, button('land', 'GIVE ORDERS', p.orders.length > 0, p.reason));
}
function frontCard(ui, x) {
  const { st, pid, m, foe, arms } = x, pw = frontPowers(st, pid), views = ui.frontViews || refreshFronts(ui), v = views.find(f => f.enemy === foe && !f.closing), era = st.civilizations[pid].eraId, name = pw.fronts ? 'The front' : 'Trench line';
  if (!foe) return '';
  if (!v) { const near = frontCandidates(st, pid, foe, new Set(views.flatMap(f => f.armies))).filter(c => Number.isFinite(c.steps)).length;
    return card('front', emblem(pw.fronts ? 'front' : 'trenches', era), name, 'none yet', '', near ? `${some(near, 'army', 'armies')} can hold this border together.` : 'No free army can reach this border.', button('front-new', pw.fronts ? 'FORM A FRONT' : 'HOLD A TRENCH LINE', near > 0 && views.length < 6)); }
  const body = pw.fronts ? select('front', 'Order', ['hold', 'fallback', ...(pw.advance ? ['advance', 'spearhead'] : [])].map(s => [s, STANCE_LABEL[s][0] + STANCE_LABEL[s].slice(1).toLowerCase()]), v.stance) : '';
  return card('front', emblem(arms.fronts ? 'front' : 'trenches', era), v.name, some(v.armies.length, 'army', 'armies'), body, frontForecast(st, v), button('front-map', 'ON THE MAP', true, '', '') + button('front-armies', 'ARMIES', true, '', ''));
}
function siegeCard(ui, x) {
  const { st, pid } = x, list = Object.values(st.cities).filter(c => c.siege?.by === pid), plans = knows(st, pid, SIEGE.planTech), plan = new Set(list.map(c => ui.pendingFor(o => o.type === 'siege_plan' && o.territoryId === c.territoryId)[0]?.plan || c.siege.plan || ''));
  const open = list.filter(c => !(c.walls > 0) || (c.wallHp ?? 100) <= 0).length;
  return card('siege', arm('siege', x), 'Sieges', some(list.length, 'city', 'cities'), plans ? select('siege', 'At every siege', [['', 'As it is'], ...Object.entries(SIEGE.plans).map(([id, p]) => [id, p.name])], plan.size === 1 ? [...plan][0] : '') : '',
    open ? `${some(open, 'city', 'cities')} with open walls: storm now.` : 'The walls still stand. Storming them costs many lives.', button('storm', 'STORM ALL', list.length > 0, '', 'danger') + list.slice(0, 4).map(c => `<button class="act sm" data-a="open-siege-deck" data-t="${esc(c.territoryId)}">${esc(c.name.toUpperCase())}</button>`).join(''));
}
function worksCard(ui, x) {
  const { st, pid, m, foe } = x, list = FRONT_WORKS.filter(id => knows(st, pid, FIELD_WORK_BY_ID[id].requires)), id = list.includes(m.work) ? m.work : list[0], line = foe ? sharedBorder(st, pid, foe).line : [], q = quoteFrontWorks(st, pid, line, id);
  return card('works', arm('works', x), 'Border defences', some(line.length, 'territory', 'territories'), select('work', 'Build', list.map(w => [w, fieldWorkTier(st, pid, w)?.name || FIELD_WORK_BY_ID[w].name]), id), q.ok ? `${q.maxLevel > 1 ? `Level ${q.level + 1} of ${q.maxLevel} on` : 'On'} ${some(q.tids.length, 'territory', 'territories')}: ${priceText(q.cost)}` : q.reason, button('works', 'BUILD', q.ok, q.reason));
}
function fireCard(ui, x, kind) {
  const { st, pid, m, foe, pending } = x, o = { foe, aim: m.aim };
  if (kind === 'guns') { const p = firePlan(st, pid, 'guns', o, pending); return card('guns', arm('guns', x), 'Artillery', some(p.sources, 'battery', 'batteries'), '', p.reason || `${p.shots.length} ready to fire, ${p.cost.toLocaleString('en-US')} gold.`, button('fire-guns', 'OPEN FIRE', p.shots.length > 0, p.reason, 'danger')); }
  if (kind === 'sea') {
    const fleets = Object.values(st.armies).filter(a => a.owner === pid && isFleet(a)).length, q = seaOrders(st, pid, { foe, plan: m.sea }), p = x.arms.guns ? firePlan(st, pid, 'ships', o, pending) : null;
    return card('sea', arm('navy', x), 'Fleets', some(fleets, 'fleet'), select('sea', 'Order', Object.entries(SEA_PLANS).map(([id, v]) => [id, v.name]), m.sea), q.reason || `${some(q.orders.length, 'fleet')} will sail.${p?.shots.length ? ` ${p.shots.length} can shell the coast, ${p.cost.toLocaleString('en-US')} gold.` : ''}`, button('sea', 'SET SAIL', q.orders.length > 0, q.reason) + (p ? button('fire-ships', 'SHELL THE COAST', p.shots.length > 0, p.reason, 'danger') : ''));
  }
  if (kind === 'air') {
    const p = firePlan(st, pid, 'air', o, pending), now = st.civilizations[pid].airMission || 'superiority';
    return card('air', arm('air', x), 'Air force', some(p.sources, 'strike base'), select('air', 'Wings fly for', Object.values(AIR_MISSIONS).map(a => [a.id, a.name, a.id === 'bombing' && !knows(st, pid, 'strategic_bombing') && !knows(st, pid, 'total_war')]), now), p.reason || `${some(p.shots.length, 'raid')} ready.`, button('fire-air', 'STRIKE', p.shots.length > 0, p.reason, 'danger'));
  }
  if (kind === 'drones') {
    const list = dronesOf(st, pid), d = newest(list, m.drone), p = firePlan(st, pid, 'drones', { ...o, weapon: d.id, limit: m.drones }, pending), w = firePlan(st, pid, 'dronewings', o, pending);
    return card('drones', arm('drones', x), 'Drones', `${d.cost.gold} gold each`, weaponPicture(d.id) + select('drone', 'Type', list.map(v => [v.id, v.name]), d.id) + slider('drones', 'Send', String(m.drones), 1, 10, 1, m.drones), p.reason || `${p.shots.length} in reach, ${p.cost.toLocaleString('en-US')} gold.`, button('fire-drones', 'SEND', p.shots.length > 0, p.reason, 'danger') + (w.sources ? button('fire-dronewings', 'STRIKE WITH GROUPS', w.shots.length > 0, w.reason, 'danger') : ''));
  }
  const list = missilesOf(st, pid), w = newest(list, m.missile), p = firePlan(st, pid, 'missiles', { ...o, weapon: w.id, limit: m.missiles }, pending), sites = fireSources(st, pid, 'missiles', w.id).length;
  const offer = seriesOffer(st, pid, w.id), may = sites ? ui.pendingFor(q => q.type === 'build_missiles' && q.kind === w.id).length ? 'Ordered for this turn.' : canBuildSeries(st, pid, w.id) : false, at = sites ? null : launchSitePlace(st, pid) || st.civilizations[pid].capitalId, site = at && quoteFieldWork(st, pid, at, 'missile_site');
  return card('missiles', arm('missiles', x), 'Missiles', `${arsenalOf(st, pid)[w.id] || 0} in store`, weaponPicture(w.id) + select('missile', 'Type', list.map(v => [v.id, v.name]), w.id) + (sites > 1 ? slider('missiles', 'Launch', String(Math.min(m.missiles, sites)), 1, Math.min(12, sites), 1, m.missiles) : ''), p.reason || `${some(p.shots.length, 'launch', 'launches')} ready, ${p.cost ? p.cost.toLocaleString('en-US') + ' gold' : 'from the store'}.${MISSILE_BY_ID[w.id].nuclear && st.civilizations[pid].nuclear ? ' Nuclear warheads: only from a site on the map.' : ''}`, button('fire-missiles', 'LAUNCH', p.shots.length > 0, p.reason, 'danger') + (sites ? button('store', `STORE +${offer.count}`, may === true, String(may), '') : button('site', 'BUILD A SITE', site?.ok === true, site?.reason || 'No enemy within range.', '')));
}
function orbitCard(ui, x) {
  const { st, pid, m, foe, pending } = x, ops = orbitalOps(), op = ops.find(o => o.id === m.op) || ops[0], t = orbitalTarget(st, pid, op.id, { foe, aim: m.aim }, pending), now = st.civilizations[pid].galacticDoctrine || '';
  return card('orbit', arm('orbit', x), 'Orbit', `strength ${Math.round(orbitalPresence(st, pid))}`, select('doctrine', 'Doctrine', [...(now ? [] : [['', 'None chosen']]), ...Object.values(GALACTIC_DOCTRINES).map(d => [d.id, `${d.name}${d.id === now ? '' : ` (${d.cost} influence)`}`])], now) + select('op', 'Operation', ops.map(o => [o.id, o.name]), op.id), t.reason || `${st.cities[t.tid]?.name || 'Their land'}: ${priceText(galacticOpCost(st, pid, op.id))}`, button('orbit', 'STRIKE', !!t.tid, t.reason, 'danger'));
}

export function warTableHtml(ui) {
  const x = setup(ui), { st, pid, m, foes, foe, war, arms } = x, civ = st.civilizations[pid], era = civ.eraId, [title, line] = WAR_AGES[era] || WAR_AGES.modern, f = forcesFacing(st, pid, foe), mode = warMode(st, pid), at = ['manual', 'ask', 'alone'].indexOf(mode);
  const total = f.us.men + f.them.men || 1, them = foe ? st.civilizations[foe] : null, fire = arms.guns || arms.air || arms.missiles || arms.drones || arms.orbit;
  const cards = [arms.trenchLine || arms.fronts ? frontCard(ui, x) : '', landCard(ui, x), arms.siege ? siegeCard(ui, x) : '', arms.guns ? fireCard(ui, x, 'guns') : '', arms.sea ? fireCard(ui, x, 'sea') : '', arms.air ? fireCard(ui, x, 'air') : '', arms.drones ? fireCard(ui, x, 'drones') : '', arms.missiles ? fireCard(ui, x, 'missiles') : '', arms.orbit ? orbitCard(ui, x) : '', arms.works && foe ? worksCard(ui, x) : ''].filter(Boolean);
  const each = Object.values(st.armies).filter(a => a.owner === pid && !isFleet(a) && tableArmies(st, pid).includes(a));
  return `<div class="wt" data-era="${esc(era)}" data-arms="${cards.length}"><div class="wt-top" data-part="SITUATION"><img src="${phase102Banner('command', era)}" alt=""><div class="wt-head"><h3>${esc(title)}</h3><p>${esc(line)}</p></div></div>
    <div class="wt-sides"><div><b>${big(f.us.men)}</b><span>our men in ${some(f.us.armies, 'army', 'armies')}</span></div><i style="--us:${Math.round(f.us.men / total * 100)}%" aria-hidden="true"></i><div>${them ? `<b>${big(f.them.men)}</b><span>${f.them.armies ? `of theirs in sight` : 'none of theirs in sight'}</span>` : '<b>—</b><span>no opponent</span>'}</div></div>
    <div class="wt-bar">${foes.length ? `<div class="wt-foe">${them ? flagSvg(them) : ''}${select('foe', war ? 'At war with' : 'Neighbour (at peace)', foes.map(c => [c.id, `${st.civilizations[c.id].displayName}${c.war ? ' · at war' : ''}`]), foe)}</div>` : ''}
      ${slider('bold', 'How bold', APPROACH[x.bold].name, 0, 4, 1, x.bold)}
      <label class="wt-f"><span>Who fights <output>${mode === null ? 'You (no official)' : mode === 'mixed' ? 'Set office by office' : { manual: 'You', ask: 'Officials, asking you', alone: 'Officials alone' }[mode]}</output></span><input type="range" data-wt="mode" min="0" max="2" step="1" value="${at < 0 ? mode === null ? 0 : 1 : at}" ${mode === null ? 'disabled' : ''}></label>${mode === null ? '<button class="act sm" data-a="council-seat" data-seat="war">APPOINT A WAR OFFICIAL</button>' : ''}
      ${fire ? select('aim', 'Aim all fire at', Object.entries(AIMS), m.aim) : ''}</div>
    <div class="wt-part" data-part="ORDERS" hidden></div><div class="wt-cards">${cards.join('')}</div>
    ${arms.guns && war ? `<div class="wt-all">${button('fire-all', arms.air ? 'GUNS, SHIPS AND AIRCRAFT: FIRE' : arms.sea ? 'ALL GUNS AND SHIPS: FIRE' : 'ALL GUNS: FIRE', true, '', 'danger')}</div>` : ''}
    ${each.length ? `<details class="wt-each" data-part="EACH ARMY" ${m.each ? 'open' : ''}><summary>ORDER EACH ARMY (${each.length})</summary>${each.slice(0, 40).map(a => { const o = ui.pendingFor(p => p.type === 'army_move' && p.armyId === a.id)[0] || a.order; return `<div class="wt-army"><button class="wt-name" data-a="army-view" data-id="${esc(a.id)}"><b>${esc(a.name)}</b><span>${big(menOf(a.units, a.hp))} men · ${esc(st.cities[a.territoryId]?.name || 'in the field')}</span></button><select data-wt="one" data-id="${esc(a.id)}" aria-label="Order for ${esc(a.name)}"><option value="">${o ? { attack: 'Attacking', raid: 'Raiding', defend: 'On guard', move: 'Marching', retreat: 'Retreating' }[o.stance] || 'Has orders' : 'Waiting'}</option>${Object.entries(LAND_PLANS).map(([id, v]) => `<option value="${id}">${esc(v.name)}</option>`).join('')}<option value="stop">Stop here</option></select></div>`; }).join('')}</details>` : ''}</div>`;
}

/* ---------- its controls ---------- */
const news = (ui, d) => ev => { d.newsLog ??= []; d.newsLog.push({ turn: d.turn, ...ev }); };
/** Send orders in one go; an older order for the same army gives way. */
function send(ui, orders, done) {
  if (!orders.length) return 0; let n = 0, why = '';
  const ids = new Set(orders.map(o => o.armyId)); ui.s.batch(() => { for (const p of ui.pendingFor(p => ['army_move', 'army_stop', 'assault'].includes(p.type) && ids.has(p.armyId))) ui.s.cancel(p.orderId); for (const o of orders) { const r = ui.s.order(o); if (r.accepted) n++; else why ||= r.reason; } });
  ui.toast(n ? done(n) : why || 'Nobody could take that order.', !n); if (n) ui.playCue?.('march', ui.player().eraId); refreshFronts(ui); ui.refresh(); return n;
}
function commit(ui, change, say) { const r = ui.s.commitImmediate(d => change(d, ui.s.playerId)); if (!r.ok) ui.toast(r.reason, true); else if (say || r.summary) ui.toast(say || r.summary); ui.refresh(); return r; }
function fire(ui, kinds) {
  const x = setup(ui), { m } = x, weapon = { drones: newest(dronesOf(x.st, x.pid), m.drone)?.id, missiles: newest(missilesOf(x.st, x.pid), m.missile)?.id }, limit = { drones: m.drones, missiles: m.missiles }; let from, to;
  const r = ui.s.commitImmediate(d => { const out = []; let why = ''; for (const k of kinds) { const q = fireAll(d, x.pid, k, { foe: x.foe, aim: m.aim, weapon: weapon[k], limit: limit[k] }, news(ui, d), x.pending); if (q.ok) { out.push(q.summary); from ??= q.fromTid; to ??= q.toTid; } else why ||= q.reason; } return out.length ? { ok: true, summary: out.join(' ') } : { ok: false, reason: why }; });
  ui.toast(r.ok ? r.summary : r.reason, !r.ok); if (r.ok) { ui.map?.watchShot?.(from, to); ui.refresh(); }
}
export function onWarClick(ui, b) {
  if (b.dataset.a !== 'war-act') return false; const act = b.dataset.act, x = setup(ui), { st, pid, m, foe } = x;
  if (act === 'land') send(ui, landOrders(st, pid, landOpts(x)).orders, n => `${some(n, 'army', 'armies')}: ${LAND_PLANS[m.plan].name.toLowerCase()}.`);
  else if (act === 'sea') send(ui, seaOrders(st, pid, { foe, plan: m.sea }).orders, n => `${some(n, 'fleet')}: ${SEA_PLANS[m.sea].name.toLowerCase()}.`);
  else if (act === 'storm') send(ui, Object.values(st.cities).filter(c => c.siege?.by === pid).flatMap(c => Object.values(st.armies).filter(a => a.owner === pid && a.territoryId === c.territoryId && !isFleet(a)).slice(0, 1)).map(a => ({ type: 'assault', armyId: a.id })), n => `${some(n, 'city', 'cities')} will be stormed at End Turn.`);
  else if (act === 'works') { const line = sharedBorder(st, pid, foe).line, list = FRONT_WORKS.filter(id => knows(st, pid, FIELD_WORK_BY_ID[id].requires)); if (commit(ui, d => buildFrontWorks(d, pid, line, list.includes(m.work) ? m.work : list[0])).ok) ui.playCue?.('build', ui.player().eraId); }
  else if (act === 'front-new') {
    const views = refreshFronts(ui), c = frontCandidates(st, pid, foe, new Set(views.flatMap(v => v.armies))).filter(v => Number.isFinite(v.steps)), ids = c.slice(0, Math.max(1, Math.round(c.length * m.share / 100))).map(v => v.army.id), set = new Set(ids); let r;
    ui.s.batch(() => { for (const p of ui.pendingFor(p => p.type === 'army_move' && set.has(p.armyId))) ui.s.cancel(p.orderId); r = ui.s.order({ type: 'create_front', enemyCivId: foe, armyIds: ids, stance: 'hold' }); });
    ui.toast(r.accepted ? `${some(ids.length, 'army', 'armies')} will hold the border.` : r.reason, !r.accepted); refreshFronts(ui); ui.refresh();
  } else if (act === 'front-map' || act === 'front-armies') { const v = (ui.frontViews || refreshFronts(ui)).find(f => f.enemy === foe && !f.closing); if (v) act === 'front-map' ? showFront(ui, v.id) : openFrontArmies(ui, v); }
  else if (act === 'orbit') { const op = orbitalOps().find(o => o.id === m.op) || orbitalOps()[0], t = orbitalTarget(st, pid, op.id, { foe, aim: m.aim }, x.pending); if (!t.tid) { ui.toast(t.reason, true); return true; } if (commit(ui, d => executeGalacticOp(d, pid, t.tid, op.id, news(ui, d))).ok) { ui.playCue?.('orbital'); ui.map?.triggerEffect?.(op.id, t.tid); } }
  else if (act === 'store') { const w = newest(missilesOf(st, pid), m.missile), q = seriesOffer(st, pid, w.id), r = ui.s.order({ type: 'build_missiles', kind: w.id }); ui.toast(r.accepted ? `${q.count} × ${w.name} join the store at End Turn: ${priceText(q.cost)}.` : r.reason, !r.accepted); ui.refresh(); }
  else if (act === 'site') { const at = launchSitePlace(st, pid) || st.civilizations[pid].capitalId; if (commit(ui, d => buildFieldWork(d, pid, at, 'missile_site')).ok) ui.playCue?.('build', ui.player().eraId); }
  else if (act === 'fire-all') fire(ui, ['guns', ...(x.arms.sea ? ['ships'] : []), ...(x.arms.air ? ['air'] : [])]);
  else if (act.startsWith('fire-')) fire(ui, [act.slice(5)]);
  return true;
}
export function onWarChange(ui, el) {
  const key = el.dataset?.wt; if (!key) return false; const x = setup(ui), { m, st, pid } = x, v = el.value;
  if (key === 'mode') commit(ui, d => { const r = setWarMode(d, pid, ['manual', 'ask', 'alone'][Number(v)]); if (r.ok) applyPlayerAutomationPolicy(d); return r; }, MODES[Number(v)].text);
  else if (key === 'bold') { m.bold = Number(v); commit(ui, d => setWarBoldness(d, pid, Number(v))); }
  else if (key === 'tactic') { if (!v) return true; let n = 0; ui.s.batch(() => { for (const a of tableArmies(st, pid)) { if (tacticEligibility(st, a, v) !== true || a.tactic === v) continue; for (const p of ui.pendingFor(p => p.type === 'set_tactic' && p.armyId === a.id)) ui.s.cancel(p.orderId); if (ui.s.order({ type: 'set_tactic', armyId: a.id, tactic: v }).accepted) n++; } }); ui.toast(n ? `${some(n, 'army', 'armies')} will fight that way.` : 'They already fight that way.'); ui.refresh(); }
  else if (key === 'front') { const f = (ui.frontViews || refreshFronts(ui)).find(q => q.enemy === x.foe && !q.closing); if (f) editFront(ui, frontView(ui, f.id), { stance: v }); ui.renderSheet(); }
  else if (key === 'siege') { if (!v) return true; let n = 0; ui.s.batch(() => { for (const c of Object.values(st.cities)) if (c.siege?.by === pid) { for (const p of ui.pendingFor(p => p.type === 'siege_plan' && p.territoryId === c.territoryId)) ui.s.cancel(p.orderId); if (ui.s.order({ type: 'siege_plan', territoryId: c.territoryId, plan: v }).accepted) n++; } }); ui.toast(n ? `${SIEGE.plans[v].name}: ${some(n, 'siege')}.` : 'That is already the plan.'); ui.refresh(); }
  else if (key === 'air') commit(ui, d => setAirMission(d, pid, v), `Wings now fly for ${AIR_MISSIONS[v].name}.`);
  else if (key === 'doctrine') { if (v) commit(ui, d => setGalacticDoctrine(d, pid, v)); }
  else if (key === 'one') { m.each = true; if (!v) return true; if (v === 'stop') { send(ui, [{ type: 'army_stop', armyId: el.dataset.id }], () => 'The army halts.'); return true; } const p = landOrders(st, pid, { ...landOpts(x), plan: v, share: 1, armyIds: [el.dataset.id] }); if (p.orders.length) send(ui, p.orders, () => `${st.armies[el.dataset.id].name}: ${LAND_PLANS[v].name.toLowerCase()}.`); else { ui.toast(p.reason, true); ui.renderSheet(); } }
  else { m[key] = el.type === 'range' ? Number(v) : v; ui.renderSheet(); }
  return true;
}
/** How many arms are open, for tests and the guide. */
export const warEraIndex = era => ERA_BY_ID[era]?.index ?? 0;
