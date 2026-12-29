/**
 * Emblems: one family of command marks for the whole game (CEO, 24 December 2026).
 *
 * The meaning and the shape of a mark never change; the metal it is made of follows the age: clay and copper, bronze,
 * iron, gilded steel, gold, brass, machined steel, light alloy. Where the age has its own painted art it is used first.
 * The rest is drawn here, modelled with a lit face, a shaded side and an edge, so that it reads at 18 pixels.
 *
 * dressGlyphs() replaces the plain typographic signs that pages still write (crossed swords, crown, anchor and so on).
 */
import { phase102Emblem, phase102Arm } from './phase102_art.js';

export const EMBLEM_AGES = ['ancient', 'bronze', 'iron', 'medieval', 'renaissance', 'industrial', 'modern', 'future'];
//             light      face       side       edge       accent
const METAL = {
  ancient:     ['#ffdcae', '#cf8a4f', '#7c4422', '#2a140a', '#b8432c'],
  bronze:      ['#ffe7b0', '#d59a48', '#84521d', '#2b1808', '#2f8c84'],
  iron:        ['#f4f1e6', '#b9b3a3', '#67625a', '#1d1a17', '#b3322b'],
  medieval:    ['#fff4cf', '#d6b35e', '#80602a', '#221706', '#b1252f'],
  renaissance: ['#fff6cf', '#e7be5c', '#91681f', '#251805', '#2c5aa8'],
  industrial:  ['#ffeec4', '#c99b56', '#6d4b22', '#1c1209', '#a53a26'],
  modern:      ['#ffffff', '#c3ccd2', '#6b7881', '#11181d', '#e08a2a'],
  future:      ['#ffffff', '#cfe9f4', '#6c9db6', '#0a1c28', '#38d6f2'],
};
let ready = false;
function defs() {
  if (ready || typeof document === 'undefined') return; ready = true;
  const box = document.createElement('div'); box.setAttribute('aria-hidden', 'true'); box.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
  box.innerHTML = '<svg width="0" height="0"><defs>' + EMBLEM_AGES.map(e => { const [l, f, s, , a] = METAL[e];
    return `<linearGradient id="em-f-${e}" x1=".15" y1="0" x2=".8" y2="1"><stop offset="0" stop-color="${l}"/><stop offset=".42" stop-color="${f}"/><stop offset="1" stop-color="${s}"/></linearGradient>`
      + `<linearGradient id="em-s-${e}" x1="0" y1="0" x2=".3" y2="1"><stop offset="0" stop-color="${f}"/><stop offset="1" stop-color="${s}"/></linearGradient>`
      + `<linearGradient id="em-a-${e}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${a}" stop-opacity=".72"/></linearGradient>`; }).join('') + '</defs></svg>';
  document.body.appendChild(box);
}
/* f: lit face · s: shaded side · a: colour of the age · d: dark cut · h: highlight line · l: dark line */
const p = (k, d, x = '') => `<path class="${k}" d="${d}" ${x}/>`, c = (k, x, y, r) => `<circle class="${k}" cx="${x}" cy="${y}" r="${r}"/>`;
const at = (t, b) => `<g transform="${t}">${b}</g>`;
/** A sword lying along the vertical, point up: fuller, curved cross-guard, wound grip, wheel pommel. */
const SWORD = p('f', 'M24 1L27.6 7V31H20.4V7Z') + p('s', 'M24 1L27.6 7V31H24Z') + p('h', 'M22 9V29') + p('f', 'M13 30.5Q18 33 24 33T35 30.5L36 34.5Q30 37 24 37T12 34.5Z') + p('a', 'M22 37H26V43H22Z') + p('l', 'M22 39L26 38M22 41L26 40M22 43L26 42') + c('f', 24, 45, 2.6);
const GLOBE = c('s', 24, 24, 17) + p('h', 'M7 24H41M24 7V41M24 7Q12 24 24 41M24 7Q36 24 24 41M10 15Q24 21 38 15M10 33Q24 27 38 33');
const PLANE = p('f', 'M24 3Q27 5 27 14L44 27V31L27 26 26 37 32 41V44L24 42 16 44V41L22 37 21 26 4 31V27L21 14Q21 5 24 3Z') + p('s', 'M24 3Q27 5 27 14L44 27V31L27 26 26 37 32 41V44L24 42Z') + p('d', 'M22.6 11Q24 7 25.4 11V16H22.6Z');
const SHIELD = p('f', 'M24 4L40 9V22Q39 36 24 44Q9 36 8 22V9Z') + p('s', 'M24 4L40 9V22Q39 36 24 44Z') + p('a', 'M24 9L35.5 12.6V22Q35 32 24 38.6Q13 32 12.5 22V12.6Z');
const HULL = p('f', 'M4 30H44Q41 40 35 42H13Q7 40 4 30Z') + p('s', 'M4 30H44L42.6 34H5.4Z') + p('h', 'M9 37.5H39');
const DRONE = p('l2', 'M12 12L36 36M36 12L12 36') + [[11, 11], [37, 11], [11, 37], [37, 37]].map(([x, y]) => c('s', x, y, 8) + c('h', x, y, 5.4) + p('f', `M${x - 6} ${y - 1.2}H${x + 6}V${y + 1.2}H${x - 6}Z`)).join('') + p('f', 'M18 17H30L32 24 30 31H18L16 24Z') + c('a', 24, 24, 3.4);
const ART = {
  swords: at('translate(0 1.5) rotate(-40 24 20.5)', SWORD) + at('translate(0 1.5) rotate(40 24 20.5)', SWORD),
  sword: SWORD,
  shield: SHIELD + p('f', 'M22 12H26V20H33V24H26V35H22V24H15V20H22Z'),
  hold: SHIELD + p('f', 'M17 14H22V32H17ZM26 14H31V32H26Z'),
  guard: SHIELD + c('f', 24, 22, 7) + c('d', 24, 22, 3.4) + p('h', 'M24 11V15M24 29V33M13 22H17M31 22H35'),
  move: p('f', 'M4 19H25V9L45 24 25 39V29H4Z') + p('s', 'M4 24H45L25 39V29H4Z') + p('h', 'M7 21.4H27V14'),
  scales: p('f', 'M22.6 6H25.4V40H34V44H14V40H22.6Z') + c('f', 24, 6, 3.4) + p('f', 'M6 12Q15 8 24 11Q33 8 42 12V14.6Q33 11.500 24 14Q15 11.500 6 14.6Z') + p('l', 'M9 14L3 29M9 14L15 29M39 14L33 29M39 14L45 29') + p('s', 'M1 28H17Q16 36 9 36T1 28ZM31 28H47Q46 36 39 36T31 28Z'),
  people: c('s', 11, 17, 6) + c('s', 37, 17, 6) + p('s', 'M1 40Q1 25 11 25T21 40ZM27 40Q27 25 37 25T47 40Z') + c('f', 24, 13, 7.6) + p('f', 'M10 45Q10 23 24 23T38 45Z') + p('a', 'M22 25H26L27.6 37 24 41 20.4 37Z'),
  stall: p('s', 'M7 20H11V45H7ZM37 20H41V45H37Z') + p('f', 'M4 6H44L47 18H1Z') + p('a', 'M12.5 6H20.6L19 18H8.8ZM28 6H36L39.4 18H29.6Z') + p('f', 'M1 18H10.2A4.6 5 0 0 1 1 18ZM10.2 18H19.4A4.6 5 0 0 1 10.2 18ZM19.4 18H28.6A4.6 5 0 0 1 19.4 18ZM28.6 18H37.8A4.6 5 0 0 1 28.6 18ZM37.8 18H47A4.6 5 0 0 1 37.8 18Z') + p('f', 'M9 32H39V44H9Z') + c('a', 17, 30, 3.4) + c('s', 24, 30, 3.4) + c('a', 31, 30, 3.4),
  purse: p('f', 'M17 12Q6 22 6 33Q6 45 24 45T42 33Q42 22 31 12Z') + p('s', 'M31 12Q42 22 42 33Q42 45 24 45Q37 40 34 27Z') + p('f', 'M14 3L20 6 24 2 28 6 34 3 31 11H17Z') + p('a', 'M15 10.500H33V14.500H15Z') + c('d', 24, 29, 7.4) + c('f', 24, 29, 5.4) + p('l', 'M24 25.6V32.4'),
  chest: p('f', 'M4 20Q4 7 15 7H33Q44 7 44 20Z') + p('s', 'M4 20H44V42H4Z') + p('a', 'M10 8H14V42H10ZM34 8H38V42H34Z') + p('f', 'M19 16H29V28H19Z') + c('d', 24, 21, 2.4) + p('d', 'M23 21H25V26H23Z') + p('h', 'M7 24H9M16 24H18M30 24H33'),
  ship: HULL + p('s', 'M23 4H25.6V30H23Z') + p('f', 'M26 6Q44 14 41 27H26Z') + p('s', 'M22 9Q7 16 8 27H22Z') + p('a', 'M23 3L35 5.500 25 8Z'),
  letter: p('f', 'M3 9H45V40H3Z') + p('s', 'M3 40L20 24H28L45 40Z') + p('l', 'M3 10L24 28 45 10') + c('a', 24, 27, 6) + c('f', 24, 27, 2.4),
  withdraw: p('f', 'M44 19H23V9L3 24 23 39V29H44Z') + p('s', 'M44 24H3L23 39V29H44Z') + p('a', 'M38 8H43V16H38ZM38 32H43V40H38Z'),
  spear: p('s', 'M4 41L27 18 30 21 7 44Z') + p('f', 'M45 3L41 23 34 19 25 28 20 23 29 14 25 7Z') + p('s', 'M45 3L41 23 34 19Z') + p('a', 'M20 23L25 28 21 32 16 27Z'),
  standard: p('s', 'M10 5H14V45H10Z') + c('f', 12, 4.6, 3) + p('a', 'M14 8Q22 4 29 8T44 8V27Q37 31 29 27T14 27Z') + p('h', 'M16 10Q22 7 29 10.5T42 10.4') + p('f', 'M29 12L31 16.6 36 17 32.2 20.2 33.4 25 29 22.4 24.6 25 25.8 20.2 22 17 27 16.6Z'),
  helmet: p('f', 'M8 28Q7 9 24 8Q41 9 40 28L36 40H29V27H19V40H12Z') + p('s', 'M24 8Q41 9 40 28L36 40H29V27H24Z') + p('a', 'M21 9Q22 2 30 2Q41 3 43 14Q36 7 27 9Z') + p('d', 'M14 23H22V27H14ZM26 23H34V27H26Z') + p('h', 'M12 27Q12 14 23 12'),
  patrol: c('s', 24, 24, 20) + p('h', 'M24 4V10M24 38V44M4 24H10M38 24H44') + p('a', 'M24 24L35 9A19 19 0 0 1 43 24Z') + c('f', 24, 24, 4) + c('l1', 24, 24, 12),
  blockade: HULL + p('s', 'M23 6H26V30H23Z') + p('f', 'M27 9Q40 15 38 27H27ZM22 12Q10 17 11 27H22Z') + p('a', 'M3 22H45V25.4H3Z') + [9, 19, 29, 39].map(x => c('f', x, 23.7, 2.6)).join(''),
  anchor: c('f', 24, 7.5, 5) + c('d', 24, 7.5, 2) + p('f', 'M22 12H26V37Q33 36 36 29L32 30 39 20 44 31 40 30Q37 43 24 45Q11 43 8 30L4 31 9 20 16 30 12 29Q15 36 22 37Z') + p('s', 'M24 12H26V37Q33 36 36 29L32 30 39 20 44 31 40 30Q37 43 24 45Z') + p('f', 'M14 15H34V19H14Z'),
  rebase: p('s', 'M4 39H44V44H4Z') + p('h', 'M8 41.5H14M19 41.5H25M30 41.5H36') + at('translate(4 -2) rotate(24 24 24) scale(.84)', PLANE),
  plane: PLANE,
  superiority: at('translate(0 -1)', PLANE) + p('a', 'M4 40L24 33 44 40V45L24 38 4 45Z'),
  cas: at('translate(3.6 -2) scale(.85)', PLANE) + c('l1', 24, 38, 7) + p('a', 'M22.8 29H25.2V47H22.8ZM15 36.8H33V39.2H15Z'),
  bombing: at('translate(6 -3) scale(.74)', PLANE) + [13, 24, 35].map((x, i) => p('a', `M${x - 2.6} ${30 + i % 2 * 3}H${x + 2.6}V${39 + i % 2 * 3}Q${x} ${44 + i % 2 * 3} ${x - 2.6} ${39 + i % 2 * 3}Z`)).join(''),
  scout: p('f', 'M2 24Q12 9 24 9T46 24Q36 39 24 39T2 24Z') + p('s', 'M24 9Q36 9 46 24Q36 39 24 39Z') + c('d', 24, 24, 10.5) + c('a', 24, 24, 7.6) + c('d', 24, 24, 3.4) + c('f', 21, 21, 2),
  drones: DRONE,
  airstrike: at('translate(2 -1) rotate(-38 24 24) scale(.86)', PLANE) + p('a', 'M36 31L38.6 36.6 45 34 41 39.4 46 43 39.6 42.6 38 47 35.4 42.4 30 44.4 33.4 39.8 29 36 34.6 36.4Z'),
  missile: at('rotate(38 24 24)', p('f', 'M24 1Q30 8 30 17V35H18V17Q18 8 24 1Z') + p('s', 'M24 1Q30 8 30 17V35H24Z') + p('a', 'M18 15H30V19H18Z') + p('f', 'M18 25L11 34V38L18 35ZM30 25L37 34V38L30 35Z') + p('a', 'M20 36H28L24 47Z')),
  cannon: p('f', 'M8 20L33 7 39 17 15 31Q7 32 6 26Z') + p('s', 'M36 12L39 17 15 31Q7 32 6 26Z') + p('h', 'M11 21L32 10') + c('s', 20, 33, 11) + c('d', 20, 33, 7.6) + p('l3', 'M20 24V42M11 33H29M13.6 26.6L26.4 39.4M26.4 26.6L13.6 39.4') + c('f', 20, 33, 2.8) + p('a', 'M40 7L47 2 44 9 48 11 41 14Z'),
  hammer: at('rotate(-40 24 24)', p('s', 'M21.6 17H26.4V46H21.6Z') + p('l', 'M21.6 38H26.4M21.6 42H26.4') + p('f', 'M11 5H34L41 11 34 18H11Z') + p('s', 'M11 11H41L34 18H11Z') + p('h', 'M14 7.6H32')) + p('a', 'M7 40H41V45H7Z') + p('f', 'M10 34H22V40H10ZM26 34H38V40H26Z'),
  city: p('s', 'M4 44V25L11 20 18 25V44Z') + p('f', 'M15 44V13L24 5 33 13V44Z') + p('s', 'M24 5L33 13V44H24Z') + p('s', 'M30 44V25L37 20 44 25V44Z') + p('d', 'M21 44V35Q24 31 27 35V44ZM19 18H22V23H19ZM26 18H29V23H26ZM8 29H11V34H8ZM37 29H40V34H37Z') + p('a', 'M24 5V-1L31 1.6 24 4Z'),
  expand: at('translate(6 7) scale(.75)', p('s', 'M4 44V25L11 20 18 25V44Z') + p('f', 'M15 44V13L24 5 33 13V44Z') + p('s', 'M30 44V25L37 20 44 25V44Z') + p('d', 'M21 44V35Q24 31 27 35V44Z')) + p('a', 'M2 13L9 3 16 13H11.6V20H6.4V13ZM32 13L39 3 46 13H41.6V20H36.4V13Z'),
  seal: p('f', 'M10 4H35Q41 4 41 10V13H35V36H8V10Q8 6 10 4Z') + p('s', 'M35 10V13H41V10Q41 4 35 4Q37 6 35 10Z') + p('l', 'M13 12H30M13 17H30M13 22H25') + p('a', 'M26 27L29 30 33 29 33 33 37 35 34 38 35 42 31 42 29 46 26 43 22 44 22 40 18 38 21 35 20 31 24 31Z') + c('f', 27.6, 36.6, 3.2),
  crown: p('f', 'M5 13L14 24 24 6 34 24 43 13 39 38H9Z') + p('s', 'M24 6L34 24 43 13 39 38H24Z') + p('s', 'M9 38H39V43H9Z') + c('a', 24, 33, 3) + c('a', 14.6, 33, 2) + c('a', 33.4, 33, 2) + c('f', 5, 12, 2.6) + c('f', 24, 5, 2.8) + c('f', 43, 12, 2.6),
  star: p('f', 'M24 3L30 17.6 45.6 18.6 33.6 28.8 37.4 44 24 35.6 10.6 44 14.4 28.8 2.4 18.6 18 17.6Z') + p('s', 'M24 3L24 25 45.6 18.6 33.6 28.8 24 25 37.4 44 24 35.6 24 25 10.6 44 14.4 28.8 24 25 2.4 18.6 18 17.6 24 25Z', 'opacity=".55"'),
  medal: p('a', 'M13 2H22L26 18H18ZM35 2H26L22 18H30Z') + c('f', 24, 31, 14) + c('s', 24, 31, 10.4) + at('translate(12.6 19.6) scale(.475)', p('f', 'M24 3L30 17.6 45.6 18.6 33.6 28.8 37.4 44 24 35.6 10.6 44 14.4 28.8 2.4 18.6 18 17.6Z')),
  gear: p('f', 'M20 3H28L29 9 33.6 11 39 7.6 44 13 40 18 41.6 22.6 47 24V28L41 30 39 34 42 39.6 37 44 32 40.4 28 42 26.6 47H21L19.4 42 15 40.4 10 43.6 4.6 38.6 8 34 6.6 30 1 28V22L6.8 20.6 8.6 16 5.4 11 11 6 15.6 9 19 7.8Z') + c('d', 24, 25, 9) + c('s', 24, 25, 6.4) + c('d', 24, 25, 2.6),
  scroll: p('s', 'M10 8Q10 3 15 3H40Q44 3 44 8T40 13H15') + p('f', 'M10 8V38Q10 45 17 45H38V13H15Q10 13 10 8Z') + p('l', 'M16 20H32M16 26H32M16 32H27') + p('a', 'M31 33H36V45L33.5 42 31 45Z'),
  coins: [[15, 38], [15, 32], [15, 26], [33, 38], [33, 31], [33, 24], [33, 17]].map(([x, y]) => `<ellipse class="s" cx="${x}" cy="${y}" rx="12" ry="5"/><ellipse class="f" cx="${x}" cy="${y - 2}" rx="12" ry="5"/>`).join('') + '<ellipse class="h" cx="33" cy="15" rx="7.6" ry="2.7"/><ellipse class="h" cx="15" cy="24" rx="7.6" ry="2.7"/>',
  map: p('f', 'M3 10L17 5V39L3 44Z') + p('s', 'M17 5L31 10V44L17 39Z') + p('f', 'M31 10L45 5V39L31 44Z') + p('l', 'M7 32Q12 22 20 26T38 14', 'stroke-dasharray="3 2.6"') + p('a', 'M35 9L38 12 41 9 43 11 40 14 43 17 41 19 38 16 35 19 33 17 36 14 33 11Z'),
  clock: c('f', 24, 24, 20) + c('d', 24, 24, 15.6) + p('h', 'M24 11V15M24 33V37M11 24H15M33 24H37') + p('f', 'M22.6 14H25.4V23L32 28 30.4 30.4 22.6 25Z'),
  fire: p('f', 'M25 2Q40 15 32 21Q38 20 39 14Q46 28 39 38Q34 46 24 46T9 38Q3 25 14 15Q13 24 18 24Q26 14 25 2Z') + p('a', 'M25 22Q34 31 29 36Q34 36 33 41Q29 45 24 45T14 40Q13 33 20 29Q19 34 22 34Q26 29 25 22Z'),
  faith: p('f', 'M17.500 2Q24 5 30.500 2Q28 8 28.200 14Q35 14.200 41 11.500Q38.500 17.500 41 23.500Q35 20.800 28.200 21Q28 35 31.800 46.500Q24 43.500 16.200 46.500Q20 35 19.800 21Q13 20.800 7 23.500Q9.500 17.500 7 11.500Q13 14.200 19.800 14Q20 8 17.500 2Z') + p('s', 'M24 3.300Q27.500 3.300 30.500 2Q28 8 28.200 14Q35 14.200 41 11.500Q38.500 17.500 41 23.500Q35 20.800 28.200 21Q28 35 31.800 46.500Q28 45 24 45Z') + c('a', 24, 17.500, 4.600) + p('h', 'M20.200 5Q22 11 21.300 15M10 14.200Q15 16 21 15.500'),
  target: c('f', 24, 24, 20) + c('a', 24, 24, 15.4) + c('f', 24, 24, 10.6) + c('a', 24, 24, 6) + p('d', 'M23 2H25V10H23ZM23 38H25V46H23ZM2 23H10V25H2ZM38 23H46V25H38Z'),
  hands: p('a', 'M1 14L10 11 15 31 5 34ZM47 14L38 11 33 31 43 34Z') + p('f', 'M10 14Q18 11 24 15Q30 11 38 14L34 30Q28 38 24 38T14 30Z') + p('l', 'M24 15L18 22Q20 26 24 23L33 31M29 34L24 29M25 37L20 31'),
  bolt: p('f', 'M29 2L8 27H21L16 46 40 19H26Z') + p('s', 'M29 2L26 19H40L16 46 21 27Z', 'opacity=".6"'),
  atom: c('f', 24, 24, 21) + c('d', 24, 24, 18) + [0, 120, 240].map(r => at(`rotate(${r} 24 24)`, p('a', 'M24 24L15.6 9.4A17 17 0 0 1 32.4 9.4Z'))).join('') + c('d', 24, 24, 5) + c('f', 24, 24, 3.4),
  castle: p('f', 'M4 14V5H10V10H14V5H20V16H28V5H34V10H38V5H44V14L41 18V44H7V18Z') + p('s', 'M28 16V5H34V10H38V5H44V14L41 18V44H24V16Z') + p('d', 'M19 44V33Q24 25 29 33V44ZM12 22H15V29H12ZM33 22H36V29H33Z'),
  up: p('f', 'M24 4L43 24H32V44H16V24H5Z') + p('s', 'M24 4L43 24H32V44H24Z'),
  plus: p('f', 'M18 4H30V18H44V30H30V44H18V30H4V18H18Z') + p('s', 'M24 4H30V18H44V30H30V44H24Z', 'opacity=".55"'),
  cross: at('rotate(45 24 24)', p('f', 'M20 4H28V20H44V28H28V44H20V28H4V20H20Z')),
  lock: p('l3', 'M14 22V14Q14 5 24 5T34 14V22') + p('f', 'M8 20H40V44H8Z') + p('s', 'M24 20H40V44H24Z') + c('d', 24, 30, 3.4) + p('d', 'M22.6 31H25.4V38H22.6Z'),
  lens: c('s', 19, 19, 16) + c('d', 19, 19, 11.6) + p('h', 'M11 18Q12 11 19 10.6') + p('f', 'M29 33L33 29 46 41 41 46Z'),
  rail: p('f', 'M8 8Q8 3 14 3H34Q40 3 40 8V33L34 38H14L8 33Z') + p('d', 'M12 9H36V20H12Z') + c('a', 15, 28, 2.8) + c('a', 33, 28, 2.8) + p('l3', 'M13 38L6 46M35 38L42 46M10 42H38'),
  speech: p('f', 'M8 28H20L23 14H40V20H27L25 28H40V45H8Z') + p('s', 'M24 28H40V45H24Z') + c('a', 35, 10, 5) + p('h', 'M42 4Q46 10 42 16'),
  ballot: p('s', 'M6 24H42V45H6Z') + p('f', 'M3 20H45V26H3Z') + p('d', 'M15 22H33V24H15Z') + p('a', 'M16 3H32V22H16Z') + p('h', 'M19.6 11L23 15 29 7'),
  dove: p('f', 'M3 10Q14 8 22 17Q26 5 43 3Q42 20 33 27Q30 38 17 39L9 45 11 36Q5 31 6 24Q14 26 17 22Q11 15 3 10Z') + p('l', 'M22 17Q25 24 33 27') + c('d', 13, 28.6, 1.2) + p('a', 'M8 33Q2 35 1 42Q8 41 10 36Z'),
  vacant: p('s', 'M7 45V38Q9 29 18 28H30Q39 29 41 38V45Z') + c('s', 24, 16, 10) + p('h', 'M18 13Q20 9 25 9'),
  ladder: p('f', 'M12 3H17V45H12ZM31 3H36V45H31Z') + p('s', 'M12 9H36V13H12ZM12 18H36V22H12ZM12 27H36V31H12ZM12 36H36V40H12Z'),
  globe: GLOBE, wheat: p('s', 'M22.6 14H25.4V46H22.6Z') + [0, 8, 16].map(y => p('f', `M24 ${20 + y}Q14 ${19 + y} 12 ${9 + y}Q22 ${10 + y} 24 ${20 + y}ZM24 ${20 + y}Q34 ${19 + y} 36 ${9 + y}Q26 ${10 + y} 24 ${20 + y}Z`)).join('') + p('f', 'M24 13Q18 7 24 1Q30 7 24 13Z'),
};
/** Which painted emblem of the age stands for an action. */
const PAINTED = { move: 'move', attack: 'attack', defend: 'defend', raid: 'raid', front: 'front', bombard: 'guns', missile: 'missiles', drones: 'drones' };
const DRAWN = { move: 'move', attack: 'swords', defend: 'shield', raid: 'fire', front: 'swords', manage: 'standard', build: 'hammer', recruit: 'helmet', govern: 'crown', bombard: 'cannon', missile: 'missile', superiority: 'superiority' };
export const hasEmblem = k => !!ART[DRAWN[k] || k];
/** The engraved emblem alone, as SVG. */
export function engraved(k, era = 'iron') {
  defs(); const e = METAL[era] ? era : 'iron';
  return `<svg class="em em-${e}" viewBox="-1 -1 50 50" aria-hidden="true" focusable="false">${ART[DRAWN[k] || k] || ART.standard}</svg>`;
}
/** The best emblem the age has for this action: painted if there is one, otherwise engraved. */
export function emblem(k, era = 'iron') {
  if (PAINTED[k]) { const own = ['guns', 'missiles', 'drones'].includes(PAINTED[k]) ? phase102Arm(PAINTED[k], era) : phase102Emblem(k, era); if (own && !String(own).startsWith('data:')) return `<img class="em em-art" src="${own}" alt="" draggable="false">`; }
  return engraved(k, era);
}

/* ---------- plain signs in text become emblems ---------- */
const SIGNS = { '✝': 'faith', '⚔': 'swords', '⚓': 'anchor', '✈': 'plane', '★': 'star', '⚙': 'gear', '🏛': 'city', '👑': 'crown', '⚑': 'standard', '🛡': 'hold', '📜': 'scroll', '💰': 'coins', '🗺': 'map', '◷': 'clock', '🔥': 'fire', '🎯': 'target', '🤝': 'hands', '⚡': 'bolt', '☢': 'atom', '🚀': 'missile', '🏰': 'castle', '⬆': 'up', '🔒': 'lock', '🎖': 'medal', '⚒': 'hammer', '🔨': 'hammer', '☮': 'dove', '🌾': 'wheat', '🌍': 'globe', '🌐': 'globe', '🔭': 'lens', '📣': 'speech', '🗳': 'ballot', '🛰': 'patrol' };
const FIND = new RegExp('(' + Object.keys(SIGNS).join('|') + ')\\uFE0F?', 'u');
const SPLIT = new RegExp('(' + Object.keys(SIGNS).join('|') + ')\\uFE0F?', 'gu');
export function dressGlyphs(root, era) {
  if (!root || root.nodeType === 3 && !FIND.test(root.data)) return;
  const list = [];
  if (root.nodeType === 3) list.push(root);
  else if (root.nodeType === 1) { if (!FIND.test(root.textContent)) return; const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); while (w.nextNode()) if (FIND.test(w.currentNode.data)) list.push(w.currentNode); }
  for (const t of list) {
    if (!t.parentElement || t.parentElement.closest('textarea,input,option,select,[data-plain],svg')) continue;
    const f = document.createDocumentFragment(); let i = 0;
    for (const m of t.data.matchAll(SPLIT)) { if (m.index > i) f.append(t.data.slice(i, m.index)); const s = document.createElement('span'); s.className = 'em-in'; s.innerHTML = engraved(SIGNS[m[1]], era); f.append(s); i = m.index + m[0].length; }
    if (i < t.data.length) f.append(t.data.slice(i)); t.replaceWith(f);
  }
}
/** Keep dressing whatever the game adds to the page. */
export function watchGlyphs(root, eraOf) {
  if (typeof MutationObserver === 'undefined' || !root?.isConnected) return null;
  const seen = new MutationObserver(list => { const era = eraOf(); for (const m of list) for (const n of m.addedNodes) if (n.nodeType === 3 || n.nodeType === 1 && !n.classList?.contains('em-in')) dressGlyphs(n, era); });
  seen.observe(root, { childList: true, subtree: true }); dressGlyphs(root, eraOf()); return seen;
}
/** Crossed swords on the map canvas: blades, guards and grips, never a pair of crosses. */
export function drawSwords(ctx, x, y, size, color = '#fff', edge = 'rgba(0,0,0,.6)') {
  ctx.save(); ctx.translate(x, y); ctx.scale(size / 24, size / 24); ctx.lineJoin = 'round';
  for (const turn of [-.76, .76]) {
    ctx.save(); ctx.rotate(turn); ctx.beginPath();
    ctx.moveTo(0, -13); ctx.lineTo(1.9, -9.6); ctx.lineTo(1.9, 4); ctx.lineTo(6, 3.2); ctx.lineTo(6.4, 5.6); ctx.lineTo(1.3, 6.6); ctx.lineTo(1.3, 10.4);
    ctx.arc(0, 11.6, 1.9, -.7, Math.PI + .7); ctx.lineTo(-1.3, 6.6); ctx.lineTo(-6.4, 5.6); ctx.lineTo(-6, 3.2); ctx.lineTo(-1.9, 4); ctx.lineTo(-1.9, -9.6); ctx.closePath();
    ctx.fillStyle = color; ctx.strokeStyle = edge; ctx.lineWidth = 1.6; ctx.stroke(); ctx.fill(); ctx.restore();
  }
  ctx.restore();
}
export const EMBLEM_CSS = EMBLEM_AGES.map(e => `.em-${e}{--ed:${METAL[e][3]};--hi:${METAL[e][0]};--ac:${METAL[e][4]}}.em-${e} .f{fill:url(#em-f-${e})}.em-${e} .s{fill:url(#em-s-${e})}.em-${e} .a{fill:url(#em-a-${e})}`).join('')
  + '.em{width:1.35em;height:1.35em;vertical-align:-.28em;overflow:visible;filter:drop-shadow(0 1px 1px rgba(0,0,0,.55))}.em path,.em circle,.em ellipse{stroke:var(--ed);stroke-width:1.5;stroke-linejoin:round;stroke-linecap:round}.em .d{fill:var(--ed);stroke:none}'
  + '.em .h{fill:none;stroke:var(--hi);stroke-width:1.5;opacity:.8}.em .l{fill:none;stroke:var(--ed);stroke-width:1.5}.em .l1{fill:none;stroke:var(--hi);stroke-width:1.4}.em .l2{fill:none;stroke:var(--ed);stroke-width:5}.em .l3{fill:none;stroke:var(--ed);stroke-width:3}.em-in{display:inline-block;line-height:0}.em-art{object-fit:contain}';
export const EMBLEM_NAMES = Object.keys(ART);

export function dressStyle() { if (typeof document === 'undefined' || !document.head || document.getElementById('emblem-css')) return; defs(); const s = document.createElement('style'); s.id = 'emblem-css'; s.textContent = EMBLEM_CSS; document.head.append(s); }
