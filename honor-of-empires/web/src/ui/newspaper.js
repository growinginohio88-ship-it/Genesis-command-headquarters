/**
 * The newspaper of the player's capital (CEO, 2 January 2027: "make sure it looks like a real newspaper and still shows
 * events and information"): a masthead, one lead story with its picture, short columns from home and abroad, and the
 * nation's figures beside them. It prints only what the nation can know. Styles: newspaper.css.
 */
import { ERA_BY_ID } from '../data/rules.js';
import { yearLabel } from '../sim/util.js';
import { eraBannerArt } from './art.js';
import { eventStillSrc } from './event_art.js';
import { phase102Banner } from './phase102_art.js';

/** The paper belongs to the capital and speaks for its government, so its name and motto change with the nation. */
const NAME = [c => `The Word of ${c}`, c => `The Tablets of ${c}`, c => `The ${c} Chronicle`, c => `The ${c} Chronicle`, c => `The ${c} Gazette`, c => `The ${c} Times`, c => `The ${c} Tribune`, c => `${c} Orbital News`];
const royal = (c, age) => age >= 4 && age <= 5 ? `The Royal ${c} Gazette` : null;
const VOICE = {
  tribal_council: [null, 'Heard at the council fire'], chiefdom: [null, 'With the chief’s leave'], tribal_despotism: [null, 'As the warlord commands'], tribal_horde: [null, 'Carried by the swiftest riders'],
  monarchy: [royal, 'By royal appointment'], feudal_monarchy: [royal, 'By leave of the crown and its lords'], absolute_monarchy: [royal, 'By royal command'], constitutional_monarchy: [royal, 'For crown and parliament'],
  despotic_empire: [(c, age) => age >= 4 ? 'The Imperial Gazette' : null, 'By order of the throne'], theocracy: [(c, age) => age >= 4 ? `The ${c} Messenger` : null, 'In faith and truth'],
  republic: [null, 'For the citizens of the republic'], city_state: [null, 'For the free citizens of the city'], democratic_republic: [null, 'Free, fair and first with the news'],
  vanguard_state: [(c, age) => age >= 4 ? 'The People’s Voice' : null, 'All news serves the people'], military_junta: [(c, age) => age >= 4 ? `The ${c} Sentinel` : null, 'Approved by the high command'],
  corporate_directorate: [(c, age) => age >= 4 ? `The ${c} Ledger` : null, 'News for those who own the future'], planetary_hegemony: [() => 'The Hegemony Herald', 'One world, one page'], synth_collective: [() => 'The Consensus', 'Agreed by all'],
};
const AGES = ['ancient', 'bronze', 'iron', 'medieval', 'renaissance', 'industrial', 'modern', 'future'];
const PRICE = { ancient: 'Told for a meal', bronze: 'One shekel', iron: 'One denarius', medieval: 'One silver penny', renaissance: 'Two florins', industrial: 'One penny', modern: 'Ten cents', future: 'Free on all channels' };
/* A paper lives off its small notices. */
const NOTICE = {
  ancient: ['Flint knapper seeks apprentice. Steady hands only.', 'Found by the river: one good axe. Describe it to claim it.', 'Goats to trade for seed grain before the rains.'],
  bronze: ['Bronze smith buys old tools at a fair weight.', 'Scribe wanted. Must know two hundred signs.', 'Fine dyed wool, newly landed at the quay.'],
  iron: ['Olive oil of the first pressing, by the jar.', 'Retired soldier teaches the sword. Mornings.', 'Villa to let, with vineyard and a view of the sea.'],
  medieval: ['Armor mended while you wait, by the east gate.', 'Pilgrims! Clean beds and honest ale at the Bell.', 'Warhorse for sale. Calm in all but thunder.'],
  renaissance: ['Portraits painted in oils. A true likeness or no fee.', 'New maps of distant coasts, corrected this year.', 'Coffee, the wholesome new drink, now served.'],
  industrial: ['Patent boots, guaranteed for one thousand miles.', 'Express rail to the coast. Return on the same day.', 'Doctor Hale’s Tonic restores vigor and good temper.'],
  modern: ['Radio sets on easy terms. Hear the world tonight.', 'Learn to fly. Evening classes at the airfield.', 'The new motor car: more room, more road, less fuel.'],
  future: ['Window seats to Luna. Book two orbits ahead.', 'Old memories restored and backed up. Discreet.', 'Hydroponic tomatoes. Real soil taste, no soil.'],
};
/** Name, motto and price of the paper printed in the player's capital today. */
export function mastheadOf(st, pid) {
  const civ = st.civilizations?.[pid], era = st.calendar?.eraId || 'ancient', age = Math.max(0, AGES.indexOf(era)), city = (st.cities?.[civ?.capitalId]?.name || civ?.displayName || 'Capital').split(',')[0], [own, motto] = VOICE[civ?.government] || [null, 'All the news of the realm'];
  const title = own?.(city, age) || (era === 'iron' && civ?.cultureId === 'italic' ? 'Acta Diurna' : NAME[age](city));
  return { title, motto, price: PRICE[era] || PRICE.modern };
}

const SECTION = { war: 'War', battle: 'War', siege: 'War', raid: 'War', front: 'War', guns: 'War', missile: 'War', drone: 'War', air: 'Air war', navy: 'At sea', military: 'The army', levy: 'The army', recruited: 'The army', upgrade: 'The army', peace: 'Peace', diplomacy: 'Foreign affairs', offer: 'Foreign affairs', intelligence: 'Foreign affairs', trade: 'Trade', economy: 'Trade', research: 'Science', tech: 'Science', space: 'Space', orbital: 'Space', faith: 'Religion', religion: 'Religion', church: 'Religion', politics: 'Politics', government: 'Politics', stability: 'Politics', decision: 'Politics', transformation: 'Politics', greatperson: 'People', wonder: 'Great works', built: 'Great works', road: 'Great works', rail: 'Great works', city: 'Cities', settle: 'Cities', founding: 'Cities', disaster: 'Disaster', doom: 'The Doomsday Clock', event: 'Chronicle', victory: 'Chronicle', world: 'Chronicle' };
const sectionOf = kind => SECTION[kind] || 'Chronicle';
const PICTURE = { War: 'military', 'The army': 'army-roster', 'Air war': 'air', 'At sea': 'navy', Peace: 'auto-diplomacy', 'Foreign affairs': 'auto-diplomacy', Trade: 'realm', Science: 'auto-research', Space: 'auto-research', Religion: 'faith', Politics: 'laws', People: 'people', 'Great works': 'auto-cities', Cities: 'auto-cities', Chronicle: 'history' };

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));

function battleKia(battle, side) {
  const value = battle?.[`${side}Kia`] ?? battle?.[side]?.killed ?? 0;
  const amount = Number(value);
  return Number.isFinite(amount) ? Math.max(0, amount) : 0;
}
const battleTotalKia = (battle) => battleKia(battle, 'att') + battleKia(battle, 'def');

/** A dispatch is one or two sentences. The first becomes the headline, the rest the story under it. */
function story(text) {
  // what belongs to the game's rules, not to a headline, goes below it: "(+5 stability for 5 turns)"; "See Diplomacy." goes
  const notes = [], t = String(text || '').replace(/^Historical Event:\s*/i, '').replace(/\s*\bSee (the )?[A-Z][\w ]{2,24}\.\s*$/, '').replace(/\s*\((\d+% odds)\)/, '').replace(/\s*\(([+−-][^)]+)\)/g, (_, x) => { notes.push(x); return ''; }).trim(), tail = notes.length ? ` ${notes.join(', ')}.` : '', m = /^(.{14,130}?)(?:\.\s+|:\s+|\s—\s|;\s+)(\S.*)$/.exec(t);
  return m ? { head: m[1], body: m[2][0].toUpperCase() + m[2].slice(1) + tail } : { head: t.replace(/\.$/, ''), body: tail.trim() };
}
/** Six towns that change faith in one season are one report, not six. */
function gather(list) {
  const groups = new Map(), out = [];
  for (const n of list) {
    const m = /^(.{2,40}?) converts to (.+?)\.?$/.exec(n.text || '');
    if (!m) { out.push(n); continue; }
    let g = groups.get(m[2]); if (!g) { g = { ...n, towns: [], faith: m[2] }; groups.set(m[2], g); out.push(g); } g.towns.push(m[1]);
  }
  for (const g of groups.values()) if (g.towns.length > 1) {
    g.text = `${g.towns.length} towns convert to ${g.faith}. ${g.towns.slice(0, 6).join(', ')}${g.towns.length > 6 ? ` and ${g.towns.length - 6} more` : ''}.`; g.territoryId = null;
  }
  return out;
}
const men = n => Math.round(n).toLocaleString('en-US');
function battleStory(b, st) {
  const name = id => st.civilizations[id]?.displayName, attacker = b.attackerName || name(b.attackerId) || 'The attackers', defender = b.defenderName || name(b.defenderId) || 'the defenders', winner = name(b.winnerId) || b.winnerName || 'The victors';
  const a = battleKia(b, 'att'), d = battleKia(b, 'def'), won = b.attackerWins ?? b.winnerId === b.attackerId;
  const say = [b.siege ? `${attacker} stormed the walls held by ${defender}.` : b.naval ? `The fleets of ${attacker} and ${defender} met in open water.` : `${attacker} gave battle to ${defender}${b.placeName ? ` near ${b.placeName}` : ''}.`];
  say.push(won ? `When the fighting ended the field belonged to the attackers.` : `The attack was thrown back.`);
  if (b.winnerGeneral) say.push(`${b.winnerGeneral} led ${winner} to victory${b.loserGeneral ? ` over ${b.loserGeneral}` : ''}.`);
  say.push(`${attacker} lost ${men(a)}, ${defender} ${men(d)}.`); if (b.captives) say.push(`${men(b.captives)} prisoners were taken.`); if (b.highlight) say.push(b.highlight);
  return say.join(' ');
}
function pickLeadStory(turnNews, turnBattles, st) {
  if (turnBattles.length) {
    const big = turnBattles.slice().sort((a, b) => battleTotalKia(b) - battleTotalKia(a))[0], fallen = battleTotalKia(big), winner = st.civilizations[big.winnerId]?.displayName || 'The victors';
    return { section: big.naval ? 'At sea' : 'War', headline: big.isLegendary ? `${big.name}: a day for the ages` : fallen >= 20000 ? `${big.name}: ${men(fallen)} fallen` : `${winner} win the ${big.name}`.replace(/the the/i, 'the'),
      deck: `${big.winRankLabel || 'Victory'} for ${winner}. ${men(fallen)} total casualties${big.captives ? `, ${men(big.captives)} captives` : ''}.`, text: battleStory(big, st), battle: big, battleId: big.id, territoryId: big.territoryId };
  }
  const top = turnNews.slice().sort((a, b) => (b.importance || 0) - (a.importance || 0))[0];
  if (top) { const s = story(top.text); return { news: top, section: sectionOf(top.kind), headline: s.head, deck: '', text: s.body, territoryId: top.territoryId || null, eventId: top.eventId || null }; }
  return { section: 'The realm', headline: 'A quiet season', deck: 'No battles and no crises were reported.', text: 'Merchants keep to their routes, fields are tended and scholars go on with their work. The council has time to plan.' };
}

/** A landing from the sky has its own paintings: our own ships away, a city under them, a landing torn apart, or a whole host ashore. */
function landingPicture(lead, turnNews, pid) {
  const n = lead.news?.op === 'orbital_drop' ? lead.news : lead.battle && !lead.battle.naval ? turnNews.find(x => x.op === 'orbital_drop' && x.territoryId === lead.territoryId) : null; if (!n) return null;
  const lost = Number(/(\d+)% were lost/.exec(n.text || '')?.[1] || 0);
  return `./src/assets/events/future_${lost >= 15 ? 'drop_repelled' : !/lands from the sky/.test(n.text) ? 'drop_launch' : n.civIds?.[0] === pid ? 'far_invasion' : 'drop_city'}.webp`;
}

/** Render the full Living Era Newspaper HTML for the active tab & turn issue. */
export function renderNewspaperHtml(st, pid, tab = 'front', issueTurn = null, intel = null, figures = []) {
  const era = st.calendar?.eraId || 'ancient';
  const mast = mastheadOf(st, pid);
  const maxTurn = st.turn || 0;
  const curTurn = issueTurn == null ? maxTurn : Math.max(0, Math.min(maxTurn, issueTurn));

  // Intelligence is deliberately fail-closed. An explored map, remembered army, or
  // missing visibility array must never be treated as current sight.
  const visible = Array.isArray(intel?.visible) ? new Set(intel.visible) : null;
  const explored = Array.isArray(intel?.explored) ? new Set(intel.explored) : null;
  const isOwned = (tid) => !!tid && st.territories?.[tid]?.owner === pid;
  const isVisible = (tid) => !!tid && (isOwned(tid) || !!visible?.has(tid));
  const isExplored = (tid) => !!tid && (isVisible(tid) || !!explored?.has(tid));
  const isPlayerInvolved = (b) => !!b && (b.attackerId === pid || b.defenderId === pid || b.winnerId === pid);

  // Player-involved news is known to the player. Foreign territorial events require
  // current sight on the current turn, or prior exploration for a historical event.
  // Location-free foreign news is shown only when the producer explicitly marks it public.
  const canShowNewsItem = (n) => {
    if (!n) return false;
    if ((n.civIds || []).includes(pid)) return true;
    if (!n.territoryId) {
      // Older saves predate the explicit public flag. Preserve legacy peace and
      // diplomatic announcements, while excluding known covert/secret operation text.
      const legacyPublic = n.public == null && (n.kind === 'peace' ||
        (n.kind === 'diplomacy' && !/(covert|proxy arms|secret|cyber|espionage)/i.test(n.text || '')));
      return n.public === true || legacyPublic;
    }
    const isHistorical = Number.isInteger(n.turn) && n.turn < maxTurn;
    return isHistorical ? isExplored(n.territoryId) : isVisible(n.territoryId);
  };

  // Current foreign battle details require current sight. Historical reports remain
  // available only where the player has explored; missing locations fail closed.
  const canShowBattleDetails = (b) => {
    if (isPlayerInvolved(b)) return true;
    const historical = Number.isInteger(b?.turn) && b.turn < maxTurn;
    return historical ? isExplored(b?.territoryId) : isVisible(b?.territoryId);
  };
  const canJump = (tid, turn = curTurn) => {
    if (!tid) return false;
    const isHistorical = Number.isInteger(turn) && turn < maxTurn;
    return isHistorical ? isExplored(tid) : isVisible(tid);
  };

  const allNews = (st.newsLog || []).slice().reverse().filter(canShowNewsItem);
  const allBattles = (st.battleReports || []).slice().filter(canShowBattleDetails);
  const turnNews = allNews.filter(n => n.turn === curTurn);
  const turnBattles = allBattles.filter(b => b.turn === curTurn);

  const jump = (tid, turn, word = 'MAP') => tid && canJump(tid, turn) ? `<button class="np-link" data-a="goto" data-t="${tid}">${word}</button>` : '';
  const report = (b, word = 'REPORT') => canShowBattleDetails(b) ? `<button class="np-link" data-a="battle-report" data-id="${b.id}">${word}</button>` : '';
  const item = (n, small = false) => { const s = story(n.text); return `<article class="np-item item${small ? ' small' : ''}"><small>${esc(sectionOf(n.kind))}</small><h4>${esc(s.head)}</h4>${s.body ? `<p>${esc(s.body)}</p>` : ''}${jump(n.territoryId, n.turn)}</article>`; };
  const clash = b => `<tr><td><b>${esc(b.name)}</b><i>${esc(b.year || `Turn ${b.turn ?? '?'}`)}${b.isLegendary ? ' · Legendary' : ''}</i></td><td>${esc(st.civilizations[b.winnerId]?.displayName || '')}<i>${esc(b.winRankLabel || 'Victory')}</i></td><td class="n">${men(battleTotalKia(b))} KIA${b.captives ? `<i>${men(b.captives)} captured</i>` : ''}</td><td class="n">${jump(b.territoryId, b.turn)}${report(b)}</td></tr>`;
  const battles = list => `<table class="np-table"><thead><tr><th>Battle</th><th>Won by</th><th class="n">Fallen</th><th></th></tr></thead><tbody>${list.map(clash).join('')}</tbody></table>`;
  const rule = name => `<h3 class="np-rule"><span>${name}</span></h3>`;

  let body = '';
  if (tab === 'front') {
    const lead = pickLeadStory(turnNews, turnBattles, st), rest = gather(turnNews.filter(n => n !== lead.news)), mine = n => (n.civIds || []).includes(pid);
    const home = rest.filter(mine), world = rest.filter(n => !mine(n) && (n.importance || 0) >= 1);
    const picture = landingPicture(lead, turnNews, pid) || (lead.eventId ? eventStillSrc(lead.eventId, era) : phase102Banner(PICTURE[lead.section] || 'history', era) || eraBannerArt(era));
    const powers = Object.values(st.civilizations || {}).filter(c => c.alive).sort((a, b) => (b.score || 0) - (a.score || 0)), place = powers.findIndex(c => c.id === pid), table = powers.slice(0, 5); if (place >= 5) table.push(powers[place]);
    // a short lead is filled out with the state of the nation, as an editor would
    if (figures.length && curTurn === maxTurn && lead.text.length < 120) {
      const at = name => figures.find(f => f[0] === name) || [], gold = at('Treasury'), food = at('Food');
      lead.text = `${lead.text} At home the treasury holds ${gold[1]} gold${gold[2] ? ` and ${gold[2][0] === '+' ? 'grows' : 'shrinks'} by ${gold[2].slice(1)} a turn` : ''}. The granaries hold ${food[1]} food${food[2] ? (food[2][0] === '+' ? ', and the harvest is good' : ', and they are running down') : ''}. Stability stands at ${at('Stability')[1]}, and ${st.civilizations[pid].displayName} ranks ${at('Standing')[1]} among the powers of the world.`.trim();
    }
    const notices = NOTICE[era] || NOTICE.modern;
    body = `<div class="np-front"><div class="np-main">
      <article class="np-lead"><small>${esc(lead.section)}</small><h2>${esc(lead.headline)}</h2>${lead.deck ? `<p class="deck">${esc(lead.deck)}</p>` : ''}
        <figure class="${lead.eventId ? 'tall' : ''}"><img ${lead.eventId ? `data-a="event-art-view" data-event-id="${esc(lead.eventId)}"` : ''} src="${picture}" onerror="this.onerror=null;this.src='${eraBannerArt(era)}'" alt=""></figure>
        ${lead.text ? `<p class="lead-text${lead.text.length > 200 ? ' long' : ''}">${esc(lead.text)}</p>` : ''}<div class="np-links">${jump(lead.territoryId, curTurn, 'SEE THE MAP')}${lead.battle ? report(lead.battle, 'FULL REPORT') : ''}</div></article>
      ${turnBattles.length > 1 ? rule('From the front') + battles(turnBattles.slice(0, 6)) : ''}
      ${home.length ? `${rule('At home')}<div class="np-cols">${home.slice(0, 10).map(n => item(n)).join('')}</div>` : ''}
      ${world.length ? `${rule('From abroad')}<div class="np-cols">${world.slice(0, 8).map(n => item(n)).join('')}</div>` : ''}
    </div><aside class="np-side">
      ${figures.length && curTurn === maxTurn ? `<section>${rule('The nation')}<table class="np-table">${figures.map(([name, value, change]) => `<tr><td>${esc(name)}</td><td class="n"><b>${esc(value)}</b></td><td class="n ${/^\+/.test(change || '') ? 'np-up' : /^[−-]/.test(change || '') ? 'np-down' : ''}">${esc(change || '')}</td></tr>`).join('')}</table></section>` : ''}
      ${table.length ? `<section>${rule('Great powers')}<table class="np-table">${table.map(c => `<tr class="${c.id === pid ? 'me' : ''}"><td class="r">${powers.indexOf(c) + 1}</td><td>${esc(c.displayName)}</td><td class="n">${men(c.score || 0)}</td></tr>`).join('')}</table></section>` : ''}
      ${st.doomsday?.clock > 0 ? `<section>${rule('Doomsday Clock')}<p class="np-doom"><b>${Math.round(st.doomsday.clock)}%</b> of the way to midnight</p></section>` : ''}
      <section class="np-ad"><small>Notices</small><p>${esc(notices[curTurn % notices.length])}</p></section>
    </aside></div>`;
  } else if (tab === 'battles') body = allBattles.length ? battles(allBattles.slice(0, 30)) : '<p class="np-none">No battles have been fought.</p>';
  else {
    const items = allNews.filter(n => tab === 'mine' ? (n.civIds || []).includes(pid) : (n.importance || 0) >= 1).slice(0, 70), turns = [...new Set(items.map(n => n.turn))];
    body = turns.map(turn => `${rule(turn === maxTurn ? 'Latest' : `Turn ${turn}`)}<div class="np-cols">${items.filter(n => n.turn === turn).map(n => item(n, true)).join('')}</div>`).join('') || '<p class="np-none">Nothing to report yet.</p>';
  }
  const flip = (to, off, word, label) => `<button class="np-link" data-a="news-turn" data-nt="${to}" ${off ? 'disabled' : ''} aria-label="${label}">${word}</button>`;
  return `<div class="paper np ${era}">
    <header class="np-head"><div class="ear">${esc(mast.price)}</div><div class="mast">${esc(mast.title)}</div><div class="ear">${esc(ERA_BY_ID[era].name.replace(/ & World Wars/i, ''))}</div></header>
    <div class="np-motto">${esc(mast.motto)}</div>
    <div class="sub">${tab === 'front' ? flip(Math.max(0, curTurn - 1), curTurn <= 0, '‹ EARLIER', 'Earlier issue') : ''}<span><b>No. ${curTurn + 1}</b>${curTurn === maxTurn ? ` · ${esc(yearLabel(st.calendar))}` : ` · Turn ${curTurn}`}</span>${tab === 'front' ? flip(curTurn + 1 < maxTurn ? curTurn + 1 : maxTurn, curTurn >= maxTurn, 'LATER ›', 'Later issue') : ''}</div>
    ${body}
  </div>`;
}
