/**
 * What needs you this turn, told by the bell (CEO, 28 Dec 2026: "utilize the bell at the top left for notifications like
 * that"). Nothing lies over the map: the bell carries the number, and opens on the matters themselves, the gravest first,
 * each one tap away. The turn ends with the play button at the top.
 */
import { courtView } from '../sim/succession.js';
import { isFleet, isAirGroup, realmYield } from '../sim/effects.js';
import { studyChoice } from '../sim/council_help.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
/** One stable, actionable issue per underlying problem, in urgency order. */
export function matterGuidance(go, key) {
  if(go.event)return {why:'This historical event needs a decision.',next:'Read the choices and their effects.',consequence:'Your choice can change the campaign.'};
  if(go.kind==='court')return {why:'The realm needs a functioning leader.',next:'Open the court and decide who leads.',consequence:'The leadership question remains unresolved.'};
  if(go.kind==='combat')return {why:'Your formations are already engaged.',next:'Review the battle and choose a phase or delegate it.',consequence:'An unresolved fight can cost troops and land.'};
  if(go.siege)return {why:'An enemy is surrounding your city.',next:'Review the siege, defenders and relief forces.',consequence:'A prolonged siege can cost the city.'};
  if(go.army)return {why:'An idle army is not helping the war.',next:'Choose a valid order or set its delegation.',consequence:'The enemy may gain time and territory.'};
  if(key==='gold')return {why:'Expenses exceed income.',next:'Review the balance, taxes and spending.',consequence:'Your treasury can run dry.'};
  if(key==='food')return {why:'The realm has exhausted its food reserve.',next:'Open the economy and check food production and use.',consequence:'Shortages can harm growth and military supply.'};
  if(key==='stability')return {why:'The realm is unstable.',next:'Review stability causes, taxes and governance.',consequence:'Unrest and rebellion may follow.'};
  if(go.go==='research')return {why:'No technology is being researched.',next:'Choose an available technology or research path.',consequence:'New capabilities and the next age are delayed.'};
  if(go.go==='cities')return {why:'Available city work is going unused.',next:'Open a city and choose construction or recruitment.',consequence:'Your economy and forces develop more slowly.'};
  if(go.go==='diplomacy')return {why:'Another nation is waiting for an answer.',next:'Read the offer, then accept or decline.',consequence:'The offer will expire if left unanswered.'};
  if(go.go==='military')return {why:'Enemy forces threaten your homeland.',next:'Review forces and the threatened border.',consequence:'An undefended homeland may be lost.'};
  return {why:'This matter needs your attention.',next:'Review the related page.',consequence:'The problem may remain unresolved.'};
}
export function mattersOf(ui) {
  const st = ui.st, pid = ui.s.playerId, civ = st.civilizations[pid], out = new Map();
  const add = (id, level, text, act, go, help = false) => {
    const prior=out.get(id); if(prior&&prior.level>=level)return;
    out.set(id,{id,level,text,act,go,help,...matterGuidance(go,id)});
  };
  if (!civ?.alive) return [];
  const ev = st.histEvents?.pending?.[pid], review = ui.turnReview();
  for (const x of review.crit) {
    const key=x.kind || (x.siege?'siege:'+x.siege : /food/i.test(x.text)?'food':/instability/i.test(x.text)?'stability':'critical:'+x.go+':'+x.text);
    const go=key==='food'?{...x,go:'economy',tab:'balance'}:key==='stability'?{...x,tab:'stability'}:x;
    add(key,3,x.text,{combat:'COMMAND',court:'CHOOSE'}[x.kind]||(x.siege?'RELIEVE':'REVIEW'),go);
  }
  if (ev) add('event', 3, `${ev.title}: they wait for your answer.`, 'ANSWER', { event: ev });
  if (civ.offers?.length) { const o = civ.offers[0], who = st.civilizations[o.fromCivId]?.displayName; add('offer', 2, civ.offers.length > 1 ? `${civ.offers.length} nations wait for an answer.` : `${who || 'A nation'} has made you an offer.`, 'READ', { go: 'diplomacy',tab:'offers' }); }
  const wars = Object.entries(st.diplomacy || {}).filter(([k, r]) => r.status === 'war' && k.split('|').includes(pid));
  if (wars.length) { const idle = Object.values(st.armies || {}).filter(a => a.owner === pid && !a.order && !isFleet(a) && !isAirGroup(a) && (a.morale ?? 70) >= 45 && !a.auto && !Object.values(st.activeEngagements||{}).some(e=>[...(e.attackerArmyIds||[]),...(e.defenderArmyIds||[])].includes(a.id))); if (idle.length) add('idle', 2, idle.length === 1 ? `${idle[0].name} stands idle in wartime.` : `${idle.length} armies stand idle in wartime.`, 'ORDER', { army: idle[0].id }); }
  const y = realmYield(st, pid); if (y.gold < y.upkeepGold) add('gold', 2, 'You spend more gold than you earn.', 'FIX', { go: 'economy',tab:'balance' });
  for (const x of review.info) add(x.go, 1, x.text.replace(/\.$/, '') + '.', x.go === 'research' ? 'CHOOSE' : 'BUILD', x, x.go !== 'research' || !!studyChoice(st, pid));
  return [...out.values()].sort((a,b)=>b.level-a.level);
}
/** Council advice is read-only until a player deliberately chooses a route or runs authorized duties. */
export function councilGuidanceHtml(list) {
 const card=x=>`<article class="u03-advice l${x.level}"><b>${x.level===3?'URGENT':x.level===2?'ATTENTION':'SUGGESTION'} · ${esc(x.text)}</b><p><strong>Why:</strong> ${esc(x.why)}</p><p><strong>Next:</strong> ${esc(x.next)}</p><p><strong>If ignored:</strong> ${esc(x.consequence)}</p><button class="act primary" data-a="council-matter" data-id="${esc(x.id)}">${esc(x.act)}</button></article>`;
 return `<section class="u03-briefing"><h3>COUNCIL BRIEFING</h3>${list.length?list.slice(0,3).map(card).join('')+(list.length>3?`<details><summary>${list.length-3} other matters</summary>${list.slice(3).map(card).join('')}</details>`:''):'<p class="note">No urgent matters. Review the offices below or choose your own goals.</p>'}<p class="note">You remain in charge. Set an office to Manual to give its orders yourself. Ask mode waits for your approval.</p>${list.some(x=>x.help)?'<button class="act" data-a="council-run">RUN AUTHORIZED DUTIES</button>':''}<button class="act" data-a="automation-management">REVIEW DELEGATION</button></section>`;
}
/** The top of the bell's list: every matter as one row, and the council at the end when it can take some of them. */
export function needsHtml(list) {
  if (!list.length) return '';
  return `<div class="needs-rows">${list.map((x, i) => `<button class="needs-row l${x.level}" data-needs="${i}"><span>${esc(x.text)}</span><b>${x.act === 'BUILD' ? '<i class="hammer" role="img" aria-label="Build"></i>' : x.act}</b></button>`).join('')}`
    + (list.some(x => x.help) ? '<button class="needs-row council" data-needs="council"><span>Review council advice and delegation.</span><b>COUNCIL</b></button>' : '') + '</div>';
}
/** The number the bell carries: what cannot wait, not every idle workshop. */
export const urgentCount = list => list.filter(x => x.level > 1).length;
export { courtView };
