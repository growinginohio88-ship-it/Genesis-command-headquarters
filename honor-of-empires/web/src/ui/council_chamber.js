/**
 * The council page: the government's own room, its officials in their seats, and the desk of the one you picked.
 * Every system that can run by itself is set here: who holds the office, how much you leave to them, and how bold they are.
 * Rules: sim/duties.js. Tables: data/council_duties.js.
 */
import { councilGuidanceHtml, mattersOf } from './needs.js';
import { COUNCIL_SEATS, isSeatUnlocked, councilSeatScale } from '../sim/council.js';
import { councilDefFor, councilNameFor, councilSeatTitle, governmentSeats, seatDef } from '../sim/government_councils.js';
import { MODES, APPROACH, DUTIES } from '../data/council_duties.js';
import { LEADER, deskOf, dutiesOf, dutyHolder, dutyOn, governmentMode, holderOf, lineFor, modeOf, officeCanAct, setApproach, setDuty, setGovernmentMode, setMode } from '../sim/duties.js';
import { applyPlayerAutomationPolicy } from '../sim/systems.js';
import { personAttributes, seatAttribute } from '../sim/person_attributes.js';
import { automationRequests } from '../sim/automation_approval.js';
import { portraitArt } from './art.js';
import { phase102Banner, phase102Chamber, phase102Office } from './phase102_art.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* ---------- the room ---------- */
/** round: a circle around the fire. court: two lines before the throne. senate: curved benches. table: a long table. ring: a ring around a globe. */
const SHAPE = {
  tribal_council: 'round', tribal_despotism: 'round', tribal_horde: 'round', chiefdom: 'round', theocracy: 'court', city_state: 'senate', despotic_empire: 'court', monarchy: 'court', republic: 'senate',
  feudal_monarchy: 'court', absolute_monarchy: 'court', constitutional_monarchy: 'table', democratic_republic: 'senate', vanguard_state: 'table', military_junta: 'table', corporate_directorate: 'table', planetary_hegemony: 'ring', synth_collective: 'ring',
};
const CELL = { w: 82, h: 97 };
/** A full council would make an oval too long for a phone: it sits in rows there. */
const shapeAt = (shape, n, w) => w < 600 && n > 8 && ['round', 'ring', 'table'].includes(shape) ? 'rows' : shape;
/** Places for n seats in a room w wide: { h, leader: [x, y], seats: [[x, y]…] }, x in percent and y in pixels, at the middle of a seat. */
export function seatPlan(wanted, n, w) {
  const shape = shapeAt(wanted, n, w);
  const top = 58, first = top + CELL.h + 4, wide = w >= 600, cols = Math.max(3, Math.floor((w - 8) / CELL.w)), seats = [];
  if (shape === 'round' || shape === 'ring' || shape === 'table') {
    // places along an oval (a table has straighter sides), evenly spaced by what a seat needs, the ruler at its head
    const p = shape === 'table' ? 0.42 : 1, rx = Math.min(w / 2 - CELL.w / 2 - 2, wide ? (n > 7 ? 400 : 270) : 999), bend = v => Math.sign(v) * Math.abs(v) ** p;
    let ry = wide ? 78 : 96, pts, run; const trace = () => { pts = []; run = [0]; for (let i = 0; i <= 360; i++) { const a = i / 180 * Math.PI, q = [rx * bend(Math.sin(a)), -ry * bend(Math.cos(a))]; if (i) run.push(run[i - 1] + Math.hypot((q[0] - pts[i - 1][0]) / CELL.w, (q[1] - pts[i - 1][1]) / CELL.h)); pts.push(q); } };
    for (trace(); run[360] < (n + 1) * 1.04 && ry < 900; ry += 8) trace();
    for (let k = 1; k <= n; k++) { const want = run[360] * k / (n + 1), i = run.findIndex(v => v >= want), f = (want - run[i - 1]) / (run[i] - run[i - 1] || 1), at = j => pts[i - 1][j] + (pts[i][j] - pts[i - 1][j]) * f; seats.push([50 + at(0) / w * 100, top + ry + at(1)]); }
    return { h: Math.round(top + ry * 2 + CELL.h / 2 + 8), leader: [50, top], seats, mid: top + ry, rx, ry, shape };
  }
  const rows = [], lane = shape === 'court' ? 1 : 0, per = Math.max(2, cols - (cols > 4 ? lane : 0) - (shape === 'court' && (cols - lane) % 2 && cols > 4 ? 1 : 0)), even = shape === 'court' ? per - per % 2 : per;
  for (let left = n; left > 0;) { const take = Math.min(left, rows.length ? even : Math.max(2, even - (shape === 'senate' && n > even ? 1 : 0))); rows.push(take); left -= take; }
  rows.forEach((count, r) => {
    const gap = Math.min(shape === 'senate' ? 118 : 112, (w - CELL.w - 4) / Math.max(1, (shape === 'court' ? Math.max(count, 2) + (cols > 4 ? 1 : 0) : count) - 1));
    for (let i = 0; i < count; i++) {
      const c = i - (count - 1) / 2, side = shape === 'court' && cols > 4 ? Math.sign(c || 1) * 0.5 : 0, x = (c + side) * gap, sag = shape === 'senate' ? -Math.min(26, (x / (w / 2)) ** 2 * 34) : 0;
      seats.push([50 + x / w * 100, first + r * (CELL.h + 4) + sag + (shape === 'senate' ? 14 : 0)]);
    }
  });
  return { h: first + rows.length * (CELL.h + 4) - CELL.h / 2 + (shape === 'senate' ? 14 : 0) + 4, leader: [50, top], seats, rows, shape };
}
/** The ruler's seat of this government and age. */
export function rulerSeat(gov, era) {
  const age = AGES.indexOf(era), shape = SHAPE[gov] || 'table';
  return era === 'future' ? 'future' : shape === 'round' ? 'tribal' : age <= 2 ? 'ancient' : shape === 'court' || age <= 4 ? 'royal' : 'state';
}
/**
 * What stands on the floor: a fire, a carpet, benches, a table or a globe (assets/phase102/council). Each object keeps its
 * own proportions; y comes from the plan of the seats. The polished benches of later parliaments are drawn.
 */
function furniture(shape0, plan, w, era) {
  const { shape, mid: m } = plan, wide = w >= 600, late = AGES.indexOf(era) >= 6, box = b => `<div class="cc-furniture ${wide ? 'wide' : 'narrow'}" aria-hidden="true">${b}</div>`;
  const put = (k, x, y, width, cls = '') => `<img class="cc-thing ${cls}" src="${phase102Chamber(k)}" alt="" style="left:${x.toFixed(1)}%;top:${Math.round(y)}px;width:${Math.round(width)}px">`;
  const glow = (y, r) => `<i class="cc-glow" style="top:${Math.round(y)}px;width:${Math.round(r * 2)}px;height:${Math.round(r)}px"></i>`;
  if (shape === 'round') { const size = Math.min(230, plan.rx * 0.95); return box(glow(m + 14, plan.rx * 0.95) + put('fire', 50, m + 2, size)); }
  if (shape === 'ring') return box(glow(m + 8, plan.rx * 0.9) + put('globe', 50, m + 4, Math.min(118, plan.ry * 1.05)));
  if (shape === 'table') { const size = Math.min((plan.rx - 40) * 2, (Math.max(26, plan.ry - 62) * 2 + 90) / 0.38); return box(put(late ? 'table_steel' : 'table_wood', 50, m + 8, size)); }
  if (shape === 'court') { const half = wide ? 52 : 38; return box(`<svg viewBox="0 0 ${half * 2} ${plan.h - 100}" preserveAspectRatio="none" style="left:50%;top:100px;width:${half * 2}px;height:${plan.h - 100}px;margin-left:-${half}px"><path d="M${half * 0.5} 0H${half * 1.5}L${half * 2} ${plan.h - 100}H0z" fill="var(--cc-carpet)"/><path d="M${half * 0.6} 0L${half * 0.18} ${plan.h - 100}M${half * 1.4} 0L${half * 1.82} ${plan.h - 100}" stroke="var(--cc-metal)" stroke-width="2" opacity=".8"/></svg>` + put('carpet', 50, 100, wide ? 270 : 176)); }
  const line = r => 58 + (CELL.h + 4) * (r + 1) + CELL.h / 2;
  if (AGES.indexOf(era) <= 3) {   // hewn benches, two officials to a bench
    let first = 0; return box(plan.rows.map((count, r) => { const row = plan.seats.slice(first, first += count), out = []; for (let i = 0; i < row.length; i += 2) { const pair = row.slice(i, i + 2), x = pair.reduce((s, q) => s + q[0], 0) / pair.length, y = pair.reduce((s, q) => s + q[1], 0) / pair.length, gap = pair.length > 1 ? (pair[1][0] - pair[0][0]) / 100 * w : 96; out.push(put('bench', x, y + 4, pair.length > 1 ? gap * 1.98 : gap)); } return out.join(''); }).join(''));
  }
  const id = shape + w; return box(`<svg viewBox="0 0 ${w} ${plan.h}" preserveAspectRatio="none" style="inset:0;width:100%;height:100%"><defs><linearGradient id="ccw${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--cc-top)"/><stop offset="1" stop-color="var(--cc-low)"/></linearGradient></defs>${plan.rows.map((_, r) => { const y = line(r), c = w / 2; return shape === 'rows' ? `<rect x="-4" y="${y - 24}" width="${w + 8}" height="12" fill="url(#ccw${id})" stroke="var(--cc-metal)" stroke-opacity=".6"/>` : `<path d="M-10 ${y - 26}Q${c} ${y + 34} ${w + 10} ${y - 26}v15Q${c} ${y + 49} -10 ${y - 11}z" fill="url(#ccw${id})" stroke="var(--cc-metal)" stroke-opacity=".6"/>`; }).join('')}</svg>`);
}

const AGES = ['ancient', 'bronze', 'iron', 'medieval', 'renaissance', 'industrial', 'modern', 'future'];
/** The painted hall of this government. A government kept into an age that has no hall of its own keeps the closest one. */
export function hallArt(gov, era) {
  const at = Math.max(0, AGES.indexOf(era)), near = AGES.map((e, i) => [Math.abs(i - at), e]).sort((a, b) => a[0] - b[0]).map(x => phase102Banner('council', x[1], gov));
  return near.find(u => !u.startsWith('data:')) || near[0];
}

/** Where a long word of a title may be split on a narrow plate. */
const breakable = t => t.replace('Quartermaster', 'Quarter&shy;master').replace('Superintendent', 'Super&shy;intendent').replace('Administrator', 'Adminis&shy;trator').replace('Infrastructure', 'Infra&shy;structure');

/* ---------- the officials ---------- */
const chair = (st, civ, seatId, title, gp, plans, on) => {
  const pos = plans.map((p, i) => `--x${i}:${p[0].toFixed(1)}%;--y${i}:${Math.round(p[1])}px`).join(';'), mode = gp ? modeOf(st, civ.id, seatId) : 'vacant', work = gp && dutiesOf(st, civ.id, seatId).length > 0;
  const office = gp || seatId === LEADER ? null : phase102Office(seatId, civ.eraId);
  const say = !gp ? 'vacant, tap to appoint' : work ? MODES.find(m => m.id === mode).name : 'gives advice';
  return `<button class="cc-seat ${gp ? '' : 'empty'} ${seatId === LEADER ? 'ruler' : ''} ${on ? 'on' : ''}" style="${pos}" data-a="${gp || seatId === LEADER ? 'council-desk' : 'council-seat'}" data-seat="${esc(seatId)}" aria-label="${esc(title)}: ${esc(gp?.name || '')} ${esc(say)}" ${on ? 'aria-current="true"' : ''}>${seatId === LEADER ? `<img class="cc-throne" src="${phase102Chamber('seat_' + rulerSeat(civ.government, civ.eraId))}" alt="">` : '<i class="cc-back" aria-hidden="true"></i>'}<span class="cc-face">${gp ? `<img src="${portraitArt(gp, civ)}" alt="" loading="lazy">` : seatId === LEADER ? '<b>♛</b>' : office ? `<img class="cc-office" src="${office}" alt=""><b class="cc-add">+</b>` : '<b>+</b>'}</span>${work ? `<em class="cc-dot ${mode}" aria-hidden="true">${{ manual: '✋', ask: '?', alone: '✓' }[mode]}</em>` : ''}<span class="cc-name">${breakable(esc(title))}</span></button>`;
};
const tidy = v => Math.abs(v) < 1 ? Math.round(v * 100) / 100 : Math.round(v * 10) / 10;
const effectsOf = (st, civ, seat, gp) => {
  const scale = councilSeatScale(gp, st, civ.id, seat), out = {};
  for (const [k, v] of Object.entries(seat.baseEffects || {})) if (typeof v === 'number') out[k] = Math.round(v * scale);
  for (const block of [councilDefFor(civ.government)?.functionBonus?.[seat.id], seat.unique ? seat.effects : null]) for (const [k, v] of Object.entries(block || {})) if (typeof v === 'number') out[k] = tidy((seat.unique ? 0 : out[k] || 0) + v * scale);
  return out;
};
/** Who does the work of a vacant office until somebody is appointed. */
const coverText = (st, civ, seatId) => {
  const by = [...new Set(DUTIES.filter(d => lineFor(st, civ.id, d.id)[0] === seatId).map(d => dutyHolder(st, civ.id, d.id)).filter(h => h && h.seatId !== seatId).map(h => h.seatId === LEADER ? 'the ruler' : councilSeatTitle(st, civ.id, h.seatId)))];
  return by.length ? `Until somebody is appointed, its work is done by ${by.join(' and ')}, less well.` : '';
};
/** The desk under the room: one official, one set of controls. */
function deskHtml(st, civ, seatId, fx) {
  const pid = civ.id, gp = holderOf(st, pid, seatId), seat = seatId === LEADER ? null : seatDef(st, pid, seatId), title = seatId === LEADER ? 'The ruler' : councilSeatTitle(st, pid, seatId);
  const duties = dutiesOf(st, pid, seatId), mode = modeOf(st, pid, seatId), act = officeCanAct(st, pid, seatId), a = deskOf(st, pid, seatId).approach ?? 2, deeds = deskOf(st, pid, seatId).deeds || [];
  const covering = duties.filter(d => dutyHolder(st, pid, d.id)?.covering), attr = seat && gp ? seatAttribute(seat) : null;
  const who = `<div class="cc-who">${gp ? `<img src="${portraitArt(gp, civ)}" alt="">` : '<span class="cc-none">+</span>'}<div><b>${esc(title)}</b><span>${esc(gp?.name || (seat ? 'Nobody holds this office' : 'No leader chosen yet'))}${attr ? ` · ${esc(attr)} ${personAttributes(gp)[attr]}` : ''}</span><small>${esc(gp && seat ? fx(effectsOf(st, civ, seat, gp)) : seat ? seat.text || seat.area : 'Keeps the duties no official has.')}</small></div>${seat ? `<button class="act sm" data-a="council-seat" data-seat="${esc(seatId)}">${gp ? 'REPLACE' : 'APPOINT'}</button>` : `<button class="act sm" data-a="council-people">GREAT PEOPLE</button>`}</div>`;
  if (!duties.length) return `<section class="cc-desk">${who}<p class="note">${esc(coverText(st, civ, seatId) || (seat?.unique ? 'This office strengthens the realm. It has no orders to give.' : 'Nothing to run yet.'))}</p></section>`;
  const controls = `<div class="cc-ctl"><label><span>Who gives the orders</span><select data-cc="mode" data-seat="${esc(seatId)}" ${gp && act ? '' : 'disabled'}>${MODES.map(m => `<option value="${m.id}" ${m.id === mode ? 'selected' : ''}>${esc(m.name)}</option>`).join('')}</select></label><label><span>How bold: <output>${APPROACH[a].name}</output></span><input type="range" min="0" max="4" step="1" value="${a}" data-cc="approach" data-seat="${esc(seatId)}" ${gp ? '' : 'disabled'}></label></div>`;
  const why = !gp ? '<p class="note">Appoint somebody to put this office to work.</p>' : !act ? '<p class="note">Officials act on their own once you know Code of Laws.</p>' : `<p class="note">${esc(MODES.find(m => m.id === mode).text)}${covering.length ? ' Also covers offices that are vacant.' : ''}</p>`;
  const list = `<div class="cc-duties">${duties.map(d => { const on = dutyOn(st, pid, d.id), locked = d.alone && mode !== 'alone'; return `<button class="cc-duty ${on && mode !== 'manual' && !locked ? 'on' : ''}" data-a="council-duty" data-duty="${d.id}" data-on="${on ? 1 : 0}" aria-pressed="${on}" ${gp && mode !== 'manual' && !locked ? '' : 'disabled'}><i aria-hidden="true"></i><span><b>${esc(d.name)}</b><small>${esc(locked ? 'Only when this official decides alone.' : d.text)}</small></span></button>`; }).join('')}</div>`;
  return `<section class="cc-desk">${who}${controls}${why}${list}${deeds.length ? `<p class="cc-deeds"><b>Lately</b> ${deeds.map(x => `<span>Turn ${x.turn}: ${esc(x.text)}</span>`).join('')}</p>` : ''}</section>`;
}

/** The whole page. ui needs: s.state, s.playerId, councilDesk (the picked seat). */
export function councilChamberHtml(ui, fx) {
  const st = ui.s.state, pid = ui.s.playerId, civ = st.civilizations[pid], shape = SHAPE[civ.government] || 'table';
  const seats = [...COUNCIL_SEATS, ...governmentSeats(civ.government)].filter(x => isSeatUnlocked(st, pid, x)), ruler = holderOf(st, pid, LEADER);
  const held = seats.filter(x => holderOf(st, pid, x.id)), pick = ui.councilDesk === LEADER || seats.some(x => x.id === ui.councilDesk) ? ui.councilDesk : held.find(x => dutiesOf(st, pid, x.id).length)?.id || LEADER;
  const plans = [[340, 'narrow'], [820, 'wide']].map(([w]) => ({ w, ...seatPlan(shape, seats.length, w) })), all = governmentMode(st, pid), asks = automationRequests(st, pid).length, hall = hallArt(civ.government, civ.eraId);
  const chairs = seats.map((x, i) => chair(st, civ, x.id, councilSeatTitle(st, pid, x.id), holderOf(st, pid, x.id), plans.map(p => p.seats[i]), x.id === pick)).join('');
  const steps = ['manual', 'ask', 'alone'], at = steps.indexOf(all);
  return `<div class="phase102-page phase102-council cc" data-shape="${shape}" data-era="${esc(civ.eraId)}">
    <div class="cc-bar"><div><b>${esc(councilNameFor(st, pid))}</b><span>${held.length} of ${seats.length} offices filled${asks ? ` · <button class="cc-link" data-a="automation-management">${asks} waiting for your answer</button>` : ''}</span></div>
      <label class="cc-hands"><span>You decide</span><input type="range" min="0" max="2" step="1" value="${at < 0 ? 1 : at}" data-cc="all" aria-label="How much you leave to your officials" ${held.length || ruler ? '' : 'disabled'}><span>They decide</span><output>${all === 'mixed' ? 'Set office by office' : MODES.find(m => m.id === all).name}</output></label></div>
    ${typeof ui.turnReview==='function'&&Array.isArray(ui.s.pending)&&ui.map?councilGuidanceHtml(mattersOf(ui)):''}
    <div class="acts"><button class="act" data-a="realm-sub" data-sub="path">NATIONAL PATH</button><button class="act" data-a="open-victory">VICTORY PROGRESS</button></div>
    <div class="cc-room" style="--h0:${Math.round(plans[0].h)}px;--h1:${Math.round(plans[1].h)}px"><img class="cc-wall" src="${hall}" alt=""><div class="cc-floor"><img class="cc-shine" src="${hall}" alt="" aria-hidden="true">${plans.map(p => furniture(shape, p, p.w, civ.eraId)).join('')}
      ${chair(st, civ, LEADER, ruler?.name || 'The ruler', ruler, plans.map(p => p.leader), pick === LEADER)}${chairs}</div></div>
    ${deskHtml(st, civ, pick, fx)}</div>`;
}

/* ---------- its controls ---------- */
const commit = (ui, change) => {
  const pid = ui.s.playerId, r = ui.s.commitImmediate(d => { const x = change(d, pid); if (x.ok) applyPlayerAutomationPolicy(d); return x; });
  if (!r.ok) ui.toast(r.reason, true); else ui.playCue?.('tap'); ui.refresh(); return r;
};
export function onCouncilClick(ui, b) {
  if (b.dataset.a === 'council-desk') { ui.councilDesk = b.dataset.seat; ui.renderSheet(); const desk = document.querySelector?.('#sheet-b .cc-desk'), box = document.getElementById?.('sheet-b'); if (desk && box && desk.getBoundingClientRect().top > box.getBoundingClientRect().bottom - 170) desk.scrollIntoView({ block: 'end', behavior: document.body.classList.contains('no-motion') ? 'auto' : 'smooth' }); return true; }
  if (b.dataset.a === 'council-people') { ui.tab.realm = 'people'; ui.renderSheet(); return true; }
  if (b.dataset.a === 'council-duty') { commit(ui, (d, pid) => setDuty(d, pid, b.dataset.duty, b.dataset.on !== '1')); return true; }
  return false;
}
export function onCouncilChange(ui, el) {
  const kind = el.dataset?.cc; if (!kind) return false;
  if (kind === 'mode') commit(ui, (d, pid) => setMode(d, pid, el.dataset.seat, el.value));
  else if (kind === 'approach') commit(ui, (d, pid) => setApproach(d, pid, el.dataset.seat, Number(el.value)));
  else if (kind === 'all') { const r = commit(ui, (d, pid) => setGovernmentMode(d, pid, ['manual', 'ask', 'alone'][Number(el.value)])); if (r.ok) ui.toast(['You give every order yourself.', 'Your officials do the routine work and ask before anything big.', 'Your officials run the realm. War and nuclear weapons stay with you.'][Number(el.value)]); }
  return true;
}
