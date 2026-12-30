/**
 * War and peace on one page, and trade on its own (CEO, 29 December 2026).
 *
 * WAR & PEACE: every war with its score and the way out of it, then whom we could fight, each with one button. TRADE: the
 * routes that run and the nations that would open another. The buttons are the same orders as on a nation's own page.
 */
import { terr } from '../sim/world.js';
import { forcesFacing, warFoes } from '../sim/war_table.js';
import { diplomaticView } from '../sim/diplomacy_depth.js';
import { pairKey } from '../sim/util.js';
import { flagSvg } from './art.js';
import { warOpen, warButton } from './war_declaration.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const men = n => n >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : n >= 1000 ? (n / 1000).toFixed(n < 1e4 ? 1 : 0) + 'k' : String(Math.round(n));
const order = (o, label, cls = '') => `<button class="act sm ${cls}" data-a="order" data-o='${JSON.stringify(o)}'>${label}</button>`;
const open = id => `<button class="act sm" data-a="nation" data-c="${esc(id)}">OPEN</button>`;
const relOf = (st, a, b) => st.diplomacy?.[pairKey(a, b)] || {};
const landsOf = (st, id) => Object.values(st.territories).filter(t => t.owner === id).length;

/** How their army looks beside ours, in words. */
export function strengthWords(f) {
  if (!f.them.armies) return 'Army not seen';
  const k = f.us.men / Math.max(1, f.them.men);
  return k >= 1.5 ? 'We look stronger' : k >= .8 ? 'About even' : 'They look stronger';
}
/** Nations we know, by any means. */
export function knownNations(ui) {
  const st = ui.st, pid = ui.s.playerId, ids = new Set(Object.values(st.territories).map(t => ui.map?.knownTerritory?.(t.id)?.owner).filter(Boolean));
  for (const [key, r] of Object.entries(st.diplomacy || {})) if (key.split('|').includes(pid) && (r.status !== 'peace' || r.trade)) ids.add(key.split('|').find(x => x !== pid));
  return [...ids].filter(id => id !== pid && st.civilizations[id]?.alive);
}
export function warPeaceHtml(ui) {
  const st = ui.st, pid = ui.s.playerId, turn = st.turn, name = id => esc(st.civilizations[id].displayName);
  const foes = knownNations(ui).filter(id => relOf(st, pid, id).status === 'war'), offers = st.civilizations[pid].offers || [];
  const war = id => {
    const r = relOf(st, pid, id), f = forcesFacing(st, pid, id), us = Math.round(r.warScore?.[pid] || 0), them = Math.round(r.warScore?.[id] || 0), offer = offers.find(o => o.fromCivId === id && ['peace', 'vassal'].includes(o.kind));
    return `<div class="row wp-war"><div class="main"><b class="flag-inline">${flagSvg(st.civilizations[id], 'sm')}${name(id)}</b><i class="wd-bar" style="--us:${Math.round((us + 1) / (us + them + 2) * 100)}%" role="img" aria-label="War score ${us} to ${them}"></i><span>War score ${us} to ${them}${r.since != null ? ` · turn ${Math.max(1, turn - r.since)} of the war` : ''} · ${men(f.us.men)} soldiers against ${f.them.armies ? men(f.them.men) + ' seen' : 'an unseen army'}</span>${offer ? `<span class="wp-offer">${offer.kind === 'peace' ? 'They offer peace.' : 'They offer peace if you become their vassal.'}</span>` : ''}</div>
      <div class="acts wp-acts">${offer ? order({ type: 'accept_offer', offerId: offer.id }, 'ACCEPT', 'primary') + order({ type: 'decline_offer', offerId: offer.id }, 'DECLINE') : ''}<button class="act sm ${offer ? '' : 'primary'}" data-a="peace-conf" data-c="${esc(id)}">MAKE PEACE</button>${open(id)}</div></div>`;
  };
  const near = warFoes(st, pid).filter(f => !f.war).map(f => ({ ...f, can: warOpen(ui, f.id) }));
  const target = x => { const f = forcesFacing(st, pid, x.id); return `<div class="row"><div class="main"><b class="flag-inline">${flagSvg(st.civilizations[x.id], 'sm')}${name(x.id)}</b><span>${strengthWords(f)} · ${landsOf(st, x.id)} ${landsOf(st, x.id) === 1 ? 'land' : 'lands'}</span></div>${warButton(x.id)}</div>`; };
  const held = near.filter(x => x.can !== true), ready = near.filter(x => x.can === true);
  return `<div class="sec">YOUR WARS</div>${foes.map(war).join('') || '<p class="note">You are at war with nobody.</p>'}
    <div class="sec">START A WAR</div>${ready.map(target).join('') || '<p class="note">No neighbor can be attacked now.</p>'}
    <div class="acts">${warButton('', 'ANOTHER NATION')}</div>
    ${held.length ? `<div class="sec">ALLIES AND TRUCES</div>${held.map(x => `<div class="row"><div class="main"><b class="flag-inline">${flagSvg(st.civilizations[x.id], 'sm')}${name(x.id)}</b><span>${esc(x.can)}</span></div>${open(x.id)}</div>`).join('')}` : ''}`;
}
/** Whom we could trade with: those who would say yes first. `routes` is the page of the routes that run. */
export function tradePageHtml(ui, routes) {
  const st = ui.st, pid = ui.s.playerId;
  const list = knownNations(ui).filter(id => { const r = relOf(st, pid, id); return r.status !== 'war' && !r.trade; })
    .map(id => ({ id, o: { type: 'diplomacy', action: 'propose_trade', targetCivId: id }, op: Math.round(diplomaticView(st, id, pid).opinion) })).map(x => ({ ...x, can: ui.probe(x.o) })).filter(x => x.can === true)
    .sort((a, b) => b.op - a.op || a.id.localeCompare(b.id)).slice(0, 12);
  return routes + (list.length ? `<div class="sec">OFFER A TRADE AGREEMENT</div>${list.map(x => `<div class="row"><div class="main"><b class="flag-inline">${flagSvg(st.civilizations[x.id], 'sm')}${esc(st.civilizations[x.id].displayName)}</b><span>Opinion of you ${x.op > 0 ? '+' : ''}${x.op}</span></div>${order(x.o, 'OFFER TRADE', 'primary')}</div>`).join('')}` : '');
}
