/**
 * The end of a battle, played out (CEO, 2 January 2027: an animated ending with troops falling, as before): the two lines
 * meet on their own ground, men fall until the losses of the report are reached, the beaten side breaks, commanders die.
 * Everything shown happened in the simulation: the ground, the troops, the tactics and the losses come from the report.
 * The game never says which tactic beats which: the player sees what happened and learns. A tap skips it.
 */
import { UNIT_BY_ID, TACTICS } from '../data/rules.js';
import { makeField } from './battle_field.js';
import { BODY } from './military_tile.js';
import { combatBackground, storyFieldArt } from './tactical_visual.js';
import { terr } from '../sim/world.js';
import { flagSvg, eraBannerArt } from './art.js';

/** Short pulses in milliseconds: buzz, rest, buzz. Works where the phone and the player allow it. */
export const BUZZ = { tap: 8, clash: [30, 40, 30], charge: [15, 25, 15, 25, 15, 25, 60], wall: [120, 40, 160], fall: [200, 80, 60], win: [30, 60, 30, 60, 90], loss: [220], impact: 45 };
export function buzz(prefs, kind) { if (prefs?.vibration === false) return false; try { return !!navigator.vibrate?.(BUZZ[kind] || kind); } catch { return false; } }

const FX = './src/assets/combat/effects/';
/** A completed outcome uses measured report statistics. */
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const format=n=>Math.max(0,Math.round(Number(n)||0)).toLocaleString('en-US');
export function outcomeSummary(rep,pid){
 const involved=[rep.attackerId,rep.defenderId].includes(pid),won=rep.winnerId===pid;
 const title=involved?(won?rep.winRankLabel||'Victory':rep.loseRankLabel||'Defeat'):'Battle concluded';
 const sides=[['attacker',rep.att],['defender',rep.def]].map(([who,stats])=>({id:rep[who+'Id'],name:rep[who+'Name']||rep[who+'Id']||'Unknown',lost:stats?.lost??(stats?.deployed!=null&&stats?.remaining!=null?Math.max(0,stats.deployed-stats.remaining):null),killed:stats?.killed,captured:stats?.captured}));
 return {pid,title,won,involved,sides,domain:rep.naval?'naval':rep.siege?'siege':'land'};
}
const CALL = {
  charge: 'CHARGE!', hold: 'THE LINE HOLDS', flank: 'FROM THE FLANK!', skirmish: 'ARROWS AND STONES', loose_formation: 'SPREAD OUT!', spear_wall: 'SPEARS UP!', shield_wall: 'SHIELD WALL!', feigned_retreat: 'IT WAS A TRAP!',
  volley_fire: 'FIRE!', trench_defense: 'OVER THE TOP!', armored_breakthrough: 'TANKS THROUGH!', defense_in_depth: 'DEFENSE IN DEPTH', engine_volley: 'LOOSE THE ENGINES!', breaking_barrage: 'THE ENGINES STRIKE', grand_battery: 'THE GRAND BATTERY', creeping_barrage: 'BEHIND THE BARRAGE', precision_fires: 'TARGET DESTROYED', rail_barrage: 'RAIL BARRAGE', dispersed_cells: 'EVERYWHERE AT ONCE',
  ramming: 'RAMMING SPEED!', line_of_battle: 'FORM THE LINE!', boarding: 'BOARD THEM!', escort_screen: 'THE SCREEN HOLDS', standoff_fire: 'BROADSIDE!', wolfpack: 'WOLFPACK', asw_hunt: 'DEPTH CHARGES!', carrier_strike: 'AIRCRAFT INBOUND', missile_salvo: 'MISSILES AWAY',
};
const winnerSide = rep => rep.winnerId === rep.attackerId ? 'attacker' : 'defender';
/** The price on both sides, from the measured losses of the report. */
function tollOf(rep, sum) {
  if (sum.sides.some(x => x.lost == null)) return '';
  const n = x => format(x.lost) + (rep.naval ? ' sailors' : ' soldiers'), me = sum.sides.find(x => x.id === sum.pid), other = sum.sides.find(x => x !== me);
  return me ? `We lost ${n(me)}. They lost ${n(other)}.` : sum.sides.map(x => `${x.name} lost ${n(x)}.`).join(' ');
}
/** What to call out, in order: [{ text, sub, kind }]. At most three beats, the outcome last. */
export function beatsOf(rep, playerId) {
  const sum = outcomeSummary(rep, playerId), won = sum.won, out = [], side = winnerSide(rep);
  if (rep.siege) out.push(rep.attackerWins ? { text: /starv/i.test(rep.tacticText || '') ? 'THE GATES OPEN' : /breach/i.test(rep.tacticText || '') ? 'THE WALL IS BREACHED!' : 'INTO THE CITY!', kind: 'wall' } : { text: 'THROWN BACK FROM THE WALLS', kind: 'wall' });
  else {
    const shown = tacticsShown(rep), id = shown[side], other = shown[side === 'attacker' ? 'defender' : 'attacker'], a = TACTICS[id]?.name, b = TACTICS[other]?.name;
    out.push({ text: CALL[id] || 'THE LINES MEET', sub: a && b ? `${a} against ${b}` : '', kind: ['charge', 'armored_breakthrough', 'flank'].includes(id) ? 'charge' : 'clash' });
  }
  const mine = (rep.fallen || []).find(f => f.civId === playerId) || (rep.fallen || [])[0];
  if (mine) out.push({ text: `${mine.name.toUpperCase()} FALLS`, sub: mine.civId === playerId ? 'Your commander died with his soldiers' : 'Their commander is dead', kind: 'fall' });
  out.push({ text: sum.title.toUpperCase(), sub: tollOf(rep, sum) || rep.highlight || '', kind: !sum.involved ? 'result' : won ? 'win' : 'loss', final: true, won: won || !sum.involved && rep.winnerId === rep.attackerId });
  return out;
}
/** The tactics of the round that decided it: what each side is seen doing. A storm has its own picture. */
export function tacticsShown(rep) {
  if (rep.siege) return { attacker: 'storm', defender: 'hold' };
  const side = winnerSide(rep), rounds = (rep.phases || []).filter(r => r.phase !== 'withdrawal'), hurt = r => side === 'attacker' ? r.defenderLost || 0 : r.attackerLost || 0, best = rounds.slice().sort((a, b) => hurt(b) - hurt(a))[0];
  return { attacker: best?.attackerTactics?.[0] || 'standard', defender: best?.defenderTactics?.[0] || 'standard' };
}
/** Units that fit this field, or soldiers of the age where the report names none. */
const troopsOf = (rep, units, side) => { const own = Object.fromEntries(Object.entries(units || {}).filter(([id, n]) => n > 0 && UNIT_BY_ID[id] && !!UNIT_BY_ID[id].naval === !!rep.naval && !UNIT_BY_ID[id].air)); return Object.keys(own).length ? own : rep.naval ? { trireme: 4 } : side === 'a' ? { warriors: 4 } : { militia: 4 }; };
const paint = c => { if (!c) return '#8a8a8a'; const [h, s, l] = Array.isArray(c.color) ? c.color : [c.color?.h ?? 214, c.color?.s ?? 70, c.color?.l ?? 48]; return `hsl(${h} ${s}% ${Math.max(34, l)}%)`; };
const regiments = (units, naval, era) => { const n = Object.values(units).reduce((a, b) => a + b, 0); return `${n} ${naval ? n === 1 ? 'ship' : 'ships' : (BODY[era] || BODY.renaissance)[n === 1 ? 0 : 1]}`; };

/** Play the moment, then call `done`. Returns false when nothing is shown (reduced motion, or switched off). */
export function playBattleMoment(ui, rep, done) {
  const prefs = ui.prefs || {}, calm = prefs.motion || document.body.classList.contains('no-motion') || window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
  const pid = ui.s.playerId, beats = beatsOf(rep, pid), final = beats.at(-1);
  if (calm || prefs.battleScenes === false) { buzz(prefs, final.kind); return false; }
  const mineAttacks = rep.attackerId === pid, land = terr(rep.territoryId), era = rep.eraId || 'ancient', guns = ['renaissance', 'industrial', 'modern', 'future'].includes(era);
  const told = ui.st.story?.battle, bg = told && told.at === rep.territoryId && storyFieldArt(told.id) || combatBackground(rep.naval ? 'naval' : rep.siege ? 'siege' : 'land', era, land?.terrain), shown = tacticsShown(rep), civ = ui.st.civilizations, loss = x => Math.max(.04, Math.min(.85, 1 - (x?.remaining ?? 1) / Math.max(1, x?.deployed || 1)));
  const sideOf = attacks => { const who = attacks ? 'attacker' : 'defender', id = rep[who + 'Id'], units = troopsOf(rep, rep.openUnits?.[attacks ? 'a' : 'd'], attacks ? 'a' : 'd'), tactic = shown[who]; return { units, tactic, flagHtml: civ[id] ? flagSvg(civ[id], 'sm') : '', general: attacks === !!rep.attackerWins ? rep.winnerGeneral : rep.loserGeneral, color: paint(civ[id]), era: civ[id]?.eraId || era, lost: loss(attacks ? rep.att : rep.def), real: Math.max(0, Math.min(1, 1 - ((attacks ? rep.att : rep.def)?.remaining ?? 1) / Math.max(1, (attacks ? rep.att : rep.def)?.deployed || 1))), name: rep[who + 'Name'] || civ[id]?.displayName || '', men: (attacks ? rep.att : rep.def)?.deployed || 0 }; };
  const sides = [sideOf(mineAttacks), sideOf(!mineAttacks)], label = (s, cls) => `<div class="bm-side ${cls}" style="--c:${s.color}"><div class="bm-flag">${s.flagHtml}</div><b>${esc(s.name)}${cls === 'mine' && [rep.attackerId, rep.defenderId].includes(pid) ? ' <i>YOU</i>' : ''}</b>${s.general ? `<i class="bm-general">${esc(s.general)}</i>` : ''}<small>${esc(TACTICS[s.tactic]?.name || (rep.siege ? cls === (mineAttacks ? 'mine' : 'theirs') ? 'Storm' : 'On the walls' : 'Battle line'))} · ${regiments(s.units, rep.naval, s.era)}</small>${s.men && !rep.naval ? `<span class="bm-left" style="--left:${Math.round((1 - s.real) * 100)}%"><i></i></span><em data-from="${Math.round(s.men)}" data-to="${Math.round(s.men * (1 - s.real))}"></em>` : ''}</div>`;
  const m = document.createElement('div'); m.className = 'battle-moment'; m.dataset.kind = beats[0].kind; m.dataset.won = String(!!final.won); m.dataset.time = rep.circumstance || 'day'; m.style.setProperty('--age', `url('${new URL(eraBannerArt(era), document.baseURI).href}')`);
  m.setAttribute('role', 'button'); m.setAttribute('aria-label', 'Battle scene. Tap to skip.');
  m.innerHTML = `<div class="bm-field" style="background-image:url('${bg}')"><canvas class="bm-canvas"></canvas>${label(sides[0], 'mine')}${label(sides[1], 'theirs')}${rep.siege ? `<b class="bm-fx b" style="background-image:url('${FX}fx_ground_explosion.webp')"></b>` : ''}</div><div class="bm-words"><small>${esc(rep.name)}</small><strong></strong><span></span></div><em>Tap to skip</em>`;
  // Both sides count down as men fall, side by side.
  const counters = [...m.querySelectorAll('.bm-side em')], show = k => counters.forEach(c => { c.textContent = `${Math.round(+c.dataset.from + (+c.dataset.to - +c.dataset.from) * k).toLocaleString('en-US')} left`; }); show(0);
  const count = () => { const t0 = performance.now(), run = now => { const k = Math.min(1, (now - t0) / 3300); show(k); if (k < 1 && !over) requestAnimationFrame(run); }; requestAnimationFrame(run); };
  let at = -1, timer = null, over = false, field = null; const words = m.querySelector('.bm-words'), big = words.querySelector('strong'), sub = words.querySelector('span');
  const finish = () => { if (over) return; over = true; clearTimeout(timer); setTimeout(() => field?.stop(), 170); m.classList.add('out'); setTimeout(() => m.remove(), 160); done?.(); };
  const next = () => {
    at++; const b = beats[at]; if (!b) { finish(); return; }
    m.dataset.beat = b.kind; big.textContent = b.text; sub.textContent = b.sub || ''; words.classList.remove('hit'); void words.offsetWidth; words.classList.add('hit');
    m.classList.toggle('meet', true); m.classList.toggle('done', !!b.final); if (at === 0) count(); field?.meet(); if (b.final) field?.end();
    buzz(prefs, b.kind); if (['wall', 'clash', 'charge'].includes(b.kind)) ui.shakeMap?.();
    timer = setTimeout(next, b.final ? 2600 : at === 0 ? 3500 : 1400);
  };
  m.addEventListener('click', finish); ui.root.append(m); field = makeField(m.querySelector('canvas'), { sides, winner: !!rep.attackerWins === mineAttacks ? 0 : 1, naval: !!rep.naval, tiles: prefs.battleView === 'tiles' }); ui.playCue('battle', era, rep); requestAnimationFrame(() => { m.classList.add('go'); timer = setTimeout(next, 520); });
  return true;
}
