/**
 * What happened this turn, in a few short lines (CEO, 29 December 2026).
 *
 * The lines come from comparing the campaign before and after the turn: what was built, trained, learned, hired, won and
 * lost, who moved, and which orders failed. One line for each kind; a tap goes there. The box covers nothing that must be
 * used and leaves by itself when another turn, a page or an order bar opens.
 */
import { nationUnitName } from '../sim/force_names.js';
import { BUILDING_BY_ID, TECH_BY_ID } from '../data/rules.js';
import { terr } from '../sim/world.js';
import { isZone, ZONES } from '../sim/sea.js';
import { WONDER_BY_ID } from '../sim/wonders.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const list = (names, max = 2) => names.length <= max ? names.join(' and ') : `${names.slice(0, max).join(', ')} and ${names.length - max} more`;
const count = xs => { const n = new Map(); for (const [k, v] of xs) n.set(k, (n.get(k) || 0) + v); return [...n].sort((a, b) => b[1] - a[1]).map(([k, v]) => v > 1 ? `${v} × ${k}` : k); };

/** Lines of { kind, label, text, tid, page, bad }. `report` is the turn's own report (its rejected orders). */
export function turnLines(before, after, pid, report = {}) {
  const out = [], place = id => after.cities[id]?.name || (isZone(id) ? ZONES.get(id)?.name : terr(id)?.name) || 'the sea', mine = (s, id) => s.territories[id]?.owner === pid;
  const add = (kind, label, text, more = {}) => out.push({ kind, label, text, ...more });
  const failed = (report.rejected || []).filter(x => !x.order || x.order.civId === pid);
  if (failed.length) add('failed', 'Not done', failed.length === 1 ? failed[0].reason : `${failed[0].reason}, and ${failed.length - 1} more`, { bad: true });
  const fights = (after.battleReports || []).filter(r => (r.attackerId === pid || r.defenderId === pid) && !(before.battleReports || []).some(x => x.id === r.id));
  if (fights.length) { const won = fights.filter(r => r.winnerId === pid).length; add('battle', fights.length === 1 ? won ? 'Won' : 'Lost' : 'Battles', fights.length === 1 ? fights[0].name : `${won} won, ${fights.length - won} lost`, { tid: fights[0].territoryId, bad: won < fights.length }); }
  const won = [], lost = [];
  for (const id of Object.keys(after.territories)) { const a = mine(before, id), b = mine(after, id); if (b && !a) won.push(id); else if (a && !b) lost.push(id); }
  if (won.length) add('land', 'Gained', list(won.map(place)), { tid: won[0] });
  if (lost.length) add('land', 'Lost', list(lost.map(place)), { tid: lost[0], bad: true });
  // what left a city's queue was finished, unless the city itself was lost
  const built = [], trained = [];
  for (const [tid, p] of Object.entries(before.production || {})) {
    if (!mine(before, tid) || !mine(after, tid)) continue; const still = new Set((after.production[tid]?.queue || []).map(q => q.qid)), here = after.cities[tid]?.buildings || [], had = before.cities[tid]?.buildings || [];
    for (const q of p.queue || []) { if (still.has(q.qid)) continue;
      if (q.kind === 'unit') trained.push([tid, nationUnitName(after, after.playerCivilizationId, q.id), q.count || 1]);
      else if (q.kind === 'building') { if (here.includes(q.id) && !had.includes(q.id)) built.push([tid, BUILDING_BY_ID[q.id]?.name || 'a building']); }
      else if (q.kind === 'upgrade') { if ((after.cities[tid]?.level || 0) > (before.cities[tid]?.level || 0)) built.push([tid, 'a larger city']); }
      else if (q.kind === 'road' || q.kind === 'rail') built.push([tid, q.kind === 'road' ? 'a road' : 'a railway']); }
  }
  for (const w of after.wonders?.completedThisTurn || []) if (w.owner === pid) built.unshift([w.territoryId || after.civilizations[pid].capitalId, WONDER_BY_ID[w.id]?.name || 'a wonder']);
  if (built.length) add('build', 'Built', built.length === 1 ? `${built[0][1]} in ${place(built[0][0])}` : list(count(built.map(([, n]) => [n, 1]))), { tid: built[0][0] });
  if (trained.length) add('train', 'Trained', list(count(trained.map(([, n, c]) => [n, c]))) + (new Set(trained.map(x => x[0])).size === 1 ? ` in ${place(trained[0][0])}` : ''), { tid: trained[0][0] });
  const knew = new Set(before.research?.[pid]?.known || []), learned = (after.research?.[pid]?.known || []).filter(id => !knew.has(id) && TECH_BY_ID[id]);
  if (learned.length) add('learn', 'Learned', list(learned.map(id => TECH_BY_ID[id].name)), { page: 'research' });
  const hired = Object.values(after.greatPeople || {}).filter(g => g.civId === pid && g.alive && before.greatPeople?.[g.id]?.civId !== pid);
  if (hired.length) add('hire', 'Joined us', list(hired.map(g => g.name)), { page: 'people' });
  const moved = Object.values(after.armies).filter(a => a.owner === pid && before.armies[a.id] && before.armies[a.id].territoryId !== a.territoryId);
  if (moved.length) add('move', 'Moved', moved.length === 1 ? `${moved[0].name} to ${place(moved[0].territoryId)}` : `${moved.length} armies: ${list(moved.map(a => a.name))}`, { tid: moved[0].territoryId });
  return out;
}
export function closeTurnBox(ui) { ui.root?.querySelector?.('.turn-box')?.remove(); }
export function showTurnBox(ui, lines) {
  closeTurnBox(ui); if (!lines.length) return null;
  const box = document.createElement('section'); box.className = 'turn-box'; box.setAttribute('aria-label', 'What happened this turn');
  box.innerHTML = `<header><b>THIS TURN</b><button type="button" data-tb="close" aria-label="Close">×</button></header>${lines.map((x, i) => `<button type="button" class="tb-line${x.bad ? ' bad' : ''}" data-tb="${i}"><b>${esc(x.label)}</b><span>${esc(x.text)}</span></button>`).join('')}`;
  box.addEventListener('click', e => {
    const b = e.target.closest('[data-tb]'); if (!b) return; const x = lines[Number(b.dataset.tb)];
    if (x?.tid) { ui.map.animateTo(x.tid, 6); return; }
    if (x?.page === 'people') { ui.tab.realm = 'people'; ui.openPanel('realm'); return; }
    if (x?.page) { ui.openPanel(x.page); return; }
    if (!x) box.remove();
  });
  ui.root.append(box); return box;
}
