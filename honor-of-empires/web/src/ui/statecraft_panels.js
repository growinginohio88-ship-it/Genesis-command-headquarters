import { deedList } from './deeds_ui.js';
import { UNIT_BY_ID } from '../data/rules.js';
import { personRankDisplay } from './rank_badges.js';
import { militaryBranch } from '../data/military_ranks.js';
import { attributeCards } from './phase104_art.js';
import { dipIcon } from './icons.js';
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
const firstUp = t => t.charAt(0).toUpperCase() + t.slice(1);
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
import { COVERT_OPS, covertOpReady, covertOdds, caughtChance, covertOpCost, networkLevel, networksOf, networkSlots, networkGrowth, tradecraft, counterIntel } from '../sim/espionage.js';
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
  const list=(rows,num)=>`<dl class="kv">${rows.filter(r=>r.value>0).map(r=>`<dt>${esc(firstUp(r.label))}</dt><dd>${num(r.value)}</dd>`).join('')}</dl>`;
  return `<h4>Posts you can fill</h4>${list(posts.rows,v=>v)}<p>New council seats, armies, cities and temples open more posts.</p><h4>How fast new people appear</h4>${list(src.rows,v=>v.toFixed(2))}<p>Real people from history are rare.</p><h4>Growing in office</h4><p>Everybody learns while they serve, faster in a post that suits them. There are five levels, and each one makes their bonus ${Math.round(GP_BALANCE.tierEffect*100)}% stronger.</p>`;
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
  for (const g of people.sort((a,b)=>(b.tier||1)-(a.tier||1)||a.name.localeCompare(b.name))) {
    const p=careerProgress(g),trait=TRAIT_BY_ID[g.trait]||{},where=g.role==='none'||!g.role?'Reserve':g.role==='governor'?(state.cities[g.assignment]?.name||g.assignment):g.role==='general'?(state.armies[g.assignment]?.name||'Commander'):g.role==='council'?'Council: '+g.assignment:g.role;
    const stats=attributeCards(g);
    h+='<details class="phase102-person"><summary><div class="gp-frame sm">'+(portraitArt?'<img src="'+portraitArt(g,civ)+'" alt="" loading="lazy">':'')+'</div><div class="main"><b>'+esc(g.name)+(g.historical?' ★':'')+'</b><small>'+esc(trait.name||g.trait)+' · '+esc(where)+' · Tier '+p.tier+'/5</small>'+(['general','junior_commander','front_commander'].includes(g.role)?personRankDisplay(g,civ,militaryBranch(state.armies?.[g.assignment],UNIT_BY_ID)):'')+'<div class="phase102-gp-stats">'+stats+'</div></div></summary>'+deedList(g)+'<div class="acts"><button class="act" data-a="gp-position" data-role="council" data-gp="'+esc(g.id)+'">COUNCILLOR</button><button class="act" data-a="gp-position" data-role="clergy" data-gp="'+esc(g.id)+'">CLERGY</button><button class="act" data-a="gp-position" data-role="general" data-gp="'+esc(g.id)+'">COMMANDER</button><button class="act" data-a="gp-position" data-role="governor" data-gp="'+esc(g.id)+'">GOVERNOR</button>'+orderBtn({type:'assign_gp',gpId:g.id,role:'none'},'RELIEVE',probe)+'<button class="act named" data-a="rename" data-kind="gp" data-id="'+esc(g.id)+'">RENAME</button></div></details>';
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
  if (def) h += `<p class="note">Under this government: ${Object.entries(def.functionBonus || {}).map(([k, v]) => `${esc(councilSeatTitle(state, civId, k))} adds ${fx(v)}`).join(' · ')}. If the government changes, everybody keeps their seat or moves to a fitting one.</p>`;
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
  let h = `<div class="sec">LAWS · ${active.length}/${cap.total} IN FORCE ${optionHelp('How many laws you can have', 'Your room for laws comes from: ' + cap.rows.filter(r => r.value).map(r => `${r.label} ${r.value}`).join(', ') + '.', { tip: 'Laws of the same kind, such as two trade laws, replace each other.' })}</div>`;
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
      h += `<div class="row phase102-law-card ${on || why === true ? '' : 'locked'}"><div class="main"><b>${esc(l.name)}${on ? ' <span class="pill">IN FORCE</span>' : why===true?' <span class="pill ally">AVAILABLE</span>':''}</b><span>${esc(l.text||'')}</span>${why!==true?`<small class="why">${esc(why)}</small>`:''}</div>${orderBtn(o, on ? 'REPEAL' : 'ENACT', probe)}${optionHelp(l.name, l.text, tags, why !== true && why, probe?.(o) !== true && probe?.(o))}</div>`;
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
      h += `<div class="row phase102-law-card ${v === true ? '' : 'locked'}"><div class="main"><b>${esc(d.name)}</b><span>${esc(d.text||'')}</span><span class="cost">${esc(costLine(orderCost(state,{...o,civId})))} · ${d.project ? ((LD.projects || []).includes(d.id) ? 'great work, built' : 'great work, built once') : d.canal ? 'great work, built once' : `cooldown ${d.cooldown} turns`}${last != null && !d.project && !d.canal ? ` · last used turn ${last}` : ''}</span></div>${orderBtn(o, 'PROCLAIM', probe)}${optionHelp(d.name, d.text, v !== true && v)}</div>`;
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
  let h = `<div class="sec">STABILITY · ${b.total} OF 100</div>`;
  const reach = Math.max(8, ...b.rows.filter(r => r.kind !== 'base').map(r => Math.abs(r.value)));
  h += `<div class="st-now"><i style="--v:${b.total}%"></i><small>Revolt below ${REBELS.threshold}</small><small>Unrest below ${UNREST.threshold}</small><small>Calm</small></div><div class="st-bars">`;
  for (const r of b.rows) { const v = r.kind === 'base' ? 0 : r.value, w = Math.min(50, Math.abs(v) / reach * 50); h += `<div class="st-bar"><span>${esc(r.label)}</span><i><u class="${tone(v)}" style="width:${w}%;${v < 0 ? 'right:50%' : 'left:50%'}"></u></i><b class="${tone(v)}">${r.kind === 'base' ? r.value : sign(r.value)}</b></div>`; }
  h += '</div>';
  const a = b.admin;
  h += `<div class="sec">GOVERNING CAPACITY · ${a.load} OF ${a.capacity} ${optionHelp('Governing capacity', 'How much land your officials can look after. Land beyond that makes the country less stable, by 15 at most.', 'Your officials can manage: ' + a.rows.map(r => `${r.label} ${sign(r.value)}`).join(', ') + '.', 'Your land needs: ' + a.loadRows.map(r => `${r.label} ${r.value}`).join(', ') + '.', { helps: COUNTERS.admin })}</div><p class="note">${a.penalty ? `Your country is too large for its officials. This costs ${a.penalty} stability.` : 'Your officials can manage all your land.'}</p>`;


  const integrity=corruptionOf(state,civId),fx=corruptionEffects(state,civId),sc=corruptionScandal(state,civId);
  const pressure=corruptionPressure(state,civId,b.admin,civMods(state,civId));
  h+='<div class="sec">CORRUPTION · '+integrity+'% '+optionHelp('Corruption','Officials keep part of what belongs to the state.',{steps:['Research better administration.','Pass laws that keep officials honest.','Use the buttons here when it gets bad.'],tip:'It grows with the size of the country and when stability is low.'})+'</div><p class="note">It is heading for '+pressure.target+'%. Chance of a scandal: '+(corruptionRisk(state.civilizations[civId].stability,integrity,state.settings?.eventsMode??state.meta?.settings?.eventsMode??'Standard')*100).toFixed(1)+'% a turn.</p>';
  const losses=[['Gold lost',fx.gold],['Research lost',fx.research],['Influence lost',fx.influence],['Building slower by',fx.construction],['Army costs more by',fx.military],['Conquered land settles slower by',fx.occupation],['Missions weaker by',fx.faith]].filter(r=>Math.round(r[1]*100)>0).map(r=>'<dt>'+r[0].toUpperCase()+'</dt><dd>'+Math.round(r[1]*100)+'%</dd>').join('');if(losses)h+='<dl class="kv">'+losses+'</dl>';
  if(sc)h+='<div class="row"><div class="main"><b>'+esc(sc.title)+'</b><span>'+Math.max(0,sc.until-state.turn)+' more turns. Investigate or reform to end it sooner.</span></div></div>';
  h+='<details><summary>What raises and lowers it</summary>'+pressure.rows.map(r=>'<div class="row"><div class="main"><span>'+esc(r.label)+'</span></div><b>'+sign(r.value)+'</b></div>').join('')+'</details>';
  if(integrity>=8||sc)for(const [id,label] of [['integrity_inquiry','INVESTIGATE'],['integrity_reform','REFORM'],['integrity_pay','FUND SALARIES'],['integrity_purge','DISMISS OFFICIALS'],['integrity_faith','ACCOUNTABILITY']])h+=orderBtn({type:'decision',decisionId:id},label,probe);
  const t = b.tax;
  h += `<div class="sec">TAXES · ${t.rate}% ${optionHelp('Taxes', 'Taxes above 50% bring more gold, but anger people and slow growth. Lower taxes calm the country.', { helps: COUNTERS.tax })}</div><p class="note">${t.rate > TAX.neutral ? `High taxes: ${sign(t.stability)} stability, ${sign(t.growthPct)}% growth.${t.tolerance ? ` Your people accept ${t.tolerance} points without complaint.` : ''}` : t.rate < TAX.neutral ? `Light taxes: ${sign(t.stability)} stability.` : 'Taxes of 50% neither please nor anger anybody.'}</p>`;
  const loss = unrestLoss(state, civId);
  h += `<div class="sec">CONSEQUENCES OF LOW STABILITY</div>`;
  h += `<div class="row ${civ.stability < UNREST.threshold ? '' : 'locked'}"><div class="main"><b>UNREST (BELOW ${UNREST.threshold})</b><span>${loss ? `Gold, research and influence are ${Math.round(loss * 100)}% lower.` : 'Up to 20% less gold, research and influence.'}</span></div>${optionHelp('Unrest', 'Unhappy people work less.', { helps: COUNTERS.unrest })}</div>`;
  h += `<div class="row ${civ.stability < REBELS.threshold || Object.values(state.territories).some(t=>t.owner===civId&&(t.revolt||t.revoltRisk)) ? '' : 'locked'}"><div class="main"><b>REBELS &amp; LOCAL UNREST</b><span>Below ${REBELS.threshold}, or in badly damaged conquered land, a province may rise up. You get a warning first.</span></div>${optionHelp('Rebels', 'A province in revolt gives you only 30% of what it normally makes.', { helps: COUNTERS.rebels })}</div>`;
  h += `<div class="row ${civ.stability < SEPARATISTS.threshold ? '' : 'locked'}"><div class="main"><b>SEPARATISTS (BELOW ${SEPARATISTS.threshold})</b><span>After ${SEPARATISTS.revoltTurns} turns of revolt, a province can leave and become its own nation.</span></div>${optionHelp('Separatists', 'Only land of another culture, or land you have not integrated yet, can leave.', { helps: COUNTERS.separatists })}</div>`;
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
    const control = (queued
      ? `<button class="act sm slide-undo" data-a="cancel" data-id="${esc(queued.orderId)}">UNDO</button>` : '') + `<input type="range" min="0" max="${Math.max(0, ...rates.filter(next => canSetTax(state, civId, kind, next) === true))}" step="1" value="${queued ? queued.rate : rate}" aria-label="${esc(TAX_KINDS[kind].name)} rate" data-treasury-rate="${kind}" data-slide-text="" data-unit="%" ${changeable ? '' : 'disabled'}>`;
    h += `<div class="row slide-row ${changeable ? '' : 'locked'}"><div class="main"><b>${esc(TAX_KINDS[kind].name.toUpperCase())} · ${queued ? `${rate}% → <output>${queued.rate}%</output> <span class="pill queued">ORDERED</span>` : `<output>${rate}%</output>`}</b><small>${esc(text)}</small></div>${control}${optionHelp(TAX_KINDS[kind].name, text, can !== true && can, !changeable && can === true && canSetTax(state, civId, kind, 100))}</div>`;
  }
  h += `<div class="sec">EXEMPTIONS</div>`;
  for (const e of EXEMPTIONS) {
    const on = T.exemptions.includes(e.id); const can = canSetExemption(state, civId, e.id, !on);
    h += `<div class="row ${on || can === true ? '' : 'locked'}"><div class="main"><b>${esc(e.name.toUpperCase())}${on ? ' <span class="pill">GRANTED</span>' : ''}</b></div>${orderBtn({ type: 'set_tax_exemption', exemptionId: e.id, on: !on }, on ? 'REVOKE' : 'GRANT', probe)}${optionHelp(e.name, e.text, can !== true && can)}</div>`;
  }
  const lim = loanLimit(state, civId, gross);
  h += `<div class="sec">LOANS ${optionHelp('Loans', `Borrow gold now and pay it back over ${LOANS.term} turns.`, { steps: ['Borrow only what you need.', 'Keep enough income to pay every turn.'], tip: `If you miss a payment, you lose ${Math.abs(LOANS.defaultStability)} stability for a while and get no loan for ${LOANS.creditBan} turns. Banking lowers the interest. Loans raise prices.` })}</div><p class="note">${T.debt ? `You owe ${T.debt.owed} gold and pay ${T.debt.perTurn} a turn for ${T.debt.turnsLeft} more turns. ` : 'You have no debt. '}You can borrow up to ${lim} gold at ${Math.round(T.rate * 100)}% interest.${T.creditBanUntil && T.creditBanUntil > state.turn ? ` Nobody lends to you until turn ${T.creditBanUntil}.` : ''}</p>`;
  if (lim >= 10) { const amt = Math.max(10, Math.round(lim * 0.25)), can = probe ? probe({ type: 'take_loan', amount: amt }) : true; h += `<div class="slide"><label>Amount <output>${amt} gold</output><input type="range" min="10" max="${lim}" step="1" value="${amt}" data-slide-text="" data-unit=" gold" aria-label="Loan in gold" ${can === true ? '' : 'disabled'}></label><button class="act" data-loan data-a="order" data-o='${esc(JSON.stringify({ type: 'take_loan', amount: amt }))}' ${can === true ? '' : `disabled title="${esc(can)}"`}>BORROW ${amt}</button></div>`; }
  if (T.debt) h += orderBtn({ type: 'repay_loan' }, `REPAY ${T.debt.owed} GOLD`, probe, true);
  h += `<div class="sec">INFLATION · ${T.inflation} ${optionHelp('Inflation', 'When prices rise, your gold buys less.', { steps: ['Pay back loans.', `Do not hoard: keep less gold than ${INFLATION.hoardTurns} turns of income.`, 'A Currency Reform lowers it by 15 at once.'], tip: `It falls by ${INFLATION.decay} a turn by itself, and faster with Banking and Economics.` })}</div><p class="note">${T.inflation ? `You earn ${Math.round(T.inflationLoss * 100)}% less gold because of it.` : 'Prices are stable.'}</p>`;
  if (T.inflation) h += orderBtn({ type: 'decision', decisionId: 'currency_reform' }, 'CURRENCY REFORM', probe);
  h += `<div class="sec">LAW UPKEEP ${optionHelp('Law upkeep', 'Your first law is free. Every other law costs influence for as long as it is in force.', { steps: ['Repeal laws you no longer need.'], tip: 'Civil Service and Bureaucracy each lower the cost by a quarter.' })}</div><p class="note">${T.lawUpkeep ? `Your laws cost ${T.lawUpkeep} influence a year.` : 'Your laws cost nothing yet.'}</p>`;
  return h;
}

/** R07 — the realm's faiths: shares by province, clergy ranks, the head of the faith, missions, institutions,
 *  pilgrimages. Buttons use the existing data-a="rel-act" dispatch (data-ract, data-target). */
export function religionPanelHtml(state, civId) {
  const civ = state.civilizations[civId]; if (!civ) return '';
  const f = FAITH_BY_ID[civ.faith];
  if (!f) return `<p class="note">Adopt a faith first. It then spreads through your land over time.</p>`;
  const act = (ract, label, target = '', help = '') => `<span class="tactic-action"><button class="act" data-a="rel-act" data-ract="${ract}"${target ? ` data-target="${esc(target)}"` : ''}>${label}</button>${help ? optionHelp(label, help) : ''}</span>`;
  const name = (tid) => state.cities?.[tid]?.name ?? terr(tid)?.name ?? tid;
  let h = `<div class="sec">${esc(f.name.toUpperCase())} · ${religiousUnity(state, civId)}% OF YOUR PEOPLE</div>`;
  h += optionHelp(f.name, isMissionaryFaith(civ.faith) ? 'Missions and clergy may work in foreign provinces.' : 'Missions and clergy work within your own realm.', `Clergy ranks: ${clergyLadder(civ.faith).join(' → ')}.`);
  const head = faithHeadOf(state, civ.faith); const H = FAITH_HEADS[civ.faith];
  if (H) {
    h += `<div class="sec">${esc(H.office.toUpperCase())} ${optionHelp(H.office, `The leader of this faith. The office goes to the nation of the faith that holds ${H.seats?.length ? H.seats.join(' or ') + ', or else to the one with' : ''} the most faithful.`, H.unique && 'Only the Pope can cast a ruler out of the church.')}</div><p class="note">${head ? `${esc(state.civilizations[head]?.displayName)} name${head === civId ? '' : 's'} the ${esc(H.title)}.` : 'Nobody holds this office.'}</p>`;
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
  h += `<div class="sec">${esc(INSTITUTIONS[kind].name.replace(/([^aeiou])y$/i, '$1ie').toUpperCase())}S ${optionHelp(INSTITUTIONS[kind].name, REL_ACTIONS.found_institution.text, 'Cost: 20 influence, 120 gold, 40 stone.')}</div>`;
  const cand = mine.filter(t => !t.faithInstitution && state.cities[t.id]).sort((a, b) => (b.pop || 0) - (a.pop || 0)).slice(0, 4);
  h += `<div class="acts">${cand.map(t => act('found_institution', `FOUND IN ${esc(name(t.id).toUpperCase())}`, t.id)).join('')}${act('pilgrimage', 'PILGRIMAGE · 60 GOLD', '', REL_ACTIONS.pilgrimage.text)}</div>`;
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
  h += `<div class="sec">DIPLOMATIC OPINION ${optionHelp('Opinion', 'The more they like you, the more they agree to.', 'Trading maps needs −15, trade −10, sharing intelligence 10, an alliance 35 (20 after a royal marriage) and disarmament 50.', { helps: DIPLOMACY_COUNTERS.low_opinion })}</div>`;

  }
  // claims, both ways
  const mine = claimsOf(state, viewerId, { holder: otherId }), theirs = claimsOf(state, otherId, { holder: viewerId });
  const forging = state.claimForge?.[viewerId];
  h += `<div class="sec">CLAIMS ${optionHelp('Claims', 'A claim says that a piece of land should be yours. It gives you a good reason for war.', { steps: ['Forge a claim on land at your border.', `Wait ${CLAIMS.forgeTurns} turns. The other nation will notice.`, 'Declare war for it, and take the land in the peace treaty.'], tip: `Claimed land costs ${Math.round((1 - CLAIMS.peaceDiscount) * 100)}% less in a peace treaty and settles ${CLAIMS.integrationBonus}% faster. You also get claims on land you lose, on your own people abroad and on holy places.` })}</div>`;
  for (const c of mine) h += `<div class="row"><div class="main"><b>${esc(name(c.tid).toUpperCase())}</b><span>Your claim: ${esc(claimKindName(c.kind))}${c.until ? ` · until turn ${c.until}` : ''}</span></div></div>`;
  for (const c of theirs) h += `<div class="row"><div class="main"><b>${esc(name(c.tid).toUpperCase())}</b><span>Their claim on your land: ${esc(claimKindName(c.kind))}${c.until ? ` · until turn ${c.until}` : ''}</span></div></div>`;
  if (forging) h += `<p class="note">Your officials are preparing a claim on ${esc(name(forging.tid))}. It is ready on turn ${forging.done}.</p>`;
  if (!mine.length && !theirs.length && !forging) h += '<p class="note">Neither side claims the other\'s land.</p>';

  const acts = [];
  if (mine.length || forging?.target === otherId) acts.push(orderBtn({ type: 'diplomacy', action: 'renounce_claims', targetCivId: otherId }, `${dipIcon('renounce_claims')} RENOUNCE CLAIMS · +${Math.min(CLAIMS.renounceCap, Math.max(1, mine.length) * CLAIMS.renounceOpinion)} THEIR OPINION`, probe));
  if (rel.status !== 'war') {
    const seen = new Set(); const cand = [];
    for (const t of Object.values(state.territories)) if (t.owner === viewerId) for (const n of [...(terr(t.id)?.adj || []), ...(terr(t.id)?.sea || [])]) {
      if (seen.has(n) || state.territories[n]?.owner !== otherId) continue; seen.add(n);
      if (canForgeClaim(state, viewerId, n) === true) cand.push(n);
    }
    cand.sort((a, b) => (state.territories[b].pop || 0) - (state.territories[a].pop || 0) || (a < b ? -1 : 1));
    const cost = forgeCost(state, viewerId).influence;
    for (const tid of cand.slice(0, 4)) acts.push(orderBtn({ type: 'diplomacy', action: 'fabricate_claim', targetCivId: otherId, territoryId: tid }, `${dipIcon('fabricate_claim')} FORGE CLAIM · ${esc(name(tid).toUpperCase())} · ✶${cost}`, probe));
  }
  if (acts.length) h += `<div class="acts">${acts.join('')}</div>`;

  // war goals
  if (rel.status === 'war') {
    const g = warGoalOf(rel);
    h += `<div class="sec">WAR GOAL ${optionHelp('War goal', 'What this war is about. Reaching it in the peace treaty brings influence and stability.', { tip: 'You are not punished if you miss it. A defender who holds out gains heart.' })}</div>`;
    if (!g) h += '<p class="note">This war began without a stated goal.</p>';
    else {
      const who = g.by === viewerId ? 'Yours' : g.joined ? 'An ally\'s war' : 'Theirs';
      const held = goalHeld(state, rel);
      const W = WAR_GOALS[g.id];
      h += `<div class="row"><div class="main"><b>${esc(goalName(state, g).toUpperCase())}</b><span>${who}${g.joined ? '' : ` · ${held ? 'within reach' : 'not yet met'}`}${g.target && W?.scoreCap ? ` · holding it adds war score each turn (${g.score || 0} of ${W.scoreCap})` : ''}</span><span class="cost">${esc(W?.text || '')}</span></div></div>`;

    }
  } else if (!compact && rel.status !== 'alliance') {
    h += `<div class="sec">DECLARE WAR · CHOOSE A GOAL ${optionHelp('Declaring war', 'The goal says what you want. A good reason costs you fewer friends.', { helps: DIPLOMACY_COUNTERS.conquest })}</div>`;
    for (const g of availableWarGoals(state, viewerId, otherId)) {
      const o = { type: 'diplomacy', action: 'declare_war', targetCivId: otherId, warGoal: g.id, ...(g.target ? { goalTarget: g.target } : {}) };
      const costs = [g.aggression ? `neighbors −${g.aggression} opinion of you` : 'neighbors do not mind', g.victim ? `they −${-g.victim} more` : '', g.stability ? `${g.stability} stability for 6 turns (not for militarist governments)` : '', g.justified ? 'a good reason: the war costs you half the stability' : ''].filter(Boolean).join(' · ');
      const ok = g.ok === true;
      h += `<div class="row${ok ? '' : ' locked'}"><div class="main"><b>${esc(g.name.toUpperCase())}</b><span>${esc(g.text)}${g.why ? ` (${esc(g.why)})` : ''}</span><span class="cost">${esc(costs)}${ok ? '' : ` · ${esc(g.ok)}`}</span></div>${ok ? orderBtn(o, 'WAR ✶'+orderCost(state,{...o,civId:viewerId}).influence, probe) : ''}</div>`;
    }

  }
  return h;
}


/** Espionage refinement — your spy network in one nation, its growth, and every operation with its odds or the
 *  reason it is closed. Buttons use the existing one-tap dispatch (data-a="covert-op" data-c data-op). */
export function espionagePanelHtml(state, civId, targetId) {
  const them = state.civilizations[targetId]; if (!them || !state.civilizations[civId]) return '';
  const lvl = networkLevel(state, civId, targetId);
  const pct = (x) => `${Math.round(x * 100)}%`;
  let h = `<div class="sec">SPY NETWORK IN ${esc(them.displayName.toUpperCase())} · ${Math.round(lvl)} OF ${NETWORK.cap} ${optionHelp('Your spies here', 'A larger network opens bigger missions and is caught less often.', { steps: ['Set up a network. It grows every turn.', 'Run a mission when its chance is good.', 'Look at their lands once the network is deep enough.'], tip: `You can have ${networkSlots(state, civId)} networks at a time and use ${networksOf(state, civId).length}.` })}</div>`;
  h += `<p class="note">${lvl ? `Grows by ${networkGrowth(state, civId, targetId)} a turn. Your skill: ${tradecraft(state, civId)}. Their defense: ${counterIntel(state, targetId)}.${lvl >= NETWORK.revealAt ? ' You can see their lands.' : ` At ${NETWORK.revealAt} you see their lands.`}` : 'You have no spies here yet.'}</p>`;
  h += COVERT_OPS.map(op => {
    const ok = covertOpReady(state, civId, targetId, op.id);
    const c = covertOpCost(state, civId, op.id); const od = covertOdds(state, civId, targetId, op.id);
    return `<div class="row${ok === true ? '' : ' locked'}"><div class="main"><b>${op.icon || ''} ${esc(op.name.toUpperCase())}</b><span>${esc(op.text)}</span><span class="cost">${c.gold} gold · ✶${c.influence} · ${pct(od.success)} success · ${od.detect ? `${pct(caughtChance(od))} caught` : 'cannot be caught'}${op.network && !/network/i.test(String(ok)) ? ` · needs network ${op.network}` : ''}${ok === true ? '' : ` · ${esc(ok)}`}</span></div>${ok === true ? `<button class="act" data-a="covert-op" data-c="${esc(targetId)}" data-op="${esc(op.id)}">RUN</button>` : ''}</div>`;
  }).join('');
  h += `<div class="sec">COUNTERINTELLIGENCE ${optionHelp('Counterintelligence', 'Other nations spy on you too. This is how you stop them.', { helps: ESPIONAGE_COUNTERS.foreign_spies })}</div>`;
  return h;
}
