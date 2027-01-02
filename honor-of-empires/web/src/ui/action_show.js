/**
 * What an order did, shown at once (CEO, 24 December 2026).
 *
 * On the map: a scene where it happens (order_scenes.js), an army that sets off, aircraft that take station.
 * On the screen: one slip with the emblem of the order, what happens now, and every number it changed, green or red.
 */
import { nationUnitName } from '../sim/force_names.js';
import { amount as goods } from '../data/real_units.js';
import { terr } from '../sim/world.js';
import { realmYield } from '../sim/effects.js';
import { civPace } from '../sim/util.js';
import { isFleet, isAirGroup } from '../sim/effects.js';
import { UNIT_BY_ID, BUILDING_BY_ID, TECH_BY_ID, LAW_BY_ID, GOVERNMENTS } from '../data/rules.js';
import { emblem } from './emblems.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const short = n => { const v = Math.abs(n); return v >= 1e6 ? +(v / 1e6).toFixed(1) + 'M' : v >= 1e4 ? +(v / 1e3).toFixed(1) + 'k' : v >= 100 ? String(Math.round(v)) : String(+v.toFixed(1)); };
const NAMES = { gold: 'gold', food: 'food', wood: 'wood', stone: 'stone', influence: 'influence', manpower: 'manpower' };

/** The figures a decision can move: what is in store, what comes in each turn, stability. */
export function figures(st, pid) {
  const r = st.resources[pid] || {}, y = realmYield(st, pid), p = civPace(st, pid), civ = st.civilizations[pid];
  return { stock: Object.fromEntries(Object.keys(NAMES).map(k => [k, r[k] ?? 0])), stability: civ.stability ?? 50,
    rate: { gold: (y.gold - y.upkeepGold) * p, food: (y.food - y.foodUse - y.upkeepFood) * p, wood: y.wood * p, stone: y.stone * p, influence: y.influence * p, manpower: y.manpower * p } };
}
/** The differences worth showing, largest claims first: { text, good }. */
export function changes(a, b) {
  const out = [];
  for (const k of Object.keys(NAMES)) { const d = b.rate[k] - a.rate[k]; if (Math.abs(d) >= Math.max(.1, Math.abs(a.rate[k]) * .004)) out.push({ text: `${d > 0 ? '▲ +' : '▼ −'}${goods(k, Math.abs(d))} ${NAMES[k]} a turn`, good: d > 0 }); }
  const s = b.stability - a.stability; if (Math.abs(s) >= .5) out.push({ text: `${s > 0 ? '▲ +' : '▼ −'}${short(s)} stability`, good: s > 0 });
  for (const k of Object.keys(NAMES)) { const d = b.stock[k] - a.stock[k]; if (Math.abs(d) >= .5) out.push({ text: `${d > 0 ? '+' : '−'}${goods(k, Math.abs(d))} ${NAMES[k]}`, good: d > 0 }); }
  return out.slice(0, 5);
}
/** Which emblem, scene and place belong to an order. */
export function orderLook(st, pid, o) {
  const cap = st.civilizations[pid]?.capitalId, army = st.armies[o.armyId], at = army?.territoryId, city = o.territoryId;
  switch (o.type) {
    case 'army_move': return o.drop ? { icon: 'drop', scene: 'landing', tid: o.targetId, tone: o.stance === 'attack' ? 'red' : '' } : { icon: o.stance in { attack: 1, raid: 1, defend: 1 } ? o.stance : 'move', scene: army && isFleet(army) ? 'sail' : o.stance === 'raid' ? 'raid' : 'horn', tid: at, tone: o.stance === 'attack' ? 'red' : '' };
    case 'army_stop': case 'siege_plan': return { icon: 'hold', scene: 'dig', tid: at || city };
    case 'garrison_army': return { icon: 'castle', scene: 'dig', tid: at };
    case 'form_army': case 'raise_levies': case 'hire_company': return { icon: 'recruit', scene: 'muster', tid: city || cap };
    case 'recruit': return { icon: 'recruit', scene: 'muster', tid: city };
    case 'reinforce_engagement': case 'reinforce_army': case 'split_army': case 'merge_armies': case 'upgrade_units': case 'rearm_army': case 'modernize': return { icon: 'standard', scene: 'muster', tid: at || cap };
    case 'create_front': case 'set_front': { const f = st.fronts?.[o.frontId]; return { icon: 'front', scene: 'horn', tid: st.armies[(o.armyIds || f?.armies || [])[0]]?.territoryId, tone: ['advance', 'spearhead'].includes(o.stance) ? 'red' : '' }; }
    case 'build': case 'build_wonder': case 'build_road': case 'build_rail': case 'upgrade_city': case 'rebuild_ruins': case 'settle': case 'found_town': case 'upgrade_town': case 'rush_work': case 'rush_wonder': case 'siege_work': return { icon: 'build', scene: 'build', tid: city || cap };
    case 'set_tax': case 'set_tax_exemption': case 'set_programme': case 'take_loan': case 'repay_loan': return { icon: 'coins', scene: 'coin', tid: cap };
    case 'research': return { icon: 'scroll', scene: null, tid: cap };
    case 'toggle_law': case 'decision': case 'set_faith': case 'set_ideology': case 'transform': return { icon: 'seal', scene: 'decree', tid: cap };
    case 'set_government': return { icon: 'crown', scene: 'decree', tid: cap };
    case 'assign_gp': case 'assign_council': return { icon: 'medal', scene: null, tid: cap };
    case 'covert_op': return { icon: 'scout', scene: null, tid: cap };
    case 'diplomacy': case 'peace_deal': { const to = st.civilizations[o.targetCivId]?.capitalId, war = o.action === 'declare_war'; return { icon: war ? 'attack' : o.action === 'gift_gold' || o.action === 'buy_land' ? 'coins' : o.action === 'denounce' ? 'speech' : 'hands', scene: war ? 'war' : 'envoy', tid: cap, to, tone: war || o.action === 'denounce' ? 'war' : /gift|trade|buy/.test(o.action || '') ? 'gold' : '' }; }
    default: return { icon: 'standard', scene: null, tid: at || city || cap };
  }
}
const place = (st, id) => st.cities[id]?.name || terr(id)?.name || 'the sea';
/** What happens now, in one plain line. */
export function orderWords(before, st, pid, o, res) {
  const army = st.armies[o.armyId] || before.armies[o.armyId], name = army?.name || 'The army', city = o.territoryId ? place(st, o.territoryId) : '';
  switch (o.type) {
    case 'army_move': {
      if (o.drop) return ['DROPSHIPS AWAY', `${name} ${army.territoryId === o.targetId ? 'has landed in' : 'lifts off for'} ${place(st, o.targetId)}.`];
      if (isAirGroup(army)) return ['ON ITS WAY', `${name} rebases to ${place(st, o.targetId)}.`];
      const there = army.territoryId === o.targetId, fleet = isFleet(army), verb = o.stance === 'retreat' ? 'falls back to' : fleet ? 'sails for' : o.stance === 'attack' ? 'marches on' : o.stance === 'raid' ? 'rides to raid' : 'marches for';
      return [o.stance === 'attack' ? 'ATTACK' : o.stance === 'raid' ? 'RAID' : o.stance === 'retreat' ? 'RETREAT' : fleet ? 'UNDER SAIL' : 'ON THE MARCH', there ? `${name} has reached ${place(st, o.targetId)}${o.stance === 'attack' ? ' and forms up to fight' : ''}.` : `${name} ${verb} ${place(st, o.targetId)}${res.marched ? `, now at ${place(st, army.territoryId)}` : ''}.`];
    }
    case 'army_stop': return ['HOLDING', `${name} halts and digs in.`];
    case 'form_army': { const a = Object.values(st.armies).find(x => !before.armies[x.id] && x.owner === pid); return ['MUSTERED', `${a?.name || 'A new army'} stands ready at ${city}.`]; }
    case 'split_army': { const a = Object.values(st.armies).find(x => !before.armies[x.id] && x.owner === pid); return ['DETACHED', `${a?.name || 'A new force'} has its own colors.`]; }
    case 'merge_armies': return ['JOINED', `${st.armies[o.intoArmyId]?.name || before.armies[o.intoArmyId]?.name || 'The receiving formation'} takes command of both.`];
    case 'reinforce_engagement': return ['REINFORCEMENTS', 'The incoming formation joins the battle.'];
    case 'garrison_army': return ['IN THE WALLS', `${name} joins the garrison of ${place(st, army?.territoryId)}.`];
    case 'reinforce_army': return ['REINFORCED', `${o.count} ${nationUnitName(st, o.civId ?? st.playerCivilizationId, o.unitId)} join ${name}.`];
    case 'recruit': return ['IN TRAINING', `${o.count > 1 ? o.count + ' ' : ''}${o.unitId ? nationUnitName(st, o.civId, o.unitId) : 'Soldiers'} drill at ${city}.`];
    case 'build': return ['GROUND BROKEN', `${BUILDING_BY_ID[o.buildingId]?.name || 'Works'} at ${city}.`];
    case 'build_road': return ['ROAD GANGS OUT', `Work begins at ${city}.`];
    case 'build_rail': return ['TRACK LAYING', `Work begins at ${city}.`];
    case 'upgrade_city': return ['EXPANSION', `${city} grows beyond its walls.`];
    case 'settle': return ['NEW SETTLEMENT', `Settlers raise ${place(st, o.territoryId)}.`];
    case 'research': return ['RESEARCH', `Scholars turn to ${TECH_BY_ID[o.techId]?.name || 'a new field'}.`];
    case 'toggle_law': return [o.on === false ? 'LAW REPEALED' : 'LAW PROCLAIMED', LAW_BY_ID[o.lawId]?.name || ''];
    case 'set_government': return ['A NEW ORDER', (Array.isArray(GOVERNMENTS) ? GOVERNMENTS.find(g => g.id === o.governmentId) : GOVERNMENTS[o.governmentId])?.name || ''];
    case 'assign_gp': { const p = st.greatPeople[o.gpId], where = o.role === 'governor' ? `governs ${place(st, o.targetId)}` : o.role === 'general' ? `takes command of ${st.armies[o.targetId]?.name}` : o.role === 'none' ? 'returns to the court' : 'takes up a new post'; return [o.role === 'none' ? 'RELIEVED' : 'APPOINTED', `${p?.name} ${where}.`]; }
    case 'assign_council': return [o.gpId ? 'SEATED' : 'DISMISSED', o.gpId ? `${st.greatPeople[o.gpId]?.name} joins the council.` : 'The seat stands empty.'];
    case 'set_army_auto': case 'set_automation': return [o.enabled ? 'DELEGATED' : 'YOUR COMMAND', o.enabled ? 'Your officer decides now.' : 'You decide now.'];
    case 'set_tax': return ['TAXES SET', `The rate is now ${o.rate}%.`];
    case 'create_front': return ['FRONT FORMED', `${(o.armyIds || []).length === 1 ? 'One army holds' : (o.armyIds || []).length + ' armies hold'} the border.`];
    case 'diplomacy': { const n = res.news?.find(x => (x.civIds || []).includes(pid)); return [o.action === 'declare_war' ? 'WAR' : 'THEIR ANSWER', n?.text || `Word reaches ${st.civilizations[o.targetCivId]?.displayName}.`]; }
    default: { const n = res.news?.find(x => (x.civIds || []).includes(pid)); return n ? ['DONE', n.text] : ['DONE', '']; }
  }
}
/** Show it: scene on the map, slip on the screen. */
export function showAction(ui, before, o, res, okMsg) {
  const st = ui.st, pid = ui.s.playerId, look = orderLook(st, pid, o);
  if (look.tid && !ui.panel && !ui.targeting) ui.map.watch(look.tid);
  if (look.scene === 'landing') ui.map.triggerEffect('orbital_drop', look.tid); else if (look.scene && look.tid) ui.map.playScene(look.scene, look.tid, { to: look.to, tone: look.tone });
  let [head, line] = orderWords(before, st, pid, o, res); if (okMsg && head === 'DONE' && !line) line = okMsg;
  slip(ui, { icon: look.icon, head, line, chips: ['research', 'army_move', 'army_stop'].includes(o.type) ? [] : changes(figures(before, pid), figures(st, pid)) });
}
/** One slip of paper: emblem, what happened, the numbers that moved. */
export function slip(ui, { icon = 'standard', head, line = '', chips = [], tone = '' }) {
  const host = ui.$('toasts'); if (!host) return;
  const el = document.createElement('div'); el.className = 'toast slip ' + tone; el.dataset.era = ui.player().eraId;
  el.innerHTML = `<i class="slip-ic">${emblem(icon, ui.player().eraId)}</i><div><b>${esc(head)}</b>${line ? `<span>${esc(line)}</span>` : ''}${chips.length ? `<p>${chips.map(c => `<em class="${c.good ? 'p7-up' : 'p7-down'}">${esc(c.text)}</em>`).join('')}</p>` : ''}</div>`;
  const sheet = ui.$('sheet'), hud = parseFloat(getComputedStyle(ui.root).getPropertyValue('--hud-b')) || 60;
  host.classList.toggle('low', !!sheet?.classList.contains('open') && sheet.getBoundingClientRect().top - ui.root.getBoundingClientRect().top < hud + 120);
  for (const x of host.querySelectorAll('.slip')) x.remove();
  host.append(el); setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 260); }, 3600);
}
