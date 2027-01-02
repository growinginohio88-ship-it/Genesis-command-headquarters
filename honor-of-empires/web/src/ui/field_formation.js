/**
 * How an army stands on the field (27 Dec 2026). The tactic an army fights with is its formation: this file says where
 * each regiment stands in it and how it moves. The little picture on a tactic card and the battle scene both read it, so
 * what a player chooses is what he then sees.
 */
import { UNIT_BY_ID, TECH_BY_ID } from '../data/rules.js';
import { assetFor, batch8Foot } from '../lab/bc06_assets.js';
import { tileSvg, signOf } from './military_tile.js';

const HORSE = new Set(['cav', 'lightcav', 'elephant']), GUNS = new Set(['art', 'siege', 'aa', 'at']);
/** What kind of regiment this is on the field. Riflemen shoot, but they hold the line as infantry do. */
export function fieldKind(id) { const u = UNIT_BY_ID[id]; if (!u || u.air || u.role === 'support') return null; if (u.naval) return 'ship'; return HORSE.has(u.role) ? 'horse' : GUNS.has(u.role) ? 'guns' : u.role === 'armor' || u.role === 'gunship' ? 'armor' : u.role === 'ranged' ? 'shot' : 'foot'; }

/** shape: how they stand; move: what they do when the lines meet; files, ranks: the block of one regiment; gap: distance
 *  between men (1 = ordinary order); wear: what is seen on the front rank or behind it. */
const F = (shape, move, extra = {}) => ({ shape, move, files: 3, ranks: 5, gap: 1, ...extra });
export const FORMATION = {
  charge: F('wedge', 'charge'), hold: F('line', 'hold'), flank: F('flank', 'flank'), skirmish: F('swarm', 'skirmish', { gap: 1.55, files: 3, ranks: 4 }),
  loose_formation: F('swarm', 'hold', { gap: 1.7, ranks: 4 }), dispersed_cells: F('swarm', 'hold', { gap: 1.9, files: 2, ranks: 4 }),
  spear_wall: F('wall', 'hold', { gap: .8, files: 4, wear: 'spears' }), shield_wall: F('wall', 'hold', { gap: .72, files: 3, ranks: 6, wear: 'shields' }),
  feigned_retreat: F('line', 'feign'), volley_fire: F('thin', 'volley', { files: 2, ranks: 6 }),
  trench_defense: F('thin', 'hold', { files: 1, ranks: 7, wear: 'trench' }), defense_in_depth: F('depth', 'hold', { files: 1, ranks: 6 }),
  armored_breakthrough: F('wedge', 'charge', { gap: 1.2 }), engine_volley: F('battery', 'barrage'), breaking_barrage: F('battery', 'barrage'), grand_battery: F('battery', 'barrage'),
  creeping_barrage: F('battery', 'barrage', { gap: 1.2 }), precision_fires: F('battery', 'barrage', { gap: 1.4 }), rail_barrage: F('battery', 'barrage', { gap: 1.4 }),
  ramming: F('wedge', 'charge'), line_of_battle: F('column', 'volley'), boarding: F('column', 'charge'), escort_screen: F('screen', 'hold'), standoff_fire: F('column', 'volley'), wolfpack: F('ring', 'flank'), asw_hunt: F('screen', 'skirmish'), carrier_strike: F('screen', 'volley'), missile_salvo: F('column', 'volley'),
  chariot_charge:F('wedge','charge'), combined_line:F('line','hold',{wear:'spears'}), shield_screen:F('wall','hold',{wear:'shields'}),
  storm: F('column3', 'charge'), standard: F('line', 'advance'),
};
export const formationOf = tactic => FORMATION[tactic] || FORMATION.standard;

/** The regiments of an army as at most `most` blocks: [{ id, kind, stands }], each for `stands` real regiments. */
export function blocksOf(units, most = 9) {
  const list = Object.entries(units || {}).filter(([id, n]) => n > 0 && fieldKind(id)).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])), all = list.reduce((n, x) => n + x[1], 0), per = Math.max(1, all / most), out = [];
  for (const [id, n] of list) for (let i = 0, k = Math.max(1, Math.round(n / per)); i < k && out.length < most + 2; i++) out.push({ id, kind: fieldKind(id), stands: Math.max(1, Math.round(n / k)) });
  return out;
}
/** Give every block its place: x 0 (nearest the enemy) to 1 (rear), y -1 (far edge) to 1 (near edge); `wing` marks the ones that ride round. */
/** How many blocks an army is shown as: a corps of forty-eight divisions must look larger than a warband. */
export const blocksFor = units => { const n = Object.entries(units || {}).reduce((k, [id, c]) => k + (c > 0 && fieldKind(id) ? c : 0), 0); return n <= 10 ? 10 : Math.min(20, Math.round(10 + (n - 10) / 3.6)); };
export const deploy = (units, tactic, most = 9) => arrange(blocksOf(units, most), tactic);
export function arrange(all, tactic) {
  const form = formationOf(tactic), of = (...k) => all.filter(b => k.includes(b.kind)), out = [];
  const put = (list, x, spread = .8, mid = 0) => list.forEach((b, i) => out.push(Object.assign(b, { x, y: list.length === 1 ? mid : mid - spread + 2 * spread * i / (list.length - 1) })));
  const wide = all.length > 11 ? 1.5 : 1; // a great army stands on a longer front
  const rows = (list, x, per0, step, spread) => { const per = Math.round(per0 * wide); for (let i = 0; i < list.length; i += per) { const row = list.slice(i, i + per); put(row, x + step * i / per, spread * Math.min(1, row.length / Math.min(per, 4) * .95)); } return x + step * Math.max(1, Math.ceil(list.length / per)); };
  const foot = of('foot'), shot = of('shot'), guns = of('guns'), horse = of('horse'), armor = of('armor'), ships = of('ship');
  if (ships.length) {
    if (form.shape === 'ring') ships.forEach((b, i) => { const a = -1.1 + 2.2 * i / Math.max(1, ships.length - 1); out.push(Object.assign(b, { x: Math.max(0, .39 - .35 * Math.abs(a)), y: a * .82, wing: Math.abs(a) > .8 })); });
    else if (form.shape === 'screen') { const n = Math.ceil(ships.length * .6); put(ships.slice(0, n), 0, .85); put(ships.slice(n), .45, .45); }
    else if(tactic==='boarding')rows(ships,0,3,.28,.58);
    else if(tactic==='missile_salvo')rows(ships,.22,5,.33,.92);
    else if(tactic==='standoff_fire')rows(ships,.25,4,.36,.76);
    else rows(ships, 0, 4, .4, .85);
    const depth=Math.max(1,...out.map(b=>b.x));for(const b of out)b.x/=depth;
    return out;
  }
  let x = 0;
  if (form.shape === 'wedge') { // the hardest hitters at the point, the rest behind them on both sides
    const line = [...armor, ...horse, ...foot]; line.forEach((b, i) => { const k = Math.ceil(i / 2), side = i % 2 ? -1 : 1; out.push(Object.assign(b, { x: Math.min(.62, k * .13 / wide), y: Math.max(-.95, Math.min(.95, side * k * .27 / wide)) })); });
    rows([...shot, ...guns], .78, 4, .18, .6);
  } else if (form.shape === 'flank') { // a thin center holds them while the wing goes round
    let wing = [...horse, ...armor]; const men = [...foot]; if (!wing.length) wing = men.splice(-Math.max(1, Math.round(men.length / 3))); if (!men.length && !shot.length) men.push(...wing.splice(0, Math.ceil(wing.length / 2)));
    x = rows(men, 0, 4, .26, .62); rows([...shot, ...guns], x + .04, 4, .22, .55);
    wing.forEach((b, i) => out.push(Object.assign(b, { x: .02 + .16 * Math.floor(i / 2), y: i % 2 ? .98 : -.98, wing: true })));
  } else if (form.shape === 'swarm') { [...shot, ...foot, ...armor, ...horse].forEach((b, i, l) => out.push(Object.assign(b, { x: [0, .3, .12, .42][i % 4], y: l.length === 1 ? 0 : -.92 + 1.84 * (i * .618 % 1) }))); rows(guns, .82, 4, .16, .6);
  } else if (form.shape === 'battery') { x = rows([...foot, ...armor], 0, 4, .24, .72); x = rows(shot, x, 4, .2, .6); rows(guns, Math.max(.62, x), 5, .2, .85); horse.forEach((b, i) => out.push(Object.assign(b, { x: .3, y: i % 2 ? .98 : -.98 })));
  } else if (form.shape === 'thin' || form.shape === 'depth') { x = rows([...foot, ...shot, ...armor], 0, form.shape === 'depth' ? 3 : 6, form.shape === 'depth' ? .3 : .2, .92); rows(guns, Math.max(.7, x), 4, .2, .6); rows(horse, Math.max(.8, x + .1), 4, .2, .6);
  } else if (form.shape === 'column3') { x = rows([...foot, ...armor, ...horse], 0, 3, .24, .5); rows([...shot, ...guns], Math.max(.66, x), 4, .2, .8);
  } else { const wall = form.shape === 'wall'; x = rows([...foot, ...armor], 0, 5, .24, wall ? .72 : .78); x = rows(shot, foot.length + armor.length ? Math.max(.3, x) : 0, 4, .2, .66); rows(guns, Math.max(.62, x), 4, .2, .6); horse.forEach((b, i) => out.push(Object.assign(b, { x: .12 + .16 * Math.floor(i / 2), y: i % 2 ? .98 : -.98 }))); }
  const deep = Math.max(1, ...out.map(b => b.x)); for (const b of out) b.x /= deep;
  return out;
}

/** What the soldiers are told, in a line anybody understands. */
export const SAY = {
  charge: 'Ride straight into them.', hold: 'Stand firm. Let them come.', flank: 'Go around and hit their side.', skirmish: 'Shoot, step back, shoot again.', loose_formation: 'Spread out. Leave gaps.', dispersed_cells: 'Small groups, hard to hit.',
  spear_wall: 'Spears out, shoulder to shoulder.', shield_wall: 'Shields locked, no gaps.', feigned_retreat: 'Pretend to run, then turn on them.', volley_fire: 'All fire at once.', trench_defense: 'Fight from the trenches.', defense_in_depth: 'Three thin lines wear them down.',
  armored_breakthrough: 'Tanks punch one hole.', engine_volley: 'Catapults first, then the men.', breaking_barrage: 'Break one spot, then go in.', grand_battery: 'All guns on one point.', creeping_barrage: 'Walk in behind the shells.', precision_fires: 'Hit the strongpoints first.', rail_barrage: 'Shells along the whole front.',
  ramming: 'Row hard and hit them amidships.', line_of_battle: 'One long line, every broadside firing.', boarding: 'Come alongside and board.', escort_screen: 'Small ships shield the big ones.', standoff_fire: 'Stay far off and shoot.', wolfpack: 'Submarines from all sides.', asw_hunt: 'Hunt their submarines.', carrier_strike: 'Send the aircraft.', missile_salvo: 'Fire every missile at once.',
};
const roleOf = u => !u ? 'line' : u.role === 'art' || u.role === 'siege' ? 'artillery' : u.mounted || HORSE.has(u.role) ? 'cavalry' : u.role === 'armor' ? 'armor' : u.ranged ? 'ranged' : 'line';
const grid = (files, ranks, dx, dy) => { const out = []; for (let r = 0; r < ranks; r++) for (let f = 0; f < files; f++) out.push([(f - (files - 1) / 2) * dx + (r % 2) * dx * .3, (r - (ranks - 1) / 2) * dy]); return out; };
/** One regiment on a card: how large a man is, and where the men stand. */
function regiment(kind, form) {
  if (kind === 'ship') return [30, [[0, 0]]]; if (kind === 'armor') return [19, grid(2, 2, 11, 8)]; if (kind === 'guns') return [16, grid(1, 3, 1, 7)]; if (kind === 'horse') return [14, grid(3, 4, 7.5, 4.6)];
  if (form.shape === 'swarm') return [11, [[-10, -6], [-3, -8], [5, -7], [-7, -1], [1, -2], [9, -2], [-11, 4], [-2, 4], [6, 5], [11, 7]]];
  if (form.files < 3) return [11, grid(form.files, 7, 3.4, 2.7)];
  return [11.5, grid(4, 6, form.gap < .9 ? 3.2 : 3.9, form.gap < .9 ? 2.6 : 3)];
}
/** Hills, a river, a road and woods in brown ink: every formation has its own corner of the map. */
function chartOf(tactic) {
  let h = 7; for (const c of tactic) h = (h * 31 + c.charCodeAt(0)) >>> 0; const r = n => ((h >>> n) % 97) / 97, ink = 'fill="none" stroke="#7a5a30"';
  const hill = (x, y, s) => [1, .66, .34].map(k => `<ellipse cx="${x}" cy="${y}" rx="${(19 * s * k).toFixed(1)}" ry="${(9.500 * s * k).toFixed(1)}" transform="rotate(${Math.round(r(3) * 50 - 25)} ${x} ${y})" ${ink} stroke-width=".5" opacity=".5"/>`).join('');
  const tree = (x, y) => `<path d="M${x} ${y}q-2.600-.600-1.700-2.600q-.600-2.400 1.700-2.500q2.300 .100 1.700 2.500q.900 2-1.700 2.600zM${x} ${y}v1.800" ${ink} stroke-width=".55" opacity=".6"/>`;
  return hill(22 + r(1) * 26, 12 + r(5) * 8, .9 + r(2) * .4) + hill(108 + r(4) * 20, 66 + r(6) * 6, .8 + r(7) * .5)
    + `<path d="M${(r(2) * 60).toFixed(0)} -2Q${(40 + r(8) * 50).toFixed(0)} 30 ${(60 + r(9) * 40).toFixed(0)} 44T${(90 + r(3) * 50).toFixed(0)} 84" ${ink} stroke-width="2.600" opacity=".22"/><path d="M-2 ${(56 + r(6) * 16).toFixed(0)}Q50 ${(48 + r(1) * 26).toFixed(0)} 152 ${(18 + r(5) * 22).toFixed(0)}" ${ink} stroke-width=".8" stroke-dasharray="3 2" opacity=".45"/>`
    + [0, 1, 2, 3, 4].map(k => tree(10 + (r(k + 2) * 30) + k * 3.4, 66 + (k % 2) * 5)).join('') + `<path d="M0 26.700H150M0 53.300H150M50 0V80M100 0V80" ${ink} stroke-width=".35" opacity=".28"/>`;
}
/** The formation drawn with the army's own soldiers, or with military tiles. The red blocks are the enemy; the arrow is what your men do. */
export function formationPicture(units, tactic, era = 'ancient', tiles = false, { ground = '', chart = false, color = '#2c5f9b' } = {}) {
  const form = formationOf(tactic), list = deploy(units, tactic, 7); if (!list.length) return '';
  const naval = list[0].kind === 'ship', X = b => 84 - b.x * 62, Y = b => 40 + b.y * 22, defs = new Map(), id = 'fa' + tactic + (tiles ? 't' : '');
  for (const b of list) if (!tiles && !defs.has(b.id)) {
    const u = UNIT_BY_ID[b.id], src = assetFor(naval ? 'naval' : 'land', u?.era || TECH_BY_ID[u?.requires]?.era || era, roleOf(u), b.id, { unitRole: u?.role }), [s, spots] = regiment(b.kind, form);
    defs.set(b.id, `<g id="${id}-${b.id}">${spots.map(([x, y]) => `<svg x="${(x - s / 2).toFixed(1)}" y="${(y - s * batch8Foot(src)).toFixed(1)}" width="${s}" height="${s}" viewBox="0 0 256 256" overflow="hidden"><image href="${src}" width="1024" height="256"/></svg>`).join('')}</g>`);
  }
  const body = list.slice().sort((a, b) => a.y - b.y).map(b => tiles ? tileSvg(signOf(b.kind, UNIT_BY_ID[b.id]), color, X(b), Y(b), 19, { left: null, era }) : `<use href="#${id}-${b.id}" x="${X(b).toFixed(1)}" y="${Y(b).toFixed(1)}"/>`).join('');
  const front = list.filter(b => b.x < .12), top = Math.min(...front.map(Y)) - 9, low = Math.max(...front.map(Y)) + 8;
  const arrow = d => `<path d="${d}" fill="none" stroke="#fff4d2" stroke-width="5.4" stroke-linecap="round"/><path d="${d}" fill="none" stroke="#b3261b" stroke-width="3" stroke-linecap="round" marker-end="url(#${id})"/>`, dots = d => `<path d="${d}" fill="none" stroke="#fff4d2" stroke-width="2.6" stroke-dasharray="1 5" stroke-linecap="round"/><path d="${d}" fill="none" stroke="#7d2017" stroke-width="1.5" stroke-dasharray="1 5" stroke-linecap="round" marker-end="url(#${id})"/>`;
  const wear = form.wear === 'shields' ? Array.from({ length: 13 }, (_, i) => { const y = (top + 1 + (low - top) * i / 12).toFixed(1); return `<ellipse cx="94" cy="${y}" rx="1.700" ry="2.900" fill="#2c5f9b" stroke="#e6cf96" stroke-width=".55"/><circle cx="94.500" cy="${y}" r=".6" fill="#e6cf96"/>`; }).join('') : form.wear === 'spears' ? Array.from({ length: 8 }, (_, i) => `<path d="M88 ${top + 2 + (low - top) * i / 7}h19" stroke="#54381a" stroke-width="1.5"/>`).join('') : form.wear === 'trench' ? `<path d="M96 ${top - 3}l4 7l-4 7l4 7l-4 7l4 7l-4 7l4 7" fill="none" stroke="#5a4028" stroke-width="4"/>` : '';
  // The enemy: plain foot under red flags, or red tiles.
  const foe = assetFor(naval ? 'naval' : 'land', era, 'line', '', { unitRole: 'inf' }), posts = [16, 33, 50, 67], enemy = tiles ? posts.map(y => tileSvg(naval ? 'ship' : 'foot', '#a5281c', 131, y - 1.5, 17, { left: null, era })).join('')
    : `<g id="${id}-foe">${posts.map(y => (naval ? [[0, 0, 22]] : grid(2, 4, 3.8, 3).map(p => [...p, 11.5])).map(([dx, dy, s]) => `<svg x="${(-131 - dx - s / 2).toFixed(1)}" y="${(y + dy - s * batch8Foot(foe)).toFixed(1)}" width="${s}" height="${s}" viewBox="0 0 256 256" overflow="hidden" transform="scale(-1 1)"><image href="${foe}" width="1024" height="256"/></svg>`).join('') + `<path d="M134 ${y + 2}V${y - 13}" stroke="#2a1a0c" stroke-width="1"/><path d="M134 ${y - 13}h8.500v5.500h-8.500z" fill="#b3261b" stroke="#4a120b" stroke-width=".5"/>`).join('')}</g>`;
  const go = { charge: arrow('M98 40H117'), advance: arrow('M98 40H112'), flank: arrow('M92 13Q138-4 146 22Q149 36 139 40') , feign: dots('M66 70H36') + arrow('M96 40H117'), volley: dots('M98 28H118') + dots('M98 40H118') + dots('M98 52H118'), skirmish: dots('M94 28Q106 16 119 27') + dots('M94 52Q106 40 119 51'), barrage: dots('M30 28Q76-8 121 24') + dots('M30 52Q76 14 121 48'), hold: '' }[form.move] || '';
  // The large picture stands on the painted battlefield of the age and the land; a small one is a sketch on the staff's map.
  const scene = ground ? `<image href="${ground}" x="-6" y="-14" width="162" height="108" preserveAspectRatio="xMidYMid slice"/><rect width="150" height="80" fill="url(#${id}-dusk)"/>` : chart ? chartOf(tactic) : '';
  const dusk = ground ? `<radialGradient id="${id}-dusk" cx=".5" cy=".52" r=".72"><stop offset=".45" stop-color="#0b0703" stop-opacity="0"/><stop offset="1" stop-color="#0b0703" stop-opacity=".72"/></radialGradient>` : '';
  return `<svg class="fm-pic${chart ? ' chart' : ''}" viewBox="0 0 150 80" preserveAspectRatio="xMidYMid ${ground ? 'slice' : 'meet'}" aria-hidden="true"><defs>${dusk}<marker id="${id}" viewBox="0 0 8 8" refX="4" refY="4" markerWidth="3.4" markerHeight="3.4" orient="auto"><path d="M0 0L8 4L0 8z" fill="#b3261b"/></marker>${[...defs.values()].join('')}</defs>${scene}${enemy}${body}${wear}${go}</svg>`;
}
