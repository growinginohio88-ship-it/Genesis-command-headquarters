/**
 * Front command: everything the player does with a front, from the map or the Military page.
 * Rules, odds and plans come from sim/front_ops.js; this file only shows them and sends orders.
 *
 * On the map:  army → FRONT (or a tap on a front's badge) → one bar with the orders.
 * Nothing is shown before its technology is known.
 */
import { FRONT, TECH_BY_ID } from '../data/rules.js';
import { terr } from '../sim/world.js';
import { atWar, frontOf, validateOrder } from '../sim/orders.js';
import { knows, isFleet, isAirGroup } from '../sim/effects.js';
import { armyPersonnel, frontCommander, frontCommandCapacity, frontCommandMultiplier } from '../sim/command_structure.js';
import { FIELD_WORK_BY_ID, fieldWorkTier, FRONT_WORKS, quoteFrontWorks, buildFrontWorks } from '../sim/field_works.js';
import { frontArrows, planWords } from './battle_plans.js';
import { slip } from './action_show.js';
import { frontPowers, plannedFronts, frontOutlook, frontCandidates, frontEditOrder, sharedBorder } from '../sim/front_ops.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const men = (n) => n >= 1e6 ? `${+(n / 1e6).toFixed(1)}M` : n >= 1000 ? `${+(n / 1000).toFixed(1)}k` : String(Math.round(n));
const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;
/** the same arrows the map draws: a held line, ground given, a broad blow, a narrow thrust */
const STANCE_MARK = { hold: 'M2 2h24v3H2zM4 7h4v5H4zM12 7h4v5h-4zM20 7h4v5h-4z', fallback: 'M13 1v4h13v4H13v4L2 7z', advance: 'M2 3h12V0l12 7-12 7v-3H2z', spearhead: 'M2 6h13L11 1l15 6-15 6 4-5H2z' };
export const STANCE_LABEL = { hold: 'HOLD', fallback: 'FALL BACK', advance: 'ADVANCE', spearhead: 'SPEARHEAD' };
const STANCE_HELP = {
  hold: 'Spread along the border, most where the enemy masses. With an objective set, the staff plan grows every turn.',
  fallback: 'Give up the border and hold the land behind it.',
  advance: 'Attack wherever the group is clearly stronger; everyone else holds.',
  spearhead: 'Everything against one point, fast divisions first. A bigger risk.',
};

/* ---------- what the player sees ---------- */
/** The player's fronts as planned (queued orders counted in), with their odds. Kept until the game state or orders change. */
export function refreshFronts(ui) {
  const st = ui.st, pid = ui.s.playerId, views = plannedFronts(st, pid, ui.s.pending);
  ui.frontViews = views.map(v => ({ ...v, outlook: frontOutlook(st, v, views), trenchLine: !frontPowers(st, pid).fronts }));
  if (ui.map) { ui.map.frontViews = ui.frontViews; ui.map.selectedFront = ui.mapCommand?.kind === 'front' ? ui.mapCommand.id : null; ui.map.invalidate(); }
  return ui.frontViews;
}
export const frontView = (ui, id) => (ui.frontViews || refreshFronts(ui)).find(v => v.id === id) || null;

const placeOf = (st, tid) => st.cities[tid]?.name || terr(tid)?.name || tid;
/** One honest line: what this front will do as the turn passes. */
export function frontForecast(st, v) {
  const o = v.outlook, foe = st.civilizations[v.enemy]?.displayName || 'the enemy';
  if (!v.armies.length) return 'No armies. Add some to hold this border.';
  if (!o.line.length) return `No shared border with ${foe}: the group gathers on your side.`;
  const offensive = v.stance === 'advance' || v.stance === 'spearhead';
  const tired = o.armies.length - o.ready, rest = tired ? ` ${plural(tired, 'army', 'armies')} must recover first.` : '';
  if (offensive) {
    if (!o.war) return `Ready. The attack begins when you are at war with ${foe}.`;
    if (o.attacking) return `Attacks ${o.attacking} of ${plural(o.enemyLine.length, 'enemy territory', 'enemy territories')} this turn.${rest}`;
    if (o.gathering) return `Gathers for the attack: ${plural(o.gathering, 'army', 'armies')} on the way.${rest}`;
    return `Too weak to attack: holds the line until reinforced.${rest}`;
  }
  if (v.stance === 'fallback') return o.second.length ? `Withdraws to the next line: ${plural(o.second.length, 'territory', 'territories')}.` : 'No land behind the border: holds where it stands.';
  return `Holds ${plural(o.line.length, 'border territory', 'border territories')}.` + (!v.trenchLine && o.war && o.odds !== 'none' ? ` Attack odds: ${ODDS[o.odds][1]}.` : '');
}
const ODDS = { strong: ['STRONG', 'strong'], even: ['EVEN', 'about even'], weak: ['WEAK', 'weak'], none: ['NO BORDER', ''] };

/** How well the border is dug in: territories holding a built work, and the lowest and highest trench level. */
function worksText(st, line) {
  if (!line.length) return 'none';
  const lv = line.map(t => st.territories[t]?.fieldWorks?.trenches || 0), any = line.filter(t => { const f = st.territories[t]?.fieldWorks || {}; return f.trenches || f.star_redoubt || f.earthworks || f.laser_bunker || f.watchtower; }).length;
  if (Math.min(...lv) > 0) return `trench Lv ${Math.min(...lv)}`;
  return any ? `${any} of ${line.length}` : 'none';
}

/** Orders of one front. `attr(action)` supplies the attributes the host page listens for. */
export function frontControls(ui, v, attr) {
  const st = ui.st, pw = frontPowers(st, v.owner), o = v.outlook;
  const stances = pw.fronts ? ['hold', 'fallback', ...(pw.advance ? ['advance'] : []), ...(pw.spearhead ? ['spearhead'] : [])] : [];
  const goal = o.objectiveId ? placeOf(st, o.objectiveId) : 'none';
  const tool = (action, label, value) => `<button class="front-tool" ${attr(action)}><b>${label}</b><span>${esc(value)}</span></button>`;
  return (stances.length ? `<div class="front-stances" role="group" aria-label="Orders">${stances.map(s => `<button class="front-stance ${s} ${v.stance === s ? 'on' : ''}" aria-pressed="${v.stance === s}" title="${esc(STANCE_HELP[s])}" ${attr('stance:' + s)}><svg viewBox="0 0 28 14" aria-hidden="true"><path d="${STANCE_MARK[s]}"/></svg>${STANCE_LABEL[s]}</button>`).join('')}</div>` : '')
    + `<div class="front-tools">${pw.objective ? tool('objective', 'OBJECTIVE', goal) : ''}${tool('armies', 'ARMIES', String(v.armies.length))}${worksKnown(st, v.owner).length ? tool('defences', 'DEFENSES', worksText(st, o.line)) : ''}${v.isNew || v.trenchLine ? '' : tool('officer', 'OFFICER', frontCommander(st, st.fronts[v.id])?.name || 'vacant')}${v.closing ? tool('undo', 'KEEP', 'undo') : tool('disband', v.isNew ? 'CANCEL' : 'DISBAND', v.isNew ? 'undo' : v.trenchLine ? 'line' : 'group')}</div>`;
}
const worksKnown = (st, pid) => FRONT_WORKS.filter(id => knows(st, pid, FIELD_WORK_BY_ID[id].requires));
export function frontTitle(ui, v, battles = '',editable=false) {
  const st = ui.st, o = v.outlook, foe = st.civilizations[v.enemy]?.displayName || 'Unknown';
  const count = v.armies.reduce((n, id) => n + (st.armies[id] ? armyPersonnel(st.armies[id], true) : 0), 0);
  const odds = !v.trenchLine && o.war && v.armies.length && o.odds !== 'none' ? `<span class="front-odds ${o.odds}" title="Strength against the weakest point: ${o.best.toFixed(1)} to 1. Attacks start at ${FRONT.advanceRatio} to 1.">${ODDS[o.odds][0]}</span>` : '';
  const loss = v.isNew || v.trenchLine || !v.armies.length ? 0 : Math.round((1 - frontCommandMultiplier(st, st.armies[v.armies[0]])) * 100);
  return `<div class="front-title"><b class="rc08-name-pair"><span>${esc(v.name)}</span>${editable&&!v.isNew?`<button class="phase6-pencil" data-a="rename" data-kind="front" data-id="${esc(v.id)}" aria-label="Rename front or army group">✎</button>`:""}</b><span>vs ${esc(foe)}</span><span>${plural(v.armies.length, 'army', 'armies')} · ${men(count)} men</span>${odds}${loss > 0 ? `<span class="front-loss" title="One staff can lead ${frontCommandCapacity(st, st.fronts[v.id])} armies well. Appoint an OFFICER or split the group.">Command stretched −${loss}%</span>` : ''}${v.queued.length ? '<span class="pill queued">FROM THIS TURN</span>' : ''}${battles}</div><p class="front-forecast">${esc(frontForecast(st, v))}</p>${frontGauges(ui, v)}<p class="front-forecast">${(o.coverage||[]).filter(p=>p.covered).length}/${o.line.length} border provinces covered · ${(o.coverage||[]).filter(p=>!p.covered).length} gaps · select ARMIES for crossings and formations</p>`;
}
/** Both sides at a glance: strength against strength, then organisation, supply and the staff plan. */
function frontGauges(ui, v) {
  const o = v.outlook; if (!v.armies.length || !o.enemyLine.length) return '';
  const share = Math.round(o.us / Math.max(1, o.us + o.them) * 100), num = n => Math.round(n).toLocaleString('en-US'), plan = frontPowers(ui.st, v.owner).advance;
  const gauge = (name, value, pct, title, extra = '') => `<span class="front-gauge ${pct >= 60 ? 'good' : pct >= 35 ? 'mid' : 'low'}" title="${esc(title)}"><small>${name}</small><i style="--v:${Math.max(0, Math.min(100, pct))}%"></i><b>${value}</b>${extra}</span>`;
  const step = o.staffChange ? `<em class="${o.staffChange > 0 ? 'p7-up' : 'p7-down'}">${o.staffChange > 0 ? '▲' : '▼'}</em>` : '';
  return `<div class="front-gauges"><span class="front-balance" title="Our attack strength against everything known to defend their side of the border"><b class="us">${num(o.us)}</b><i style="--us:${share}%"></i><b class="them">${num(o.them)}</b></span>`
    + gauge('ORG', String(o.organisation), o.organisation, 'Organization: the nerve and order of our armies. Tired armies recover before they attack.')
    + gauge('SUPPLY', o.supplied + '%', o.supplied, 'Armies in supply')
    + (plan ? gauge('PLAN', `+${o.staff}%`, o.staff / FRONT.plan.max * 100, v.objectiveId ? `Staff plan: +${o.staff}% strength in the attack. Grows ${FRONT.plan.perTurn}% a turn while the group waits (+${FRONT.plan.officer}% with an officer), up to ${FRONT.plan.max}%, and is spent as it attacks.` : 'Choose an OBJECTIVE and hold: the staff prepares the offensive.', step) : '')
    + '</div>';
}

/** Battles being fought on this front: each opens from the bar, with the ground it has gained so far. */
export function frontBattles(st, v) {
  const lands = new Set([...v.outlook.line, ...v.outlook.enemyLine, ...v.armies.map(id => st.armies[id]?.territoryId)]);
  return Object.values(st.activeEngagements || {}).filter(e => !e.naval && lands.has(e.territoryId) && [e.attackerId, e.defenderId].includes(v.owner) && [e.attackerId, e.defenderId].includes(v.enemy));
}
const battleRow = (ui, v) => frontBattles(ui.st, v).slice(0, 3).map(e => `<button class="front-battle" data-mc="front:battle|${esc(e.key)}" data-id="${esc(v.id)}"><b>BATTLE</b> ${esc(placeOf(ui.st, e.territoryId))}${e.trenchLines ? ` · ${e.trenchesTaken || 0} of ${plural(e.trenchLines, 'trench line')} taken` : ''}</button>`).join('');

/** The bar on the map. */
export function renderFrontBar(ui) {
  const v = frontView(ui, ui.mapCommand?.id);
  if (!v) { ui.clearMapCommand(); return; }
  ui.mcOverlay.hidden = false; ui.mcOverlay.dataset.era = ui.player().eraId;
  ui.mcArch.innerHTML = ''; ui.mcArch.hidden = true; ui.map.selectedFront = v.id; ui.map.invalidate();
  ui.mcBar.innerHTML = `<div class="front-bar">${frontTitle(ui, v, battleRow(ui, v))}${frontControls(ui, v, a => `data-mc="front:${a}" data-id="${esc(v.id)}"`)}</div>`;
}

/** The section on the Military page. */
export function frontsSection(ui) {
  const st = ui.st, pid = ui.s.playerId, pw = frontPowers(st, pid); if (!pw.any) return '';
  const views = refreshFronts(ui), name = pw.fronts ? 'FRONTS & ARMY GROUPS' : 'TRENCH LINES';
  const cards=views.map(v=>`<div class="front-card">${frontTitle(ui,v,'',true)}<div class="front-tools"><button class="front-tool" data-a="front-act" data-act="show" data-id="${esc(v.id)}"><b>SHOW ON MAP</b><span>${plural(v.outlook.line.length,'territory','territories')}</span></button><button class="front-tool" data-a="front-act" data-act="armies" data-id="${esc(v.id)}"><b>ARMIES</b><span>${v.armies.length}</span></button>${v.isNew||v.trenchLine?'':`<button class="front-tool" data-a="front-act" data-act="officer" data-id="${esc(v.id)}"><b>OFFICER</b><span>${esc(frontCommander(st,st.fronts[v.id])?.name||'vacant')}</span></button>`}</div><p class="note">Stance, objective, defenses and other operational orders are available on the map.</p></div>`).join('');
  return { name, html: cards + `<div class="acts"><button class="act primary" data-a="new-front" ${views.length >= FRONT.maxFronts ? 'disabled' : ''}>${pw.fronts ? 'NEW FRONT' : 'NEW TRENCH LINE'}</button></div>`,
    help: pw.fronts ? 'Pick an opponent: nearby armies form the front and hold the border. HOLD defends, FALL BACK gives ground. With Total War, choose an OBJECTIVE and ADVANCE; attacks start only where you are clearly stronger. Trenches and other defenses stand only where you build them.' : 'Pick an opponent: nearby armies spread along that border and defend it. A trench line never attacks. Trenches stand only where you build them.' };
}

/* ---------- commands ---------- */
/** Replace whatever was queued for this front by one order that says what the player now wants. */
export function editFront(ui, v, patch, message) {
  const { cancel, order } = frontEditOrder(ui.st, v, patch), pid = ui.s.playerId, bar = ui.mapCommand?.kind === 'front';
  if (order) {
    const ok = validateOrder({ ...order, civId: pid, orderId: 'probe', expectedTurn: ui.st.turn }, ui.st, ui.s.pending.filter(p => !cancel.includes(p.orderId)));
    if (ok !== true) { ui.toast(ok, true); return null; }
  }
  ui.s.batch(() => { for (const id of cancel) ui.s.cancel(id); if (order) ui.order(order); });
  const id = !v.isNew ? v.id : order ? Object.values(ui.st.fronts || {}).filter(f => f.owner === pid).at(-1)?.id : null;
  refreshFronts(ui);
  if (bar) { if (id && frontView(ui, id)) ui.showMapCommand('front', id); else ui.clearMapCommand(); }
  const now = id && frontView(ui, id);
  if (message !== false && now) { const words = planWords(frontArrows(ui.st, now, tid => { const g = terr(tid); return g ? { x: g.lx, y: g.ly } : null; })); ui.map.playScene('horn', now.outlook.line[0], { tone: ['advance', 'spearhead'].includes(now.stance) ? 'red' : '' }); slip(ui, { icon: 'front', head: `${now.name}: ${STANCE_LABEL[now.stance]}`, line: message || (words ? `${words[0].toUpperCase()}${words.slice(1)}. ` : '') + frontForecast(ui.st, now) }); }
  return now;
}

/** New front or trench line. From an army: that army leads it. Every free army within a few steps joins. */
export function startFront(ui, armyId = null) {
  const st = ui.st, pid = ui.s.playerId, pw = frontPowers(st, pid), what = pw.fronts ? 'front' : 'trench line';
  if (!pw.any) { ui.toast(`Requires ${TECH_BY_ID[FRONT.trenchTech].name}.`, true); return; }
  const views = refreshFronts(ui), taken = new Set(views.flatMap(v => v.armies));
  if (views.length >= FRONT.maxFronts) { ui.toast(`At most ${FRONT.maxFronts} groups at a time.`, true); return; }
  const foes = new Map();
  for (const t of Object.values(st.territories)) if (t.owner === pid) for (const n of terr(t.id)?.adj || []) { const o = st.territories[n]?.owner; if (o && o !== pid && st.civilizations[o]?.alive) foes.set(o, 0); }
  for (const c of Object.values(st.civilizations)) if (c.alive && c.id !== pid && atWar(st, pid, c.id)) foes.set(c.id, 0);
  for (const id of foes.keys()) foes.set(id, sharedBorder(st, pid, id).line.length);
  const war = id => atWar(st, pid, id), list = [...foes].filter(([id, n]) => n || pw.fronts && war(id)).sort((a, b) => Number(war(b[0])) - Number(war(a[0])) || b[1] - a[1]);
  if (!list.length) { ui.toast('No neighbor to face.', true); return; }
  const make = (enemy) => {
    const cands = frontCandidates(st, pid, enemy, taken), near = cands.filter(c => c.steps <= FRONT.gatherRadius || c.army.id === armyId);
    const pick = (near.length ? near : cands.filter(c => Number.isFinite(c.steps)).slice(0, 1)).map(c => c.army.id);
    if (armyId && pick.includes(armyId)) { pick.splice(pick.indexOf(armyId), 1); pick.unshift(armyId); }
    if (!pick.length) { ui.toast('No free army can reach that border.', true); return; }
    let made = null;
    ui.s.batch(() => { const r = ui.order({ type: 'create_front', enemyCivId: enemy, armyIds: pick, stance: 'hold' }); if (r.accepted) made = Object.values(ui.st.fronts || {}).filter(f => f.owner === pid).at(-1)?.id; });
    if (!made) return;
    refreshFronts(ui);
    const v = frontView(ui, made); if (!v) return;
    showFront(ui, v.id);
    ui.toast(`${v.name}: ${plural(pick.length, 'army', 'armies')} will hold the border with ${st.civilizations[enemy].displayName}.`);
  };
  const hot = list.filter(([id, n]) => n && war(id));
  if (armyId && hot.length === 1) { make(hot[0][0]); return; }
  ui.chooserList(`New ${what}: against whom?`, list.map(([id, n]) => [id, `${st.civilizations[id].displayName}${war(id) ? ' · at war' : ''}${n ? ` · ${plural(n, 'border territory', 'border territories')}` : ' · no shared border'}`]), make, list.length > 8, 'Search nations');
}

/** Bring the front into view with its command bar. */
export function showFront(ui, id) {
  const v = frontView(ui, id); if (!v) return;
  if (ui.panel) ui.closeSheet(true);
  ui.map.selected = null; ui.map.selectedArmy = null; ui.showMapCommand('front', id);
  const ids = [...v.outlook.line, ...v.outlook.enemyLine, ...(v.outlook.objectiveId ? [v.outlook.objectiveId] : [])]; if (!ids.length) return;
  // frame it in the part of the map that the bar leaves free
  const host = ui.map.host.getBoundingClientRect(), hud = ui.root.querySelector('.hud-top')?.getBoundingClientRect().bottom ?? host.top, bar = ui.mcBar.getBoundingClientRect().top;
  ui.map.frame(ids, { top: Math.max(0, hud - host.top), bottom: Math.max(0, host.bottom - bar) });
}

/** All army membership in one list: tick, untick, or take everyone nearby. */
export function openFrontArmies(ui, v) {
  ui.root.querySelector('.chooser')?.remove();
  const st = ui.st, others = new Set((ui.frontViews || []).filter(x => x.id !== v.id).flatMap(x => x.armies));
  const cands = frontCandidates(st, v.owner, v.enemy, others), chosen = new Set(v.armies);
  const c = document.createElement('div'); c.className = 'chooser centered-chooser front-armies';
  const where = n => n === 0 ? 'on the border' : Number.isFinite(n) ? `${plural(n, 'step')} away` : 'no land route';
  const coverage=()=> (frontOutlook(st,{...v,armies:[...chosen]},ui.frontViews).coverage||[]).map(p=>`<div class="front-work"><div><b>${esc(placeOf(st,p.tid))}</b><small>${p.contested?'CONTESTED':p.covered?'COVERED':'GAP'} · ${plural(p.edges.length,'crossing')} · ${p.trenches} trench levels</small><small>Faces: ${p.edges.map(tid=>esc(placeOf(st,tid))).join(', ')||'none'}</small><small>${p.present.map(id=>esc(st.armies[id].name)).join(', ')||'No field formation'}${p.garrison?' · Garrison '+p.garrison+' units':''}${p.incoming.length?' · Incoming: '+p.incoming.map(id=>esc(st.armies[id].name)).join(', '):''}</small></div></div>`).join('');
  const draw = () => {
    c.innerHTML = `<div class="hdr">${esc(v.name)} · ${plural(chosen.size, 'army', 'armies')}</div><div class="chooser-options"><div class="sec">BORDER COVERAGE</div>${coverage()||'<p class="note">No shared land border.</p>'}<div class="sec">ASSIGNED FORMATIONS</div>${cands.map(({ army, steps }) => `<button data-army="${esc(army.id)}" role="checkbox" aria-checked="${chosen.has(army.id)}"><i>${chosen.has(army.id) ? '☑' : '☐'}</i> ${esc(army.name)} <small>${men(armyPersonnel(army, true))} men · ${where(steps)}</small></button>`).join('') || '<p class="note">No free armies.</p>'}</div><div class="acts"><button class="act" data-do="near">ADD ALL NEARBY</button><button class="act" data-do="cancel">CANCEL</button><button class="act primary" data-do="ok">CONFIRM</button></div>`;
  };
  draw();
  c.addEventListener('click', e => {
    const row = e.target.closest('[data-army]'), b = e.target.closest('[data-do]');
    if (row) { const id = row.dataset.army; if (!chosen.delete(id)) chosen.add(id); draw(); return; }
    if (!b) return;
    if (b.dataset.do === 'near') { for (const x of cands) if (x.steps <= FRONT.gatherRadius) chosen.add(x.army.id); draw(); return; }
    c.remove(); if (b.dataset.do === 'ok') editFront(ui, v, { armies: [...chosen] });
  });
  ui.root.append(c);
}

/** Build a defensive system along the whole front. Nothing is there until it is paid for here. */
export function openFrontDefences(ui, v) {
  ui.root.querySelector('.chooser')?.remove();
  const c = document.createElement('div'); c.className = 'chooser centered-chooser front-works';
  const draw = () => {
    const st = ui.st, line = frontOutlook(st, v, ui.frontViews).line;
    c.innerHTML = `<div class="hdr">${esc(v.name)} · defenses on ${plural(line.length, 'border territory', 'border territories')}</div><div class="chooser-options">${worksKnown(st, v.owner).map(id => {
      const w = { ...FIELD_WORK_BY_ID[id], ...fieldWorkTier(st, v.owner, id) }, q = quoteFrontWorks(st, v.owner, line, id), max = w.maxLevel || 1;
      const pct = w.defPctPerLevel ? w.defPctPerLevel * Math.min(max, (q.level || 0) + 1) : w.defPct;
      const cost = q.cost ? Object.entries(q.cost).map(([k, n]) => `${n} ${k}`).join(' · ') : '';
      const state = q.done ? 'Complete along the whole front.' : q.ok ? `${q.tids.length < q.todo.length ? `The treasury reaches ${q.tids.length} of ${q.todo.length}. ` : ''}${cost}` : q.reason;
      return `<div class="front-work"><div><b>${esc(w.name)}${max > 1 ? ` · level ${q.done ? max : (q.level || 0) + 1} of ${max}` : ''}</b><span>+${pct}% defense${w.airDefPct ? ` · +${w.airDefPct}% against aircraft` : ''}</span><span class="cost">${esc(state)}</span></div><button class="act ${q.ok ? 'primary' : ''}" data-work="${id}" ${q.ok ? '' : 'disabled'}><i class="hammer" role="img" aria-label="Build"></i></button></div>`;
    }).join('')}</div><button data-do="close">Close</button>`;
  };
  draw();
  c.addEventListener('click', e => {
    if (e.target.closest('[data-do]')) { c.remove(); return; }
    const b = e.target.closest('[data-work]'); if (!b || b.disabled) return;
    const line = frontOutlook(ui.st, v, ui.frontViews).line, before = new Map(line.map(t => [t, ui.st.territories[t]?.fieldWorks?.[b.dataset.work] || 0])), r = ui.s.commitImmediate(d => buildFrontWorks(d, ui.s.playerId, line, b.dataset.work));
    ui.toast(r?.ok ? r.summary : r?.reason || 'Cannot build here.', !r?.ok);
    if (r?.ok) { const dug = line.filter(t => (ui.st.territories[t]?.fieldWorks?.[b.dataset.work] || 0) > (before.get(t) || 0)); if (b.dataset.work === 'trenches' && dug.length) ui.map.showDigging(dug, before.get(dug[0]) || 0); for (const t of dug.slice(0, 5)) ui.map.playScene('dig', t); ui.playCue?.('build', ui.player().eraId); ui.refresh(); }
    draw();
  });
  ui.root.append(c);
}

/** Tap an enemy territory: the front drives for it. */
export function pickObjective(ui, v) {
  const st = ui.st, valid = new Set(Object.values(st.territories).filter(t => t.owner === v.enemy && ui.map.isExplored(t.id)).map(t => t.id));
  if (!valid.size) { ui.toast('None of that nation\'s land has been explored yet.', true); return; }
  ui.clearMapCommand(); ui.closeSheet(true);
  ui.targeting = { front: v.id, valid, stance: 'attack' };
  ui.map.highlight = valid; ui.map.dimOthers = false; ui.map.invalidate();
  ui.showBanner('OBJECTIVE: TAP ENEMY LAND', () => { ui.cancelTargeting(); showFront(ui, v.id); });
}
/** Called by the map when the objective has been tapped. */
export function setObjective(ui, frontId, tid) {
  const v = frontView(ui, frontId); if (!v) return;
  const now = editFront(ui, v, { objectiveId: tid }, false); if (!now) return;
  ui.showMapCommand('front', now.id);
  ui.toast(`Objective: ${placeOf(ui.st, tid)}.${now.stance === 'hold' || now.stance === 'fallback' ? ' Press ADVANCE to attack toward it.' : ' ' + frontForecast(ui.st, now)}`);
}

/** With a front's orders open, a tap on that enemy's land makes it the objective. True when the tap was an order. */
export function tapObjective(ui, tid) {
  const v = ui.mapCommand?.kind === 'front' && frontView(ui, ui.mapCommand.id);
  if (!v || !tid || v.closing || !frontPowers(ui.st, v.owner).objective || ui.st.territories[tid]?.owner !== v.enemy || !ui.map.isExplored(tid) || v.outlook.objectiveId === tid) return false;
  setObjective(ui, v.id, tid); return true;
}

export function frontAction(ui, action, id) {
  const v = frontView(ui, id); if (!v) { ui.clearMapCommand(); return; }
  if (action.startsWith('battle|')) { ui.openEngagementModal(action.slice(7)); return; }
  if (action.startsWith('stance:')) {
    const stance = action.slice(7); if (stance === v.stance) { ui.toast(STANCE_HELP[stance]); return; }
    editFront(ui, v, { stance }); return;
  }
  if (action === 'objective') { if (v.outlook.objectiveId) ui.chooserList('Objective: ' + placeOf(ui.st, v.outlook.objectiveId), [['new', 'Choose another'], ['clear', 'Clear the objective']], x => x === 'new' ? pickObjective(ui, v) : editFront(ui, v, { objectiveId: null })); else pickObjective(ui, v); return; }
  if (action === 'armies') { openFrontArmies(ui, v); return; }
  if (action === 'defences') { openFrontDefences(ui, v); return; }
  if (action === 'officer') { ui.chooseFrontOfficer(v.id); return; }
  if (action === 'show') { showFront(ui, v.id); return; }
  if (action === 'undo') { ui.s.cancel(v.closing); refreshFronts(ui); if (ui.mapCommand?.kind === 'front') renderFrontBar(ui); return; }
  if (action === 'disband') {
    if (v.isNew) { editFront(ui, v, { armies: [] }, false); ui.toast('Cancelled.'); return; }
    ui.s.batch(() => { for (const o of v.queued) ui.s.cancel(o); ui.order({ type: 'disband_front', frontId: v.id }); });
    refreshFronts(ui); if (ui.mapCommand?.kind === 'front') renderFrontBar(ui);
  }
}

/** Orders on an army's own page. */
export function armyFrontActions(ui, a) {
  const st = ui.st, pw = frontPowers(st, a.owner); if (!pw.any || isFleet(a) || isAirGroup(a)) return '';
  const views = refreshFronts(ui), mine = views.find(v => v.armies.includes(a.id)), word = pw.fronts ? 'FRONT' : 'TRENCH LINE';
  if (mine) return `<p class="note">Serves in <b>${esc(mine.name)}</b> · ${STANCE_LABEL[mine.stance]}.</p><div class="acts"><button class="act sm primary" data-a="front-act" data-act="show" data-id="${esc(mine.id)}">OPEN ${word}</button><button class="act sm" data-a="front-leave" data-id="${esc(a.id)}">RELEASE</button></div>`;
  return `<div class="acts"><button class="act sm" data-a="new-front" data-id="${esc(a.id)}">NEW ${word}</button>${views.slice(0, 4).map(v => `<button class="act sm" data-a="front-join" data-id="${esc(a.id)}" data-front="${esc(v.id)}">JOIN ${esc(v.name.toUpperCase())}</button>`).join('')}</div>`;
}
export function joinFront(ui, armyId, frontId) { const v = frontView(ui, frontId); if (v) editFront(ui, v, { armies: [...v.armies, armyId] }); }
/** Take an army out of its front so that it follows its own orders again. */
export function leaveFront(ui, armyId, message) { const v = (ui.frontViews || refreshFronts(ui)).find(x => x.armies.includes(armyId)); if (!v) return false; editFront(ui, v, { armies: v.armies.filter(x => x !== armyId) }, message); return v; }
export { frontOf };
