/** Music (Build 4.1): the title theme on the menu, and peace/war playlists for each era in the campaign.
 *  Two players crossfade through one WebAudio gain each, so volume also holds on iOS/Android WebView.
 *  Build 4.1 fixes:
 *   - Reliable mobile/Android WebView unlock (pointerdown/touchend/click/keydown) with retry if blocked
 *   - Explicit AudioContext.resume() before playback on background resume (visibilitychange / Capacitor appStateChange)
 *   - Monotonic playToken to prevent crossfade collisions on rapid mood/era changes
 *   - Automatic error recovery so a failed decode never leaves the game silent
 *   - Extended era-compatible pools + 3-track history memory + gentle quiet breath so long eras stay rich and varied */
const DIR = 'src/audio/';
export const MENU_TRACK = { file: 'menu_valkyries.webm', title: 'Ride of the Valkyries', by: 'Wagner · Ulm Philharmonic', level: 0.7 };

const T = (file, title, by = 'Kevin MacLeod') => ({ file: 'music/' + file + '.webm', title, by }) // Opus 40 kbps in WebM (Android WebView, Chrome, Firefox, Edge, Safari 15+);

/** Signature peace and war playlists by era. */
export const PLAYLISTS = {
  ancient: {
    peace: [T('ancient_peace_that_zen_moment', 'That Zen Moment'), T('ancient_peace_gymnopedie_no_1', 'Gymnopédie No. 1', 'Kevin MacLeod (Satie)'), T('ancient_peace_morning', 'Morning'), T('ancient_peace_ancient_rite', 'Ancient Rite'), T('ancient_peace_temple_of_the_manes', 'Temple of the Manes')],
    war: [T('ancient_war_rites', 'Rites'), T('ancient_war_stormfront', 'Stormfront'), T('ancient_war_drums_of_the_deep', 'Drums of the Deep'), T('ancient_war_firesong', 'Firesong')],
  },
  bronze: {
    peace: [T('bronze_peace_meditation_impromptu_01', 'Meditation Impromptu 01'), T('bronze_peace_sovereign', 'Sovereign'), T('bronze_peace_evening', 'Evening'), T('bronze_peace_desert_city', 'Desert City'), T('bronze_peace_ishikari_lore', 'Ishikari Lore')],
    war: [T('bronze_war_celtic_impulse', 'Celtic Impulse'), T('bronze_war_interloper', 'Interloper'), T('bronze_war_curse_of_the_scarab', 'Curse of the Scarab'), T('bronze_war_achaidh_cheide', 'Achaidh Cheide')],
  },
  iron: {
    peace: [T('iron_peace_moorland', 'Moorland'), T('iron_peace_meditation_impromptu_02', 'Meditation Impromptu 02'), T('iron_peace_sovereign_quarter', 'Sovereign Quarter'), T('iron_peace_eastern_thought', 'Eastern Thought'), T('iron_peace_arcadia', 'Arcadia')],
    war: [T('iron_war_five_armies', 'Five Armies'), T('iron_war_grave_blow', 'Grave Blow'), T('iron_war_clash_defiant', 'Clash Defiant'), T('iron_war_movement_proposition', 'Movement Proposition')],
  },
  medieval: {
    peace: [T('medieval_peace_the_britons', 'The Britons'), T('medieval_peace_dreamy_flashback', 'Dreamy Flashback'), T('medieval_peace_pippin_the_hunchback', 'Pippin the Hunchback'), T('medieval_peace_folk_round', 'Folk Round')],
    war: [T('medieval_war_the_pyre', 'The Pyre'), T('alternate_alt_the_descent', 'The Descent'), T('medieval_war_crusade', 'Crusade'), T('medieval_war_darkest_child', 'Darkest Child')],
  },
  renaissance: {
    peace: [T('renaissance_peace_angevin', 'Angevin'), T('renaissance_peace_the_forest_and_the_trees', 'The Forest and the Trees'), T('renaissance_peace_suonatore_di_liuto', 'Suonatore di Liuto'), T('renaissance_peace_master_of_the_feast', 'Master of the Feast')],
    war: [T('renaissance_war_angevin_b', 'Angevin B'), T('renaissance_war_volatile_reaction', 'Volatile Reaction'), T('renaissance_war_prelude_and_action', 'Prelude and Action'), T('renaissance_war_machinations', 'Machinations')],
  },
  industrial: {
    peace: [T('industrial_peace_meditation_impromptu_03', 'Meditation Impromptu 03'), T('alternate_alt_at_rest', 'At Rest'), T('industrial_peace_frost_waltz', 'Frost Waltz'), T('industrial_peace_danse_morialta', 'Danse Morialta')],
    war: [T('industrial_war_1812_overture', '1812 Overture', 'Tchaikovsky · Skidmore College Orchestra'), T('alternate_alt_black_vortex', 'Black Vortex'), T('industrial_war_the_escalation', 'The Escalation'), T('industrial_war_industrial_revolution', 'Industrial Revolution')],
  },
  modern: {
    peace: [T('modern_peace_vibing_over_venus', 'Vibing Over Venus'), T('modern_peace_dreams_become_real', 'Dreams Become Real'), T('modern_peace_space_1990', 'Space 1990'), T('modern_peace_comfortable_mystery', 'Comfortable Mystery'), T('modern_peace_impact_prelude', 'Impact Prelude')],
    war: [T('modern_war_controlled_chaos', 'Controlled Chaos'), T('modern_war_night_of_chaos', 'Night of Chaos'), T('modern_war_constance', 'Constance'), T('modern_war_nerves', 'Nerves')],
  },
  future: {
    peace: [T('futuristic_peace_mesmerizing_galaxy_loop', 'Mesmerizing Galaxy Loop'), T('futuristic_peace_equatorial_complex', 'Equatorial Complex'), T('futuristic_peace_space_1990_b', 'Space 1990-B'), T('futuristic_peace_lightless_dawn', 'Lightless Dawn'), T('futuristic_peace_floating_cities', 'Floating Cities')],
    war: [T('futuristic_war_brain_dance', 'Brain Dance'), T('futuristic_war_oppressive_gloom', 'Oppressive Gloom'), T('futuristic_war_the_complex', 'The Complex'), T('futuristic_war_future_gladiator', 'Future Gladiator')],
  },
};

/** Historically compatible neighboring-era secondary tracks woven into long eras (~35% weight after signature tracks)
 *  so 2-track eras never rigidly ping-pong A -> B -> A -> B during 120-250 turn campaigns. */
const ERA_NEIGHBORS = {
  ancient:     { peace: ['bronze'], war: ['bronze'] },
  bronze:      { peace: ['ancient', 'iron'], war: ['ancient', 'iron'] },
  iron:        { peace: ['bronze', 'medieval'], war: ['bronze', 'medieval'] },
  medieval:    { peace: ['iron', 'renaissance'], war: ['iron', 'renaissance'] },
  renaissance: { peace: ['medieval', 'industrial'], war: ['medieval', 'industrial'] },
  industrial:  { peace: ['renaissance', 'iron'], war: ['renaissance', 'modern'] },
  modern:      { peace: ['industrial', 'future'], war: ['industrial', 'future'] },
  future:      { peace: ['modern'], war: ['modern'] },
};

function extendedPoolFor(eraId, mood) {
  const seen = new Set((PLAYLISTS[eraId]?.[mood] || []).map(t => t.file));
  const out = [];
  for (const nb of (ERA_NEIGHBORS[eraId]?.[mood] || [])) {
    for (const t of (PLAYLISTS[nb]?.[mood] || [])) {
      if (!seen.has(t.file)) { seen.add(t.file); out.push(t); }
    }
  }
  return out;
}

/** The slider's top stays well under full level: music sits beneath the game, it does not lead it. */
const CEIL = 0.55, FADE = 2.2, QUIET_BREATH_MS = 3200;
let ctx = null, prefs = { music: true, musicVol: 25 };
const decks = [];         // two { el, gain } players for crossfades
let live = -1;            // index of the deck now sounding
let want = null;          // { key, list, extra?, loop? } the scene we should be playing
let current = null;       // track now playing
const recent = new Map(); // key -> array of last 3 played track files
let unlocked = false;
let autoplayAttempted = false;
let playToken = 0;        // monotonic counter guarding async play() & fade timers
let breathTimer = null;
let bgPaused = false;
let pending = null;
let liveKey = null;
const failedTracks = new Set();

const level = () => !prefs.music ? 0 : Math.max(0, Math.min(100, prefs.musicVol ?? 25)) / 100 * CEIL;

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
    const d=decks[i];
    if(!d?.track||(!want)|| (live!==i&&pending?.index!==i))return;
    failedTracks.add(d.track.file);
    if(pending?.index===i){pending=null;++playToken;}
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
  const fadeToken=(d.fadeToken||0)+1;d.fadeToken=fadeToken;
  const from = d.el.volume, t0 = performance.now(), dur = Math.max(50, secs * 1000);
  const step = () => {
    if(d.fadeToken!==fadeToken)return;
    const k = Math.min(1, (performance.now() - t0) / dur);
    d.el.volume = Math.max(0, Math.min(1, from + (to - from) * k));
    if (k < 1) requestAnimationFrame(step);
  };
  step();
}

function pick(scene) {
  const primary = (scene.list || []).filter(t=>!failedTracks.has(t.file));
  const extra=(scene.extra||[]).filter(t=>!failedTracks.has(t.file));
  if(!primary.length&&!extra.length)return null;
  if (primary.length === 1 && !extra.length) return primary[0];
  const hist = recent.get(scene.key) || [];
  const lastFile = hist[hist.length - 1];
  // First track in a new era/mood always comes from that era's signature playlist
  const useExtra = !primary.length || (hist.length >= 2 && extra.length && Math.random() < 0.35);
  const source = useExtra ? extra : primary;
  let pool = source.filter(t => !hist.includes(t.file));
  if (!pool.length) pool = source.filter(t => t.file !== lastFile);
  if (!pool.length) pool = [...primary, ...extra].filter(t => t.file !== lastFile);
  if (!pool.length) pool = [...primary,...extra];
  return pool[Math.floor(Math.random() * pool.length)];
}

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

  const sceneKey=want?.key;
  pending={index:toIdx,key:sceneKey,token:tok};to.token=tok;to.track=track;to.fadeToken=(to.fadeToken||0)+1;
  if (want) {
    const hist = recent.get(want.key) || [];
    hist.push(track.file);
    while (hist.length > 3) hist.shift();
    recent.set(want.key, hist);
  }

  to.el.loop = !!want?.loop;
  to.el.src = DIR + track.file;
  try { to.el.currentTime = 0; } catch {}
  if (to.gain && ctx) { to.gain.gain.cancelScheduledValues(ctx.currentTime); to.gain.gain.setValueAtTime(0, ctx.currentTime); }
  else to.el.volume = 0;

  to.el.play().then(() => {
    if (tok !== playToken || !level() || bgPaused || document.hidden || !want) { if(to.token===tok)to.el.pause(); return; }
    pending=null;live = toIdx;liveKey=sceneKey;current=track;
    ramp(to, level()*(track.level??1), from ? FADE : 2.2);
    if (from && from !== to) {
      ramp(from, 0, FADE);
      const oldEl = from.el,oldToken=from.token;
      setTimeout(() => { if (live !== fromIdx && from.token===oldToken && pending?.index!==fromIdx) oldEl.pause(); }, FADE * 1000 + 120);
    }
  }).catch(error => {
    if(tok!==playToken)return;
    pending=null;
    if(error?.name==='NotSupportedError'||to.el.error){failedTracks.add(track.file);breathTimer=setTimeout(()=>{if(tok===playToken)next();},1500);}
    else {unlocked=false;armUnlock();}
  });
}

function next() {
  if(!want || !level() || document.hidden || bgPaused || pending?.key===want.key)return;
  // Try once before the first gesture. A rejected play re-arms the existing mobile unlock listeners.
  if(!unlocked&&!autoplayAttempted){autoplayAttempted=true;unlocked=true;}
  play(pick(want));
}

/** Scene changes: the menu theme, or an era's peace or war playlist. Re-asking for the same scene does nothing. */
export function menuMusic() { setScene({ key: 'menu', list: [MENU_TRACK], extra: [], loop: true }); }
export function eraMusic(eraId, atWar) {
  const e = PLAYLISTS[eraId] ? eraId : 'ancient';
  const mood = atWar ? 'war' : 'peace';
  setScene({ key: `${e}:${mood}`, list: PLAYLISTS[e][mood], extra: extendedPoolFor(e, mood), loop: false });
}
function setScene(scene) {
  if (want?.key === scene.key && (pending?.key===scene.key || (liveKey===scene.key && live>=0 && !decks[live].el.paused))) return;
  if(want?.key!==scene.key){failedTracks.clear();if(pending){pending=null;++playToken;}}
  want = scene;
  next();
}
export function stopMusic(secs = 1.5) {
  clearTimeout(breathTimer);
  want = null; ++playToken;pending=null;current=null;liveKey=null;
  for(const d of decks.filter(Boolean)){ramp(d,0,secs);setTimeout(()=>{if(!want)d.el.pause();},secs*1000+120);}
}
/** Settings changed: follow the switch and the slider at once. */
export function applyMusicPrefs(p) {
  prefs = p;
  if (!level()) {
    clearTimeout(breathTimer);
    ++playToken;pending=null;
    for(const d of decks.filter(Boolean)){ramp(d,0,0.3);setTimeout(()=>{if(!level())d.el.pause();},380);}
    return;
  }
  if (live >= 0 && liveKey===want?.key && !decks[live].el.paused) { ensureCtx(); ramp(decks[live], level() * (current?.level ?? 1), 0.25); }
  else if (want) next();
}
export const nowPlaying = () => current;

/** Pause/resume helper used by visibilitychange, pagehide/pageshow, and Capacitor App.appStateChange. */
export function setMusicBackgrounded(hidden) {
  bgPaused = !!hidden;
  if (bgPaused) {
    clearTimeout(breathTimer);
    ++playToken;pending=null;
    for(const d of decks.filter(Boolean)){ramp(d,0,0.25);setTimeout(()=>{if(bgPaused||document.hidden)d.el.pause();},300);}
  } else if (want && level() > 0 && unlocked) {
    ensureCtx();
    if (live >= 0 && liveKey===want.key && decks[live]?.el?.src) {
      const d = decks[live];
      const tok=playToken;d.el.play().then(()=>{if(tok===playToken&&!bgPaused&&!document.hidden&&level())ramp(d,level()*(current?.level??1),0.9);else if(d.token===tok)d.el.pause();}).catch(()=>next());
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
  if (want && (live < 0 || liveKey!==want.key || decks[live].el.paused)) next();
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
