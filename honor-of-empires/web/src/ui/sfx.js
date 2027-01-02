/**
 * Honor of Empires — Build 2.7 Procedural Era-Specific WebAudio SFX Engine
 * Zero external audio file bloat; instant offline playback in browser & Android WebView.
 *
 * Includes:
 *  - Era-specific automated battle soundscapes (swords, shields, arrows, muskets, cannons,
 *    machine guns, artillery, jets, missiles, lasers & plasma).
 *  - Crisp tactile UI button clicks.
 *  - Era- & branch-specific troop recruitment sounds (marching boots, sword draw,
 *    rifle bolt, ship bell, turbine spool, plasma charge).
 *  - Construction hammer, scholar research chime, gold coin clink, wax-seal decree,
 *    tactical march drum, brass turn bell, war drums, orbital strike, and triumph fanfare.
 */

import { UNIT_BY_ID, TECH_BY_ID, ERAS } from "../data/rules.js";
import { cues } from "../lab/bc06_assets.js";
import { pickBatch8Sound } from "../lab/batch8_sound_variants.js";

let _ac = null;
let _mix = null;
let _noiseBuf = null;
// Cancel queued and audible effects together on mute, campaign exit or backgrounding.
let uiVoices = [];
export function stopActionSfx() {
  stopRecorded();
  stopShots();
  for (const voice of uiVoices) voice.pause();
  uiVoices = [];
  // Procedural notes can already be scheduled on this context's clock.
  if (_ac) {
    _ac.close?.().catch(() => {});
    _ac = null;
    _mix = null;
    _noiseBuf = null;
  }
}
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => {
  if (document.hidden) stopActionSfx();
});

function getCtx() {
  if (typeof document !== 'undefined' && document.hidden) return null;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (!_ac) {
      _ac = new AC();
      if (_ac.createDynamicsCompressor) {
        _mix = _ac.createDynamicsCompressor();
        _mix.threshold.value = -18;
        _mix.ratio.value = 6;
        _mix.attack.value = 0.003;
        _mix.release.value = 0.18;
        _mix.connect(_ac.destination);
      }
    }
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
  g.connect(_mix || ac.destination);
  osc.start(now);
  osc.stop(now + dur + 0.02);
}

function noiseBurst(ac, { t = 0, dur = 0.08, gain = 0.1, filter = 'bandpass', freq = 1800, freqEnd = null, q = 2.0 }) {
  const now = ac.currentTime + t;
  const src = ac.createBufferSource();
  src.buffer = noiseBuffer(ac); src.loop = dur > 1;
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
  g.connect(_mix || ac.destination);
  src.start(now, Math.random() * 0.4, dur + 0.02);
}

/** Metallic sword/spear clash burst */
function swordClash(ac, t, pitch = 1.0, vol = 0.09) {
  noiseBurst(ac, { t, dur: 0.06, gain: vol, filter: 'bandpass', freq: 3400 * pitch, freqEnd: 1900 * pitch, q: 7 });
  tone(ac, { type: 'triangle', f0: 2650 * pitch, f1: 2100 * pitch, t, dur: 0.14, gain: vol * 0.55, attack: 0.002 });
  tone(ac, { type: 'sine', f0: 4120 * pitch, f1: 3500 * pitch, t: t + 0.004, dur: 0.11, gain: vol * 0.35, attack: 0.002 });
}

/** One beat on a great skin drum: a deep falling tone and the slap of the stick. */
function warDrum(ac, t, vol = 1) {
  tone(ac, { type: 'sine', f0: 112, f1: 46, t, dur: 0.42, gain: 0.2 * vol, attack: 0.003 });
  tone(ac, { type: 'triangle', f0: 168, f1: 70, t, dur: 0.16, gain: 0.07 * vol, attack: 0.002 });
  noiseBurst(ac, { t, dur: 0.05, gain: 0.06 * vol, filter: 'lowpass', freq: 900, freqEnd: 250, q: 0.8 });
}
/** A plucked harp string: soft, round, dying away. */
function softString(ac, f, t, dur, gain) {
  tone(ac, { type: 'sine', f0: f, t, dur, gain, attack: 0.012 });
  tone(ac, { type: 'sine', f0: f * 2, t, dur: dur * 0.5, gain: gain * 0.3, attack: 0.01 });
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
export function battleAudioEra(report, fallback = 'ancient') {
  const ids = report?.soundUnitIds || [];
  const eras = ids.map(id => UNIT_BY_ID[id]).filter(Boolean).map(u => u.era || TECH_BY_ID[u.requires]?.era).filter(e => ERAS.some(x => x.id === e));
  return eras.length ? eras.sort((a,b) => ERAS.findIndex(e => e.id === b) - ERAS.findIndex(e => e.id === a))[0] : fallback;
}
export function playBattleSfx(eraId = 'ancient', report = null) {
  const ac = getCtx(); if (!ac) return;
  eraId = battleAudioEra(report, eraId);
  if(report?.domain==='air'){
    const prop=eraId==='industrial';
    noiseBurst(ac,{t:0,dur:.56,gain:.065,filter:'bandpass',freq:prop?620:1900,freqEnd:prop?300:500,q:2});
    tone(ac,{type:prop?'triangle':'sawtooth',f0:prop?120:390,f1:prop?75:150,t:.03,dur:.48,gain:.035,attack:.04});
    if(report.attackerPower>0&&report.defenderPower>0){[.21,.31,.41].forEach(t=>noiseBurst(ac,{t,dur:.04,gain:.055,filter:'bandpass',freq:1900,freqEnd:650}));}
    return;
  }
  if(report?.domain==='orbital'){
    tone(ac,{type:'sine',f0:240,f1:110,t:0,dur:.65,gain:.06,attack:.08});
    if(report.attackerPower>0&&report.defenderPower>0)[.16,.4].forEach(t=>tone(ac,{type:'triangle',f0:1800,f1:160,t,dur:.17,gain:.07}));
    return;
  }
  const early = ['ancient','bronze','iron','medieval'].includes(eraId);
  if (report?.naval) {
    noiseBurst(ac, {t:0,dur:0.75,gain:0.07,filter:'lowpass',freq:420,freqEnd:180,q:0.7});
    if (early) {
      [0.13,0.36,0.55].forEach((t,i) => { noiseBurst(ac,{t,dur:0.09,gain:0.075,filter:'bandpass',freq:650+i*120,q:1.8}); swordClash(ac,t+0.03,0.8+i*0.1,0.06); });
    } else {
      cannonBoom(ac,0.14,0.11); cannonBoom(ac,0.57,0.09);
    }
    return;
  }
  if (report?.siege && early) {
    [0.08,0.42,0.71].forEach((t,i) => { tone(ac,{type:'sine',f0:100-i*9,f1:42,t,dur:0.18,gain:0.11}); noiseBurst(ac,{t,dur:0.19,gain:0.09,filter:'lowpass',freq:620,freqEnd:190}); });
    return;
  }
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
  const recorded=unitDef?.naval?'ui_recruit_ship':unitDef?.air?'ui_recruit_air':['ancient','bronze','iron','medieval','renaissance'].includes(eraId)?'ui_recruit_early':'ui_recruit_modern';
  if(playAcceptedCue(recorded,()=>playRecruitProcedural(eraId,unitDef)))return;
  return playRecruitProcedural(eraId,unitDef);
}
function playRecruitProcedural(eraId,unitDef){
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


/** Sharp impact transient timed to visual combat bursts / ground-control animation peak */
export function playBattleImpact(eraId = 'ancient') {
  const ac = getCtx(); if (!ac) return;
  if (['ancient','bronze','iron','medieval'].includes(eraId)) {
    swordClash(ac,0.03,0.85+Math.random()*0.25,0.09);
    tone(ac,{type:'sine',f0:120,f1:47,dur:0.12,gain:0.085});
    return;
  }
  cannonBoom(ac, 0, 0.14);
  noiseBurst(ac, { t: 0.02, dur: 0.12, gain: 0.11, filter: 'bandpass', freq: 1200, freqEnd: 280, q: 1.4 });
  if (eraId === 'future') {
    tone(ac, { type: 'sawtooth', f0: 1800, f1: 120, t: 0.04, dur: 0.22, gain: 0.09, attack: 0.003 });
  } else if (eraId === 'modern' || eraId === 'industrial') {
    tone(ac, { type: 'sine', f0: 90, f1: 40, t: 0.05, dur: 0.28, gain: 0.12, attack: 0.004 });
  } else {
    swordClash(ac, 0.05, 0.9, 0.1);
  }
}

/* ---------- recorded battle sounds (BC-06) ---------- */
// Shared by campaign battles and bombardments. Populate only on demand.
const sampleCache = new Map();
const inflight = new Map();
const sampleBudget = 20 * 1024 * 1024;
let sampleBytes = 0;

function loadSample(ac, url) {
  const cached = sampleCache.get(url);
  if (cached) {
    sampleCache.delete(url);
    sampleCache.set(url, cached);
    return Promise.resolve(cached.buffer);
  }
  if (inflight.has(url)) return inflight.get(url);
  const request = (async () => {
    const response = await fetch(url);
    if (!response.ok) throw Error('Sample unavailable');
    const buffer = await ac.decodeAudioData(await response.arrayBuffer());
    const bytes = buffer.length * buffer.numberOfChannels * 4;
    if (bytes <= sampleBudget) {
      while (sampleBytes + bytes > sampleBudget) {
        const oldest = sampleCache.keys().next().value;
        sampleBytes -= sampleCache.get(oldest).bytes;
        sampleCache.delete(oldest);
      }
      sampleCache.set(url, { buffer, bytes });
      sampleBytes += bytes;
    }
    return buffer;
  })().finally(() => inflight.delete(url));
  inflight.set(url, request);
  return request;
}

function playSample(url, volume, rate, active = () => true, fallback = null, procedural = null) {
  let stopped = false, source, gain, media;
  const live = () => !stopped && !document.hidden && active();
  const voice = {
    get ended() { return stopped; },
    pause() {
      stopped = true;
      if (source) { try { source.stop(); } catch {} }
      media?.pause();
    }
  };
  (async () => {
    try {
      const ac = getCtx();
      if (!ac) throw Error('Web Audio unavailable');
      const buffer = await loadSample(ac, url).catch(error => { if (fallback) return loadSample(ac, fallback); throw error; });
      if (!live()) { stopped = true; return; }
      source = ac.createBufferSource();
      gain = ac.createGain();
      source.buffer = buffer;
      source.playbackRate.value = rate;
      const duration=buffer.duration/rate, now=ac.currentTime||0, level=Math.max(0,Math.min(.65,volume));
      if(Number.isFinite(duration)&&duration>0&&gain.gain.setValueAtTime&&gain.gain.linearRampToValueAtTime){
        const edge=Math.min(.012,duration*.15);gain.gain.setValueAtTime(0,now);gain.gain.linearRampToValueAtTime(level,now+edge);gain.gain.setValueAtTime(level,now+duration-edge);gain.gain.linearRampToValueAtTime(0,now+duration);
      }else gain.gain.value=level;
      source.connect(gain);
      gain.connect(_mix || ac.destination);
      source.onended = () => { stopped = true; source.disconnect(); gain.disconnect(); };
      source.start();
    } catch {
      if (!live()) { stopped = true; return; }
      if (procedural) { procedural(); stopped = true; return; }
      media = new Audio(fallback || url);
      media.volume = Math.max(0,Math.min(.65,volume));
      media.preservesPitch = false;
      media.playbackRate = rate;
      media.onended = media.onerror = () => { stopped = true; };
      await media.play();
    }
  })().catch(() => { stopped = true; });
  return voice;
}

// For new UI-only cues the old procedural function is the fallback, not a nonexistent legacy file.
function playAcceptedCue(id,fallback,volume=.35){
  const choice=pickBatch8Sound(id);if(choice.version===null||typeof document==='undefined'||document.hidden||typeof Audio==='undefined')return false;
  uiVoices = uiVoices.filter(voice => !voice.ended);
  while(uiVoices.length>=4)uiVoices.shift().pause();
  uiVoices.push(playSample(choice.url, volume, 1, () => true, null, fallback));
  return true;
}
let voices = [], timers = [], screenObserver=null;
export function stopRecorded() { screenObserver?.disconnect();screenObserver=null;for (const t of timers) clearTimeout(t); timers = []; for (const a of voices) { try { a.pause(); } catch {} } voices = []; }
/** Play a list of [seconds, sound]. A closed battle screen stops its sounds. Returns false where recordings cannot play. */
function playRecorded(list, volume = 0.4) {
  if (typeof Audio === 'undefined' || typeof document === 'undefined') return false;
  if (document.hidden) return true;
  stopRecorded();
  let screen=null;
  timers.push(setTimeout(()=>{screen=[...(document.querySelectorAll?.('#game .modal')||[])].at(-1)||null;
    if(screen&&typeof MutationObserver!=='undefined'){screenObserver=new MutationObserver(()=>{if(!screen.isConnected)stopRecorded();});screenObserver.observe(document.body,{childList:true,subtree:true});}
  },0));
  const ac = getCtx();
  const selected = list.map(([delay, id]) => [delay, pickBatch8Sound(id)]);
  if (ac) for (const [, choice] of selected) if(choice.url) loadSample(ac, choice.url).catch(() => {});
  for (const [delay, choice] of selected) timers.push(setTimeout(() => {
    if (screen && !screen.isConnected) { stopRecorded(); return; }
    if (choice.url) voices.push(playSample(choice.url, volume, 1, () => !screen || screen.isConnected, choice.fallback));
  }, delay * 1000 + 20));
  return true;
}
/* ---------- bombardment on the map (bombard_fx.js, shotCues) ---------- */
const MOST_SHOT_VOICES = 14, MOST_SHOT_TIMERS=56; let shotVoices = [], shotTimers = [];
export function stopShots() { for (const t of shotTimers) clearTimeout(t); shotTimers = []; for (const a of shotVoices) { try { a.pause(); } catch {} } shotVoices = []; }
/** A steady motor for `dur` seconds: buzzing propellers or the hum of machines. */
function motor(ac, freqs, dur, gain, type, cutoff, wobble) {
  const now = ac.currentTime, out = ac.createGain(), flt = ac.createBiquadFilter(); flt.type = 'lowpass'; flt.frequency.value = cutoff;
  out.gain.setValueAtTime(0.0001, now); out.gain.linearRampToValueAtTime(gain * 0.5, now + dur * 0.3); out.gain.linearRampToValueAtTime(gain, now + dur * 0.85); out.gain.linearRampToValueAtTime(0.0001, now + dur);
  flt.connect(out); out.connect(_mix || ac.destination);
  const lfo = ac.createOscillator(), depth = ac.createGain(); lfo.frequency.value = wobble; depth.gain.value = 6; lfo.connect(depth); lfo.start(now); lfo.stop(now + dur);
  for (const f of freqs) { const o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, now); o.frequency.linearRampToValueAtTime(f * 1.18, now + dur); depth.connect(o.frequency); o.connect(flt); o.start(now); o.stop(now + dur); }
}
function madeSound(name, vol, speed) {
  const ac = getCtx(); if (!ac) return;
  if (name === '~boom') { tone(ac, { type: 'sine', f0: 92 * speed, f1: 27, dur: 0.6 / speed, gain: 0.2 * vol, attack: 0.004 }); noiseBurst(ac, { dur: 0.7 / speed, gain: 0.13 * vol, filter: 'lowpass', freq: 620 * speed, freqEnd: 70, q: 0.7 }); }
  else if (name === '~roar') noiseBurst(ac, { dur: speed, gain: 0.14 * vol, filter: 'lowpass', freq: 900, freqEnd: 180, q: 0.8 });
  else if (name === '~nuke') { tone(ac, { type: 'sine', f0: 58, f1: 21, dur: 3.2, gain: 0.34 * vol, attack: 0.01 }); noiseBurst(ac, { dur: 1.2, gain: 0.26 * vol, filter: 'lowpass', freq: 1500, freqEnd: 120, q: 0.6 }); noiseBurst(ac, { t: 0.35, dur: speed, gain: 0.24 * vol, filter: 'lowpass', freq: 190, freqEnd: 45, q: 0.7 }); }
  else if (name === '~drones') motor(ac, [168, 181, 239], speed, 0.045 * vol, 'sawtooth', 1300, 9);
  else if (name === '~turboprop') motor(ac, [74, 111], speed, 0.06 * vol, 'sawtooth', 620, 5);
  else if (name === '~hunters') motor(ac, [310, 316, 623], speed, 0.032 * vol, 'triangle', 2600, 14);
}
/** Play one shot's sounds, `wait` seconds from now. A busy turn drops the extra voices rather than drowning everything. */
export function playShotCues(cues, wait = 0, volume = 1) {
  if (typeof document === 'undefined' || document.hidden) return;
  for (const [t, name, loud, speed] of cues) { if(shotTimers.length>=MOST_SHOT_TIMERS)break;const id = setTimeout(() => {
    shotTimers = shotTimers.filter(x => x !== id); if (document.hidden) return;
    const choice = pickBatch8Sound(name);
    if (name[0] === '~' && !choice.url) { try { madeSound(name, loud * volume, speed); } catch {} return; }
    shotVoices = shotVoices.filter(a => !a.ended && !a.paused); if (shotVoices.length >= MOST_SHOT_VOICES || typeof Audio === 'undefined') return;
    const rate = choice.version === null ? speed : 1; // approved recordings retain their original pitch and timing
    if (choice.url) shotVoices.push(playSample(choice.url, Math.min(1, 0.5 * loud * volume), rate, () => true, choice.fallback, name[0] === '~' ? () => madeSound(name, loud * volume, speed) : null));
  }, (wait + t) * 1000); shotTimers.push(id); }
}
/** Which battlefield a report describes, for its sounds. */
export function battleCueList(eraId, report) {
  const domain = report?.domain || (report?.naval ? 'naval' : report?.siege ? 'siege' : report?.trenches > 0 || report?.trenchLevel > 0 ? 'trench' : 'land');
  const losses = [report?.attackerLost, report?.defenderLost, report?.attacker?.losses, report?.defender?.losses,report?.att?.lost,report?.def?.lost].filter(n=>n!=null).map(Number).filter(Number.isFinite);
  return cues(domain, battleAudioEra(report, eraId), !losses.length || losses.some(n => n > 0));
}

/** Unified SFX dispatcher used by GameUI.playCue() */
export function dispatchSfx(tier = 'tap', eraId = 'ancient', extra = null) {
  switch (tier) {
    case 'click': return playClick();
    case 'battle': return playRecorded(battleCueList(eraId, extra)) || playBattleSfx(eraId, extra);
    case 'artillery': {
      if (!['ancient','bronze','iron','medieval'].includes(eraId) && playRecorded([[0, 'artillery_fire'], [0.5, 'shell_whistle'], [1.5, 'ground_impact']])) return;
      const ac = getCtx(); if (!ac) return;
      if (['ancient','bronze','iron','medieval'].includes(eraId)) return playBattleImpact(eraId);
      cannonBoom(ac,0,0.13); cannonBoom(ac,0.29,0.08); return;
    }
    case 'battle_impact': return playBattleImpact(eraId);
    case 'recruit': return playRecruitSfx(eraId, extra);
    case 'build': return playBuildSfx();
    case 'research': return playResearchSfx();
    case 'coin': return playCoinSfx();
    case 'decree': return playDecreeSfx();
    case 'march': return playMarchSfx();
    case 'turn': return playTurnSfx();
    case 'war': {
      // War drums: two slow beats, a roll of three, and a last heavy one (CEO, 2 January 2027: simple, like drums beating).
      const ac = getCtx(); if (!ac) return;
      [[0, 1], [0.46, 0.85], [0.92, 0.6], [1.07, 0.65], [1.22, 0.75], [1.46, 1.15]].forEach(([t, v]) => warDrum(ac, t, v));
      return;
    }
    case 'orbital': {
      if (playRecorded([[0, 'energy_salvo'], [0.9, 'orbital_explosion']])) return;
      const ac = getCtx(); if (!ac) return;
      tone(ac, { type: 'sawtooth', f0: 760, f1: 88, t: 0, dur: 0.5, gain: 0.12, attack: 0.008 });
      cannonBoom(ac, 0.18, 0.15);
      return;
    }
    case 'press_war': {
      // One beat of the war drum under the finger.
      const ac = getCtx(); if (!ac) return;
      warDrum(ac, 0, 0.8);
      return;
    }
    case 'press_peace': {
      // One soft string.
      const ac = getCtx(); if (!ac) return;
      softString(ac, 523.25, 0, 0.9, 0.05);
      return;
    }
    case 'peace': {
      // Four soft harp strings rising, and a quiet held note under them. Gentle, and short.
      const ac = getCtx(); if (!ac) return;
      [[392, 0], [523.25, 0.3], [659.25, 0.6], [783.99, 1]].forEach(([f, t]) => softString(ac, f, t, 1.6, 0.055));
      tone(ac, { type: 'sine', f0: 261.63, t: 0.9, dur: 1.9, gain: 0.03, attack: 0.5 });
      return;
    }
    case 'era': {
      if(playAcceptedCue('ui_new_age',()=>dispatchSfx('era_legacy',eraId,extra)))return;
      return dispatchSfx('era_legacy',eraId,extra);
    }
    case 'era_legacy': {
      // A new age: low horn swell under a rising open-fifth chord, bigger than the everyday triumph.
      const ac = getCtx(); if (!ac) return;
      const late = ['industrial','modern','future'].includes(eraId);
      tone(ac, { type: 'sawtooth', f0: 98, f1: 98, t: 0, dur: 1.1, gain: 0.07, attack: 0.25 });
      tone(ac, { type: 'sawtooth', f0: 147, f1: 147, t: 0.05, dur: 1.05, gain: 0.05, attack: 0.25 });
      [196, 293.66, 392, 587.33].forEach((f, i) => tone(ac, { type: late ? 'sine' : 'triangle', f0: f, t: 0.35 + i * 0.12, dur: 0.95 - i * 0.08, gain: 0.07, attack: 0.02 }));
      if (!late) noiseBurst(ac, { t: 0.35, dur: 0.5, gain: 0.05, filter: 'lowpass', freq: 220, q: 0.8 });   // timpani roll under the chord
      return;
    }
    case 'victory': {
      if(typeof document==='undefined'||document.hidden||typeof Audio==='undefined')return;
      uiVoices=uiVoices.filter(voice=>!voice.ended);while(uiVoices.length>=4)uiVoices.shift().pause();
      uiVoices.push(playSample('./src/assets/combat/bc06/sfx/rc09_victory.wav',.55,1,()=>true,null,()=>dispatchSfx('triumph',eraId,extra)));return;
    }
    case 'defeat': return playAcceptedCue('ui_defeat',()=>playBattleImpact(eraId))||playBattleImpact(eraId);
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
