import { corruptionOf,corruptionEffects,corruptionScandal,corruptionPressure,corruptionRisk } from '../sim/corruption.js';
import { civMods } from '../sim/effects.js';
/**
 * Statecraft panels (Claude, R02–R07 refinement, 5 Dec 2026).
 *
 * Self-contained HTML builders for the new statecraft systems. They use the same row / button / data-a="order"
 * conventions as ui/game_ui.js, so the existing click handler dispatches their orders unchanged.
 * Central UI wiring (which tab shows which panel) belongs to the UI owner: each builder takes the state, the
 * player's civ id and a `probe(order)` function (GameUI.probe) and returns a string.
 */
import { optionHelp } from './option_help.js';
import { TRAIT_BY_ID } from '../data/cultures.js';
import { GP_BALANCE } from '../data/great_people.js';
import { COUNCIL_SEATS } from '../data/council.js';
import { isSeatUnlocked } from '../sim/council.js';
import { councilDefFor, councilNameFor, councilSeatTitle, unlockedGovernmentSeats, governmentSeats } from '../sim/government_councils.js';
import { lawCapacity, canEnactLaw, lawsByCategory, decisionsByCategory } from '../sim/laws.js';
import { listCandidates, postsOf, talentSources, poolTarget, careerRankTitle, careerProgress, recruitCost, activePeopleCap } from '../sim/great_people.js';
import { stabilityBreakdown, unrestLoss, restlessnessCauses, rebelStrength, canSecede, COUNTERS } from '../sim/administration.js';
import { UNREST, REBELS, SEPARATISTS, TAX } from '../data/administration.js';
import { terr } from '../sim/world.js';
import { treasurySummary, loanLimit, canSetTax, canSetExemption } from '../sim/taxation.js';
import { EXEMPTIONS, LOANS, INFLATION, TAX_KINDS } from '../data/taxation.js';
import { realmYield } from '../sim/effects.js';
import { civPace } from '../sim/util.js';
import { orderCost } from '../sim/orders.js';
import { clergyLadder, isMissionaryFaith, institutionKindFor, faithHeadOf, headTitle, headedFaiths, missionTargetOk, religiousUnity } from '../sim/religion.js';
import { faithShares } from '../sim/faith_shares.js';
import { FAITH_HEADS, INSTITUTIONS, REL_ACTIONS } from '../data/religion_r07.js';
import { FAITH_BY_ID } from '../data/faiths.js';
import { opinionOf, opinionReasons, opinionContext } from '../sim/opinion.js';
import { claimsOf, canForgeClaim, forgeCost, claimKindName } from '../sim/claims.js';
import { availableWarGoals, goalName, goalHeld, warGoalOf } from '../sim/war_goals.js';
import { WAR_GOALS, CLAIMS, DIPLOMACY_COUNTERS } from '../data/diplomacy.js';
import { pairKey } from '../sim/util.js';
import { COVERT_OPS, covertOpReady, covertOdds, covertOpCost, networkLevel, networksOf, networkSlots, networkGrowth, tradecraft, counterIntel } from '../sim/espionage.js';
import { NETWORK, ESPIONAGE_COUNTERS } from '../data/espionage.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fx = (o) => Object.entries(o || {}).map(([k, v]) => `${v > 0 ? '+' : ''}${v}${/Pct$/.test(k) ? '%' : ''} ${k.replace(/Pct$/, '').replace(/([A-Z])/g, ' $1').toLowerCase()}`).join(', ') || 'none';
const orderBtn = (o, label, probe, primary = false) => {
  const v = probe ? probe(o) : true;
  return `<button class="act${primary ? ' primary' : ''}" data-a="order" data-o='${esc(JSON.stringify(o))}' ${v === true ? '' : `disabled title="${esc(v)}"`}>${label}</button>`;
};

/** Full court instructions moved from the scrolling roster to its header help. */
export function greatPeopleHelpHtml(state,civId){
  const posts=postsOf(state,civId),src=talentSources(state,civId);
  return `<p>People in service are tied to real posts: ${posts.rows.filter(r=>r.value).map(r=>`${esc(r.label)} ${r.value}`).join(' · ')}. Unlock council seats, raise armies, found cities and build temples to open more.</p><p>Court automation fills empty posts with suitable people at the end of each turn. Turn it off to appoint every post personally.</p><p>Base candidate growth: ${src.total.toFixed(2)} (${src.rows.filter(r=>r.value>0).map(r=>`${esc(r.label)} ${r.value.toFixed(2)}`).join(' · ')}). Real historical figures are rare and arrive with their true specialty.</p><p>Careers: people gain experience each turn they serve, more in suitable posts, and rise through five tiers at ${GP_BALANCE.tierXp.slice(1).join(', ')} experience. Each tier adds ${Math.round(GP_BALANCE.tierEffect*100)}% to their effects and lengthens service.</p>`;
}
/** R02 — talent pool, people in service, careers, posts and automation. */
export function greatPeoplePanelHtml(state, civId, { probe, portraitArt, page = 0, poolOpen = false } = {}) {
  const civ = state.civilizations[civId];
  const people = Object.values(state.greatPeople || {}).filter(g => g.civId === civId && g.alive);
  const cap = activePeopleCap(state, civId);
  const cands = listCandidates(state, civId).sort((a, b) => (b.historical - a.historical) || (b.tier - a.tier) || a.serial - b.serial);
  const pageSize = 12;
  const pages = Math.max(1, Math.ceil(cands.length / pageSize));
  const currentPage = Math.min(pages - 1, Math.max(0, Math.floor(page) || 0));
  let h = `<div class="sec">GREAT PEOPLE · ${people.length}/${cap} IN SERVICE</div>`;
  h += `<div class="row"><div class="main"><b>COURT AUTOMATION</b><span>${civ.gpAutomation ? 'On · delegated appointments' : 'Off · manual appointments'}</span></div>${orderBtn({ type: 'set_gp_automation', enabled: !civ.gpAutomation }, civ.gpAutomation ? 'TURN OFF' : 'TURN ON', probe)}</div>`;
  for (const g of people.sort((a, b) => (b.tier || 1) - (a.tier || 1))) {
    const p = careerProgress(g);
    const where = g.role === 'none' || !g.role ? 'in reserve' : g.role === 'governor' ? `governor of ${esc(state.cities[g.assignment]?.name ?? g.assignment)}` : g.role === 'general' ? `commands ${esc(state.armies[g.assignment]?.name ?? '')}` : g.role === 'council' ? `council: ${esc(g.assignment)}` : g.role === 'clergy' ? 'serves the faith' : g.role === 'leader' ? "ruler's chief adviser" : esc(g.role);
    h += `<div class="row gp-row">${portraitArt ? `<div class="gp-frame${g.historical ? ' leg' : ''}"><img onerror="this.style.display='none'" src="${portraitArt(g, civ)}" alt="" loading="lazy"></div>` : ''}<div class="main"><b>${esc(g.name)} <button class="phase6-pencil" data-a="rename" data-kind="gp" data-id="${esc(g.id)}" aria-label="Rename great person">✎</button>${g.historical ? ' <span class="pill">LEGENDARY</span>' : ''}</b><span>${esc(careerRankTitle(state, g))} · ${esc(TRAIT_BY_ID[g.trait]?.name || g.trait)} · ${where}</span><span class="cost">Career tier ${p.tier}/5${p.max ? '' : ` · ${p.xp}/${p.next} experience`} · serves ${Math.max(0, (g.lifespanTurns || 0) - (g.turnsServed || 0))} more turns</span></div></div>`;
    const trait = TRAIT_BY_ID[g.trait];
    h += `<details class="tbr"><summary>Manage ${esc(g.name)}</summary>
      <p class="note">Governor: ${fx(trait?.governor)} · General: ${fx(trait?.general)} · Adviser: ${fx(trait?.leader)}</p>
      <div class="acts">
        ${orderBtn({ type: 'assign_gp', gpId: g.id, role: 'leader' }, 'ADVISER', probe)}
        ${g.role === 'clergy' ? '' : orderBtn({ type: 'assign_gp', gpId: g.id, role: 'clergy' }, 'APPOINT TO CLERGY', probe)}
        <button class="act" data-a="gov-pick" data-gp="${esc(g.id)}">GOVERNOR…</button>
        ${orderBtn({ type: 'assign_gp', gpId: g.id, role: 'none' }, 'RELIEVE', probe)}
      </div></details>`;
  }
  // Review: the pool folds into one line (with its count) so the panel fits a phone screen; paging keeps it open.
  h += `<details class="tactic-group" id="talent-pool" ${poolOpen || currentPage > 0 ? 'open' : ''}><summary>TALENT POOL · ${cands.length}/${poolTarget(state, civId)} CANDIDATES${people.length >= cap ? ' · COURT FULL' : ''}</summary>`;
  if (pages > 1) {
    h += `<div class="acts"><button class="act" data-a="talent-page" data-page="${currentPage - 1}" ${currentPage === 0 ? 'disabled' : ''}>PREVIOUS</button>
      <span>Page ${currentPage + 1} of ${pages}</span>
      <button class="act" data-a="talent-page" data-page="${currentPage + 1}" ${currentPage + 1 === pages ? 'disabled' : ''}>NEXT</button></div>`;
  }
  if (!cands.length) h += '<p class="note">Advance a turn for new candidates.</p>';
  for (const c of cands.slice(currentPage * pageSize, (currentPage + 1) * pageSize)) {
    const t = TRAIT_BY_ID[c.trait];
    h += `<div class="row"><div class="main"><b>${esc(c.name)}${c.historical ? ' <span class="pill">LEGENDARY</span>' : ''}</b><span>${esc(t?.name || c.trait)} · starts at career tier ${c.tier}</span><span class="cost">Governor: ${fx(t?.governor)} · General: ${fx(t?.general)} · Adviser: ${fx(t?.leader)}</span></div>${orderBtn({ type: 'seek_great_person', candidate: c.serial }, `RECRUIT ✶${recruitCost(state, civId, c.serial)}`, probe)}</div>`;
  }
  return h + '</details>';
}

/** R03 — the government's own council: function seats under their government titles, plus the unique seats. */
export function governmentCouncilPanelHtml(state, civId, { probe } = {}) {
  const civ = state.civilizations[civId];
  const council = state.councils?.[civId] || {};
  const def = councilDefFor(civ.government);
  const people = Object.values(state.greatPeople || {}).filter(g => g.civId === civId && g.alive);
  const seats = [...COUNCIL_SEATS.filter(s => isSeatUnlocked(state, civId, s)), ...unlockedGovernmentSeats(state, civId)];
  const locked = governmentSeats(civ.government).filter(s => !isSeatUnlocked(state, civId, s));
  let h = `<div class="sec">${esc(councilNameFor(state, civId).toUpperCase())}</div>`;
  if (def) h += `<p class="note">Under this government: ${Object.entries(def.functionBonus || {}).map(([k, v]) => `${esc(councilSeatTitle(state, civId, k))} adds ${fx(v)}`).join(' · ')}. Appointees keep their seat if the government changes; holders of this government's own seats move to a fitting new seat or return to the reserve.</p>`;
  for (const seat of seats) {
    const holder = state.greatPeople?.[council[seat.id]];
    const fits = people.filter(g => g.id !== holder?.id && (seat.preferredTraits || []).includes(g.trait)).slice(0, 3);
    h += `<div class="row"><div class="main"><b>${esc(councilSeatTitle(state, civId, seat.id).toUpperCase())}${seat.unique ? ' <span class="pill">' + esc(civ.government?.replace(/_/g, ' ').toUpperCase()) + '</span>' : ''}</b><span>${esc(seat.area || '')}${seat.text ? ' · ' + esc(seat.text) : ''}</span><span class="cost">${holder?.alive ? `Held by ${esc(holder.name)} (${esc(TRAIT_BY_ID[holder.trait]?.name || holder.trait)})` : 'Vacant'} · best suited: ${(seat.preferredTraits || []).map(t => esc(TRAIT_BY_ID[t]?.name || t)).join(', ')}</span></div><div class="acts">${fits.map(g => orderBtn({ type: 'assign_council', seatId: seat.id, gpId: g.id }, `APPOINT ${esc(g.name.split(' ')[0].toUpperCase())}`, probe)).join('')}${holder?.alive ? orderBtn({ type: 'assign_council', seatId: seat.id, gpId: null }, 'RELIEVE', probe) : ''}</div></div>`;
  }
  if (locked.length) h += `<p class="note">Seats still to come: ${locked.map(s => `${esc(councilSeatTitle(state, civId, s.id))} (${esc(s.unlockTech ? s.unlockTech.replace(/_/g, ' ') + ' or ' : '')}${esc(s.unlockEra)} era)`).join(' · ')}.</p>`;
  return h;
}

const costLine = (c) => Object.entries(c || {}).map(([k, v]) => `${v} ${k}`).join(', ') || 'free';

/** R04 — laws by category with capacity, groups and the reason any law is unavailable. */
export function lawsPanelHtml(state, civId, { probe, category = null } = {}) {
  const cap = lawCapacity(state, civId);
  const active = state.lawsAndDecisions?.[civId]?.laws || [];
  let h = `<div class="sec">LAWS · ${active.length}/${cap.total} IN FORCE</div><p class="note">Capacity: ${cap.rows.filter(r => r.value).map(r => `${esc(r.label)} ${r.value}`).join(' · ')}. Laws in one group (for example military service or trade policy) replace each other.</p>`;
  const cats = lawsByCategory(state, civId);
  for (const [cat, list] of Object.entries(cats)) {
    if (category && cat !== category) continue;
    if (!list.length) continue;
    h += `<div class="sec">${esc(cat.toUpperCase())}</div>`;
    for (const l of list) {
      const on = active.includes(l.id);
      const why = on ? true : canEnactLaw(state, civId, l.id);
      const o = { type: 'toggle_law', lawId: l.id, on: !on };
      const tags = [l.group ? `group: ${l.group.replace(/_/g, ' ')}` : '', l.govs ? `only ${l.govs.map(g => g.replace(/_/g, ' ')).join(' / ')}` : ''].filter(Boolean).join(' · ');
      h += `<div class="row ${on || why === true ? '' : 'locked'}"><div class="main"><b>${esc(l.name.toUpperCase())}${on ? ' <span class="pill">IN FORCE</span>' : ''}</b></div>${orderBtn(o, on ? 'REPEAL' : 'ENACT', probe)}${optionHelp(l.name, l.text, tags, why !== true && why, probe?.(o) !== true && probe?.(o))}</div>`;
    }
  }
  return h;
}

/** R04 — decisions by category, with costs and cooldowns. */
export function decisionsPanelHtml(state, civId, { probe, category = null } = {}) {
  const LD = state.lawsAndDecisions?.[civId] || {};
  let h = '';
  for (const [cat, list] of Object.entries(decisionsByCategory(state, civId))) {
    if (category && cat !== category) continue;
    if (!list.length) continue;
    h += `<div class="sec">${esc(cat.toUpperCase())} DECISIONS</div>`;
    for (const d of list) {
      const o = { type: 'decision', decisionId: d.id };
      const v = probe ? probe(o) : true;
      const last = LD.lastUsed?.[d.id];
      h += `<div class="row ${v === true ? '' : 'locked'}"><div class="main"><b>${esc(d.name.toUpperCase())}</b><span class="cost">${esc(costLine(orderCost(state,{...o,civId})))} · ${d.project ? ((LD.projects || []).includes(d.id) ? 'great work, built' : 'great work, built once') : `cooldown ${d.cooldown} turns`}${last != null && !d.project ? ` · last used turn ${last}` : ''}</span></div>${orderBtn(o, 'PROCLAIM', probe)}${optionHelp(d.name, d.text, v !== true && v)}</div>`;
    }
  }
  return h;
}

/** R06 — where stability comes from, governing capacity, taxes, unrest, revolts and how to counter each. */
export function stabilityPanelHtml(state, civId, { probe } = {}) {
  const civ = state.civilizations[civId]; if (!civ) return '';
  const b = stabilityBreakdown(state, civId);
  const sign = (v) => `${v > 0 ? '+' : ''}${Math.round(v * 10) / 10}`;
  const tone = (v) => (v > 0 ? 'good' : v < 0 ? 'bad' : '');
  let h = `<div class="sec">STABILITY · ${b.total}</div>`;
  for (const r of b.rows) h += `<div class="row"><div class="main"><span>${esc(r.label)}</span></div><b class="${tone(r.kind === 'base' ? 0 : r.value)}">${r.kind === 'base' ? r.value : sign(r.value)}</b></div>`;
  const a = b.admin;
  h += `<div class="sec">GOVERNING CAPACITY · ${a.load} OF ${a.capacity}</div><p class="note">Only provinces beyond your capacity cost stability (${a.penalty ? `now −${a.penalty}` : 'none now'}, never more than 15).</p>`;
  h += `<p class="note">Capacity: ${a.rows.map(r => `${esc(r.label)} ${sign(r.value)}`).join(' · ')}.<br>Load: ${a.loadRows.map(r => `${esc(r.label)} ${r.value}`).join(' · ')}.</p>`;
  h += `<p class="note">Ways to raise it: ${COUNTERS.admin.map(esc).join('; ')}.</p>`;
  const integrity=corruptionOf(state,civId),fx=corruptionEffects(state,civId),sc=corruptionScandal(state,civId);
  const pressure=corruptionPressure(state,civId,b.admin,civMods(state,civId));
  h+='<div class="sec">CORRUPTION · '+integrity+'%</div><p class="note">Projected pressure '+pressure.target+'%. Scandal chance '+(corruptionRisk(state.civilizations[civId].stability,integrity,state.settings?.eventsMode??state.meta?.settings?.eventsMode??'Standard')*100).toFixed(1)+'% per eligible turn. Low stability raises scandal risk; institutions and oversight bring it down over time.</p>';
  h+='<p class="note">Gold leakage '+Math.round(fx.gold*100)+'% · Research '+Math.round(fx.research*100)+'% · Influence '+Math.round(fx.influence*100)+'% · Construction '+Math.round(fx.construction*100)+'% · Military upkeep +'+Math.round(fx.military*100)+'% · Occupation recovery '+Math.round(fx.occupation*100)+'% slower · Institutional outreach '+Math.round(fx.faith*100)+'% weaker.</p>';
  if(sc)h+='<div class="row"><div class="main"><b>'+esc(sc.title)+'</b><span>'+Math.max(0,sc.until-state.turn)+' turns remaining; investigate or reform.</span></div></div>';
  h+='<details><summary>Causes and countermeasures</summary>'+pressure.rows.map(r=>'<div class="row"><div class="main"><span>'+esc(r.label)+'</span></div><b>'+sign(r.value)+'</b></div>').join('')+'</details>';
  if(integrity>=8||sc)for(const [id,label] of [['integrity_inquiry','INVESTIGATE'],['integrity_reform','REFORM'],['integrity_pay','FUND SALARIES'],['integrity_purge','DISMISS OFFICIALS'],['integrity_faith','ACCOUNTABILITY']])h+=orderBtn({type:'decision',decisionId:id},label,probe);
  const t = b.tax;
  h += `<div class="sec">TAXES · ${t.rate}%</div><p class="note">${t.rate > TAX.neutral ? `Taxes above 50% cost stability and growth. Your tolerance lets ${t.tolerance} points pass free; now ${sign(t.stability)} stability, ${sign(t.growthPct)}% growth.` : t.rate < TAX.neutral ? `Light taxes buy calm: ${sign(t.stability)} stability.` : 'Taxes at 50% are neutral.'} Counters: ${COUNTERS.tax.map(esc).join('; ')}.</p>`;
  const loss = unrestLoss(state, civId);
  h += `<div class="sec">CONSEQUENCES</div>`;
  h += `<div class="row ${civ.stability < UNREST.threshold ? '' : 'locked'}"><div class="main"><b>UNREST (BELOW ${UNREST.threshold})</b><span>${loss ? `Gold, research and influence are ${Math.round(loss * 100)}% lower.` : 'Up to 20% less gold, research and influence.'}</span><span class="cost">${COUNTERS.unrest.map(esc).join('; ')}</span></div></div>`;
  h += `<div class="row ${civ.stability < REBELS.threshold || Object.values(state.territories).some(t=>t.owner===civId&&(t.revolt||t.revoltRisk)) ? '' : 'locked'}"><div class="main"><b>REBELS &amp; LOCAL UNREST</b><span>National stability below ${REBELS.threshold}, or severe local occupation and devastation, may cause a warned revolt. A province in revolt keeps only 30% of its output.</span><span class="cost">${COUNTERS.rebels.map(esc).join('; ')}</span></div></div>`;
  h += `<div class="row ${civ.stability < SEPARATISTS.threshold ? '' : 'locked'}"><div class="main"><b>SEPARATISTS (BELOW ${SEPARATISTS.threshold})</b><span>A revolt left alone for ${SEPARATISTS.revoltTurns} turns in a province of another culture, or not yet integrated, breaks away as a new nation. Core lands never do.</span><span class="cost">${COUNTERS.separatists.map(esc).join('; ')}</span></div></div>`;
  const owned = Object.values(state.territories).filter(x => x.owner === civId);
  const revolts = owned.filter(x => x.revolt);
  const risks=owned.filter(x=>x.revoltRisk?.owner===civId&&x.revoltRisk.turns>=2&&!x.revolt).sort((a,b)=>b.revoltRisk.turns-a.revoltRisk.turns||a.id.localeCompare(b.id));
  if(risks.length){h+='<div class="sec">RISING UNREST · '+risks.length+'</div>';for(const x of risks.slice(0,5))h+='<div class="row"><div class="main"><b>'+esc(state.cities[x.id]?.name??terr(x.id)?.name??x.id)+'</b><span class="why">'+x.revoltRisk.turns+' consecutive turns of severe unrest</span><span>Restore stability, assign a governor or station defensive forces.</span></div></div>';}
  if (revolts.length) {
    h += `<div class="sec">PROVINCES IN REVOLT · ${revolts.length}</div>`;
    for (const x of revolts) {
      const left = SEPARATISTS.revoltTurns - (x.revolt.idle || 0);
      h += `<div class="row"><div class="main"><b>${esc((state.cities[x.id]?.name ?? terr(x.id)?.name ?? x.id).toUpperCase())}</b><span>${rebelStrength(x)} units of rebels · suppression ${x.revolt.progress || 0}/${REBELS.suppressTurns}</span><span class="cost">Causes: ${esc((x.revolt.causes || []).join(', ') || 'unknown')}</span>${civ.stability < SEPARATISTS.threshold && canSecede(state, x, civ) ? `<span class="why">Breaks away in ${Math.max(0, left)} turn${left === 1 ? '' : 's'} if left alone</span>` : ''}</div></div>`;
    }
  }
  if(revolts.length||risks.length)for (const id of ['amnesty', 'martial_law', 'regional_autonomy']) h += orderBtn({ type: 'decision', decisionId: id }, id === 'amnesty' ? 'AMNESTY' : id === 'martial_law' ? 'MARTIAL LAW' : 'AUTONOMY', probe);
  const restless = owned.map(x => ({ x, c: restlessnessCauses(state, x, civ) })).map(o => ({ ...o, s: o.c.reduce((n, r) => n + r.value, 0) })).filter(o => o.s >= REBELS.minScore && !o.x.revolt).sort((p, q) => q.s - p.s).slice(0, 5);
  if (restless.length) {
    h += `<div class="sec">MOST RESTLESS PROVINCES</div>`;
    for (const o of restless) h += `<div class="row"><div class="main"><b>${esc((state.cities[o.x.id]?.name ?? terr(o.x.id)?.name ?? o.x.id).toUpperCase())}</b><span>${o.c.map(r => `${esc(r.label)} (${sign(r.value)})`).join(' · ')}</span></div></div>`;
  }
  return h;
}

/** R06b — land tax, tariffs and tithe, exemptions, loans, inflation and law upkeep. */
export function treasuryPanelHtml(state, civId, { probe, pending = [] } = {}) {
  const civ = state.civilizations[civId]; if (!civ) return '';
  const ry = realmYield(state, civId); const gross = Math.max(0, ry.gold * civPace(state, civId));
  const T = treasurySummary(state, civId, ry);
  const sign = (v) => `${v > 0 ? '+' : ''}${Math.round(v * 10) / 10}`;
  let h = `<div class="sec">TAXES</div>`;
  const rows = [
    ['land', `Gold from the population. Above 50% costs stability and growth (see Stability).`],
    ['trade', `Your share of trade: ${sign((T.tariffs.goldMult - 1) * 100)}% trade gold${T.tariffs.tradePct ? `, ${sign(T.tariffs.tradePct)}% route value, ${sign(T.tariffs.stability)} stability` : ''}.`],
    ['church', `${Math.round(ry.tithe || 0)} gold a year from the faithful${T.titheStability ? `, ${sign(T.titheStability)} stability` : ''}.`],
  ];
  for (const [kind, text] of rows) {
    const rate = T.taxes[kind]; const can = canSetTax(state, civId, kind, rate);
    const queued = pending.findLast(o => o.civId === civId && o.type === 'set_tax' && (o.kind || 'land') === kind);
    const rates = [...new Set([rate, ...Array.from({ length: 21 }, (_, i) => i * 5)])].sort((a, b) => a - b);
    const changeable = rates.some(next => next !== rate && canSetTax(state, civId, kind, next) === true);
    const control = queued
      ? `<button class="act sm" data-a="cancel" data-id="${esc(queued.orderId)}">UNDO</button>`
      : `<select aria-label="${esc(TAX_KINDS[kind].name)} rate" data-treasury-rate="${kind}" ${changeable ? '' : 'disabled'}>${rates.map(next => `<option value="${next}" ${next === rate ? 'selected' : ''} ${canSetTax(state, civId, kind, next) === true ? '' : 'disabled'}>${next}%</option>`).join('')}</select>`;
    h += `<div class="row ${changeable ? '' : 'locked'}"><div class="main"><b>${esc(TAX_KINDS[kind].name.toUpperCase())} · ${rate}%${queued ? ` → ${queued.rate}%` : ''}</b></div>${control}${optionHelp(TAX_KINDS[kind].name, text, can !== true && can, !changeable && can === true && canSetTax(state, civId, kind, 100))}</div>`;
  }
  h += `<div class="sec">EXEMPTIONS</div>`;
  for (const e of EXEMPTIONS) {
    const on = T.exemptions.includes(e.id); const can = canSetExemption(state, civId, e.id, !on);
    h += `<div class="row ${on || can === true ? '' : 'locked'}"><div class="main"><b>${esc(e.name.toUpperCase())}${on ? ' <span class="pill">GRANTED</span>' : ''}</b></div>${orderBtn({ type: 'set_tax_exemption', exemptionId: e.id, on: !on }, on ? 'REVOKE' : 'GRANT', probe)}${optionHelp(e.name, e.text, can !== true && can)}</div>`;
  }
  const lim = loanLimit(state, civId, gross);
  h += `<div class="sec">LOANS</div><p class="note">${T.debt ? `You owe ${T.debt.owed} gold, ${T.debt.perTurn} a turn for ${T.debt.turnsLeft} more turns. ` : 'No debt. '}Interest: ${Math.round(T.rate * 100)}% over ${LOANS.term} turns (lower with Banking, Banking Houses, Accounting, Economics). You can borrow up to ${lim} gold. A missed payment is a default: ${LOANS.defaultStability} stability fading over ${LOANS.defaultTurns} turns and no credit for ${LOANS.creditBan} turns. Borrowing raises inflation.${T.creditBanUntil && T.creditBanUntil > state.turn ? ` No credit until turn ${T.creditBanUntil}.` : ''}</p>`;
  for (const f of [0.25, 0.5, 1]) { const amt = Math.round(lim * f); if (amt >= 10) h += orderBtn({ type: 'take_loan', amount: amt }, `BORROW ${amt}`, probe); }
  if (T.debt) h += orderBtn({ type: 'repay_loan' }, `REPAY ${T.debt.owed}`, probe, true);
  h += `<div class="sec">INFLATION · ${T.inflation}</div><p class="note">${T.inflation ? `Gold income is ${Math.round(T.inflationLoss * 100)}% lower. ` : 'Prices are stable. '}Inflation rises with borrowing and with idle gold above ${INFLATION.hoardTurns} turns of income, and falls ${INFLATION.decay} a turn (faster with Banking, Banking Houses and Economics). Currency Reform cuts it by 15.</p>`;
  if (T.inflation) h += orderBtn({ type: 'decision', decisionId: 'currency_reform' }, 'CURRENCY REFORM', probe);
  h += `<div class="sec">LAW UPKEEP</div><p class="note">${T.lawUpkeep ? `Your laws cost ${T.lawUpkeep} influence a year.` : 'Your laws cost nothing yet.'} The first law is free; Civil Service and Bureaucracy each cut upkeep by a quarter. Repeal laws you no longer need.</p>`;
  return h;
}

/** R07 — the realm's faiths: shares by province, clergy ranks, the head of the faith, missions, institutions,
 *  pilgrimages. Buttons use the existing data-a="rel-act" dispatch (data-ract, data-target). */
export function religionPanelHtml(state, civId) {
  const civ = state.civilizations[civId]; if (!civ) return '';
  const f = FAITH_BY_ID[civ.faith];
  if (!f) return `<p class="note">Adopt a state faith first. Any faith whose technology you know can be adopted; where it lives still depends on how it spreads.</p>`;
  const act = (ract, label, target = '', help = '') => `<span class="tactic-action"><button class="act" data-a="rel-act" data-ract="${ract}"${target ? ` data-target="${esc(target)}"` : ''}>${label}</button>${help ? optionHelp(label, help) : ''}</span>`;
  const name = (tid) => state.cities?.[tid]?.name ?? terr(tid)?.name ?? tid;
  let h = `<div class="sec">${esc(f.name.toUpperCase())} · ${religiousUnity(state, civId)}% OF YOUR PEOPLE</div>`;
  h += optionHelp(f.name, isMissionaryFaith(civ.faith) ? 'Missions and clergy may work in foreign provinces.' : 'Missions and clergy work within your own realm.', `Clergy ranks: ${clergyLadder(civ.faith).join(' → ')}.`);
  const head = faithHeadOf(state, civ.faith); const H = FAITH_HEADS[civ.faith];
  if (H) {
    h += `<div class="sec">${esc(H.office.toUpperCase())}</div><p class="note">${head ? `${esc(state.civilizations[head]?.displayName)} name${head === civId ? '' : 's'} the ${esc(H.title)}.` : 'The office is vacant.'} It goes to the nation of the faith that holds ${H.seats?.length ? esc(H.seats.join(' or ')) : 'the most faithful'}, else to the one with the most faithful.${H.unique ? ' The papacy is unique: only the Pope can excommunicate.' : ''}</p>`;
    if (head === civId) {
      const same = Object.values(state.civilizations).filter(c => c.alive && c.id !== civId && c.faith === civ.faith);
      for (const c of same.slice(0, 6)) h += `<div class="row"><div class="main"><b>${esc(c.displayName.toUpperCase())}</b></div>${act('head_blessing', 'BLESS', c.id)}${act('head_censure', 'CENSURE', c.id)}${H.unique ? act('excommunicate', 'EXCOMMUNICATE', c.id) : ''}</div>`;
    }
  }
  const mine = Object.values(state.territories).filter(t => t.owner === civId);
  const mixed = mine.map(t => ({ t, sh: faithShares(t) })).filter(o => (o.sh[civ.faith] || 0) < 0.98).sort((a, b) => (a.sh[civ.faith] || 0) - (b.sh[civ.faith] || 0)).slice(0, 8);
  if (mixed.length) {
    h += `<div class="sec">PROVINCES OF MANY FAITHS</div>`;
    for (const { t, sh } of mixed) {
      const mix = Object.entries(sh).sort((a, b) => b[1] - a[1]).map(([id, v]) => `${esc(FAITH_BY_ID[id]?.name ?? id)} ${Math.round(v * 100)}%`).join(' · ');
      h += `<div class="row"><div class="main"><b>${esc(name(t.id).toUpperCase())}</b><span>${mix}</span>${t.mission ? `<span class="cost">Mission at work until turn ${t.mission.until}</span>` : ''}</div>${missionTargetOk(state, civId, t.id) === true ? act('send_mission', 'MISSION', t.id, REL_ACTIONS.send_mission.text) : ''}</div>`;
    }
  }
  const kind = institutionKindFor(civ.faith);
  h += `<div class="sec">${esc(INSTITUTIONS[kind].name.toUpperCase())}S ${optionHelp(INSTITUTIONS[kind].name, REL_ACTIONS.found_institution.text, 'Cost: 20 influence, 120 gold, 40 stone.')}</div>`;
  const cand = mine.filter(t => !t.faithInstitution && state.cities[t.id]).sort((a, b) => (b.pop || 0) - (a.pop || 0)).slice(0, 4);
  h += `<div class="acts">${cand.map(t => act('found_institution', `FOUND IN ${esc(name(t.id).toUpperCase())}`, t.id)).join('')}${act('pilgrimage', 'PILGRIMAGE · 60g', '', REL_ACTIONS.pilgrimage.text)}</div>`;
  return h;
}


/** Diplomacy refinement — each side's opinion with its reasons, claims both ways, the war goal of a war under way,
 *  and the war goals open to the player (each one a declare-war order). Meant for the nation dossier
 *  (game_ui.js vNation), between STATUS and the DIPLOMACY buttons. */
export function diplomacyPanelHtml(state, viewerId, otherId, { probe, compact = false } = {}) {
  const me = state.civilizations[viewerId], them = state.civilizations[otherId]; if (!me || !them) return '';
  const rel = state.diplomacy?.[pairKey(viewerId, otherId)] || { status: 'peace' };
  const ctx = opinionContext(state);
  const sign = (v) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(Math.round(v))}`;
  const tone = (v) => (v > 0 ? 'good' : v < 0 ? 'bad' : '');
  const name = (tid) => state.cities?.[tid]?.name ?? terr(tid)?.name ?? tid;
  const reasons = (from, to) => opinionReasons(state, from, to, ctx).slice(0, 8).map(r =>
    `<div class="row"><div class="main"><span>${esc(r.label)}${r.active && r.perYear ? ` · ${r.perYear > 0 ? '+' : '−'}${Math.abs(Math.round(r.perYear * 100) / 100)} a year` : !r.standing || !r.active ? ' · fading' : ''}</span></div><b class="${tone(r.value)}">${sign(r.value)}</b></div>`).join('') || '<p class="note">No strong feelings either way.</p>';
  let h = '';
  if (!compact) {
  h = `<div class="sec">THEIR OPINION OF YOU · ${sign(opinionOf(state, otherId, viewerId))}</div>${reasons(otherId, viewerId)}`;
  h += `<div class="sec">YOUR OPINION OF THEM · ${sign(opinionOf(state, viewerId, otherId))}</div>${reasons(viewerId, otherId)}`;
  h += `<p class="note">Their opinion of you decides their answers (trade −10, maps −15, intelligence 10, alliance 35 or 20 with a royal marriage, disarmament 50). Ways to raise it: ${DIPLOMACY_COUNTERS.low_opinion.map(esc).join('; ')}.</p>`;

  }
  // claims, both ways
  const mine = claimsOf(state, viewerId, { holder: otherId }), theirs = claimsOf(state, otherId, { holder: viewerId });
  const forging = state.claimForge?.[viewerId];
  h += `<div class="sec">CLAIMS</div>`;
  for (const c of mine) h += `<div class="row"><div class="main"><b>${esc(name(c.tid).toUpperCase())}</b><span>Your claim: ${esc(claimKindName(c.kind))}${c.until ? ` · until turn ${c.until}` : ''}</span></div></div>`;
  for (const c of theirs) h += `<div class="row"><div class="main"><b>${esc(name(c.tid).toUpperCase())}</b><span>Their claim on your land: ${esc(claimKindName(c.kind))}${c.until ? ` · until turn ${c.until}` : ''}</span></div></div>`;
  if (forging) h += `<p class="note">Your chancery is forging a claim on ${esc(name(forging.tid))} (ready on turn ${forging.done}).</p>`;
  if (!mine.length && !theirs.length && !forging) h += '<p class="note">Neither side claims the other\'s land.</p>';
  h += `<p class="note">A claim gives a just cause for war, costs ${Math.round((1 - CLAIMS.peaceDiscount) * 100)}% less at the peace table and settles ${CLAIMS.integrationBonus}% faster once taken. Claims come from land you lose, provinces that break away, your own people across the border and holy sites of your faith; you can also forge one (${CLAIMS.forgeTurns} turns; they will know).</p>`;
  const acts = [];
  if (mine.length || forging?.target === otherId) acts.push(orderBtn({ type: 'diplomacy', action: 'renounce_claims', targetCivId: otherId }, `RENOUNCE CLAIMS · +${Math.min(CLAIMS.renounceCap, Math.max(1, mine.length) * CLAIMS.renounceOpinion)} THEIR OPINION`, probe));
  if (rel.status !== 'war') {
    const seen = new Set(); const cand = [];
    for (const t of Object.values(state.territories)) if (t.owner === viewerId) for (const n of [...(terr(t.id)?.adj || []), ...(terr(t.id)?.sea || [])]) {
      if (seen.has(n) || state.territories[n]?.owner !== otherId) continue; seen.add(n);
      if (canForgeClaim(state, viewerId, n) === true) cand.push(n);
    }
    cand.sort((a, b) => (state.territories[b].pop || 0) - (state.territories[a].pop || 0) || (a < b ? -1 : 1));
    const cost = forgeCost(state, viewerId).influence;
    for (const tid of cand.slice(0, 4)) acts.push(orderBtn({ type: 'diplomacy', action: 'fabricate_claim', targetCivId: otherId, territoryId: tid }, `FORGE CLAIM · ${esc(name(tid).toUpperCase())} · ✶${cost}`, probe));
  }
  if (acts.length) h += `<div class="acts">${acts.join('')}</div>`;

  // war goals
  if (rel.status === 'war') {
    const g = warGoalOf(rel);
    h += `<div class="sec">WAR GOAL</div>`;
    if (!g) h += '<p class="note">This war began without a stated goal.</p>';
    else {
      const who = g.by === viewerId ? 'Yours' : g.joined ? 'An ally\'s war' : 'Theirs';
      const held = goalHeld(state, rel);
      const W = WAR_GOALS[g.id];
      h += `<div class="row"><div class="main"><b>${esc(goalName(state, g).toUpperCase())}</b><span>${who}${g.joined ? '' : ` · ${held ? 'within reach' : 'not yet met'}`}${g.target && W?.scoreCap ? ` · holding it adds war score each turn (${g.score || 0} of ${W.scoreCap})` : ''}</span><span class="cost">${esc(W?.text || '')}</span></div></div>`;
      h += `<p class="note">Reaching a goal at the peace table brings influence and a lift to stability; a defender who sees the goal fail is heartened. Nobody is punished for failing.</p>`;
    }
  } else if (!compact && rel.status !== 'alliance') {
    h += `<div class="sec">DECLARE WAR · CHOOSE A GOAL</div>`;
    for (const g of availableWarGoals(state, viewerId, otherId)) {
      const o = { type: 'diplomacy', action: 'declare_war', targetCivId: otherId, warGoal: g.id, ...(g.target ? { goalTarget: g.target } : {}) };
      const costs = [g.aggression ? `neighbours −${g.aggression} opinion of you` : 'neighbours do not mind', g.victim ? `they −${-g.victim} more` : '', g.stability ? `${g.stability} stability for 6 turns (not for militarist governments)` : '', g.justified ? 'a just cause: the war weighs half on stability' : ''].filter(Boolean).join(' · ');
      const ok = g.ok === true;
      h += `<div class="row${ok ? '' : ' locked'}"><div class="main"><b>${esc(g.name.toUpperCase())}</b><span>${esc(g.text)}${g.why ? ` (${esc(g.why)})` : ''}</span><span class="cost">${esc(costs)}${ok ? '' : ` · ${esc(g.ok)}`}</span></div>${ok ? orderBtn(o, 'WAR ✶'+orderCost(state,{...o,civId:viewerId}).influence, probe) : ''}</div>`;
    }
    h += `<p class="note">Without a cause: ${DIPLOMACY_COUNTERS.conquest.map(esc).join('; ')}.</p>`;
  }
  return h;
}


/** Espionage refinement — your spy network in one nation, its growth, and every operation with its odds or the
 *  reason it is closed. Buttons use the existing one-tap dispatch (data-a="covert-op" data-c data-op). */
export function espionagePanelHtml(state, civId, targetId) {
  const them = state.civilizations[targetId]; if (!them || !state.civilizations[civId]) return '';
  const lvl = networkLevel(state, civId, targetId);
  const pct = (x) => `${Math.round(x * 100)}%`;
  let h = `<div class="sec">SPY NETWORK IN ${esc(them.displayName.toUpperCase())} · ${Math.round(lvl)} OF ${NETWORK.cap}</div>`;
  h += `<p class="note">${lvl ? `Grows ${networkGrowth(state, civId, targetId)} a turn (your tradecraft ${tradecraft(state, civId)}, their counter-intelligence ${counterIntel(state, targetId)}).${lvl >= NETWORK.revealAt ? ' Deep enough to keep their lands in view.' : ` At ${NETWORK.revealAt} it keeps their lands in view.`}` : 'No network yet: establish one, and it grows every turn.'} Networks in use: ${networksOf(state, civId).length} of ${networkSlots(state, civId)}.</p>`;
  h += COVERT_OPS.map(op => {
    const ok = covertOpReady(state, civId, targetId, op.id);
    const c = covertOpCost(state, civId, op.id); const od = covertOdds(state, civId, targetId, op.id);
    return `<div class="row${ok === true ? '' : ' locked'}"><div class="main"><b>${op.icon || ''} ${esc(op.name.toUpperCase())}</b><span>${esc(op.text)}</span><span class="cost">${c.gold}g · ✶${c.influence} · ${pct(od.success)} success · ${od.detect ? `${pct(od.detect)} caught` : 'cannot be caught'}${op.network ? ` · needs network ${op.network}` : ''}${ok === true ? '' : ` · ${esc(ok)}`}</span></div>${ok === true ? `<button class="act" data-a="covert-op" data-c="${esc(targetId)}" data-op="${esc(op.id)}">RUN</button>` : ''}</div>`;
  }).join('');
  h += `<p class="note">Against spies in your own lands: ${ESPIONAGE_COUNTERS.foreign_spies.map(esc).join('; ')}.</p>`;
  return h;
}
