/**
 * The command post: the whole war on one page (CEO, 24 December 2026). The arms that technology has opened stand on one
 * side, the orders for the chosen arm on the other, and between them the map room (command_room.js) shows the real
 * theatre with the plan drawn on it. An ancient chief has one arm and a tray of sand; a modern staff has nine and radar.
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
import { AIR_MISSIONS, setAirMission, availableLandDoctrines } from '../sim/warfare_24.js';
import { GALACTIC_DOCTRINES, galacticOpCost, executeGalacticOp, setGalacticDoctrine } from '../sim/galactic_war.js';
import { tacticsFor, tacticEligibility } from '../sim/tactics.js';
import { applyPlayerAutomationPolicy, orbitalPresence } from '../sim/systems.js';
import { AIMS, LAND_PLANS, SEA_PLANS, armsOpen, fireAll, firePlan, fireSources, forcesFacing, landOrders, orbitalOps, orbitalTarget, seaOrders, setWarBoldness, setWarMode, tableArmies, warBoldness, warFoes, warMode } from '../sim/war_table.js';
import { STANCE_LABEL, editFront, openFrontArmies, frontView, refreshFronts, showFront, frontForecast } from './front_command.js';
import { phase102Banner, phase102Emblem, phase102Arm } from './phase102_art.js';
import { flagSvg } from './art.js';
import { drawCommandRoom } from './command_room.js';
import { emblem as mark } from './emblems.js';
import { slip } from './action_show.js';
import { optionHelp } from './option_help.js';
import { warButton, warOpen } from './war_declaration.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const big = n => n >= 1e6 ? `${(n / 1e6).toFixed(2)} million` : Math.round(n).toLocaleString('en-US');
const some = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;
/** Each age has its own way of war, and says so in one line. */
export const WAR_AGES = {
  ancient: ['War Band', 'Numbers decide. Bring more spears than they have.'], bronze: ['The Host', 'Chariots and bronze. Choose how the line fights.'],
  iron: ['The Legions', 'Discipline beats numbers. Formations matter now.'], medieval: ['Banners and Sieges', 'Castles hold the land. Starve them out or break the walls.'],
  renaissance: ['Pike, Shot and Cannon', 'Guns speak first. Soften them, then advance.'], industrial: ['The General Staff', 'Railways, trenches and long guns. Attack costs dearly.'],
  modern: ['Theater Command', 'Fronts, air power, missiles and drones, all at once.'], future: ['Joint Orbital Command', 'The war is won above the clouds.'],
};
const memory = ui => ui.warTable ??= { plan: 'guard', sea: 'blockade', share: 100, aim: 'armies', drones: 3, missiles: 1, front: 'hold' };

/** What each order looks like: a tile with its emblem, never a line in a list. */
const TILE = { march: 'attack', raid: 'raid', guard: 'defend', home: 'castle', blockade: 'blockade', hunt: 'swords', hold: 'hold', fallback: 'withdraw', advance: 'front', spearhead: 'spear', superiority: 'superiority', cas: 'cas', bombing: 'bombing', ahead: 'target', armies: 'helmet', cities: 'castle', works: 'hammer' };
const SHORT = { march: 'March', raid: 'Raid', guard: 'Guard', blockade: 'Blockade', hunt: 'Hunt', superiority: 'Win the sky', cas: 'Support', bombing: 'Bomb', ahead: 'Ahead', armies: 'Armies', cities: 'Cities', works: 'Defenses' };
const select = (key, label, options, value, extra = '') => {
  if (['plan', 'sea', 'front', 'air', 'aim'].includes(key) && options.every(([id]) => TILE[id])) return `<div class="cp-tiles" role="group" aria-label="${esc(label)}" data-n="${options.length}">${options.map(([id, name, off]) => `<button data-a="war-pick" data-wt="${key}" data-v="${esc(id)}" aria-pressed="${id === value}" ${off ? 'disabled' : ''} title="${esc(name)}">${mark(TILE[id], globalThis.__ui?.player?.()?.eraId || 'iron')}<span>${esc(id === 'home' && key === 'sea' ? 'Harbor' : SHORT[id] || (id === 'home' ? 'Home' : name))}</span></button>`).join('')}</div>`;
  return `<label class="wt-f"><span>${esc(label)}</span><select data-wt="${key}" ${extra}>${options.map(([id, name, off]) => `<option value="${esc(id)}" ${id === value ? 'selected' : ''} ${off ? 'disabled' : ''}>${esc(name)}</option>`).join('')}</select></label>`;
};
const slider = (key, label, show, min, max, step, value) => `<label class="wt-f"><span>${esc(label)} <output>${esc(show)}</output></span><input type="range" data-wt="${key}" min="${min}" max="${max}" step="${step}" value="${value}"></label>`;
const button = (act, text, on, why = '', cls = 'primary') => `<button class="act sm ${cls}" data-a="war-act" data-act="${act}" ${on ? '' : `disabled title="${esc(why)}"`}>${text === 'BUILD' ? '<i class="hammer" role="img" aria-label="Build"></i>' : esc(text)}</button>`;
/** What the question mark on each card says. */
export const CARD_HELP = {
  land: ['Orders for all armies that are not on a front.', { steps: ['Choose an order.', 'Choose how many armies to send.', 'Press the button.  They march at once; long roads take several turns.'], tip: 'They attack only where they are strong enough. “How bold” sets how much risk they take.' }],
  front: ['Armies that hold or push along the whole border together.', { steps: ['Form the front with the armies near the border.', 'Choose an order, such as hold or advance.'], tip: 'Trenches stand only where you build them. Attacks along a front open with Total War.' }],
  siege: ['Every city you have surrounded.', { steps: ['Break the walls or starve the city.', 'Storm it once the walls are open.'], tip: 'Tap the name of a city to lead that siege yourself.' }],
  works: ['Trenches, bunkers and guns along your border with this nation.', { steps: ['Choose what to build.', 'Press BUILD to place it along the whole border.'], tip: 'For a single place, tap that land on the map.' }],
  guns: ['Cannon fire from your armies into nearby enemy land.', { steps: ['Choose what to aim at in the list above.', 'Fire once each turn, best just before an attack.'], tip: 'The first cannon reach only the land next door. Later guns shoot further.' }],
  sea: ['Orders for all your warships.', { steps: ['Close their harbors, hunt their ships or sail home.', 'Shell the coast when your ships are close enough.'], tip: 'Ships that carry soldiers stay out of these orders.' }],
  air: ['What your aircraft do each turn, and bombing now.', { steps: ['Choose the task they fly every turn.', 'Press STRIKE to bomb what is within reach.'], tip: 'Enemy fighters and anti-aircraft guns shoot some of them down.' }],
  drones: ['Cheap machines your armies and fleets send out. They cost no lives.', { steps: ['Choose a type and how many to send.', 'Press SEND, then let your guns fire at the same place.'], tip: 'Your guns hit land that drones have reached 20% harder.' }],
  missiles: ['Expensive weapons that strike far away.', { steps: ['Build a missile site.', 'Fill your store in peace.', 'Choose a type and launch.'], tip: 'Better types reach further, up to the ICBM. Enemy missile defenses can shoot them down.' }],
  orbit: ['Strikes from space on the enemy.', { steps: ['Choose a doctrine for the war in space.', 'Choose a strike and press STRIKE.'], tip: 'The more ships and stations you have in orbit, the more you can do.' }],
};
const card = (id, art, title, count, body, foot, acts, edit='') => `<section class="wt-card" data-arm="${id}"><header>${art}<b class="rc08-name-pair"><span>${esc(title)}</span>${edit}</b>${optionHelp(title, ...CARD_HELP[id])}<span>${esc(count)}</span></header>${body ? `<div class="wt-body">${body}</div>` : ''}<footer><p>${esc(foot)}</p><div>${acts}</div></footer></section>`;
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
    + (known.size > 1 ? select('tactic', 'Fight by', [['', 'Every man for himself'], ...known], known.has(now) && free.every(a => a.tactic === now) ? now : '') : '') + slider('share', 'Send', `${m.share}%`, 25, 100, 25, m.share);
  const foot = p.reason || (p.attacks ? `${some(p.armies, 'army', 'armies')}: ${m.plan === 'raid' ? 'raid' : 'attack'} ${some(p.attacks, 'territory', 'territories')}${p.gather ? `, ${p.gather} gathering` : ''}.${p.tired ? ` ${p.tired} must rest.` : ''}` : p.gather ? `${some(p.gather, 'army', 'armies')} on the way.` : `${some(p.armies, 'army', 'armies')} will march.`);
  return card('land', emblem(m.plan === 'raid' ? 'raid' : m.plan === 'march' ? 'attack' : 'defend', era), arms.fronts ? 'Armies' : 'Armies', some(free.length, 'army', 'armies'), body, foot, button('land', WORD[era], p.orders.length > 0, p.reason)+'<button class="act sm" data-a="ui-go" data-panel="military" data-tab="army">ARMIES</button>');
}
function frontCard(ui, x) {
  const { st, pid, m, foe, arms } = x, pw = frontPowers(st, pid), views = ui.frontViews || refreshFronts(ui), v = views.find(f => f.enemy === foe && !f.closing), era = st.civilizations[pid].eraId, name = pw.fronts ? 'The front' : 'Trench line';
  if (!foe) return '';
  if (!v) { const near = frontCandidates(st, pid, foe, new Set(views.flatMap(f => f.armies))).filter(c => Number.isFinite(c.steps)).length;
    return card('front', emblem(pw.fronts ? 'front' : 'trenches', era), name, 'none yet', '', near ? `${some(near, 'army', 'armies')} can hold this border together.` : 'No free army can reach this border.', button('front-new', pw.fronts ? 'FORM A FRONT' : 'HOLD A TRENCH LINE', near > 0 && views.length < 6)); }
  const body = pw.fronts ? select('front', 'Order', ['hold', 'fallback', ...(pw.advance ? ['advance', 'spearhead'] : [])].map(s => [s, STANCE_LABEL[s][0] + STANCE_LABEL[s].slice(1).toLowerCase()]), v.stance) : '';
  return card('front', emblem(arms.fronts ? 'front' : 'trenches', era), v.name, some(v.armies.length, 'army', 'armies'), body, frontForecast(st, v), button('front-map', 'ON THE MAP', true, '', '') + '<button class="act sm" data-a="ui-go" data-panel="military" data-tab="fronts">FRONTS</button>',v.isNew?'':'<button class="phase6-pencil" data-a="rename" data-kind="front" data-id="'+esc(v.id)+'" aria-label="Rename front or army group">✎</button>');
}
function siegeCard(ui, x) {
  const { st, pid } = x, list = Object.values(st.cities).filter(c => c.siege?.by === pid), plans = knows(st, pid, SIEGE.planTech), plan = new Set(list.map(c => ui.pendingFor(o => o.type === 'siege_plan' && o.territoryId === c.territoryId)[0]?.plan || c.siege.plan || ''));
  const open = list.filter(c => !(c.walls > 0) || (c.wallHp ?? 100) <= 0).length;
  return card('siege', arm('siege', x), 'Sieges', some(list.length, 'city', 'cities'), plans ? select('siege', 'At every siege', [['', 'As it is'], ...Object.entries(SIEGE.plans).map(([id, p]) => [id, p.name])], plan.size === 1 ? [...plan][0] : '') : '',
    open ? `${some(open, 'city', 'cities')} with open walls: storm now.` : 'The walls still stand. Storming them costs many lives.', button('storm', 'STORM ALL', list.length > 0, '', 'danger') + list.slice(0, 4).map(c => `<button class="act sm" data-a="open-siege-deck" data-t="${esc(c.territoryId)}">${esc(c.name.toUpperCase())}</button>`).join(''));
}
function worksCard(ui, x) {
  const { st, pid, m, foe } = x, list = FRONT_WORKS.filter(id => knows(st, pid, FIELD_WORK_BY_ID[id].requires)), id = list.includes(m.work) ? m.work : list[0], line = foe ? sharedBorder(st, pid, foe).line : [], q = quoteFrontWorks(st, pid, line, id);
  return card('works', arm('works', x), 'Border defenses', some(line.length, 'territory', 'territories'), select('work', 'Build', list.map(w => [w, fieldWorkTier(st, pid, w)?.name || FIELD_WORK_BY_ID[w].name]), id), q.ok ? `${q.maxLevel > 1 ? `Level ${q.level + 1} of ${q.maxLevel} on` : 'On'} ${some(q.tids.length, 'territory', 'territories')}: ${priceText(q.cost)}` : q.reason, button('works', 'BUILD', q.ok, q.reason));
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
  const list=missilesOf(st,pid),w=newest(list,m.missile);
  return card('missiles',arm('missiles',x),'Missile Store',String(arsenalOf(st,pid)[w.id]||0)+' in store',weaponPicture(w.id),'Purchase missiles or construct a site. Launch operations use the selected site on the campaign map.','<button class="act primary" data-a="open-missile-store">MISSILE STORE</button><button class="act" data-a="missile-site-picker">BUILD A SITE</button>');
}
function orbitCard(ui, x) {
  const { st, pid, m, foe, pending } = x, ops = orbitalOps(), op = ops.find(o => o.id === m.op) || ops[0], t = orbitalTarget(st, pid, op.id, { foe, aim: m.aim }, pending), now = st.civilizations[pid].galacticDoctrine || '';
  return card('orbit', arm('orbit', x), 'Orbit', `strength ${Math.round(orbitalPresence(st, pid))}`, select('doctrine', 'Doctrine', [...(now ? [] : [['', 'None chosen']]), ...Object.values(GALACTIC_DOCTRINES).map(d => [d.id, `${d.name}${d.id === now ? '' : ` (${d.cost} influence)`}`])], now) + select('op', 'Operation', ops.map(o => [o.id, o.name]), op.id), t.reason || `${st.cities[t.tid]?.name || 'Their land'}: ${priceText(galacticOpCost(st, pid, op.id))}`, button('orbit', 'STRIKE', !!t.tid, t.reason, 'danger'));
}

/** How the word to march is given in each age. */
const WORD = { ancient: 'SOUND THE HORN', bronze: 'SEND THE HOST', iron: 'LEGIONS, MARCH', medieval: 'RAISE THE BANNERS', renaissance: 'BEAT THE DRUMS', industrial: 'WIRE THE ORDERS', modern: 'EXECUTE', future: 'COMMIT FORCES' };
const ARM_NAME = { front: 'Front', land: 'Armies', siege: 'Sieges', guns: 'Guns', sea: 'Fleet', air: 'Air', drones: 'Drones', missiles: 'Missiles', orbit: 'Orbit', works: 'Defenses', staff: 'Staff' };
const ARM_ART = { front: x => mark('front', x.era), land: x => mark('attack', x.era), siege: x => arm('siege', x), guns: x => arm('guns', x), sea: x => arm('navy', x), air: x => arm('air', x), drones: x => arm('drones', x), missiles: x => arm('missiles', x), orbit: x => arm('orbit', x), works: x => arm('works', x), staff: x => mark('medal', x.era) };
function armsHere(x) { const a = x.arms; return [(a.trenchLine || a.fronts) && x.foe && 'front', 'land', a.siege && 'siege', a.guns && 'guns', a.sea && 'sea', a.air && 'air', a.drones && 'drones', a.missiles && 'missiles', a.orbit && 'orbit', a.works && x.foe && 'works', 'staff'].filter(Boolean); }
function staffCard(ui, x) {
  const { st, pid, m, arms } = x, mode = warMode(st, pid), at = ['manual', 'ask', 'alone'].indexOf(mode), fire = arms.guns || arms.air || arms.missiles || arms.drones || arms.orbit;
  const body = slider('bold', 'How bold', APPROACH[x.bold].name, 0, 4, 1, x.bold)
    + `<label class="wt-f"><span>Who fights <output>${mode === null ? 'You' : mode === 'mixed' ? 'Office by office' : { manual: 'You', ask: 'Officials ask you', alone: 'Officials alone' }[mode]}</output></span><input type="range" data-wt="mode" min="0" max="2" step="1" value="${at < 0 ? mode === null ? 0 : 1 : at}" ${mode === null ? 'disabled' : ''}></label>`
    + (fire ? select('aim', 'Aim all fire at', Object.entries(AIMS), m.aim) : '');
  const doctrines=availableLandDoctrines(st,pid),current=st.civilizations[pid].industrialDoctrine;
  const doctrineControls=doctrines.length?'<details><summary>LAND DOCTRINE</summary><div class="acts">'+doctrines.map(d=>'<button class="act '+(current===d.id?'primary':'')+'" data-a="set-ind-doc" data-doc="'+esc(d.id)+'" title="'+esc(d.desc)+'">'+esc(d.name)+(current===d.id?' ✓':'')+'</button>').join('')+'</div></details>':'';
  return `<section class="wt-card" data-arm="staff"><header>${mark('medal', x.era)}<b>Your staff</b></header><div class="wt-body">${body}${doctrineControls}</div><footer><p>${esc(APPROACH[x.bold].text || (mode === null ? 'Nobody serves as your war minister.' : ''))}</p><div>${mode === null ? '<button class="act sm primary" data-a="council-seat" data-seat="war">APPOINT A WAR MINISTER</button>' : ''}</div></footer></section>`;
}
const CARD = { front: frontCard, land: landCard, siege: siegeCard, guns: (u, x) => fireCard(u, x, 'guns'), sea: (u, x) => fireCard(u, x, 'sea'), air: (u, x) => fireCard(u, x, 'air'), drones: (u, x) => fireCard(u, x, 'drones'), missiles: (u, x) => fireCard(u, x, 'missiles'), orbit: orbitCard, works: worksCard, staff: staffCard };
/** The plan on the table, as arrows and shots for the map room. */
function planOf(ui, x, id) {
  const { st, pid, m, foe } = x, moves = os => os.map(o => ({ id: o.armyId, from: st.armies[o.armyId]?.territoryId, to: o.targetId, stance: o.stance })), standing = Object.values(st.armies).filter(a => a.owner === pid && a.order?.targetId && a.order.targetId !== a.territoryId).map(a => ({ id: a.id, from: a.territoryId, to: a.order.targetId, stance: a.order.stance }));
  const fire = (kind, more = {}) => ({ moves: [], shots: firePlan(st, pid, kind, { foe, aim: m.aim, ...more }, x.pending).shots.map(s => ({ from: st.armies[s.src.id]?.territoryId || s.src.id, to: s.tid })) });
  if (id === 'land') { const p = landOrders(st, pid, landOpts(x)); return { moves: p.orders.length ? moves(p.orders) : standing }; }
  if (id === 'sea') { const p = seaOrders(st, pid, { foe, plan: m.sea }); return { moves: p.orders.length ? moves(p.orders) : standing }; }
  if (id === 'front') { const v = (ui.frontViews || []).find(f => f.enemy === foe && !f.closing), o = v?.outlook; if (!v) return { moves: standing }; const go = ['advance', 'spearhead'].includes(v.stance) && o.war; return { moves: go ? [...[...o.plan.attacks].map(([a, q]) => ({ id: a, from: st.armies[a]?.territoryId, to: q.targetId, stance: 'attack' })), ...[...o.plan.gather].map(([a, t]) => ({ id: a, from: st.armies[a]?.territoryId, to: t, stance: 'defend' }))] : standing }; }
  if (id === 'guns' || id === 'air') return fire(id);
  if (id === 'drones') return fire('drones', { weapon: newest(dronesOf(st, pid), m.drone)?.id, limit: m.drones });
  if (id === 'missiles') return fire('missiles', { weapon: newest(missilesOf(st, pid), m.missile)?.id, limit: m.missiles });
  return { moves: standing };
}
/** Overview has no order-generating controls; the existing operations page retains all commands. */
export function militaryInformationHtml(ui) {
  const st=ui.st,pid=ui.s.playerId,civ=st.civilizations[pid],f=forcesFacing(st,pid,null),foes=warFoes(st,pid).filter(x=>x.war);
  const armies=Object.values(st.armies||{}).filter(a=>a.owner===pid), engaged=Object.values(st.activeEngagements||{}).filter(e=>[...(e.attackerArmyIds||[]),...(e.defenderArmyIds||[])].some(id=>st.armies[id]?.owner===pid));
  const go=(panel,tab,label)=>`<button class="act" data-a="ui-go" data-panel="${panel}" data-tab="${tab}">${label}</button>`;
  return `<div class="sec">MILITARY INFORMATION</div><div class="u03-facts"><div><small>Field strength</small><b>${big(f.us.men)}</b></div><div><small>Formations</small><b>${armies.length}</b></div><div><small>Wars</small><b>${foes.length}</b></div><div><small>Active battles</small><b>${engaged.length}</b></div></div>
  <p class="note">${foes.length?'At war with '+foes.map(x=>esc(st.civilizations[x.id]?.displayName||x.id)).join(', '):'Your nation is at peace.'} Select an area to manage forces or view details.</p><div class="sec">GO TO</div><div class="acts u03-shortcuts">${go('military','army','ARMIES')}${armsOpen(st,pid).sea||armies.some(isFleet)?go('military','fleet','FLEET'):''}${go('military','garrisons','GARRISONS')}<button class="act" data-a="open-armory">ARMORY</button>${go('diplomacy','war','WAR &amp; PEACE')}${go('military','operations','OPERATIONAL ORDERS')}${go('realm','council','DELEGATION')}</div>`;
}
export function warTableHtml(ui) {
  const x = setup(ui), { st, pid, m, foes, foe, war, arms } = x, civ = st.civilizations[pid], era = x.era = civ.eraId, [title, line] = WAR_AGES[era] || WAR_AGES.modern, f = forcesFacing(st, pid, foe), list = armsHere(x), now = list.includes(m.arm) ? m.arm : war && list.includes('front') ? 'front' : 'land', them = foe ? st.civilizations[foe] : null, total = f.us.men + f.them.men || 1;
  m.now = now;
  return `<div class="wt cp" data-era="${esc(era)}" data-arms="${list.length}">
    <header class="cp-top"><div class="cp-side us">${flagSvg(civ, 'sm')}<div><b>${big(f.us.men)}</b><span>${some(f.us.armies, 'army', 'armies')}</span></div></div>
      <div class="cp-title"><b>${esc(title)}</b><i style="--us:${Math.round(f.us.men / total * 100)}%" aria-hidden="true"></i><small>${esc(line)}</small></div>
      <div class="cp-side them">${them ? `<div><b>${f.them.men ? big(f.them.men) : '?'}</b><span>${f.them.armies ? some(f.them.armies, 'army', 'armies') + ' seen' : 'none seen'}</span></div>${flagSvg(them, 'sm')}` : '<div><b>—</b><span>no rival</span></div>'}</div></header>
    <nav class="cp-arms" aria-label="Arms">${list.map(id => `<button data-a="war-arm" data-arm-pick="${id}" aria-pressed="${id === now}">${ARM_ART[id](x)}<span>${ARM_NAME[id]}</span></button>`).join('')}</nav>
    <div class="cp-room"><canvas data-command-room aria-label="The theater of war"></canvas>
      ${foes.length ? `<label class="cp-foe"><span>${war ? 'WAR' : 'PEACE'}</span><select data-wt="foe" aria-label="Which nation">${foes.map(c => `<option value="${esc(c.id)}" ${c.id === foe ? 'selected' : ''}>${esc(st.civilizations[c.id].displayName)}${c.war ? ' · at war' : ''}</option>`).join('')}</select></label>` : ''}
      ${era==='future'&&them?'':!war ? (foe && warOpen(ui, foe) === true ? warButton(foe) : warButton('', 'CHOOSE A WAR')) : ''}
      ${arms.guns && war ? button('fire-all', arms.air ? 'ALL ARMS: FIRE' : 'ALL GUNS: FIRE', true, '', 'danger cp-all') : ''}</div>
    <div class="cp-orders">${era==='future'&&them?'<dl class="kv rc07-orbital-relations"><dt>OWNER</dt><dd>'+esc(them.displayName)+'</dd><dt>RELATIONS</dt><dd>'+esc(war?'At war':st.diplomacy?.[[pid,foe].sort().join('|')]?.status||'Peace')+'</dd></dl><div class="acts rc07-relations-actions">'+(war||warOpen(ui,foe)!==true?'<button class="act sm" disabled>DECLARE WAR</button>':warButton(foe))+'<button class="act sm" data-a="peace-conf" data-c="'+esc(foe)+'" '+(war?'':'disabled')+'>PEACE</button><button class="act sm" data-a="nation" data-c="'+esc(foe)+'">DIPLOMACY</button></div>':''}${now==='orbit'?'<details class="rc07-orbit-ops" open><summary>ORBITAL OPERATIONS</summary>'+CARD[now](ui,x)+'</details>':CARD[now](ui,x)}</div></div>`;
}
/** Draw the map room once the page stands, and keep a modern plot alive. */
export function dressCommandRoom(ui) {
  const canvas = ui.$('sheet-b')?.querySelector('[data-command-room]'); if (!canvas) return; const x = setup(ui), id = x.m.now || 'land', plan = planOf(ui, x, id), age = ERA_BY_ID[x.st.civilizations[x.pid].eraId]?.index ?? 0, moving = (age >= 6 || plan.shots?.length) && ui.map.fxOn?.(); let hits = [];
  const draw = t => { if (!canvas.isConnected) return; hits = drawCommandRoom(canvas, x.st, x.pid, x.foe, plan, { arm: id, time: t / 1000 }); if (moving) setTimeout(() => requestAnimationFrame(draw), 90); };
  requestAnimationFrame(draw); if (!moving && typeof ResizeObserver !== 'undefined') new ResizeObserver(() => draw(0)).observe(canvas);
  canvas.addEventListener('click', e => { const b = canvas.getBoundingClientRect(), px = e.clientX - b.left, py = e.clientY - b.top, h = hits.map(q => ({ q, d: Math.hypot(q.x - px, q.y - py) - q.r - (q.army ? 6 : 0) })).filter(v => v.d < 0).sort((a, c) => Number(!!c.q.army) - Number(!!a.q.army) || a.d - c.d)[0]?.q; if (!h) return; if (h.army) { ui.selArmy = h.army; ui.tab.army = 'roster'; ui.openPanel('army'); } else if (h.civ && warFoes(x.st, x.pid).some(f => f.id === h.civ)) { x.m.foe = h.civ; ui.renderSheet(); } });
}

/* ---------- its controls ---------- */
const news = (ui, d) => ev => { d.newsLog ??= []; d.newsLog.push({ turn: d.turn, ...ev }); };
/** Send orders in one go, then show them being carried out on the map. */
function send(ui, orders, done, icon = 'attack') {
  if (!orders.length) return 0; let n = 0, why = ''; const went = [];
  ui.s.batch(() => { for (const o of orders) { const r = ui.s.order(o); if (r.accepted) { n++; went.push(o); } else why ||= r.reason; } });
  if (!n) { ui.toast(why || 'Nobody could take that order.', true); return 0; }
  for (const o of went) ui.advisor?.onOrder(o, true);
  ui.playCue?.('march', ui.player().eraId); refreshFronts(ui); showOnMap(ui, went.flatMap(o => [ui.st.armies[o.armyId]?.territoryId, o.targetId]).filter(Boolean));
  went.slice(0, 6).forEach((o, i) => { const a = ui.st.armies[o.armyId]; if (a) ui.map.playScene(isFleet(a) ? 'sail' : o.stance === 'raid' ? 'raid' : o.type === 'army_stop' || o.stance === 'defend' ? 'dig' : 'horn', a.territoryId, { tone: o.stance === 'attack' ? 'red' : '', delay: i * .12 }); });
  slip(ui, { icon, head: WORD[ui.player().eraId], line: done(n) }); return n;
}
/** Close the page and frame what is happening. */
function showOnMap(ui, ids) { ui.closeSheet(true); const land = ids.filter(id => !String(id).startsWith('Z')); if (land.length) ui.map.frame(land, { top: 70, bottom: 50, max: 7 }); ui.refresh(); }
function commit(ui, change, say) { const r = ui.s.commitImmediate(d => change(d, ui.s.playerId)); if (!r.ok) ui.toast(r.reason, true); else if (say || r.summary) ui.toast(say || r.summary); ui.refresh(); return r; }
function fire(ui, kinds) {
  const x = setup(ui), { m } = x, weapon = { drones: newest(dronesOf(x.st, x.pid), m.drone)?.id, missiles: newest(missilesOf(x.st, x.pid), m.missile)?.id }, limit = { drones: m.drones, missiles: m.missiles }; let from, to;
  const r = ui.s.commitImmediate(d => { const out = []; let why = ''; for (const k of kinds) { const q = fireAll(d, x.pid, k, { foe: x.foe, aim: m.aim, weapon: weapon[k], limit: limit[k] }, news(ui, d), x.pending); if (q.ok) { out.push(q.summary); from ??= q.fromTid; to ??= q.toTid; } else why ||= q.reason; } return out.length ? { ok: true, summary: out.join(' ') } : { ok: false, reason: why }; });
  if (!r.ok) { ui.toast(r.reason, true); return; }
  ui.closeSheet(true); ui.map?.watchShot?.(from, to); ui.refresh(); slip(ui, { icon: { guns: 'bombard', ships: 'bombard', air: 'airstrike', dronewings: 'drones', drones: 'drones', missiles: 'missile' }[kinds[0]], head: kinds.length > 1 ? 'ALL ARMS FIRE' : { guns: 'OPEN FIRE', ships: 'BROADSIDES', air: 'AIR STRIKE', dronewings: 'DRONES AWAY', drones: 'DRONES AWAY', missiles: 'LAUNCH' }[kinds[0]], line: r.summary });
}
export function onWarClick(ui, b, mapConfirmed=false) {
  if (b.dataset.a === 'war-arm') { memory(ui).arm = b.dataset.armPick; ui.renderSheet(); return true; }
  if (b.dataset.a === 'war-pick') return onWarChange(ui, { dataset: { wt: b.dataset.wt }, value: b.dataset.v, type: 'button' });
  if (b.dataset.a !== 'war-act') return false; const act = b.dataset.act, x = setup(ui), { st, pid, m, foe } = x;
  if(!mapConfirmed&&(['land','sea','storm','works','front-new','orbit','fire-all'].includes(act)||act.startsWith('fire-'))){
    const plan=planOf(ui,x,m.now||'land'),ids=[...(plan.moves||[]).flatMap(q=>[q.from,q.to]),...(plan.shots||[]).flatMap(q=>[q.from,q.to])];
    const label=b.textContent?.trim()||act.replaceAll('-',' ').toUpperCase(),choice={dataset:{...b.dataset},textContent:label};
    ui.reviewWarOrder(label,()=>onWarClick(ui,choice,true),ids);return true;
  }
  if (act === 'land') send(ui, landOrders(st, pid, landOpts(x)).orders, n => `${some(n, 'army', 'armies')}: ${LAND_PLANS[m.plan].name.toLowerCase()}.`, { raid: 'raid', guard: 'defend', home: 'castle' }[m.plan] || 'attack');
  else if (act === 'sea') send(ui, seaOrders(st, pid, { foe, plan: m.sea }).orders, n => `${some(n, 'fleet')}: ${SEA_PLANS[m.sea].name.toLowerCase()}.`, 'anchor');
  else if (act === 'storm') send(ui, Object.values(st.cities).filter(c => c.siege?.by === pid).flatMap(c => Object.values(st.armies).filter(a => a.owner === pid && a.territoryId === c.territoryId && !isFleet(a)).slice(0, 1)).map(a => ({ type: 'assault', armyId: a.id })), n => `${some(n, 'city', 'cities')} under assault. The walls are stormed as the turn passes.`, 'castle');
  else if (act === 'works') { const line = sharedBorder(st, pid, foe).line, list = FRONT_WORKS.filter(id => knows(st, pid, FIELD_WORK_BY_ID[id].requires)); if (commit(ui, d => buildFrontWorks(d, pid, line, list.includes(m.work) ? m.work : list[0])).ok) ui.playCue?.('build', ui.player().eraId); }
  else if (act === 'front-new') {
    const views = refreshFronts(ui), c = frontCandidates(st, pid, foe, new Set(views.flatMap(v => v.armies))).filter(v => Number.isFinite(v.steps)), ids = c.slice(0, Math.max(1, Math.round(c.length * m.share / 100))).map(v => v.army.id);
    const r=ui.s.order({type:'create_front',enemyCivId:foe,armyIds:ids,stance:'hold'});
    ui.toast(r.accepted ? `${some(ids.length, 'army', 'armies')} will hold the border.` : r.reason, !r.accepted); refreshFronts(ui); ui.refresh();
  } else if (act === 'front-map' || act === 'front-armies') { const v = (ui.frontViews || refreshFronts(ui)).find(f => f.enemy === foe && !f.closing); if (v) act === 'front-map' ? showFront(ui, v.id) : openFrontArmies(ui, v); }
  else if (act === 'orbit') { const op = orbitalOps().find(o => o.id === m.op) || orbitalOps()[0], t = orbitalTarget(st, pid, op.id, { foe, aim: m.aim }, x.pending); if (!t.tid) { ui.toast(t.reason, true); return true; } if (commit(ui, d => executeGalacticOp(d, pid, t.tid, op.id, news(ui, d))).ok) { ui.playCue?.('orbital'); ui.map?.triggerEffect?.(op.id, t.tid); } }
  else if(act==='store')ui.openMissileStore();
  else if(act==='site')ui.openMissileTerritoryPicker('site',null);
  else if (act === 'fire-all') fire(ui, ['guns', ...(x.arms.sea ? ['ships'] : []), ...(x.arms.air ? ['air'] : [])]);
  else if (act.startsWith('fire-')) fire(ui, [act.slice(5)]);
  return true;
}
export function onWarChange(ui, el, mapConfirmed=false) {
  const key = el.dataset?.wt; if (!key) return false; const x = setup(ui), { m, st, pid } = x, v = el.value;
  if(!mapConfirmed&&['front','siege','air','one'].includes(key)&&v){const choice={dataset:{...el.dataset},value:v,type:el.type};ui.reviewWarOrder('Set '+key+' order: '+v.replaceAll('_',' '),()=>onWarChange(ui,choice,true),[]);return true;}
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
