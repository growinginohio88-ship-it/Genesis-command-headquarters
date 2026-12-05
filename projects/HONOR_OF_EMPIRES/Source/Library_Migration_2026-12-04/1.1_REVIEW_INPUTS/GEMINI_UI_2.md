# Gemini Source Review — UI 2

Contains the remaining `src/ui/` JavaScript and CSS files, split into smaller documents to avoid truncation.

**Source snapshot:** Honor of Empires 1.1 readable source export.

**Important:** Files are reproduced verbatim inside fenced code blocks. Review the code as supplied; do not infer omitted files.

---

## FILE 01/11 — `src/ui/extras.js`

```js
/* Ambitions, the chronicle, the Empire Handbook and coach marks (0.20). Pure data and small helpers; game_ui.mjs draws them.
   Ambitions are soft goals read live from the game state: no rewards, no saved state, nothing the player must do. */
import { TECHS } from '../data/rules.js';
import { knows } from '../sim/effects.js';
import { pairKey } from '../sim/util.js';

const mine = (st, pid) => Object.values(st.territories).filter(t => t.owner === pid);
const techCount = (st, pid) => TECHS.filter(t => knows(st, pid, t.id)).length;

/** Each ambition: id, name, hint, and progress(st, pid) → [have, need]. Done when have >= need. */
export const AMBITIONS = [
  { id: 'roots', name: 'Put down roots', hint: 'Settle land next to your own. Gold-starred sites are the best.', progress: (st, p) => [mine(st, p).length, 5] },
  { id: 'cities', name: 'A land of cities', hint: 'Cities grow where you build and rule well. Manage a city to see what it can build.', progress: (st, p) => [mine(st, p).filter(t => st.cities[t.id] && !st.cities[t.id].ruins).length, 3] },
  { id: 'scholars', name: 'Scholars of the realm', hint: 'Research a few technologies. Each opens a new way to build or rule.', progress: (st, p) => [techCount(st, p), 8] },
  { id: 'roads', name: 'Roads between cities', hint: 'Roads move armies faster and carry trade. Build them in your territories.', progress: (st, p) => [mine(st, p).filter(t => t.roads > 0).length, 4] },
  { id: 'friends', name: 'A friend abroad', hint: 'Open Envoys and make an alliance with a neighbour.', progress: (st, p) => [Object.keys(st.civilizations).some(c => c !== p && st.diplomacy[pairKey(p, c)]?.status === 'alliance') ? 1 : 0, 1] },
  { id: 'faith', name: 'A people of faith', hint: 'Faith binds your people. Realm → Faith when it opens.', progress: (st, p) => [st.civilizations[p].faith ? 1 : 0, 1] },
  { id: 'host', name: 'Raise a host', hint: 'Recruit troops in a city, then raise an army from them.', progress: (st, p) => [Object.values(st.armies).filter(a => a.owner === p).length, 2] },
  { id: 'people', name: 'A growing people', hint: 'Food and peace make people. Grow beyond two hundred thousand.', progress: (st, p) => [Math.round(mine(st, p).reduce((n, t) => n + (t.pop || 0), 0)), 200] },
  { id: 'age', name: 'Enter a new age', hint: 'Research the technology that opens the next age.', progress: (st, p) => [st.calendar.eraId !== 'ancient' ? 1 : 0, 1] },
  { id: 'realm', name: 'A realm of twelve', hint: 'Twelve territories under one banner.', progress: (st, p) => [mine(st, p).length, 12] },
  { id: 'destiny_hegemon', name: 'Destiny: Global Hegemon', hint: 'Hold 30 territories or build the Orbital Ring / Global Mind.', progress: (st, p) => [Math.min(30, mine(st, p).length + ((st.space?.[p]?.done?.length || 0) * 10)), 30] },
  { id: 'destiny_steward', name: 'Destiny: Steward of Earth', hint: 'Lead disarmament treaties and keep the Doomsday Clock safe.', progress: (st, p) => [Object.keys(st.doomsday?.treaties || {}).length, 3] },
  { id: 'destiny_exodus', name: 'Destiny: Starfaring Exodus', hint: 'Establish 3 off-world colonies across the Moon, Mars, and the stars.', progress: (st, p) => [(st.space?.[p]?.colonies || []).filter(c => c.body !== 'orbit' && c.arriveTurn <= st.turn).length, 3] },
];
export function ambitionState(st, pid) { return AMBITIONS.map(a => { const [have, need] = a.progress(st, pid); return { ...a, have: Math.min(have, need), need, done: have >= need }; }); }

/** "Legacy": a plain tally of what the nation has made, for the chronicle screen. Not a win condition. */
export function legacyOf(st, pid) {
  const t = mine(st, pid), cities = t.filter(x => st.cities[x.id] && !st.cities[x.id].ruins);
  const techs = techCount(st, pid), pop = Math.round(t.reduce((n, x) => n + (x.pop || 0), 0));
  return { territories: t.length, cities: cities.length, techs, pop, score: t.length * 10 + cities.length * 8 + techs * 5 + Math.round(pop / 10) };
}

/** The topics of the Empire Handbook. `see` links a screen to its entry; `keys` are search words. */
export const HANDBOOK = [
  { id: 'fog', title: 'Fog of war and intelligence', text: 'You see your own lands and one step beyond them, and what your armies see where they stand. Horsemen, cavalry, gunships, aircraft and recon troops see two steps; Orbital Mechanics widens the view of all your lands, and a Radar Station (with Radar) watches three steps around its city. Dark land is unexplored. Dimmed land is remembered as you last saw it: borders, cities and roads may since have changed. Foreign armies show only an estimated size (S, M, L, XL); when they march out of sight a dashed ring marks where they were last seen, for up to twelve turns. In Diplomacy, Exchange Maps hands over a dated map of a nation and its borders; Share Intelligence and alliances show you what your partner sees now. War ends intelligence sharing.' },
  { id: 'turns', title: 'Turns and the End Turn button', text: 'Nothing happens until you press End Turn. Give orders as you like; each is carried out when the turn ends, and the calendar moves on by the years shown. You can cancel an order before then. Press play (▶) to let turns pass by themselves, and pause (❚❚) at any time.' },
  { id: 'influence', title: 'Influence ✶', text: 'Influence is your people’s trust in your rule. You spend it on acts of state: integrating conquered land, treaties, appointing governors, great people. It fills a little each turn up to a limit that grows with your government and buildings. If you are short, wait a turn or two rather than forcing it.' },
  { id: 'food', title: 'Food', text: 'Food feeds your people. When the stores run out, people starve and leave. Farms, fertile land and ports make food; armies and big cities eat it. Watch the green or red number beside the food icon: red means you are losing food each turn.' },
  { id: 'wood', title: 'Wood', text: 'Wood builds and repairs. Forests and woodcutters make it. Storehouses decide how much you can keep.' },
  { id: 'stone', title: 'Stone', text: 'Stone is for walls, roads and monuments. Hills and mountains give it. Storehouses decide how much you can keep.' },
  { id: 'gold', title: 'Gold', text: 'Gold pays for troops and buildings and comes from taxes and trade. Roads between your cities raise trade. A tax slider appears in Realm once you learn Currency; high tax makes people unhappy.' },
  { id: 'manpower', title: 'Manpower', text: 'Manpower is the people you can spare to fight, in thousands. Recruiting spends it; it refills slowly as your population grows.' },
  { id: 'territories', title: 'Territories', text: 'The world is divided into territories. Tap one to see its owner, land, people and what you can do there. Land you own makes resources; land beside your own can be settled; enemy land can be taken. Swipe the panel up for more, down to see the map.', see: ['territory'] },
  { id: 'cities', title: 'Cities', text: 'A city turns a territory’s people into buildings, troops and learning. Open Manage City to build, recruit and upgrade. Walls help against sieges.', see: ['cityview', 'cities'] },
  { id: 'integration', title: 'Integration', text: 'Conquered land is not fully productive at first. Spend influence to integrate it. Roads speed this up.' },
  { id: 'roads', title: 'Roads and rails', text: 'Roads (and later railways) join your territories. Armies march faster along them and land trade is richer. The paths are drawn only once you build the road.' },
  { id: 'armies', title: 'Armies and orders', text: 'Open an army and pick an order: attack, defend, raid, move. Tap a glowing territory to choose where. Soft gold land around an open army shows enemy land it can reach. Orders are carried out at End Turn.', see: ['army', 'military'] },
  { id: 'war', title: 'War and peace', text: 'You cannot attack a nation unless you are at war. Declare war in Envoys. Peace is made there too. Wars cost lives and gold; think before you start one.' },
  { id: 'research', title: 'Research', text: 'Technology opens buildings, units, roads and ages. Pick one and it is learned over the coming turns. Some are needed before an age can end.', see: ['research'] },
  { id: 'diplomacy', title: 'Envoys and diplomacy', text: 'Other nations are met here. Trade, alliances, treaties and war are all arranged through envoys. Opinion matters: a nation that likes you is easier to deal with.', see: ['diplomacy'] },
  { id: 'eras', title: 'The eight ages', text: 'The game runs from the Ancient age to the Future. Each age changes how you rule, fight and trade, and each turn covers more or fewer years. See Realm → Ages for what the next age opens.' },
  { id: 'realm', title: 'Realm', text: 'Realm shows your nation as a whole: what you make each turn, taxes, government, faith, colonies and the doomsday clock when it matters. Its tabs open with your knowledge.', see: ['realm'] },
  { id: 'ambitions', title: 'Ambitions', text: 'Ambitions are optional goals the game suggests. They give no rewards and nothing is lost by ignoring them; they are only a thread to follow when you are unsure what to do. Find them in Realm → Ambitions.' },
  { id: 'chronicle', title: 'The chronicle', text: 'Your nation’s story so far: its great moments by age, and a tally of what you have built. Find it in Realm → Chronicle.' },
  { id: 'news', title: 'News', text: 'News tells what has happened to your nation and, in the World tab, to others.', see: ['news'] },
  { id: 'modes', title: 'Map modes', text: 'The globe button changes what the map shows: political, terrain, population, culture, military, trade, faith or resources.' },
  { id: 'saves', title: 'Saving', text: 'Menu → Save writes to one of three slots. The game also saves when you go to the main menu.' },
  { id: 'access', title: 'Text size and motion', text: 'In Menu you can make text larger and turn off most movement. Both are remembered.' },
];
export const HANDBOOK_BY_ID = Object.fromEntries(HANDBOOK.map(h => [h.id, h]));
export function topicForPanel(panel) { return (HANDBOOK.find(h => h.see?.includes(panel)) ?? HANDBOOK[0]).id; }

/** First-turn coach marks: where to look and what to do. `sel` is the element to ring. */
export const COACH = [
  { sel: '#map-host', title: 'This is your world', text: 'Drag to look around, pinch to zoom. Tap any territory to open it. Swipe its panel up for more, down to see the map.' },
  { sel: '#res', title: 'Your resources', text: 'Food, wood, stone, gold, influence and manpower. The small number is the change each turn. Tap any of them to learn what it does.' },
  { sel: '#nav', title: 'Run your realm', text: 'Realm, cities, army, research and envoys live down here. Realm → Ambitions suggests things to do if you are unsure.' },
  { sel: '#map-host', title: 'The fog of war', text: 'You see only near your lands and armies. Dark land is unexplored; dimmed land is remembered as you last saw it. Horsemen see further, and neighbours can exchange maps.' },
  { sel: '#t-end', title: 'Nothing moves until you say', text: 'Give orders, then press End Turn and they happen. The game is paused until you are ready.' },
];

```

---

## FILE 02/11 — `src/ui/faction_identity.js`

```js
/**
 * faction_identity.js — Honor of Empires (Core Build 0.35, from the VFX & Polish package's factionIdentity.js)
 * Guarantees every nation has a distinct, non-duplicate visual
 * identity on units, shields, and banners without bloating the APK with 19,000+ PNGs.
 *
 * Uses a fast cached offscreen Canvas compositor:
 *   culture_era_unit_sprite + nation primary/secondary heraldry + unique nation emblem
 */

const spriteCache = new Map();

/**
 * Generates or retrieves a cached faction-branded unit/army composite sprite.
 * @param {HTMLImageElement|HTMLCanvasElement} baseSprite - Unique culture x era x unitClass sprite
 * @param {Object} nation - { id, primaryColor, secondaryColor, emblemCanvasOrImg }
 * @param {string} unitKey - e.g. "iron_grecoroman_army_large"
 * @param {number} size - crest radius as a share of the sprite's smaller side
 */
export function getFactionBrandedSprite(baseSprite, nation, unitKey, size = 0.16) {
  const cacheKey = `${nation.id}_${unitKey}_${size}`;
  if (spriteCache.has(cacheKey)) return spriteCache.get(cacheKey);

  const w = baseSprite.width || 128;
  const h = baseSprite.height || 128;
  const off = document.createElement('canvas');
  off.width = w;
  off.height = h;
  const g = off.getContext('2d');

  // 1. Draw the unique culture x era x unitClass base sprite
  g.drawImage(baseSprite, 0, 0, w, h);

  // 2. Subtle nation-colored heraldic rim/badge at bottom-right of the counter
  const r = Math.max(10, Math.round(Math.min(w, h) * size));   // size: share of the sprite (0.35: the map draws sprites small, so it asks for a larger crest)
  const cx = w - r - 4;
  const cy = h - r - 4;

  g.save();
  g.beginPath();
  g.arc(cx, cy, r, 0, Math.PI * 2);
  g.fillStyle = nation.primaryColor || '#8c2d25';
  g.fill();
  g.lineWidth = 2;
  g.strokeStyle = nation.secondaryColor || '#e0b85c';
  g.stroke();

  // 3. Stamp the nation's unique crest/emblem inside the shield
  if (nation.emblemImg) {
    const pad = Math.round(r * 0.35);
    g.drawImage(nation.emblemImg, cx - r + pad, cy - r + pad, (r - pad) * 2, (r - pad) * 2);
  }
  g.restore();

  // Cap cache size to 400 entries to protect mobile GPU memory
  if (spriteCache.size > 400) {
    const firstKey = spriteCache.keys().next().value;
    spriteCache.delete(firstKey);
  }
  spriteCache.set(cacheKey, off);
  return off;
}

export function clearFactionSpriteCache() {
  spriteCache.clear();
}

/* ---------- the nation's own emblem (0.35): its colour, a gold rim and the initials of its name ---------- */
const emblemCache = new Map();
const initials = (name) => {
  const words = String(name || '?').replace(/\(.*?\)/g, '').split(/[\s/-]+/).filter(w => w && !/^(of|the|and|de|du|la|le|el|al|von|van|&)$/i.test(w));
  const pick = words.filter(w => /^[A-ZÀ-ÞĀ-Ž]/.test(w));
  return ((pick.length ? pick : words).slice(0, 2).map(w => w[0]).join('') || '?').toUpperCase();
};
/** A small round crest for a nation: { id, primaryColor, secondaryColor, emblemImg } ready for getFactionBrandedSprite. */
export function nationHeraldry(civ, primaryCss) {
  const key = `${civ.id}|${civ.displayName}|${primaryCss}`;
  let n = emblemCache.get(key);
  if (n) return n;
  const c = document.createElement('canvas'); c.width = c.height = 48;
  const g = c.getContext('2d'), txt = initials(civ.displayName);
  g.font = `700 ${txt.length > 1 ? 22 : 28}px Cinzel, "HOE Caps", Georgia, serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = 4; g.strokeStyle = 'rgba(0,0,0,.55)'; g.strokeText(txt, 24, 26); g.fillStyle = '#f6e3a1'; g.fillText(txt, 24, 26);
  n = { id: `${civ.id}|${civ.displayName}`, primaryColor: primaryCss, secondaryColor: '#e0b85c', emblemImg: c };
  if (emblemCache.size > 300) emblemCache.clear();
  emblemCache.set(key, n);
  return n;
}

```

---

## FILE 03/11 — `src/ui/main.js`

```js
import { SANDBOX_TRAITS } from '../data/sandbox_traits.js';
/** Entry point: Muse's main menu wired to the real campaign, the settlement sequence, saves and settings. */
import { terr } from '../sim/world.js';
import { PEOPLES, ERAS } from '../data/rules.js';
import { ROSTER } from '../data/roster.js';
import { yearLabel, fromSigned, WORLD_PACES } from '../sim/util.js';
import { peopleCollageHtml, flagSvg } from './art.js';
import { menuMusic, stopMusic, applyMusicPrefs, setMusicBackgrounded } from './music.js';

const storage = (() => { try { localStorage.setItem('__t', '1'); localStorage.removeItem('__t'); return localStorage; } catch { const m = new Map(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) }; } })();
let saveRepository = null, saveRepositoryPromise = null, SAVE_RECORD_IDS = null;
async function getSaveRepository() {
  if (!saveRepositoryPromise) {
    saveRepositoryPromise = (async () => {
      const { openSaveRepository, SAVE_RECORD_IDS: ids } = await import('../sim/save_repository.js');
      SAVE_RECORD_IDS = ids;
      saveRepository = await openSaveRepository({ legacyStorage: storage });
      if (saveRepository.migrationError) console.warn('[SaveRepository] legacy migration deferred:', saveRepository.migrationError);
      if (saveRepository.durable) {
        saveRepository.verifyStorage().then(retained => {
          saveRepository.persistenceRetained = retained;
          saveRepository.storageVerified = true;
          console.info('[SaveRepository] backend=IndexedDB persistence=' + (retained ? 'retained' : 'initialized'));
        }).catch(error => console.warn('[SaveRepository] IndexedDB verification failed', error));
      } else {
        console.info('[SaveRepository] backend=localStorage-fallback reason=' + (saveRepository.fallbackReason || 'IndexedDB unavailable'));
      }
      return saveRepository;
    })().catch(error => { saveRepositoryPromise = null; throw error; });
  }
  return saveRepositoryPromise;
}
const prefs = Object.assign({ sfx: true, music: true, musicVol: 25, mapFx: true, motion: (() => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; } })(), orient: 'auto', turnReports: true }, (() => { try { const o = JSON.parse(storage.getItem('hoe_prefs') || '{}'); return o && typeof o === 'object' && !Array.isArray(o) ? o : {}; } catch { try { storage.removeItem('hoe_prefs'); } catch {} return {}; } })());
prefs.save = () => storage.setItem('hoe_prefs', JSON.stringify({ ...prefs, save: undefined }));
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* ---------- menu chime (WebAudio) ---------- */
let actx = null;
function chime(freq = 660) {
  if (!prefs.sfx) return;
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)(); if (actx.state === 'suspended') actx.resume();
    const o = actx.createOscillator(), g = actx.createGain(); o.type = 'sine'; o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, actx.currentTime); g.gain.exponentialRampToValueAtTime(0.08, actx.currentTime + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, actx.currentTime + 0.28);
    o.connect(g); g.connect(actx.destination); o.start(); o.stop(actx.currentTime + 0.3);
  } catch { /* decoration only */ }
}

/* ---------- panels ---------- */
const scrim = $('scrim'); const panels = {}; document.querySelectorAll('.panel').forEach(p => { panels[p.id] = p; });
let loading = false;
function openPanel(id) { Object.keys(panels).forEach(k => panels[k].classList.toggle('open', k === id)); scrim.classList.add('open'); panels[id].querySelector('h2')?.focus({ preventScroll: true }); if (id === 'panel-load') renderSlots(); if (id === 'panel-continue') renderContinue(); }
function closePanels() { scrim.classList.remove('open'); Object.values(panels).forEach(p => p.classList.remove('open')); }
document.querySelectorAll('[data-open]').forEach(b => b.addEventListener('click', () => { if (b.id === 'btn-continue' || b.id === 'continue-action') return; chime(); openPanel(b.getAttribute('data-open')); }));
document.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', () => { chime(440); closePanels(); }));
scrim.addEventListener('click', e => { if (e.target === scrim && !loading) closePanels(); });
/** Build 4.1: Unified Android hardware Back button & Escape handler for Capacitor/WebView & desktop. */
function handleAppBack() {
  if (loading) return true;
  if (!$('game').hidden && window.__ui?.handleBack) return window.__ui.handleBack();
  const anyOpen = [...document.querySelectorAll('.panel')].some(p => !p.hidden);
  if (anyOpen) { closePanels(); return true; }
  return false;
}
if (typeof window !== 'undefined') {
  window.__hoeHandleBack = handleAppBack;
  const capApp = window.Capacitor?.Plugins?.App;
  if (capApp?.addListener) {
    capApp.addListener('backButton', ({ canGoBack }) => {
      if (!handleAppBack() && !canGoBack) capApp.exitApp?.();
    });
    capApp.addListener('appStateChange', ({ isActive }) => setMusicBackgrounded(!isActive));
  }
}
document.addEventListener('keydown', e => { if (e.key === 'Escape') handleAppBack(); });

/* ---------- new campaign ---------- */
const setup = { difficulty: 'Classic', aiDensity: 'Medium', aiMix: 'Balanced Mix', naturalDisasters: true, wondersEnabled: true, pace: 'Standard', eventsMode: 'Standard', startingResources: 'Standard', customCapitalName: '', customColorHex: '', customFlagMotif: '', customTraits: [], startEra: 'ancient', selectedNationId: null, selectedNationName: null };
let people = null;
const peopleGrid = $('people-grid');
const ancientPeopleMarkup = peopleGrid.innerHTML;
const DENSITY_NOTE = { Low: 'Few rival nations, each starting with a single province; wide open land to settle.', Medium: 'Many rival nations, each starting with a single province, as you do.', Full: 'The world begins crowded with established nations of several provinces each.' };
function seg(id, attr, fn) { document.querySelectorAll(`#${id} button`).forEach(b => b.addEventListener('click', () => { document.querySelectorAll(`#${id} button`).forEach(x => x.setAttribute('aria-pressed', 'false')); b.setAttribute('aria-pressed', 'true'); fn(b.getAttribute(attr)); chime(700); })); }
const START_YEAR_BY_ERA = Object.fromEntries(ERAS.map(e => [e.id, e.startYear ?? -4500]));
const eraLabel = id => yearLabel(fromSigned(START_YEAR_BY_ERA[id] ?? -4500));
const ERA_NOTE = {
  ancient: 'Begin in 4500 BC. Build your first settlement and rise through the ages.',
  bronze: 'Begin in 3300 BC. Earlier technologies and core Bronze Age systems are established; the Bronze breakthrough remains to pursue. Nations and capital regions use historical homeland anchors; borders remain a playable procedural setup, not exact period borders.',
  iron: 'Begin in 1200 BC. Earlier technologies and core Iron Age systems are established; the Iron breakthrough remains to pursue. Nations and capital regions use historical homeland anchors; borders remain a playable procedural setup, not exact period borders.',
  medieval: 'Begin in AD 500. Earlier technologies and core Medieval systems are established; the Medieval breakthrough remains to pursue. Nations and capital regions use historical homeland anchors; borders remain a playable procedural setup, not exact period borders.',
  renaissance: 'Begin in AD 1450. Earlier technologies and core Renaissance systems are established; the Renaissance breakthrough remains to pursue. Nations and capital regions use historical homeland anchors; borders remain a playable procedural setup, not exact period borders.',
  industrial: 'Begin in AD 1760. Earlier technologies and core Industrial systems are established; the Industrial breakthrough remains to pursue. Nations and capital regions use historical homeland anchors; borders remain a playable procedural setup, not exact period borders.',
  modern: 'Begin in AD 1945. Earlier technologies and core Modern systems are established; the Modern breakthrough remains to pursue. Nations and capital regions use historical homeland anchors; borders remain a playable procedural setup, not exact period borders.',
  future: 'Begin in AD 2050. Choose a Future-era nation; its capital region follows its approximate geographic homeland anchor.'
};
document.querySelectorAll('#era-seg button[data-era]').forEach(b => b.addEventListener('click', () => {
  document.querySelectorAll('#era-seg button').forEach(x => x.setAttribute('aria-pressed', 'false'));
  b.setAttribute('aria-pressed', 'true');
  setup.startEra = b.dataset.era;
  setup.selectedNationId = null; setup.selectedNationName = null; people = null;
  $('era-note').textContent = ERA_NOTE[setup.startEra] || '';
  renderNationChoices();
  $('people-next').disabled = true; $('chosen').classList.remove('has');
  chime(700);
}));
const DIFF_NOTE = {
  Story: 'A head start for you; rivals are weaker, slower to anger and slow to gang up on a leader.',
  Classic: 'An even contest: rivals start, fight and research as you do.',
  Legendary: 'Rivals start richer, research and earn 10% faster, field larger, stronger armies and turn on a leader sooner.',
  Grandmaster: 'Rivals start far richer, earn 20% faster, fight 20% harder, attack early and unite quickly against a leader.',
};
seg('difficulty-seg', 'data-diff', v => { setup.difficulty = v; const n = $('diff-note'); if (n) n.textContent = DIFF_NOTE[v] || ''; });
seg('density-seg', 'data-density', v => { setup.aiDensity = v; $('density-note').textContent = DENSITY_NOTE[v]; });
$('sw-disasters').addEventListener('click', () => { setup.naturalDisasters = !setup.naturalDisasters; $('sw-disasters').setAttribute('aria-pressed', String(setup.naturalDisasters)); chime(); });
if ($('sw-wonders')) $('sw-wonders').addEventListener('click', () => { setup.wondersEnabled = !setup.wondersEnabled; $('sw-wonders').setAttribute('aria-pressed', String(setup.wondersEnabled)); chime(); });
seg('pace-seg', 'data-pace', v => { setup.pace = v; const n = $('pace-note'); if (n) n.textContent = WORLD_PACES[v]?.note || ''; });
seg('events-seg', 'data-events', v => { setup.eventsMode = v; });
seg('res-seg', 'data-res', v => { setup.startingResources = v; });
const traitGrid = $('trait-grid');
if (traitGrid) {
  traitGrid.innerHTML = SANDBOX_TRAITS.map(t => `<button type="button" class="mini trait-pick" data-tr="${t.id}" aria-pressed="false" title="${esc(t.text)}" style="padding:5px 8px;border-radius:6px;border:1px solid rgba(232,197,116,.3);background:rgba(255,255,255,.05);color:#f3ead7;font-size:11px;cursor:pointer">${t.icon} ${esc(t.name)}</button>`).join('');
  traitGrid.addEventListener('click', e => {
    const b = e.target.closest('[data-tr]'); if (!b) return;
    const id = b.dataset.tr;
    const idx = setup.customTraits.indexOf(id);
    if (idx >= 0) { setup.customTraits.splice(idx, 1); b.setAttribute('aria-pressed', 'false'); b.style.background = 'rgba(255,255,255,.05)'; b.style.color = '#f3ead7'; }
    else if (setup.customTraits.length < 2) { setup.customTraits.push(id); b.setAttribute('aria-pressed', 'true'); b.style.background = '#e8c574'; b.style.color = '#191307'; }
    else { let n = $('trait-note'); if (!n) { n = document.createElement('p'); n.id = 'trait-note'; n.className = 'idline'; n.setAttribute('role', 'status'); traitGrid.after(n); } n.textContent = 'You can pick up to 2 custom national traits. Tap one to drop it first.'; clearTimeout(n._t); n._t = setTimeout(() => { n.textContent = ''; }, 3500); }
    chime();
  });
}
$('nation-name')?.addEventListener('input', e => { e.target.dataset.auto = ''; });
if ($('banner-color-setup')) $('banner-color-setup').addEventListener('change', e => { setup.customColorHex = e.target.value; });
function showStage(n) {
  ['stage-setup', 'stage-people'].forEach((id, i) => { $(id).hidden = (i + 1) !== n; });
  document.querySelectorAll('#steps li').forEach(li => { const s = Number(li.dataset.step); li.classList.toggle('current', s === n); li.classList.toggle('done', s < n); });
  panels['panel-new'].scrollTop = 0;
}
$('setup-next').addEventListener('click', () => { renderNationChoices(); chime(); showStage(2); });
renderNationChoices();
document.querySelectorAll('[data-back]').forEach(b => b.addEventListener('click', () => { chime(440); showStage(Number(b.dataset.back)); }));
function renderNationChoices() {
  if (setup.startEra === 'ancient') {
    peopleGrid.innerHTML = ancientPeopleMarkup;
    peopleGrid.setAttribute('aria-label', 'Starting peoples');
    $('people-stage-lede').textContent = 'Choose one of the six founding peoples. They will evolve into nations and empires through your laws, decisions and discoveries.';
    return;
  }
  const eraNations = ROSTER.filter(n => n.era === setup.startEra);
  peopleGrid.setAttribute('aria-label', `${setup.startEra} historical nation roster`);
  peopleGrid.innerHTML = eraNations.map(n => `<button class="people nation-roster-card" data-nation-id="${esc(n.id)}" data-people="${esc(n.people)}" aria-pressed="false" aria-label="Choose ${esc(n.name)}"><span class="nation-crest" style="--nation-color:${esc(n.color || '#b99a54')}">${flagSvg(n, 'md')}</span><span class="pname">${esc(n.name.toUpperCase())}</span><span class="nation-sub">${esc(n.cultureGroup || n.people || '')}</span></button>`).join('');
  $('people-stage-lede').textContent = `Choose a nation of the ${ERAS.find(e => e.id === setup.startEra)?.name || setup.startEra}. This roster replaces the six Ancient founding peoples for later starts.`;
}
peopleGrid.addEventListener('click', event => {
  const card = event.target.closest('.people');
  if (!card || !peopleGrid.contains(card)) return;
  peopleGrid.querySelectorAll('.people').forEach(c => c.setAttribute('aria-pressed', 'false'));
  card.setAttribute('aria-pressed', 'true');
  people = card.dataset.people;
  const nation = card.dataset.nationId ? ROSTER.find(n => n.id === card.dataset.nationId) : null;
  setup.selectedNationId = nation?.id ?? null;
  setup.selectedNationName = nation?.name ?? null;
  // keep a name the player typed; offer the roster name only when the field is empty or still shows a roster name
  const nn = $('nation-name'); if (!nn.value.trim() || nn.dataset.auto === '1') { nn.value = nation?.name ?? ''; nn.dataset.auto = nation ? '1' : ''; }
  $('chosen-name').textContent = (nation?.name ?? people).toUpperCase(); $('chosen').classList.add('has');
  $('chosen-cap').textContent = nation ? `${nation.cultureGroup} · ${nation.terrain.replace('TERRAIN_', '').replaceAll('_', ' ').toLowerCase()} homeland${nation.uniqueUnit ? ` · Unique unit: ${nation.uniqueUnit.name} (${nation.uniqueUnit.effect_summary})` : ''}.` : (PEOPLES[people]?.text ?? '');
  const cc = $('chosen-collage'); if (cc) cc.innerHTML = nation ? `<div class="nation-selected-mark" style="--nation-color:${esc(nation.color)}">${flagSvg(nation, 'lg')}<span>${esc(nation.flag || nation.name)}</span></div>` : peopleCollageHtml(people);
  $('people-next').disabled = false; chime(720);
});
$('people-next').addEventListener('click', () => { if (!people) return; chime(520); beginSettlement(); });

/* ---------- settlement sequence (charter §3) ---------- */
let game = null, settleMap = null;
function beginSettlement() {
  loading = true; $('loading-lede').textContent = 'Raising the world…'; panels['panel-loading'].querySelector('h2').textContent = eraLabel(setup.startEra); openPanel('panel-loading');
  setTimeout(async () => {
    try {
    const [{ MapView }, { previewWorld }] = await Promise.all([import('./map_view.js'), import('../sim/session.js')]);
    setup.customCapitalName = $('capital-name')?.value.trim() || '';
    setup.customFlagMotif = $('banner-motif-setup')?.value.trim() || '';
    const settings = { ...setup, people, seed: Math.floor(Math.random() * 1e9) };
    const pv = previewWorld(settings);
    loading = false; closePanels();
    const root = $('game'); root.hidden = false; root.innerHTML = `<div class="map-host" id="settle-host" style="position:absolute;inset:0"></div><div class="toasts" id="settle-toasts"></div>`;
    applyOrientation();
    settleMap = new MapView($('settle-host'), { onTap: (tid, cands) => onSettleTap(tid, cands, pv, settings) });
    settleMap.highlight = new Set(pv.eligible); settleMap.dimOthers = true; settleMap.tiltOn = false; settleMap.dirty = true;
    settleMap.fitTo(pv.eligible);
    const card = document.createElement('div'); card.className = 'modal'; card.id = 'settle-welcome';
    card.innerHTML = `<div class="card"><h2>CHOOSE YOUR HOMELAND</h2><div class="yr">${esc(eraLabel(settings.startEra))} · ${esc(ERAS.find(e => e.id === settings.startEra)?.name.toUpperCase() || "ANCIENT ERA")}</div><p class="note">Your ${esc(people)} must choose land to settle. The highlighted territories are open to you. Pinch to zoom, drag to look around, and tap one — or press ★ for suggestions. Gold-starred land is the best for a first home, and the best is already chosen for you.</p><div class="acts" style="justify-content:center"><button class="act primary">TO THE MAP</button></div></div>`;
    card.querySelector('button').onclick = () => card.remove(); root.append(card);
    // cycle through suggested homelands, best land first; the best few glow gold with a star, the best is pre-selected
    const score = id => terr(id).fertility * terr(id).pop * (terr(id).coastal ? 1.15 : 1);
    const ranked = pv.eligible.slice().sort((a, b) => score(b) - score(a));
    pv.best = ranked[0]; pv.good = new Set(ranked.slice(0, 5)); settleMap.good = pv.good;
    if (pv.best) { settleMap.animateTo(pv.best, 4, 900); onSettleTap(pv.best, null, pv, settings); }
    let k = 0;
    const nb = document.createElement('div'); nb.className = 'map-ctl'; nb.style.top = 'calc(10px + env(safe-area-inset-top))';
    nb.innerHTML = '<button class="fab" title="Suggest a homeland">★</button><button class="fab" title="Show all open land">⤢</button><button class="fab" title="Back to campaign setup" aria-label="Back to campaign setup">↩</button>';
    nb.children[0].onclick = () => { const id = ranked[k++ % ranked.length]; settleMap.animateTo(id, 5, 700); onSettleTap(id, null, pv, settings); };
    nb.children[1].onclick = () => settleMap.fitTo(pv.eligible);
    nb.children[2].onclick = () => { chime(440); settleMap?.destroy(); settleMap = null; const r = $('game'); r.innerHTML = ''; r.hidden = true; openPanel('panel-new'); showStage(2); };
    root.append(nb);
    } catch (error) {
      loading = false; closePanels(); $('game').hidden = true;
      toast('Could not open the homeland map: ' + error.message);
    }
  }, 60);
}
function onSettleTap(tid, cands, pv, settings) {
  document.querySelector('#game .chooser')?.remove();
  if (!tid) return;
  if (cands && cands.length > 1) { cands = cands.filter(c => pv.eligible.includes(c)); if (cands.length > 1) { chooser(cands, id => onSettleTap(id, null, pv, settings)); return; } if (cands.length === 1) tid = cands[0]; }
  if (!pv.eligible.includes(tid)) { toast('That land is not open to your people. Choose a highlighted territory.'); return; }
  const t = terr(tid); settleMap.selected = tid; settleMap.dirty = true;
  document.querySelector('#settle-card')?.remove();
  const card = document.createElement('div'); card.className = 'banner'; card.id = 'settle-card'; card.style.top = 'auto'; card.style.bottom = 'calc(14px + env(safe-area-inset-bottom))';
  card.innerHTML = `<div style="font-size:14px">${esc(t.name.toUpperCase())}${pv.best === tid ? ' <span style="color:var(--gold-200)">★ RECOMMENDED</span>' : pv.good?.has(tid) ? ' <span style="color:var(--gold-200)">★ GOOD LAND</span>' : ''}</div><div style="font:600 14px 'Cormorant Garamond',Georgia,serif;letter-spacing:0;color:var(--ink-dim);margin:4px 0 8px">${t.terrain[0].toUpperCase() + t.terrain.slice(1)}${t.coastal ? ' · coastal' : ''} · fertility ${t.fertility} · ${t.pop}k people · ${t.adj.length} neighbours</div><button class="act primary">SETTLE HERE</button>`;
  card.querySelector('button').onclick = async () => { try { await startGame(pv, settings, tid); } catch (error) { toast('Could not start campaign: ' + error.message); } };
  $('game').append(card);
}
async function startGame(pv, settings, tid) {
  chime(520);
  const { Session } = await import('../sim/session.js');
  const name = $('nation-name').value.trim() || setup.selectedNationName || defaultName(people);
  const session = Session.newGame({ settings, people, playerName: name, homelandId: tid, seed: pv.seed, world: pv.world });
  await launch(session, true);
}
function defaultName(p) { return ({ 'Woodland People': 'The Forest Clans', 'Mountain People': 'The Hill Clans', 'Plains People': 'The Plains Folk', 'Coastal People': 'The Shore Folk', 'Desert People': 'The Sand Tribes', 'Arctic People': 'The Northern Folk' })[p] || 'Your Nation'; }
async function launch(session, fresh) {
  const repository = await getSaveRepository();
  const { GameUI } = await import('./game_ui.js');
  if (fresh) {
    const initialEra = session.state.civilizations[session.playerId]?.eraId;
    repository.saveAutosave(session).catch(error => console.warn('Initial autosave failed', error));
    if (initialEra) repository.saveMilestone(session, initialEra).catch(error => console.warn('Initial era milestone failed', error));
  }
  settleMap?.destroy(); settleMap = null; // stop the homeland map's render loop and observers
  const root = $('game'); root.hidden = false; root.innerHTML = '';
  game?.destroy();
  game = new GameUI(root, session, { storage, saveRepository: repository, prefs, onExitToMenu: exitToMenu });
  applyOrientation();
  if (fresh) {
    const cap = session.state.civilizations[session.playerId].capitalId;
    game.afterModal = () => { game.afterModal = null; setTimeout(() => game.maybeCoach(), 350); };
    game.map.flyTo(cap, 1.4); setTimeout(() => game.map.animateTo(cap, 6, 1400), 200);
    setTimeout(() => game.modal('THE FIRST SETTLEMENT', `${esc(yearLabel(session.state.calendar))} · TURN 0`, `<p class="note"><b>${esc(session.state.civilizations[session.playerId].displayName)}</b> takes root in ${esc(terr(cap).name)}. The campaign is paused until you are ready.</p><ul><li><b>Tap your territory</b> to manage the city, recruit and raise armies.</li><li><b>Tap an army</b> to Move, Attack, Defend or Raid.</li><li><b>Tap empty land</b> next to yours to settle it.</li><li><b>Research</b> advances your civilization toward its next era.</li><li><b>Realm → Nation Path</b> shows the nations your people can become.</li><li><b>END TURN</b> carries out your orders. ▶ plays turns automatically.</li></ul>`, [['BEGIN', null]]), 1700);
  }
}
function exitToMenu() { $('sw-music')?.setAttribute('aria-pressed', String(!!prefs.music)); if ($('music-vol')) { $('music-vol').value = String(prefs.musicVol ?? 25); $('music-vol').dispatchEvent(new Event('input')); } menuMusic(); game?.destroy(); game = null; const root = $('game'); root.innerHTML = ''; root.hidden = true; refreshMenu(); }

/* ---------- continue / load ---------- */
function slotLabel(record) {
  if (!record) return 'Empty';
  if (record.corrupt) return 'Unreadable save';
  const m = record.metadata || {};
  if (!m.nation) return 'Saved campaign';
  const ms = Math.max(0, Number(m.playtimeMs) || 0);
  const playtime = ms >= 3600000 ? `${Math.floor(ms/3600000)}h ${Math.floor(ms%3600000/60000)}m` : `${Math.floor(ms/60000)}m`;
  const saved = m.savedAt ? new Date(m.savedAt).toLocaleString() : 'Unknown save time';
  const dateLabel = m.calendar ? yearLabel(m.calendar) : 'Date unknown';
  return `${m.displayName ? m.displayName + ' · ' : ''}${m.nation} · ${m.era || 'Era'} · ${dateLabel} · turn ${m.turn ?? 0} · ${m.territories ?? '?'} territories · ${playtime} played · ${m.build || 'build ?'} · ${saved}`;
}
async function loadSlot(id) {
  const repository = await getSaveRepository();
  const env = await repository.getEnvelope(id);
  if (!env) { $('load-note').textContent = 'That slot is empty.'; chime(330); return; }
  const { Session } = await import('../sim/session.js');
  const r = Session.fromEnvelope(env);
  if (!r.session) { $('load-note').textContent = `Cannot load: ${r.error}`; chime(330); return; }
  closePanels(); await launch(r.session, false);
}
const slotTool = 'style="flex:0 0 auto;padding:6px 9px;font-size:11px;border-radius:6px;border:1px solid rgba(232,197,116,.35);background:rgba(255,255,255,.05);color:#f3ead7;cursor:pointer"';
async function renderSlots() {
  const repository = await getSaveRepository();
  if (!repository.durable) $('load-note').textContent = 'Warning: this WebView cannot provide durable IndexedDB storage. Saves use the available browser storage and may be lost if app data is cleared. ' + repository.fallbackReason;
  const storedRecords = await repository.list();
  const records = await Promise.all(storedRecords.map(async record => { const env = await repository.getEnvelope(record.id); return env?.corrupt ? { ...record, corrupt: true } : record; }));
  const byId = new Map(records.map(r => [r.id, r]));
  const autos = SAVE_RECORD_IDS.autosaves.map(id => byId.get(id));
  const manuals = SAVE_RECORD_IDS.manuals.map(id => byId.get(id));
  const rows = [
    ...autos.map((r,i) => ({ id: r?.id || SAVE_RECORD_IDS.autosaves[i], label: 'AUTOSAVE ' + (i+1), record: r, kind: 'AUTO' })),
    ...manuals.map((r,i) => ({ id: SAVE_RECORD_IDS.manuals[i], label: 'MANUAL SLOT ' + (i+1), record: r, kind: 'MANUAL' }))
  ];
  $('slots').innerHTML = rows.map(row => {
    const r = row.record, l = slotLabel(r);
    return `<div style="display:flex;gap:6px;align-items:stretch"><button class="slot ${r ? '' : 'empty'}" data-slot="${row.id}" style="flex:1"><span class="num">${row.kind === 'AUTO' ? 'A' + (rows.indexOf(row)+1) : String(rows.indexOf(row)-2).padStart(2,'0')}</span><span><b>${row.label}</b><span>${esc(l)}</span></span></button>${r && row.kind === 'MANUAL' && !r.corrupt ? `<button ${slotTool} data-rename="${row.id}">RENAME</button>` : ''}${r && !r.corrupt ? `<button ${slotTool} data-export="${row.id}">EXPORT</button>` : ''}${r ? `<button ${slotTool} data-del="${row.id}">DELETE</button>` : ''}</div>`;
  }).join('') + `<div style="margin-top:10px;text-align:center"><button ${slotTool} id="import-save">IMPORT A SAVE FILE…</button><input type="file" id="import-file" accept=".hoe,.txt,.json" hidden></div>`;
  $('slots').querySelectorAll('[data-slot]').forEach(b => b.addEventListener('click', () => loadSlot(b.dataset.slot)));
  $('slots').querySelectorAll('[data-rename]').forEach(b => b.addEventListener('click', async () => {
    const slot = Number(b.dataset.rename.split(':')[1]);
    const record = await repository.getRecord(b.dataset.rename);
    const current = record?.metadata?.displayName || record?.metadata?.nation || '';
    const name = window.prompt('Name this saved campaign (32 characters maximum):', current);
    if (name === null) return;
    try { await repository.renameManual(slot, name); $('load-note').textContent = 'Save renamed.'; await renderSlots(); }
    catch (error) { $('load-note').textContent = 'Could not rename save: ' + error.message; }
  }));
  $('slots').querySelectorAll('[data-del]').forEach(b => b.addEventListener('click', async () => {
    const k = b.dataset.del;
    if (b.dataset.confirm !== '1') { b.dataset.confirm = '1'; b.textContent = 'CONFIRM'; setTimeout(() => { if (b.isConnected) { b.dataset.confirm = ''; b.textContent = 'DELETE'; } }, 3000); return; }
    await repository.deleteRecord(k); $('load-note').textContent = 'Save deleted.'; await renderSlots(); refreshMenu();
  }));
  $('slots').querySelectorAll('[data-export]').forEach(b => b.addEventListener('click', async () => {
    try {
      const text = await repository.exportRecord(b.dataset.export); if (!text) return;
      const env = await repository.getEnvelope(b.dataset.export);
      const name = (env?.label?.nation || 'campaign').replace(/[^a-z0-9]+/gi, '_');
      const url = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
      const a = document.createElement('a'); a.href = url; a.download = `HonorOfEmpires_${name}_turn${env?.label?.turn ?? ''}.hoe`; document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
    } catch (error) { $('load-note').textContent = `Could not export: ${error.message}`; }
  }));
  $('import-save').addEventListener('click', () => $('import-file').click());
  $('import-file').addEventListener('change', async ev => {
    const file = ev.target.files?.[0]; if (!file) return;
    try {
      const slotText = window.prompt('Choose an import destination: manual slot 1–10.', '1');
      if (slotText === null) return;
      const slot = Number(slotText);
      if (!Number.isInteger(slot) || slot < 1 || slot > 10) throw new Error('Choose a manual slot from 1 through 10.');
      const existing = await repository.getRecord('manual:' + slot);
      if (existing && !window.confirm('Manual slot ' + slot + ' is occupied. Replace that save?')) return;
      await repository.importManual(slot, await file.text(), { overwrite: !!existing });
      $('load-note').textContent = `Imported into manual slot ${slot}.`; chime(720);
    } catch (error) { $('load-note').textContent = `Could not import: ${error.message}`; chime(330); }
    await renderSlots();
  });
}
async function renderContinue() {
  const repository = await getSaveRepository();
  const record = await repository.latestAutosave();
  const env = record ? await repository.getEnvelope(record.id) : null;
  const recovery = await repository.recoveryIfNewer();
  $('continue-lede').textContent = recovery ? 'A newer recovery point is available.' : env && !env.corrupt ? `${env.label?.nation ?? 'Your nation'} awaits your command.` : 'No campaign is under way.';
  $('continue-body').textContent = recovery ? slotLabel(recovery) : env && !env.corrupt ? slotLabel(record) : 'When you begin a campaign, it will be waiting for you here.';
  const btn = $('continue-action');
  btn.textContent = recovery ? 'RECOVER LAST SESSION' : env && !env.corrupt ? 'RESUME CAMPAIGN' : 'NEW CAMPAIGN';
  btn.onclick = e => { e.stopImmediatePropagation(); if (recovery) loadSlot('recovery:active'); else if (env && !env.corrupt) loadSlot(record.id); else openPanel('panel-new'); };
  btn.removeAttribute('data-open');
}
async function refreshMenu() {
  const repository = await getSaveRepository();
  const recovery = await repository.recoveryIfNewer();
  const record = await repository.latestAutosave();
  const sub = $('continue-sub');
  if (recovery) { sub.hidden = false; sub.textContent = 'Recovery available · ' + slotLabel(recovery); }
  else if (record) { sub.hidden = false; sub.textContent = slotLabel(record); }
  else sub.hidden = true;
}
$('btn-continue').addEventListener('click', async e => {
  e.stopImmediatePropagation(); chime();
  const repository = await getSaveRepository();
  const recovery = await repository.recoveryIfNewer();
  const record = await repository.latestAutosave();
  if (recovery) openPanel('panel-continue');
  else if (record) loadSlot(record.id);
  else openPanel('panel-continue');
}, true);

/* ---------- settings ---------- */
function wireSwitch(id, key, fn) { const sw = $(id); if (!sw) return; sw.setAttribute('aria-pressed', String(!!prefs[key])); sw.addEventListener('click', () => { prefs[key] = !prefs[key]; sw.setAttribute('aria-pressed', String(prefs[key])); prefs.save(); fn?.(prefs[key]); chime(prefs[key] ? 700 : 380); }); }
wireSwitch('sw-sfx', 'sfx'); wireSwitch('sw-mapfx', 'mapFx'); wireSwitch('sw-motion', 'motion', on => document.body.classList.toggle('no-motion', on));
wireSwitch('sw-music', 'music', () => applyMusicPrefs(prefs));
{
  const vol = $('music-vol'), lab = $('music-vol-label');
  const word = v => v <= 0 ? 'Silent' : v <= 25 ? 'Soft' : v <= 60 ? 'Medium' : 'Full';
  if (vol) {
    vol.value = String(prefs.musicVol ?? 25); lab.textContent = word(+vol.value);
    vol.addEventListener('input', () => { prefs.musicVol = +vol.value; lab.textContent = word(prefs.musicVol); prefs.save(); applyMusicPrefs(prefs); });
  }
}
document.body.classList.toggle('no-motion', !!prefs.motion);
document.querySelectorAll('#orient-seg button').forEach(b => { b.setAttribute('aria-pressed', String(b.dataset.orient === prefs.orient)); b.addEventListener('click', () => { document.querySelectorAll('#orient-seg button').forEach(x => x.setAttribute('aria-pressed', 'false')); b.setAttribute('aria-pressed', 'true'); prefs.orient = b.dataset.orient; prefs.save(); applyOrientation(); chime(); }); });
function applyOrientation() {
  document.documentElement.classList.toggle('force-portrait', prefs.orient === 'portrait');
  document.documentElement.classList.toggle('force-landscape', prefs.orient === 'landscape');
  const lock = screen.orientation?.lock;
  if (lock && prefs.orient !== 'auto') screen.orientation.lock(prefs.orient).catch(() => { /* browsers allow locking only in full screen or an installed app */ });
  else if (screen.orientation?.unlock && prefs.orient === 'auto') { try { screen.orientation.unlock(); } catch { } }
  window.dispatchEvent(new Event('resize'));
}

/* ---------- exit ---------- */
$('exit-btn')?.addEventListener('click', () => { closePanels(); $('farewell').classList.add('open'); });
$('return-btn')?.addEventListener('click', () => { $('farewell').classList.remove('open'); chime(); });

function toast(text) { const h = $('settle-toasts') || ($('game').hidden ? $('menu-note') : $('game')); if (h?.id === 'menu-note') { h.textContent = text; clearTimeout(toast.t); toast.t = setTimeout(() => { if (h.textContent === text) h.textContent = ''; }, 3200); return; } if ([...h.children].some(c => c.textContent === text)) return; const t = document.createElement('div'); t.className = 'toast'; t.textContent = text; h.append(t); setTimeout(() => t.remove(), 2800); while (h.children.length > 2) h.firstChild.remove(); }
function chooser(ids, fn) { const c = document.createElement('div'); c.className = 'chooser'; c.style.left = '50%'; c.style.top = '30%'; c.style.transform = 'translateX(-50%)'; c.innerHTML = '<div class="hdr">WHICH TERRITORY?</div>' + ids.map(id => `<button data-id="${id}">${esc(terr(id).name)}</button>`).join(''); c.addEventListener('click', e => { const b = e.target.closest('[data-id]'); if (!b) return; c.remove(); fn(b.dataset.id); }); $('game').append(c); }

applyOrientation();
applyMusicPrefs(prefs); menuMusic();
// Warm the save repository after the menu's first paint; Continue/Load can also initialize it on demand.
const warmSaveRepository = () => getSaveRepository().then(refreshMenu).catch(error => console.warn('Save repository initialization failed', error));
if (typeof window.requestIdleCallback === 'function') window.requestIdleCallback(warmSaveRepository, { timeout: 6000 });
else setTimeout(warmSaveRepository, 2000);
window.__hoe = { get game() { return game; }, storage, initSaves: getSaveRepository };

```

---

## FILE 04/11 — `src/ui/map_atlas.js`

```js
/* Core Build 0.32 (+0.35 landmarks and status badges): sprite atlas rects — [x, y, w, h] of each culture_type in src/assets/map_sprites/<sheet>.webp (generated). */
export const ATLAS = {"era_01_ancient":{"east_asian_army_large":[0,0,210,139],"east_asian_army_small":[212,0,178,119],"east_asian_city":[392,0,289,141],"east_asian_mine":[683,0,249,142],"european_army_large":[934,0,235,113],"european_army_small":[1171,0,170,90],"european_city":[0,144,279,158],"european_mine":[281,144,249,146],"greco_roman_army_large":[532,144,221,121],"greco_roman_army_small":[755,144,200,98],"greco_roman_city":[957,144,299,143],"greco_roman_mine":[0,304,253,143],"mesoamerican_army_large":[255,304,216,144],"mesoamerican_army_small":[473,304,175,96],"mesoamerican_city":[650,304,301,149],"mesoamerican_mine":[953,304,277,151],"middle_eastern_army_large":[0,457,214,124],"middle_eastern_army_small":[216,457,172,105],"middle_eastern_city":[390,457,289,129],"middle_eastern_mine":[681,457,278,133],"nordic_army_large":[961,457,225,126],"nordic_army_small":[1188,457,212,122],"nordic_city":[0,592,307,151],"nordic_mine":[309,592,256,146]},"era_02_bronze":{"east_asian_army_large":[0,0,300,133],"east_asian_army_small":[302,0,168,106],"east_asian_city":[472,0,237,128],"east_asian_mine":[711,0,207,144],"european_army_large":[920,0,310,143],"european_army_small":[0,146,170,105],"european_city":[172,146,248,156],"european_mine":[422,146,207,147],"greco_roman_army_large":[631,146,278,152],"greco_roman_army_small":[911,146,178,116],"greco_roman_city":[1091,146,269,148],"greco_roman_mine":[0,304,214,143],"mesoamerican_army_large":[216,304,278,159],"mesoamerican_army_small":[496,304,169,105],"mesoamerican_city":[667,304,270,135],"mesoamerican_mine":[939,304,205,147],"middle_eastern_army_large":[0,465,279,145],"middle_eastern_army_small":[281,465,176,99],"middle_eastern_city":[459,465,251,142],"middle_eastern_mine":[712,465,210,128],"nordic_army_large":[924,465,284,146],"nordic_army_small":[1210,465,177,110],"nordic_city":[0,613,310,145],"nordic_mine":[312,613,213,146]},"era_03_iron":{"east_asian_army_large":[0,0,285,118],"east_asian_army_small":[287,0,114,99],"east_asian_city":[403,0,208,126],"east_asian_mine":[613,0,189,126],"european_army_large":[804,0,289,114],"european_army_small":[1095,0,118,85],"european_city":[0,128,214,120],"european_mine":[216,128,165,115],"greco_roman_army_large":[383,128,274,121],"greco_roman_army_small":[659,128,126,85],"greco_roman_city":[787,128,214,128],"greco_roman_mine":[1003,128,210,122],"mesoamerican_army_large":[0,258,281,118],"mesoamerican_army_small":[283,258,124,89],"mesoamerican_city":[409,258,215,125],"mesoamerican_mine":[626,258,196,123],"middle_eastern_army_large":[824,258,295,114],"middle_eastern_army_small":[1121,258,131,92],"middle_eastern_city":[0,385,227,129],"middle_eastern_mine":[229,385,194,117],"nordic_army_large":[425,385,268,125],"nordic_army_small":[695,385,131,87],"nordic_city":[828,385,229,130],"nordic_mine":[1059,385,189,127]},"era_04_medieval":{"east_asian_army_large":[0,0,280,119],"east_asian_army_small":[282,0,111,94],"east_asian_city":[395,0,206,128],"east_asian_mine":[603,0,186,127],"european_army_large":[791,0,285,110],"european_army_small":[1078,0,113,75],"european_city":[1193,0,201,124],"european_mine":[0,130,162,113],"greco_roman_army_large":[164,130,270,119],"greco_roman_army_small":[436,130,121,80],"greco_roman_city":[559,130,213,128],"greco_roman_mine":[774,130,208,117],"mesoamerican_army_large":[984,130,283,114],"mesoamerican_army_small":[1269,130,119,90],"mesoamerican_city":[0,260,215,123],"mesoamerican_mine":[217,260,193,121],"middle_eastern_army_large":[412,260,296,109],"middle_eastern_army_small":[710,260,119,86],"middle_eastern_city":[831,260,221,129],"middle_eastern_mine":[1054,260,193,113],"nordic_army_large":[0,391,266,122],"nordic_army_small":[268,391,133,84],"nordic_city":[403,391,222,128],"nordic_mine":[627,391,188,126]},"era_05_renaissance":{"east_asian_army_large":[0,0,284,122],"east_asian_army_small":[286,0,115,94],"east_asian_city":[403,0,206,128],"east_asian_mine":[611,0,188,128],"european_army_large":[801,0,288,116],"european_army_small":[1091,0,108,82],"european_city":[0,130,237,124],"european_mine":[239,130,162,117],"greco_roman_army_large":[403,130,264,117],"greco_roman_army_small":[669,130,123,80],"greco_roman_city":[794,130,210,126],"greco_roman_mine":[1006,130,210,119],"mesoamerican_army_large":[0,258,279,112],"mesoamerican_army_small":[281,258,122,87],"mesoamerican_city":[405,258,216,128],"mesoamerican_mine":[623,258,193,129],"middle_eastern_army_large":[818,258,295,117],"middle_eastern_army_small":[1115,258,121,86],"middle_eastern_city":[0,389,222,126],"middle_eastern_mine":[224,389,195,109],"nordic_army_large":[421,389,265,123],"nordic_army_small":[688,389,127,82],"nordic_city":[817,389,216,131],"nordic_mine":[1035,389,188,126]},"era_06_industrial_ww2":{"east_asian_army_large":[0,0,312,119],"east_asian_army_small":[314,0,128,78],"east_asian_city":[444,0,192,125],"east_asian_mine":[638,0,187,127],"european_army_large":[827,0,304,116],"european_army_small":[1133,0,134,68],"european_city":[0,129,193,128],"european_mine":[195,129,185,124],"greco_roman_army_large":[382,129,286,122],"greco_roman_army_small":[670,129,123,74],"greco_roman_city":[795,129,213,128],"greco_roman_mine":[1010,129,209,116],"mesoamerican_army_large":[0,259,302,113],"mesoamerican_army_small":[304,259,129,84],"mesoamerican_city":[435,259,223,124],"mesoamerican_mine":[660,259,193,122],"middle_eastern_army_large":[855,259,302,117],"middle_eastern_army_small":[1159,259,137,85],"middle_eastern_city":[0,385,219,129],"middle_eastern_mine":[221,385,197,123],"nordic_army_large":[420,385,291,119],"nordic_army_small":[713,385,131,81],"nordic_city":[846,385,225,127],"nordic_mine":[1073,385,188,125]},"era_07_modern":{"east_asian_army_large":[0,0,298,116],"east_asian_army_small":[300,0,119,78],"east_asian_city":[421,0,205,130],"east_asian_mine":[628,0,196,123],"european_army_large":[826,0,290,112],"european_army_small":[1118,0,118,70],"european_city":[0,132,203,125],"european_mine":[205,132,203,123],"greco_roman_army_large":[410,132,277,116],"greco_roman_army_small":[689,132,120,72],"greco_roman_city":[811,132,195,123],"greco_roman_mine":[1008,132,208,116],"mesoamerican_army_large":[0,259,292,111],"mesoamerican_army_small":[294,259,118,81],"mesoamerican_city":[414,259,221,128],"mesoamerican_mine":[637,259,198,126],"middle_eastern_army_large":[837,259,297,109],"middle_eastern_army_small":[1136,259,111,84],"middle_eastern_city":[0,389,209,127],"middle_eastern_mine":[211,389,197,127],"nordic_army_large":[410,389,256,108],"nordic_army_small":[668,389,125,80],"nordic_city":[795,389,211,130],"nordic_mine":[1008,389,189,130]},"era_08_future":{"east_asian_army_large":[0,0,282,114],"east_asian_army_small":[284,0,157,88],"east_asian_city":[443,0,191,125],"east_asian_mine":[636,0,187,126],"european_army_large":[825,0,288,115],"european_army_small":[1115,0,154,95],"european_city":[0,128,180,126],"european_mine":[182,128,170,118],"greco_roman_army_large":[354,128,273,121],"greco_roman_army_small":[629,128,154,82],"greco_roman_city":[785,128,208,127],"greco_roman_mine":[995,128,208,107],"mesoamerican_army_large":[0,257,282,115],"mesoamerican_army_small":[284,257,159,99],"mesoamerican_city":[445,257,203,127],"mesoamerican_mine":[650,257,196,127],"middle_eastern_army_large":[848,257,289,114],"middle_eastern_army_small":[1139,257,157,90],"middle_eastern_city":[0,386,210,128],"middle_eastern_mine":[212,386,196,120],"nordic_army_large":[410,386,262,119],"nordic_army_small":[674,386,157,92],"nordic_city":[833,386,212,126],"nordic_mine":[1047,386,188,142]},"exp_01_improvements_early":{"east_asian_farm_early":[0,0,293,126],"east_asian_lumber_early":[295,0,292,126],"east_asian_port_early":[589,0,284,126],"east_asian_quarry_early":[875,0,286,126],"european_farm_early":[0,128,292,140],"european_lumber_early":[294,128,292,145],"european_port_early":[588,128,287,145],"european_quarry_early":[877,128,264,135],"greco_roman_farm_early":[0,275,294,125],"greco_roman_lumber_early":[296,275,291,125],"greco_roman_port_early":[589,275,292,125],"greco_roman_quarry_early":[883,275,290,125],"mesoamerican_farm_early":[0,402,295,129],"mesoamerican_lumber_early":[297,402,294,129],"mesoamerican_port_early":[593,402,286,129],"mesoamerican_quarry_early":[881,402,291,129],"middle_eastern_farm_early":[0,533,294,120],"middle_eastern_lumber_early":[296,533,293,120],"middle_eastern_port_early":[591,533,288,120],"middle_eastern_quarry_early":[881,533,289,120],"nordic_farm_early":[0,655,291,123],"nordic_lumber_early":[293,655,290,123],"nordic_port_early":[585,655,291,123],"nordic_quarry_early":[878,655,285,123]},"exp_02_improvements_late":{"east_asian_farm_late":[0,0,294,125],"east_asian_lumber_late":[296,0,292,125],"east_asian_port_late":[590,0,283,125],"east_asian_power_refinery":[875,0,287,125],"european_farm_late":[0,127,294,147],"european_lumber_late":[296,127,293,141],"european_port_late":[591,127,284,142],"european_power_refinery":[877,127,286,149],"greco_roman_farm_late":[0,278,293,121],"greco_roman_lumber_late":[295,278,293,121],"greco_roman_port_late":[590,278,293,121],"greco_roman_power_refinery":[885,278,288,121],"mesoamerican_farm_late":[0,401,294,132],"mesoamerican_lumber_late":[296,401,294,132],"mesoamerican_port_late":[592,401,286,132],"mesoamerican_power_refinery":[880,401,293,132],"middle_eastern_farm_late":[0,535,295,117],"middle_eastern_lumber_late":[297,535,293,117],"middle_eastern_port_late":[592,535,287,117],"middle_eastern_power_refinery":[881,535,288,117],"nordic_farm_late":[0,654,290,124],"nordic_lumber_late":[292,654,290,124],"nordic_port_late":[584,654,286,124],"nordic_power_refinery":[872,654,288,124]},"exp_03_forts_infra":{"east_asian_border_fort":[0,0,293,128],"east_asian_bridge":[295,0,292,128],"east_asian_trade_post":[589,0,291,128],"east_asian_watchtower":[882,0,294,128],"european_border_fort":[0,130,293,148],"european_bridge":[295,130,294,133],"european_trade_post":[591,130,289,147],"european_watchtower":[882,130,292,138],"greco_roman_border_fort":[0,280,292,123],"greco_roman_bridge":[294,280,297,123],"greco_roman_trade_post":[593,280,289,123],"greco_roman_watchtower":[884,280,290,123],"mesoamerican_border_fort":[0,405,293,130],"mesoamerican_bridge":[295,405,293,130],"mesoamerican_trade_post":[590,405,292,130],"mesoamerican_watchtower":[884,405,298,130],"middle_eastern_border_fort":[0,537,295,116],"middle_eastern_bridge":[297,537,292,116],"middle_eastern_trade_post":[591,537,291,116],"middle_eastern_watchtower":[884,537,294,116],"nordic_border_fort":[0,655,291,123],"nordic_bridge":[293,655,299,123],"nordic_trade_post":[594,655,289,123],"nordic_watchtower":[885,655,290,123]},"exp_04_naval":{"east_asian_naval_early":[0,0,138,102],"east_asian_naval_modern_future":[140,0,281,106],"east_asian_naval_sail":[423,0,270,113],"east_asian_naval_ww2":[695,0,284,129],"european_naval_early":[981,0,83,97],"european_naval_modern_future":[1066,0,279,140],"european_naval_sail":[0,142,263,121],"european_naval_ww2":[265,142,277,123],"greco_roman_naval_early":[544,142,226,111],"greco_roman_naval_modern_future":[772,142,282,119],"greco_roman_naval_sail":[1056,142,279,137],"greco_roman_naval_ww2":[0,281,283,124],"mesoamerican_naval_early":[285,281,270,110],"mesoamerican_naval_modern_future":[557,281,282,112],"mesoamerican_naval_sail":[841,281,272,130],"mesoamerican_naval_ww2":[1115,281,276,115],"middle_eastern_naval_early":[0,413,119,101],"middle_eastern_naval_modern_future":[121,413,280,116],"middle_eastern_naval_sail":[403,413,260,125],"middle_eastern_naval_ww2":[665,413,285,120],"nordic_naval_early":[952,413,227,108],"nordic_naval_modern_future":[0,540,284,128],"nordic_naval_sail":[286,540,262,138],"nordic_naval_ww2":[550,540,283,125]},"exp_05_air_orbital":{"east_asian_air_future_orbital":[0,0,247,128],"east_asian_air_modern_jet":[249,0,243,123],"east_asian_air_ww2_bomber":[494,0,313,129],"east_asian_air_ww2_fighter":[809,0,313,129],"european_air_future_orbital":[1124,0,260,135],"european_air_modern_jet":[0,137,248,123],"european_air_ww2_bomber":[250,137,258,102],"european_air_ww2_fighter":[510,137,294,121],"greco_roman_air_future_orbital":[806,137,289,125],"greco_roman_air_modern_jet":[1097,137,246,125],"greco_roman_air_ww2_bomber":[0,264,290,125],"greco_roman_air_ww2_fighter":[292,264,290,125],"mesoamerican_air_future_orbital":[584,264,246,128],"mesoamerican_air_modern_jet":[832,264,252,120],"mesoamerican_air_ww2_bomber":[1086,264,293,128],"mesoamerican_air_ww2_fighter":[0,394,295,128],"middle_eastern_air_future_orbital":[297,394,289,126],"middle_eastern_air_modern_jet":[588,394,293,126],"middle_eastern_air_ww2_bomber":[883,394,292,126],"middle_eastern_air_ww2_fighter":[0,524,295,126],"nordic_air_future_orbital":[297,524,288,123],"nordic_air_modern_jet":[587,524,293,123],"nordic_air_ww2_bomber":[882,524,290,123],"nordic_air_ww2_fighter":[0,652,290,123]},"exp_06_damage_siege":{"east_asian_battle_clash":[0,0,290,126],"east_asian_city_damaged":[292,0,292,126],"east_asian_city_ruins":[586,0,292,126],"east_asian_siege_camp":[880,0,290,126],"european_battle_clash":[0,128,291,141],"european_city_damaged":[293,128,292,149],"european_city_ruins":[587,128,293,133],"european_siege_camp":[882,128,292,144],"greco_roman_battle_clash":[0,279,292,124],"greco_roman_city_damaged":[294,279,290,124],"greco_roman_city_ruins":[586,279,290,124],"greco_roman_siege_camp":[878,279,296,124],"mesoamerican_battle_clash":[0,405,292,133],"mesoamerican_city_damaged":[294,405,296,133],"mesoamerican_city_ruins":[592,405,292,133],"mesoamerican_siege_camp":[886,405,295,133],"middle_eastern_battle_clash":[0,540,290,114],"middle_eastern_city_damaged":[292,540,291,114],"middle_eastern_city_ruins":[585,540,292,114],"middle_eastern_siege_camp":[879,540,290,114],"nordic_battle_clash":[0,656,289,121],"nordic_city_damaged":[291,656,290,121],"nordic_city_ruins":[583,656,290,121],"nordic_siege_camp":[875,656,297,121]},"exp_07_strategic_hubs":{"east_asian_airfield_starport":[0,0,305,129],"east_asian_great_wonder":[307,0,293,129],"east_asian_heavy_defense":[602,0,289,129],"east_asian_rail_logistics":[893,0,290,129],"european_airfield_starport":[0,131,295,133],"european_great_wonder":[297,131,296,142],"european_heavy_defense":[595,131,288,143],"european_rail_logistics":[885,131,293,137],"greco_roman_airfield_starport":[0,276,304,122],"greco_roman_great_wonder":[306,276,315,122],"greco_roman_heavy_defense":[623,276,314,122],"greco_roman_rail_logistics":[939,276,297,122],"mesoamerican_airfield_starport":[0,400,307,132],"mesoamerican_great_wonder":[309,400,303,132],"mesoamerican_heavy_defense":[614,400,307,132],"mesoamerican_rail_logistics":[923,400,321,132],"middle_eastern_airfield_starport":[0,534,310,117],"middle_eastern_great_wonder":[312,534,296,117],"middle_eastern_heavy_defense":[610,534,288,117],"middle_eastern_rail_logistics":[900,534,297,117],"nordic_airfield_starport":[0,653,293,123],"nordic_great_wonder":[295,653,315,123],"nordic_heavy_defense":[612,653,288,123],"nordic_rail_logistics":[902,653,297,123]},"exp_08_era_civic_econ":{"east_asian_civic_ancient":[0,0,311,130],"east_asian_civic_medieval":[313,0,294,130],"east_asian_factory_industrial":[609,0,289,130],"east_asian_research_future":[900,0,289,130],"european_civic_ancient":[0,132,295,142],"european_civic_medieval":[297,132,292,143],"european_factory_industrial":[591,132,290,146],"european_research_future":[883,132,286,144],"greco_roman_civic_ancient":[0,280,291,120],"greco_roman_civic_medieval":[293,280,292,120],"greco_roman_factory_industrial":[587,280,294,120],"greco_roman_research_future":[883,280,289,120],"mesoamerican_civic_ancient":[0,402,294,132],"mesoamerican_civic_medieval":[296,402,293,132],"mesoamerican_factory_industrial":[591,402,291,132],"mesoamerican_research_future":[884,402,285,132],"middle_eastern_civic_ancient":[0,536,295,114],"middle_eastern_civic_medieval":[297,536,295,114],"middle_eastern_factory_industrial":[594,536,297,114],"middle_eastern_research_future":[893,536,288,114],"nordic_civic_ancient":[0,652,290,126],"nordic_civic_medieval":[292,652,289,126],"nordic_factory_industrial":[583,652,294,126],"nordic_research_future":[879,652,290,126]},"exp_09_nodes_support":{"east_asian_army_medium":[0,0,292,124],"east_asian_raw_resource_node":[294,0,293,124],"east_asian_supply_engineers":[589,0,289,124],"east_asian_transport_hub":[880,0,289,124],"european_army_medium":[0,126,293,139],"european_raw_resource_node":[295,126,292,141],"european_supply_engineers":[589,126,290,141],"european_transport_hub":[881,126,288,139],"greco_roman_army_medium":[0,269,290,125],"greco_roman_raw_resource_node":[292,269,296,125],"greco_roman_supply_engineers":[590,269,295,125],"greco_roman_transport_hub":[887,269,289,125],"mesoamerican_army_medium":[0,396,293,133],"mesoamerican_raw_resource_node":[295,396,296,133],"mesoamerican_supply_engineers":[593,396,287,133],"mesoamerican_transport_hub":[882,396,289,133],"middle_eastern_army_medium":[0,531,291,113],"middle_eastern_raw_resource_node":[293,531,293,113],"middle_eastern_supply_engineers":[588,531,289,113],"middle_eastern_transport_hub":[879,531,288,113],"nordic_army_medium":[0,646,290,121],"nordic_raw_resource_node":[292,646,292,121],"nordic_supply_engineers":[586,646,293,121],"nordic_transport_hub":[881,646,289,121]},"vfx_landmarks":{"any_ancient_ruins":[1,1,200,194],"any_arctic_glacier":[203,1,200,162],"any_coral_reef_atoll":[405,1,200,148],"any_desert_oasis":[607,1,200,163],"any_future_energy_spire":[1,203,185,200],"any_future_orbital_tether":[203,203,173,200],"any_geothermal_hot_springs":[405,203,200,161],"any_giant_tree_grove":[607,203,200,193],"any_meteor_crystal_crater":[1,405,200,139],"any_sacred_mountain_peak":[203,405,200,180],"any_volcano_active":[405,405,200,185],"any_waterfall_canyon":[607,405,200,174]},"vfx_badges":{"any_diplomatic_crisis":[1,1,96,95],"any_fortified":[99,1,96,96],"any_future_orbital_shield":[197,1,96,96],"any_golden_age":[295,1,96,95],"any_low_supply":[1,99,96,96],"any_plague_attrition":[99,99,96,95],"any_rebellion_unrest":[197,99,96,95],"any_reinforcing":[295,99,96,95],"any_resource_shortage":[1,197,96,96],"any_trade_hub":[99,197,96,95],"any_under_construction":[197,197,96,95],"any_under_siege":[295,197,96,95]}};

```

---

## FILE 05/11 — `src/ui/map_emblems.js`

```js
/* Core Build 0.32: Map Asset Package — embossed SVG emblems for the zoomed-out strategic view. */
// Generates crisp, embossed SVG map emblems for Honor of Empires
// Supports dynamic faction colors, diplomatic stances, and bitmap caching for Canvas2D

const EMBLEM_CACHE = new Map();

export const DIPLO_PALETTES = {
  player:  { fill: '#1e4d8c', trim: '#e6c26e', glow: 'rgba(230, 194, 110, 0.45)' },
  ally:    { fill: '#1f6f4a', trim: '#b7e4c7', glow: 'rgba(45, 180, 110, 0.35)' },
  neutral: { fill: '#5c5a54', trim: '#d4cfc2', glow: 'rgba(0, 0, 0, 0.35)' },
  enemy:   { fill: '#8c1d1d', trim: '#f0b86c', glow: 'rgba(220, 40, 40, 0.45)' }
};

function wrapSvg(inner, size = 64) {
  return `
    <svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 64 64">
      <defs>
        <linearGradient id="metalGold" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#f7e3a1"/>
          <stop offset="50%" stop-color="#c99b3b"/>
          <stop offset="100%" stop-color="#7a5718"/>
        </linearGradient>
        <linearGradient id="metalSteel" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#eef2f5"/>
          <stop offset="50%" stop-color="#9aa4ad"/>
          <stop offset="100%" stop-color="#4d555e"/>
        </linearGradient>
        <filter id="drop" x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="0" dy="2" stdDeviation="2" flood-color="#000" flood-opacity="0.65"/>
        </filter>
      </defs>
      <g filter="url(#drop)">${inner}</g>
    </svg>`.trim();
}

const TEMPLATES = {
  city_capital: (c) => `
    <path d="M8 18 L18 18 L18 44 L13 39 L8 44 Z" fill="${c.fill}" stroke="url(#metalGold)" stroke-width="1.5"/>
    <path d="M46 18 L56 18 L56 44 L51 39 L46 44 Z" fill="${c.fill}" stroke="url(#metalGold)" stroke-width="1.5"/>
    <path d="M21 15 L24 7 L29 12 L32 5 L35 12 L40 7 L43 15 Z" fill="url(#metalGold)" stroke="#3d2b07" stroke-width="1.2"/>
    <path d="M16 15 H48 V35 C48 47 32 56 32 56 C32 56 16 47 16 35 Z" fill="${c.fill}" stroke="url(#metalGold)" stroke-width="3"/>
    <path d="M23 41 V27 H26 V30 H29 V25 H35 V30 H38 V27 H41 V41 Z" fill="${c.trim}" stroke="#1a140a" stroke-width="1"/>
    <rect x="30" y="34" width="4" height="7" rx="2" fill="#1a140a"/>
  `,
  city_standard: (c) => `
    <path d="M15 14 H49 V34 C49 46 32 55 32 55 C32 55 15 46 15 34 Z" fill="${c.fill}" stroke="url(#metalGold)" stroke-width="2.5"/>
    <path d="M22 40 V26 H26 V29 H30 V26 H34 V29 H38 V26 H42 V40 Z" fill="${c.trim}" stroke="#1a140a" stroke-width="1"/>
    <rect x="30" y="34" width="4" height="6" rx="1.5" fill="#1a140a"/>
  `,
  city_outpost: (c) => `
    <circle cx="32" cy="32" r="19" fill="${c.fill}" stroke="url(#metalSteel)" stroke-width="2.5"/>
    <path d="M25 41 V26 L32 20 L39 26 V41 Z" fill="${c.trim}" stroke="#1a140a" stroke-width="1.2"/>
    <rect x="30" y="33" width="4" height="8" fill="#1a140a"/>
  `,
  army_small: (c) => `
    <path d="M22 14 H42 V38 L32 48 L22 38 Z" fill="${c.fill}" stroke="url(#metalSteel)" stroke-width="2.2"/>
    <path d="M32 19 L35 25 H33.5 V36 H36 V38.5 H33.5 V42 H30.5 V38.5 H28 V36 H30.5 V25 H29 Z" fill="url(#metalSteel)" stroke="#111" stroke-width="0.8"/>
    <circle cx="32" cy="54" r="3" fill="${c.trim}" stroke="#111" stroke-width="1"/>
  `,
  army_medium: (c) => `
    <path d="M16 12 H48 V32 C48 43 32 51 32 51 C32 51 16 43 16 32 Z" fill="${c.fill}" stroke="url(#metalGold)" stroke-width="2.5"/>
    <g stroke="#111" stroke-width="1" fill="url(#metalSteel)">
      <path d="M22 20 L42 40 L40 42 L20 22 Z"/>
      <path d="M42 20 L22 40 L24 42 L44 22 Z"/>
    </g>
    <circle cx="27" cy="56" r="3" fill="${c.trim}" stroke="#111" stroke-width="1"/>
    <circle cx="37" cy="56" r="3" fill="${c.trim}" stroke="#111" stroke-width="1"/>
  `,
  army_large: (c) => `
    <path d="M7 14 L15 14 L15 41 L11 36 L7 41 Z" fill="${c.fill}" stroke="url(#metalGold)" stroke-width="1.5"/>
    <path d="M49 14 L57 14 L57 41 L53 36 L49 41 Z" fill="${c.fill}" stroke="url(#metalGold)" stroke-width="1.5"/>
    <path d="M15 10 H49 V33 C49 45 32 53 32 53 C32 53 15 45 15 33 Z" fill="${c.fill}" stroke="url(#metalGold)" stroke-width="3.2"/>
    <path d="M19 14 H45 V32 C45 41 32 48 32 48 C32 48 19 41 19 32 Z" fill="none" stroke="${c.trim}" stroke-width="1" opacity="0.6"/>
    <g stroke="#111" stroke-width="1.1" fill="url(#metalSteel)">
      <path d="M21 19 L43 41 L40 44 L18 22 Z"/>
      <path d="M43 19 L21 41 L24 44 L46 22 Z"/>
    </g>
    <polygon points="32,14 34,19 39,19 35,22 36.5,27 32,24 27.5,27 29,22 25,19 30,19" fill="url(#metalGold)" stroke="#2b1d04" stroke-width="0.8"/>
    <circle cx="23" cy="58" r="3" fill="url(#metalGold)" stroke="#111" stroke-width="1"/>
    <circle cx="32" cy="58" r="3.4" fill="url(#metalGold)" stroke="#111" stroke-width="1"/>
    <circle cx="41" cy="58" r="3" fill="url(#metalGold)" stroke="#111" stroke-width="1"/>
  `,
  improvement_mine: () => `
    <circle cx="32" cy="32" r="22" fill="#3a3632" stroke="url(#metalSteel)" stroke-width="2.5"/>
    <path d="M20 44 L40 24" stroke="#8a5a2b" stroke-width="4" stroke-linecap="round"/>
    <path d="M44 44 L24 24" stroke="#8a5a2b" stroke-width="4" stroke-linecap="round"/>
    <path d="M33 17 Q43 19 47 29 L43 31 Q39 23 32 21 Z" fill="url(#metalSteel)" stroke="#111" stroke-width="1"/>
    <path d="M31 17 Q21 19 17 29 L21 31 Q25 23 32 21 Z" fill="url(#metalSteel)" stroke="#111" stroke-width="1"/>
  `,
  improvement_farm: () => `
    <circle cx="32" cy="32" r="22" fill="#3b4d23" stroke="url(#metalGold)" stroke-width="2.5"/>
    <path d="M32 48 V18" stroke="#f2c94c" stroke-width="3" stroke-linecap="round"/>
    <ellipse cx="26" cy="24" rx="3" ry="5" transform="rotate(-30 26 24)" fill="#f2c94c" stroke="#5c4208" stroke-width="0.8"/>
    <ellipse cx="38" cy="24" rx="3" ry="5" transform="rotate(30 38 24)" fill="#f2c94c" stroke="#5c4208" stroke-width="0.8"/>
    <ellipse cx="25" cy="33" rx="3" ry="5" transform="rotate(-35 25 33)" fill="#f2c94c" stroke="#5c4208" stroke-width="0.8"/>
    <ellipse cx="39" cy="33" rx="3" ry="5" transform="rotate(35 39 33)" fill="#f2c94c" stroke="#5c4208" stroke-width="0.8"/>
    <rect x="27" y="40" width="10" height="3" rx="1" fill="#8a5a2b"/>
  `,
  improvement_lumber: () => `
    <circle cx="32" cy="32" r="22" fill="#2b3d2c" stroke="url(#metalSteel)" stroke-width="2.5"/>
    <path d="M22 45 L42 21" stroke="#8a5a2b" stroke-width="4.5" stroke-linecap="round"/>
    <path d="M34 18 C43 18 47 24 46 32 L36 27 Z" fill="url(#metalSteel)" stroke="#111" stroke-width="1.2"/>
  `,
  improvement_port: (c) => `
    <circle cx="32" cy="32" r="22" fill="${c.fill}" stroke="url(#metalGold)" stroke-width="2.5"/>
    <circle cx="32" cy="19" r="3.5" fill="none" stroke="${c.trim}" stroke-width="2.5"/>
    <path d="M32 23 V44 M25 27 H39 M21 37 C21 44 27 46 32 46 C37 46 43 44 43 37" fill="none" stroke="${c.trim}" stroke-width="3" stroke-linecap="round"/>
  `
};

export function getMapEmblemImage(type, factionStyle = 'neutral', onLoad = null) {
  const palette = typeof factionStyle === 'string'
    ? (DIPLO_PALETTES[factionStyle] || DIPLO_PALETTES.neutral)
    : factionStyle;

  const key = `${type}_${palette.fill}_${palette.trim}`;
  if (EMBLEM_CACHE.has(key)) return EMBLEM_CACHE.get(key);

  const builder = TEMPLATES[type];
  if (!builder) return null;

  const svgStr = wrapSvg(builder(palette), 64);
  const img = new Image();
  if (onLoad) img.onload = onLoad;
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgStr);
  EMBLEM_CACHE.set(key, img);
  return img;
}

```

---

## FILE 06/11 — `src/ui/map_sprites.js`

```js
/* Core Build 0.32: Map Asset Package — era × culture sprites for cities, armies, fleets and improvements,
 * zoom LOD (emblems far out, sprites close in) and tiered roads.
 * Sprites (17 sheets × 6 cultures × 4 types, re-sliced from the package's raw sheets) are packed one atlas per sheet
 * in src/assets/map_sprites/<sheet>.webp; map_atlas.js holds where each sits. */
import { getMapEmblemImage } from './map_emblems.js';
import { MAP } from '../sim/world.js';
import { ATLAS } from './map_atlas.js';

const DIR = './src/assets/map_sprites/';

/** Game era → era sheet. */
export const ERA_SHEET = {
  ancient: 'era_01_ancient', bronze: 'era_02_bronze', iron: 'era_03_iron', medieval: 'era_04_medieval',
  renaissance: 'era_05_renaissance', industrial: 'era_06_industrial_ww2', world_wars: 'era_06_industrial_ww2',
  modern: 'era_07_modern', future: 'era_08_future',
};
export const ERA_INDEX = { ancient: 0, bronze: 1, iron: 2, medieval: 3, renaissance: 4, industrial: 5, world_wars: 5, modern: 6, future: 7 };

/** Game culture → one of the six art cultures. */
const ART_CULTURE = {
  celtic: 'european', iberian: 'european', germanic: 'nordic', arctic: 'nordic',
  italic: 'greco_roman', aegean: 'greco_roman', anatolian: 'greco_roman', balkan: 'greco_roman',
  nile: 'middle_eastern', mesopotamian: 'middle_eastern', levantine: 'middle_eastern', iranian: 'middle_eastern',
  berber: 'middle_eastern', sinitic: 'east_asian', east_asian: 'east_asian', mesoamerican: 'mesoamerican',
  // Core Build 0.36 (merge): eight cultures with their own map art (Gemini round 3, batches A and B)
  bantu: 'sub_saharan', indic: 'south_asian', steppe: 'steppe', arctic: 'circumpolar',
  austronesian: 'austronesian_pacific', oceanian: 'austronesian_pacific', american: 'first_nations', andean: 'andean',
};
/** Slavic lands sit inside the steppe, germanic and balkan culture boxes: their own art by country (arctic land stays circumpolar). */
const SLAVIC = new Set(['Russia', 'Ukraine', 'Belarus', 'Poland', 'Czech Republic', 'Czechia', 'Slovakia', 'Serbia', 'Croatia', 'Bosnia and Herzegovina',
  'Slovenia', 'Montenegro', 'North Macedonia', 'Macedonia', 'Bulgaria', 'Kosovo']);
const OCEANIAN_BY_COUNTRY = { Brazil: 'first_nations', Mongolia: 'steppe', China: 'east_asian', France: 'european', Portugal: 'european',
  Turkey: 'greco_roman', Yemen: 'middle_eastern', 'Saudi Arabia': 'middle_eastern', Oman: 'middle_eastern', Tajikistan: 'steppe', Pakistan: 'south_asian' };
/** The eight new cultures' sprites are single files (src/assets/map_sprites/cultures/<culture>/<sheet>_<subject>.webp). */
const NEW_CULTURES = new Set(['sub_saharan', 'south_asian', 'slavic', 'steppe', 'austronesian_pacific', 'first_nations', 'circumpolar', 'andean']);
/** Renderer sprite type → [batch sheet, subject] (null sheet = the era sheet). Types with no new equivalent fall back to OLD_LOOK. */
const NEW_TYPE = {
  city: [null, 'city'], army_small: [null, 'army_stack'], army_large: [null, 'army_stack'], mine: ['mine', null],
  farm_early: ['exp_01_improvements_early', 'farm_pasture'], lumber_early: ['exp_01_improvements_early', 'lumber_camp'],
  port_early: ['exp_01_improvements_early', 'fishing_wharf'], quarry_early: ['exp_01_improvements_early', 'mine_quarry'],
  farm_late: ['exp_02_improvements_late', 'mechanised_farm'], lumber_late: ['exp_01_improvements_early', 'lumber_camp'],
  port_late: ['exp_04_naval_units', 'port_dock'], power_refinery: ['exp_02_improvements_late', 'power_plant'],
  border_fort: ['exp_03_forts_bridges_trade', 'fortification'], bridge: ['exp_03_forts_bridges_trade', 'bridge'],
  trade_post: ['exp_03_forts_bridges_trade', 'trade_post'], watchtower: ['exp_09_nodes_support', 'outpost'],
  naval_early: ['exp_04_naval_units', 'ship_early'], naval_sail: ['exp_04_naval_units', 'ship_mid'],
  naval_ww2: ['exp_04_naval_units', 'ship_late'], naval_modern_future: ['exp_04_naval_units', 'ship_late'],
  air_ww2_fighter: ['exp_05_air_orbital_units', 'aircraft_early'], air_ww2_bomber: ['exp_05_air_orbital_units', 'aircraft_early'],
  air_modern_jet: ['exp_05_air_orbital_units', 'aircraft_jet'], air_future_orbital: ['exp_05_air_orbital_units', 'orbital_craft'],
  city_damaged: ['exp_06_siege_damage', 'city_damaged_heavy'], city_ruins: ['exp_06_siege_damage', 'city_ruins'],
  siege_camp: ['exp_06_siege_damage', 'siege_camp'], great_wonder: ['exp_07_strategic_wonders', 'wonder_1'],
  heavy_defense: ['exp_03_forts_bridges_trade', 'fortification'], rail_logistics: ['exp_03_forts_bridges_trade', 'road_hub'],
  civic_ancient: ['exp_08_civic_research', 'temple_monument'], civic_medieval: ['exp_08_civic_research', 'library_archive'],
  factory_industrial: ['exp_02_improvements_late', 'factory'], research_future: ['exp_08_civic_research', 'research_hub'],
  army_medium: [null, 'army_stack'], raw_resource_node: ['exp_09_nodes_support', 'resource_node'],
  supply_engineers: ['exp_09_nodes_support', 'supply_depot'], transport_hub: ['exp_03_forts_bridges_trade', 'road_hub'],
};
/** For the few types the new art lacks (battle clash, airfield): the look these cultures used before. */
const OLD_LOOK = { sub_saharan: 'middle_eastern', south_asian: 'middle_eastern', slavic: 'east_asian', steppe: 'east_asian',
  austronesian_pacific: 'east_asian', first_nations: 'mesoamerican', circumpolar: 'nordic', andean: 'mesoamerican' };
/** Art culture of a nation: its own culture, or (the player, tribes) the land of its capital. */
export function artCulture(civ, territoryId) {
  let c = civ?.cultureId;
  if (!c || c === 'player' || !ART_CULTURE[c]) c = MAP.byId.get(civ?.capitalId ?? territoryId)?.cultureId ?? MAP.byId.get(territoryId)?.cultureId;
  const geo = MAP.byId.get(civ?.capitalId ?? territoryId) || MAP.byId.get(territoryId);
  if (geo && SLAVIC.has(geo.country)) return geo.terrain === 'arctic' ? 'circumpolar' : 'slavic';
  // 'oceanian' is the catch-all culture box (it also covers Arabia, Brazil, Mongolia…): resolve its art by country
  if (c === 'oceanian' && geo) return OCEANIAN_BY_COUNTRY[geo.country] || (Math.abs(geo.lon ?? 0) > 110 || (geo.lat ?? 0) < -10 ? 'austronesian_pacific' : 'middle_eastern');
  return ART_CULTURE[c] || 'european';
}

/* ---------- loading ---------- */
/* One atlas per sheet (17 files); each sprite is cut out once into its own canvas and cached. */
const SHEETS = new Map(), CUTS = new Map();
const onAnyLoad = new Set();
/** Subscribe to sprite/emblem completion; returns an unsubscribe function for view teardown. */
export function onSpriteLoad(fn) { onAnyLoad.add(fn); return () => onAnyLoad.delete(fn); }
function notifySpriteLoad() { for (const fn of onAnyLoad) { try { fn(); } catch (e) { console.warn('sprite load listener', e); } } }
function sheetImage(sheet) {
  let rec = SHEETS.get(sheet);
  if (!rec) {
    const img = new Image();
    rec = { img, ready: false };
    img.onload = () => { rec.ready = true; notifySpriteLoad(); };
    img.onerror = () => { rec.failed = true; };
    img.src = `${DIR}${sheet}.webp`;
    SHEETS.set(sheet, rec);
  }
  return rec.ready ? rec.img : null;
}
const FILES = new Map();
function fileSprite(path) {
  let rec = FILES.get(path);
  if (!rec) {
    const img = new Image(); rec = { img, ready: false }; img.spriteKey = path;
    img.onload = () => { rec.ready = true; notifySpriteLoad(); };
    img.onerror = () => { rec.failed = true; };
    img.src = path; FILES.set(path, rec);
  }
  return rec.ready ? rec.img : null;
}
/** One of the eight new cultures' sprites; opts.level picks the city tier (1–2 village, 3 town, 4–5 great city). */
function newCultureSprite(sheet, culture, type, opts) {
  const m = NEW_TYPE[type]; if (!m) return sprite(sheet, OLD_LOOK[culture], type);
  let [file, subject] = m;
  const eraFile = /^era_/.test(sheet) ? sheet : null;
  if (type === 'mine') { const late = ['era_06_industrial_ww2', 'era_07_modern', 'era_08_future'].includes(sheet); file = late ? 'exp_02_improvements_late' : 'exp_01_improvements_early'; subject = late ? 'deep_mine' : 'mine_quarry'; }
  if (subject === 'city') { const lv = opts?.level || 2; subject = lv >= 4 ? 'city_tier3' : lv >= 3 ? 'city_tier2' : 'city_tier1'; }
  if (!file) file = eraFile || 'era_01_ancient';
  return fileSprite(`${DIR}cultures/${culture}/${file}_${subject}.webp`) || null;
}
export function sprite(sheet, culture, type, opts) {
  if (NEW_CULTURES.has(culture)) return newCultureSprite(sheet, culture, type, opts);
  const key = `${sheet}|${culture}_${type}`;
  const hit = CUTS.get(key); if (hit) return hit;
  const r = ATLAS[sheet]?.[`${culture}_${type}`]; if (!r) return null;
  const img = sheetImage(sheet); if (!img) return null;
  const c = document.createElement('canvas'); c.width = r[2]; c.height = r[3];
  c.getContext('2d').drawImage(img, r[0], r[1], r[2], r[3], 0, 0, r[2], r[3]);
  c.spriteKey = key;
  CUTS.set(key, c);
  return c;
}
export function emblem(type, palette) {
  const img = getMapEmblemImage(type, palette, notifySpriteLoad);
  return img?.complete && img.naturalWidth ? img : null;
}

/* ---------- what to draw ---------- */
const eraSheet = (eraId) => ERA_SHEET[eraId] || 'era_01_ancient';
const eraIdx = (eraId) => ERA_INDEX[eraId] ?? 0;

/** Army formation: small (1–3), medium (4–7, support sheet), large (8+). */
export function armySprite(civ, territoryId, tier) {
  const cul = artCulture(civ, territoryId);
  if (tier === 1) return NEW_CULTURES.has(cul) ? sprite(eraSheet(civ.eraId), cul, 'army_medium') : sprite('exp_09_nodes_support', cul, 'army_medium');
  return sprite(eraSheet(civ.eraId), cul, tier === 2 ? 'army_large' : 'army_small');
}
/** Fleet: oared ships to the Middle Ages, sail in the Renaissance, steel from the Industrial era. */
export function fleetSprite(civ, territoryId, army) {
  const cul = artCulture(civ, territoryId);
  const keys = Object.keys(army?.units || {}).join(' ').toLowerCase();
  const e = eraIdx(civ.eraId);
  let type = 'naval_early';
  if (e >= 6 || /carrier|nuclear|missile|stealth|orbital/.test(keys)) type = 'naval_modern_future';
  else if (e >= 5 || /ironclad|destroyer|battleship|cruiser|dreadnought|submarine/.test(keys)) type = 'naval_ww2';
  else if (e >= 4 || /caravel|carrack|frigate|galleon|man_of_war|ship_of_the_line/.test(keys)) type = 'naval_sail';
  return sprite('exp_04_naval', cul, type);
}
/** A city: the owner's era and culture; burning while besieged, rubble when razed. */
export function citySprite(civ, territoryId, city) {
  const cul = artCulture(civ, territoryId);
  if (city.ruins) return sprite('exp_06_damage_siege', cul, 'city_ruins');
  if (city.siege) return sprite('exp_06_damage_siege', cul, 'city_damaged');
  return sprite(eraSheet(civ?.eraId), cul, 'city', { level: city?.level });
}
export function siegeCampSprite(civ, territoryId) { return sprite('exp_06_damage_siege', artCulture(civ, territoryId), 'siege_camp'); }

/** Improvement sprites for a city: its defences, wonders, works and hubs, most telling first, at most `max`.
 *  ctx: { hasDeposit, railway, airbase, wonder } */
export function improvementSprites(civ, territoryId, city, ctx = {}, max = 4) {
  const cul = artCulture(civ, territoryId), e = eraIdx(civ?.eraId), b = new Set(city?.buildings || []);
  const late = e >= 5, out = [], walls = city?.walls || 0;
  const has = (...ids) => ids.filter(id => b.has(id));
  const add = (sheet, type, ids = []) => { if (out.length < max) out.push({ sheet, type, ids, img: sprite(sheet, cul, type) }); };
  const WALLS = ['palisade', 'stone_walls', 'fortress_walls', 'castle', 'star_fort', 'fortified_line', 'shield_generator'];
  // defences: palisade → watchtower; stone walls to castle → border fort; star fort and beyond → heavy defences
  if (walls >= 5) add('exp_07_strategic_hubs', 'heavy_defense', has(...WALLS, 'radar_station'));
  else if (walls >= 2) add('exp_03_forts_infra', 'border_fort', has(...WALLS, 'radar_station'));
  else if (walls >= 1 || b.has('radar_station')) add('exp_03_forts_infra', 'watchtower', has(...WALLS, 'radar_station'));
  if (ctx.wonder) add('exp_07_strategic_hubs', 'great_wonder');
  if (b.has('launch_complex') || ctx.airbase) add('exp_07_strategic_hubs', 'airfield_starport', has('launch_complex'));
  if (ctx.railway && b.has('harbor')) add('exp_09_nodes_support', 'transport_hub', has('harbor', 'fishing_huts'));
  else if (b.has('harbor')) add(late ? 'exp_02_improvements_late' : 'exp_01_improvements_early', late ? 'port_late' : 'port_early', has('harbor', 'fishing_huts'));
  if (ctx.railway && !b.has('harbor')) add('exp_07_strategic_hubs', 'rail_logistics');
  if (b.has('factory')) add('exp_08_era_civic_econ', 'factory_industrial', has('factory', 'workshop', 'smithy'));
  if (b.has('refinery') || b.has('nuclear_plant')) add('exp_02_improvements_late', 'power_refinery', has('refinery', 'nuclear_plant'));
  if (b.has('research_lab')) add('exp_08_era_civic_econ', 'research_future', has('research_lab', 'observatory', 'university'));
  if (b.has('market') || b.has('guild_hall')) add('exp_03_forts_infra', 'trade_post', has('market', 'guild_hall'));
  if (ctx.hasDeposit) add(eraSheet(civ?.eraId), 'mine');
  if (b.has('irrigation_works') || b.has('granary') || b.has('mill')) add(late ? 'exp_02_improvements_late' : 'exp_01_improvements_early', late ? 'farm_late' : 'farm_early', has('irrigation_works', 'granary', 'mill'));
  if (b.has('lumber_camp')) add(late ? 'exp_02_improvements_late' : 'exp_01_improvements_early', late ? 'lumber_late' : 'lumber_early', ['lumber_camp']);
  if (b.has('quarry')) add('exp_01_improvements_early', 'quarry_early', ['quarry']);
  if (b.has('cathedral') || b.has('monastery') || b.has('university')) add('exp_08_era_civic_econ', 'civic_medieval', has('cathedral', 'monastery', 'university', 'library'));
  else if (b.has('temple') || b.has('library') || b.has('shrine')) add('exp_08_era_civic_econ', 'civic_ancient', has('temple', 'shrine', 'library'));
  return out.filter(o => o.img);
}
/** Aircraft over an army or garrison: the most advanced wing it holds, or null. */
export function aircraftSprite(civ, territoryId, units, UNIT_BY_ID) {
  let best = null, rank = -1;
  for (const [u, n] of Object.entries(units || {})) {
    const d = UNIT_BY_ID[u]; if (!d?.air || !(n > 0)) continue;
    const r = /starfighter|orbital|battlestation/.test(u) ? 3 : /jet|drone/.test(u) ? 2 : d.bomber ? 1 : 0;
    if (r > rank) { rank = r; best = d; }
  }
  if (!best) return null;
  const type = rank === 3 ? 'air_future_orbital' : rank === 2 ? 'air_modern_jet' : rank === 1 ? 'air_ww2_bomber' : 'air_ww2_fighter';
  return sprite('exp_05_air_orbital', artCulture(civ, territoryId), type);
}
/** Supply train behind an army that carries support companies (engineers, surgeons, machine-guns…). */
export function supplySprite(civ, territoryId) { return sprite('exp_09_nodes_support', artCulture(civ, territoryId), 'supply_engineers'); }
/** Battle fought here this turn. */
export function battleSprite(civ, territoryId) { return sprite('exp_06_damage_siege', artCulture(civ, territoryId), 'battle_clash'); }
/** A bridge where a road crosses a river; an undeveloped deposit. */
export function bridgeSprite(civ, territoryId) { return sprite('exp_03_forts_infra', artCulture(civ, territoryId), 'bridge'); }
export function resourceNodeSprite(territoryId) { return sprite('exp_09_nodes_support', artCulture(null, territoryId), 'raw_resource_node'); }

/* ---------- zoom LOD ---------- */
/** Sprites fade in between these camera zooms; emblems fade out over the same band. */
/* Map objects other than armies: borders only far out; detailed icons (medallions of the art) from ICONS_START;
   city sprites from CITY_SPRITE_START, with their works as small icons, then as sprites from IMPROVEMENTS. */
export const LOD = { ARMY_EMBLEM_END: 2.9, ARMY_SPRITE_START: 2.1, ICONS_START: 1.9, ICONS_FULL: 2.3, CITY_SPRITE_START: 3.2, CITY_SPRITE_FULL: 3.9, WORK_ICONS: 3.6, IMPROVEMENTS: 6.5 };
export const sprAlpha = (z, a, b) => Math.max(0, Math.min(1, (z - a) / (b - a)));

/** Emblem palette for a diplomatic relation; neutral nations keep their own colour. */
export function emblemPalette(rel, civColorCss) {
  if (rel === 'player') return 'player';
  if (rel === 'enemy') return 'enemy';
  if (rel === 'ally') return 'ally';
  return civColorCss ? { fill: civColorCss, trim: '#d4cfc2' } : 'neutral';
}

/* ---------- detailed icons ---------- */
const MEDALS = new Map();
/** A round, framed icon cut from the sprite art: what the thing looks like, readable from a distance. */
export function medallion(img, r, ring = '#e6c26e', capital = false) {
  const R = Math.max(4, Math.round(r)), dpr = Math.min(2, globalThis.devicePixelRatio || 1);
  const key = `${img.spriteKey}|${ring}|${R}|${capital ? 1 : 0}|${dpr}`;
  let c = MEDALS.get(key); if (c) return c;
  if (MEDALS.size > 1500) MEDALS.clear();
  const pad = capital ? 3 : 2, S = (R + pad) * 2;
  c = document.createElement('canvas'); c.width = Math.ceil(S * dpr); c.height = Math.ceil(S * dpr);
  const g = c.getContext('2d'); g.scale(dpr, dpr);
  const cx = S / 2, cy = S / 2;
  g.fillStyle = 'rgba(0,0,0,.45)'; g.beginPath(); g.arc(cx + 0.8, cy + 1.4, R + 1, 0, 7); g.fill();
  const bg = g.createRadialGradient(cx, cy - R * 0.4, R * 0.1, cx, cy, R);
  bg.addColorStop(0, '#5c6a3e'); bg.addColorStop(1, '#22281a');
  g.fillStyle = bg; g.beginPath(); g.arc(cx, cy, R, 0, 7); g.fill();
  g.save(); g.beginPath(); g.arc(cx, cy, R - 1, 0, 7); g.clip();
  const k = (R * 2.3) / Math.max(img.width, img.height * 1.35), w = img.width * k, h = img.height * k;
  g.imageSmoothingQuality = 'high';
  g.drawImage(img, cx - w / 2, cy - h / 2 + R * 0.08, w, h);
  g.restore();
  const rim = g.createLinearGradient(0, cy - R, 0, cy + R); rim.addColorStop(0, '#f7e3a1'); rim.addColorStop(0.5, '#c99b3b'); rim.addColorStop(1, '#7a5718');
  g.lineWidth = Math.max(1.4, R * 0.14); g.strokeStyle = rim; g.beginPath(); g.arc(cx, cy, R - g.lineWidth / 2, 0, 7); g.stroke();
  g.lineWidth = 1.3; g.strokeStyle = ring; g.beginPath(); g.arc(cx, cy, R + 0.6, 0, 7); g.stroke();
  if (capital) { g.lineWidth = 1.2; g.strokeStyle = '#f7e3a1'; g.beginPath(); g.arc(cx, cy, R + 2.4, 0, 7); g.stroke(); }
  c.css = S;   // its size in CSS pixels (the bitmap is drawn at device resolution)
  MEDALS.set(key, c);
  return c;
}
/** Draw a medallion centred on (x, y) at its true size (0.35: high-density phones drew them twice as large). */
export function drawMedallion(ctx, img, r, ring, capital, x, y) {
  const m = medallion(img, r, ring, capital); ctx.drawImage(m, x - m.css / 2, y - m.css / 2, m.css, m.css); return m;
}
export const RING = { player: '#f6d56a', enemy: '#ff6b60', ally: '#7fe3a8', neutral: '#d8ccb4' };

/* ---------- roads ---------- */
/** Draw road polylines (screen points) in one tier: 1 dirt track, 2 paved road, 3 railway. */
export function drawRoadPaths(ctx, paths, tier, k = 1) {  if (!paths.length) return;
  const trace = () => { ctx.beginPath(); for (const pts of paths) pts.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); ctx.stroke(); };
  ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.setLineDash([]);
  ctx.strokeStyle = tier === 1 ? 'rgba(65,48,30,.7)' : 'rgba(35,35,38,.85)';
  ctx.lineWidth = Math.max(2, (tier + 2.5) * k); trace();
  ctx.strokeStyle = tier === 1 ? '#a68963' : tier === 2 ? '#c4beb2' : '#5e646e';
  ctx.lineWidth = Math.max(1.2, (tier + 1.1) * k);
  if (tier === 1 && k > 0.8) ctx.setLineDash([4 * k, 3 * k]);
  trace();
  if (tier === 3 && k > 0.75) { ctx.strokeStyle = '#e6c26e'; ctx.lineWidth = Math.max(0.8, 0.7 * k); ctx.setLineDash([5 * k, 5 * k]); trace(); }
  ctx.restore();
}

```

---

## FILE 07/11 — `src/ui/map_vfx.js`

```js
/**
 * map_vfx.js — Honor of Empires (Core Build 0.35, from the VFX & Polish package's mapVFX.js; flow lines and an
 * `active` check added so the map only animates while something is moving)
 * Strictly LOD-gated, viewport-culled, fixed-pool Canvas VFX engine.
 */
const MAX_PARTICLES = 80;
const MAX_POPUPS = 24;

function normalizeEra(era) {
  const key = String(era || 'ancient').toLowerCase().replace(/[^a-z]/g, '');
  if (key.includes('ww2') || key.includes('indust') || key.includes('worldwar')) return 'industrial';
  if (['ancient', 'bronze', 'iron', 'medieval', 'renaissance', 'industrial', 'modern', 'future'].includes(key)) return key;
  return 'ancient';
}
function inBounds(x, y, vp, pad = 40) {
  return x >= vp.minX - pad && x <= vp.maxX + pad && y >= vp.minY - pad && y <= vp.maxY + pad;
}

export class MapVFXEngine {
  constructor() {
    this.perfMode = 'full';
    this.timeSec = 0;
    this.particles = Array.from({ length: MAX_PARTICLES }, () => ({
      active: false, kind: 'spark', x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0,
      age: 0, life: 1, size: 2, color: '#ffd27d', alpha: 1,
    }));
    this.particleCursor = 0;
    this.popups = Array.from({ length: MAX_POPUPS }, () => ({
      active: false, x: 0, y: 0, text: '', color: '#f5e6c4', age: 0, life: 1.35,
    }));
    this.popupCursor = 0;
  }
  setPerfMode(mode) {
    this.perfMode = mode === 'minimal' ? 'minimal' : 'full';
    if (this.perfMode === 'minimal') for (let i = 0; i < MAX_PARTICLES; i++) this.particles[i].active = false;
  }
  _allocParticle() {
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const idx = (this.particleCursor + i) % MAX_PARTICLES;
      if (!this.particles[idx].active) { this.particleCursor = (idx + 1) % MAX_PARTICLES; return this.particles[idx]; }
    }
    const p = this.particles[this.particleCursor];
    this.particleCursor = (this.particleCursor + 1) % MAX_PARTICLES;
    return p;
  }
  spawnCombatBurst(ax, ay, bx, by, era, viewport, lodTier = 'tactical') {
    if (this.perfMode === 'minimal' || lodTier !== 'tactical') return;
    if (!inBounds(ax, ay, viewport, 60) && !inBounds(bx, by, viewport, 60)) return;
    const e = normalizeEra(era);
    const mx = (ax + bx) * 0.5, my = (ay + by) * 0.5;
    if (e === 'ancient' || e === 'bronze' || e === 'iron' || e === 'medieval') {
      const arrow = this._allocParticle();
      arrow.active = true; arrow.kind = 'arrow'; arrow.x = ax; arrow.y = ay; arrow.tx = bx; arrow.ty = by;
      arrow.age = 0; arrow.life = 0.45; arrow.size = 1.6; arrow.color = '#e8d8b0'; arrow.alpha = 0.9;
      for (let i = 0; i < 3; i++) {
        const s = this._allocParticle(), a = Math.random() * Math.PI * 2, spd = 14 + Math.random() * 22;
        s.active = true; s.kind = 'spark'; s.x = mx; s.y = my; s.vx = Math.cos(a) * spd; s.vy = Math.sin(a) * spd;
        s.age = 0; s.life = 0.28 + Math.random() * 0.16; s.size = 1.8; s.color = '#ffcf70'; s.alpha = 1;
      }
    } else if (e === 'renaissance' || e === 'industrial') {
      const f = this._allocParticle();
      f.active = true; f.kind = 'flash'; f.x = ax + (bx - ax) * 0.25; f.y = ay + (by - ay) * 0.25;
      f.age = 0; f.life = 0.14; f.size = 6; f.color = '#ffb84d'; f.alpha = 0.95;
      const sm = this._allocParticle();
      sm.active = true; sm.kind = 'smoke'; sm.x = f.x; sm.y = f.y; sm.vx = (Math.random() - 0.5) * 6; sm.vy = -8 - Math.random() * 6;
      sm.age = 0; sm.life = 0.95; sm.size = 5; sm.color = '#d8d8d4'; sm.alpha = 0.42;
    } else if (e === 'modern') {
      const bolt = this._allocParticle();
      bolt.active = true; bolt.kind = 'bolt'; bolt.x = ax; bolt.y = ay; bolt.tx = bx; bolt.ty = by;
      bolt.age = 0; bolt.life = 0.28; bolt.size = 2; bolt.color = '#ffae42'; bolt.alpha = 0.95;
    } else {
      const bolt = this._allocParticle();
      bolt.active = true; bolt.kind = 'bolt'; bolt.x = ax; bolt.y = ay; bolt.tx = bx; bolt.ty = by;
      bolt.age = 0; bolt.life = 0.24; bolt.size = 2.4; bolt.color = Math.random() > 0.5 ? '#3ce6ff' : '#ff3b5c'; bolt.alpha = 1;
    }
  }
  spawnOrbitalStrike(x, y, viewport, lodTier = 'tactical', color = '#3ce6ff') {
    if (this.perfMode === 'minimal' || lodTier === 'strategic' || !inBounds(x, y, viewport, 80)) return;
    const b = this._allocParticle();
    b.active = true; b.kind = 'beam'; b.x = x; b.y = y; b.age = 0; b.life = 0.55; b.size = 7; b.color = color; b.alpha = 0.9;
  }
  spawnHexShieldPulse(x, y, viewport, lodTier = 'tactical') {
    if (this.perfMode === 'minimal' || lodTier !== 'tactical' || !inBounds(x, y, viewport, 50)) return;
    const s = this._allocParticle();
    s.active = true; s.kind = 'shield'; s.x = x; s.y = y; s.age = 0; s.life = 0.45; s.size = 18; s.color = '#3ce6ff'; s.alpha = 0.75;
  }
  spawnSiegeSmoke(x, y, viewport, lodTier = 'mid') {
    if (this.perfMode === 'minimal' || lodTier === 'strategic' || !inBounds(x, y, viewport, 40)) return;
    const sm = this._allocParticle();
    sm.active = true; sm.kind = 'smoke'; sm.x = x + (Math.random() - 0.5) * 8; sm.y = y - 4;
    sm.vx = (Math.random() - 0.5) * 4; sm.vy = -7 - Math.random() * 5;
    sm.age = 0; sm.life = 1.25; sm.size = 4.5; sm.color = '#3b3530'; sm.alpha = 0.36;
  }
  spawnPopup(x, y, text, color = '#f5e6c4', viewport = null) {
    if (viewport && !inBounds(x, y, viewport, 40)) return;
    const p = this.popups[this.popupCursor];
    this.popupCursor = (this.popupCursor + 1) % MAX_POPUPS;
    p.active = true; p.x = x; p.y = y; p.text = text; p.color = color; p.age = 0; p.life = 1.3;
  }
  getIdleBobOffset(unitIdHash, lodTier) {
    if (this.perfMode === 'minimal' || lodTier !== 'tactical') return 0;
    return Math.sin(this.timeSec * 2.4 + unitIdHash) * 1.8;
  }
  drawOrderArrow(ctx, x1, y1, x2, y2, { isAttack = false, color = null } = {}) {
    const stroke = color || (isAttack ? '#e04238' : '#e0b85c');
    const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy);
    if (len < 6) return;
    const angle = Math.atan2(dy, dx);
    ctx.save(); ctx.strokeStyle = stroke; ctx.fillStyle = stroke;
    ctx.lineWidth = isAttack ? 3.2 : 2.4; ctx.lineCap = 'round'; ctx.globalAlpha = 0.85;
    if (this.perfMode === 'full') { ctx.setLineDash([8, 6]); ctx.lineDashOffset = -(this.timeSec * 28); }
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2 - Math.cos(angle) * 8, y2 - Math.sin(angle) * 8); ctx.stroke();
    ctx.setLineDash([]); ctx.translate(x2, y2); ctx.rotate(angle);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-10, -5.5); ctx.lineTo(-7.5, 0); ctx.lineTo(-10, 5.5); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  drawTradeRouteDots(ctx, points, era, viewport, lodTier = 'mid') {
    if (this.perfMode === 'minimal' || lodTier === 'strategic' || !points || points.length < 2) return;
    const e = normalizeEra(era);
    const dotColor = e === 'future' ? '#3ce6ff' : e === 'modern' ? '#52d6a0' : '#e5c165';
    ctx.save(); ctx.fillStyle = dotColor; ctx.globalAlpha = 0.72;
    const phase = (this.timeSec * 0.22) % 1;
    for (let i = 0; i < points.length - 1; i++) {
      const a = points[i], b = points[i + 1];
      if (!inBounds(a.x, a.y, viewport, 50) && !inBounds(b.x, b.y, viewport, 50)) continue;
      ctx.beginPath(); ctx.arc(a.x + (b.x - a.x) * phase, a.y + (b.y - a.y) * phase, 2.2, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
  /** True while particles or pop-ups are alive (the map keeps animating only then). */
  get active() {
    for (let i = 0; i < MAX_POPUPS; i++) if (this.popups[i].active) return true;
    if (this.perfMode === 'minimal') return false;
    for (let i = 0; i < MAX_PARTICLES; i++) if (this.particles[i].active) return true;
    return false;
  }
  /** Marching dashes along an order's route, flowing toward its target (Full mode only). */
  drawFlow(ctx, pts, color, width) {
    if (this.perfMode === 'minimal' || !pts || pts.length < 2) return;
    ctx.save(); ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineCap = 'round'; ctx.globalAlpha = 0.9;
    ctx.setLineDash([3, 11]); ctx.lineDashOffset = -(this.timeSec * 26);
    // the same smoothing as the order arrow beneath (through the midpoints)
    ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length - 1; i++) ctx.quadraticCurveTo(pts[i].x, pts[i].y, (pts[i].x + pts[i + 1].x) / 2, (pts[i].y + pts[i + 1].y) / 2);
    ctx.lineTo(pts[pts.length - 1].x, pts[pts.length - 1].y); ctx.stroke();
    ctx.restore();
  }
  /** Caravans and ships along a whole trade route: a few dots, spaced along its length. */
  drawRouteDots(ctx, pts, era, viewport, lodTier, seed = 0) {
    if (this.perfMode === 'minimal' || lodTier === 'strategic' || !pts || pts.length < 2) return;
    const e = normalizeEra(era), dotColor = e === 'future' ? '#3ce6ff' : e === 'modern' ? '#52d6a0' : '#ffe08a';
    let L = 0; const seg = []; for (let i = 1; i < pts.length; i++) { const d = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y); seg.push(d); L += d; }
    if (L < 20) return;
    const n = Math.max(1, Math.min(6, Math.round(L / 90))), speed = 28;
    ctx.save(); ctx.fillStyle = dotColor; ctx.strokeStyle = 'rgba(20,14,4,.7)'; ctx.lineWidth = 1;
    for (let k = 0; k < n; k++) {
      let d = ((this.timeSec * speed + seed * 37 + k * L / n) % L), i = 0;
      while (i < seg.length - 1 && d > seg[i]) { d -= seg[i]; i++; }
      const t = seg[i] ? d / seg[i] : 0, x = pts[i].x + (pts[i + 1].x - pts[i].x) * t, y = pts[i].y + (pts[i + 1].y - pts[i].y) * t;
      if (!inBounds(x, y, viewport, 10)) continue;
      ctx.beginPath(); ctx.arc(x, y, 2.6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    ctx.restore();
  }
  updateAndDraw(ctx, dtSec, viewport, lodTier = 'tactical') {
    const dt = Math.min(dtSec, 0.05);
    this.timeSec += dt;
    if (this.perfMode === 'full' && lodTier !== 'strategic') {
      ctx.save();
      for (let i = 0; i < MAX_PARTICLES; i++) {
        const p = this.particles[i];
        if (!p.active) continue;
        p.age += dt;
        if (p.age >= p.life) { p.active = false; continue; }
        const t = p.age / p.life, fade = 1 - t;
        if (p.kind === 'spark') {
          p.x += p.vx * dt; p.y += p.vy * dt; ctx.globalAlpha = p.alpha * fade; ctx.fillStyle = p.color;
          ctx.fillRect(p.x - p.size * 0.5, p.y - p.size * 0.5, p.size, p.size);
        } else if (p.kind === 'smoke') {
          p.x += p.vx * dt; p.y += p.vy * dt; ctx.globalAlpha = p.alpha * fade; ctx.fillStyle = p.color;
          ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (1 + t * 1.4), 0, Math.PI * 2); ctx.fill();
        } else if (p.kind === 'flash') {
          ctx.globalAlpha = p.alpha * fade; ctx.fillStyle = p.color;
          ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (0.6 + t * 0.8), 0, Math.PI * 2); ctx.fill();
        } else if (p.kind === 'arrow') {
          const cx = p.x + (p.tx - p.x) * t, cy = p.y + (p.ty - p.y) * t - Math.sin(t * Math.PI) * 14;
          const pt = Math.max(0, t - 0.14);
          const px = p.x + (p.tx - p.x) * pt, py = p.y + (p.ty - p.y) * pt - Math.sin(pt * Math.PI) * 14;
          ctx.globalAlpha = p.alpha * fade; ctx.strokeStyle = p.color; ctx.lineWidth = p.size;
          ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(cx, cy); ctx.stroke();
        } else if (p.kind === 'bolt') {
          const cx = p.x + (p.tx - p.x) * t, cy = p.y + (p.ty - p.y) * t;
          const pt = Math.max(0, t - 0.22);
          ctx.globalAlpha = p.alpha; ctx.strokeStyle = p.color; ctx.lineWidth = p.size;
          ctx.beginPath(); ctx.moveTo(p.x + (p.tx - p.x) * pt, p.y + (p.ty - p.y) * pt); ctx.lineTo(cx, cy); ctx.stroke();
        } else if (p.kind === 'beam') {
          ctx.globalAlpha = p.alpha * fade; ctx.strokeStyle = p.color; ctx.lineWidth = p.size * fade;
          ctx.beginPath(); ctx.moveTo(p.x, p.y - 140); ctx.lineTo(p.x, p.y); ctx.stroke();
        } else if (p.kind === 'shield') {
          ctx.globalAlpha = p.alpha * fade; ctx.strokeStyle = p.color; ctx.lineWidth = 1.8;
          ctx.beginPath();
          for (let s = 0; s < 6; s++) {
            const a = (s * Math.PI) / 3;
            const hx = p.x + Math.cos(a) * p.size, hy = p.y + Math.sin(a) * p.size;
            if (s === 0) ctx.moveTo(hx, hy); else ctx.lineTo(hx, hy);
          }
          ctx.closePath(); ctx.stroke();
        }
      }
      ctx.restore();
    }
    ctx.save();
    ctx.font = 'bold 12px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    for (let i = 0; i < MAX_POPUPS; i++) {
      const pop = this.popups[i];
      if (!pop.active) continue;
      pop.age += dt;
      if (pop.age >= pop.life) { pop.active = false; continue; }
      if (!inBounds(pop.x, pop.y, viewport, 50)) continue;
      const t = pop.age / pop.life, py = pop.y - t * 22;
      ctx.globalAlpha = Math.min(1, (1 - t) * 1.4);
      ctx.fillStyle = 'rgba(0,0,0,0.75)'; ctx.fillText(pop.text, pop.x + 1, py + 1);
      ctx.fillStyle = pop.color; ctx.fillText(pop.text, pop.x, py);
    }
    ctx.restore();
  }
}

```

---

## FILE 08/11 — `src/ui/map_view.js`

```js
/**
 * World map view: Canvas 2D renderer with on-demand redraw.
 * - Political / terrain / population / culture / military / resources map modes
 * - Nation borders from shared territory edges (computed once at load)
 * - Tap assist: tiny territories are picked by nearest label point; ambiguous taps return candidates
 * - Terrain layer: baked hillshade/snow/forest relief and real rivers; zoomed in, raised land edges and a gentle CSS tilt.
 *   Picking inverts the tilt exactly, so taps land where the eye expects.
 */
import { TERRITORIES, MAP_WIDTH, MAP_HEIGHT } from '../data/map_data.js';
import { UNIT_BY_ID } from '../data/rules.js';
import { SEA_ZONES } from '../data/sea_zones.js';
import { isZone, pointOf } from '../sim/sea.js';
import { findPath, findFleetPath } from '../sim/orders.js';
import { STRATEGIC_BY_ID, depositsOf } from '../data/resources.js';
import { mapInfo } from './map_info.js';
import { onSpriteLoad, medallion, drawMedallion, sprite, RING, armySprite, fleetSprite, citySprite, siegeCampSprite, improvementSprites, aircraftSprite, supplySprite, battleSprite, bridgeSprite, resourceNodeSprite, emblem, emblemPalette, drawRoadPaths, LOD, sprAlpha } from './map_sprites.js';
const TERR_BY = new Map(TERRITORIES.map(t => [t.id, t])); const terrOf = (id) => TERR_BY.get(id);
import { FAITH_BY_ID } from '../data/faiths.js';
import { wonderAtTerritory } from '../sim/wonders.js';   // merged from Release 1.0
import { isEncircled } from '../sim/military_xp.js';   // merged from Release 1.0
import { RIVERS, riverPoints } from '../data/rivers.js';
import { roadLine, followRoads } from '../sim/roadnet.js';
import { TerrainGL, PASS } from './terrain_gl.js';
import { getFogPattern, getOccupationPattern, drawSelectionRing, drawEraVignette } from './map_polish.js';
import { MapVFXEngine } from './map_vfx.js';
import { getFactionBrandedSprite, nationHeraldry } from './faction_identity.js';
import { cityStatuses, armyStatuses, STATUS } from './map_status.js';
import { LANDMARKS } from '../data/landmarks.js';
/* painted terrain (Core Build 0.16): one shared WebGL painter; a plain relief image only if WebGL is missing */
let TERRAIN = null, SHADE_IMG = null, shadeReady = false;
const terrainListeners = new Set();
function terrain() {
  if (TERRAIN || typeof document === 'undefined') return TERRAIN;
  TERRAIN = new TerrainGL(() => terrainListeners.forEach(f => f()));
  if (!TERRAIN.gl && typeof Image !== 'undefined') { SHADE_IMG = new Image(); SHADE_IMG.onload = () => { shadeReady = true; terrainListeners.forEach(f => f()); }; SHADE_IMG.src = new URL('../data/terrain_shade.webp', import.meta.url).href; }
  return TERRAIN;
}
/* rivers (0.16): real courses, laid on territory borders where the river is the border; each piece is split into
   chunks so it can widen from source to mouth */
const RIVER_PATHS = typeof Path2D !== 'undefined' ? RIVERS.map(r => {
  const q = riverPoints(r), n = q.length, K = Math.max(1, Math.min(5, Math.floor(n / 6))), chunks = [];
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of q) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  for (let k = 0; k < K; k++) {
    const a = Math.floor(k * (n - 1) / K), b = Math.floor((k + 1) * (n - 1) / K), p = new Path2D();
    p.moveTo(q[a][0], q[a][1]); for (let i = a + 1; i <= b; i++) p.lineTo(q[i][0], q[i][1]);
    chunks.push({ path: p, w: r.w0 + (r.w1 - r.w0) * (k + 0.5) / K });
  }
  return { rank: r.r, chunks, x0, y0, x1, y1 };
}) : [];
/* bridges (0.32 map package): where a road's line crosses a river, found once per road and cached */
const RIVER_LINES = RIVERS.map(r => { const q = riverPoints(r); let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (const [x, y] of q) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } return { q, x0, y0, x1, y1 }; });
const BRIDGES = new Map();
function bridgesOf(key, pts) {
  if (BRIDGES.has(key)) return BRIDGES.get(key);
  let bx0 = Infinity, by0 = Infinity, bx1 = -Infinity, by1 = -Infinity;
  for (const [x, y] of pts) { if (x < bx0) bx0 = x; if (x > bx1) bx1 = x; if (y < by0) by0 = y; if (y > by1) by1 = y; }
  const out = [];
  for (const R of RIVER_LINES) {
    if (R.x1 < bx0 || R.x0 > bx1 || R.y1 < by0 || R.y0 > by1) continue;
    for (let i = 1; i < pts.length; i++) {
      const [ax, ay] = pts[i - 1], [bx, by] = pts[i];
      for (let j = 1; j < R.q.length; j++) {
        const [cx, cy] = R.q[j - 1], [dx, dy] = R.q[j];
        const den = (bx - ax) * (dy - cy) - (by - ay) * (dx - cx); if (!den) continue;
        const t = ((cx - ax) * (dy - cy) - (cy - ay) * (dx - cx)) / den, u = ((cx - ax) * (by - ay) - (cy - ay) * (bx - ax)) / den;
        if (t >= 0 && t <= 1 && u >= 0 && u <= 1) { const x = ax + t * (bx - ax), y = ay + t * (by - ay); if (!out.some(p => Math.hypot(p.x - x, p.y - y) < 3)) out.push({ x, y }); }
      }
    }
  }
  BRIDGES.set(key, out);
  return out;
}
/* sea zones (Gemini Order 3): drawn faintly, picked when a fleet is being ordered */
const ZGEO = SEA_ZONES.map(z => { const n = z.d.match(/-?\d+(?:\.\d+)?/g).map(Number); let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (let i = 0; i + 1 < n.length; i += 2) { x0 = Math.min(x0, n[i]); x1 = Math.max(x1, n[i]); y0 = Math.min(y0, n[i + 1]); y1 = Math.max(y1, n[i + 1]); } return { id: z.id, kind: z.kind, d: z.d, path: null, x0, y0, x1, y1 }; });
const isFleetA = (a) => { const active = Object.entries(a.units || {}).filter(([, n]) => n > 0); return active.length > 0 && active.every(([u]) => UNIT_BY_ID[u]?.naval); };

const SEA = '#16304a', SEA_DEEP = '#0f2438', UNOWNED = '#8f8a7c', DARK = '#39414e';
// terrain-mode tile colours when zoomed out (the painted terrain takes over as you zoom in)
const TERRAIN_COL = { plains: '#9aae5c', woodland: '#4a7438', jungle: '#1f6b5a', mountains: '#8f877a', desert: '#d8bf82', arctic: '#e6edf2' };
const PERSPECTIVE = 1400, MAX_TILT = 28, RISE = 2.4;
/** Deepest zoom (0.31: was 22). The painted terrain keeps adding detail as you go in. */
const MAX_ZOOM = 60;
const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function hash(a, b) { let h = (a * 374761393 + b * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
export const hsl = (c, dl = 0, a = 1) => `hsla(${c.h},${c.s}%,${Math.max(5, Math.min(95, c.l + dl))}%,${a})`;

/* ---------- static geometry ---------- */
const GEO = (() => {
  const list = TERRITORIES.map(t => {
    const nums = t.d.match(/-?\d+(?:\.\d+)?/g).map(Number);
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (let i = 0; i + 1 < nums.length; i += 2) { const x = nums[i], y = nums[i + 1]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    return { id: t.id, name: t.name, terrain: t.terrain, adj: t.adj || [], lx: t.lx, ly: t.ly, area: t.area, inner: Math.sqrt(t.area) / 2, d: t.d, path: null, x0, y0, x1, y1, pts: null, edges: [] };
  });
  const byId = new Map(list.map(g => [g.id, g]));
  // shared edges: key by rounded endpoints
  const edgeOwner = new Map();
  for (const g of list) {
    for (const ring of g.d.split('M').filter(Boolean)) {
      const p = ring.replace(/Z/g, '').split('L').map(s => s.split(',').map(Number));
      for (let i = 0; i < p.length; i++) {
        const a = p[i], b = p[(i + 1) % p.length];
        const ka = `${a[0]},${a[1]}`, kb = `${b[0]},${b[1]}`;
        const key = ka < kb ? `${ka}|${kb}` : `${kb}|${ka}`;
        const e = edgeOwner.get(key);
        if (e) e.push(g.id); else edgeOwner.set(key, [a[0], a[1], b[0], b[1], g.id]);
      }
    }
  }
  // Neighbours whose shared border was digitised with different vertices never match by endpoint, so their common edge
  // would be drawn as a national border inside one nation (the "glow inside the nation" bug). Pair each unmatched edge
  // with the adjacent territory whose outline runs within EDGE_TOL of its midpoint; coastlines stay unmatched.
  const EDGE_TOL = 3, SC = 8, segGrid = new Map();
  for (const e of edgeOwner.values()) {
    const [ax, ay, bx, by, t1] = e;
    for (let gx = Math.floor(Math.min(ax, bx) / SC); gx <= Math.floor(Math.max(ax, bx) / SC); gx++) for (let gy = Math.floor(Math.min(ay, by) / SC); gy <= Math.floor(Math.max(ay, by) / SC); gy++) {
      const k = gx * 100000 + gy; let c = segGrid.get(k); if (!c) segGrid.set(k, c = []); c.push(e);
    }
  }
  const segDist = (px, py, ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy; const t = L ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / L)) : 0; return Math.hypot(px - ax - t * dx, py - ay - t * dy); };
  for (const e of edgeOwner.values()) {
    if (e.length > 5) continue;
    const [ax, ay, bx, by, t1] = e, mx = (ax + bx) / 2, my = (ay + by) / 2, adj = new Set(byId.get(t1).adj);
    let best = null, bd = EDGE_TOL;
    for (let gx = Math.floor((mx - EDGE_TOL) / SC); gx <= Math.floor((mx + EDGE_TOL) / SC); gx++) for (let gy = Math.floor((my - EDGE_TOL) / SC); gy <= Math.floor((my + EDGE_TOL) / SC); gy++) {
      for (const f of segGrid.get(gx * 100000 + gy) || []) {
        const o = f[4]; if (o === t1 || !adj.has(o)) continue;
        const d = segDist(mx, my, f[0], f[1], f[2], f[3]); if (d < bd) { bd = d; best = o; }
      }
    }
    if (best) e.push(best);
  }
  for (const e of edgeOwner.values()) {
    const [ax, ay, bx, by, t1, t2 = null] = e;
    byId.get(t1).edges.push([ax, ay, bx, by, t2]);
    if (t2) byId.get(t2).edges.push([ax, ay, bx, by, t1]);
  }
  // spatial grid for picking
  const CELL = 30, grid = new Map();
  for (const g of list) for (let cx = Math.floor(g.x0 / CELL); cx <= Math.floor(g.x1 / CELL); cx++) for (let cy = Math.floor(g.y0 / CELL); cy <= Math.floor(g.y1 / CELL); cy++) {
    const k = cx * 1000 + cy; if (!grid.has(k)) grid.set(k, []); grid.get(k).push(g);
  }
  const rank = new Map(list.map((g, i) => [g.id, i]));
  return { list, byId, grid, CELL, rank };
})();
export const geometry = GEO;

/** Viewport query over the shared geometry grid; preserves canonical draw order. */
export function visibleGeometry(x0, x1, y0, y1) {
  const { grid, CELL, list, rank } = GEO;
  const cx0 = Math.floor(x0 / CELL), cx1 = Math.floor(x1 / CELL);
  const cy0 = Math.floor(y0 / CELL), cy1 = Math.floor(y1 / CELL);
  const cellCount = (cx1 - cx0 + 1) * (cy1 - cy0 + 1);
  // At world scale a direct 807-item scan is cheaper than walking a mostly empty grid.
  if (cellCount > list.length * 0.5) return list.filter(g => g.x1 >= x0 && g.x0 <= x1 && g.y1 >= y0 && g.y0 <= y1);
  const candidates = new Set();
  for (let cx = cx0; cx <= cx1; cx++) for (let cy = cy0; cy <= cy1; cy++) {
    for (const g of grid.get(cx * 1000 + cy) || []) candidates.add(g);
  }
  return [...candidates]
    .filter(g => g.x1 >= x0 && g.x0 <= x1 && g.y1 >= y0 && g.y0 <= y1)
    .sort((a, b) => rank.get(a.id) - rank.get(b.id));
}

export class MapView {
  /** Stop the render loop and release observers/listeners (call when leaving a campaign). */
  destroy() {
    this.dead = true; if (this.raf !== null) cancelAnimationFrame(this.raf); this.raf = null; this.ro?.disconnect();
    for (const [tgt, ev, fn] of this.envHandlers || []) tgt.removeEventListener(ev, fn);
    this.envHandlers = []; this.offSpriteLoad?.(); this.offSpriteLoad = null; terrainListeners.delete(this.onTerrain); this.host.replaceChildren?.();
  }
  constructor(host, { onTap, onArmyTap, onBattleTap, onZoomChange } = {}) {
    this.host = host;
    this.wrap = document.createElement('div'); this.wrap.className = 'map-wrap';
    this.canvas = document.createElement('canvas'); this.canvas.className = 'map-canvas';
    this.fog = document.createElement('div'); this.fog.className = 'map-fog';
    // 0.35: a second canvas over the map for what moves (combat, smoke, marching orders, trade, selection, pop-ups):
    // it redraws on its own, so the map itself is only repainted when it changes
    this.fxc = document.createElement('canvas'); this.fxc.className = 'map-canvas map-fx'; this.fxc.style.pointerEvents = 'none';
    this.wrap.append(this.canvas, this.fxc); host.append(this.wrap, this.fog);
    this.ctx = this.canvas.getContext('2d'); this.fx = this.fxc.getContext('2d');
    this.vfx = new MapVFXEngine(); this.fxMode = 'full'; this.fxFlows = []; this.fxRoutes = []; this.fxSieges = []; this.fxBattles = []; this.fxShields = []; this.selPos = null;
    this.fxQueue = []; this.battleUntil = 0; this.lastTurn = null; this.statusCache = new Map();
    this.pick = document.createElement('canvas').getContext('2d');
    for (const g of GEO.list) g.path = new Path2D(g.d);
    for (const z of ZGEO) z.path = new Path2D(z.d);
    this.zonePick = false;
    this.onTerrain = () => this.invalidate(); terrainListeners.add(this.onTerrain); terrain();
    this.offSpriteLoad = onSpriteLoad(() => this.invalidate());
    this.cam = { x: 1000, y: 260, z: 1.2 };
    this.mode = 'political';
    this.state = null; this.pending = []; this.intel = null; this.visSet = null; this.expSet = null;
    this.selected = null; this.selectedArmy = null; this.highlight = null; this.soft = null; this.good = null; this.dimOthers = false;
    this.preview = null; // {from, path, color}
    this.onTap = onTap; this.onArmyTap = onArmyTap; this.onBattleTap = onBattleTap; this.onZoomChange = onZoomChange;
    this.battleMarkers = []; this.basicCounters = false;   // Release 1.0: historic battle markers, basic counters option
    this.dirty = true; this.badges = []; this.hits = []; this.raf = null; this.lastFx = 0;
    this.pop = document.createElement('div'); this.pop.className = 'map-pop'; this.pop.hidden = true; host.append(this.pop);
    for (const ev of ['pointerdown', 'pointerup', 'wheel']) this.pop.addEventListener(ev, e => e.stopPropagation());
    this.tiltOn = true;
    this.resize(); this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(host);
    // Android WebView can drop the canvas when the app is backgrounded (v0.896 camera fix): re-measure on return
    this.envHandlers = [];
    for (const ev of ['pageshow', 'visibilitychange', 'orientationchange']) { const tgt = ev === 'visibilitychange' ? document : window; const fn = () => requestAnimationFrame(() => requestAnimationFrame(() => this.resize())); tgt.addEventListener(ev, fn); this.envHandlers.push([tgt, ev, fn]); }
    this.bindInput();
    this.scheduleFrame();
  }
  scheduleFrame() {
    if (this.dead || this.raf !== null) return;
    this.raf = requestAnimationFrame(t => {
      this.raf = null;
      if (this.dead) return;
      if (this.dirty) { this.dirty = false; this.draw(); this.fxDirty = true; }
      // Keep the main map asleep when static; only moving effects request another frame.
      const moving = this.animating(t);
      if (this.fxDirty || (moving && t - this.lastFx > 32)) {
        const dt = this.lastFx ? Math.min(0.1, (t - this.lastFx) / 1000) : 0.016;
        this.lastFx = t; this.fxDirty = false; this.drawFx(dt, t);
      }
      if (this.dirty || this.fxDirty || this.animating(t)) this.scheduleFrame();
    });
  }
  invalidate() { this.dirty = true; this.scheduleFrame(); }
  invalidateFx() { this.fxDirty = true; this.scheduleFrame(); }
  resize() {
    const r = this.host.getBoundingClientRect();
    this.W = Math.max(1, r.width); this.H = Math.max(1, r.height);
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.ox = 0; this.oy = 0; this.sizeCanvas(true);
    this.clamp(); this.invalidate();
  }
  /** Tilted, the far part of the flat canvas shrinks toward the middle, so the canvas is drawn larger than the screen
   *  (extra above and to each side). The tilted picture then covers the whole screen and the far edge sits under the haze. */
  tiltPad() {
    const a = this.tilt() * Math.PI / 180; if (a < 0.01) return { ox: 0, oy: 0 };
    const W = this.W, H = this.H, P = PERSPECTIVE, Oty = H * 0.9, sy = H * 0.06;
    const v = P * (sy - Oty) / (P * Math.cos(a) + (sy - Oty) * Math.sin(a)), k = P / (P - v * Math.sin(a));
    const q = (n, st) => Math.ceil(n / st) * st; // steps, so the canvas is not reallocated on every zoom frame
    return { ox: q(Math.max(0, W / (2 * k) - W / 2), 32), oy: q(Math.max(0, -(Oty + v)), 48) };
  }
  sizeCanvas(force) {
    const { ox, oy } = this.tiltPad();
    if (!force && ox === this.ox && oy === this.oy) return;
    this.ox = ox; this.oy = oy; this.CW = this.W + 2 * ox; this.CH = this.H + oy;
    const c = this.canvas;
    c.width = Math.round(this.CW * this.dpr); c.height = Math.round(this.CH * this.dpr);
    c.style.width = this.CW + 'px'; c.style.height = this.CH + 'px'; c.style.left = -ox + 'px'; c.style.top = -oy + 'px';
    const f = this.fxc; if (f) { f.width = c.width; f.height = c.height; f.style.width = c.style.width; f.style.height = c.style.height; f.style.left = c.style.left; f.style.top = c.style.top; this.fxDirty = true; }
  }
  baseScale() { return Math.max(this.W / MAP_WIDTH, this.H / MAP_HEIGHT); }
  scale() { return this.baseScale() * this.cam.z; }
  clamp() {
    this.cam.z = Math.max(1, Math.min(MAX_ZOOM, this.cam.z));
    const s = this.scale(), hw = this.W / 2 / s, hh = this.H / 2 / s;
    this.cam.x = Math.max(hw, Math.min(MAP_WIDTH - hw, this.cam.x));
    this.cam.y = Math.max(Math.min(hh, MAP_HEIGHT / 2), Math.min(MAP_HEIGHT - hh, this.cam.y));
  }
  tilt() { return this.tiltOn ? MAX_TILT * sm(7, 13, this.cam.z) : 0; }
  setState(state, pending = []) {
    this.state = state; this.pending = pending; this.borderCache = null; this.statusCache = new Map(); this.invalidate();
    if (state && state.turn !== this.lastTurn) { const first = this.lastTurn == null; this.lastTurn = state.turn; if (!first) this.onNewTurn(state); }
  }
  /** Map effects: 'full' (animated) or 'minimal' (still; pop-ups only). Reduce Motion also keeps the map still. */
  setFxMode(mode) { this.fxMode = mode === 'minimal' ? 'minimal' : 'full'; this.vfx.setPerfMode(this.fxOn() ? 'full' : 'minimal'); this.invalidateFx(); }
  fxOn() { return this.fxMode === 'full' && !document.body.classList.contains('no-motion'); }
  /** The player's era: it sets the look of the fog, the selection ring and the vignette. */
  era() { const st = this.state; return st?.civilizations[st.playerCivilizationId]?.eraId || 'ancient'; }
  lodTier() { const z = this.cam.z; return z < LOD.ARMY_SPRITE_START ? 'strategic' : z < LOD.CITY_SPRITE_START ? 'mid' : 'tactical'; }
  /** A new turn: this turn's battles flare for a moment; works finished and troops raised rise as pop-ups. */
  onNewTurn(st) {
    this.vfx.setPerfMode(this.fxOn() ? 'full' : 'minimal');
    this.battleUntil = performance.now() + 2600;
    const pid = st.playerCivilizationId;
    for (const n of st.newsLog || []) {
      if (n.turn !== st.turn || !n.territoryId || !(n.civIds || []).includes(pid)) continue;
      const text = n.kind === 'built' ? '✓ ' + (n.text.match(/^(.+?) completed/)?.[1] ?? (/railway/.test(n.text) ? 'Railway' : /road/.test(n.text) ? 'Road' : 'Built'))
        : n.kind === 'recruited' ? '+ ' + (n.text.match(/^(.+?) ready/)?.[1] ?? 'Troops')
        : n.kind === 'settle' ? '✦ New city' : n.kind === 'upgrade' ? '▲ City grows' : null;
      if (text) this.fxQueue.push({ tid: n.territoryId, text: text.slice(0, 32), color: n.kind === 'recruited' ? '#bfe3ff' : '#f6e3a1' });
    }
  }
  /** Something on the effects layer is moving (only in Full mode; pop-ups always finish). */
  animating(t) {
    if (this.vfx.active || this.fxQueue.length) return true;
    if (!this.fxOn()) return false;
    return !!(this.fxFlows.length || this.fxRoutes.length || this.selPos || this.fxSieges.length || (this.fxBattles.length && t < this.battleUntil));
  }
  /** The effects layer, in the same screen space as the map's labels and armies. */
  drawFx(dt, t) {
    const g = this.fx, dpr = this.dpr; if (!g) return;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, this.fxc.width, this.fxc.height); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const vp = { minX: 0, minY: 0, maxX: this.CW, maxY: this.CH }, lod = this.lodTier(), era = this.era(), on = this.fxOn();
    if (on) {
      for (const f of this.fxFlows) this.vfx.drawFlow(g, f.pts, f.col, f.w);
      for (const r of this.fxRoutes) this.vfx.drawRouteDots(g, r.pts, era, vp, 'mid', r.seed);
      this.fxT = (this.fxT || 0) + dt;
      if (this.fxT > 0.2) {
        this.fxT = 0;
        for (const q of this.fxSieges) this.vfx.spawnSiegeSmoke(q.x + (Math.random() - 0.5) * q.w * 0.5, q.y, vp, lod);
        if (t < this.battleUntil) for (const b of this.fxBattles) {
          const a = Math.random() * Math.PI, d = 14 + Math.random() * 10;
          this.vfx.spawnCombatBurst(b.x - Math.cos(a) * d, b.y - Math.sin(a) * d * 0.5, b.x + Math.cos(a) * d, b.y + Math.sin(a) * d * 0.5, b.era, vp, lod);
          if (b.era === 'future') this.vfx.spawnOrbitalStrike(b.x + (Math.random() - 0.5) * 20, b.y, vp, lod);
        }
        if (t < this.battleUntil) for (const q of this.fxShields) this.vfx.spawnHexShieldPulse(q.x, q.y, vp, lod);
      }
    }
    // pop-ups for this turn's works and recruits, over their cities
    while (this.fxQueue.length) { const q = this.fxQueue.shift(), pt = pointOf(q.tid); if (!pt) continue; const p = this.toScreenFlat(pt.x, pt.y); this.vfx.spawnPopup(p.x, p.y - 18, q.text, q.color, vp); }
    if (this.selPos) drawSelectionRing(g, this.selPos.x, this.selPos.y, this.selPos.r, era, { timeSec: this.vfx.timeSec, perfMode: on ? 'full' : 'minimal' });
    this.vfx.updateAndDraw(g, dt, vp, lod);
  }
  /** Cached statuses of a city this draw (a new state clears them). */
  statusesOf(tid) {
    let v = this.statusCache.get(tid);
    if (!v) { const st = this.state; v = cityStatuses(st, tid, { mine: st.territories[tid]?.owner === st.playerCivilizationId }); this.statusCache.set(tid, v); }
    return v;
  }
  /** A status badge: its art in a small disc; tapping it explains it. */
  drawStatus(ctx, stt, x, y, size, tid) {
    const img = sprite('vfx_badges', 'any', stt.id); if (!img) return;
    ctx.drawImage(img, x - size / 2, y - size / 2, size, size);
    this.hit(x, y, Math.max(8, size * 0.5), { kind: 'status', tid, img, status: stt });
  }
  setMode(m) { this.mode = m; this.invalidate(); }
  fitTo(ids) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const id of ids) { const g = GEO.byId.get(id); if (!g) continue; x0 = Math.min(x0, g.lx); y0 = Math.min(y0, g.ly); x1 = Math.max(x1, g.lx); y1 = Math.max(y1, g.ly); }
    if (!isFinite(x0)) return;
    this.cam.x = (x0 + x1) / 2; this.cam.y = (y0 + y1) / 2;
    this.cam.z = Math.max(1, Math.min(4, Math.min(this.W / (x1 - x0 + 80), this.H / (y1 - y0 + 60)) / this.baseScale()));
    this.clamp(); this.invalidate();
  }
  flyTo(id, z) { const g = GEO.byId.get(id); if (!g) return; this.cam.x = g.lx; this.cam.y = g.ly; if (z) this.cam.z = z; this.clamp(); this.invalidate(); }
  /** Slide the map just enough that a territory is not under a panel (bottom sheet or side panel). */
  reveal(id, { top = 0, bottom = 0, right = 0 } = {}) {
    const g = pointOf(id); if (!g) return; const s = this.scale();
    const sy = (g.y - this.cam.y) * s + this.H / 2, sx = (g.x - this.cam.x) * s + this.W / 2;
    let dx = 0, dy = 0;
    if (sy < top + 40 || sy > this.H - bottom - 40) dy = sy - (top + this.H - bottom) / 2;
    if (sx < 40 || sx > this.W - right - 40) dx = sx - (this.W - right) / 2;
    if (!dx && !dy) return;
    const from = { ...this.cam }, to = { x: from.x + dx / s, y: from.y + dy / s }; const t0 = performance.now();
    const calm = document.body.classList.contains('no-motion'); const step = (t) => { const k = calm ? 1 : sm(0, 1, (t - t0) / 280); this.cam = { ...this.cam, x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k }; this.clamp(); this.invalidate(); if (k < 1 && !this.dead) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }
  animateTo(id, z, ms = 900) {
    if (document.body.classList.contains('no-motion')) ms = 1;
    const g = pointOf(id); if (!g) return;
    const from = { ...this.cam }, to = { x: g.x, y: g.y, z }; const t0 = performance.now();
    const step = (t) => { const k = sm(0, 1, (t - t0) / ms); this.cam = { x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k, z: from.z + (to.z - from.z) * k }; this.clamp(); this.invalidate(); if (k < 1 && !this.dead) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }

  /* ---------- coordinate transforms (with CSS tilt) ---------- */
  toMap(sx, sy) {
    // undo CSS rotateX(tilt) about (W/2, H*0.9) with perspective PERSPECTIVE at (W/2, H*0.55)
    const a = this.tilt() * Math.PI / 180;
    let ex = sx, ey = sy;
    if (a > 0) {
      const Otx = this.W / 2, Oty = this.H * 0.9, Ppx = Otx, Ppy = Oty, P = PERSPECTIVE; // transform: perspective() projects from the transform origin
      const v = P * (sy - Oty) / (P * Math.cos(a) + (sy - Ppy) * Math.sin(a));
      const k = P / (P - v * Math.sin(a));
      const u = (sx - Ppx) / k + Ppx - Otx;
      ex = Otx + u; ey = Oty + v;
    }
    const s = this.scale();
    return { x: (ex - this.W / 2) / s + this.cam.x, y: (ey - this.H / 2) / s + this.cam.y };
  }
  toScreenFlat(x, y) { const s = this.scale(); return { x: (x - this.cam.x) * s + this.W / 2 + this.ox, y: (y - this.cam.y) * s + this.H / 2 + this.oy }; }

  /** Pick: armies first, then territory; tap assist returns candidates for tiny territories. */
  pickAt(sx, sy) {
    const fl = this.unTiltScreen(sx, sy);
    for (const b of this.badges) if (Math.hypot(b.x - fl.x, b.y - fl.y) <= b.r + 8) return { armyId: b.armyId };
    for (const bm of this.battleMarkers) if (Math.hypot(bm.x - fl.x, bm.y - fl.y) <= bm.r + 7) return { battleId: bm.battleId };
    for (let i = this.hits.length - 1; i >= 0; i--) { const h = this.hits[i]; if (Math.hypot(h.x - fl.x, h.y - fl.y) <= h.r + 4) return { sprite: h.info }; }
    const m = this.toMap(sx, sy);
    const s = this.scale();
    let hit = null;
    const cell = GEO.grid.get(Math.floor(m.x / GEO.CELL) * 1000 + Math.floor(m.y / GEO.CELL)) || [];
    for (const g of cell) if (m.x >= g.x0 && m.x <= g.x1 && m.y >= g.y0 && m.y <= g.y1 && this.pick.isPointInPath(g.path, m.x, m.y)) { hit = g; break; }
    // candidates by label distance (screen px)
    const R = 30 / s;
    const near = [];
    for (let cx = Math.floor((m.x - R) / GEO.CELL); cx <= Math.floor((m.x + R) / GEO.CELL); cx++) for (let cy = Math.floor((m.y - R) / GEO.CELL); cy <= Math.floor((m.y + R) / GEO.CELL); cy++)
      for (const g of GEO.grid.get(cx * 1000 + cy) || []) { const d = Math.hypot(g.lx - m.x, g.ly - m.y) * s; if (d < 30 && !near.some(n => n.g === g)) near.push({ g, d }); }
    near.sort((a, b) => a.d - b.d);
    const tiny = (g) => g.inner * s < 14;
    if (hit) return { territoryId: hit.id }; // a tap inside a land selects that land alone, however small (CEO report: Jerusalem selected a group)
    if (!hit && this.zonePick) for (const z of ZGEO) if (m.x >= z.x0 && m.x <= z.x1 && m.y >= z.y0 && m.y <= z.y1 && this.pick.isPointInPath(z.path, m.x, m.y, 'evenodd')) return { territoryId: z.id };
    // a tap in a gap (sea, a border) only snaps to a tiny land whose name is right there
    const close = near.filter(n => n.d < 16 && tiny(n.g));
    if (!hit && close.length) hit = close[0].g;
    if (!hit) return null;
    const cands = close.map(n => n.g.id);
    return { territoryId: hit.id, candidates: cands.length > 1 ? cands.slice(0, 5) : null };
  }
  unTiltScreen(sx, sy) { const m = this.toMap(sx, sy); return this.toScreenFlat(m.x, m.y); }

  /* ---------- input: pan, pinch, wheel, tap ---------- */
  bindInput() {
    const el = this.canvas; const ptr = new Map(); let moved = false, start = null, pinch = null;
    el.style.touchAction = 'none';
    el.addEventListener('pointerdown', e => { el.setPointerCapture(e.pointerId); ptr.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (ptr.size === 1) { moved = false; start = { x: e.clientX, y: e.clientY, cam: { ...this.cam } }; } if (ptr.size === 2) { const [a, b] = [...ptr.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), z: this.cam.z }; moved = true; } });
    el.addEventListener('pointermove', e => {
      if (!ptr.has(e.pointerId)) return; ptr.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (ptr.size === 1 && start) {
        const dx = e.clientX - start.x, dy = e.clientY - start.y;
        if (Math.abs(dx) + Math.abs(dy) > 7) moved = true;
        if (moved) { const s = this.scale(); const k = 1 / Math.cos(this.tilt() * Math.PI / 180); this.cam.x = start.cam.x - dx / s; this.cam.y = start.cam.y - dy / s * k; this.clamp(); this.invalidate(); }
      } else if (ptr.size === 2 && pinch) {
        const [a, b] = [...ptr.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y);
        const r = this.host.getBoundingClientRect(); const cx = (a.x + b.x) / 2 - r.left, cy = (a.y + b.y) / 2 - r.top;
        this.zoomAround(cx, cy, pinch.z * d / Math.max(1, pinch.d));
      }
    });
    const up = e => {
      const wasSingle = ptr.size === 1; ptr.delete(e.pointerId);
      if (ptr.size < 2) pinch = null;
      if (wasSingle && !moved && start) { const r = this.host.getBoundingClientRect(); this.handleTap(e.clientX - r.left, e.clientY - r.top); }
      if (ptr.size === 0) start = null; else if (ptr.size === 1) { const p = [...ptr.values()][0]; start = { x: p.x, y: p.y, cam: { ...this.cam } }; }
    };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', e => { ptr.delete(e.pointerId); pinch = null; start = null; });
    el.addEventListener('wheel', e => { e.preventDefault(); const r = this.host.getBoundingClientRect(); this.zoomAround(e.clientX - r.left, e.clientY - r.top, this.cam.z * Math.exp(-e.deltaY * 0.0016)); }, { passive: false });
  }
  zoomAround(sx, sy, z) {
    const before = this.toMap(sx, sy);
    this.cam.z = Math.max(1, Math.min(MAX_ZOOM, z));
    this.clamp();
    const after = this.toMap(sx, sy);
    this.cam.x += before.x - after.x; this.cam.y += before.y - after.y; this.clamp(); this.invalidate();
    this.onZoomChange?.(this.cam.z);
  }
  setZoom(z) { this.zoomAround(this.W / 2, this.H / 2, z); }
  handleTap(sx, sy) {
    const p = this.pickAt(sx, sy);
    if (p?.sprite) { this.showInfo(p.sprite, sx, sy); return; }
    this.hideInfo();
    if (!p) { this.onTap?.(null); return; }
    if (p.armyId) this.onArmyTap?.(p.armyId); else if (p.battleId) this.onBattleTap?.(p.battleId); else this.onTap?.(p.territoryId, p.candidates);
  }

  /* ---------- map pop-ups (0.32): the art of what was tapped and what it does ---------- */
  showInfo(hit, sx, sy) {
    const st = this.state; if (!st) return;
    let d; try { d = mapInfo(st, hit); } catch (e) { console.warn('map info', e); return; }
    const pop = this.pop;
    pop.innerHTML = `<button class="mp-x" aria-label="Close">✕</button><div class="mp-art"></div><div class="mp-h"><b>${d.title}</b><span>${d.sub}</span></div>`
      + `<dl class="mp-rows">${d.rows.map(([k, v]) => k ? `<dt>${k}</dt><dd>${v}</dd>` : `<dd class="wide">${v}</dd>`).join('')}</dl>`
      + (d.note ? `<p class="mp-note">${d.note}</p>` : '')
      + (d.tid ? `<button class="mp-go">OPEN TERRITORY</button>` : '');
    // the asset itself, large
    if (hit.img) { const c = document.createElement('canvas'); c.width = hit.img.width; c.height = hit.img.height; c.getContext('2d').drawImage(hit.img, 0, 0); pop.querySelector('.mp-art').append(c); }
    pop.querySelector('.mp-x').onclick = (e) => { e.stopPropagation(); this.hideInfo(); };
    const go = pop.querySelector('.mp-go'); if (go) go.onclick = (e) => { e.stopPropagation(); this.hideInfo(); this.onTap?.(d.tid); };
    pop.hidden = false;
    // beside the tap, kept on screen (a sheet along the bottom on narrow phones)
    const W = this.W, H = this.H, pw = pop.offsetWidth, ph = pop.offsetHeight;
    if (W < 520) { pop.style.left = `${(W - pw) / 2}px`; pop.style.top = `${Math.max(8, H - ph - 12)}px`; }
    else { pop.style.left = `${Math.max(8, Math.min(W - pw - 8, sx + 16))}px`; pop.style.top = `${Math.max(8, Math.min(H - ph - 8, sy - ph / 2))}px`; }
  }
  hideInfo() { if (this.pop && !this.pop.hidden) { this.pop.hidden = true; this.pop.innerHTML = ''; } }

  /* ---------- fog of war (0.30): the player's intelligence picture ---------- */
  setIntelligence(intel) {
    this.intel = intel || null;
    this.visSet = intel ? new Set(intel.visible || []) : null;
    this.expSet = intel ? new Set(intel.explored || []) : null;
    this.invalidate();
  }
  isVisible(id) { return !this.visSet || this.visSet.has(id) || this.state?.territories[id]?.owner === this.state?.playerCivilizationId; }
  isExplored(id) { return !this.expSet || this.expSet.has(id) || this.isVisible(id); }
  /** The territory as the player knows it: live when in sight, remembered when explored, nothing otherwise. */
  knownTerritory(id) { if (this.isVisible(id)) return this.state?.territories[id]; return this.intel?.knownTerritories?.[id] || null; }
  /** What the player may know of an army's size: exact for their own, a band for everyone else. */
  armySize(a, n) {
    if (a.owner === this.state?.playerCivilizationId || !this.intel) return { n, label: String(n) };
    const band = this.intel.lastKnownArmies?.[a.id]?.strength || (n >= 30 ? 'massive' : n >= 12 ? 'large' : n >= 5 ? 'moderate' : 'small');
    return { n: { small: 3, moderate: 8, large: 20, massive: 40 }[band], label: { small: 'S', moderate: 'M', large: 'L', massive: 'XL' }[band] };
  }

  /* ---------- colours ---------- */
  fillFor(g, tz) {
    const st = this.state; const t = this.knownTerritory(g.id);
    const terrainC = TERRAIN_COL[g.terrain];
    if (this.dimOthers && this.highlight && !this.highlight.has(g.id)) return DARK;
    if (!st || !t) return this.intel && !this.isExplored(g.id) ? DARK : UNOWNED;
    const civ = t.owner ? st.civilizations[t.owner] : null;
    switch (this.mode) {
      case 'terrain': return terrainC;
      case 'population': { const v = Math.min(1, Math.log10(1 + t.pop) / 2.2); return `hsl(${40 - v * 40},${40 + v * 45}%,${80 - v * 45}%)`; }
      case 'culture': { if (!t.owner) return UNOWNED; const h = (hashStr(t.cultureId) % 360); return `hsl(${h},45%,${(t.integration ?? 100) < 100 ? 40 : 58}%)`; }
      case 'military': { if (!this.isVisible(g.id)) return '#5c5a55'; if (!t.owner) return UNOWNED; const c = st.cities[g.id]; const w = (c?.walls || 0); const gar = Object.values(c?.garrison || {}).reduce((a, b) => a + b, 0); const v = Math.min(1, (w * 3 + gar) / 12); return `hsl(${civ.isPlayer ? 214 : 0},${30 + v * 50}%,${70 - v * 35}%)`; }
      case 'trade': {
        if (!civ) return UNOWNED;
        if (civ.isPlayer) return '#3d6fb8';
        const r = st.diplomacy[[st.playerCivilizationId, t.owner].sort().join('|')];
        return r?.trade ? '#c9a54a' : mix(UNOWNED, hsl(civ.color), 0.25);
      }
      case 'faith': { const f = FAITH_BY_ID[t.faith]; if (!f) return mix(UNOWNED, terrainC, 0.3); const off = civ?.faith && civ.faith !== t.faith; return f.grey ? `hsl(0,0%,${off ? 42 : 62}%)` : `hsl(${f.hue},${f.folk ? 28 : 50}%,${(f.folk ? 50 : 55) - (off ? 17 : 0)}%)`; }
      case 'resources': return { plains: '#c9b45a', woodland: '#3f7d3a', jungle: '#1f6b5a', mountains: '#8a8a95', desert: '#e0c27a', arctic: '#dfe9ee' }[g.terrain];
      default: {
        if (!civ) return mix(UNOWNED, terrainC, tz * 0.8);
        return civ.isTribe ? hsl(civ.color, 8, 0.85) : hsl(civ.color);
      }
    }
  }

  /* ---------- drawing ---------- */
  draw() {
    const ctx = this.ctx, W = this.W, H = this.H, dpr = this.dpr, s = this.scale(), z = this.cam.z;
    const tilt = this.tilt();
    this.sizeCanvas();
    const CW = this.CW, CH = this.CH;
    this.wrap.style.transform = tilt > 0.1 ? `perspective(${PERSPECTIVE}px) rotateX(${tilt.toFixed(2)}deg)` : '';
    this.fog.style.opacity = String(Math.min(1, tilt / MAX_TILT));
    const tx = W / 2 - this.cam.x * s + this.ox, ty = H / 2 - this.cam.y * s + this.oy;
    const pad = 30 / s;
    const vx0 = -tx / s - pad, vx1 = (CW - tx) / s + pad, vy0 = -ty / s - pad, vy1 = (CH - ty) / s + pad;
    const vis = visibleGeometry(vx0, vx1, vy0, vy1);
    const tz = sm(2.5, 5.5, z), relief = sm(6, 11, z);
    // painted terrain fades in with zoom (0 = flat map colours, 1 = the full painting)
    const T = terrain(), gl = T?.ready, td = (gl || shadeReady) ? sm(2.3, 5.2, z) : 0;
    const terrainMode = this.mode === 'terrain';
    // the GL view: it may render a little below device resolution on very dense screens; the 2-D canvas scales it up
    // adaptive: a slow phone drops the painting's resolution until frames are quick again
    this.glRes ??= Math.min(dpr, 1.5);
    const gr = this.glRes, gw = Math.max(1, Math.round(CW * gr)), gh = Math.max(1, Math.round(CH * gr));
    const t0 = performance.now();
    const rise = RISE * (tilt / MAX_TILT);   // mountains stand up as the view tilts
    const glView = (pass, detail) => T.render(pass, gw, gh, -tx / s, -ty / s, 1 / (s * gr), detail, rise);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const sea = gl && glView(PASS.SEA, td);
    if (sea) ctx.drawImage(sea, 0, 0, CW * dpr, CH * dpr);
    else { const grd = ctx.createLinearGradient(0, 0, 0, CH * dpr); grd.addColorStop(0, SEA_DEEP); grd.addColorStop(1, SEA); ctx.fillStyle = grd; ctx.fillRect(0, 0, CW * dpr, CH * dpr); }
    ctx.setTransform(dpr * s, 0, 0, dpr * s, dpr * tx, dpr * ty);
    // sea zones: faint zone lines, highlighted zones while ordering a fleet (coastal tint only without the painted sea)
    for (const z of ZGEO) {
      if (z.x1 < vx0 || z.x0 > vx1 || z.y1 < vy0 || z.y0 > vy1) continue;
      if (z.kind === 'coastal' && !sea) { ctx.fillStyle = 'rgba(90,150,200,.10)'; ctx.fill(z.path, 'evenodd'); }
      if (this.highlight?.has(z.id)) { ctx.fillStyle = 'rgba(150,205,255,.13)'; ctx.fill(z.path, 'evenodd'); }
    }
    if ((z > 1.4 && !(terrainMode && td > 0.5)) || this.zonePick) { ctx.strokeStyle = this.zonePick ? 'rgba(246,227,161,.35)' : 'rgba(170,210,240,.12)'; ctx.lineWidth = 0.7 / s; for (const zz of ZGEO) if (!(zz.x1 < vx0 || zz.x0 > vx1 || zz.y1 < vy0 || zz.y0 > vy1)) ctx.stroke(zz.path); }
    // raised slab (3-D thickness) when zoomed
    if (relief > 0) { ctx.save(); ctx.translate(0, 5 * relief / s); ctx.fillStyle = 'rgba(10,14,8,.75)'; for (const g of vis) ctx.fill(g.path); ctx.restore(); }
    // painted land, clipped to the territory outlines so the coasts stay crisp
    let land = null;
    if (td > 0) { land = new Path2D(); for (const g of vis) land.addPath(g.path); }
    if (gl && td > 0) {
      const img = glView(PASS.LAND, td);
      ctx.save(); ctx.clip(land); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(img, 0, 0, CW * dpr, CH * dpr); ctx.restore();
    }
    // map-mode colours: solid when zoomed out; a wash over the painted land when zoomed in.
    // Terrain mode shows each territory's terrain colour, then only the painting (no colours, no borders).
    for (const g of vis) {
      const owned = !!this.knownTerritory(g.id)?.owner;
      const a = terrainMode ? 1 - td : 1 - td * (this.mode === 'political' ? (owned ? 0.58 : 0.9) : 0.5);
      if (a <= 0.01) continue;
      ctx.globalAlpha = (gl && td > 0) || !td ? a : 1;
      ctx.fillStyle = this.fillFor(g, tz); ctx.fill(g.path);
    }
    ctx.globalAlpha = 1;
    // relief laid over the map-mode colours, so mountains and valleys read in every mode once zoomed in
    if (td > 0 && !terrainMode) {
      ctx.save(); ctx.globalCompositeOperation = 'soft-light'; ctx.globalAlpha = td;
      if (gl) { const img = glView(PASS.SHADE, td); ctx.clip(land); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(img, 0, 0, CW * dpr, CH * dpr); }
      else if (shadeReady) { ctx.clip(land); ctx.drawImage(SHADE_IMG, 0, 0, MAP_WIDTH, MAP_HEIGHT); }
      ctx.restore();
    } else if (td > 0 && terrainMode && !gl && shadeReady) {
      ctx.save(); ctx.globalCompositeOperation = 'soft-light'; ctx.clip(land); ctx.drawImage(SHADE_IMG, 0, 0, MAP_WIDTH, MAP_HEIGHT); ctx.restore();
    }
    // province borders (terrain mode drops them as the painting takes over)
    ctx.lineJoin = 'round';
    const pb = terrainMode ? 0.55 * (1 - td) : 0.55;
    if (z > 1.6 && pb > 0.02) { ctx.strokeStyle = `rgba(20,28,36,${pb})`; ctx.lineWidth = Math.max(0.35 / s, 0.25); for (const g of vis) ctx.stroke(g.path); }
    // rivers: the great rivers first, the smaller ones as you zoom in
    this.drawRivers(ctx, s, vx0, vy0, vx1, vy1, td);
    if (gl) {
      const ms = performance.now() - t0; this.glMs = (this.glMs ?? ms) * 0.7 + ms * 0.3;
      if (this.glMs > 34 && this.glRes > 0.6) { this.glRes = Math.max(0.6, this.glRes * 0.8); this.glMs = 20; }
      else if (this.glMs < 12 && this.glRes < Math.min(dpr, 1.5)) this.glRes = Math.min(Math.min(dpr, 1.5), this.glRes * 1.1);
    }
    // fog of war: unexplored land is concealed; explored land keeps a dimmed, remembered map
    if (this.expSet) {
      let dark = null, dim = null;
      for (const g of vis) { if (!this.isExplored(g.id)) (dark ??= new Path2D()).addPath(g.path); else if (!this.isVisible(g.id)) (dim ??= new Path2D()).addPath(g.path); }
      // 0.35: unexplored land wears the era's fog (parchment, then charts, then the dark of radar and the holo-table)
      if (dark) { const pat = getFogPattern(ctx, this.era()); try { pat.setTransform(new DOMMatrix().scale(1 / s)); } catch { } ctx.fillStyle = 'rgba(9,14,20,.9)'; ctx.fill(dark); ctx.fillStyle = pat; ctx.fill(dark); }
      if (dim) { ctx.fillStyle = 'rgba(12,18,25,.5)'; ctx.fill(dim); }
    }
    // occupation (0.35, Hearts of Iron style): land where an enemy army stands is hatched in the occupier's colour
    if (this.state && ['political', 'military', 'terrain'].includes(this.mode)) {
      const st = this.state, occ = new Map();
      for (const a of Object.values(st.armies)) {
        if (isZone(a.territoryId) || isFleetA(a) || (a.owner !== st.playerCivilizationId && !this.isVisible(a.territoryId))) continue;
        const o = st.territories[a.territoryId]?.owner; if (!o || o === a.owner) continue;
        if (st.diplomacy[[o, a.owner].sort().join('|')]?.status !== 'war') continue;
        if (!occ.has(a.territoryId)) occ.set(a.territoryId, a.owner);
      }
      for (const g of vis) {
        const by = occ.get(g.id); if (!by) continue; const civ = st.civilizations[by]; if (!civ) continue;
        const col = civ.isPlayer ? '#2f6fd0' : this.armyRelation(st, civ) === 'enemy' ? '#c8322a' : hsl(civ.color, -8);
        const pat = getOccupationPattern(ctx, col, 0.62); try { pat.setTransform(new DOMMatrix().scale(1 / s)); } catch { }
        ctx.fillStyle = pat; ctx.fill(g.path);
      }
    }
    // highlights
    if (this.highlight) {
      ctx.fillStyle = this.dimOthers ? 'rgba(246,227,161,.55)' : 'rgba(246,227,161,.22)'; ctx.strokeStyle = 'rgba(255,240,190,.95)'; ctx.lineWidth = (this.dimOthers ? 2.2 : 1.4) / s;
      ctx.save(); ctx.shadowColor = 'rgba(255,225,140,.95)'; ctx.shadowBlur = 12;
      ctx.save(); ctx.shadowColor = 'rgba(255,225,140,.95)'; ctx.shadowBlur = 12;
      for (const g of vis) if (this.highlight.has(g.id)) { ctx.fill(g.path); ctx.stroke(g.path); }
      ctx.restore();
      ctx.restore();
    }
    if (this.good) { ctx.save(); ctx.fillStyle = 'rgba(255,214,90,.2)'; ctx.strokeStyle = 'rgba(255,226,130,.95)'; ctx.lineWidth = 2 / s; ctx.shadowColor = 'rgba(255,214,90,1)'; ctx.shadowBlur = 14; for (const g of vis) if (this.good.has(g.id)) { ctx.fill(g.path); ctx.stroke(g.path); } ctx.restore(); }
    if (this.soft) {   // legal targets of the open army, faint: a hint before any order is chosen
      ctx.save(); ctx.fillStyle = 'rgba(246,227,161,.10)'; ctx.strokeStyle = 'rgba(255,240,190,.6)'; ctx.lineWidth = 1.6 / s; ctx.shadowColor = 'rgba(255,225,140,.9)'; ctx.shadowBlur = 9;
      for (const g of vis) if (this.soft.has(g.id)) { ctx.fill(g.path); ctx.stroke(g.path); }
      ctx.restore();
    }
    // nation borders (never in terrain mode: a Rome-style map of the land itself, without borders)
    if (!terrainMode) this.drawNationBorders(ctx, vis, s);
    // selection
    if (this.selected) { const g = GEO.byId.get(this.selected); if (g) { ctx.strokeStyle = '#f6e3a1'; ctx.lineWidth = 3 / s; ctx.stroke(g.path); ctx.strokeStyle = 'rgba(0,0,0,.6)'; ctx.lineWidth = 1 / s; ctx.stroke(g.path); } }
    // labels, armies and order arrows in screen space
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.hits = []; this.fxFlows = []; this.fxRoutes = []; this.fxSieges = []; this.fxBattles = []; this.fxShields = []; this.selPos = null;
    this.drawRoads(ctx, vis);
    this.drawFronts(ctx);
    this.drawTrade(ctx);
    this.drawArrows(ctx);
    if (this.cam.z >= LOD.WORK_ICONS) this.drawImprovements(ctx, vis, s);
    this.drawLandmarks(ctx, vis, s);
    this.drawLabels(ctx, vis, s);
    if (this.cam.z >= LOD.CITY_SPRITE_START) this.drawSkiesAndBattles(ctx, vis, s);
    this.drawGood(ctx);
    if (this.cam.z >= 3.2) this.drawDeposits(ctx, vis);
    this.drawArmies(ctx, s);
    // a faint vignette in the era's tone frames the map (0.35)
    ctx.setTransform(1, 0, 0, 1, 0, 0); drawEraVignette(ctx, this.canvas.width, this.canvas.height, this.era());
  }
  /** On-screen width of a city sprite: grows with its level and with zoom, never wider than its land. */
  cityWidth(g, city, s) {
    const zf = Math.max(1, Math.min(4, this.cam.z / 3.2));
    return Math.max(16, Math.min(g.inner * s * 0.6, (14 + (city?.level || 1) * 4) * zf));
  }
  /** Radius of a city's icon in the zoomed-out view: capitals and great cities read larger. */
  cityIconR(city, capital) { return Math.min(19, (capital ? 10 : 7.5) + (city.level || 1) * 1.2 + Math.max(0, this.cam.z - LOD.ICONS_START) * 2.6); }
  /** A tappable thing on the map: tapping it opens its pop-up. */
  hit(x, y, r, info) { this.hits.push({ x, y, r, info }); }
  /** Army sprite scale with zoom (also used to space armies beside a city). */
  armyScale() { return Math.max(0.75, Math.min(1.5, 0.62 + this.cam.z * 0.08)); }
  /** A city's works (0.32 map package): defences, hubs, port, farms, lumber, quarry, mine on a known deposit, factory…
   *  and the besiegers' camp. Mid zoom: a row of small icons under the city's name; close in: the buildings themselves
   *  around the city. Out of sight, nothing: only the city as last seen is remembered. */
  drawImprovements(ctx, vis, s) {
    const st = this.state; if (!st || !['political', 'terrain', 'resources', 'trade'].includes(this.mode)) return;
    const z = this.cam.z;
    const sa = sprAlpha(z, LOD.IMPROVEMENTS - 1, LOD.IMPROVEMENTS), ia = sprAlpha(z, LOD.WORK_ICONS, LOD.WORK_ICONS + 0.5) * (1 - sa);
    if (sa <= 0 && ia <= 0) return;
    const known = new Set(st.research[st.playerCivilizationId]?.known || []);
    const SLOTS = [[-1.0, -0.02], [-0.62, 0.62], [0.6, 0.66], [-1.5, 0.55]];   // left, lower left, lower right, far left (armies stand to the right)
    const ir = Math.min(12, 7.5 + (z - LOD.WORK_ICONS) * 1.1);
    for (const g of vis) {
      if (g.inner * s < (sa > 0.5 ? 60 : 30) || !this.isVisible(g.id)) continue;
      const t = st.territories[g.id], city = st.cities[g.id];
      const p = this.toScreenFlat(g.lx, g.ly);
      if (p.x < -120 || p.x > this.CW + 120 || p.y < -120 || p.y > this.CH + 120) continue;
      if (!t?.owner || !city || city.ruins) {
        // a deposit nobody works yet
        if (!depositsOf(terrOf(g.id)).some(id => known.has(STRATEGIC_BY_ID[id].reveal))) continue;
        const img = resourceNodeSprite(g.id); if (!img) continue;
        const info = { kind: 'node', tid: g.id, img };
        if (sa > 0) { const w = Math.min(46, g.inner * s * 0.26), h = w * img.height / img.width; ctx.save(); ctx.globalAlpha = sa; ctx.drawImage(img, p.x - w / 2, p.y + 26, w, h); ctx.restore(); if (sa >= 0.5) this.hit(p.x, p.y + 26 + h / 2, w * 0.45, info); }
        continue;
      }
      const civ = st.civilizations[t.owner]; if (!civ) continue;
      const cw = this.cityWidth(g, city, s), iw = cw * 0.55;
      const dep = depositsOf(terrOf(g.id)).some(id => known.has(STRATEGIC_BY_ID[id].reveal));
      const airbase = Object.entries(city.garrison || {}).some(([u, n]) => n > 0 && UNIT_BY_ID[u]?.air);
      const wonder = civ.capitalId === g.id && (st.space?.[civ.id]?.done?.length > 0);
      const list = improvementSprites(civ, g.id, city, { hasDeposit: dep, railway: (t.roads || 0) >= 2, airbase, wonder }, city.siege ? 3 : 4);
      if (wonder) {   // 0.35: a space elevator or orbital ring stands as a tether, a Dyson swarm or Global Mind as an energy spire
        const done = st.space?.[civ.id]?.done || [], tether = done.filter(d => d === 'space_elevator' || d === 'orbital_ring'), spire = done.filter(d => ['dyson_swarm', 'global_mind', 'generation_ark'].includes(d));
        const megas = [tether.length && { img: sprite('vfx_landmarks', 'any', 'future_orbital_tether'), mega: tether, title: 'Orbital Tether' }, spire.length && { img: sprite('vfx_landmarks', 'any', 'future_energy_spire'), mega: spire, title: 'Energy Spire' }].filter(m => m && m.img);
        const wi = list.findIndex(o => o.type === 'great_wonder');
        if (megas.length && wi >= 0) list.splice(wi, 1, ...megas.slice(0, 2)); list.length = Math.min(list.length, 4);
      }
      if (city.siege) { const camp = siegeCampSprite(civ, g.id); if (camp) list.push({ img: camp, camp: true }); }
      const ring = RING[this.armyRelation(st, civ)];
      list.forEach(({ img, camp, type, ids, mega, title }, i) => {
        const info = camp ? { kind: 'siege', tid: g.id, img } : mega ? { kind: 'megaproject', tid: g.id, img, ids: mega, title } : { kind: 'works', tid: g.id, type, ids, img };
        if (sa > 0) {
          const [ox, oy] = SLOTS[i]; const w = camp ? iw * 1.15 : iw, h = w * img.height / img.width;
          const cx = p.x + ox * cw, by = p.y + 3 + oy * cw * 0.5 + h * 0.5;
          ctx.save(); ctx.globalAlpha = sa; ctx.drawImage(img, cx - w / 2, by - h, w, h); ctx.restore();
          if (sa >= 0.5) this.hit(cx, by - h * 0.5, Math.max(9, w * 0.42), info);
        }
        if (ia > 0) {
          // a row of small icons under the city's name
          const x = p.x + (i - (list.length - 1) / 2) * (ir * 2 + 3), y = p.y + 22 + ir;
          ctx.save(); ctx.globalAlpha = ia; drawMedallion(ctx, img, ir, camp ? RING.enemy : ring, false, x, y); ctx.restore();
          if (sa < 0.5) this.hit(x, y, ir, info);
        }
      });
    }
  }
  /** Natural landmarks (0.35) at their real places: a framed icon from mid zoom, the landmark itself close in.
   *  Only on land the player has explored; tap one to see what it gives. */
  drawLandmarks(ctx, vis, s) {
    const st = this.state; if (!st || !['political', 'terrain', 'resources', 'trade', 'culture', 'faith'].includes(this.mode)) return;
    const z = this.cam.z; if (z < LOD.ICONS_START) return;
    const ia = sprAlpha(z, LOD.ICONS_START, LOD.ICONS_FULL), sa = sprAlpha(z, LOD.CITY_SPRITE_START, LOD.CITY_SPRITE_FULL);
    const visIds = new Set(vis.map(g => g.id));
    for (const L of LANDMARKS) {
      if (!visIds.has(L.tid) || !this.isExplored(L.tid)) continue;
      const img = sprite('vfx_landmarks', 'any', L.type); if (!img) continue;
      let p = this.toScreenFlat(L.x, L.y);
      if (p.x < -80 || p.x > this.CW + 80 || p.y < -80 || p.y > this.CH + 80) continue;
      // keep clear of the city drawn at the territory's centre
      const g = GEO.byId.get(L.tid), c = this.toScreenFlat(g.lx, g.ly), city = st.cities[L.tid], room = city && this.knownTerritory(L.tid)?.owner ? this.cityWidth(g, city, s) * 0.9 + 14 : 40;   // or of the land's name
      if (room && Math.hypot(p.x - c.x, p.y - c.y) < room) p = { x: c.x - room, y: c.y + 4 };
      const info = { kind: 'landmark', tid: L.tid, img, landmark: L };
      if (sa < 1 && ia > 0) {
        const r = Math.min(13, 7 + (z - LOD.ICONS_START) * 2.2);
        ctx.save(); ctx.globalAlpha = ia * (1 - sa); drawMedallion(ctx, img, r, '#8fe0d0', false, p.x, p.y); ctx.restore();
        if (sa < 0.5) this.hit(p.x, p.y, r, info);
      }
      if (sa > 0) {
        const w = Math.min(96, 30 + (z - LOD.CITY_SPRITE_START) * 9), h = w * img.height / img.width;
        ctx.save(); ctx.globalAlpha = sa; ctx.drawImage(img, p.x - w / 2, p.y - h * 0.6, w, h); ctx.restore();
        if (sa >= 0.5) this.hit(p.x, p.y - h * 0.1, w * 0.42, info);
        if (z >= 5) {   // its name, small, once there is room
          ctx.save(); ctx.globalAlpha = sa; ctx.font = 'italic 600 11px "Cormorant Garamond", "HOE Serif", Georgia, serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
          ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,.6)'; ctx.fillStyle = '#d9f3ee'; ctx.strokeText(L.name, p.x, p.y - h * 0.6 - 1); ctx.fillText(L.name, p.x, p.y - h * 0.6 - 1); ctx.restore();
        }
      }
    }
  }
  /** Battles fought this turn (a clash on the field) and air wings flying over the cities that base them. */  drawSkiesAndBattles(ctx, vis, s) {
    const st = this.state; if (!st) return;
    const a = sprAlpha(this.cam.z, LOD.CITY_SPRITE_START, LOD.CITY_SPRITE_FULL); if (a <= 0) return;
    const visIds = new Set(vis.map(g => g.id));
    ctx.save(); ctx.globalAlpha = a;
    // battles: this turn's land battles the player can see
    const seen = new Set();
    for (const n of st.newsLog || []) {
      if (n.kind !== 'battle' || n.turn !== st.turn || !n.territoryId || seen.has(n.territoryId)) continue;
      const tid = n.territoryId; seen.add(tid);
      if (!visIds.has(tid) || !this.isVisible(tid)) continue;
      const g = GEO.byId.get(tid); if (!g) continue;
      const o = st.territories[tid]?.owner, img = battleSprite(o ? st.civilizations[o] : null, tid); if (!img) continue;
      const w = Math.max(40, Math.min(g.inner * s * 0.7, 54 * this.armyScale())), h = w * img.height / img.width;
      const p = this.toScreenFlat(g.lx, g.ly), x = p.x, y = p.y + Math.min(g.inner * s * 0.35, 46);
      ctx.drawImage(img, x - w / 2, y - h / 2, w, h);
      this.hit(x, y, w * 0.45, { kind: 'battle', tid, img });
      this.fxBattles.push({ x, y: y - h * 0.1, era: (o && st.civilizations[o]?.eraId) || this.era() });
      if ((st.cities[tid]?.buildings || []).includes('shield_generator')) this.fxShields.push({ x, y: y - h * 0.3 });
      ctx.font = '700 13px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,.7)'; ctx.fillStyle = '#ff6b5b';
      ctx.strokeText('⚔', x, y - h / 2 - 4); ctx.fillText('⚔', x, y - h / 2 - 4);
    }
    // air wings based in cities
    for (const g of vis) {
      if (!this.isVisible(g.id)) continue;
      const t = st.territories[g.id], city = st.cities[g.id]; if (!t?.owner || !city || city.ruins || !city.garrison) continue;
      const civ = st.civilizations[t.owner], img = civ && aircraftSprite(civ, g.id, city.garrison, UNIT_BY_ID); if (!img) continue;
      const cw = this.cityWidth(g, city, s), w = cw * 0.8, h = w * img.height / img.width, p = this.toScreenFlat(g.lx, g.ly);
      ctx.drawImage(img, p.x - w / 2, p.y - cw * 0.55 - h, w, h);
      this.hit(p.x, p.y - cw * 0.55 - h / 2, Math.max(9, w * 0.4), { kind: 'air', tid: g.id, img });
    }
    ctx.restore();
  }
  /** Gold stars over the best sites (homeland choice; expansion sites in game). */
  drawGood(ctx) {
    if (!this.good?.size) return;
    ctx.save(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = `700 ${Math.round(18 + Math.min(10, this.cam.z * 1.5))}px Georgia, serif`; ctx.lineJoin = 'round';
    for (const id of this.good) { const g = GEO.byId.get(id); if (!g) continue; const p = this.toScreenFlat(g.lx, g.ly - 0); if (p.x < -30 || p.y < -30 || p.x > this.CW + 30 || p.y > this.CH + 30) continue;
      ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(30,18,0,.85)'; ctx.strokeText('★', p.x, p.y - 22); ctx.fillStyle = '#ffe28a'; ctx.fillText('★', p.x, p.y - 22); }
    ctx.restore();
  }
  drawRivers(ctx, s, vx0, vy0, vx1, vy1, td) {
    const z = this.cam.z, terrainMode = this.mode === 'terrain';
    if (!['political', 'terrain', 'resources', 'culture', 'faith', 'population', 'trade'].includes(this.mode)) return;
    // political and the other modes keep rivers out of the zoomed-out map; terrain mode shows the great ones at once
    const start = terrainMode ? [0, 3.4, 2.0, 1.2] : [0, 3.8, 2.8, 2.0];
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (const r of RIVER_PATHS) {
      if (r.x1 < vx0 || r.x0 > vx1 || r.y1 < vy0 || r.y0 > vy1) continue;
      const a = sm(start[r.rank], start[r.rank] + 0.8, z); if (a <= 0) continue;
      const minPx = [0, 0.8, 1.1, 1.5][r.rank];
      for (const c of r.chunks) {
        const w = Math.max(c.w * 0.55, minPx / s);
        ctx.strokeStyle = `rgba(28,52,66,${0.45 * a})`; ctx.lineWidth = w + 1.1 / s; ctx.stroke(c.path);
        ctx.strokeStyle = `rgba(${td > 0.3 ? '84,140,176' : '104,160,206'},${0.92 * a})`; ctx.lineWidth = w; ctx.stroke(c.path);
        if (z > 7 && w * s > 3) { ctx.strokeStyle = `rgba(190,220,240,${0.25 * a})`; ctx.lineWidth = w * 0.3; ctx.stroke(c.path); }
      }
    }
  }
  drawNationBorders(ctx, vis, s) {
    const st = this.state; if (!st) return;
    ctx.lineWidth = Math.max(1.4 / s, 0.5);
    for (const g of vis) {
      const own = this.knownTerritory(g.id)?.owner; if (!own) continue;
      const civ = st.civilizations[own]; if (!civ) continue;
      ctx.strokeStyle = civ.isPlayer ? 'rgba(250,236,180,.95)' : hsl(civ.color, -28, .95);
      ctx.beginPath();
      for (const [ax, ay, bx, by, other] of g.edges) {
        if (other && this.knownTerritory(other)?.owner === own) continue;
        ctx.moveTo(ax, ay); ctx.lineTo(bx, by);
      }
      ctx.stroke();
    }
  }
  /** Strategic deposits the player's technology has revealed (0.11): small icons in the corner of each land. */
  drawDeposits(ctx, vis) {
    const st = this.state; const pid = st?.playerCivilizationId; if (!pid) return;
    const known = new Set(st.research[pid]?.known || []);
    ctx.font = '11px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const g of vis) {
      if (!this.isExplored(g.id)) continue;
      const dep = depositsOf(terrOf(g.id)).filter(id => known.has(STRATEGIC_BY_ID[id].reveal)); if (!dep.length) continue;
      const p = this.toScreenFlat(g.lx, g.ly);
      dep.forEach((id, i) => { const x = p.x - 12 + i * 13, y = p.y + 14; ctx.fillStyle = 'rgba(20,16,10,.7)'; ctx.beginPath(); ctx.arc(x, y, 7, 0, 7); ctx.fill(); ctx.fillStyle = '#fff'; ctx.fillText(STRATEGIC_BY_ID[id].icon, x, y + 0.5); });
    }
  }
  drawLabels(ctx, vis, s) {
    const st = this.state; if (!st) return;
    const z = this.cam.z;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    if (z < 3.2) {
      if (this.mode === 'terrain') return;   // terrain mode is the land itself: no nation names
      // cities as detailed icons once there is room to tell them apart (borders only further out)
      const ia = sprAlpha(z, LOD.ICONS_START, LOD.ICONS_FULL);
      if (ia > 0) {
        const list = [];
        for (const g of vis) {
          if (!this.isExplored(g.id)) continue;
          const kt = this.knownTerritory(g.id); if (!kt?.owner) continue;
          const seen = this.isVisible(g.id), city = seen ? st.cities[g.id] : kt.cityName ? { name: kt.cityName, level: kt.cityLevel || 1, ruins: kt.ruins } : null;
          const civ = st.civilizations[kt.owner]; if (!city || !civ) continue;
          list.push({ g, city, civ, cap: civ.capitalId === g.id });
        }
        list.sort((p, q) => (q.cap - p.cap) || ((q.city.level || 1) - (p.city.level || 1)));
        const placed = [];
        ctx.save(); ctx.globalAlpha = ia;
        for (const { g, city, civ, cap } of list) {
          const r = this.cityIconR(city, cap), p = this.toScreenFlat(g.lx, g.ly), x = p.x, y = p.y - r * 0.6;
          if (x < -r || x > this.CW + r || y < -r || y > this.CH + r) continue;
          if (placed.some(q => Math.hypot(q.x - x, q.y - y) < q.r + r + 1)) continue;   // keep the map legible: no stacked icons
          const img = citySprite(civ, g.id, city); if (!img) continue;
          placed.push({ x, y, r });
          drawMedallion(ctx, img, r, RING[this.armyRelation(st, civ)], cap, x, y);
          this.hit(x, y, r, { kind: 'city', tid: g.id, img });
          // its most pressing status (siege, plague, unrest…) as a small badge on the rim (0.35)
          const top = this.isVisible(g.id) ? this.statusesOf(g.id).find(q => STATUS[q.id].major) : null;
          if (top) this.drawStatus(ctx, top, x + r * 0.78, y - r * 0.72, Math.max(12, r * 0.95), g.id);
          // Release 1.0: a world wonder built or rising here
          const wm = wonderAtTerritory(st, g.id);
          if (wm && wm.wonder && (this.isVisible(g.id) || wm.status === 'built')) {
            const wx = x + r + 9, wy = y + r * 0.2;
            ctx.save(); ctx.beginPath(); ctx.arc(wx, wy, wm.status === 'built' ? 8.5 : 7, 0, Math.PI * 2);
            ctx.fillStyle = wm.status === 'built' ? 'rgba(246, 206, 98, 0.94)' : 'rgba(218, 146, 54, 0.85)'; ctx.fill();
            ctx.lineWidth = 1.6; ctx.strokeStyle = wm.status === 'built' ? '#2c1d04' : '#fff2c2'; ctx.stroke();
            this.drawWonderSilhouette(ctx, wm.wonder.id, wx, wy, wm.status === 'built' ? 7 : 5.5, wm.wonder.glyph || '★');
            ctx.restore();
          }
        }
        ctx.restore();
      }
      // nation names at the centre of their land
      const groups = new Map();
      for (const id of Object.keys(st.territories)) { const owner = this.knownTerritory(id)?.owner; if (!owner) continue; const g = GEO.byId.get(id); if (!g) continue; const e = groups.get(owner) || { x: 0, y: 0, w: 0, n: 0 }; e.x += g.lx * g.area; e.y += g.ly * g.area; e.w += g.area; e.n++; groups.set(owner, e); }
      for (const [civId, e] of groups) {
        const civ = st.civilizations[civId]; if (!civ || civ.isTribe && !civ.isPlayer) continue;
        const p = this.toScreenFlat(e.x / e.w, e.y / e.w);
        const size = Math.max(9, Math.min(22, Math.sqrt(e.w) * s * 0.16));
        if (size < 9.5 && !civ.isPlayer) continue;
        if (p.x < -50 || p.x > this.CW + 50 || p.y < -20 || p.y > this.CH + 20) continue;
        ctx.font = `700 ${size}px Cinzel, "HOE Caps", "Trajan Pro", Georgia, serif`;
        ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,.55)'; ctx.fillStyle = civ.isPlayer ? '#fff3c4' : 'rgba(255,255,255,.88)';
        const txt = civ.displayName.toUpperCase();
        ctx.strokeText(txt, p.x, p.y); ctx.fillText(txt, p.x, p.y);
      }
    } else {
      for (const g of vis) {
        if (g.inner * s < 16 || !this.isExplored(g.id)) continue;
        const p = this.toScreenFlat(g.lx, g.ly);
        if (p.x < -40 || p.x > this.CW + 40 || p.y < -10 || p.y > this.CH + 10) continue;
        // in sight: the live city; out of sight: the city as last seen (name, size, ruin)
        const kt = this.knownTerritory(g.id) || {}, seen = this.isVisible(g.id);
        const city = seen ? st.cities[g.id] : kt.cityName ? { name: kt.cityName, level: kt.cityLevel || 1, ruins: kt.ruins } : null;
        const name = city && kt.owner ? city.name : g.name;
        const size = Math.max(9, Math.min(14, g.inner * s * 0.18));
        let ny = p.y + 6;
        if (city && kt.owner) {
          // the city itself (0.32 map package): owner's era and culture; burning under siege, rubble when razed
          const civ = st.civilizations[kt.owner];
          const img = civ ? citySprite(civ, g.id, city) : null;
          const a = img ? sprAlpha(z, LOD.CITY_SPRITE_START, LOD.CITY_SPRITE_FULL) : 0;
          const w = this.cityWidth(g, city, s), h = img ? w * img.height / img.width : 0;
          let mx = p.x - 9, my = p.y - 7;
          if (a > 0) {
            ctx.save(); ctx.globalAlpha = a;
            if (city.walls) { ctx.strokeStyle = 'rgba(246,227,161,.85)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.ellipse(p.x, p.y + 1, w * 0.5, w * 0.17, 0, 0, 7); ctx.stroke(); }
            ctx.drawImage(img, p.x - w / 2, p.y + 3 - h, w, h);
            ctx.restore();
            ny = p.y + 11; mx = p.x - w / 2 - 6; my = p.y + 3 - h * 0.6;
            if (a >= 0.5) this.hit(p.x, p.y + 3 - h * 0.45, Math.max(10, w * 0.45), { kind: 'city', tid: g.id, img });
          }
          if (a < 1 && img) {
            // the zoomed-out icon fading into the city
            const cap = civ.capitalId === g.id, r = this.cityIconR(city, cap), y = p.y - r * 0.6;
            ctx.save(); ctx.globalAlpha = 1 - a;
            drawMedallion(ctx, img, r, RING[this.armyRelation(st, civ)], cap, p.x, y);
            ctx.restore();
            if (a < 0.5) { this.hit(p.x, y, r, { kind: 'city', tid: g.id, img }); ny = p.y + r * 0.4 + 7; mx = p.x - r - 8; my = y; }
          }
          // status badges (0.35) stacked beside the city; a blockade keeps its anchor
          if (seen) {
            const list = this.statusesOf(g.id).slice(0, a >= 0.5 ? 3 : 1), bs = Math.max(15, Math.min(24, 12 + z * 1.2));
            list.forEach((q, i) => this.drawStatus(ctx, q, mx - bs * 0.2, my - i * (bs + 2), bs, g.id));
            if (city.siege && a > 0) { const smk = this.toScreenFlat(g.lx, g.ly); this.fxSieges.push({ x: smk.x, y: smk.y - 6, w: this.cityWidth(g, city, s) }); }
            if (st.territories[g.id].blockadedBy) { ctx.font = '700 12px system-ui, sans-serif'; ctx.fillStyle = '#ff6b5b'; ctx.fillText('⚓', mx - (list.length ? bs + 2 : 0), my); }
          }
        }
        ctx.font = `600 ${size}px "Cormorant Garamond", "HOE Serif", Georgia, serif`;
        ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,.6)'; ctx.fillStyle = 'rgba(255,255,255,.92)';
        ctx.strokeText(name, p.x, ny); ctx.fillText(name, p.x, ny);
      }
    }
  }
  /** Roads (0.32 map package): dirt tracks, paved roads once the owner knows Engineering, railways; drawn once zoomed in. */
  drawRoads(ctx, vis) {
    const st = this.state; if (!st || this.cam.z < 2.0 || !['political', 'terrain', 'trade'].includes(this.mode)) return;
    const rd = (id) => this.isExplored(id) ? (this.knownTerritory(id)?.roads || 0) : 0;
    const paved = (id) => { const o = this.knownTerritory(id)?.owner; return !!o && (st.research?.[o]?.known || []).includes('engineering'); };
    const tiers = { 1: [], 2: [], 3: [] }, ferries = [], bridges = [];
    for (const g of vis) {
      if (!(rd(g.id) > 0)) continue;
      for (const n of g.adj) {
        if (!(n > g.id && rd(n) > 0)) continue;
        const L = roadLine(g.id, n); if (!L) continue;
        const pts = L.pts.map(([x, y]) => this.toScreenFlat(x, y));
        if (L.ferry) { ferries.push(pts); continue; }
        const tier = rd(g.id) >= 2 && rd(n) >= 2 ? 3 : paved(g.id) && paved(n) ? 2 : 1;
        tiers[tier].push(pts);
        if (this.cam.z >= 5) for (const b of bridgesOf(`${g.id}|${n}`, L.pts)) bridges.push({ ...b, tid: g.id });
      }
    }
    const k = Math.max(0.8, Math.min(1.6, 0.62 + this.cam.z * 0.07));
    for (const t of [1, 2, 3]) drawRoadPaths(ctx, tiers[t], t, k);
    if (bridges.length) {
      ctx.save(); ctx.globalAlpha = sprAlpha(this.cam.z, 5, 6);
      const w = Math.min(70, 16 + this.cam.z * 2.2);
      for (const b of bridges) {
        const o = this.knownTerritory(b.tid)?.owner, img = bridgeSprite(o ? st.civilizations[o] : null, b.tid); if (!img) continue;
        const p = this.toScreenFlat(b.x, b.y), h = w * img.height / img.width;
        if (p.x < -w || p.x > this.CW + w || p.y < -w || p.y > this.CH + w) continue;
        ctx.drawImage(img, p.x - w / 2, p.y - h / 2, w, h);
        this.hit(p.x, p.y, w * 0.35, { kind: 'bridge', tid: b.tid, img });
      }
      ctx.restore();
    }
    if (ferries.length) {
      ctx.save(); ctx.lineCap = 'round'; ctx.lineWidth = 1.6; ctx.strokeStyle = 'rgba(235,225,200,.8)'; ctx.setLineDash([2, 5]);
      ctx.beginPath(); for (const pts of ferries) pts.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); ctx.stroke(); ctx.restore();
    }
  }
  /** Front lines (Hearts of Iron style): every border where you are at war is drawn as a line;
   *  borders assigned to an army group take its stance colour, with teeth pointing at the enemy when advancing. */
  drawFronts(ctx) {
    const st = this.state; if (!st) return;
    const pid = st.playerCivilizationId;
    const enemies = new Set(Object.entries(st.diplomacy).filter(([k, r]) => r.status === 'war' && k.split('|').includes(pid)).map(([k]) => k.split('|').find(x => x !== pid)));
    if (!enemies.size) return;
    const assigned = new Map(); for (const f of Object.values(st.fronts || {})) if (f.owner === pid) for (const id of f.line || []) assigned.set(id, f.stance);
    const segs = [];
    for (const t of Object.values(st.territories)) {
      if (t.owner !== pid) continue; const g = GEO.byId.get(t.id); if (!g) continue;
      for (const [ax, ay, bx, by, other] of g.edges) {
        const o = other && st.territories[other]?.owner; if (!o || !enemies.has(o)) continue;
        const A = this.toScreenFlat(ax, ay), B = this.toScreenFlat(bx, by);
        if (Math.max(A.x, B.x) < -10 || Math.min(A.x, B.x) > this.CW + 10 || Math.max(A.y, B.y) < -10 || Math.min(A.y, B.y) > this.CH + 10) continue;
        const og = GEO.byId.get(other); segs.push({ A, B, stance: assigned.get(t.id) ?? null, to: og ? this.toScreenFlat(og.lx, og.ly) : null });
      }
    }
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(15,10,8,.75)'; ctx.lineWidth = 6; ctx.beginPath(); for (const q of segs) { ctx.moveTo(q.A.x, q.A.y); ctx.lineTo(q.B.x, q.B.y); } ctx.stroke();
    for (const [stance, col] of [[null, '#b8342b'], ['hold', '#f0c75a'], ['advance', '#ff5a45']]) {
      ctx.strokeStyle = col; ctx.lineWidth = 3; ctx.beginPath();
      for (const q of segs) if (q.stance === stance) { ctx.moveTo(q.A.x, q.A.y); ctx.lineTo(q.B.x, q.B.y); }
      ctx.stroke();
    }
    // teeth toward the enemy on advancing fronts
    ctx.fillStyle = '#ff5a45';
    for (const q of segs) {
      if (q.stance !== 'advance' || !q.to) continue;
      const mx = (q.A.x + q.B.x) / 2, my = (q.A.y + q.B.y) / 2, len = Math.hypot(q.B.x - q.A.x, q.B.y - q.A.y); if (len < 6) continue;
      let nx = -(q.B.y - q.A.y) / len, ny = (q.B.x - q.A.x) / len; if ((q.to.x - mx) * nx + (q.to.y - my) * ny < 0) { nx = -nx; ny = -ny; }
      const tx = (q.B.x - q.A.x) / len * 3.5, ty = (q.B.y - q.A.y) / len * 3.5;
      ctx.beginPath(); ctx.moveTo(mx - tx, my - ty); ctx.lineTo(mx + tx, my + ty); ctx.lineTo(mx + nx * 6, my + ny * 6); ctx.closePath(); ctx.fill();
    }
  }
  /** A Hearts of Iron division counter: nation colour, NATO symbol of the army's main arm, divisions, strength bar. */
  drawCounter(ctx, a, civ, x, y, n, label = String(n)) {
    const W = civ.isPlayer ? 40 : 34, H = civ.isPlayer ? 22 : 19, x0 = x - W / 2 + 6, y0 = y - H / 2;
    const roles = {}; for (const [u, c] of Object.entries(a.units)) { if (c <= 0) continue; const r = UNIT_BY_ID[u]?.role; if (r && r !== 'support') roles[r] = (roles[r] || 0) + c; }
    const main = Object.entries(roles).sort((p, q) => q[1] - p[1])[0]?.[0] ?? 'inf';
    const mech = main === 'inf' && Object.entries(a.units).some(([u, count]) => count > 0 && /mech|motor|powered/.test(u));
    ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.fillRect(x0 + 1.5, y0 + 2, W, H);
    ctx.fillStyle = hsl(civ.color, civ.isPlayer ? 22 : 12); ctx.fillRect(x0, y0, W, H);
    const sel = a.id === this.selectedArmy; ctx.lineWidth = sel ? 2.8 : civ.isPlayer ? 2 : 1.2; ctx.strokeStyle = sel ? '#fff3c4' : civ.isPlayer ? '#f0c75a' : '#1b1712'; ctx.strokeRect(x0, y0, W, H);
    // NATO symbol box
    const bx = x0 + 3, by = y0 + 3, bw = 18, bh = H - 9;
    ctx.strokeStyle = '#1b1712'; ctx.lineWidth = 1.2; ctx.strokeRect(bx, by, bw, bh); ctx.beginPath();
    if (main === 'inf' || mech) { ctx.moveTo(bx, by); ctx.lineTo(bx + bw, by + bh); ctx.moveTo(bx + bw, by); ctx.lineTo(bx, by + bh); }
    if (main === 'armor' || mech) ctx.ellipse(bx + bw / 2, by + bh / 2, bw / 2 - 3, bh / 2 - 2, 0, 0, 7);
    if (main === 'cav' || main === 'lightcav') { ctx.moveTo(bx, by + bh); ctx.lineTo(bx + bw, by); }
    if (main === 'at') { ctx.moveTo(bx, by + bh); ctx.lineTo(bx + bw / 2, by); ctx.lineTo(bx + bw, by + bh); }
    if (main === 'aa') ctx.arc(bx + bw / 2, by + bh, bw / 2 - 2, Math.PI, 0);
    if (main === 'gunship') { ctx.moveTo(bx + 3, by + bh / 2); ctx.lineTo(bx + bw - 3, by + bh / 2); ctx.moveTo(bx + bw / 2, by + 2); ctx.lineTo(bx + bw / 2, by + bh - 2); }
    ctx.stroke();
    if (main === 'art' || main === 'siege') { ctx.fillStyle = '#1b1712'; ctx.beginPath(); ctx.arc(bx + bw / 2, by + bh / 2, 2.6, 0, 7); ctx.fill(); }
    // divisions
    ctx.fillStyle = '#1b1712'; ctx.font = `800 ${civ.isPlayer ? 11 : 10}px system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(label, x0 + bw + 3 + (W - bw - 3) / 2, y0 + (H - 4) / 2 + 0.5);
    // strength bar (share of a full 12-division army)
    const full = Math.min(1, n / 12);
    ctx.fillStyle = '#2a2a2a'; ctx.fillRect(x0, y0 + H - 4, W, 4); ctx.fillStyle = full > 0.5 ? '#5fc24a' : full > 0.25 ? '#e3c13b' : '#e0483c'; ctx.fillRect(x0, y0 + H - 4, W * full, 4);
    if (a.generalId) { ctx.fillStyle = '#f6e3a1'; ctx.beginPath(); ctx.arc(x0 + W - 3, y0 + 3, 3, 0, 7); ctx.fill(); ctx.strokeStyle = '#1b1712'; ctx.lineWidth = 1; ctx.stroke(); }
    this.badges.push({ x, y, r: W / 2, armyId: a.id });
  }
  /** Trade routes: always in TRADE mode; the player's own routes in Political mode when zoomed out. */
  drawTrade(ctx) {
    const st = this.state; if (!st?.trade) return;
    const pid = st.playerCivilizationId;
    if (this.mode !== 'trade' && this.mode !== 'political') return;
    for (const r of Object.values(st.trade.routes)) {
      const mine = r.a === pid || r.b === pid;
      if (this.mode === 'political' && (!mine || this.cam.z > 4)) continue;
      if (!r.path?.length || (!mine && r.path.some(id => !this.isExplored(id)))) continue;
      const pts = followRoads(r.path, pointOf).map(g => this.toScreenFlat(g.x, g.y));   // land legs follow the road paths
      ctx.lineWidth = mine ? 3 : 1.6; ctx.setLineDash(r.kind === 'sea' ? [7, 5] : []);
      ctx.strokeStyle = r.cut ? 'rgba(200,60,50,.7)' : mine ? 'rgba(246,212,110,.95)' : 'rgba(246,212,110,.45)';
      ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); ctx.stroke();
      if (!r.cut && (mine || this.mode === 'trade') && this.fxRoutes.length < 24) this.fxRoutes.push({ pts, seed: this.fxRoutes.length });   // caravans and ships (0.35)
    }
    ctx.setLineDash([]);
  }
  /** Diplomatic standing of a civilization relative to the player: player | enemy | ally | neutral */
  armyRelation(st, civ) {
    if (civ.isPlayer) return 'player';
    const pid = st.playerCivilizationId;
    const r = st.diplomacy?.[[pid, civ.id].sort().join('|')];
    if (r?.status === 'war') return 'enemy';
    if (r?.status === 'alliance' || r?.overlord === pid || r?.overlord === civ.id) return 'ally';
    return 'neutral';
  }
  /** Army on the map (0.32 map package): an embossed emblem when zoomed out, the era × culture formation
   *  (small 1–3, medium 4–7, large 8+) when zoomed in, cross-faded between; diplomatic ring, count pill, strength bar. */
  drawArmy3D(ctx, a, civ, rel, x, y, n, label = String(n)) {
    const z = this.cam.z, sel = a.id === this.selectedArmy;
    const tier = n >= 8 ? 2 : n >= 4 ? 1 : 0;
    const sp = armySprite(civ, a.territoryId, tier);
    const em = emblem(['army_small', 'army_medium', 'army_large'][tier], emblemPalette(rel, hsl(civ.color, -12)));
    let sa = sp ? sprAlpha(z, LOD.ARMY_SPRITE_START, LOD.ARMY_EMBLEM_END) : 0;
    if (!em && sp) sa = 1;
    if (!sp && !em) return false;
    const PAL = {
      player:  { rim: '#f6d56a', pill: '#123a7a', glow: 'rgba(246,213,106,.55)' },
      enemy:   { rim: '#ff6b60', pill: '#a61b22', glow: 'rgba(235,55,48,.6)' },
      ally:    { rim: '#7fe3a8', pill: '#19663e', glow: 'rgba(110,224,155,.5)' },
      neutral: { rim: '#d8ccb4', pill: hsl(civ.color, -12), glow: 'rgba(216,204,180,.4)' },
    }[rel];
    ctx.save();
    let hitY = y, hitR = 14, px = x + 10, py = y - 10, pr = tier === 2 ? 9 : tier === 1 ? 8 : 7, baseY = y;
    if (sa > 0) {
      const w = Math.round((tier === 2 ? 74 : tier === 1 ? 62 : 50) * this.armyScale()), h = w * sp.height / sp.width;
      baseY = y + h * 0.42;
      ctx.globalAlpha = sa;
      // diplomatic ground ring under the formation
      ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.beginPath(); ctx.ellipse(x, baseY - h * 0.12, w * 0.5, h * 0.22, 0, 0, 7); ctx.fill();
      ctx.strokeStyle = sel ? '#fff3c4' : PAL.glow; ctx.lineWidth = sel ? 2.6 : tier === 2 ? 2 : 1.5;
      ctx.beginPath(); ctx.ellipse(x, baseY - h * 0.12, w * 0.52, h * 0.24, 0, 0, 7); ctx.stroke();
      // supply train trailing armies that carry support companies
      if (Object.entries(a.units || {}).some(([u, k]) => k > 0 && UNIT_BY_ID[u]?.role === 'support')) {
        const sup = supplySprite(civ, a.territoryId);
        if (sup) { const sw = w * 0.55, sh = sw * sup.height / sup.width; ctx.drawImage(sup, x - w / 2 - sw * 0.55, baseY - sh * 0.9, sw, sh); }
      }
      // the formation, branded with the nation's own crest (0.35 faction identity: colour, gold rim, initials)
      ctx.drawImage(getFactionBrandedSprite(sp, nationHeraldry(civ, civ.isPlayer ? '#163f82' : hsl(civ.color, -4)), sp.spriteKey, 0.24), x - w / 2, baseY - h, w, h);
      // air wings flying with the army
      const air = aircraftSprite(civ, a.territoryId, a.units, UNIT_BY_ID);
      if (air) { const aw2 = w * 0.75, ah = aw2 * air.height / air.width; ctx.drawImage(air, x - aw2 / 2, baseY - h - ah * 0.95, aw2, ah); }
      px = x + w * 0.44; py = baseY - h * 0.92; hitY = baseY - h * 0.5; hitR = w * 0.45;
      // strength bar (share of a full 12-unit army)
      const bw = tier === 2 ? 32 : 24, bx = x - bw / 2, by = baseY + 2, fill = Math.min(1, n / 12);
      ctx.fillStyle = 'rgba(15,13,11,.85)'; ctx.fillRect(bx - 1, by - 1, bw + 2, 5.5);
      ctx.fillStyle = rel === 'enemy' ? '#e8483c' : rel === 'ally' ? '#49c97b' : fill > 0.5 ? '#5fc24a' : fill > 0.25 ? '#e3c13b' : '#e0483c';
      ctx.fillRect(bx, by, bw * fill, 3.5);
    }
    if (sa < 1 && em) {
      const es = (tier === 2 ? 34 : tier === 1 ? 30 : 26) * (civ.isPlayer ? 1.08 : 1);
      ctx.globalAlpha = 1 - sa;
      if (sel) { ctx.strokeStyle = '#fff3c4'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.arc(x, y, es * 0.52, 0, 7); ctx.stroke(); }
      ctx.drawImage(em, x - es / 2, y - es / 2, es, es);
      if (sa === 0) { px = x + es * 0.36; py = y - es * 0.36; hitR = es * 0.5; hitY = y; pr = 7; }
    }
    // count pill
    ctx.globalAlpha = 1;
    ctx.fillStyle = PAL.pill; ctx.strokeStyle = sel ? '#fff3c4' : PAL.rim; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(px, py, pr, 0, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.font = `800 ${tier === 2 ? 10 : 9}px system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(label, px, py + 0.5);
    // gold commander pip if led by a Great Person general
    if (a.generalId) { ctx.fillStyle = '#f6e3a1'; ctx.strokeStyle = '#1b1712'; ctx.lineWidth = 1.1; ctx.beginPath(); ctx.arc(px - pr - 4, py, 4, 0, 7); ctx.fill(); ctx.stroke(); }
    ctx.restore();
    this.badges.push({ x, y: hitY, r: hitR, armyId: a.id });
    return true;
  }
  /** After an army is drawn (0.35): the era selection ring if it is the selected one, and its status badges. */
  armyExtras(ctx, a, st) {
    const b = this.badges[this.badges.length - 1]; if (!b || b.armyId !== a.id) return;
    if (a.id === this.selectedArmy) this.selPos = { x: b.x, y: b.y, r: b.r + 5 };
    if (a.owner !== st.playerCivilizationId) return;
    const list = armyStatuses(st, a), bs = 15;
    list.forEach((q, i) => this.drawStatus(ctx, q, b.x - b.r - bs * 0.8, b.y - b.r * 0.4 + i * (bs + 2), bs, a.territoryId));
  }
  drawArmies(ctx, s) {
    const st = this.state; this.badges = []; if (!st) return;
    const z = this.cam.z;
    const byTerr = new Map();
    for (const a of Object.values(st.armies)) { if (a.owner !== st.playerCivilizationId && !this.isVisible(a.territoryId)) continue; if (!byTerr.has(a.territoryId)) byTerr.set(a.territoryId, []); byTerr.get(a.territoryId).push(a); }
    for (const [tid, list] of byTerr) {
      const g = pointOf(tid); if (!g) continue; const atSea = isZone(tid);
      // once cities are drawn as sprites, land armies stand in a row to the right of the city
      const gg = !atSea && z >= LOD.CITY_SPRITE_START ? GEO.byId.get(tid) : null, kc = gg && this.knownTerritory(tid)?.owner && st.cities[tid];
      const aw = 62 * this.armyScale(), cityHalf = kc ? this.cityWidth(gg, kc, s) * 0.5 : 0;
      list.sort((a, b) => (st.civilizations[b.owner]?.isPlayer ? 1 : 0) - (st.civilizations[a.owner]?.isPlayer ? 1 : 0));
      list.forEach((a, i) => {
        const civ = st.civilizations[a.owner]; if (!civ) return;
        const rel = this.armyRelation(st, civ);
        if (z < 2.2 && rel !== 'player' && rel !== 'enemy') return;
        const p = this.toScreenFlat(g.x, g.y);
        const fleet = isFleetA(a);
        const x = p.x + (atSea ? (i - (list.length - 1) / 2) * 28 : kc ? cityHalf + aw * 0.42 + i * aw * 0.8 : 10 + i * 24);
        const y = atSea ? p.y : fleet ? p.y + 18 : kc ? p.y - aw * 0.12 + (i % 2) * aw * 0.18 : p.y - 10 + (i % 2) * 10;
        if (x < -40 || x > this.CW + 40 || y < -40 || y > this.CH + 40) return;
        const { n, label } = this.armySize(a, Object.values(a.units).reduce((q, w) => q + w, 0));
        const r = civ.isPlayer ? 11 : 9;
        if (!fleet && this.basicCounters) { this.drawCounter(ctx, a, civ, x, y, n, label); this.armyExtras(ctx, a, st); return; }
        if (!fleet && this.drawArmy3D(ctx, a, civ, rel, x, y, n, label)) { this.armyExtras(ctx, a, st); return; }
        if (!fleet && (ERA_IDX[civ.eraId] ?? 0) >= 5) { this.drawCounter(ctx, a, civ, x, y, n, label); this.armyExtras(ctx, a, st); return; }
        if (fleet) {
          const sp = fleetSprite(civ, a.territoryId, a);
          if (sp) {
            const tier = n >= 8 ? 2 : n >= 4 ? 1 : 0;
            const zScale = this.armyScale();
            const sz = Math.round((tier === 2 ? 64 : tier === 1 ? 54 : 44) * zScale), sh = sz * sp.height / sp.width;
            const sel = a.id === this.selectedArmy;
            const rimCol = rel === 'enemy' ? '#ff6b60' : rel === 'ally' ? '#7fe3a8' : rel === 'player' ? '#f6d56a' : '#d8ccb4';
            const pillCol = rel === 'enemy' ? '#a61b22' : rel === 'ally' ? '#19663e' : rel === 'player' ? '#123a7a' : hsl(civ.color, -12);
            ctx.save();
            ctx.fillStyle = 'rgba(0,0,0,.44)';
            ctx.beginPath(); ctx.ellipse(x, y + sz * 0.28, sz * 0.4, sz * 0.15, 0, 0, 7); ctx.fill();
            if (sel || rel === 'enemy' || rel === 'ally') {
              ctx.strokeStyle = sel ? '#fff3c4' : rimCol; ctx.lineWidth = sel ? 2.4 : 1.5;
              ctx.beginPath(); ctx.ellipse(x, y + sz * 0.24, sz * 0.45, sz * 0.2, 0, 0, 7); ctx.stroke();
            }
            ctx.drawImage(getFactionBrandedSprite(sp, nationHeraldry(civ, civ.isPlayer ? '#163f82' : hsl(civ.color, -4)), sp.spriteKey, 0.24), x - sz / 2, y + sz * 0.3 - sh, sz, sh);
            const bx = x + sz * 0.34, by = y - sz * 0.3;
            ctx.fillStyle = pillCol;
            ctx.strokeStyle = sel ? '#fff3c4' : rimCol; ctx.lineWidth = 1.4;
            ctx.beginPath(); ctx.arc(bx, by, tier === 2 ? 8.5 : 7.5, 0, 7); ctx.fill(); ctx.stroke();
            ctx.fillStyle = '#fff'; ctx.font = '800 9px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            ctx.fillText(label, bx, by + 0.5);
            if (a.generalId) { ctx.fillStyle = '#f6e3a1'; ctx.beginPath(); ctx.arc(x - sz * 0.3, y - sz * 0.3, 3.2, 0, 7); ctx.fill(); }
            ctx.restore();
            this.badges.push({ x, y, r: sz * 0.46, armyId: a.id }); this.armyExtras(ctx, a, st);
            return;
          }
        }
        const sel = a.id === this.selectedArmy;
        if (!fleet) {
          // RTW-style Heraldic Heater Shield Badge for pre-Industrial land armies
          const sw = civ.isPlayer ? 22 : 18, sh = civ.isPlayer ? 25 : 21;
          const sx = x - sw / 2, sy = y - sh / 2;
          ctx.save();
          // Ground drop shadow
          ctx.fillStyle = 'rgba(0,0,0,.48)';
          ctx.beginPath();
          ctx.moveTo(sx + 1.5, sy + 2); ctx.lineTo(sx + sw + 1.5, sy + 2);
          ctx.lineTo(sx + sw + 1.5, sy + sh * 0.58 + 2);
          ctx.quadraticCurveTo(sx + sw + 1.5, sy + sh * 0.88 + 2, x + 1.5, sy + sh + 2);
          ctx.quadraticCurveTo(sx + 1.5, sy + sh * 0.88 + 2, sx + 1.5, sy + sh * 0.58 + 2);
          ctx.closePath(); ctx.fill();
          // Shield body
          ctx.beginPath();
          ctx.moveTo(sx, sy); ctx.lineTo(sx + sw, sy);
          ctx.lineTo(sx + sw, sy + sh * 0.58);
          ctx.quadraticCurveTo(sx + sw, sy + sh * 0.88, x, sy + sh);
          ctx.quadraticCurveTo(sx, sy + sh * 0.88, sx, sy + sh * 0.58);
          ctx.closePath();
          ctx.fillStyle = civ.isPlayer ? '#163f82' : hsl(civ.color, -12);
          ctx.fill();
          // Subtle heraldic top sheen
          ctx.fillStyle = 'rgba(255,244,204,.16)';
          ctx.fillRect(sx + 1, sy + 1, sw - 2, sh * 0.34);
          // Brushed gold border
          ctx.lineWidth = sel ? 2.8 : civ.isPlayer ? 1.8 : 1.3;
          ctx.strokeStyle = sel ? '#fff3c4' : civ.isPlayer ? '#f0c75a' : 'rgba(246,227,161,.78)';
          ctx.stroke();
          // Troop count
          ctx.fillStyle = '#fff';
          ctx.font = `800 ${civ.isPlayer ? 10 : 9}px system-ui, sans-serif`;
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText(label, x, y - 0.5);
          // Gold general pip
          if (a.generalId) {
            ctx.fillStyle = '#f6e3a1'; ctx.strokeStyle = '#1b1712'; ctx.lineWidth = 1;
            ctx.beginPath(); ctx.arc(sx + sw - 1, sy + 1, 3.6, 0, 7); ctx.fill(); ctx.stroke();
          }
          ctx.restore();
          this.badges.push({ x, y, r: sw * 0.65, armyId: a.id }); this.armyExtras(ctx, a, st);
          return;
        }
        ctx.beginPath();
        ctx.moveTo(x - r - 2, y - r * 0.5); ctx.lineTo(x + r + 2, y - r * 0.5); ctx.quadraticCurveTo(x + r, y + r, x, y + r); ctx.quadraticCurveTo(x - r, y + r, x - r - 2, y - r * 0.5);
        ctx.fillStyle = civ.isPlayer ? '#123a7a' : hsl(civ.color, -15); ctx.fill();
        ctx.lineWidth = sel ? 3 : 1.5; ctx.strokeStyle = sel ? '#f6e3a1' : 'rgba(246,227,161,.8)'; ctx.stroke();
        ctx.fillStyle = '#fff'; ctx.font = `700 ${r > 10 ? 10 : 9}px system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(label, x, y + 0.5);
        if (a.generalId) { ctx.fillStyle = '#f6e3a1'; ctx.beginPath(); ctx.arc(x + r - 2, y - r + 2, 3.2, 0, 7); ctx.fill(); }
        this.badges.push({ x, y, r, armyId: a.id }); this.armyExtras(ctx, a, st);
      });
    }
    this.drawSightings(ctx);
    this.drawHistoricBattles(ctx);   // Release 1.0
    this.drawFrontlines(ctx);        // Release 1.0
  }
  /** Release 1.0 API: a one-off effect at a territory (battle, war, build, peace, artillery, orbital strike…), drawn by the 0.35 effects layer. */
  triggerEffect(kind, territoryId, fromTid = null) {
    if (!territoryId || !this.fxOn?.()) return;
    const pt = pointOf(territoryId); if (!pt) return;
    const p = this.toScreenFlat(pt.x, pt.y), vp = { minX: 0, minY: 0, maxX: this.CW, maxY: this.CH }, lod = this.lodTier(), era = this.era();
    if (kind === 'build') this.vfx.spawnPopup(p.x, p.y - 18, '✓', '#f5e6c4', vp);
    else if (kind === 'peace') this.vfx.spawnPopup(p.x, p.y - 18, '☮ Peace', '#bfe8c8', vp);
    else if (kind === 'war') this.vfx.spawnPopup(p.x, p.y - 18, '⚔ War', '#ff8a7a', vp);
    else if (/turbolaser|ion_cannon|orbital|kinetic/.test(kind)) this.vfx.spawnOrbitalStrike(p.x, p.y, vp, lod);
    else if (kind === 'shield') this.vfx.spawnHexShieldPulse(p.x, p.y, vp, lod);
    else {
      const f = fromTid && pointOf(fromTid), q = f ? this.toScreenFlat(f.x, f.y) : { x: p.x - 16, y: p.y - 6 };
      this.vfx.spawnCombatBurst(q.x, q.y, p.x, p.y, era, vp, lod);
    }
    this.invalidateFx();
  }
  /* merged from Release 1.0 */
  drawHistoricBattles(ctx) {
    const st = this.state; this.battleMarkers = [];
    const list = st?.historicBattles;
    if (!list || !list.length) return;
    const z = this.cam.z;
    const seenTerr = new Map();
    ctx.save();
    for (const b of list) {
      if (!this.isExplored(b.territoryId)) continue;
      const g = pointOf(b.territoryId); if (!g) continue;
      const idx = seenTerr.get(b.territoryId) || 0;
      seenTerr.set(b.territoryId, idx + 1);
      const p = this.toScreenFlat(g.x, g.y);
      const x = p.x - 14 - idx * 14, y = p.y + 13;
      if (x < -24 || x > this.CW + 24 || y < -24 || y > this.CH + 24) continue;
      const heroic = b.winRank === 'heroic';
      const r = heroic ? 9.5 : 8;
      // Soft dark halo
      ctx.fillStyle = 'rgba(10,8,6,.72)';
      ctx.beginPath(); ctx.arc(x, y, r + 2, 0, Math.PI * 2); ctx.fill();
      // Burnished gold/bronze monument disc
      const grad = ctx.createRadialGradient(x - 2, y - 2, 1, x, y, r);
      grad.addColorStop(0, heroic ? '#fff1a8' : '#f2cf7e');
      grad.addColorStop(1, heroic ? '#b87d14' : '#85531a');
      ctx.fillStyle = grad;
      ctx.strokeStyle = heroic ? '#fff6cc' : '#f0c75a';
      ctx.lineWidth = heroic ? 1.8 : 1.3;
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      // Crossed swords glyph
      ctx.fillStyle = '#1b1104';
      ctx.font = `900 ${heroic ? 11 : 10}px system-ui, sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('⚔', x, y + 0.5);
      // Year sub-label when zoomed in
      if (z >= 2.8 && b.year) {
        ctx.font = '700 8px system-ui, sans-serif';
        ctx.fillStyle = '#f6e3a1';
        ctx.strokeStyle = 'rgba(0,0,0,.85)';
        ctx.lineWidth = 2.4;
        ctx.strokeText(b.year, x, y + r + 7);
        ctx.fillText(b.year, x, y + r + 7);
      }
      this.battleMarkers.push({ x, y, r, battleId: b.id });
    }
    ctx.restore();
  }
  /* merged from Release 1.0 */
  drawFrontlines(ctx) {
    const st = this.state; if (!st) return;
    ctx.save();
    for (const f of Object.values(st.fronts || {})) {
      if (!f.line?.length) continue;
      const col = f.stance === 'spearhead' ? '#ff3b30' : f.stance === 'advance' ? '#e05344' : '#4d9bff';
      ctx.strokeStyle = col;
      ctx.lineWidth = f.stance === 'spearhead' ? 3.2 : 2.2;
      ctx.setLineDash(f.stance === 'hold' ? [6, 4] : []);
      const pts = f.line.map(id => pointOf(id)).filter(Boolean).map(g => this.toScreenFlat(g.x, g.y));
      if (pts.length >= 2) {
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
        ctx.stroke();
      }
    }
    ctx.setLineDash([]);
    // Highlight Encircled Pockets on the map!
    for (const a of Object.values(st.armies || {})) {
      if (isFleetA(a) || !this.isVisible(a.territoryId)) continue;
      if (isEncircled(st, a, terrOf)) {
        const g = pointOf(a.territoryId); if (!g) continue;
        const p = this.toScreenFlat(g.x, g.y);
        const pulse = 1 + 0.15 * Math.sin(performance.now() * 0.006);
        ctx.strokeStyle = '#ff9500'; ctx.lineWidth = 2; ctx.setLineDash([4, 3]);
        ctx.beginPath(); ctx.arc(p.x + 8, p.y - 4, 17 * pulse, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
      }
    }
    ctx.restore();
  }
  /* merged from Release 1.0 */
  drawWonderSilhouette(ctx, id, wx, wy, s, fallback) {
    ctx.fillStyle = '#1b1204'; ctx.strokeStyle = '#1b1204'; ctx.lineWidth = 1.1;
    const w = (id || '').toLowerCase();
    if (/pyramid/.test(w)) {
      ctx.beginPath(); ctx.moveTo(wx, wy - s * 0.72); ctx.lineTo(wx + s * 0.78, wy + s * 0.58); ctx.lineTo(wx - s * 0.78, wy + s * 0.58); ctx.closePath(); ctx.fill();
    } else if (/lighthouse|pharos/.test(w)) {
      ctx.fillRect(wx - s * 0.28, wy - s * 0.45, s * 0.56, s * 1.05);
      ctx.fillStyle = '#fff9d6'; ctx.beginPath(); ctx.arc(wx, wy - s * 0.55, s * 0.3, 0, Math.PI * 2); ctx.fill();
    } else if (/eiffel|spire|tower/.test(w)) {
      ctx.beginPath(); ctx.moveTo(wx, wy - s * 0.85); ctx.lineTo(wx + s * 0.55, wy + s * 0.65); ctx.lineTo(wx + s * 0.22, wy + s * 0.65); ctx.lineTo(wx, wy + s * 0.2); ctx.lineTo(wx - s * 0.22, wy + s * 0.65); ctx.lineTo(wx - s * 0.55, wy + s * 0.65); ctx.closePath(); ctx.fill();
    } else if (/colosseum|parthenon|library|palace|wisdom/.test(w)) {
      ctx.fillRect(wx - s * 0.7, wy - s * 0.25, s * 1.4, s * 0.8);
      ctx.beginPath(); ctx.moveTo(wx - s * 0.8, wy - s * 0.25); ctx.lineTo(wx, wy - s * 0.72); ctx.lineTo(wx + s * 0.8, wy - s * 0.25); ctx.closePath(); ctx.fill();
    } else if (/hagia|taj|dom|gardens|petra/.test(w)) {
      ctx.beginPath(); ctx.arc(wx, wy + s * 0.1, s * 0.58, Math.PI, 0); ctx.lineTo(wx + s * 0.58, wy + s * 0.58); ctx.lineTo(wx - s * 0.58, wy + s * 0.58); ctx.closePath(); ctx.fill();
    } else if (/wall|canal/.test(w)) {
      ctx.fillRect(wx - s * 0.75, wy - s * 0.1, s * 1.5, s * 0.65);
      ctx.fillRect(wx - s * 0.7, wy - s * 0.48, s * 0.35, s * 0.4);
      ctx.fillRect(wx + s * 0.35, wy - s * 0.48, s * 0.35, s * 0.4);
    } else {
      ctx.fillText(fallback, wx, wy + 0.5);
    }
  }
    /** Build 1.9: Living zoomed-in map — city sprawl, visible buildings/improvements, Planetary Shield Domes & Orbital Blockades. */
  /** Last-known positions of armies that have gone out of sight: faded, dashed, fading further with age. */
  drawSightings(ctx) {
    const st = this.state, reps = this.intel?.lastKnownArmies; if (!st || !reps) return;
    const tag = { small: 'S', moderate: 'M', large: 'L', massive: 'XL' };
    ctx.save(); ctx.setLineDash([3, 3]); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = '700 9px system-ui, sans-serif';
    for (const r of Object.values(reps)) {
      if (r.turn >= st.turn || this.isVisible(r.territoryId)) continue;
      const g = pointOf(r.territoryId); if (!g) continue; const p = this.toScreenFlat(g.x, g.y);
      if (p.x < -20 || p.x > this.CW + 20 || p.y < -20 || p.y > this.CH + 20) continue;
      const x = p.x + 10, y = p.y - 10;
      ctx.globalAlpha = Math.max(0.22, 0.7 - (st.turn - r.turn) * 0.04);
      ctx.fillStyle = 'rgba(70,78,88,.85)'; ctx.strokeStyle = '#d6dce2'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.arc(x, y, 9, 0, 7); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#eef1f4'; ctx.fillText(tag[r.strength] || '?', x, y + 0.5);
    }
    ctx.restore();
  }
  /** Route an order along the real march (roads, rivers, sea lanes); cached per turn. */
  routeOf(civId, from, to, stance, fleet) {
    const key = `${this.state.turn}|${civId}|${from}|${to}|${stance}|${fleet ? 1 : 0}`;
    this.routes ??= new Map();
    if (!this.routes.has(key)) {
      if (this.routes.size > 400) this.routes.clear();
      let p = null; try { p = fleet ? findFleetPath(this.state, civId, from, to) : findPath(this.state, civId, from, to, stance); } catch { p = null; }
      this.routes.set(key, p && p.length > 1 ? (p[0] === from ? p : [from, ...p]) : [from, to]);
    }
    return this.routes.get(key);
  }
  /** Movement arrows (CEO directive): blue for moves and defence, red for attacks and raids.
   *  Your standing orders (dashed), orders you are giving (solid), and enemy armies marching on your land (red, thin). */
  drawArrows(ctx) {
    const st = this.state; if (!st) return;
    const pid = st.playerCivilizationId; const arrows = [];
    const atWarWith = (o) => st.diplomacy[[pid, o].sort().join('|')]?.status === 'war';
    for (const a of Object.values(st.armies)) {
      if (!a.order?.targetId) continue;
      if (a.owner === pid) arrows.push({ army: a, from: a.territoryId, to: a.order.targetId, stance: a.order.stance, faint: true });
      else if (atWarWith(a.owner) && this.isVisible(a.territoryId)) {
        // enemy marches you can see: toward your land or from next to it
        const tgtMine = st.territories[a.order.targetId]?.owner === pid;
        const near = (TERR_ADJ.get(a.territoryId) || []).some(n => st.territories[n]?.owner === pid) || st.territories[a.territoryId]?.owner === pid;
        if (tgtMine || near) arrows.push({ army: a, from: a.territoryId, to: a.order.targetId, stance: 'attack', enemy: true });
      }
    }
    for (const o of this.pending) if (o.type === 'army_move' && st.armies[o.armyId]) arrows.push({ army: st.armies[o.armyId], from: st.armies[o.armyId].territoryId, to: o.targetId, stance: o.stance });
    if (this.preview) arrows.push(this.preview);
    for (const ar of arrows) {
      const fleet = ar.army && Object.keys(ar.army.units).length && Object.keys(ar.army.units).every(u => UNIT_BY_ID[u]?.naval);
      const path = ar.path || (ar.army ? this.routeOf(ar.army.owner, ar.from, ar.to, ar.stance, fleet) : [ar.from, ar.to]);
      const pts = followRoads(path, pointOf).map(g => this.toScreenFlat(g.x, g.y));   // marches follow the road paths
      if (pts.length < 2) continue;
      const red = ar.stance === 'attack' || ar.stance === 'raid';
      const col = red ? (ar.enemy ? 'rgba(235,60,50,.75)' : '#e0483c') : '#4d9bff';
      const w = ar.enemy ? 2.5 : 4;
      // smooth the route through midpoints
      const trace = () => { ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y); for (let i = 1; i < pts.length - 1; i++) { const m = { x: (pts[i].x + pts[i + 1].x) / 2, y: (pts[i].y + pts[i + 1].y) / 2 }; ctx.quadraticCurveTo(pts[i].x, pts[i].y, m.x, m.y); } ctx.lineTo(pts[pts.length - 1].x, pts[pts.length - 1].y); };
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.setLineDash(ar.faint ? [8, 6] : ar.enemy ? [4, 5] : []);
      ctx.strokeStyle = 'rgba(10,8,6,.55)'; ctx.lineWidth = w + 3; trace(); ctx.stroke();
      ctx.strokeStyle = col; ctx.lineWidth = w; trace(); ctx.stroke(); ctx.setLineDash([]);
      this.fxFlows.push({ pts, col: ar.enemy ? 'rgba(255,190,180,.9)' : red ? '#ffd2c8' : '#dcecff', w: Math.max(1.4, w * 0.45) });   // marching toward the target (0.35)
      const b = pts[pts.length - 1], a2 = pts[pts.length - 2];
      const ang = Math.atan2(b.y - a2.y, b.x - a2.x), L = ar.enemy ? 11 : 15;
      ctx.beginPath(); ctx.moveTo(b.x + 2 * Math.cos(ang), b.y + 2 * Math.sin(ang)); ctx.lineTo(b.x - L * Math.cos(ang - 0.5), b.y - L * Math.sin(ang - 0.5)); ctx.lineTo(b.x - L * Math.cos(ang + 0.5), b.y - L * Math.sin(ang + 0.5)); ctx.closePath();
      ctx.fillStyle = col; ctx.strokeStyle = 'rgba(10,8,6,.6)'; ctx.lineWidth = 1.5; ctx.fill(); ctx.stroke();
      if (ar.stance === 'raid' && !ar.enemy) { ctx.fillStyle = '#fff'; ctx.font = '700 9px system-ui'; ctx.textAlign = 'center'; ctx.fillText('RAID', (pts[0].x + b.x) / 2, (pts[0].y + b.y) / 2 - 6); }
    }
  }
}

const ERA_IDX = { ancient: 0, bronze: 1, iron: 2, medieval: 3, renaissance: 4, industrial: 5, world_wars: 5, modern: 6, future: 7 };
const TERR_ADJ = new Map(TERRITORIES.map(t => [t.id, t.adj || []]));
function hashStr(s) { let h = 0; for (let i = 0; i < String(s).length; i++) h = (h * 31 + String(s).charCodeAt(i)) | 0; return Math.abs(h); }
function hex(h) { if (h.startsWith('#')) return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; return null; }
function mix(a, b, t) {
  const A = hex(a) || parseColor(a), B = hex(b) || parseColor(b);
  if (!A || !B) return a;
  return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * t)).join(',')})`;
}
const colorCtx = typeof document !== 'undefined' ? document.createElement('canvas').getContext('2d') : null;
const colorCache = new Map();
function parseColor(c) {
  if (colorCache.has(c)) return colorCache.get(c);
  colorCtx.fillStyle = '#000'; colorCtx.fillStyle = c; const v = colorCtx.fillStyle;
  const out = hex(v) || (v.match(/\d+/g) || []).slice(0, 3).map(Number);
  colorCache.set(c, out); return out;
}
const SP = 4.2;
export { UNIT_BY_ID };

```

---

## FILE 09/11 — `src/ui/rank_badges.js`

```js
/**
 * Honor of Empires — Build 2.9 Military Rank Insignia & Rome: Total War Upgrade Badges
 *  - Commanders: 10 Ranks (1–5 Silver Stars -> 1–5 Gold Stars)
 *  - Units: 10 Advancements by Era & Culture (US Military Ranks starting from Private in Modern/Industrial/Future)
 *  - Weapon & Armor Upgrades: Rome: Total War–style Bronze / Silver / Gold Sword & Shield icons
 */

const UNIT_RANK_LADDERS = {
  us_modern: [
    'Private',
    'Private First Class',
    'Corporal',
    'Sergeant',
    'Staff Sergeant',
    'Sergeant First Class',
    'Master Sergeant',
    'First Sergeant',
    'Sergeant Major',
    'Command Sergeant Major',
  ],
  roman: [
    'Tiro',
    'Miles',
    'Immunis',
    'Tesserarius',
    'Optio',
    'Signifer',
    'Aquilifer',
    'Centurio',
    'Primus Pilus',
    'Praefectus Castrorum',
  ],
  greek: [
    'Neos',
    'Hoplites',
    'Enomotarches',
    'Pentekonter',
    'Lochagos',
    'Taxiarchos',
    'Chiliarchos',
    'Polemarchos',
    'Strategos',
    'Hegemon',
  ],
  east_asian: [
    'Ashigaru',
    'Kogashira',
    'Kumigashira',
    'Monogashira',
    'Samurai',
    'Hatamoto',
    'Bugyō',
    'Karō',
    'Taishō',
    "Shōgun's Guard",
  ],
  medieval: [
    'Levy',
    'Footman',
    'Yeoman',
    'Man-at-Arms',
    'Serjeant',
    'Squire',
    'Banneret',
    'Knight',
    'Paladin',
    "Marshal's Guard",
  ],
  renaissance: [
    'Recruit',
    'Fusilier',
    'Corporal',
    'Sergeant',
    'Colour Sergeant',
    'Grenadier',
    'Ensign',
    'Lieutenant',
    'Captain',
    'Old Guard',
  ],
  ancient: [
    'Tribesman',
    'Spearman',
    'Skirmisher',
    'Shieldbearer',
    'Raider',
    'Veteran',
    'Champion',
    "Chief's Guard",
    'Hero',
    'Immortal',
  ],
};

export function unitRankTitle(rank = 0, eraId = 'ancient', cultureId = '') {
  const r = Math.max(0, Math.min(9, Math.floor(rank || 0)));
  if (['industrial', 'modern', 'future'].includes(eraId)) return UNIT_RANK_LADDERS.us_modern[r];
  const c = String(cultureId || '').toLowerCase();
  if (eraId === 'iron' && (c.includes('italic') || c.includes('roman'))) return UNIT_RANK_LADDERS.roman[r];
  if ((eraId === 'bronze' || eraId === 'iron') && (c.includes('aegean') || c.includes('greek'))) return UNIT_RANK_LADDERS.greek[r];
  if (c.includes('japan') || c.includes('sinic') || c.includes('east_asia')) return UNIT_RANK_LADDERS.east_asian[r];
  if (eraId === 'renaissance') return UNIT_RANK_LADDERS.renaissance[r];
  if (eraId === 'medieval') return UNIT_RANK_LADDERS.medieval[r];
  return UNIT_RANK_LADDERS.ancient[r];
}

export function commanderRankFromGp(gp) {
  if (!gp) return 1;
  if (gp.commanderRank) return Math.max(1, Math.min(10, Math.floor(gp.commanderRank)));
  const xp = gp.xp || 0;
  return Math.max(1, Math.min(10, 1 + Math.floor(xp / 2)));
}

export function commanderRankTitle(rank = 1) {
  const r = Math.max(1, Math.min(10, Math.floor(rank || 1)));
  if (r <= 5) return `${r}-Star Silver General`;
  return `${r - 5}-Star Gold General`;
}

/** 10-Rank Commander Badge: 1–5 Silver Stars, then 1–5 Gold Stars */
export function commanderRankBadgeSvg(rank = 1) {
  const r = Math.max(1, Math.min(10, Math.floor(rank || 1)));
  const isGold = r > 5;
  const count = isGold ? r - 5 : r;
  const fill = isGold ? '#ffd447' : '#dde6f0';
  const stroke = isGold ? '#7a4d00' : '#4a5568';
  const bg = isGold ? '#5a1418' : '#1e293b';
  const border = isGold ? '#e5b842' : '#94a3b8';
  const w = 10 + count * 11;
  let stars = '';
  for (let i = 0; i < count; i++) {
    const cx = 10 + i * 11;
    stars += `<polygon points="${cx},3 ${cx + 1.5},6.5 ${cx + 5},6.8 ${cx + 2.3},9.1 ${cx + 3.1},12.6 ${cx},10.7 ${cx - 3.1},12.6 ${cx - 2.3},9.1 ${cx - 5},6.8 ${cx - 1.5},6.5" fill="${fill}" stroke="${stroke}" stroke-width="0.6"/>`;
  }
  return `<svg class="rank-svg cmd-rank" width="${w}" height="16" viewBox="0 0 ${w} 16" title="${commanderRankTitle(r)}" aria-label="${commanderRankTitle(r)}"><rect x="0.6" y="0.6" width="${w - 1.2}" height="14.8" rx="3" fill="${bg}" stroke="${border}" stroke-width="1"/>${stars}</svg>`;
}

/** 10-Rank Unit Chevron Insignia SVG (Private E-1 through Command Sergeant Major E-10) */
export function unitRankBadgeSvg(rank = 0, eraId = 'ancient', cultureId = '') {
  const r = Math.max(0, Math.min(9, Math.floor(rank || 0)));
  const title = unitRankTitle(r, eraId, cultureId);
  const chevCount = r === 0 ? 1 : r <= 2 ? r + 1 : 3;
  const rockers = r <= 2 ? 0 : Math.min(3, r - 2);
  const color = r >= 7 ? '#ffd447' : r >= 4 ? '#dbe4ee' : '#cd8b4a';
  const bg = r >= 7 ? '#3d1c12' : '#1b2230';
  let paths = '';
  for (let i = 0; i < chevCount; i++) {
    const y = 7.5 - i * 2.3;
    paths += `<polyline points="3,${y + 2.4} 9,${y} 15,${y + 2.4}" fill="none" stroke="${color}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>`;
  }
  for (let j = 0; j < rockers; j++) {
    const y = 10.5 + j * 2.0;
    paths += `<path d="M 3.5 ${y} Q 9 ${y + 2.2} 14.5 ${y}" fill="none" stroke="${color}" stroke-width="1.4" stroke-linecap="round"/>`;
  }
  if (r === 7) paths += `<polygon points="9,8.3 10.7,9.8 9,11.3 7.3,9.8" fill="${color}"/>`;
  if (r >= 8) paths += `<circle cx="9" cy="9.8" r="${r === 9 ? 1.9 : 1.4}" fill="${color}"/>`;
  return `<svg class="rank-svg unit-rank" width="18" height="18" viewBox="0 0 18 18" title="Rank ${r + 1}/10: ${title}" aria-label="${title}"><rect x="0.7" y="0.7" width="16.6" height="16.6" rx="3" fill="${bg}" stroke="${color}" stroke-width="0.9"/>${paths}</svg>`;
}

const TIER_PAL = {
  1: { name: 'Bronze', fill: '#cd7f32', hi: '#f1b271', stroke: '#59310c' },
  2: { name: 'Silver', fill: '#cfd8e3', hi: '#ffffff', stroke: '#4a5568' },
  3: { name: 'Gold',   fill: '#f5c542', hi: '#fff2a6', stroke: '#7a5200' },
};

/** Rome: Total War–style Bronze / Silver / Gold Sword (Weapon) & Shield (Armor) Upgrade Badges */
export function weaponArmorBadgesSvg(weaponTier = 0, armorTier = 0) {
  const wt = Math.max(0, Math.min(3, Math.floor(weaponTier || 0)));
  const at = Math.max(0, Math.min(3, Math.floor(armorTier || 0)));
  let out = '';
  if (wt > 0) {
    const p = TIER_PAL[wt];
    out += `<svg class="rank-svg eq-sword" width="16" height="16" viewBox="0 0 16 16" title="${p.name} Weapons (+${wt * 5}% Attack)" aria-label="${p.name} Weapons"><rect x="0.5" y="0.5" width="15" height="15" rx="2.5" fill="#181c24" stroke="${p.fill}" stroke-width="0.9"/><path d="M12.8 3.2 L6.2 9.8 L4.6 8.2 L11.2 1.6 Z" fill="${p.hi}" stroke="${p.stroke}" stroke-width="0.6"/><path d="M4.2 9.4 L6.6 11.8 M5.1 10.9 L3.1 12.9" stroke="${p.fill}" stroke-width="1.6" stroke-linecap="round"/></svg>`;
  }
  if (at > 0) {
    const p = TIER_PAL[at];
    out += `<svg class="rank-svg eq-shield" width="16" height="16" viewBox="0 0 16 16" title="${p.name} Armour (+${at * 5}% Defence)" aria-label="${p.name} Armour"><rect x="0.5" y="0.5" width="15" height="15" rx="2.5" fill="#181c24" stroke="${p.fill}" stroke-width="0.9"/><path d="M8 2.4 L12.6 4.1 V8.2 C12.6 10.9 10.6 12.8 8 13.8 C5.4 12.8 3.4 10.9 3.4 8.2 V4.1 Z" fill="${p.fill}" stroke="${p.stroke}" stroke-width="0.8"/><path d="M8 3.5 L11.3 4.8 V8.1 C11.3 10.1 9.8 11.6 8 12.5 Z" fill="${p.hi}" opacity="0.45"/></svg>`;
  }
  return out;
}

```

---

## FILE 10/11 — `src/ui/review-mode.js`

```js
(() => {
  const enabled = document.documentElement?.dataset?.hoeReviewBuild === 'true'
    || new URLSearchParams(location.search).get('review') === '1';
  if (!enabled) return;
  window.__HOE_REVIEW_MODE__ = true;
  document.documentElement.classList.add('hoe-review-mode');
  try { Object.defineProperty(window, 'AudioContext', { configurable: true, writable: true, value: undefined }); } catch { try { window.AudioContext = undefined; } catch {} }
  try { Object.defineProperty(window, 'webkitAudioContext', { configurable: true, writable: true, value: undefined }); } catch { try { window.webkitAudioContext = undefined; } catch {} }
  if (window.HTMLMediaElement) {
    HTMLMediaElement.prototype.play = function () { return Promise.resolve(); };
    HTMLMediaElement.prototype.pause = function () {};
  }
  function labelFor(el, kind) {
    const alt = el.getAttribute('alt') || el.getAttribute('aria-label') || el.getAttribute('title') || el.getAttribute('class') || el.getAttribute('id');
    const source = el.getAttribute('src') || el.getAttribute('poster') || el.querySelector?.('img')?.getAttribute('src') || '';
    const file = source.split(/[?#]/)[0].split('/').pop()?.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ');
    return String(alt || file || (kind === 'VIDEO' ? 'CINEMATIC / ANIMATION' : 'VISUAL ASSET')).trim().slice(0, 64);
  }
  function placeholder(el, kind) {
    if (!el?.parentNode || el.classList?.contains('hoe-review-placeholder')) return;
    const rect = el.getBoundingClientRect();
    const style = getComputedStyle(el);
    const label = labelFor(el, kind);
    const box = document.createElement('div');
    box.className = 'hoe-review-placeholder';
    box.dataset.assetKind = kind.toLowerCase();
    box.textContent = kind === 'VECTOR ART' ? ((rect.width >= 80 || rect.height >= 80) ? '[VECTOR ART: ' + label + ']' : '[VEC]') : '[' + kind + ' PLACEHOLDER: ' + label + ']';
    box.title = kind + ' placeholder: ' + label;
    box.setAttribute('role', 'img');
    box.setAttribute('aria-label', kind + ' placeholder: ' + label);
    const width = rect.width || Number(el.getAttribute('width')) || 0;
    const height = rect.height || Number(el.getAttribute('height')) || 0;
    if (style.width && style.width !== 'auto' && style.width !== '0px') box.style.width = style.width;
    else if (width > 0) box.style.width = Math.min(width, 1000) + 'px';
    else box.style.width = '100%';
    if (style.height && style.height !== 'auto' && style.height !== '0px') box.style.height = style.height;
    else if (height > 0) box.style.height = height + 'px';
    else if (rect.height > 0) box.style.height = rect.height + 'px';
    box.style.minHeight = rect.height < 28 ? '34px' : '52px';
    if (el.className && typeof el.className === 'string') box.dataset.originalClass = el.className.slice(0, 120);
    el.replaceWith(box);
  }
  function scan(root) {
    if (!root || (root.nodeType !== 1 && root.nodeType !== 9)) return;
    if (root.matches?.('svg[width="0"][height="0"]')) return; // retain the hidden symbol definitions
    if (root.matches?.('picture')) placeholder(root, 'IMAGE');
    else if (root.matches?.('video')) placeholder(root, 'VIDEO');
    else if (root.matches?.('img')) placeholder(root, 'IMAGE');
    else if (root.matches?.('svg:not([width="0"][height="0"])')) placeholder(root, 'VECTOR ART');
    root.querySelectorAll?.('picture, video, img, svg:not([width="0"][height="0"])').forEach(el => {
      if (el.isConnected) placeholder(el, el.matches('video') ? 'VIDEO' : el.matches('svg') ? 'VECTOR ART' : 'IMAGE');
    });
    root.querySelectorAll?.('audio').forEach(el => el.remove());
  }
  const contextPrototype = window.CanvasRenderingContext2D?.prototype;
  if (contextPrototype && !contextPrototype.__hoeReviewPatched) {
    const nativeDrawImage = contextPrototype.drawImage;
    contextPrototype.drawImage = function (source, ...args) {
      if (source instanceof HTMLImageElement || source instanceof HTMLVideoElement
        || (typeof ImageBitmap !== 'undefined' && source instanceof ImageBitmap)
        || (typeof SVGImageElement !== 'undefined' && source instanceof SVGImageElement)) return;
      return nativeDrawImage.call(this, source, ...args);
    };
    Object.defineProperty(contextPrototype, '__hoeReviewPatched', { value: true });
  }
  scan(document);
  const observer = new MutationObserver(records => {
    for (const record of records) {
      if (record.type === 'childList') record.addedNodes.forEach(node => scan(node));
      else if (record.type === 'attributes' && record.target.matches?.('img, video, picture')) {
        placeholder(record.target, record.target.matches('video') ? 'VIDEO' : 'IMAGE');
      }
    }
  });
  observer.observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['src', 'poster'] });
  const banner = document.createElement('div');
  banner.id = 'hoe-review-mode-banner';
  banner.textContent = 'REVIEW BUILD · ART / AUDIO OFF';
  const mountBanner = () => { if (!banner.isConnected && document.body) document.body.appendChild(banner); };
  mountBanner();
  document.addEventListener('DOMContentLoaded', mountBanner, { once: true });
})();
```

---

## FILE 11/11 — `src/ui/sfx.js`

```js
/**
 * Honor of Empires — Build 2.7 Procedural Era-Specific WebAudio SFX Engine
 * Zero external audio file bloat; instant offline playback in browser & Android WebView.
 * * Includes:
 *  - Era-specific automated battle soundscapes (swords, shields, arrows, muskets, cannons,
 *    machine guns, artillery, jets, missiles, lasers & plasma).
 *  - Crisp tactile UI button clicks.
 *  - Era- & branch-specific troop recruitment sounds (marching boots, sword draw,
 *    rifle bolt, ship bell, turbine spool, plasma charge).
 *  - Construction hammer, scholar research chime, gold coin clink, wax-seal decree,
 *    tactical march drum, brass turn bell, war horn, orbital strike, and triumph fanfare.
 */

let _ac = null;
let _noiseBuf = null;

function getCtx() {
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (!_ac) _ac = new AC();
    if (_ac.state === 'suspended') _ac.resume().catch(() => {});
    return _ac;
  } catch {
    return null;
  }
}

function noiseBuffer(ac) {
  if (_noiseBuf && _noiseBuf.sampleRate === ac.sampleRate) return _noiseBuf;
  const len = Math.floor(ac.sampleRate * 1.5);
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  _noiseBuf = buf;
  return buf;
}

function tone(ac, { type = 'triangle', f0 = 440, f1 = null, t = 0, dur = 0.1, gain = 0.08, attack = 0.005 }) {
  const now = ac.currentTime + t;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(Math.max(20, f0), now);
  if (f1 != null) osc.frequency.exponentialRampToValueAtTime(Math.max(20, f1), now + dur);
  g.gain.setValueAtTime(0.0001, now);
  g.gain.linearRampToValueAtTime(gain, now + Math.min(attack, dur * 0.4));
  g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
  osc.connect(g);
  g.connect(ac.destination);
  osc.start(now);
  osc.stop(now + dur + 0.02);
}

function noiseBurst(ac, { t = 0, dur = 0.08, gain = 0.1, filter = 'bandpass', freq = 1800, freqEnd = null, q = 2.0 }) {
  const now = ac.currentTime + t;
  const src = ac.createBufferSource();
  src.buffer = noiseBuffer(ac);
  const flt = ac.createBiquadFilter();
  flt.type = filter;
  flt.frequency.setValueAtTime(Math.max(40, freq), now);
  if (freqEnd != null) flt.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + dur);
  flt.Q.value = q;
  const g = ac.createGain();
  g.gain.setValueAtTime(gain, now);
  g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
  src.connect(flt);
  flt.connect(g);
  g.connect(ac.destination);
  src.start(now, Math.random() * 0.4, dur + 0.02);
}

/** Metallic sword/spear clash burst */
function swordClash(ac, t, pitch = 1.0, vol = 0.09) {
  noiseBurst(ac, { t, dur: 0.06, gain: vol, filter: 'bandpass', freq: 3400 * pitch, freqEnd: 1900 * pitch, q: 7 });
  tone(ac, { type: 'triangle', f0: 2650 * pitch, f1: 2100 * pitch, t, dur: 0.14, gain: vol * 0.55, attack: 0.002 });
  tone(ac, { type: 'sine', f0: 4120 * pitch, f1: 3500 * pitch, t: t + 0.004, dur: 0.11, gain: vol * 0.35, attack: 0.002 });
}

/** Deep cannon / artillery explosion */
function cannonBoom(ac, t, vol = 0.16) {
  tone(ac, { type: 'sine', f0: 115, f1: 32, t, dur: 0.42, gain: vol, attack: 0.004 });
  noiseBurst(ac, { t, dur: 0.52, gain: vol * 0.9, filter: 'lowpass', freq: 720, freqEnd: 110, q: 0.8 });
}

/** Crisp tactile UI button click */
export function playClick() {
  const ac = getCtx(); if (!ac) return;
  const jitter = 0.94 + Math.random() * 0.12;
  tone(ac, { type: 'triangle', f0: 1650 * jitter, f1: 520 * jitter, t: 0, dur: 0.022, gain: 0.045, attack: 0.001 });
  noiseBurst(ac, { t: 0, dur: 0.014, gain: 0.025, filter: 'highpass', freq: 2400, q: 1.0 });
}

/** Era-specific automated battle soundscape */
export function playBattleSfx(eraId = 'ancient') {
  const ac = getCtx(); if (!ac) return;
  if (eraId === 'ancient') {
    // Wooden shields, spear impacts, war horn
    tone(ac, { type: 'sawtooth', f0: 138, f1: 118, t: 0.02, dur: 0.45, gain: 0.06, attack: 0.06 });
    [0.05, 0.22, 0.38, 0.56].forEach((dt, i) => {
      tone(ac, { type: 'sine', f0: 145 - i * 10, f1: 55, t: dt, dur: 0.09, gain: 0.11, attack: 0.003 });
      noiseBurst(ac, { t: dt, dur: 0.06, gain: 0.08, filter: 'bandpass', freq: 950, q: 1.5 });
    });
  } else if (eraId === 'bronze') {
    // Bronze sword/spear clashing + chariot rumble
    noiseBurst(ac, { t: 0, dur: 0.5, gain: 0.05, filter: 'lowpass', freq: 260, q: 1 });
    swordClash(ac, 0.04, 0.85, 0.09);
    swordClash(ac, 0.21, 1.02, 0.1);
    swordClash(ac, 0.39, 0.92, 0.085);
    tone(ac, { type: 'sawtooth', f0: 165, f1: 145, t: 0.48, dur: 0.35, gain: 0.055, attack: 0.05 });
  } else if (eraId === 'iron') {
    // Steel legionary swords clashing + heavy shield slam + horn
    swordClash(ac, 0.03, 1.05, 0.1);
    swordClash(ac, 0.16, 1.22, 0.095);
    tone(ac, { type: 'sine', f0: 130, f1: 48, t: 0.24, dur: 0.11, gain: 0.12, attack: 0.003 });
    swordClash(ac, 0.33, 0.95, 0.105);
    swordClash(ac, 0.49, 1.15, 0.09);
    tone(ac, { type: 'sawtooth', f0: 196, f1: 185, t: 0.52, dur: 0.38, gain: 0.05, attack: 0.04 });
  } else if (eraId === 'medieval') {
    // Arrow volley whooshes + heavy broadsword steel clangs
    noiseBurst(ac, { t: 0.0, dur: 0.22, gain: 0.07, filter: 'bandpass', freq: 2800, freqEnd: 900, q: 3 });
    noiseBurst(ac, { t: 0.08, dur: 0.2, gain: 0.06, filter: 'bandpass', freq: 3100, freqEnd: 1000, q: 3 });
    swordClash(ac, 0.24, 0.9, 0.11);
    swordClash(ac, 0.40, 1.12, 0.10);
    swordClash(ac, 0.58, 0.84, 0.11);
  } else if (eraId === 'renaissance') {
    // Black-powder musket crackle volley + booming field cannons
    [0.02, 0.06, 0.11, 0.15, 0.21].forEach(dt => {
      noiseBurst(ac, { t: dt, dur: 0.055, gain: 0.095, filter: 'bandpass', freq: 1850, freqEnd: 650, q: 1.2 });
    });
    cannonBoom(ac, 0.28, 0.16);
    cannonBoom(ac, 0.56, 0.14);
  } else if (eraId === 'industrial') {
    // Rapid machine-gun chatter + incoming artillery whistle & explosion
    for (let i = 0; i < 8; i++) {
      noiseBurst(ac, { t: 0.02 + i * 0.065, dur: 0.032, gain: 0.085, filter: 'bandpass', freq: 1600, freqEnd: 500, q: 1.6 });
    }
    tone(ac, { type: 'sine', f0: 1450, f1: 380, t: 0.28, dur: 0.28, gain: 0.035, attack: 0.02 });
    cannonBoom(ac, 0.55, 0.17);
  } else if (eraId === 'modern') {
    // Assault rifle burst + jet fighter flyby + precision missile hit
    for (let i = 0; i < 5; i++) {
      noiseBurst(ac, { t: 0.02 + i * 0.055, dur: 0.025, gain: 0.085, filter: 'highpass', freq: 1300, q: 1.1 });
    }
    noiseBurst(ac, { t: 0.16, dur: 0.55, gain: 0.075, filter: 'bandpass', freq: 1900, freqEnd: 340, q: 2.2 });
    cannonBoom(ac, 0.52, 0.15);
  } else {
    // Future: Sci-fi laser & plasma bolts + deep orbital plasma/shield resonance
    [0.02, 0.13, 0.25, 0.37, 0.49].forEach((dt, i) => {
      tone(ac, { type: 'sawtooth', f0: 2300 - i * 160, f1: 240, t: dt, dur: 0.11, gain: 0.075, attack: 0.002 });
      tone(ac, { type: 'sine', f0: 1150, f1: 160, t: dt + 0.01, dur: 0.1, gain: 0.05, attack: 0.002 });
    });
    tone(ac, { type: 'sine', f0: 180, f1: 58, t: 0.55, dur: 0.36, gain: 0.14, attack: 0.01 });
    noiseBurst(ac, { t: 0.55, dur: 0.32, gain: 0.09, filter: 'bandpass', freq: 900, freqEnd: 220, q: 1.8 });
  }
}

/** Unique troop recruitment sound (adapts to branch & era!) */
export function playRecruitSfx(eraId = 'ancient', unitDef = null) {
  const ac = getCtx(); if (!ac) return;
  if (unitDef?.naval) {
    // Naval: brass ship bell clang + water splash
    tone(ac, { type: 'sine', f0: 980, f1: 970, t: 0, dur: 0.35, gain: 0.09, attack: 0.002 });
    tone(ac, { type: 'sine', f0: 1960, f1: 1940, t: 0.01, dur: 0.25, gain: 0.045, attack: 0.002 });
    noiseBurst(ac, { t: 0.12, dur: 0.22, gain: 0.05, filter: 'lowpass', freq: 900, freqEnd: 350, q: 1 });
    return;
  }
  if (unitDef?.air) {
    // Air / Drone: turbine / prop spool-up
    tone(ac, { type: 'sawtooth', f0: 180, f1: 680, t: 0, dur: 0.34, gain: 0.055, attack: 0.03 });
    noiseBurst(ac, { t: 0.02, dur: 0.34, gain: 0.05, filter: 'bandpass', freq: 700, freqEnd: 2200, q: 2.5 });
    return;
  }
  // Marching boots cadence (3 crisp soldier footfalls)
  [0.0, 0.11, 0.22].forEach((dt, i) => {
    tone(ac, { type: 'sine', f0: 115, f1: 48, t: dt, dur: 0.065, gain: 0.095 - i * 0.01, attack: 0.003 });
    noiseBurst(ac, { t: dt, dur: 0.035, gain: 0.045, filter: 'lowpass', freq: 520, q: 1 });
  });
  // Era-specific weapon-ready flourish
  if (eraId === 'future') {
    tone(ac, { type: 'sine', f0: 420, f1: 1480, t: 0.26, dur: 0.16, gain: 0.065, attack: 0.01 });
  } else if (eraId === 'industrial' || eraId === 'modern') {
    // Rifle bolt-action rack click-clack
    noiseBurst(ac, { t: 0.26, dur: 0.028, gain: 0.08, filter: 'highpass', freq: 2600, q: 2 });
    noiseBurst(ac, { t: 0.32, dur: 0.032, gain: 0.09, filter: 'bandpass', freq: 3100, q: 4 });
  } else if (eraId === 'medieval' || eraId === 'renaissance') {
    // Crisp steel sword draw
    swordClash(ac, 0.26, 1.25, 0.075);
  } else {
    // Ancient/Bronze/Iron: shield-and-spear ready thump
    tone(ac, { type: 'triangle', f0: 210, f1: 95, t: 0.27, dur: 0.09, gain: 0.08, attack: 0.003 });
  }
}

/** Construction hammer-on-stone / timber thuds */
export function playBuildSfx() {
  const ac = getCtx(); if (!ac) return;
  [0.0, 0.13, 0.25].forEach((dt, i) => {
    tone(ac, { type: 'triangle', f0: 260 + i * 25, f1: 90, t: dt, dur: 0.06, gain: 0.09, attack: 0.002 });
    noiseBurst(ac, { t: dt, dur: 0.045, gain: 0.07, filter: 'bandpass', freq: 1400, q: 2 });
  });
}

/** Research selected / tech chime */
export function playResearchSfx() {
  const ac = getCtx(); if (!ac) return;
  [523.25, 659.25, 783.99].forEach((f, i) => {
    tone(ac, { type: 'sine', f0: f, t: i * 0.075, dur: 0.26, gain: 0.065, attack: 0.006 });
  });
}

/** Gold / market purchase double coin-clink */
export function playCoinSfx() {
  const ac = getCtx(); if (!ac) return;
  tone(ac, { type: 'sine', f0: 2960, f1: 2920, t: 0, dur: 0.16, gain: 0.065, attack: 0.002 });
  tone(ac, { type: 'sine', f0: 4180, f1: 4120, t: 0.06, dur: 0.18, gain: 0.06, attack: 0.002 });
}

/** Law / government / decree wax-seal stamp */
export function playDecreeSfx() {
  const ac = getCtx(); if (!ac) return;
  tone(ac, { type: 'sine', f0: 150, f1: 58, t: 0, dur: 0.12, gain: 0.11, attack: 0.004 });
  noiseBurst(ac, { t: 0.01, dur: 0.09, gain: 0.05, filter: 'bandpass', freq: 900, q: 1.5 });
}

/** Army march / tactical pin drumbeat */
export function playMarchSfx() {
  const ac = getCtx(); if (!ac) return;
  tone(ac, { type: 'sine', f0: 135, f1: 68, t: 0, dur: 0.07, gain: 0.09, attack: 0.003 });
  tone(ac, { type: 'sine', f0: 165, f1: 75, t: 0.09, dur: 0.09, gain: 0.1, attack: 0.003 });
}

/** End Turn resonant brass chime */
export function playTurnSfx() {
  const ac = getCtx(); if (!ac) return;
  tone(ac, { type: 'triangle', f0: 392, f1: 388, t: 0, dur: 0.34, gain: 0.075, attack: 0.008 });
  tone(ac, { type: 'sine', f0: 784, f1: 776, t: 0.01, dur: 0.28, gain: 0.035, attack: 0.008 });
}

/** Unified SFX dispatcher used by GameUI.playCue() */
export function dispatchSfx(tier = 'tap', eraId = 'ancient', extra = null) {
  switch (tier) {
    case 'click': return playClick();
    case 'battle': return playBattleSfx(eraId);
    case 'recruit': return playRecruitSfx(eraId, extra);
    case 'build': return playBuildSfx();
    case 'research': return playResearchSfx();
    case 'coin': return playCoinSfx();
    case 'decree': return playDecreeSfx();
    case 'march': return playMarchSfx();
    case 'turn': return playTurnSfx();
    case 'war': {
      const ac = getCtx(); if (!ac) return;
      tone(ac, { type: 'sawtooth', f0: 118, f1: 74, t: 0, dur: 0.62, gain: 0.13, attack: 0.04 });
      tone(ac, { type: 'sawtooth', f0: 177, f1: 110, t: 0.04, dur: 0.56, gain: 0.07, attack: 0.05 });
      return;
    }
    case 'orbital': {
      const ac = getCtx(); if (!ac) return;
      tone(ac, { type: 'sawtooth', f0: 760, f1: 88, t: 0, dur: 0.5, gain: 0.12, attack: 0.008 });
      cannonBoom(ac, 0.18, 0.15);
      return;
    }
    case 'triumph': {
      const ac = getCtx(); if (!ac) return;
      [330, 440, 554.37, 659.25].forEach((f, i) => {
        tone(ac, { type: 'triangle', f0: f, t: i * 0.1, dur: 0.38, gain: 0.09, attack: 0.01 });
      });
      return;
    }
    default:
      return playClick();
  }
}

```

---
