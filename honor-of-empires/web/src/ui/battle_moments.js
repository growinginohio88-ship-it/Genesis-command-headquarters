/**
 * Battle moments (27 Dec 2026): three seconds between the turn and the battle report in which the fight is felt. The two
 * lines meet on their own ground, the tactic that decided it is called out, walls break, commanders fall. Everything shown
 * happened in the simulation: the ground, the troops, the tactics and the losses all come from the report. A tap skips it.
 */
import { TACTICS, tacticBeats } from '../data/rules.js';
import { flagSvg, eraBannerArt } from './art.js';

/** Short pulses in milliseconds: buzz, rest, buzz. Works where the phone and the player allow it. */
export const BUZZ = { tap: 8, clash: [30, 40, 30], charge: [15, 25, 15, 25, 15, 25, 60], wall: [120, 40, 160], fall: [200, 80, 60], win: [30, 60, 30, 60, 90], loss: [220], impact: 45 };
export function buzz(prefs, kind) { if (prefs?.vibration === false) return false; try { return !!navigator.vibrate?.(BUZZ[kind] || kind); } catch { return false; } }

const CALL = {
  charge: 'CHARGE!', hold: 'THE LINE HOLDS', flank: 'FROM THE FLANK!', skirmish: 'ARROWS AND STONES', loose_formation: 'SPREAD OUT!', spear_wall: 'SPEARS UP!', shield_wall: 'SHIELD WALL!', feigned_retreat: 'IT WAS A TRAP!',
  volley_fire: 'FIRE!', trench_defense: 'OVER THE TOP!', armored_breakthrough: 'TANKS THROUGH!', defense_in_depth: 'DEFENSE IN DEPTH', engine_volley: 'LOOSE THE ENGINES!', breaking_barrage: 'THE ENGINES STRIKE', grand_battery: 'THE GRAND BATTERY', creeping_barrage: 'BEHIND THE BARRAGE', precision_fires: 'TARGET DESTROYED', rail_barrage: 'RAIL BARRAGE', dispersed_cells: 'EVERYWHERE AT ONCE',
  boarding: 'BOARD THEM!', escort_screen: 'THE SCREEN HOLDS', standoff_fire: 'BROADSIDE!', wolfpack: 'WOLFPACK', asw_hunt: 'DEPTH CHARGES!', carrier_strike: 'AIRCRAFT INBOUND', missile_salvo: 'MISSILES AWAY',
};
const winnerSide = rep => rep.winnerId === rep.attackerId ? 'attacker' : 'defender';
/** The price on both sides, in soldiers. */
function tollOf(rep, pid) { const lost = x => Math.max(0, Math.round((x?.deployed || 0) - (x?.remaining ?? x?.deployed ?? 0))), n = x => x.toLocaleString('en-US'), mine = rep.attackerId === pid ? rep.att : rep.def, theirs = rep.attackerId === pid ? rep.def : rep.att; return mine?.deployed && theirs?.deployed && !rep.naval ? `We lost ${n(lost(mine))}. They lost ${n(lost(theirs))}.` : ''; }
/** What to call out, in order: [{ text, sub, kind }]. At most three beats, the outcome last. */
export function beatsOf(rep, playerId) {
  const won = rep.winnerId === playerId, out = [], side = winnerSide(rep);
  if (rep.siege) out.push(rep.attackerWins ? { text: /starv/i.test(rep.tacticText || '') ? 'THE GATES OPEN' : /breach/i.test(rep.tacticText || '') ? 'THE WALL IS BREACHED!' : 'INTO THE CITY!', kind: 'wall' } : { text: 'THROWN BACK FROM THE WALLS', kind: 'wall' });
  else {
    const shown = tacticsShown(rep), id = shown[side], other = shown[side === 'attacker' ? 'defender' : 'attacker'], a = TACTICS[id]?.name, b = TACTICS[other]?.name;
    // Say why: this line is where a player learns what beats what.
    const why = a && b && tacticBeats(id, other) ? `${a} beats ${b}` : a && b && tacticBeats(other, id) ? `${b} beats ${a}, but they were too strong` : a && b ? `${a} against ${b}` : '';
    out.push({ text: CALL[id] || 'THE LINES MEET', sub: why, tone: why.includes(' beats ') && !why.includes('too strong') ? (won ? 'good' : 'bad') : '', kind: ['charge', 'armored_breakthrough', 'flank'].includes(id) ? 'charge' : 'clash' });
  }
  const mine = (rep.fallen || []).find(f => f.civId === playerId) || (rep.fallen || [])[0];
  if (mine) out.push({ text: `${mine.name.toUpperCase()} FALLS`, sub: mine.civId === playerId ? 'Your commander died with his soldiers' : 'Their commander is dead', kind: 'fall' });
  out.push({ text: String(won ? rep.winRankLabel || 'Victory' : rep.loseRankLabel || 'Defeat').toUpperCase(), sub: tollOf(rep, playerId) || rep.highlight || '', kind: won ? 'win' : 'loss', final: true, won });
  return out;
}
/** The tactics of the round that decided it: what each side is seen doing. A storm has its own picture. */
export function tacticsShown(rep) {
  if (rep.siege) return { attacker: 'storm', defender: 'hold' };
  const side = winnerSide(rep), rounds = (rep.phases || []).filter(r => r.phase !== 'withdrawal'), hurt = r => side === 'attacker' ? r.defenderLost || 0 : r.attackerLost || 0, best = rounds.slice().sort((a, b) => hurt(b) - hurt(a))[0];
  return { attacker: best?.attackerTactics?.[0] || 'standard', defender: best?.defenderTactics?.[0] || 'standard' };
}
/** A completed outcome uses measured report statistics. */
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const format=n=>Math.max(0,Math.round(Number(n)||0)).toLocaleString('en-US');
export function outcomeSummary(rep,pid){
 const involved=[rep.attackerId,rep.defenderId].includes(pid),won=rep.winnerId===pid;
 const title=involved?(won?rep.winRankLabel||'Victory':rep.loseRankLabel||'Defeat'):'Battle concluded';
 const sides=[['attacker',rep.att],['defender',rep.def]].map(([who,stats])=>({id:rep[who+'Id'],name:rep[who+'Name']||rep[who+'Id']||'Unknown',lost:stats?.lost??(stats?.deployed!=null&&stats?.remaining!=null?Math.max(0,stats.deployed-stats.remaining):null),killed:stats?.killed,captured:stats?.captured}));
 return {title,won,involved,sides,domain:rep.naval?'naval':rep.siege?'siege':'land'};
}
/** A completed battle is a result, not a second simulated clash. The actual
 * tactical replays remain on the battle/siege/air/naval/orbital screens. */
export function playBattleMoment(ui,rep,done){
 const prefs=ui.prefs||{},summary=outcomeSummary(rep,ui.s.playerId);
 if(prefs.battleScenes===false||prefs.motion||document.body.classList.contains('no-motion')||globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches)return false;
 const m=document.createElement('div'),era=rep.sceneEraId||rep.eraId||'ancient';m.className='battle-moment u10-outcome go';m.dataset.beat=summary.involved?(summary.won?'win':'loss'):'result';m.style.setProperty('--age',`url('${new URL(eraBannerArt(era),document.baseURI).href}')`);
 m.setAttribute('role','button');m.tabIndex=0;m.setAttribute('aria-label','Battle outcome. Continue to report.');
 const side=x=>`<div class="u10-result-side"><div>${ui.st.civilizations[x.id]?flagSvg(ui.st.civilizations[x.id],'sm'):''}<b>${esc(x.name)}</b></div>${x.id===rep.winnerId?'<small>WINNER</small>':''}<p>${x.lost==null?'Losses not recorded':format(x.lost)+(rep.naval?' personnel lost':' troops lost')}</p>${x.killed!=null?`<small>${format(x.killed)} killed</small>`:''}${x.captured?`<small> · ${format(x.captured)} captured</small>`:''}</div>`;
 m.innerHTML=`<div class="bm-words"><small>${esc(rep.name||'Battle report')}</small><strong>${esc(summary.title)}</strong><span>${esc(rep.winnerName||rep.winnerId||'')} ${rep.siege&&rep.attackerWins?'takes the city':'wins the battle'}</span></div><div class="u10-result-grid">${summary.sides.map(side).join('')}</div><em>Tap to view report</em>`;
 let closed=false,timer;const finish=()=>{if(closed)return;closed=true;clearTimeout(timer);const live=m.isConnected;m.remove();if(live)done?.();};
 m.addEventListener('click',finish);m.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();finish();}});ui.root.append(m);buzz(prefs,summary.involved?(summary.won?'win':'loss'):'tap');timer=setTimeout(finish,2300);return true;
}
