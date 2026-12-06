/** Music (Build 4.1): the title theme on the menu, and peace/war playlists for each era in the campaign.
 *  Two players crossfade through one WebAudio gain each, so volume also holds on iOS/Android WebView.
 *  Build 4.1 fixes:
 *   - Reliable mobile/Android WebView unlock (pointerdown/touchend/click/keydown) with retry if blocked
 *   - Explicit AudioContext.resume() before playback on background resume (visibilitychange / Capacitor appStateChange)
 *   - Monotonic playToken to prevent crossfade collisions on rapid mood/era changes
 *   - Automatic error recovery so a failed decode never leaves the game silent
 *   - Four musical periods, 24 rotating peace/war tracks and title theme; full original recordings retained in source */
const DIR = 'src/audio/';
export const MENU_TRACK = { file: 'menu_valkyries.webm', title: 'Ride of the Valkyries', by: 'Wagner · Ulm Philharmonic', level: 0.7 };

const T = (file, title, by = 'Kevin MacLeod') => ({ file: 'music/' + file + '.webm', title, by }) // Opus 40 kbps in WebM (Android WebView, Chrome, Firefox, Edge, Safari 15+);

/** CEO-approved four-period soundtrack: 24 campaign tracks plus title theme. */
export const MUSIC_PERIODS = Object.freeze({
  civilization: {
    peace: [T('ancient_peace_that_zen_moment','That Zen Moment'), T('bronze_peace_desert_city','Desert City'), T('iron_peace_moorland','Moorland')],
    war: [T('ancient_war_rites','Rites'), T('bronze_war_celtic_impulse','Celtic Impulse'), T('iron_war_five_armies','Five Armies')]
  },
  kingdoms: {
    peace: [T('medieval_peace_the_britons','The Britons'), T('renaissance_peace_suonatore_di_liuto','Suonatore di Liuto'), T('renaissance_peace_angevin','Angevin')],
    war: [T('medieval_war_crusade','Crusade'), T('renaissance_war_prelude_and_action','Prelude and Action'), T('renaissance_war_machinations','Machinations')]
  },
  industry: {
    peace: [T('industrial_peace_meditation_impromptu_03','Meditation Impromptu 03'), T('industrial_peace_danse_morialta','Danse Morialta'), T('industrial_peace_frost_waltz','Frost Waltz')],
    war: [T('industrial_war_the_escalation','The Escalation'), T('industrial_war_industrial_revolution','Industrial Revolution'), T('alternate_alt_black_vortex','Black Vortex')]
  },
  tomorrow: {
    peace: [T('modern_peace_dreams_become_real','Dreams Become Real'), T('futuristic_peace_mesmerizing_galaxy_loop','Mesmerizing Galaxy Loop'), T('futuristic_peace_floating_cities','Floating Cities')],
    war: [T('modern_war_controlled_chaos','Controlled Chaos'), T('futuristic_war_future_gladiator','Future Gladiator'), T('futuristic_war_the_complex','The Complex')]
  }
});
export const ERA_MUSIC_PERIOD = Object.freeze({
  ancient:'civilization', bronze:'civilization', iron:'civilization',
  medieval:'kingdoms', renaissance:'kingdoms', industrial:'industry', world_wars:'industry',
  modern:'tomorrow', future:'tomorrow'
});
export function musicPeriod(eraId) { return ERA_MUSIC_PERIOD[eraId] || 'civilization'; }
// Retain the era-indexed public interface for any existing consumers.
export const PLAYLISTS = Object.freeze(Object.fromEntries(Object.entries(ERA_MUSIC_PERIOD).map(([era,period])=>[era,MUSIC_PERIODS[period]])));
export const SOUNDTRACK_FILES = Object.freeze([MENU_TRACK.file,...Object.values(MUSIC_PERIODS).flatMap(p=>[...p.peace,...p.war].map(t=>t.file))]);

/** Choose a randomized rotation without repeating either of the last two tracks. */
export function pickMusicTrack(list, history=[], random=Math.random) {
  if (!list.length) return null;
  if (list.length===1) return list[0];
  let pool=list.filter(t=>!history.slice(-2).includes(t.file));
  if(!pool.length) pool=list.filter(t=>t.file!==history.at(-1));
  if(!pool.length) pool=list;
  return pool[Math.floor(random()*pool.length)];
}

/** The slider's top stays well under full level: music sits beneath the game, it does not lead it. */
const CEIL = 0.55, FADE = 2.2, QUIET_BREATH_MS = 350;
let ctx = null, prefs = { music: true, musicVol: 25 };
const decks = [];         // two { el, gain } players for crossfades
let live = -1;            // index of the deck now sounding
let want = null;          // { key, list, extra?, loop? } the scene we should be playing
let current = null;       // track now playing
const recent = new Map(); // key -> array of last 3 played track files
let unlocked = false;
let playToken = 0;        // monotonic counter guarding async play() & fade timers
let breathTimer = null;
let bgPaused = false;

let cinematicDuck = false;
const level = () => !prefs.music ? 0 : Math.max(0, Math.min(100, prefs.musicVol ?? 25)) / 100 * CEIL * (cinematicDuck ? .35 : 1);

function ensureCtx() {
  if (!ctx && typeof window !== 'undefined') {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) ctx = new AC();
  }
  if (ctx?.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

function deck(i) {
  if (decks[i]) return decks[i];
  const el = new Audio();
  el.preload = 'auto';
  el.playsInline = true;
  let gain = null;
  try {
    const ac = ensureCtx();
    if (ac) {
      gain = ac.createGain();
      gain.gain.value = 0;
      ac.createMediaElementSource(el).connect(gain);
      gain.connect(ac.destination);
    } else {
      el.volume = 0;
    }
  } catch { el.volume = 0; }
  el.addEventListener('ended', () => {
    if (live !== i || !want || want.loop) return;
    clearTimeout(breathTimer);
    const tok = playToken;
    breathTimer = setTimeout(() => { if (tok === playToken && want && !bgPaused) next(); }, QUIET_BREATH_MS);
  });
  el.addEventListener('error', () => {
    if (live !== i || !want) return;
    clearTimeout(breathTimer);
    const tok = playToken;
    breathTimer = setTimeout(() => { if (tok === playToken && want && !bgPaused) next(); }, 1500);
  });
  return decks[i] = { el, gain };
}

function ramp(d, to, secs) {
  if (!d) return;
  if (d.gain && ctx) {
    const g = d.gain.gain, t = ctx.currentTime;
    g.cancelScheduledValues(t);
    g.setValueAtTime(g.value, t);
    g.linearRampToValueAtTime(to, t + Math.max(0.05, secs));
    return;
  }
  const from = d.el.volume, t0 = performance.now(), dur = Math.max(50, secs * 1000);
  const step = () => {
    const k = Math.min(1, (performance.now() - t0) / dur);
    d.el.volume = Math.max(0, Math.min(1, from + (to - from) * k));
    if (k < 1) requestAnimationFrame(step);
  };
  step();
}

function pick(scene) { return pickMusicTrack(scene.list || [], recent.get(scene.key) || []); }

/** Start a track on the idle deck and crossfade to it. */
function play(track) {
  if (!track || !level() || document.hidden || bgPaused || !unlocked) return;
  clearTimeout(breathTimer);
  ensureCtx();
  const tok = ++playToken;
  const fromIdx = live;
  const from = fromIdx >= 0 ? decks[fromIdx] : null;
  const toIdx = fromIdx === 0 ? 1 : 0;
  const to = deck(toIdx);

  current = track;
  if (want) {
    const hist = recent.get(want.key) || [];
    hist.push(track.file);
    while (hist.length > 3) hist.shift();
    recent.set(want.key, hist);
  }

  to.el.loop = !!want?.loop;
  to.el.src = DIR + track.file;
  try { to.el.currentTime = 0; } catch {}
  const target = level() * (track.level ?? 1);
  if (to.gain && ctx) { to.gain.gain.cancelScheduledValues(ctx.currentTime); to.gain.gain.setValueAtTime(0, ctx.currentTime); }
  else to.el.volume = 0;

  to.el.play().then(() => {
    if (tok !== playToken) { to.el.pause(); return; }
    live = toIdx;
    ramp(to, target, from ? FADE : 2.2);
    if (from && from !== to) {
      ramp(from, 0, FADE);
      const oldEl = from.el;
      setTimeout(() => { if (live !== fromIdx) oldEl.pause(); }, FADE * 1000 + 120);
    }
  }).catch(() => {
    // Still blocked by browser autoplay policy: keep unlock listeners armed for next tap
    if (tok === playToken) { unlocked = false; armUnlock(); }
  });
}

function next() { if (want) play(pick(want)); }

/** Scene changes: the menu theme, or an era's peace or war playlist. Re-asking for the same scene does nothing. */
export function menuMusic() { setScene({ key: 'menu', list: [MENU_TRACK], extra: [], loop: true }); }
export function eraMusic(eraId, atWar) {
  const period = musicPeriod(eraId);
  const mood = atWar ? 'war' : 'peace';
  setScene({ key: `${period}:${mood}`, list: MUSIC_PERIODS[period][mood], loop: false });
}
function setScene(scene) {
  if (want?.key === scene.key) return;
  want = scene;
  next();
}
export function stopMusic(secs = 1.5) {
  clearTimeout(breathTimer);
  want = null; ++playToken;
  if (live < 0) return;
  const d = decks[live]; ramp(d, 0, secs);
  setTimeout(() => { if (!want) d.el.pause(); }, secs * 1000 + 120);
}
/** Settings changed: follow the switch and the slider at once. */
export function applyMusicPrefs(p) {
  prefs = p;
  if (!level()) {
    clearTimeout(breathTimer);
    if (live >= 0) { const d = decks[live]; ramp(d, 0, 0.3); setTimeout(() => { if (!level()) d.el.pause(); }, 380); }
    return;
  }
  if (live >= 0 && !decks[live].el.paused) { ensureCtx(); ramp(decks[live], level() * (current?.level ?? 1), 0.25); }
  else if (want) next();
}
export const nowPlaying = () => current;

/** Pause/resume helper used by visibilitychange, pagehide/pageshow, and Capacitor App.appStateChange. */
export function setMusicBackgrounded(hidden) {
  bgPaused = !!hidden;
  if (bgPaused) {
    clearTimeout(breathTimer);
    if (live >= 0) {
      const d = decks[live], el = d.el;
      ramp(d, 0, 0.25);
      setTimeout(() => { if (bgPaused || document.hidden) el.pause(); }, 300);
    }
  } else if (want && level() > 0 && unlocked) {
    ensureCtx();
    if (live >= 0 && decks[live]?.el?.src) {
      const d = decks[live];
      d.el.play().then(() => ramp(d, level() * (current?.level ?? 1), 0.9)).catch(() => next());
    } else {
      next();
    }
  }
}

const UNLOCK_EVENTS = ['pointerdown', 'touchend', 'click', 'keydown'];
const unlock = () => {
  unlocked = true;
  ensureCtx();
  UNLOCK_EVENTS.forEach(k => document.removeEventListener(k, unlock, true));
  if (want && (live < 0 || decks[live].el.paused)) next();
};
function armUnlock() {
  if (typeof document === 'undefined') return;
  UNLOCK_EVENTS.forEach(k => document.addEventListener(k, unlock, { capture: true, passive: true }));
}

if (typeof document !== 'undefined') {
  armUnlock();
  document.addEventListener('visibilitychange', () => setMusicBackgrounded(document.hidden));
  window.addEventListener('pagehide', () => setMusicBackgrounded(true));
  window.addEventListener('pageshow', () => { if (!document.hidden) setMusicBackgrounded(false); });
}

/** Keep the same soundtrack and settings, temporarily lower only the active music deck. */
export function setCinematicMusicDuck(active) {
  if(cinematicDuck===!!active)return;
  cinematicDuck=!!active;
  if(live>=0 && decks[live] && !decks[live].el.paused) ramp(decks[live],level()*(current?.level??1),active ? .25 : .65);
}
