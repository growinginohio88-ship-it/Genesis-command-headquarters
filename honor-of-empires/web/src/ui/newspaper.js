/**
 * Honor of Empires — Build 3.3 The Living Era Newspaper
 * Turns turn-by-turn events, battles, treaties, wonders, science, and Great Power standings
 * into an engaging, era-evolving broadsheet with Front Page leads, War Dispatches,
 * Turn-by-Turn Issue Flipper, and 1-tap Map/Report jump buttons.
 */
import { ERA_BY_ID } from '../data/rules.js';
import { yearLabel } from '../sim/util.js';
import { eraBannerArt } from './art.js';
import { eventStillSrc } from './event_art.js';

const MASTHEADS = {
  ancient:     { title: 'THE HERALD’S PROCLAMATION', price: 'CARVED IN CLAY',    kicker: 'SPOKEN AT THE ELDERS’ FIRE' },
  bronze:      { title: 'THE TABLET OF DEEDS',       price: '1 BRONZE SHEKEL',   kicker: 'INSCRIBED BY ROYAL SCRIBES' },
  iron:        { title: 'ACTA DIURNA · THE CHRONICLE', price: '1 DENARIUS',      kicker: 'POSTED IN THE IMPERIAL FORUM' },
  medieval:    { title: 'THE ROYAL CHRONICLE',       price: '1 SILVER PENNY',    kicker: 'ILLUMINATED BY COURT CHRONICLERS' },
  renaissance: { title: 'THE IMPERIAL BROADSHEET',   price: '2 FLORINS',         kicker: 'FRESH FROM THE PRINTING PRESS' },
  industrial:  { title: 'THE DAILY TELEGRAPH GAZETTE', price: '1 SHILLING',      kicker: 'BY RAIL & TELEGRAPH WIRE' },
  modern:      { title: 'GLOBAL WIRE DISPATCH',      price: 'DIGITAL EDITION',   kicker: 'LIVE SATELLITE NEWSROOM' },
  future:      { title: 'ORBITAL TELEMETRY FEED',    price: '0.1 CREDITS',       kicker: 'PLANETARY & OFF-WORLD RELAY' },
};

const KIND_ICON = {
  war: '⚔',
  battle: '💥',
  peace: '🕊',
  wonder: '★',
  research: '📜',
  diplomacy: '🤝',
  economy: '🪙',
  air: '✈',
  orbital: '🛰',
  religion: '✦',
  event: '⚡',
  founding: '🏛',
  victory: '👑',
};

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));

function pickLeadStory(turnNews, turnBattles, st) {
  if (turnBattles.length) {
    const big = turnBattles.slice().sort((a, b) => ((b.attKia || 0) + (b.defKia || 0)) - ((a.attKia || 0) + (a.defKia || 0)))[0];
    const totalKia = (big.attKia || 0) + (big.defKia || 0);
    const headline = big.isLegendary
      ? `IMMORTAL CLASH: ${big.name.toUpperCase()}!`
      : totalKia >= 20000
        ? `CARNAGE AT ${big.name.toUpperCase()}: ${totalKia.toLocaleString()} FALLEN`
        : `${big.name.toUpperCase()}: ${(big.winRankLabel || 'DECISIVE BATTLE').toUpperCase()}`;
    return {
      kicker: 'FRONTLINE EXTRA',
      headline,
      deck: `${st.civilizations[big.winnerId]?.displayName || 'Victor'} prevail in ${big.year || yearLabel(st.calendar)} — ${totalKia.toLocaleString()} total casualties${big.captives ? ` and ${big.captives.toLocaleString()} captives taken` : ''}.`,
      battle: big,
      battleId: big.id,
      territoryId: big.territoryId,
    };
  }
  const ranked = turnNews.slice().sort((a, b) => (b.importance || 0) - (a.importance || 0));
  if (ranked.length) {
    const top = ranked[0];
    const kicker = (top.kind || 'dispatch').toUpperCase() + ' BULLETIN';
    const headline = top.text.length > 74 ? top.text.slice(0, 72) + '…' : top.text;
    return { kicker, headline: headline.toUpperCase(), deck: top.text, territoryId: top.territoryId || null, eventId: top.eventId || null, eventTitle: top.eventTitle || null };
  }
  return {
    kicker: 'QUIET ACROSS THE REALM',
    headline: 'A SEASON OF CALM & STEADY GROWTH',
    deck: 'No major battles or crises were reported this turn. Merchants ply their routes and scholars continue their work.',
  };
}

/** Render the full Living Era Newspaper HTML for the active tab & turn issue. */
export function renderNewspaperHtml(st, pid, tab = 'front', issueTurn = null, intel = null) {
  const era = st.calendar?.eraId || 'ancient';
  const mast = MASTHEADS[era] || MASTHEADS.ancient;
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

  // Issue Flipper bar
  const flipper = `<div class="acts" style="justify-content:space-between;align-items:center;margin:6px 0 8px;padding:4px 6px;background:rgba(0,0,0,0.18);border-radius:6px">
    <button class="act" data-a="news-turn" data-nt="${Math.max(0, curTurn - 1)}" ${curTurn <= 0 ? 'disabled' : ''}>◀ PREV ISSUE</button>
    <span style="font-size:11px;font-weight:700;letter-spacing:.06em">ISSUE NO. ${curTurn + 1} · TURN ${curTurn}</span>
    <span>
      <button class="act" data-a="news-turn" data-nt="${Math.min(maxTurn, curTurn + 1)}" ${curTurn >= maxTurn ? 'disabled' : ''}>NEXT ▶</button>
      ${curTurn < maxTurn ? `<button class="act primary" data-a="news-turn" data-nt="${maxTurn}">LATEST</button>` : ''}
    </span>
  </div>`;

  let body = '';
  if (tab === 'front') {
    const lead = pickLeadStory(turnNews, turnBattles, st);
    const leadBtns = `${lead.territoryId && canJump(lead.territoryId, curTurn) ? `<button class="act" data-a="goto" data-t="${lead.territoryId}">MAP</button>` : ''}${lead.battle && canShowBattleDetails(lead.battle) ? `<button class="act primary" data-a="battle-report" data-id="${lead.battleId}">FULL REPORT</button>` : ''}`;
    body += `<div style="border:1px solid rgba(212,175,55,0.45);border-radius:8px;padding:10px;margin-bottom:10px;background:rgba(0,0,0,0.22)">
      <div style="font-size:10px;letter-spacing:.12em;opacity:.8;margin-bottom:4px">${esc(lead.kicker)}</div>
      <div style="display:flex;gap:10px;align-items:center">
        ${lead.eventId ? `<button class="event-art-thumb" data-a="event-art-view" data-event-id="${esc(lead.eventId)}" aria-label="View event artwork" style="padding:0;border:0;background:transparent;cursor:zoom-in;flex-shrink:0"><img onerror="this.onerror=null;this.src='${eraBannerArt(era)}'" src="${eventStillSrc(lead.eventId, era)}" alt="View historical event artwork" style="display:block;width:88px;height:56px;object-fit:cover;border-radius:6px;border:1px solid rgba(255,255,255,0.18)"></button>` : `<img onerror="this.style.display='none'" src="${eraBannerArt(era)}" alt="" style="width:88px;height:56px;object-fit:cover;border-radius:6px;border:1px solid rgba(255,255,255,0.18);flex-shrink:0">`}
        <div>
          <div style="font-size:15px;font-weight:800;line-height:1.2;margin-bottom:4px">${esc(lead.headline)}</div>
          <p style="margin:0;font-size:12px;opacity:.9">${esc(lead.deck)}</p>
        </div>
      </div>
      ${leadBtns ? `<div class="acts" style="margin-top:8px">${leadBtns}</div>` : ''}
    </div>`;

    // Frontline Battle Dispatches
    if (turnBattles.length) {
      body += `<h4>⚔ WAR CORRESPONDENT · THIS TURN’S BATTLES (${turnBattles.length})</h4>`;
      body += turnBattles.slice(0, 6).map(b => {
        const kia = (b.attKia || 0) + (b.defKia || 0);
        return `<div class="item"><span class="t">⚔ BATTLE</span><p><b>${esc(b.name)}</b> — ${esc(st.civilizations[b.winnerId]?.displayName || '')} (${esc(b.winRankLabel || 'Victory')}) · ${kia.toLocaleString()} KIA ${canJump(b.territoryId, b.turn) ? `<button class="act" data-a="goto" data-t="${b.territoryId}">MAP</button> ` : ''}${canShowBattleDetails(b) ? `<button class="act" data-a="battle-report" data-id="${b.id}">REPORT</button>` : ''}</p></div>`;
      }).join('');
    }

    // Domestic & Foreign Briefs for this turn
    const myBriefs = turnNews.filter(n => (n.civIds || []).includes(pid));
    const worldBriefs = turnNews.filter(n => !(n.civIds || []).includes(pid) && (n.importance || 0) >= 1);
    body += `<h4>🏛 DOMESTIC DISPATCHES (${myBriefs.length})</h4>` + (myBriefs.length
      ? myBriefs.slice(0, 10).map(n => `<div class="item"><span class="t">${KIND_ICON[n.kind] || '•'} ${esc((n.kind || 'news').toUpperCase())}</span><p>${esc(n.text)}${n.territoryId && canJump(n.territoryId, n.turn) ? ` <button class="act" data-a="goto" data-t="${n.territoryId}">MAP</button>` : ''}</p></div>`).join('')
      : `<p class="note">Quiet on the home front during Turn ${curTurn}.</p>`);

    if (worldBriefs.length) {
      body += `<h4>🌍 FOREIGN WIRE (${worldBriefs.length})</h4>` + worldBriefs.slice(0, 8).map(n => `<div class="item"><span class="t">${KIND_ICON[n.kind] || '•'} ${esc((n.kind || 'world').toUpperCase())}</span><p>${esc(n.text)}</p></div>`).join('');
    }

    // Great Powers Ticker
    const powers = Object.values(st.civilizations || {}).filter(c => c.alive && !c.isTribe).sort((a, b) => (b.score || 0) - (a.score || 0)).slice(0, 5);
    if (powers.length) {
      body += `<h4>👑 GREAT POWERS STANDING</h4><p style="font-size:11.5px;opacity:.9;margin:4px 0">` + powers.map((c, i) => `<b>#${i + 1} ${esc(c.displayName)}</b> (${c.score || 0})`).join(' · ') + `</p>`;
    }
    if (st.doomsday?.clock > 0) {
      body += `<h4>☢ DOOMSDAY WATCH</h4><p style="font-size:12px;color:#f87171">Global Doomsday Clock stands at <b>${Math.round(st.doomsday.clock)}%</b> toward midnight.</p>`;
    }
  } else if (tab === 'battles') {
    body = allBattles.length
      ? allBattles.slice(0, 30).map(b => {
          const kia = (b.attKia || 0) + (b.defKia || 0);
          return `<div class="item"><span class="t">T${b.turn ?? '?'} · ${b.isLegendary ? '★ LEGEND' : '⚔ CLASH'}</span><p><b>${esc(b.name)}</b> (${esc(b.year || '')}) · Winner: <b>${esc(st.civilizations[b.winnerId]?.displayName || '')}</b> (${esc(b.winRankLabel || 'Victory')}) · ${kia.toLocaleString()} KIA${b.captives ? ` · ${b.captives.toLocaleString()} POW` : ''} ${canJump(b.territoryId, b.turn) ? `<button class="act" data-a="goto" data-t="${b.territoryId}">MAP</button> ` : ''}${canShowBattleDetails(b) ? `<button class="act primary" data-a="battle-report" data-id="${b.id}">REPORT</button>` : ''}</p></div>`;
        }).join('')
      : '<p class="note">No battles fought yet in this campaign.</p>';
  } else {
    const items = allNews.filter(n => tab === 'mine' ? (n.civIds || []).includes(pid) : (n.importance || 0) >= 1).slice(0, 70);
    let lastT = null;
    body = items.map(n => {
      const hdr = n.turn !== lastT ? `<h4>Turn ${n.turn}</h4>` : '';
      lastT = n.turn;
      return `${hdr}<div class="item"><span class="t">${KIND_ICON[n.kind] || '•'} ${esc((n.kind || 'news').toUpperCase())}</span><p>${esc(n.text)}${n.territoryId && canJump(n.territoryId, n.turn) ? ` <button class="act" data-a="goto" data-t="${n.territoryId}">MAP</button>` : ''}</p></div>`;
    }).join('') || '<p class="note">No news yet.</p>';
  }

  return `<div class="paper ${era}">
    <div class="mast">${mast.title}</div>
    <div class="sub">${yearLabel(st.calendar).toUpperCase()} · ${ERA_BY_ID[era].name.toUpperCase()} · ${mast.price}</div>
    <div style="text-align:center;font-size:10px;letter-spacing:.12em;opacity:.7;margin-bottom:6px">${mast.kicker}</div>
    ${tab === 'front' ? flipper : ''}
    ${body}
  </div>`;
}
