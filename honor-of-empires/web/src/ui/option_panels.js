import { shortDuration } from '../sim/util.js';
/**
 * Panels for the choices added on 22 December 2026: spending programmes, overtime, hired companies, buying land
 * and the sea canals. Each builder takes the state, the player's id and { probe, pending } and returns HTML; the
 * buttons are ordinary data-a="order" buttons, so the game screen's own click handler sends them. A line shows only
 * once its technology is known.
 */
import { optionHelp } from './option_help.js';
import { PROGRAMMES, FUNDING, FUNDING_NAMES, OVERTIME, COMPANIES, LAND_SALE, GREAT_PROJECTS } from '../data/spending.js';
import { grossGold, programmeLevel, programmeShare, eraNameOf, overtimePrice, wonderOvertimePrice, companyOffer, canBuyLand, landPrice } from '../sim/spending.js';
import { CANAL_DECISIONS, CANAL_RULES } from '../data/canals.js';
import { canalsOnLand, canalState, canalProgress, canalHolder, canalDecisionShown, canalEffects, canalPasses } from '../sim/canals.js';
import { orderCost } from '../sim/orders.js';
import { TECH_BY_ID, UNIT_BY_ID, BUILDING_BY_ID, cityRank } from '../data/rules.js';
import { terr } from '../sim/world.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const knows = (s, id, t) => !!s.research?.[id]?.known?.includes(t);
const n = (v) => Math.round(v).toLocaleString('en-US');
const costWords = (c) => Object.entries(c || {}).filter(([, v]) => v).map(([k, v]) => `${n(v)} ${k}`).join(', ') || 'free';
const nameOf = (s, id) => s.civilizations?.[id]?.displayName ?? 'Nobody';
const queuedOrder = (pending, o) => (pending || []).find(p => Object.entries(o).every(([k, v]) => p[k] === v));
/** One order button; once ordered it turns into UNDO. */
const button = (o, label, { probe, pending }, cls = '') => {
  const q = queuedOrder(pending, o);
  if (q) return `<button class="act sm" data-a="cancel" data-id="${esc(q.orderId)}">UNDO</button>`;
  const v = probe ? probe(o) : true;
  return `<button class="act sm ${cls}" data-a="order" data-o='${esc(JSON.stringify(o))}' ${v === true ? '' : `disabled title="${esc(v)}"`}>${label}</button>`;
};
const whyNot = (o, { probe, pending }) => { if (queuedOrder(pending, o)) return ''; const v = probe ? probe(o) : true; return v === true ? '' : `<small class="why">${esc(v)}</small>`; };
const pill = (o, ctx) => queuedOrder(ctx.pending, o) ? ' <span class="pill queued">ORDERED</span>' : '';

/* ---------- the treasury ---------- */
export function spendingPanelHtml(state, civId, ctx = {}) {
  const civ = state.civilizations[civId]; if (!civ) return '';
  const gross = grossGold(state, civId), share = programmeShare(civ);
  const open = PROGRAMMES.filter(p => knows(state, civId, p.requires)), later = PROGRAMMES.filter(p => !open.includes(p));
  let h = `<div class="sec">SPENDING PROGRAMS</div><p class="note">${open.length
    ? `A yearly budget for each, paid from income. ${share ? `Now ${Math.round(share * 100)}% of income, ${n(gross * share)} gold a turn.` : 'None is funded.'}`
    : 'Yearly budgets that turn gold into order, health, friends and trained soldiers.'}${later.length ? ` ${open.length ? 'More open' : 'They open'} with ${esc(later.map(p => TECH_BY_ID[p.requires]?.name ?? p.requires).slice(0, 3).join(', '))}.` : ''}</p>`;
  for (const p of open) {
    const level = programmeLevel(civ, p.id), title = eraNameOf(p.names, state, civId);
    const queued = (ctx.pending || []).findLast(o => o.civId === civId && o.type === 'set_programme' && o.programmeId === p.id);
    const words = FUNDING.map((f, i) => `${FUNDING_NAMES[i].toUpperCase()}${i ? ` · ${n(gross * f)} gold` : ''}`);
    const control = (queued ? `<button class="act sm slide-undo" data-a="cancel" data-id="${esc(queued.orderId)}">UNDO</button>` : '') + `<input type="range" min="0" max="${FUNDING.length - 1}" step="1" value="${queued ? queued.level : level}" aria-label="${esc(title)} budget" data-programme="${p.id}" data-slide-text='${esc(JSON.stringify(words))}'>`;
    h += `<div class="row slide-row"><div class="main"><b>${esc(title.toUpperCase())} · ${queued ? `${FUNDING_NAMES[level].toUpperCase()} → ` : ''}<output>${esc(words[queued ? queued.level : level])}</output></b><span>${esc(level ? p.line(p.levels[level]) : `Modest: ${p.line(p.levels[1])}`)}</span></div>${control}${optionHelp(title, p.name + '.', ...FUNDING_NAMES.slice(1).map((f, i) => `${f} (${Math.round(FUNDING[i + 1] * 100)}% of income): ${p.line(p.levels[i + 1])}`), 'If the treasury runs dry, all programs close before any soldier goes unpaid.')}</div>`;
  }
  if (knows(state, civId, COMPANIES.requires)) {
    const offer = companyOffer(state, civId), o = { type: 'hire_company' };
    if (offer) h += `<div class="sec">SOLDIERS FOR HIRE</div><div class="row"><div class="main"><b>${esc(offer.name.toUpperCase())}${pill(o, ctx)}</b><span>${offer.count}× ${esc(UNIT_BY_ID[offer.unitId]?.name)}, already seasoned (rank ${COMPANIES.rank}). They gather at your capital.</span><span class="cost">${n(offer.price)} gold, no manpower</span>${whyNot(o, ctx)}</div>${button(o, 'HIRE', ctx, 'primary')}${optionHelp(offer.name, 'Soldiers for gold. They need no manpower and no special resources from you.', `One company every ${shortDuration(state, COMPANIES.cooldown)} turns.`, 'You then pay them every turn, like your own soldiers.')}</div>`;
  }
  return h;
}

const workName = (it) => it.kind === 'building' ? BUILDING_BY_ID[it.id]?.name : it.kind === 'unit' ? `${it.count}× ${UNIT_BY_ID[it.id]?.name}` : it.kind === 'road' ? 'Road' : it.kind === 'rail' ? 'Railway' : `Growth to ${cityRank(it.level, globalThis.window?.__ui?.player?.()?.eraId)}`;
/** Overtime for the first work in a city's queue. */
export function overtimeRowHtml(state, civId, tid, ctx = {}, place = '') {
  const it = state.production?.[tid]?.queue?.[0], price = overtimePrice(state, tid);
  if (!it || price == null || !knows(state, civId, OVERTIME.requires)) return '';
  const o = { type: 'rush_work', territoryId: tid, qid: it.qid };
  return `<div class="row"><div class="main"><b>OVERTIME · ${esc(workName(it).toUpperCase())}${pill(o, ctx)}</b><span>${place ? `${esc(place)}. ` : ''}Finished with the next turn.</span><span class="cost">${n(price)} gold</span>${whyNot(o, ctx)}</div>${button(o, 'HURRY', ctx)}${optionHelp('Overtime', 'Pay the workers to go on day and night. The first work in the queue is finished with the next turn.', 'The more is left to build, the more it costs.')}</div>`;
}
/** One more turn of work on a wonder. */
export function wonderOvertimeHtml(state, civId, wonderId, ctx = {}) {
  if (!knows(state, civId, OVERTIME.requires)) return '';
  const mine = (state.wonders?.inProgress?.[wonderId] || []).some(x => x.civId === civId), price = mine && wonderOvertimePrice(state, civId, wonderId);
  if (!price) return '';
  const o = { type: 'rush_wonder', wonderId };
  return `<span class="cost">Overtime: one turn sooner for ${n(price)} gold${pill(o, ctx)}</span></div>${button(o, 'HURRY', ctx)}`;
}

/** The ledger's SPENDING page: everything a full treasury can buy, in one place. */
export function spendingPageHtml(state, civId, ctx = {}) {
  const fold=(id,title,html)=>'<details class="rc03-expand" data-rc03-expand="spending-'+id+'"><summary>'+title+'</summary><div class="rc03-expand-body">'+html+'</div></details>';
  let h = fold('programmes','Spending programs &amp; hiring',spendingPanelHtml(state,civId,ctx));
  const gold = state.resources?.[civId]?.gold || 0, built = state.lawsAndDecisions?.[civId]?.projects || [];
  if (knows(state, civId, OVERTIME.requires)) {
    const work = Object.values(state.territories).filter(t => t.owner === civId && overtimePrice(state, t.id) != null).map(t => t.id).sort((a, b) => overtimePrice(state, a) - overtimePrice(state, b));
    h += fold('works','Works in progress',work.length?work.map(tid=>overtimeRowHtml(state,civId,tid,ctx,state.cities?.[tid]?.name??terr(tid).name)).join(''):'<p class="note">Nothing is being built or trained.</p>');
  }
  const works = GREAT_PROJECTS.filter(p => knows(state, civId, p.requires) && !built.includes(p.id)).reverse();
  if (works.length) h += fold('projects','Great projects',works.map(p => { const o = { type: 'decision', decisionId: p.id }; return `<div class="row"><div class="main"><b>${esc(p.name.toUpperCase())}${pill(o, ctx)}</b><span>${esc(p.text)}</span><span class="cost">${costWords(orderCost(state, { ...o, civId }))}</span>${whyNot(o, ctx)}</div>${button(o, '<i class="hammer" role="img" aria-label="Build"></i>', ctx)}</div>`; }).join(''));
  if (knows(state, civId, LAND_SALE.requires)) {
    const sale = Object.values(state.territories).filter(t => t.owner && t.owner !== civId && canBuyLand(state, civId, t.id) === true).map(t => t.id).sort((a, b) => landPrice(state, civId, a) - landPrice(state, civId, b));
    h += fold('land','Provinces for sale',saleHelp()+(sale.length?sale.map(tid=>saleRow(state,civId,tid,ctx,true)).join(''):'<p class="note">No neighbor would sell a province now.</p>'));
  }
  return `<p class="note">Treasury: <b>${n(gold)} gold</b>.</p>` + h;
}

/* ---------- buying land ---------- */
const saleRow = (state, civId, tid, ctx, seller = false) => {
  const o = { type: 'diplomacy', action: 'buy_land', targetCivId: state.territories[tid].owner, territoryId: tid };
  return `<div class="row"><div class="main"><b>${esc((state.cities?.[tid]?.name ?? terr(tid).name).toUpperCase())}${pill(o, ctx)}</b><span>${seller ? `${esc(nameOf(state, state.territories[tid].owner))}. ` : ''}${esc(terr(tid).terrain[0].toUpperCase() + terr(tid).terrain.slice(1))}${terr(tid).coastal ? ', coastal' : ''} · joins you ${LAND_SALE.integration}% integrated</span><span class="cost">${n(landPrice(state, civId, tid))} gold</span>${whyNot(o, ctx)}</div>${button(o, 'BUY', ctx)}</div>`;
};
const saleHelp = () => optionHelp('Buying land', 'A nation at peace with you may sell a border province. The price is decades of its income: more for a homeland, less between friends.', `Never a capital or a great city. A province with a World Wonder needs no shared border, but costs ${LAND_SALE.wonderMarkup} times as much and is sold only to a friend (opinion ${LAND_SALE.wonderOpinion}). They must hold at least ${LAND_SALE.minSellerLands} provinces and think no worse of you than ${LAND_SALE.minOpinion}.`, `One purchase every ${LAND_SALE.buyerCooldown} turns.`);
/** Provinces this nation would sell to the player. */
export function landSaleHtml(state, civId, sellerId, ctx = {}) {
  if (!knows(state, civId, LAND_SALE.requires) || state.civilizations[sellerId]?.isTribe) return '';
  const border = Object.values(state.territories).filter(t => t.owner === sellerId && (terr(t.id).adj.some(x => state.territories[x]?.owner === civId) || Object.values(state.wonders?.built || {}).some(w => w.territoryId === t.id)));
  if (!border.length) return '';
  const sale = border.filter(t => canBuyLand(state, civId, t.id) === true).map(t => t.id).sort((a, b) => landPrice(state, civId, a) - landPrice(state, civId, b)).slice(0, 6);
  const why = sale.length ? '' : canBuyLand(state, civId, border.find(t => state.civilizations[sellerId].capitalId !== t.id)?.id ?? border[0].id);
  return `<div class="sec">PROVINCES FOR SALE ${saleHelp()}</div>` + (sale.length ? sale.map(tid => saleRow(state, civId, tid, ctx)).join('') : `<p class="note">Nothing for sale now. ${esc(why)}.</p>`);
}
/** The same offer on the page of a foreign province. */
export function provinceSaleHtml(state, civId, tid, ctx = {}) {
  if (!knows(state, civId, LAND_SALE.requires) || canBuyLand(state, civId, tid) !== true) return '';
  return `<div class="sec">FOR SALE ${saleHelp()}</div>` + saleRow(state, civId, tid, ctx);
}

/* ---------- canals ---------- */
const passText = (s, c, o) => o.policy === 'friends' ? `Only the holder and its friends may pass: allies, trade partners and nations it likes (${CANAL_RULES.friendOpinion} or better).` : 'Open to every flag, except nations at war with its holder.';
/** The canal on this land: what it is, how far the digging is, who may pass, and the decision that starts it. */
export function canalPanelHtml(state, civId, tid, ctx = {}) {
  let h = '';
  for (const c of canalsOnLand(tid)) {
    const st = canalState(state, c.id), holder = canalHolder(state, c);
    if (st === 'none') {
      const d = CANAL_DECISIONS.find(x => x.canal === c.id && canalDecisionShown(state, civId, x));
      if (!d || !knows(state, civId, c.requires)) continue;
      const o = { type: 'decision', decisionId: d.id };
      h += `<div class="sec">${esc(c.name.toUpperCase())}</div><div class="row"><div class="main"><b>${esc(d.name.toUpperCase())}${pill(o, ctx)}</b><span>${esc(d.text)}</span><span class="cost">${costWords(orderCost(state, { ...o, civId }))}</span>${whyNot(o, ctx)}</div>${button(o, 'PROCLAIM', ctx, 'primary')}</div>`;
      continue;
    }
    if (st === 'works') {
      const w = state.canals.works[c.id], p = canalProgress(state, c.id);
      h += `<div class="sec">${esc(c.name.toUpperCase())} · BEING DUG</div><div class="row"><div class="main"><b>${Math.round(p.share * 100)}% DONE</b><div class="bar"><i style="width:${Math.round(p.share * 100)}%"></i></div><span>About ${p.turnsLeft} more turn${p.turnsLeft === 1 ? '' : 's'}. Built by ${esc(nameOf(state, w.builderId))}${w.partnerId ? ` with money from ${esc(nameOf(state, w.partnerId))}` : ''}. The work rests while the land is under siege.</span></div></div>`;
      continue;
    }
    const o = state.canals.open[c.id], mine = holder === civId, tolls = canalEffects(state, civId), may = canalPasses(state, civId, c);
    h += `<div class="sec">${esc(c.name.toUpperCase())} · OPEN SINCE ${o.year < 0 ? `${-o.year} BC` : o.year}</div><p class="note">Ships sail straight between ${esc(c.seas)}. ${passText(state, c, o)}${mine ? '' : may ? ' <b>Your ships may pass.</b>' : ' <span class="why">Your ships are turned away.</span>'}${tolls.tradePct ? ` Tolls bring you +${tolls.tradePct}% trade and +${tolls.influence} influence a year.` : ''}</p>`;
    if (mine) {
      const next = o.policy === 'open' ? 'friends' : 'open', q = { type: 'canal_passage', canalId: c.id, policy: next };
      h += `<div class="row"><div class="main"><b>${next === 'open' ? 'OPEN IT TO EVERY FLAG' : 'KEEP IT FOR FRIENDS'}${pill(q, ctx)}</b><span>${next === 'open' ? 'Full tolls. Only your enemies are turned away.' : `Half tolls, +${CANAL_RULES.friendsNaval}% naval strength.`}</span><span class="cost">${costWords(orderCost(state, { ...q, civId }))}</span>${whyNot(q, ctx)}</div>${button(q, 'DECIDE', ctx)}</div>`;
    }
  }
  return h;
}
