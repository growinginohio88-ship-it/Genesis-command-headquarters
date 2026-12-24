/**
 * The seat of power (CEO, 24 December 2026): who rules, how firmly, and what can be done about it, on one picture.
 * Left the ruler, in the middle the one thing this order of state lives on, right what the ruler can do today.
 * The court (sim/succession.js) opens over the map as a sequence of cards: people first, then what they promise.
 */
import { GOVERNMENTS, GOVERNMENT_BY_ID, ERA_BY_ID, TECH_BY_ID, INFLUENCE_COSTS } from '../data/rules.js';
import { govSystemOf, LEADER_TRAIT_BY_ID, PARTY_BY_ID, DIRECTIVES, METER_OF, METER_LABEL, METER_HIGH, METER_LOW, MOOD, ACTION_COOLDOWN } from '../sim/governance.js';
import { courtView, resolveCourt, callCourt, openCourt, choiceFacts, effectFacts, courtKind, legacyOf, COURTS, CALL, moodOfChange } from '../sim/succession.js';
import { knows } from '../sim/effects.js';
import { orderCost } from '../sim/orders.js';
import { pushNews } from '../sim/world.js';
import { phase102Banner } from './phase102_art.js';
import { portraitArt, artUrl } from './art.js';
import { emblem, engraved } from './emblems.js';
import { slip, figures, changes } from './action_show.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const chips = list => `<span class="gh-chips">${list.map(f => `<em class="${f.good ? 'up' : 'down'}">${esc(f.text)}</em>`).join('')}</span>`;
const GOV_ICON = { clan: 'fire', dynasty: 'crown', democracy: 'ballot', regime: 'standard', galactic: 'globe' }, METER_ICON = { clan: 'hands', dynasty: 'crown', democracy: 'people', regime: 'standard', galactic: 'globe' }, PARTY_ICON = { reformers: 'scroll', hawks: 'swords', merchants: 'coins' };
/** A face for everyone: great people have their own, heirs and nominees get one from the same painters. */
export function faceOf(st, pid, p) {
  const civ = st.civilizations[pid], gp = p?.gpId && st.greatPeople[p.gpId]; if (gp) return portraitArt(gp, civ);
  const role = { conqueror: 'conqueror', defender: 'defender', builder: 'builder', scholar: 'scholar', merchant: 'merchant', reformer: 'visionary', diplomat: 'diplomat', just: 'administrator' }[p?.traitId] || 'administrator';
  try { return portraitArt({ id: 'face-' + p.id, name: p.name, portraitName: p.name, civId: pid, cultureId: civ.cultureId, portraitEra: civ.eraId, trait: role, tier: 2, alive: true }, civ); } catch { return portraitArt(null, civ); }
}
const SHORT_NAME = { tribal_council: 'Clan Council', democratic_republic: 'Parliamentary Republic', republic: 'Merchant Republic', planetary_hegemony: 'Planetary Hegemony', synth_collective: 'Neural Consensus', corporate_directorate: 'Corporate Directorate', vanguard_state: 'Vanguard State', theocracy: 'Theocracy' };
export const govName = id => SHORT_NAME[id] || GOVERNMENT_BY_ID[id]?.name.split(' / ')[0] || 'Government';

/* ---------- the hall ---------- */
function dial(value, icon, era) {
  const a = -Math.PI * (1 - value / 100), R = 78, arc = (from, to) => { const p = v => { const t = -Math.PI * (1 - v / 100); return `${(100 + Math.cos(t) * R).toFixed(1)} ${(92 + Math.sin(t) * R).toFixed(1)}`; }; return `M${p(from)}A${R} ${R} 0 0 1 ${p(to)}`; };
  return `<svg class="gh-dial" viewBox="0 0 200 104" role="img" aria-label="${value} of 100"><path d="${arc(0, 100)}" stroke="#0003" stroke-width="19" fill="none"/><path d="${arc(1, 39)}" stroke="#b5392a" stroke-width="13" fill="none"/><path d="${arc(41, 79)}" stroke="#cf9a33" stroke-width="13" fill="none"/><path d="${arc(81, 99)}" stroke="#3f9a4c" stroke-width="13" fill="none"/><path d="M${100 + Math.cos(a) * 62} ${92 + Math.sin(a) * 62}L${100 + Math.cos(a + 1.5) * 6} ${92 + Math.sin(a + 1.5) * 6}L${100 + Math.cos(a - 1.5) * 6} ${92 + Math.sin(a - 1.5) * 6}Z" fill="#2a1a0c" stroke="#f6dfa8" stroke-width="1.500"/><circle cx="100" cy="92" r="8" fill="#6a4a20" stroke="#f6dfa8" stroke-width="2"/></svg>`;
}
export function governmentHallHtml(ui) {
  const st = ui.st, pid = ui.s.playerId, civ = ui.player(), era = civ.eraId, sys = govSystemOf(civ), g = st.governance?.[pid], gov = GOVERNMENT_BY_ID[civ.government];
  if (ui.govPick) return galleryHtml(ui);
  const head = `<header class="gh-head" style="--gh-art:url('${artUrl(phase102Banner('council', era, civ.government))}')">${engraved(GOV_ICON[sys], era)}<div><b>${esc(govName(civ.government))}</b>${chips(effectFacts(gov?.effects))}</div><button class="act primary" data-a="gov-pick">CHANGE GOVERNMENT</button></header>`;
  if (!g || g.court || !g.ruler) return `<div class="gh">${head}<section class="gh-empty">${engraved('crown', era)}<b>${g?.court ? 'The seat is empty' : 'Nobody rules yet'}</b><button class="act primary" data-a="gov-court">${g?.court?.kind === 'upheaval' ? 'HEAR THE NEWS' : 'CHOOSE A LEADER'}</button></section></div>`;
  const r = g.ruler, T = LEADER_TRAIT_BY_ID[r.traitId], meter = METER_OF[sys], v = g[meter] ?? 70, M = MOOD[sys], seat = COURTS[courtKind(civ)]?.seat || 'Ruler', res = st.resources[pid] || {}, turn = st.turn;
  const wait = id => { const cd = ACTION_COOLDOWN[id], last = g.cooldowns?.[id]; return cd && last != null ? Math.max(0, last + cd - turn) : 0; };
  const tile = (id, icon, name, cost, good, more = '', on = false) => { const w = wait(id), lack = Object.entries(cost).find(([k, n]) => (res[k] || 0) < n), why = w ? `Again in ${w} turns` : lack ? `Needs ${lack[1]} ${lack[0]}` : ''; return `<button class="act gh-act" ${id === 'call' ? 'data-a="gov-call"' : `data-a="gov-act" data-gact="${id}" ${more}`} aria-pressed="${on}" ${why || on ? `disabled title="${esc(why)}"` : ''}>${engraved(icon, era)}<b>${esc(name)}</b><small>${why ? esc(why) : on ? 'In force' : [...Object.entries(cost).map(([k, n]) => `<em class="down">−${n} ${k}</em>`), good ? `<em class="up">${esc(good)}</em>` : ''].join(' ')}</small></button>`; };
  const scale = (ERA_BY_ID[era]?.index ?? 0) + 1, C = CALL[sys], call = (() => { const w = Math.max(0, (g.cooldowns?.call_court ?? -99) + 10 - turn); const lack = (res.influence || 0) < C.influence; return `<button class="act gh-act" data-a="gov-call" ${w || lack ? 'disabled' : ''}>${engraved(C.icon, era)}<b>${esc(C.name)}</b><small>${w ? `Again in ${w} turns` : `<em class="down">−${C.influence} influence</em>`}</small></button>`; })();
  const acts = sys === 'clan' ? tile('clan_assembly', 'speech', 'Hold the moot', { influence: 10 }, '+15 unity') + tile('gift_giving', 'coins', 'Give rings', { gold: 25 * scale }, '+12 unity') + tile('war_feast', 'swords', 'War feast', { food: 30 * scale }, '+10% attack') + call
    : sys === 'dynasty' ? tile('royal_tournament', 'shield', civ.government === 'theocracy' ? 'Holy festival' : 'Tournament', { gold: 50 }, '+10 legitimacy') + tile('royal_match', 'hands', 'Royal match', { influence: 12 }, '+1 heir') + tile('adopt_gp', 'medal', 'Adopt an heir', { influence: 15 }, 'A great name') + call
    : sys === 'democracy' ? tile('public_rally', 'people', 'Public works', { gold: 60 }, '+8 approval') + tile('campaign_speech', 'speech', 'Speech', { gold: 40, influence: 5 }, '+12% next vote') + tile('sell_bonds', 'coins', 'War bonds', {}, `+${60 * scale} gold`) + call
    : tile('five_year_plan', 'hammer', 'Industry plan', { influence: 10 }, '+30% build', 'data-plan="industry"') + tile('five_year_plan', 'wheat', 'Harvest plan', { influence: 10 }, '+25% food', 'data-plan="harvest"') + tile('party_purge', 'swords', 'Purge', { influence: 10 }, '+15 loyalty') + call;
  const direct = sys === 'regime' || sys === 'galactic' ? `<div class="gh-dirs">${DIRECTIVES.map(d => `<button class="act" data-a="gov-act" data-gact="set_directive" data-dir="${d.id}" aria-pressed="${g.directiveId === d.id}" ${g.directiveId === d.id ? 'disabled' : ''}>${engraved({ expansion: 'swords', prosperity: 'coins', science: 'lens' }[d.id], era)}<span>${esc(d.name.split(' ').at(-1))}</span></button>`).join('')}</div>` : '';
  const heirs = sys === 'dynasty' ? `<div class="gh-heirs">${(g.heirs || []).slice(0, 4).map(h => `<button data-a="gov-act" data-gact="designate_heir" data-heir="${esc(h.id)}" aria-pressed="${g.designatedHeirId === h.id}" title="${esc(`${h.name}, ${h.age}. ${LEADER_TRAIT_BY_ID[h.traitId]?.name || ''}`)}"><img src="${faceOf(st, pid, h)}" alt=""><span>${esc(h.name.split(' ')[0])}</span></button>`).join('')}</div>` : '';
  const party = sys === 'democracy' ? PARTY_BY_ID[g.partyId] : null, left = sys === 'democracy' ? Math.max(0, (g.nextElectionTurn || 0) - turn) : 0;
  const term = sys === 'democracy' ? `<div class="gh-term"><span>${engraved('ballot', era)}</span>${Array.from({ length: 8 }, (_, i) => `<i class="${i < 8 - left ? 'on' : ''}"></i>`).join('')}<b>${left ? `Vote in ${left}` : 'Vote now'}</b></div>` : '';
  const moods = [M.won && ['castle', 'Land won', M.won], M.lost && ['castle', 'Land lost', M.lost], M.war && ['swords', 'At war', M.war], M.peace && ['dove', 'At peace', M.peace], ['scales', 'Stable realm', (civ.stability ?? 60) >= 60 ? 1 : -1]].filter(Boolean);
  return `<div class="gh">${head}
    <section class="gh-ruler"><img src="${faceOf(st, pid, r)}" alt=""><b>${esc(r.name)}</b><small>${esc(seat)} · ${r.age}</small><span class="gh-trait">${esc(T?.name || '')}</span>${chips(effectFacts(T?.effects))}${party ? `<span class="gh-party">${engraved(PARTY_ICON[party.id], era)}${esc(party.name)}</span>${chips(effectFacts(party.effects))}` : ''}</section>
    <section class="gh-meter"><h4>${engraved(METER_ICON[sys], era)}${esc(METER_LABEL[meter])}</h4>${dial(v, METER_ICON[sys], era)}<b class="gh-value ${v >= 80 ? 'up' : v < 40 ? 'down' : ''}">${v}${g.moved ? `<em class="${g.moved > 0 ? 'up' : 'down'}">${g.moved > 0 ? '▲' : '▼'}${Math.abs(g.moved)}</em>` : ''}</b><div class="gh-now">${v >= 80 ? chips(effectFacts(METER_HIGH[meter])) : v < 40 ? chips(effectFacts(METER_LOW[meter])) : `<small>At 80: ${effectFacts(METER_HIGH[meter]).map(f => f.text).join(', ')}</small>`}</div>
      <div class="gh-moods">${moods.map(([ic, name, n]) => `<span>${engraved(ic, era)}${esc(name)}<em class="${n > 0 ? 'up' : 'down'}">${n > 0 ? '▲' : '▼'}</em></span>`).join('')}</div>${term}${heirs}${direct}</section>
    <section class="gh-acts">${acts}</section></div>`;
}
/** Every order of state as a card: what it gives, what it takes, and how the old one would answer. */
function galleryHtml(ui) {
  const st = ui.st, pid = ui.s.playerId, civ = ui.player(), era = civ.eraId, founding = st.turn === 0 && !civ.foundingGovernmentChosen, now = ERA_BY_ID[era].index;
  const all = GOVERNMENTS.filter(g => g.id === civ.government || !g.eras || g.eras.includes(era)), open = g => !g.requires || knows(st, pid, g.requires) || (civ.unlockedGovs || []).includes(g.id) || founding;
  const cost = g => founding ? 0 : orderCost(st, { type: 'set_government', civId: pid, govId: g.id }).influence || 0;
  const card = g => { const cur = g.id === civ.government, ok = open(g), why = cur ? '' : ok ? ui.probe({ type: 'set_government', govId: g.id }) : `Needs ${TECH_BY_ID[g.requires]?.name}`, mood = !founding && !cur ? moodOfChange(st, pid, civ.government, g.id, true) : ''; return `<article class="gg-card ${cur ? 'now' : ''} ${ok ? '' : 'shut'}"><header style="--gh-art:url('${artUrl(phase102Banner('council', era, g.id))}')">${engraved(ok ? GOV_ICON[govSystemOf({ government: g.id })] : 'lock', era)}<b>${esc(govName(g.id))}</b></header>${chips(effectFacts(g.effects))}<footer>${cur ? '<span class="gg-cur">In power</span>' : `${mood && ok ? `<span class="gg-mood ${mood}" title="How the old order would answer"><i></i>${{ calm: 'Welcomed', unrest: 'Unrest', rising: 'Rising likely' }[mood]}</span>` : ''}<button class="act primary" data-a="gov-adopt" data-gov="${g.id}" ${why === true ? '' : `disabled title="${esc(why)}"`}>${why === true ? founding ? 'ADOPT' : `ADOPT · ${cost(g)}` : esc(String(why).length > 26 ? 'NOT YET' : why)}</button>`}</footer></article>`; };
  return `<div class="gg"><div class="gg-bar"><button class="act" data-a="gov-pick">BACK</button><span>${founding ? 'Your first government is free.' : 'A new order costs influence, and the old one may object.'}</span></div><div class="gg-list">${all.sort((a, b) => (b.id === civ.government) - (a.id === civ.government) || open(b) - open(a)).map(card).join('')}</div></div>`;
}
export function onGovernmentClick(ui, b) {
  const a = b.dataset.a;
  if (a === 'gov-pick') { ui.govPick = !ui.govPick; ui.renderSheet(); return true; }
  if (a === 'gov-court') { if (!courtView(ui.st, ui.s.playerId)) { ui.s.commitImmediate(d => { openCourt(d, ui.s.playerId, 'founding'); return { ok: true }; }); ui.refresh(); } showCourt(ui); return true; }
  if (a === 'gov-call') { const r = ui.s.commitImmediate(d => callCourt(d, ui.s.playerId)); if (!r.ok) ui.toast(r.reason, true); else { ui.refresh(); showCourt(ui); } return true; }
  if (a === 'gov-adopt') { ui.govPick = false; const r = ui.order({ type: 'set_government', govId: b.dataset.gov }); if (r.accepted) { ui.refresh(); showCourt(ui); } return true; }
  return false;
}

/* ---------- the court ---------- */
const FROM = { great: 'Great person', blood: 'Of the blood', nominee: 'Nominee' };
export function showCourt(ui, done = null) {
  const st = ui.st, pid = ui.s.playerId, v = courtView(st, pid); if (!v) { done?.(); return false; } if (ui.root.querySelector('.court')) return true;
  ui.setPlay(0); ui.playCue('decree', ui.player().eraId);
  const m = document.createElement('div'); m.className = 'modal court'; m.dataset.era = ui.player().eraId; ui.root.append(m); const before = figures(st, pid);
  const draw = () => {
    const s = ui.st, q = courtView(s, pid), civ = s.civilizations[pid], era = civ.eraId; if (!q) { close(); return; }
    const person = p => `<button class="ct-card person" data-court="${esc(p.id)}"><img src="${faceOf(s, pid, p)}" alt=""><span class="ct-from">${p.from === 'great' ? engraved('medal', era) : p.from === 'blood' ? engraved('crown', era) : ''}${p.incumbent ? 'In office' : FROM[p.from] || ''}</span><b>${esc(p.name)}</b><small>${esc(LEADER_TRAIT_BY_ID[p.traitId]?.name || '')}</small>${chips(effectFacts(LEADER_TRAIT_BY_ID[p.traitId]?.effects))}${q.kind === 'election' ? `<span class="ct-party">${engraved(PARTY_ICON[p.party], era)}${esc(legacyOf(s, p).facts.join(' · '))}</span><span class="ct-poll"><i style="--w:${q.polls[p.id]}%"></i><b>${q.polls[p.id]}%</b></span>` : ''}</button>`;
    const way = w => `<button class="ct-card way ${w.side ? 'side-' + w.side : ''}" data-court="${esc(w.id)}" ${w.locked ? 'disabled' : ''}>${engraved(w.icon, era)}<b>${esc(w.label)}</b><small>${esc(w.locked || w.text)}</small>${chips(choiceFacts(w, q.meter))}</button>`;
    const count = q.votes || (q.people2 && q.polls), votes = count ? `<div class="ct-votes">${s.governance[pid].court.people.filter(p => count[p.id] != null).sort((a, b) => count[b.id] - count[a.id]).map(p => `<div class="${p.id === q.picked.id ? 'ours' : ''}"><img src="${faceOf(s, pid, p)}" alt=""><span>${esc(p.name)}</span><i style="--w:${count[p.id] * 1.6}%"></i><b>${count[p.id]}%</b></div>`).join('')}</div>` : '';
    m.innerHTML = `<div class="ct" style="--ct-art:url('${artUrl(phase102Banner('council', era, q.government))}')"><header><h2>${esc(q.title)}</h2><p>${esc(q.text)}</p></header>${votes}${q.ask ? `<h3>${esc(q.ask)}</h3>` : ''}<div class="ct-cards" data-n="${(q.people || q.choices).length}">${q.people ? q.people.map(person).join('') : q.choices.map(way).join('')}</div></div>`;
  };
  const close = () => { m.remove(); done?.(); };
  m.addEventListener('click', e => {
    const b = e.target.closest('[data-court]'); if (!b || b.disabled) return; let r;
    const c = ui.s.commitImmediate(d => (r = resolveCourt(d, pid, b.dataset.court, n => pushNews(d, n)))); if (!r?.ok || c?.ok === false) { ui.toast(r?.reason || c?.reason || 'Not possible now.', true); return; }
    ui.playCue(r.done ? 'triumph' : 'decree', ui.player().eraId);
    if (courtView(ui.st, pid)) { draw(); return; }
    m.remove(); const after = figures(ui.st, pid), cap = ui.player().capitalId; ui.refresh(); ui.map.playScene('decree', cap); const t = Object.values(ui.st.territories).find(x => x.revolt?.rising && x.revolt.since === ui.st.turn && x.owner === pid); if (t && r.summary.includes('rising') || t && /palace/.test(r.summary)) { ui.map.playScene('war', cap, { to: t.id, delay: .6 }); if (ui.panel) ui.closeSheet(true); ui.map.watch(t.id); }
    slip(ui, { icon: t ? 'fire' : 'crown', head: ui.player().displayName.toUpperCase(), line: r.summary, chips: changes(before, after) }); done?.();
  });
  draw(); return true;
}

/* ---------- the events of an age, in the same manner ---------- */
export function eventFacts(c) {
  if (!c) return ''; const i = c.instant || {}, w = { gold: i.gold, food: i.food, influence: i.influence, mod: c.mod }, list = choiceFacts(w); if (i.stone) list.push({ text: `${i.stone > 0 ? '+' : '−'}${Math.abs(i.stone)} stone`, good: i.stone > 0 }); if (i.stability) list.push({ text: `${i.stability > 0 ? '+' : '−'}${Math.abs(i.stability)} stability`, good: i.stability > 0 });
  if (c.grantTech) list.push({ text: TECH_BY_ID[c.grantTech]?.name || 'New knowledge', good: true }); if (c.recruitTrack) list.push({ text: 'A great person joins you', good: true }); if (c.government) list.push({ text: govName(c.government), good: true }); if (c.diplomacy?.alliance) list.push({ text: 'Alliance', good: true });
  return list.length ? chips(list.slice(0, 5)) : '';
}
export function eventIcon(c) { const i = c?.instant || {}, e = c?.mod?.effects || {}; return c?.government ? 'crown' : c?.diplomacy ? 'hands' : c?.grantTech || e.researchPct > 0 ? 'lens' : c?.recruitTrack ? 'medal' : e.attackPct > 0 || e.manpowerPct > 0 ? 'swords' : e.defensePct > 0 ? 'hold' : e.tradePct > 0 ? 'ship' : i.gold > 0 || e.goldPct > 0 ? 'coins' : i.food > 0 || e.foodPct > 0 ? 'wheat' : i.influence > 0 ? 'speech' : i.stability > 0 || e.stability > 0 ? 'scales' : e.buildSpeed > 0 ? 'hammer' : i.gold < 0 ? 'chest' : 'scroll'; }
