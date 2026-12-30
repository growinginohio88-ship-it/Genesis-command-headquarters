/** Rules for data/siege_works.js: what a side may order in a siege, what it costs and what it does. */
import { SIEGE_WORKS, SIEGE_WORK_BY_ID, SIEGE_ANSWERS, SIEGE_ANSWER_BY_ID } from '../data/siege_works.js';
const knows = (s, civId, tech) => !!s.research?.[civId]?.known?.includes(tech);

/** The latest form of a line this nation knows, or null while the line is still closed to it. */
export function formOf(s, civId, line) {
  for (let i = line.ages.length - 1; i >= 0; i--) if (knows(s, civId, line.ages[i].tech)) return { ...line.ages[i], tier: i + 1 };
  return null;
}
const walledNow = (city) => (city?.walls || 0) > 0 && (city.wallHp ?? 100) > 0;
const lines = (s, civId, list, city) => list.map(w => ({ line: w, form: formOf(s, civId, w) })).filter(x => x.form && (!x.line.wallsOnly || walledNow(city)));
export const siegeWorksOpen = (s, civId, city) => lines(s, civId, SIEGE_WORKS, city);
export const siegeAnswersOpen = (s, civId, city) => lines(s, civId, SIEGE_ANSWERS, city).filter(x => x.line.id !== 'sally' || Object.keys(city?.siege?.works || {}).length);

/** A bigger city needs bigger works: +12% for every level above the first. */
const scaled = (cost, city) => Object.fromEntries(Object.entries(cost).map(([k, v]) => [k, Math.round(v * (1 + 0.12 * Math.max(0, (city?.level || 1) - 1)) / 5) * 5]));
export function siegeWorkCost(s, civId, tid, workId) { const w = SIEGE_WORK_BY_ID[workId], f = w && formOf(s, civId, w); return f ? scaled(f.cost, s.cities?.[tid]) : null; }
export function siegeAnswerCost(s, civId, tid, id) { const w = SIEGE_ANSWER_BY_ID[id], f = w && formOf(s, civId, w); return f ? scaled(f.cost, s.cities?.[tid]) : null; }

export function canSiegeWork(s, civId, tid, workId) {
  const city = s.cities?.[tid], w = SIEGE_WORK_BY_ID[workId];
  if (!w) return 'Unknown siege work';
  if (!city?.siege || city.siege.by !== civId) return 'You are not besieging this city';
  const f = formOf(s, civId, w); if (!f) return 'Your people do not know how to do this yet';
  if (w.wallsOnly && !walledNow(city)) return city.walls ? 'The walls are already breached' : 'This city has no walls';
  if ((city.siege.works?.[workId] || 0) >= f.tier) return `${f.name}: already in place`;
  return true;
}
export function canSiegeAnswer(s, civId, tid, id) {
  const city = s.cities?.[tid], w = SIEGE_ANSWER_BY_ID[id];
  if (!w) return 'Unknown order';
  if (!city?.siege || s.territories?.[tid]?.owner !== civId) return 'This city is not under siege';
  if (!formOf(s, civId, w)) return 'Your people do not know how to do this yet';
  if (w.wallsOnly && !(city.walls > 0)) return 'This city has no walls';
  if (id === 'repair' && (city.wallHp ?? 100) >= 100) return 'The walls are whole';
  if (id === 'sally' && !Object.keys(city.siege.works || {}).length) return 'The enemy has built no siege works';
  if (id === 'sally' && !Object.values(city.garrison || {}).some(n => n > 0)) return 'There is no garrison to sally';
  const last = city.siege.answeredAt?.[id], left = last == null ? 0 : last + w.wait - city.siege.turns; if (left > 0) return `Ready again in ${left} phase${left === 1 ? '' : 's'}`;
  return true;
}
export function applySiegeWork(s, civId, tid, workId) { const city = s.cities[tid], f = formOf(s, civId, SIEGE_WORK_BY_ID[workId]); (city.siege.works ??= {})[workId] = f.tier; return f; }

/** Everything the works of this siege add up to. */
export function siegeWorkEffects(siege) {
  const out = { engines: 0, storm: 0, eat: 0, sea: 0, camp: 0, burn: 0, daze: 0, gate: 0 };
  for (const [id, tier] of Object.entries(siege?.works || {})) for (const [k, v] of Object.entries(SIEGE_WORK_BY_ID[id]?.ages[tier - 1]?.effect || {})) out[k] += v;
  out.storm = Math.min(0.65, out.storm);
  return out;
}
/** Plain words for one form, for buttons and help. */
export function siegeEffectText(e) {
  const p = (v) => `${Math.round(v * 100)}%`, out = [];
  if (e.engines) out.push(`walls battered as if by ${e.engines} more siege engines`);
  if (e.storm) out.push(`overcomes ${p(e.storm)} of the walls’ protection when you storm`);
  if (e.eat) out.push(`food runs out ${p(e.eat)} faster`);
  if (e.sea) out.push(`stops ${p(e.sea)} of supply by sea`);
  if (e.camp) out.push(`${p(e.camp)} fewer losses in camp`);
  if (e.burn) out.push(`garrison loses ${p(e.burn)} a phase`);
  if (e.daze) out.push(`fights ${p(e.daze)} weaker in a storm`);
  if (e.gate) out.push(`${p(e.gate)} chance each phase that a gate opens`);
  if (e.wall) out.push(`walls +${e.wall}%`);
  if (e.sally) out.push(`${p(e.sally)} chance to destroy one siege work`);
  if (e.loss) out.push(`costs ${p(e.loss)} of the garrison`);
  const t = out.join(', '); return t ? t[0].toUpperCase() + t.slice(1) + '.' : '';
}
/** What a computer nation orders in its sieges this turn: one work or answer in each, if it can spare the money. */
export function aiSiegeOrders(s, civId, outlook, only = null) {
  const st = s.resources[civId] || {}, out = [], purse = { ...st };
  const pays = (cost, times) => Object.entries(cost).every(([k, v]) => (purse[k] || 0) >= v * (k === 'gold' ? times : 1.3)) && (Object.entries(cost).forEach(([k, v]) => { purse[k] -= v; }), true);
  for (const [tid, city] of Object.entries(s.cities || {})) {
    if (!city.siege || (only && tid !== only)) continue;
    if (city.siege.by === civId) {
      if (city.siege.turns < 1) continue;
      const o = outlook(tid); if (!o || Math.min(o.wallTurns || 0, o.foodTurns) <= 2) continue;
      const order = o.wallTurns && o.wallTurns <= o.foodTurns * 1.5 ? ['breach', 'storm', 'fire', 'ring', 'gate'] : ['ring', 'breach', 'storm', 'fire', 'gate'];
      for (const id of order) if (canSiegeWork(s, civId, tid, id) === true && pays(siegeWorkCost(s, civId, tid, id), id === 'gate' ? 5 : 2.5)) { out.push({ type: 'siege_work', territoryId: tid, workId: id }); break; }
    } else if (s.territories[tid]?.owner === civId) {
      if ((city.wallHp ?? 100) < 70 && (city.wallHp ?? 100) > 0 && canSiegeAnswer(s, civId, tid, 'repair') === true && pays(siegeAnswerCost(s, civId, tid, 'repair'), 2)) out.push({ type: 'siege_answer', territoryId: tid, answerId: 'repair' });
      else if (canSiegeAnswer(s, civId, tid, 'sally') === true && pays(siegeAnswerCost(s, civId, tid, 'sally'), 3)) out.push({ type: 'siege_answer', territoryId: tid, answerId: 'sally' });
    }
  }
  return out;
}
