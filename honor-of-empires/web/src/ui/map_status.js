/* Core Build 0.35: map status badges (VFX & Polish package). Each badge marks something the simulation is really
 * doing to a city or an army, and its pop-up says what. Most telling first; `major` ones also show zoomed out. */
import { UNIT_BY_ID, BUILDING_BY_ID } from '../data/rules.js';
import { RES } from '../data/resources.js';
import { doomOf } from '../sim/future.js';

export const STATUS = {
  under_siege:           { title: 'Under Siege', major: true },
  plague_attrition:      { title: 'Plague', major: true },
  rebellion_unrest:      { title: 'Unrest', major: true },
  resource_shortage:     { title: 'Shortage', major: true },
  diplomatic_crisis:     { title: 'War Declared', major: true },
  golden_age:            { title: 'Golden Age', major: true },
  future_orbital_shield: { title: 'Orbital Shield' },
  trade_hub:             { title: 'Trade Hub' },
  reinforcing:           { title: 'Training Troops' },
  under_construction:    { title: 'Under Construction' },
  fortified:             { title: 'Dug In', major: true },
  low_supply:            { title: 'Low Supply', major: true },
};

const name = (st, civId) => st.civilizations[civId]?.displayName ?? 'an enemy';
const yrs = (n) => `${Math.max(1, Math.round(n))} year${Math.round(n) === 1 ? '' : 's'}`;

/** Statuses of the city in a territory. `mine`: the player's own city (its works in progress are known). */
export function cityStatuses(st, tid, { mine = false } = {}) {
  const t = st.territories[tid], city = st.cities[tid]; if (!t?.owner || !city || city.ruins) return [];
  const civ = st.civilizations[t.owner]; if (!civ) return [];
  const out = [], put = (id, text) => out.push({ id, title: STATUS[id].title, text });
  const turnNews = (st.newsLog || []).filter(n => n.turn === st.turn);
  if (mine && t.revolt) put('rebellion_unrest', `Province in revolt. Rebel strength: ${t.revolt.strength} units. ${(t.revolt.causes || []).join(' · ')}`);
  if (city.siege) put('under_siege', `Besieged by ${name(st, city.siege.by)}. Food store ${Math.round(city.foodStore ?? 0)}: the city starves when it runs out, and the population grows at half speed.`);
  const plague = turnNews.some(n => n.kind === 'disaster' && n.territoryId === tid && /^Plague/.test(n.text)) || doomOf(st).plague?.tids?.includes(tid);
  if (plague) put('plague_attrition', 'Plague strikes: the population falls this turn and the sickness can spread to neighbouring lands.');
  if (!(mine && t.revolt) && (t.integration ?? 100) < 60) put('rebellion_unrest', `Only ${Math.round(t.integration ?? 0)}% integrated. Newly won land yields less and lowers the nation's stability until it settles; garrisons and roads speed it up.`);
  const short = civ.shortages ? Object.keys(civ.shortages) : [];
  const idle = short.length ? (city.buildings || []).filter(b => BUILDING_BY_ID[b]?.fuel && Object.keys(BUILDING_BY_ID[b].fuel).some(k => civ.shortages[k])) : [];
  if (idle.length) put('resource_shortage', `Out of ${short.join(' and ')}: ${idle.map(b => BUILDING_BY_ID[b].name).join(', ')} stand${idle.length === 1 ? 's' : ''} idle until supply returns.`);
  else if (civ.capitalId === tid && (st.resources?.[civ.id]?.food ?? 1) <= 0) put('resource_shortage', 'The granaries are empty: every territory of the nation is starving and shrinking.');
  if (civ.capitalId === tid) {
    const war = turnNews.find(n => n.kind === 'war' && (n.civIds || []).includes(civ.id));
    if (war) put('diplomatic_crisis', war.text);
    if ((civ.stability ?? 0) >= 80) put('golden_age', `Stability ${civ.stability}: a realm at peace with itself. Keep it above 80 with temples, landmarks and peace.`);
  }
  if ((city.buildings || []).includes('shield_generator')) put('future_orbital_shield', 'A shield generator guards the city: double air defence and the strongest walls there are.');
  const routes = Object.values(st.trade?.routes || {}).filter(r => !r.cut && r.path?.length && (r.path[0] === tid || r.path[r.path.length - 1] === tid));
  const market = (city.buildings || []).some(b => b === 'market' || b === 'guild_hall');
  if (routes.length >= 2 || (routes.length && market)) put('trade_hub', `${routes.length} trade route${routes.length === 1 ? '' : 's'} begin or end here (worth ${Math.round(routes.reduce((a, r) => a + (r.value || 0), 0) * 10) / 10} gold a year).`);
  if (mine) {
    const q = st.production?.[tid]?.queue || [];
    const u = q.find(i => i.kind === 'unit'), b = q.find(i => i.kind !== 'unit');
    if (u) put('reinforcing', `Training ${u.count ?? 1}× ${UNIT_BY_ID[u.id]?.name ?? 'troops'}, ready in ${yrs(u.yearsLeft)}.`);
    if (b) put('under_construction', `Building ${b.kind === 'building' ? BUILDING_BY_ID[b.id]?.name ?? b.id : b.kind === 'upgrade' ? 'a larger city' : b.kind === 'rail' ? 'a railway' : 'a road'}, done in ${yrs(b.yearsLeft)}.`);
  }
  return out;
}

/** Statuses of an army (its own, or an army in sight). */
export function armyStatuses(st, a) {
  const out = [], civ = st.civilizations[a.owner]; if (!civ) return out;
  if (a.order?.stance === 'defend') out.push({ id: 'fortified', title: STATUS.fortified.title, text: 'Holding its ground: +15% strength when attacked here.' });
  const short = civ.shortages || {};
  const needy = Object.entries(a.units || {}).filter(([u, n]) => n > 0 && UNIT_BY_ID[u]?.fuel && Object.keys(UNIT_BY_ID[u].fuel).some(k => short[k]));
  if (needy.length) out.push({ id: 'low_supply', title: STATUS.low_supply.title, text: `Out of ${Object.keys(short).join(' and ')}: ${needy.map(([u]) => UNIT_BY_ID[u].name).join(', ')} fight at ${Math.round(RES.shortageMult * 100)}% strength.` });
  return out;
}
