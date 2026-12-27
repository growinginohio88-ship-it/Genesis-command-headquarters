/**
 * Battle moments (27 Dec 2026): three seconds between the turn and the battle report in which the fight is felt. The two
 * lines meet on their own ground, the tactic that decided it is called out, walls break, commanders fall. Everything shown
 * happened in the simulation: the ground, the troops, the tactics and the losses all come from the report. A tap skips it.
 */
import { UNIT_BY_ID, TACTICS } from '../data/rules.js';
import { assetFor } from '../lab/bc06_assets.js';
import { combatBackground } from './tactical_visual.js';
import { terr } from '../sim/world.js';

const FX = './src/assets/combat/effects/';
/** Short pulses in milliseconds: buzz, rest, buzz. Works where the phone and the player allow it. */
export const BUZZ = { tap: 8, clash: [30, 40, 30], charge: [15, 25, 15, 25, 15, 25, 60], wall: [120, 40, 160], fall: [200, 80, 60], win: [30, 60, 30, 60, 90], loss: [220], impact: 45 };
export function buzz(prefs, kind) { if (prefs?.vibration === false) return false; try { return !!navigator.vibrate?.(BUZZ[kind] || kind); } catch { return false; } }

const CALL = {
  charge: 'CHARGE!', hold: 'THE LINE HOLDS', flank: 'FROM THE FLANK!', skirmish: 'ARROWS AND STONES', loose_formation: 'SPREAD OUT!', spear_wall: 'SPEARS UP!', shield_wall: 'SHIELD WALL!', feigned_retreat: 'IT WAS A TRAP!',
  volley_fire: 'FIRE!', trench_defense: 'OVER THE TOP!', armored_breakthrough: 'TANKS THROUGH!', defense_in_depth: 'DEFENSE IN DEPTH', engine_volley: 'LOOSE THE ENGINES!', breaking_barrage: 'THE ENGINES STRIKE', grand_battery: 'THE GRAND BATTERY', creeping_barrage: 'BEHIND THE BARRAGE', precision_fires: 'TARGET DESTROYED', rail_barrage: 'RAIL BARRAGE', dispersed_cells: 'EVERYWHERE AT ONCE',
  boarding: 'BOARD THEM!', escort_screen: 'THE SCREEN HOLDS', standoff_fire: 'BROADSIDE!', wolfpack: 'WOLFPACK', asw_hunt: 'DEPTH CHARGES!', carrier_strike: 'AIRCRAFT INBOUND', missile_salvo: 'MISSILES AWAY',
};
const winnerSide = rep => rep.winnerId === rep.attackerId ? 'attacker' : 'defender';
/** What to call out, in order: [{ text, sub, kind }]. At most three beats, the outcome last. */
export function beatsOf(rep, playerId) {
  const won = rep.winnerId === playerId, out = [], side = winnerSide(rep), rounds = (rep.phases || []).filter(r => r.phase !== 'withdrawal');
  if (rep.siege) out.push(rep.attackerWins ? { text: /starv/i.test(rep.tacticText || '') ? 'THE GATES OPEN' : /breach/i.test(rep.tacticText || '') ? 'THE WALL IS BREACHED!' : 'INTO THE CITY!', kind: 'wall' } : { text: 'THROWN BACK FROM THE WALLS', kind: 'wall' });
  else {
    // the winner's order in the round that hurt the other side most
    const hurt = r => side === 'attacker' ? r.defenderLost || 0 : r.attackerLost || 0, best = rounds.slice().sort((a, b) => hurt(b) - hurt(a))[0], id = best?.[side + 'Tactics']?.[0];
    out.push({ text: CALL[id] || 'THE LINES MEET', sub: id && TACTICS[id] ? `${rep.winnerName}: ${TACTICS[id].name}` : '', kind: ['charge', 'armored_breakthrough', 'flank'].includes(id) ? 'charge' : 'clash' });
  }
  const mine = (rep.fallen || []).find(f => f.civId === playerId) || (rep.fallen || [])[0];
  if (mine) out.push({ text: `${mine.name.toUpperCase()} FALLS`, sub: mine.civId === playerId ? 'Your commander died with his soldiers' : 'Their commander is dead', kind: 'fall' });
  out.push({ text: String(won ? rep.winRankLabel || 'Victory' : rep.loseRankLabel || 'Defeat').toUpperCase(), sub: rep.highlight || '', kind: won ? 'win' : 'loss', final: true, won });
  return out;
}
const roleOf = u => !u ? 'line' : u.role === 'art' || u.role === 'siege' ? 'artillery' : u.mounted || ['cav', 'lightcav', 'elephant'].includes(u.role) ? 'cavalry' : u.role === 'armor' ? 'armor' : u.ranged ? 'ranged' : 'line';
/** Up to six pictures for one side: its own units where the report names them, else foot soldiers of the age. */
export function troopsOf(rep, units, side) {
  const domain = rep.naval ? 'naval' : 'land', era = rep.eraId || 'ancient';
  const ids = Object.entries(units || {}).filter(([id, n]) => n > 0 && UNIT_BY_ID[id] && !!UNIT_BY_ID[id].naval === !!rep.naval && !UNIT_BY_ID[id].air && UNIT_BY_ID[id].role !== 'support').sort((a, b) => b[1] - a[1]).slice(0, 3).map(x => x[0]);
  const kinds = ids.length ? ids : [rep.naval ? 'ship' : side === 'a' ? 'spear' : 'inf'], out = [];
  for (let i = 0; i < 6; i++) { const id = kinds[i % kinds.length], u = UNIT_BY_ID[id]; out.push(assetFor(domain, u?.era || era, roleOf(u), id, { unitRole: u?.role })); }
  return out;
}
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** Play the moment, then call `done`. Returns false when nothing is shown (reduced motion, or switched off). */
export function playBattleMoment(ui, rep, done) {
  const prefs = ui.prefs || {}, calm = prefs.motion || document.body.classList.contains('no-motion') || window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
  const pid = ui.s.playerId, beats = beatsOf(rep, pid), final = beats.at(-1);
  if (calm || prefs.battleScenes === false) { buzz(prefs, final.kind); return false; }
  const mineAttacks = rep.attackerId === pid, land = terr(rep.territoryId), era = rep.eraId || 'ancient', guns = ['renaissance', 'industrial', 'modern', 'future'].includes(era);
  const bg = combatBackground(rep.naval ? 'naval' : rep.siege ? 'siege' : 'land', era, land?.terrain), mine = troopsOf(rep, rep.openUnits?.[mineAttacks ? 'a' : 'd'], 'a'), theirs = troopsOf(rep, rep.openUnits?.[mineAttacks ? 'd' : 'a'], 'd');
  const row = (list, cls) => `<div class="bm-line ${cls}">${list.map((src, i) => `<i style="background-image:url('${src}');--i:${i};--r:${i % 3}"></i>`).join('')}</div>`;
  const m = document.createElement('div'); m.className = 'battle-moment'; m.dataset.kind = beats[0].kind; m.dataset.won = String(!!final.won); m.dataset.time = rep.circumstance || 'day';
  m.setAttribute('role', 'button'); m.setAttribute('aria-label', 'Battle scene. Tap to skip.');
  m.innerHTML = `<div class="bm-field" style="background-image:url('${bg}')">${row(mine, 'mine')}${row(theirs, 'theirs')}<b class="bm-fx a" style="background-image:url('${FX}${guns || rep.naval ? 'fx_gun_smoke' : guns ? 'fx_gun_smoke' : 'fx_dust'}.webp')"></b><b class="bm-fx b" style="background-image:url('${FX}${rep.siege ? 'fx_ground_explosion' : guns ? 'fx_muzzle_flash' : 'fx_melee_impact'}.webp')"></b></div><div class="bm-words"><small>${esc(rep.name)}</small><strong></strong><span></span></div><em>Tap to skip</em>`;
  let at = -1, timer = null, over = false; const words = m.querySelector('.bm-words'), big = words.querySelector('strong'), sub = words.querySelector('span');
  const finish = () => { if (over) return; over = true; clearTimeout(timer); m.classList.add('out'); setTimeout(() => m.remove(), 160); done?.(); };
  const next = () => {
    at++; const b = beats[at]; if (!b) { finish(); return; }
    m.dataset.beat = b.kind; big.textContent = b.text; sub.textContent = b.sub || ''; words.classList.remove('hit'); void words.offsetWidth; words.classList.add('hit');
    m.classList.toggle('meet', true); m.classList.toggle('done', !!b.final);
    buzz(prefs, b.kind); if (['wall', 'clash', 'charge'].includes(b.kind)) ui.shakeMap?.();
    timer = setTimeout(next, b.final ? 1150 : 950);
  };
  m.addEventListener('click', finish); ui.root.append(m); ui.playCue('battle', era, rep); requestAnimationFrame(() => { m.classList.add('go'); timer = setTimeout(next, 520); });
  return true;
}
