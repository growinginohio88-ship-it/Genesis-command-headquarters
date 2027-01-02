/**
 * Where the Lite game ends (CEO, 2 January 2027): a free player rules through the Ancient, Bronze and Iron eras. When the
 * road to the next age lies open, a pop-up says that Premium continues the same campaign. Whoever declines plays on in the
 * age they have; nothing is lost, and the store stays one tap away. The tutorial is never held, nor is a build without a store.
 */
import { TECHS, ERA_BY_ID } from '../data/rules.js';
import { ageHeld, breakthroughNeed, knownInEra } from '../sim/research.js';
import { eraBannerArt } from './art.js';
import { store, onStore, storeAction, bindStore, LITE_LAST } from './store.js';
import { giftHtml, bindGift } from './gift_card.js';

/** Writes the limit into the campaign, or takes it out again after a purchase. */
export function setAgeLimit(session) {
  const st = session.state, want = store.active && !store.owned && st.settings?.campaign !== 'isles' ? LITE_LAST : undefined;
  if (st.ageLimit === want) return false;
  session.commitImmediate(d => { if (want) d.ageLimit = want; else { delete d.ageLimit; delete d.ageAsked; } });
  return true;
}
const nextTech = st => TECHS.find(t => t.breakthrough && !t.locked && t.era === st.civilizations[st.playerCivilizationId]?.eraId && t.advancesTo);
/** The breakthrough that only Premium still holds back, or null. */
export function ageReady(st) {
  const pid = st.playerCivilizationId, t = nextTech(st), known = st.research?.[pid]?.known || [];
  return t && ageHeld(st, pid, t.id) && t.requires.every(id => known.includes(id)) && knownInEra(st, pid, t.era) >= breakthroughNeed(t.era, st) ? t : null;
}
/** Shows the end of the Lite game. Called by itself once per campaign, and whenever the player reaches for the next age. */
export function showAgeEnd(ui, done = null) {
  const st = ui.st, tech = nextTech(st); if (!tech || !ageHeld(st, ui.s.playerId, tech.id) || ui.root.querySelector('.age-end')) { done?.(); return false; }
  const now = ERA_BY_ID[tech.era], next = ERA_BY_ID[tech.advancesTo], ready = !!ageReady(st);
  ui.setPlay?.(0); if (ready) ui.playCue?.('era', tech.era);
  const m = document.createElement('div'); m.className = 'modal age-end';
  m.innerHTML = `<div class="card" role="dialog" aria-modal="true" aria-label="Continue with Premium"><img src="${eraBannerArt(next.id)}" alt="">
    <div class="ae-in"><small>${ready ? `YOU HAVE MASTERED THE ${now.name.toUpperCase()}` : 'THE NEXT AGE'}</small><h2>${next.name.toUpperCase()}</h2>
    <p>Your nation can go on with Premium. This campaign continues exactly where it stands, through all eight eras.</p>
    <button class="st-buy" data-ae="buy">CONTINUE WITH PREMIUM${store.price ? ` · ${store.price}` : ''}</button>
    <button class="act" data-ae="stay">STAY IN THE ${now.name.toUpperCase()}</button>
    <p class="ae-fine">One-time purchase, yours for good. <button class="linkbtn" data-ae="restore">Restore it</button></p><p class="pr-note" role="status"></p></div></div>`;
  const shut = () => { off(); m.remove(); done?.(); ui.afterModal?.(); };
  const off = onStore(s => { if (!s.owned) return; setTimeout(() => {
    if (!m.isConnected) return; setAgeLimit(ui.s);
    if (ready && !ui.st.research[ui.s.playerId].current) ui.order({ type: 'research', techId: tech.id });
    shut(); ui.refresh(); ui.toast('Premium is yours. Every era is open.');
  }); });
  m.addEventListener('click', async e => {
    const b = e.target.closest('[data-ae]'); if (!b || b.disabled) return;
    if (b.dataset.ae === 'stay') { shut(); return; }
    b.disabled = true; const r = await storeAction(b.dataset.ae); b.disabled = false; const n = m.querySelector('.pr-note'); if (r && n) n.textContent = r;
  });
  m.dismissOutside = shut;
  if (ready && !st.ageAsked) ui.s.commitImmediate(d => { d.ageAsked = d.turn; });
  ui.root.append(m); return true;
}
/** The store from inside a campaign, where the reward ads pay out. */
export function openStorePage(ui) {
  ui.setPlay?.(0);
  const m = document.createElement('div'); m.className = 'modal'; m.innerHTML = '<div class="card" role="dialog" aria-modal="true" aria-label="Store"></div>';
  let off; const shut = () => { off?.(); m.remove(); ui.refresh(); };
  off = bindStore(m.firstChild, shut, { rewards: () => giftHtml(ui), drawn: () => bindGift(ui, m) });
  m.dismissOutside = shut; ui.root.append(m);
}
