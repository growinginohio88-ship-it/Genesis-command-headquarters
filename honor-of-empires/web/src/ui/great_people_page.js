/**
 * The Great People page: one long list with the strong and weak sides of everybody, the posts that stand empty with the
 * best person for each, and the people you can call. It scrolls as a whole (SCROLL_PAGES in ui_map.js).
 * Rules: sim/great_people.js. Nothing here changes the campaign: buttons carry orders to the usual click handler.
 */
import { deedList } from './deeds_ui.js';
import { UNIT_BY_ID } from '../data/rules.js';
import { personRankDisplay } from './rank_badges.js';
import { militaryBranch } from '../data/military_ranks.js';
import { TRAIT_BY_ID } from '../data/cultures.js';
import { COUNCIL_SEATS } from '../data/council.js';
import { isSeatUnlocked } from '../sim/council.js';
import { councilSeatTitle, unlockedGovernmentSeats } from '../sim/government_councils.js';
import { maxJuniorCommanders } from '../sim/command_structure.js';
import { personAttributes, ATTRIBUTE_KEYS } from '../sim/person_attributes.js';
import { listCandidates, poolTarget, careerProgress, recruitCost, candidateFee, activePeopleCap, clergyPosts, postNeeds, byFit, openGovernorships } from '../sim/great_people.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const NAME = { statecraft: 'Statecraft', military: 'Military', education: 'Education', faith: 'Faith' };
const icon = k => './src/assets/' + (k === 'faith' ? 'ui/cross.svg' : 'phase104/attribute_' + k + '.webp');
const orderAttr = o => `data-a="order" data-o='${esc(JSON.stringify(o))}'`;

/** What a number means: strong, moderate or weak. */
export const ratingOf = n => n >= 70 ? 'strong' : n >= 45 ? 'moderate' : 'weak';
/** Four ratings, each with its number and its word, so colour is never the only sign. */
export function ratingChips(person, focus = '') {
  const A = personAttributes(person);
  return `<div class="gpp-rates">${ATTRIBUTE_KEYS.map(k => { const r = ratingOf(A[k]); return `<span class="gpp-rate ${r}${k === focus ? ' focus' : ''}" aria-label="${NAME[k]} ${A[k]}, ${r}" title="${NAME[k]}"><img src="${icon(k)}" alt=""><b>${A[k]}</b><i>${r}</i></span>`; }).join('')}</div>`;
}
const SORTS = [['best', 'Best first'], ['free','Free first'], ...ATTRIBUTE_KEYS.map(k => [k, NAME[k]])];
const top = p => Math.max(...Object.values(personAttributes(p)));
const sorter = sort => sort==='free'?(a,b)=>candidateFee(a)-candidateFee(b)||top(b)-top(a)||a.name.localeCompare(b.name):NAME[sort] ? (a, b) => personAttributes(b)[sort] - personAttributes(a)[sort] || a.name.localeCompare(b.name)
  : (a, b) => (b.historical === true) - (a.historical === true) || (b.tier || 1) - (a.tier || 1) || top(b) - top(a) || a.name.localeCompare(b.name);

const free = g => (!g.role || g.role === 'none')&&!g.assignment;
function postName(state, g) {
  if (free(g)) return 'Free';
  if (g.role === 'governor') return 'Governor of ' + (state.cities?.[g.assignment]?.name || g.assignment);
  if (g.role === 'general') return state.armies?.[g.assignment]?.name || 'Commander';
  if (g.role === 'council') return councilSeatTitle(state, g.civId, g.assignment);
  return { leader: 'Leader', clergy: 'Clergy', junior_commander: 'Junior commander', front_commander: 'Army group commander' }[g.role] || g.role;
}

/**
 * Every post that stands empty, with one suggestion each: the best free person, or else the best candidate to call.
 * Nobody is suggested twice, so the whole list can be filled at once.
 */
export function emptyPosts(state, civId) {
  const people = Object.values(state.greatPeople || {}).filter(g => g.civId === civId && g.alive);
  const council = state.councils?.[civId] || {}, posts = [];
  if(!state.greatPeople?.[state.civilizations[civId].leaderGpId]?.alive)posts.push({kind:'leader',id:civId,name:'Chief adviser',order:{type:'assign_gp',role:'leader',targetId:civId}});
  for (const seat of [...unlockedGovernmentSeats(state, civId), ...COUNCIL_SEATS.filter(s => isSeatUnlocked(state, civId, s))])
    if (!state.greatPeople?.[council[seat.id]]?.alive) posts.push({ kind: 'council', id: seat.id, name: councilSeatTitle(state, civId, seat.id), order: { type: 'assign_council', seatId: seat.id } });
  const size = a => Object.values(a.units || {}).reduce((x, y) => x + y, 0);
  for (const a of Object.values(state.armies || {}).filter(a => a.owner === civId && !state.greatPeople?.[a.generalId]?.alive).sort((a, b) => size(b) - size(a)))
    posts.push({ kind: 'general', id: a.id, name: a.name, order: { type: 'assign_gp', role: 'general', targetId: a.id } });
  const jrCap=maxJuniorCommanders(state,civId);
  for(const a of Object.values(state.armies||{}).filter(a=>a.owner===civId)){
    const filled=new Set((a.juniorIds||[]).filter(id=>{const g=state.greatPeople?.[id];return g?.alive&&g.civId===civId&&g.role==='junior_commander'&&g.assignment===a.id;})).size;
    for(let i=filled;i<jrCap;i++)posts.push({kind:'junior_commander',id:a.id,name:a.name+' · Junior officer '+(i+1),order:{type:'assign_gp',role:'junior_commander',targetId:a.id}});
  }
  for(const f of Object.values(state.fronts||{}).filter(f=>f.owner===civId&&!state.greatPeople?.[f.commanderId]?.alive))posts.push({kind:'front_commander',id:f.id,name:f.name||'Army group',order:{type:'assign_gp',role:'front_commander',targetId:f.id}});
  for (const t of openGovernorships(state, civId)) posts.push({ kind: 'governor', id: t.id, name: state.cities[t.id].name || t.id, order: { type: 'assign_gp', role: 'governor', targetId: t.id } });
  const temples = Object.values(state.territories || {}).filter(t => t.owner === civId && state.cities?.[t.id] && !state.cities[t.id].ruins && !people.some(g => g.role === 'clergy' && g.assignment === t.id)).sort((a, b) => (b.pop || 0) - (a.pop || 0));
  const clergy = Math.min(temples.length, Math.max(0, clergyPosts(state, civId) - people.filter(g => g.role === 'clergy').length));
  for (const t of temples.slice(0, clergy)) posts.push({ kind: 'clergy', id: t.id, name: 'Clergy in ' + (state.cities[t.id].name || t.id), order: { type: 'assign_gp', role: 'clergy', targetId: t.id } });
  const stock=state.resources?.[civId]?.influence||0;
  let ready = people.filter(free), pool = posts.length > ready.length ? listCandidates(state, civId) : [];
  for (const p of posts) {
    p.needs = postNeeds(state, civId, p.kind, p.id);
    const g = ready.sort(byFit(p.needs))[0], c = g ? null : pool.sort((a,b)=>(candidateFee(a)>stock)-(candidateFee(b)>stock)||byFit(p.needs)(a,b))[0];
    if (g) { p.person = g; ready = ready.filter(x => x !== g); p.order = { ...p.order, gpId: g.id }; }
    else if (c) { p.candidate = c; pool = pool.filter(x => x !== c); }
  }
  return posts;
}

const KIND = { leader:'Chief adviser', council: 'Council', general: 'Armies and fleets', junior_commander:'Junior officers',front_commander:'Army groups',governor: 'Cities', clergy: 'Clergy' };
const portrait = (art, g, civ) => art ? `<span class="gpp-face"><img src="${art(g, civ)}" alt="" loading="lazy"></span>` : '';

function serving(state, civ, people, sort, art) {
  if (!people.length) return '<p class="note">Nobody serves you yet. Call somebody from CANDIDATES.</p>';
  return `<div class="gpp-list">${people.slice().sort(sorter(sort)).map(g => {
    const p = careerProgress(g), id = esc(g.id), officer = ['general', 'junior_commander', 'front_commander'].includes(g.role);
    return `<details class="phase102-person gpp-card${free(g) ? ' free' : ''}"><summary>${portrait(art, g, civ)}<div class="main"><b class="rc08-name-pair"><span>${esc(g.name)}${g.historical ? ' ★' : ''}</span><button class="phase6-pencil" data-a="rename" data-kind="gp" data-id="${id}" aria-label="Rename ${esc(g.name)}">✎</button></b><small>${esc(TRAIT_BY_ID[g.trait]?.name || g.trait)} · <strong>${esc(postName(state, g))}</strong> · Tier ${p.tier}/5</small>${officer ? personRankDisplay(g, civ, militaryBranch(state.armies?.[g.assignment], UNIT_BY_ID)) : ''}</div>${free(g) ? `<button class="act primary sm" data-a="gp-position" data-role="any" data-gp="${id}">GIVE A POST</button>` : ''}${ratingChips(g, sort)}</summary>${deedList(g)}<div class="acts">${[['council', 'COUNCILLOR'], ['clergy', 'CLERGY'], ['general', 'COMMANDER'], ['governor', 'GOVERNOR']].map(([r, l]) => `<button class="act" data-a="gp-position" data-role="${r}" data-gp="${id}">${l}</button>`).join('')}${free(g) || g.role === 'leader' ? '' : `<button class="act" ${orderAttr({ type: 'assign_gp', gpId: g.id, role: 'none' })}>RELIEVE</button>`}</div></details>`;
  }).join('')}</div>`;
}

function vacancies(state, civ, posts, base) {
  const ready = posts.filter(p => p.person).length, stock = state.resources?.[civ.id]?.influence || 0, full=Object.values(state.greatPeople||{}).filter(g=>g.alive&&g.civId===civ.id).length>=activePeopleCap(state,civ.id);
  let h = '';
  h += `<div class="row gpp-choice"><div class="main"><b>COURT RECRUITMENT</b><span>Fill vacant offices automatically using free candidates or affordable talent.</span></div><button class="act" ${orderAttr({type:'set_gp_automation',enabled:!civ.gpAutomation})} aria-pressed="${!!civ.gpAutomation}">${civ.gpAutomation?'TURN OFF':'TURN ON'}</button></div>`;
  if (!posts.length) return h + '<p class="note">Every post is filled.</p>';
  if (ready > 1) h += `<div class="acts"><button class="act primary" data-a="gp-fill">APPOINT ALL ${ready} SUGGESTED</button></div>`;
  for (const kind of Object.keys(KIND)) {
    const list = posts.filter(p => p.kind === kind); if (!list.length) continue;
    h += `<div class="sec">${KIND[kind].toUpperCase()} · ${list.length} EMPTY</div><div class="gpp-list">${list.map(p => {
      const who = p.person || p.candidate, n = who && personAttributes(who)[p.needs.key], cost = p.candidate && base + candidateFee(p.candidate);
      const say = who ? `${p.person ? 'Best free' : 'Best candidate'}: <strong>${esc(who.name)}</strong> · ${NAME[p.needs.key]} ${n} <i class="gpp-word ${ratingOf(n)}">${ratingOf(n)}</i>` : 'Nobody is free, and nobody is waiting to be called.';
      const go = p.person ? `<button class="act primary sm" ${orderAttr(p.order)}>APPOINT</button>` : p.candidate ? `<button class="act primary sm" data-a="gp-call" data-serial="${p.candidate.serial}" data-kind="${p.kind}" data-id="${esc(p.id)}" ${!full&&stock >= cost ? '' : `disabled title="${full?'Every service and reserve place is filled':`Needs ${cost} influence`}"`}>CALL ${cost?'✶'+cost:'· FREE'}</button>` : '';
      return `<div class="row gpp-post"><div class="main"><b>${esc(p.name)}</b><span>${say}</span></div>${go}${p.kind === 'clergy' ? '' : `<button class="act sm" data-a="gp-pick" data-kind="${p.kind}" data-id="${esc(p.id)}">OTHERS</button>`}</div>`;
    }).join('')}</div>`;
  }
  return h;
}

/**
 * GOVERNORS: every city of the nation on one page, with who rules it. A large nation fills them all with one button,
 * or lets its leader do it every turn (CEO, 2 January 2027).
 */
export function governorsHtml(state, civ, posts, base, art) {
  const leader = state.greatPeople?.[civ.leaderGpId], on = !!civ.leaderPicksGovernors, stock = state.resources?.[civ.id]?.influence || 0;
  const cities = Object.values(state.territories || {}).filter(t => t.owner === civ.id && state.cities?.[t.id] && !state.cities[t.id].ruins).sort((a, b) => (b.pop || 0) - (a.pop || 0) || (a.id < b.id ? -1 : 1));
  if (!cities.length) return '<p class="note">You have no cities to govern yet.</p>';
  const empty = new Map(posts.filter(p => p.kind === 'governor').map(p => [p.id, p])), ready = [...empty.values()].filter(p => p.person || p.candidate && base + candidateFee(p.candidate) <= stock).length;
  let h = `<div class="row gpp-choice"><div class="main"><b>LET OUR LEADER CHOOSE GOVERNORS${on ? ' <span class="pill ally">ON</span>' : ''}</b><span>${leader?.alive ? `Every turn ${esc(leader.name)} sends free people to cities without a governor, the best to the largest. Nobody is moved from a post you gave them.` : 'Your nation has no leader now. A leader must take office first.'}</span></div><button class="act sm${on ? '' : ' primary'}" ${orderAttr({ type: 'set_governor_choice', enabled: !on })} ${leader?.alive || on ? '' : 'disabled'} aria-pressed="${on}">${on ? 'I WILL CHOOSE' : 'TURN ON'}</button></div>`;
  if (ready) h += `<div class="acts"><button class="act primary" data-a="gp-fill" data-kind="governor">APPOINT ${ready} GOVERNOR${ready > 1 ? 'S' : ''} NOW</button></div>`;
  const rows = [...cities].sort((a, b) => empty.has(b.id) - empty.has(a.id));
  return h + `<div class="sec">${cities.length - empty.size} OF ${cities.length} CITIES HAVE A GOVERNOR</div><div class="gpp-list">${rows.map(t => {
    const g = empty.has(t.id) ? null : state.greatPeople?.[t.governorId], who = g || empty.get(t.id)?.person || empty.get(t.id)?.candidate, n = who && personAttributes(who).statecraft;
    return `<div class="row gpp-post gpp-gov${g ? '' : ' empty'}">${g ? portrait(art, g, civ) : ''}<div class="main"><b>${esc(state.cities[t.id].name || t.id)}</b><span>${g ? `<strong>${esc(g.name)}</strong> · Statecraft ${n} <i class="gpp-word ${ratingOf(n)}">${ratingOf(n)}</i>` : who ? `No governor. Best choice: <strong>${esc(who.name)}</strong> · Statecraft ${n}` : 'No governor, and nobody is free.'}</span></div>${g ? `<button class="phase6-pencil" data-a="rename" data-kind="gp" data-id="${esc(g.id)}" aria-label="Rename ${esc(g.name)}">✎</button>` : ''}<button class="act sm${g ? '' : ' primary'}" data-a="gp-pick" data-kind="governor" data-id="${esc(t.id)}">${g ? 'CHANGE' : 'CHOOSE'}</button></div>`;
  }).join('')}</div>`;
}

/** A row for somebody who waits to be called. */
export function candidateRow(c, cost, stock, full, button = null, focus = '') {
  const T = TRAIT_BY_ID[c.trait];
  const attr = button || orderAttr({ type: 'seek_great_person', candidate: c.serial });
  return `<div class="gpp-card gpp-cand"><div class="main"><b>${esc(c.name)}${c.historical ? ' <span class="pill">LEGENDARY</span>' : ''}</b><small>${esc(T?.name || c.trait)} · starts at tier ${c.tier}/5 · ${cost?'Influence '+cost:'No influence cost'}</small></div><button class="act primary sm" ${attr} ${full || stock < cost ? `disabled title="${full ? 'Every post and reserve place is filled' : `Needs ${cost} influence`}"` : ''}>${button ? 'CALL AND APPOINT' : 'CALL'} ${cost?'✶'+cost:'· FREE'}</button>${ratingChips(c, focus)}</div>`;
}

export function greatPeoplePageHtml(state, civId, { portraitArt, view = 'serving', sort = 'best' } = {}) {
  const civ = state.civilizations[civId], people = Object.values(state.greatPeople || {}).filter(g => g.civId === civId && g.alive);
  const cap = activePeopleCap(state, civId), waiting = state.talent?.[civId]?.pool?.length || 0, posts = emptyPosts(state, civId), base = recruitCost(state, civId, null, true), stock = state.resources?.[civId]?.influence || 0;
  const ruled = Object.values(state.territories || {}).filter(t => t.owner === civId && state.cities?.[t.id] && !state.cities[t.id].ruins);
  const tabs = [['serving', 'SERVING', `${people.length}/${cap}`], ['governors', 'GOVERNORS', `${ruled.filter(t => state.greatPeople?.[t.governorId]?.alive).length}/${ruled.length}`], ['posts', 'EMPTY POSTS', posts.length], ['pool', 'CANDIDATES', `${waiting}/${poolTarget(state, civId)}`]];
  let h = `<div class="gpp"><div class="gpp-bar"><div class="gpp-tabs" role="tablist">${tabs.map(([id, l, n]) => `<button role="tab" aria-selected="${id === view}" data-a="people-view" data-view="${id}">${l} <b>${n}</b></button>`).join('')}</div>${view === 'posts' || view === 'governors' ? '' : `<label class="gpp-sort">Sort <select data-people-sort>${SORTS.map(([id, l]) => `<option value="${id}" ${id === sort ? 'selected' : ''}>${l}</option>`).join('')}</select></label>`}</div>`;
  if (view === 'posts') h += vacancies(state, civ, posts, base);
  else if (view === 'governors') h += governorsHtml(state, civ, posts, base, portraitArt);
  else if (view === 'pool') {
    const full = people.length >= cap;
    h += '<p class="note">Tier I–II: free. Tier III–V and legendary candidates cost influence.</p>'+(full ? '<p class="note">Every post and reserve place is filled. A new city, army or council seat makes room.</p>' : '') + (waiting ? `<div class="gpp-list">${listCandidates(state, civId).sort(sorter(sort)).map(c => candidateRow(c, base + candidateFee(c), stock, full, null, sort)).join('')}</div>` : '<p class="note">Nobody is waiting yet. New people appear every turn.</p>');
  } else h += serving(state, civ, people, sort, portraitArt);
  return h + '</div>';
}

/** The best candidates for one post, shown under the free people when you choose somebody for it. */
export function candidatesForPost(state, civId, kind, id, max = 6) {
  const needs = postNeeds(state, civId, kind, id), base = recruitCost(state, civId, null, true), stock = state.resources?.[civId]?.influence || 0;
  const full = Object.values(state.greatPeople || {}).filter(g => g.civId === civId && g.alive).length >= activePeopleCap(state, civId);
  const list = listCandidates(state,civId).sort((a,b)=>(candidateFee(a)>stock)-(candidateFee(b)>stock)||byFit(needs)(a,b));
  const row=c=>candidateRow(c,base+candidateFee(c),stock,full,`data-a="gp-call" data-serial="${c.serial}" data-kind="${esc(kind)}" data-id="${esc(id)}"`,needs.key);
  return list.length?'<div class="sec">CALL SOMEBODY NEW</div><div class="gpp-list">'+list.slice(0,max).map(row).join('')+'</div>'+(list.length>max?'<details><summary>ALL '+list.length+' CANDIDATES</summary><div class="gpp-list">'+list.slice(max).map(row).join('')+'</div></details>':''):'';
}
