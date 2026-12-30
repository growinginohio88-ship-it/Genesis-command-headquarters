// The flags that real states flew in the year a campaign opens (AD 2026, AD 1871), and the arms or banners of the
// better known realms of 1200 and 1600. Drawn on the 36 x 24 cloth used by art.js; small details are simplified so
// they still read on a map marker. A realm whose flag is not known keeps the heraldic design art.js gives it.
import { detailedCharge } from './phase101_art.js';

const R = (x, y, w, h, c) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}"/>`;
const F = c => R(0, 0, 36, 24, c);
const P = (d, c, extra = '') => `<path d="${d}" fill="${c}"${extra}/>`;
const L = (d, c, w, extra = '') => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}"${extra}/>`;
const C = (x, y, r, c) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
const ring = (x, y, r, c, w) => `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${c}" stroke-width="${w}"/>`;
/** Stripes from top to bottom (H) or hoist to fly (V); a stripe is a colour or [colour, share]. */
const bands = (list, vertical) => {
  const parts = list.map(q => Array.isArray(q) ? q : [q, 1]), sum = parts.reduce((n, q) => n + q[1], 0), size = vertical ? 36 : 24; let at = 0;
  return parts.map(([c, n]) => { const d = n / sum * size, a = at; at += d; return vertical ? R(+a.toFixed(2), 0, +(d + .05).toFixed(2), 24, c) : R(0, +a.toFixed(2), 36, +(d + .05).toFixed(2), c); }).join('');
};
const H = (...list) => bands(list, false), V = (...list) => bands(list, true);
/** A star of n points; turn is in degrees. */
const S = (x, y, r, c, n = 5, inner = .382, turn = 0) => `<polygon fill="${c}" points="${Array.from({ length: n * 2 }, (_, i) => { const a = -Math.PI / 2 + turn * Math.PI / 180 + i * Math.PI / n, k = i % 2 ? r * inner : r; return (x + Math.cos(a) * k).toFixed(2) + ',' + (y + Math.sin(a) * k).toFixed(2); }).join(' ')}"/>`;
const stars = (list, r, c) => list.map(([x, y]) => S(x, y, r, c)).join('');
const moon = (x, y, r, c, ground, dx = r * .3, dy = 0, k = .8) => C(x, y, r, c) + C(x + dx, y + dy, r * k, ground);
const hoist = (c, w = 12) => P(`M0 0L${w} 12L0 24Z`, c);
const cross = (ground, c, w = 4) => F(ground) + R(18 - w / 2, 0, w, 24, c) + R(0, 12 - w / 2, 36, w, c);
const nordic = (ground, c) => F(ground) + R(10, 0, 4, 24, c) + R(0, 10, 36, 4, c);
const saltire = (ground, c, w = 4) => F(ground) + L('M0 0L36 24M36 0L0 24', c, w);
const jack = F('#012169') + L('M0 0L36 24M36 0L0 24', '#fff', 5) + L('M0 0L36 24M36 0L0 24', '#c8102e', 1.8) + L('M18 0V24M0 12H36', '#fff', 8) + L('M18 0V24M0 12H36', '#c8102e', 4.8);
// clipped by a nested picture, or the thick diagonals would run past the corner
const canton = `<svg x="0" y="0" width="18" height="12" viewBox="0 0 36 24">${jack}</svg>`;
/** A heraldic animal or badge, scaled about the middle of the cloth and moved. */
const arms = (motif, c, k = 1, x = 18, y = 12) => `<g transform="translate(${x} ${y}) scale(${k}) translate(-18 -12)">${detailedCharge(motif, c, c)}</g>`;
const crown = (c, x, y, k = .42) => arms('crown', c, k, x, y);
/** The red and blue circle of Korea, and one of the four signs around it (m: which of the three lines are broken). */
const taegeuk = (x, y, r) => `<g transform="rotate(34 ${x} ${y})">` + C(x, y, r, '#24508f') + P(`M${x - r} ${y}A${r} ${r} 0 0 1 ${x + r} ${y}A${r / 2} ${r / 2} 0 0 0 ${x} ${y}A${r / 2} ${r / 2} 0 0 1 ${x - r} ${y}Z`, '#c8102e') + '</g>';
const trigram = (x, y, a, m) => `<g transform="rotate(${90 + a} ${x} ${y})">` + [0, 1, 2].map(i => { const yy = +(y - 1.9 + i * 1.5).toFixed(2); return m === 7 || !(m >> i & 1) && m !== 0 ? R(x - 2.5, yy, 5, .9, '#111') : R(x - 2.5, yy, 2.1, .9, '#111') + R(x + .4, yy, 2.1, .9, '#111'); }).join('') + '</g>';
const castle = (c, door) => P('M11 20V9H13V11H15V6H17V4H19V6H21V11H23V9H25V20Z', c) + P('M16.3 20V16Q18 13.6 19.7 16V20Z', door);
const shield = (x, y, c, k = 1, edge = '') => P(`M${x - 3 * k} ${y - 3.6 * k}h${6 * k}v${3.8 * k}q0 ${3 * k} ${-3 * k} ${4.2 * k}q${-3 * k} ${-1.2 * k} ${-3 * k} ${-4.2 * k}Z`, c, edge ? ` stroke="${edge}" stroke-width=".7"` : '');
const checks = (x, y, w, h, cols, rows, a, b) => R(x, y, w, h, a) + Array.from({ length: cols * rows }, (_, i) => ((i % cols) + Math.floor(i / cols)) % 2 ? R(+(x + (i % cols) * w / cols).toFixed(2), +(y + Math.floor(i / cols) * h / rows).toFixed(2), +(w / cols).toFixed(2), +(h / rows).toFixed(2), b) : '').join('');
const keys = (a, b) => L('M13 19L22 7M13 19l-2-1.5M15 16.4l-1.8-1.4', a, 1.7) + L('M23 19L14 7M23 19l2-1.5M21 16.4l1.8-1.4', b, 1.7) + ring(23.4, 5.4, 1.9, a, 1.3) + ring(12.6, 5.4, 1.9, b, 1.3);
const rays = (x, y, r, end, n, c, w) => L(Array.from({ length: n }, (_, i) => { const a = i * 2 * Math.PI / n; return `M${(x + Math.cos(a) * r).toFixed(2)} ${(y + Math.sin(a) * r).toFixed(2)}L${(x + Math.cos(a) * end).toFixed(2)} ${(y + Math.sin(a) * end).toFixed(2)}`; }).join(''), c, w);
const arc = (n, x, y, r, from, to, size, c) => Array.from({ length: n }, (_, i) => { const a = (from + (to - from) * (n === 1 ? .5 : i / (n - 1))) * Math.PI / 180; return S(+(x + Math.cos(a) * r).toFixed(2), +(y + Math.sin(a) * r).toFixed(2), size, c); }).join('');

/* Designs shared by two ages. */
const tunisia = c => F(c) + C(18, 12, 6.2, '#fff') + moon(17.4, 12, 4.4, c, '#fff', 1.2) + S(19.3, 12, 2.5, c, 5, .382, -90);
const uruguay = () => H(...Array.from({ length: 9 }, (_, i) => i % 2 ? '#0038a8' : '#fff')) + R(0, 0, 13.4, 13.4, '#fff') + rays(6.7, 6.7, 2.4, 5.4, 16, '#fcd116', 1) + C(6.7, 6.7, 2.7, '#fcd116');
const paraguay = () => H('#d52b1e', '#fff', '#0038a8') + ring(18, 12, 3, '#2a7a44', .9) + S(18, 12, 1.7, '#e5b92c');
const honduras = () => H('#0073cf', '#fff', '#0073cf') + stars([[18, 12], [13.6, 10], [22.4, 10], [13.6, 14], [22.4, 14]], 1.4, '#0073cf');
const costaRica = () => H(['#002b7f', 1], ['#fff', 1], ['#ce1126', 2], ['#fff', 1], ['#002b7f', 1]);
const liberia = () => H(...Array.from({ length: 11 }, (_, i) => i % 2 ? '#fff' : '#bf0a30')) + R(0, 0, 11, 10.9, '#002868') + S(5.5, 5.6, 3.7, '#fff');
const qatar = c => F(c) + P(`M0 0H11${Array.from({ length: 9 }, (_, i) => `L14.6 ${((i + .5) * 24 / 9).toFixed(2)}L11 ${((i + 1) * 24 / 9).toFixed(2)}`).join('')}H0Z`, '#fff');
const mexico = () => V('#006847', '#fff', '#ce1126') + arms('eagle', '#7a5230', .5, 18, 11.4) + L('M14.6 14.8Q18 17.6 21.4 14.8', '#3f7d3a', 1);

const FLAGS = {
  /* ---------- 1930 ---------- */
  interwar: {
    dominion_of_new_zealand: () => { const at = [[27, 5.6], [31, 10], [23.6, 11.2], [27.4, 18]]; return F('#012169') + canton + stars(at, 2.4, '#fff') + stars(at, 1.6, '#c8102e'); },
    kingdom_of_iraq: () => H('#111', '#fff', '#007a3d') + P('M0 0H11L15 6V18L11 24H0Z', '#ce1126') + stars([[6.4, 8], [6.4, 16]], 2.3, '#fff'),
    french_indochina: () => F('#f7d13d') + V('#0055a4', '#fff', '#ef4135').replace(/^/, '<svg x="0" y="0" width="18" height="12" viewBox="0 0 36 24">') + '</svg>',
    xinjiang: () => F('#d52b1e') + [0, 90, 180, 270].map(a => `<path transform="rotate(${a} 18 12)" d="M18 12L15.6 3.6H20.4Z" fill="${a % 180 ? '#fff' : '#fcd116'}"/>`).join('') + C(18, 12, 2.6, '#1f4fa3'),
    tibet: () => Array.from({ length: 12 }, (_, i) => { const a = i * Math.PI / 6, b = a + Math.PI / 6, q = t => `${(18 + Math.cos(t) * 30).toFixed(1)} ${(14 + Math.sin(t) * 30).toFixed(1)}`; return P(`M18 14L${q(a)}L${q(b)}Z`, i % 2 ? '#c8102e' : '#1f3f8f'); }).join('') + C(18, 13, 4, '#fcd116') + P('M4 24L18 11L32 24Z', '#fff'),
    czechoslovakia: () => H('#fff', '#d7141a') + hoist('#11457e', 18),
    kingdom_of_yugoslavia: () => H('#0c4076', '#fff', '#c6363c'),
    kingdom_of_romania: () => V('#002b7f', '#fcd116', '#ce1126') + crown('#8a1f24', 18, 12, .34),
    kingdom_of_hungary: () => H('#ce2939', '#fff', '#477050') + shield(18, 12.4, '#ce2939', 1.2, '#d9a520') + crown('#d9a520', 18, 6.6, .22),
    republic_of_austria: () => H('#ef3340', '#fff', '#ef3340'),
    kingdom_of_bulgaria: () => H('#fff', '#00966e', '#d62612'),
    kingdom_of_albania: () => F('#c8102e') + arms('double eagle', '#111', 1) + crown('#f2c230', 18, 3.4, .22),
    estonia: () => H('#0072ce', '#111', '#fff'), latvia: () => H(['#9e3039', 2], ['#fff', 1], ['#9e3039', 2]), lithuania: () => H('#fdb913', '#006a44', '#c1272d'),
    kingdom_of_denmark: () => nordic('#c8102e', '#fff'), luxembourg: () => H('#ef3340', '#fff', '#00a3e0'),
    kingdom_of_yemen: () => F('#c8102e') + L('M9 15.6Q18 12.4 27 14.6', '#fff', 1.5) + stars([[8, 5], [28, 5], [8, 20], [28, 20], [18, 7]], 1.5, '#fff'),
    muscat_and_oman: () => F('#c8102e') + arms('ship', '#fff', .72),
    kingdom_of_afghanistan: () => V('#111', '#c8102e', '#007a36') + castle('#fff', '#c8102e').replace(/^/, '<g transform="translate(18 12) scale(.52) translate(-18 -12)">') + '</g>',
    bhutan: () => P('M0 0H36L0 24Z', '#ffd520') + P('M36 0V24H0Z', '#c8102e') + L('M6 19Q10 13 14 15.4T21 11.2T30 5.4', '#3f7d3a', 2.4),
    ethiopian_empire: () => H('#078930', '#fcdd09', '#da121a') + arms('lion', '#8a5a14', .5, 18, 12),
    liberia, paraguay, uruguay, honduras, costa_rica: costaRica,
    bolivia: () => H('#d52b1e', '#f9e300', '#007934'), ecuador: () => H(['#ffdd00', 2], '#034ea2', '#ed1c24'),
    republic_of_colombia: () => H(['#fcd116', 2], '#003893', '#ce1126'),
    venezuela: () => H('#fc0', '#00247d', '#cf142b') + arc(7, 18, 16.6, 5.8, 200, 340, 1.1, '#fff'),
    cuba: () => H('#002a8f', '#fff', '#002a8f', '#fff', '#002a8f') + hoist('#cf142b', 17) + S(5.8, 12, 3.8, '#fff'),
    dominican_republic: () => R(0, 0, 18, 12, '#002d62') + R(18, 0, 18, 12, '#ce1126') + R(0, 12, 18, 12, '#ce1126') + R(18, 12, 18, 12, '#002d62') + R(15.6, 0, 4.8, 24, '#fff') + R(0, 9.6, 36, 4.8, '#fff'),
    guatemala: () => V('#4997d0', '#fff', '#4997d0'), nicaragua: () => H('#0067c6', '#fff', '#0067c6') + P('M18 9L21 14.6H15Z', '#c8a951'),
  },
  /* ---------- AD 2026 ---------- */
  modern: {
    turkey: () => F('#e30a17') + moon(13.5, 12, 6, '#fff', '#e30a17', 1.8) + S(21.8, 12, 3, '#fff', 5, .382, -90),
    denmark: () => nordic('#c8102e', '#fff'),
    south_africa: () => R(0, 0, 36, 12, '#e03c31') + R(0, 12, 36, 12, '#001489') + L('M-3 -2L16 12H36M-3 26L16 12', '#fff', 8) + L('M-3 -2L16 12H36M-3 26L16 12', '#007749', 4.8) + P('M0 4L11 12L0 20Z', '#ffb81c') + P('M0 6.4L7.8 12L0 17.6Z', '#111'),
    algeria: () => R(0, 0, 18, 24, '#006233') + R(18, 0, 18, 24, '#fff') + P('M21.5 6.9A6 6 0 1 0 21.5 17.1A4.8 4.8 0 1 1 21.5 6.9Z', '#d21034') + S(20.6, 12, 2.7, '#d21034', 5, .382, -90),
    greece: () => H(...Array.from({ length: 9 }, (_, i) => i % 2 ? '#fff' : '#0d5eaf')) + R(0, 0, 13.4, 13.4, '#0d5eaf') + R(5.4, 0, 2.7, 13.4, '#fff') + R(0, 5.35, 13.4, 2.7, '#fff'),
    syria: () => H('#007a3d', '#fff', '#111') + stars([[9, 12], [18, 12], [27, 12]], 2.9, '#ce1126'),
    iraq: () => H('#ce1126', '#fff', '#111') + L('M11 10V14H14M15.6 13.8V10M17.6 14H21V11.6M23.4 10V14M25.4 10V14', '#007a3d', 1.3),
    north_korea: () => H(['#024fa2', 3], ['#fff', 1], ['#ed1c27', 11], ['#fff', 1], ['#024fa2', 3]) + C(13, 12, 5.3, '#fff') + S(13, 12, 5, '#ed1c27'),
    taiwan: () => F('#fe0000') + R(0, 0, 18, 12, '#000095') + S(9, 6, 4.6, '#fff', 12, .62) + C(9, 6, 2.9, '#000095') + C(9, 6, 2.4, '#fff'),
    belgium: () => V('#111', '#fdda24', '#ef3340'),
    austria: () => H('#ef3340', '#fff', '#ef3340'),
    portugal: () => F('#da291c') + R(0, 0, 14.4, 24, '#046a38') + ring(14.4, 12, 4.6, '#ffe900', 1.5) + shield(14.4, 12, '#fff', 1, '#da291c') + shield(14.4, 12, '#002d72', .45),
    malaysia: () => H(...Array.from({ length: 14 }, (_, i) => i % 2 ? '#fff' : '#cc0001')) + R(0, 0, 18, 13.75, '#010066') + moon(7.6, 6.9, 4.6, '#fc0', '#010066', 1.7) + S(12.4, 6.9, 3.2, '#fc0', 14, .55),
    myanmar: () => H('#fecb00', '#34b233', '#ea2839') + S(18, 12.6, 8, '#fff'),
    colombia: () => H(['#fcd116', 2], '#003893', '#ce1126'),
    venezuela: () => H('#fc0', '#00247d', '#cf142b') + arc(8, 18, 16.6, 5.8, 200, 340, 1.1, '#fff'),
    chile: () => H('#fff', '#d52b1e') + R(0, 0, 12, 12, '#0039a6') + S(6, 6, 3.6, '#fff'),
    cuba: () => H('#002a8f', '#fff', '#002a8f', '#fff', '#002a8f') + hoist('#cf142b', 17) + S(5.8, 12, 3.8, '#fff'),
    bangladesh: () => F('#006a4e') + C(16.2, 12, 6.6, '#f42a41'),
    romania: () => V('#002b7f', '#fcd116', '#ce1126'),
    hungary: () => H('#ce2939', '#fff', '#477050'),
    czech_republic: () => H('#fff', '#d7141a') + hoist('#11457e', 18),
    serbia: () => H('#c6363c', '#0c4076', '#fff') + shield(13, 11, '#c6363c', 1.35, '#edb92e') + arms('double eagle', '#fff', .3, 13, 10.6),
    belarus: () => H(['#c8313e', 2], '#4aa657') + R(0, 0, 4, 24, '#fff') + L('M2 0V24', '#c8313e', 2.2, ' stroke-dasharray="1.6 1"'),
    libya: () => H(['#e70013', 1], ['#111', 2], ['#239e46', 1]) + moon(16.8, 12, 3.6, '#fff', '#111', 1.1) + S(20.6, 12, 1.8, '#fff', 5, .382, -90),
    new_zealand: () => { const at = [[27, 5.6], [31, 10], [23.6, 11.2], [27.4, 18]]; return F('#012169') + canton + stars(at, 2.4, '#fff') + stars(at, 1.6, '#c8102e'); },
    south_sudan: () => H(['#111', 6], ['#fff', 1], ['#da121a', 6], ['#fff', 1], ['#078930', 6]) + hoist('#0f47af', 13) + S(4.6, 12, 3.2, '#fcdd09', 5, .382, 18),
    sudan: () => H('#d21034', '#fff', '#111') + hoist('#007229', 11),
    somalia: () => F('#4189dd') + S(18, 12, 6, '#fff'),
    yemen: () => H('#ce1126', '#fff', '#111'),
    oman: () => H('#fff', '#db161b', '#008000') + R(0, 0, 9, 24, '#db161b') + L('M2.6 2.4L6.4 6.2M6.4 2.4L2.6 6.2', '#fff', 1.1),
    kenya: () => H(['#111', 6], ['#fff', 1], ['#b00', 6], ['#fff', 1], ['#060', 6]) + L('M12.5 4L23.5 20M23.5 4L12.5 20', '#fff', .9) + P('M18 4.6Q23 12 18 19.4Q13 12 18 4.6Z', '#b00') + P('M18 9.6Q19.8 12 18 14.4Q16.2 12 18 9.6Z', '#fff') + P('M14.6 9.4Q13 12 14.6 14.6L16 12ZM21.4 9.4Q23 12 21.4 14.6L20 12Z', '#111'),
    tanzania: () => P('M0 0H36L0 24Z', '#1eb53a') + P('M36 0V24H0Z', '#00a3dd') + L('M-2 25.3L38 -1.3', '#fcd116', 9.4) + L('M-2 25.3L38 -1.3', '#111', 6.6),
    dr_congo: () => F('#1c7ad0') + S(20.5, 12, 7, '#f7d618') + stars([2, 6, 10, 14, 18, 22].map(y => [3.4, y]), 1.5, '#f7d618'),
    republic_of_the_congo: () => P('M0 0H24L0 24Z', '#009543') + P('M24 0H36L12 24H0Z', '#fbde4a') + P('M36 0V24H12Z', '#dc241f'),
    gabon: () => H('#009e60', '#fcd116', '#3a75c4'),
    angola: () => H('#cc092f', '#111') + L('M15 7.4A5.6 5.6 0 1 1 13.6 15.4', '#ffcb00', 1.5) + L('M14.6 16.6L22.6 9.6', '#ffcb00', 1.4) + S(17, 10.4, 1.9, '#ffcb00'),
    jordan: () => H('#111', '#fff', '#007a3d') + hoist('#ce1126', 18) + S(5.4, 12, 1.9, '#fff', 7, .5),
    north_macedonia: () => F('#d20000') + [0, 45, 90, 135, 180, 225, 270, 315].map((a, i) => `<path transform="rotate(${a} 18 12)" d="M17.1 12L16 ${i % 2 ? -14 : -8}H20L18.9 12Z" fill="#ffe600"/>`).join('') + C(18, 12, 5, '#d20000') + C(18, 12, 4.1, '#ffe600'),
    ivory_coast: () => V('#f77f00', '#fff', '#009e60'),
    croatia: () => H('#e00', '#fff', '#171796') + checks(14, 6.4, 8, 8.4, 5, 5, '#e00', '#fff') + P('M14 14.8h8q-1 3.4-4 4.2q-3-.8-4-4.2Z', '#e00') + L('M14 6.4h8v8.4q-1 3.4-4 4.2q-3-.8-4-4.2Z', '#fff', .7) + P('M14 6.2l.4-2.4 1.6 1 2-1.4 2 1.4 1.6-1 .4 2.4Z', '#5b9bd5'),
    bosnia_and_herzegovina: () => F('#002395') + P('M11 0H31V24Z', '#fecb00') + stars([[8.4, 1], [11.4, 4.6], [14.4, 8.2], [17.4, 11.8], [20.4, 15.4], [23.4, 19], [26.4, 22.6]], 1.7, '#fff'),
    micronesia: () => F('#75b2dd') + stars([[18, 5.6], [18, 18.4], [11.6, 12], [24.4, 12]], 2.6, '#fff'),
    bolivia: () => H('#d52b1e', '#f9e300', '#007934'),
    cyprus: () => F('#fff') + P('M9 11.6Q12 9.6 15 10Q19 9.6 22 7.4L28.4 4.4L24.6 8.8Q25.4 11 21.6 12.6Q17 15.6 12.6 14.4Q9.4 13.8 9 11.6Z', '#d57800') + L('M12.4 17.4Q15 20.4 18 19.6M23.6 17.4Q21 20.4 18 19.6', '#4e5b31', 1.5),
    bhutan: () => P('M0 0H36L0 24Z', '#ffd520') + P('M36 0V24H0Z', '#ff4e12') + L('M6 19Q10 13 14 15.4T21 11.2T30 5.4', '#fff', 2.6) + L('M12 13l-1.6-3M17 15.6l1.4 3M22.6 8.6L21 5.6M25 10.4l1.8 2.8', '#fff', 1.2) + C(30, 5.4, 1.9, '#fff'),
    malawi: () => H('#111', '#ce1126', '#339e35') + `<svg x="0" y="0" width="36" height="8" viewBox="0 0 36 8">${rays(18, 8, 0, 6.8, 24, '#ce1126', 1)}${C(18, 8, 3.9, '#ce1126')}</svg>`,
    djibouti: () => H('#6ab2e7', '#12ad2b') + hoist('#fff', 18) + S(6, 12, 3, '#d7141a'),
    uruguay,
    suriname: () => H(['#377e3f', 2], ['#fff', 1], ['#b40a2d', 4], ['#fff', 1], ['#377e3f', 2]) + S(18, 12, 4.4, '#ecc81d'),
    guyana: () => F('#009e49') + P('M0 0L36 12L0 24Z', '#fff') + P('M0 1.4L32.6 12L0 22.6Z', '#fcd116') + P('M0 0L18 12L0 24Z', '#111') + P('M0 1.8L15.4 12L0 22.2Z', '#ce1126'),
    nicaragua: () => H('#0067c6', '#fff', '#0067c6') + P('M18 9L21 14.6H15Z', '#c8a951') + P('M18 10.6L19.6 13.8H16.4Z', '#58b9e8'),
    namibia: () => P('M0 0H36L0 24Z', '#003580') + P('M36 0V24H0Z', '#009543') + L('M-2 25.3L38 -1.3', '#fff', 8.6) + L('M-2 25.3L38 -1.3', '#d21034', 6.2) + rays(7, 6.2, 2.6, 4.6, 12, '#ffce00', 1.1) + C(7, 6.2, 2.5, '#ffce00'),
    mozambique: () => H(['#007168', 6], ['#fff', 1], ['#111', 6], ['#fff', 1], ['#fce100', 6]) + hoist('#d21034', 15) + S(5, 12, 3.6, '#fce100') + L('M3 14L7 10', '#111', 1),
    zimbabwe: () => H('#319208', '#ffd200', '#de2010', '#111', '#de2010', '#ffd200', '#319208') + P('M0 0L14.6 12L0 24Z', '#111') + P('M0 1L13.4 12L0 23Z', '#fff') + S(5, 12, 3.8, '#de2010') + P('M4 14.6V10.6Q4 8.8 5.6 9L6.6 9.8L5.8 10.6V14.6Z', '#ffd200'),
    botswana: () => H(['#75aadb', 9], ['#fff', 1], ['#111', 4], ['#fff', 1], ['#75aadb', 9]),
    tajikistan: () => H(['#c00', 2], ['#fff', 3], ['#060', 2]) + crown('#f8c300', 18, 13, .42) + arc(7, 18, 12, 4.2, 200, 340, .75, '#f8c300'),
    lithuania: () => H('#fdb913', '#006a44', '#c1272d'),
    georgia: () => cross('#fff', '#e8112d', 4) + [[8, 5], [28, 5], [8, 19], [28, 19]].map(([x, y]) => R(x - .8, y - 2.6, 1.6, 5.2, '#e8112d') + R(x - 2.6, y - .8, 5.2, 1.6, '#e8112d')).join(''),
    slovakia: () => H('#fff', '#0b4ea2', '#ee1c25') + shield(11, 12.4, '#ee1c25', 2, '#fff') + L('M11 6.6V17M8.6 9H13.4M7.8 11.8H14.2', '#fff', 1.2),
    latvia: () => H(['#9e3039', 2], ['#fff', 1], ['#9e3039', 2]),
    cambodia: () => H(['#032ea1', 1], ['#e00025', 2], ['#032ea1', 1]) + P('M10 16.6V14.4H12V11.6H13V10.2L13.8 8.8L14.6 10.2V11.6H16.6V8.6L18 6.2L19.4 8.6V11.6H21.4V10.2L22.2 8.8L23 10.2V11.6H24V14.4H26V16.6Z', '#fff'),
    bulgaria: () => H('#fff', '#00966e', '#d62612'),
    azerbaijan: () => H('#0092bc', '#e4002b', '#00af66') + moon(16.8, 12, 3.3, '#fff', '#e4002b', 1) + S(20.9, 12, 1.9, '#fff', 8, .5),
    armenia: () => H('#d90012', '#0033a0', '#f2a800'),
    laos: () => H(['#ce1126', 1], ['#002868', 2], ['#ce1126', 1]) + C(18, 12, 4.8, '#fff'),
    kyrgyzstan: () => F('#e8112d') + rays(18, 12, 4.4, 7.4, 24, '#ffef00', 1) + C(18, 12, 4.7, '#ffef00') + ring(18, 12, 2.8, '#e8112d', .7) + L('M15.8 10.6Q18 12.4 20.2 10.6M15.8 13.4Q18 11.6 20.2 13.4', '#e8112d', .6),
    tunisia: () => tunisia('#e70013'),
    zambia: () => F('#198a00') + R(24, 9, 4, 15, '#de2010') + R(28, 9, 4, 15, '#111') + R(32, 9, 4, 15, '#ef7d00') + arms('eagle', '#ef7d00', .42, 30, 5),
    guinea: () => V('#ce1126', '#fcd116', '#009460'),
    liberia,
    central_african_republic: () => H('#003082', '#fff', '#289728', '#ffce00') + R(15, 0, 6, 24, '#d21034') + S(5, 3, 2.4, '#ffce00'),
    eritrea: () => H('#12ad2b', '#4189dd') + P('M0 0L36 12L0 24Z', '#ea0437') + ring(10, 12, 4, '#ffc726', 1.1) + L('M10 9V15M8.4 11L10 12.6L11.6 11', '#ffc726', .9),
    mali: () => V('#14b53a', '#fcd116', '#ce1126'),
    senegal: () => V('#00853f', '#fdef42', '#e31b23') + S(18, 12, 3.6, '#00853f'),
    benin: () => H('#fcd116', '#e8112d') + R(0, 0, 14.4, 24, '#008751'),
    albania: () => F('#e41e20') + arms('double eagle', '#111', 1.05),
    dominican_republic: () => R(0, 0, 18, 12, '#002d62') + R(18, 0, 18, 12, '#ce1126') + R(0, 12, 18, 12, '#ce1126') + R(18, 12, 18, 12, '#002d62') + R(15.6, 0, 4.8, 24, '#fff') + R(0, 9.6, 36, 4.8, '#fff') + shield(18, 12, '#ce1126', .55) + R(17.5, 10.4, 1, 3.4, '#002d62'),
    chad: () => V('#002664', '#fecb00', '#c60c30'),
    honduras,
    guatemala: () => V('#4997d0', '#fff', '#4997d0') + ring(18, 12.6, 3.2, '#5c8a3a', 1) + R(16, 11.4, 4, 2.6, '#f3ead0') + L('M17 9.6Q19.4 8.8 18.8 12.6', '#228b5a', 1.1),
    ecuador: () => H(['#ffdd00', 2], '#034ea2', '#ed1c24') + '<ellipse cx="18" cy="12.4" rx="3" ry="4" fill="#7fb4dc" stroke="#8a6a2c" stroke-width=".8"/>' + P('M15.4 13L18 9.8L20.6 13Z', '#fff') + arms('condor', '#3a2a1c', .34, 18, 7),
    paraguay,
    moldova: () => V('#0046ae', '#ffd200', '#cc092f') + arms('eagle', '#7a4a1e', .55, 18, 12) + shield(18, 12.6, '#cc092f', .55) + R(16.6, 12.6, 2.8, 1.6, '#0046ae'),
    uzbekistan: () => H(['#0099b5', 8], ['#ce1126', .7], ['#fff', 6.6], ['#ce1126', .7], ['#1eb53a', 8]) + moon(6, 3.8, 2.7, '#fff', '#0099b5', 1) + stars([[12, 5.6], [14.6, 5.6], [17.2, 5.6], [14.6, 3.4], [17.2, 3.4], [17.2, 1.4]], .95, '#fff'),
    turkmenistan: () => F('#00843d') + R(4, 0, 6, 24, '#c8102e') + [2.6, 7.3, 12, 16.7, 21.4].map(y => P(`M4.6 ${y}L7 ${y - 2}L9.4 ${y}L7 ${y + 2}Z`, '#f0d9a8') + C(7, y, .8, '#c8102e')).join('') + moon(17, 6, 3.3, '#fff', '#00843d', 1.1, -.6) + stars([[18, 3.8], [20.8, 3.1], [23.6, 3.8], [19.4, 5.6], [23, 6]], .8, '#fff'),
    afghanistan: () => V('#111', '#be0000', '#007a36') + ring(18, 12, 3.4, '#fff', .8) + P('M16.3 13.8V11.4Q18 9.6 19.7 11.4V13.8Z', '#fff'),
    cameroon: () => V('#007a5e', '#ce1126', '#fcd116') + S(18, 12, 3.7, '#fcd116'),
    niger: () => H('#e05206', '#fff', '#0db02b') + C(18, 12, 3.1, '#e05206'),
    ghana: () => H('#ce1126', '#fcd116', '#006b3f') + S(18, 12, 4, '#111'),
    burkina_faso: () => H('#ef2b2d', '#009e49') + S(18, 12, 4.4, '#fcd116'),
    costa_rica: costaRica,
    papua_new_guinea: () => P('M0 0H36V24Z', '#ce1126') + P('M0 0L36 24H0Z', '#111') + stars([[8, 9.6], [11.6, 13.6], [5, 14], [8, 20]], 1.6, '#fff') + P('M21 9Q24 4.4 30 4L27.4 6.4Q32 7 32.4 10.6Q29 8.4 26 9.6Q24 10.6 21 9Z', '#fcd116'),
    mauritania: () => H(['#d01c1f', 1], ['#006233', 3.6], ['#d01c1f', 1]) + P('M10.6 9A7.6 7.6 0 0 0 25.4 9A7.7 5 0 0 1 10.6 9Z', '#ffc400') + S(18, 8, 2.9, '#ffc400'),
    uganda: () => H('#111', '#fcdc04', '#d90000', '#111', '#fcdc04', '#d90000') + C(18, 12, 3.9, '#fff') + P('M16.4 14.8L17.6 11.6L17 9.6L18.4 9L18.8 11.4L20.2 13L18.4 13.2L18.6 15Z', '#555') + C(17.8, 9, .8, '#d90000'),
    madagascar: () => H('#fc3d32', '#007e3a') + R(0, 0, 12, 24, '#fff'),
    sri_lanka: () => F('#ffb700') + R(1.6, 1.6, 4.6, 20.8, '#005641') + R(6.2, 1.6, 4.6, 20.8, '#df7500') + R(12.4, 1.6, 22, 20.8, '#8d153a') + arms('lion', '#ffb700', .72, 23.4, 12),
    jamaica: () => F('#009b3a') + P('M0 0L18 12L0 24ZM36 0L18 12L36 24Z', '#111') + L('M-2 -1.3L38 25.3M38 -1.3L-2 25.3', '#fed100', 4),
    the_bahamas: () => H('#00778b', '#ffc72c', '#00778b') + hoist('#111', 15),
    mauritius: () => H('#ea2839', '#1a206d', '#ffd500', '#00a551'),
    sao_tome_and_principe: () => H(['#12ad2b', 2], ['#ffce00', 3], ['#12ad2b', 2]) + hoist('#d21034', 9) + stars([[18, 12], [28, 12]], 3, '#111'),
    estonia: () => H('#0072ce', '#111', '#fff'),
    fiji: () => F('#68bfe5') + canton + shield(28, 12.4, '#fff', 1.6, '#c9b98a') + R(23.4, 6.9, 9.2, 2.6, '#ce1126') + L('M28 9.5V18M23.6 13H32.4', '#ce1126', 1.1),
    solomon_islands: () => P('M0 0H36L0 24Z', '#0051ba') + P('M36 0V24H0Z', '#215b33') + L('M-2 25.3L38 -1.3', '#fcd116', 1.8) + stars([[3.4, 3], [10, 3], [6.7, 6], [3.4, 9], [10, 9]], 1.6, '#fff'),
    vanuatu: () => H('#d21034', '#009543') + P('M0 0L17 12L0 24Z', '#111') + L('M-1 -.8L16.6 12H36M-1 24.8L16.6 12', '#111', 4.4) + L('M-1 -.8L16.6 12H36M-1 24.8L16.6 12', '#fdce12', 1.7) + P('M0 3.4L12 12L0 20.6Z', '#111') + ring(4.8, 12, 2.4, '#fdce12', .9),
    qatar: () => qatar('#8a1538'),
    luxembourg: () => H('#ef3340', '#fff', '#00a3e0'),
    lebanon: () => H(['#ed1c24', 1], ['#fff', 2], ['#ed1c24', 1]) + P('M18 6.4L21 9.6H19.6L22.6 12.4H20.6L24 15.4H19V17.6H17V15.4H12L15.4 12.4H13.4L16.4 9.6H15Z', '#00a651'),
    kuwait: () => H('#007a3d', '#fff', '#ce1126') + P('M0 0L9 8V16L0 24Z', '#111'),
  },
  /* ---------- AD 1871 ---------- */
  industrial: {
    principality_of_romania: () => V('#002b7f', '#fcd116', '#ce1126'),
    principality_of_serbia: () => H('#c6363c', '#0c4076', '#fff'),
    beylik_of_tunis: () => tunisia('#c8102e'),
    kingdom_of_denmark: () => nordic('#c8102e', '#fff'),
    kingdom_of_siam: () => F('#a51931') + arms('elephant', '#fff', .9),
    aceh_sultanate: () => F('#c8102e') + moon(16, 9.6, 4, '#fff', '#c8102e', 1.2) + S(20.8, 9.6, 1.9, '#fff') + L('M9 18.4Q18 16 27 18', '#fff', 1.5) + L('M11.6 16.6V19.4', '#fff', 1.1),
    bolivia: () => H('#d52b1e', '#f9e300', '#007934'),
    paraguay, uruguay, honduras, liberia,
    ecuador: () => H(['#ffdd00', 2], '#034ea2', '#ed1c24'),
    united_states_of_colombia: () => H(['#fcd116', 2], '#003893', '#ce1126') + arc(9, 18, 12, 4.4, 0, 320, 1, '#fff'),
    venezuela: () => H('#fc0', '#00247d', '#cf142b') + arc(7, 18, 12, 3, 0, 309, .9, '#fff') + S(18, 12, .9, '#fff'),
    guatemala: () => V('#4997d0', '#fff', '#4997d0'),
    nicaragua: () => H('#0067c6', '#fff', '#0067c6'),
    costa_rica: costaRica,
    ethiopian_empire: () => H('#078930', '#fcdd09', '#da121a') + arms('lion', '#8a5a14', .5, 18, 12),
    south_african_republic: () => H('#d21034', '#fff', '#21468b') + R(0, 0, 8, 24, '#007749'),
    orange_free_state: () => H('#fff', '#ff7f00', '#fff', '#ff7f00', '#fff', '#ff7f00', '#fff') + R(0, 0, 13, 3.5, '#ae1c28') + R(0, 3.4, 13, 3.5, '#fff') + R(0, 6.85, 13, 3.45, '#21468b'),
    qatar: () => qatar('#a4123f'),
    sultanate_of_oman: () => F('#c8102e') + arms('ship', '#fff', .72), // a plain red cloth; the dhow tells it apart on the map
    sultanate_of_zanzibar: () => F('#c8102e') + arms('ship', '#fff', .72), // a plain red cloth; the dhow tells it apart on the map
    kingdom_of_fiji: () => V('#5b9bd5', '#fff') + shield(18, 12, '#c8102e', 1.7, '#e5c158') + arms('eagle', '#fff', .36, 18, 11.6),
  },
  /* ---------- AD 1600 ---------- */
  renaissance: {
    viceroyalty_of_peru: () => saltire('#f3ead5', '#b3202a', 2.6) + L('M4 2.7l1.6 3M9 6l1.6 3M27 9l1.6-3M32 5.7l1.6-3M9 18l1.6-3M27 15l1.6 3', '#b3202a', 1.2),
    electorate_of_saxony: () => H('#f2c230', '#171717', '#f2c230', '#171717', '#f2c230', '#171717', '#f2c230', '#171717') + L('M4 -2Q20 8 32 26', '#2c7a3c', 3.6),
    palatinate: () => R(0, 0, 18, 24, '#171717') + arms('lion', '#f2c230', .62, 9, 12) + R(18, 0, 18, 24, '#fff') + P([0, 1, 2, 3].flatMap(r => [21, 27, 33].map(x => `M${x} ${r * 6}l3 3l-3 3l-3-3Z`)).join(''), '#3f7fc0'),
    hesse: () => F('#24508f') + arms('lion', '#fff', 1) + L('M12 9.6h12M11.4 13h12.4M12.6 16.4h9', '#c8102e', 1.2),
    archbishopric_of_cologne: () => cross('#fff', '#171717', 3.6),
    duchy_of_lorraine: () => F('#f2c230') + L('M4 -2L32 26', '#c8102e', 7.4) + [[10.4, 4.4], [18, 12], [25.6, 19.6]].map(([x, y]) => arms('eagle', '#fff', .26, x, y)).join(''),
    swiss_confederacy: () => F('#d52b1e') + R(15.6, 4.6, 4.8, 14.8, '#fff') + R(10.6, 9.6, 14.8, 4.8, '#fff'),
    papal_states: () => F('#a51d2d') + keys('#f2c230', '#f4f1e6'),
    grand_duchy_of_tuscany: () => F('#f2c230') + [[12, 8], [24, 8], [12, 15], [24, 15], [18, 19]].map(([x, y]) => C(x, y, 2.4, '#c8102e')).join('') + C(18, 5.6, 2.5, '#24508f'),
    republic_of_genoa: () => cross('#fff', '#c8102e', 4.4),
    duchy_of_parma: () => F('#f2c230') + [[9, 6], [18, 6], [27, 6], [13.5, 12.6], [22.5, 12.6], [18, 19]].map(([x, y]) => arms('fleur', '#24508f', .3, x, y)).join(''),
    transylvania: () => H('#24508f', '#c8102e', '#f2c230') + arms('eagle', '#171717', .42, 18, 12),
    wallachia: () => F('#24508f') + arms('eagle', '#f2c230', .95),
    moldavia: () => F('#a51d2d') + arms('bull', '#f2c230', .95) + S(18, 4.4, 1.8, '#f2c230'),
    crimean_khanate: () => F('#4aa5d8') + L('M13 6H23M13 6V11M18 6V15M23 6V11', '#f2c230', 2),
    regency_of_algiers: () => H('#c8102e', '#1f7a3e', '#f2c230', '#c8102e', '#1f7a3e', '#f2c230'),
    tunis: () => H('#24508f', '#c8102e', '#1f7a3e', '#c8102e', '#24508f') + moon(18, 12, 2.7, '#fff', '#1f7a3e', .9),
    tripoli: () => H('#c8102e', '#1f7a3e', '#fff', '#1f7a3e', '#c8102e'),
    ethiopian_empire: () => F('#a51d2d') + arms('lion', '#f2c230', 1),
    lan_xang: () => F('#b3202a') + arms('elephant', '#fff', .9),
    kingdom_of_kongo: () => F('#a51d2d') + R(16.2, 3, 3.6, 18, '#f4f1e6') + R(9, 8.6, 18, 3.6, '#f4f1e6'),
    don_cossacks: () => F('#24508f') + arms('stag', '#f4f1e6', 1),
  },
  /* ---------- AD 1200 ---------- */
  medieval: {
    kingdom_of_sicily: () => F('#24508f') + L('M4 -2L32 26', '#fff', 7) + L('M4 -2L32 26', '#c8102e', 7, ' stroke-dasharray="3.5 3.5"'),
    papal_states: () => F('#a51d2d') + keys('#f4f1e6', '#f4f1e6'),
    republic_of_pisa: () => F('#c8102e') + R(16.4, 3, 3.2, 18, '#fff') + R(9, 10.4, 18, 3.2, '#fff') + [[18, 3.6], [18, 20.4], [9.4, 12], [26.6, 12]].map(([x, y]) => C(x, y, 1.7, '#fff')).join(''),
    kingdom_of_leo_n: () => F('#f4f1e6') + arms('lion', '#7a2f7d', 1.1),
    kingdom_of_portugal: () => F('#f4f1e6') + [[18, 6], [18, 12.4], [18, 18.8], [10.6, 12.4], [25.4, 12.4]].map(([x, y]) => shield(x, y, '#24508f', .8)).join(''),
    kingdom_of_denmark: () => nordic('#c8102e', '#fff'),
    kingdom_of_sweden: () => F('#24508f') + crown('#f2c230', 11, 7.6, .5) + crown('#f2c230', 25, 7.6, .5) + crown('#f2c230', 18, 17, .5),
    kingdom_of_poland: () => F('#c8102e') + arms('eagle', '#fff', 1.05),
    duchy_of_pomerania: () => F('#f4f1e6') + arms('lion', '#c8102e', 1.05),
    livonian_order: () => F('#f4f1e6') + L('M18 9V21M14.8 12.4H21.2', '#c8102e', 1.8) + R(16.9, 2.4, 2.2, 5.6, '#c8102e') + R(15.2, 4.1, 5.6, 2.2, '#c8102e'),
    kingdom_of_jerusalem: () => F('#f4f1e6') + R(16.8, 3.6, 2.4, 16.8, '#d9a520') + R(9.6, 10.8, 16.8, 2.4, '#d9a520') + R(15, 3.2, 6, 1.6, '#d9a520') + R(15, 19.2, 6, 1.6, '#d9a520') + R(9.2, 9, 1.6, 6, '#d9a520') + R(25.2, 9, 1.6, 6, '#d9a520') + [[13, 7], [23, 7], [13, 17], [23, 17]].map(([x, y]) => R(x - .5, y - 1.5, 1, 3, '#d9a520') + R(x - 1.5, y - .5, 3, 1, '#d9a520')).join(''),
    kingdom_of_cyprus: () => H(...Array.from({ length: 8 }, (_, i) => i % 2 ? '#24508f' : '#f4f1e6')) + arms('lion', '#c8102e', 1.05),
    armenian_cilicia: () => F('#f2c230') + arms('lion', '#c8102e', 1.05),
    galicia_volhynia: () => F('#24508f') + arms('lion', '#f2c230', 1.05),
    vladimir_suzdal: () => F('#a51d2d') + arms('lion', '#f2c230', 1) + crown('#f2c230', 26, 4.4, .24),
    abbasid_caliphate: () => F('#1b1c20') + L('M4 4.4H32M4 19.6H32', '#e9e2cf', 1) + ring(18, 12, 3.6, '#e9e2cf', 1.2),
    banate_of_bosnia: () => F('#24508f') + L('M4 -2L32 26', '#f4f1e6', 4) + [[25, 6], [11, 18]].map(([x, y]) => arms('fleur', '#f2c230', .42, x, y)).join(''),
  },
};
/** Realms that come from the nation roster keep their roster id. */
const ROSTER = {
  nat_industrial_173: () => R(0, 0, 18, 24, '#2f5fa8') + R(18, 0, 18, 24, '#fff') + shield(18, 13, '#fff', 1.5, '#c8102e') + [[18, 10.8], [16.4, 12.8], [18, 12.8], [19.6, 12.8], [18, 14.8]].map(([x, y]) => shield(x, y, '#24508f', .26)).join('') + crown('#d9a520', 18, 5.4, .3),
  nat_modern_197: () => F('#006c35') + L('M9 14.6H27', '#fff', 1.5) + L('M11.4 13V16.2M9 14.6L7.6 13.4', '#fff', 1.2),
  nat_add_021: mexico, nat_add_022: mexico,
  nat_add_063: () => H('#0038a8', '#ce1126') + hoist('#fff', 20.8) + rays(6.9, 12, 2, 4.4, 8, '#fcd116', 1.3) + C(6.9, 12, 2.1, '#fcd116') + stars([[2, 3.6], [2, 20.4], [17, 12]], 1.4, '#fcd116'),
  nat_add_040: () => V('#c4272f', '#015197', '#c4272f') + R(3.4, 11.4, 1.5, 8, '#f9cf02') + R(7.1, 11.4, 1.5, 8, '#f9cf02') + C(6, 15.4, 1.6, '#f9cf02') + C(6, 7.8, 1.5, '#f9cf02') + P('M6 3L7 5.6H5Z', '#f9cf02'),
  nat_add_077: () => R(0, 0, 36, 8, '#c8102e') + R(0, 8, 36, 8, '#fff') + R(0, 16, 18, 8, '#c8102e') + R(18, 16, 18, 8, '#3f7d4e') + shield(11, 12, '#c8102e', 1.05, '#d9a520') + R(8.2, 11, 5.6, 1.6, '#fff') + shield(25, 12, '#c8102e', 1.05, '#d9a520') + L('M25 9V14M23.4 10.8H26.6', '#fff', .9),
  nat_add_036: () => F('#012169') + canton + C(27, 12, 4, '#fff') + shield(27, 12, '#c8102e', .8, '#d9a520'),
  nat_add_062: () => cross('#0d5eaf', '#fff', 4.6) + crown('#f2c230', 18, 12, .3),
  nat_add_060: () => H('#fff', '#c8102e', '#012169', '#fff', '#c8102e', '#012169', '#fff', '#c8102e') + canton,
  nat_add_061: () => H('#00209f', '#d21034') + R(14.4, 8.4, 7.2, 7.2, '#fff') + arms('palm tree', '#1f7a3e', .3, 18, 12),
  nat_industrial_168: () => F('#1f7a3e') + R(0, 0, 8, 24, '#fff'),
  nat_add_027: () => F('#c8102e') + castle('#f2c230', '#24508f'),
  nat_add_057: () => V(...Array.from({ length: 9 }, (_, i) => i % 2 ? '#c8102e' : '#f2c230')),
  nat_add_002: () => F('#c8102e') + arms('lion', '#f2c230', 1.05) + L('M26 4.4V16', '#dfe3e6', 1),
  nat_add_065: () => F('#24508f') + P('M13 19Q12 9 17 5.6Q22.6 4.4 24 9L22.6 9.4Q21 7 18 8Q15 11 15.6 17L22.8 10L24.2 10.6Q23 17 16 20Z', '#f2c230') + L('M17.4 9.4V16M19.2 8.6V14.4M21 9V12.8', '#f2c230', .6),
  nat_add_012: () => F('#c8102e') + arms('double eagle', '#fff', 1.05),
  nat_add_013: () => checks(0, 0, 36, 24, 6, 4, '#c8102e', '#f4f1e6'),
  nat_add_054: () => F('#c8102e') + arms('lion', '#f2c230', .62, 18, 6.8) + arms('lion', '#f2c230', .62, 18, 17.4),
  nat_add_070: () => F('#c8102e') + arms('horse', '#fff', 1) + L('M12 12L8 4', '#fff', 1.2),
  nat_add_005: () => F('#f2c230') + R(10, 0, 4.4, 24, '#c8102e') + R(0, 9.8, 36, 4.4, '#c8102e'),
  /* ---------- added nations that used to share one plain crown or a geometric mark ---------- */
  nat_add_001: () => F('#24447a') + P('M4 21Q18 9 32 21Z', '#4f7a3f') + P('M8 21Q18 12.6 28 21Z', '#6b9a52') + crown('#f2c230', 9, 7, .34) + crown('#f2c230', 27, 7, .34) + crown('#f2c230', 18, 5, .34),
  nat_add_010: () => F('#1d1a1a') + R(0, 0, 36, 2.6, '#b5532a') + R(0, 21.4, 36, 2.6, '#b5532a') + L('M12.6 5.2V8M15.3 4.2V8M18 3.8V8M20.7 4.2V8M23.4 5.2V8', '#3f8f78', 1.7) + R(13, 7.6, 10, 5, '#d9b98a') + R(12, 7.6, 12, 1.4, '#b5532a') + R(14.8, 9.8, 1.8, 1.1, '#1d1a1a') + R(19.4, 9.8, 1.8, 1.1, '#1d1a1a') + R(11.6, 13, 12.8, 7, '#c9a26d') + P('M18 13.8L21.6 16.2L18 19L14.4 16.2Z', '#b5532a') + L('M27 8V20', '#d9b98a', 1.3) + P('M27 4.6L28.6 8.4H25.4Z', '#3f8f78'),
  nat_add_011: () => F('#c4922a') + P('M9 21V17.4H27V21Z', '#5b3420') + L('M9 19.2L11.2 17.8L13.5 19.2L15.7 17.8L18 19.2L20.2 17.8L22.5 19.2L24.7 17.8L27 19.2', '#e8c679', .8) + P('M15.4 17.4L16.2 12.6Q14.4 8.4 17 5.6Q18.6 3.4 21 4.2L23.6 5.8L20.8 6.6Q21.8 9.6 20.4 12.6L20.8 17.4Z', '#4a2a19') + L('M17.6 8.6Q16.8 11 18.4 13.6', '#e8c679', .7) + C(19.9, 5.4, .5, '#e8c679'),
  nat_add_014: () => F('#1f4e79') + C(18, 12, 9.4, '#7fb7a3') + ring(18, 12, 9.4, '#e9f1ea', .8) + P('M8.8 9.4Q14 7.4 17.4 11.6Q20.8 6.6 27.4 7Q24 9 22.8 12.4Q20.8 15.4 17 15.2L11.6 17.6L14.6 13.8Q12.6 10.8 8.8 9.4Z', '#fbfaf3') + L('M20.4 11.4Q24 11.6 25.6 14.4', '#fbfaf3', 1.1) + C(25.8, 14.6, .8, '#c8102e') + L('M17 15L13 20M18.4 15L15.2 20', '#2b2b2b', .55),
  nat_add_015: () => F('#f4efdf') + taegeuk(18, 12, 6.2) + ring(18, 12, 8.4, '#24508f', .6),
  nat_add_016: () => H('#141414', '#a5231f', '#1f6b3a') + L('M11.4 17.6Q20 16.4 24.8 8.2M24.6 17.6Q16 16.4 11.2 8.2', '#f2c230', 1.4) + L('M10.2 16.4L12.8 18.8M25.8 16.4L23.2 18.8', '#f2c230', 1.1) + S(18, 6.4, 2.4, '#f2c230', 8, .5),
  nat_add_018: () => F('#fff') + taegeuk(18, 12, 5.6) + [[7, 5.2, 34, 7], [29, 18.8, 34, 0], [29, 5.2, -34, 5], [7, 18.8, -34, 2]].map(([x, y, a, m]) => trigram(x, y, a, m)).join(''),
  nat_add_019: () => F('#8c2a20') + ring(18, 12, 9.2, '#f1dfb4', .9) + S(18, 12, 7.6, '#f2c230', 7, .46) + C(18, 12, 2.2, '#8c2a20') + Array.from({ length: 7 }, (_, i) => S(+(18 + Math.cos(i * 2 * Math.PI / 7 - Math.PI / 2 + .45) * 13.6).toFixed(2), +(12 + Math.sin(i * 2 * Math.PI / 7 - Math.PI / 2 + .45) * 9.8).toFixed(2), 1, '#f1dfb4', 7, .46)).join(''),
  nat_add_023: () => F('#a4502f') + R(0, 0, 36, 2.4, '#2a1a14') + R(0, 21.6, 36, 2.4, '#2a1a14') + arms('lion', '#2a1a14', .8, 17, 12.4) + P('M15 10.6L13.4 6.4L16.4 7.6L17.8 5.6L18.8 9.6Z', '#e7c08a') + L('M8.8 11Q5.4 8.6 7.4 5.6', '#e7c08a', 1.2) + C(7.8, 5.2, 1, '#e7c08a'),
  nat_add_032: () => F('#201a18') + L('M8.4 21L24.6 4.4M27.6 21L11.4 4.4', '#a97c50', 1.1) + P('M26.4 2.6L25.6 7.2L22.4 4.2Z M9.6 2.6L10.4 7.2L13.6 4.2Z', '#dfe3e6') + P('M18 2.6Q24.4 6.4 24.4 12T18 21.4Q11.6 17.6 11.6 12T18 2.6Z', '#f4ecdc', ' stroke="#5b3420" stroke-width=".7"') + P('M14 7.2Q17 6.4 16.6 9.4T13 11.6Q12.8 8.8 14 7.2ZM20.6 11Q23.6 11 23 14T19.6 16.4Q18.6 12.6 20.6 11ZM14.6 14.6Q17 14 16.6 17.4Q14.6 17.2 14.6 14.6Z', '#3a221a') + L('M18 3.6V20.4', '#5b3420', .9),
  nat_add_034: () => F('#f08a1d') + ring(18, 12.2, 4.6, '#1f2f6b', 1.3) + P('M18 2.8L19.7 5.4L18.8 18.6H17.2L16.3 5.4Z', '#1f2f6b') + L('M14 19.6Q7.6 15.4 10.2 5.8M22 19.6Q28.4 15.4 25.8 5.8', '#1f2f6b', 1.8) + L('M12.2 20.4L18 17.6L23.8 20.4', '#1f2f6b', 1.3) + C(18, 20.4, 1, '#1f2f6b'),
  nat_add_042: () => F('#d9730d') + R(0, 0, 36, 2.2, '#8a1f24') + R(0, 21.8, 36, 2.2, '#8a1f24') + P('M18 9.4Q12 3.8 4.6 6Q8 7.6 8.2 10.2Q10.2 10.2 10.6 12.6Q12.8 12.4 13.6 14.6L18 15L22.4 14.6Q23.2 12.4 25.4 12.6Q25.8 10.2 27.8 10.2Q28 7.6 31.4 6Q24 3.8 18 9.4Z', '#f8dc83') + C(18, 7.4, 2.3, '#f8dc83') + P('M19.8 6.8L22.4 8L19.6 8.8Z', '#8a1f24') + P('M15.8 5.8L16.4 3.4L18 4.8L19.6 3.4L20.2 5.8Z', '#8a1f24') + P('M16 14.6H20L21.6 20H14.4Z', '#f8dc83') + L('M16 17.4H20', '#8a1f24', .8),
  nat_add_043: () => F('#9c1f22') + L('M8 18.6H25Q29.4 18.4 28.6 15.4T24 13.2H13Q8.4 12.6 9.4 9.6T14 7.6H20.6', '#f2c230', 2.7, ' stroke-linecap="round"') + P('M19.6 5L25.4 6.4L26.6 8L25 9.4L19.6 9.8Z', '#f2c230') + C(23.2, 7, .6, '#3a1010') + L('M26.4 8H29M29 8L30.4 7M29 8L30.4 9', '#f2c230', .6) + L('M10 18.6H24M14 13.2H23.4M14 7.6H19', '#9c1f22', .8, ' stroke-dasharray="1.2 1.6"'),
  nat_add_044: () => F('#1d5a45') + R(0, 0, 36, 2.2, '#f0cb62') + R(0, 21.8, 36, 2.2, '#f0cb62') + L('M8 20L27.4 5.6M28 20L8.6 5.6', '#e9dcc0', 1.2) + P('M30 3.6L28.8 7.4L26 4.6ZM6 3.6L7.2 7.4L10 4.6Z', '#e9dcc0') + moon(18, 11.6, 5, '#f0cb62', '#1d5a45', 1.7, -1.1, .82),
  nat_add_047: () => F('#d3a55f') + R(0, 0, 36, 2.6, '#7a3b1d') + R(0, 21.4, 36, 2.6, '#7a3b1d') + P('M10 15.4Q18 23.6 26 15.4Z', '#8a4a12') + R(16.4, 11, 3.2, 5, '#8a4a12') + R(14, 6, 8, 5.6, '#8a4a12') + P('M11.4 6.4Q18 .8 24.6 6.4Z', '#8a4a12') + C(16.4, 8.4, .8, '#3fa08c') + C(19.6, 8.4, .8, '#3fa08c') + R(16.4, 10, 3.2, .7, '#f3dba6') + [13.6, 16.5, 19.5, 22.4].map(x => C(x, 5, .55, '#3fa08c')).join('') + L('M12 16.6H24', '#f3dba6', .6),
  nat_add_056: () => F('#c10000') + R(0, 0, 18, 12, '#fff') + R(7.4, 2, 3.2, 8, '#c10000') + R(5, 4.4, 8, 3.2, '#c10000') + P('M12 19.4H31L28.8 21.6H14.6Z', '#fff') + P('M21 18.6V5.6Q29 10 29.6 18.6Z', '#fff') + L('M12.8 17.8H20', '#fff', .8),
  nat_add_058: () => F('#f7f2e4') + [0, 120, 240].map(a => `<path transform="rotate(${a} 18 12)" d="M18 4.2A7.8 7.8 0 0 1 25.6 10.4Q23.6 8 20.9 9.2A3.2 3.2 0 1 1 18 4.2Z" fill="${['#c8102e', '#24508f', '#d9a520'][a / 120]}"/>`).join(''),
  nat_add_066: () => F('#032ea1') + R(0, 5, 36, 14, '#c21a2b') + P('M7 17.6V15.8H29V17.6Z M8.6 15.8V13.6H27.4V15.8Z', '#fff') + [[11, 9.6, .9], [25, 9.6, .9], [18, 6, 1.35]].map(([x, y, k]) => P(`M${x} ${y}Q${x + 2.6 * k} ${y + 2.6 * k} ${x + 2 * k} ${13.6}H${x - 2 * k}Q${x - 2.6 * k} ${y + 2.6 * k} ${x} ${y}Z`, '#fff')).join('') + L('M12.6 17.6V15.8M15.4 17.6V15.8M18 17.6V13.8M20.6 17.6V15.8M23.4 17.6V15.8', '#c21a2b', .7),
  nat_add_068: () => F('#e3a915') + P('M3 21V18.6H33V21Z', '#8a3a16') + [[7.4, 10.4, .8], [28.6, 10.4, .8]].map(([x, y, k]) => P(`M${x} ${y - 2}L${x + .8} ${y + 1}Q${x + 1.4} ${y + 4} ${x + 4 * k} ${18.6}H${x - 4 * k}Q${x - 1.4} ${y + 4} ${x - .8} ${y + 1}Z`, '#fff3d0', ' stroke="#8a3a16" stroke-width=".5"')).join('') + Array.from({ length: 7 }, (_, i) => { const a = (-160 + i * 23.3) * Math.PI / 180, x = +(18 + Math.cos(a) * 7.6).toFixed(2), y = +(13 + Math.sin(a) * 8.6).toFixed(2); return L(`M18 14L${x} ${y}`, '#1f7a5a', 1.5) + C(x, y, 1.5, '#1f7a5a') + C(x, y, .75, '#24508f'); }).join('') + P('M16 18.6Q14.8 14.4 17.2 12.4Q16.6 9.2 18.4 8.4Q20 8.6 19.6 11Q21.4 14.8 20 18.6Z', '#24508f'),
  nat_add_072: () => H('#1a1714', ['#d9a520', .22], '#1a1714') + P('M8.4 5.6Q18 11.4 27.6 5.6V8.8Q18 14 8.4 8.8Z', '#f2c230') + P('M16 10.6H20V17.4H16Z M11.4 9.6Q14.8 13.4 12.2 17.4H14.6Q16.6 13.4 14.2 10.4Z M24.6 9.6Q21.2 13.4 23.8 17.4H21.4Q19.4 13.4 21.8 10.4Z', '#f2c230') + P('M9.4 17.4H26.6V19.8H9.4Z', '#f2c230') + L('M16.8 12.4H19.2M16.8 14H19.2M16.8 15.6H19.2', '#7a4a10', .7),
};

/* A realm whose own flag is not on record flies a banner made for it: the emblem its culture used, on a field close to
   its colour on the map, always the same one. */
const EMBLEMS = {
  nile: ['lotus', 'eye', 'falcon', 'lion'], mesopotamian: ['lion', 'sun', 'bull', 'star'], levantine: ['cedar', 'ship', 'ram'], anatolian: ['stag', 'sun', 'double eagle', 'bull'],
  aegean: ['ship', 'fish', 'sun'], italic: ['bull', 'eagle', 'ship'], iberian: ['bull', 'horse', 'sun'], berber: ['horse', 'palm', 'sun'], celtic: ['spiral', 'stag', 'horse', 'ring'],
  germanic: ['stag', 'raven', 'bull'], balkan: ['horse', 'sun', 'eagle'], steppe: ['horse', 'tamga', 'falcon', 'bow'], iranian: ['sun', 'lion', 'falcon'], indic: ['elephant', 'lotus', 'lion', 'sun', 'bull', 'wheel'],
  sinitic: ['dragon', 'tiger', 'mountain'], east_asian: ['sun', 'tiger', 'mountain'], austronesian: ['ship', 'sun', 'lotus', 'palm'], bantu: ['lion', 'spear', 'elephant', 'leopard', 'sun'],
  mesoamerican: ['jaguar', 'serpent', 'sun', 'pyramid'], andean: ['sun', 'condor'], american: ['eagle', 'bear paw', 'sun', 'mound'], arctic: ['whale', 'snowflake', 'polar bear paw'], oceanian: ['palm', 'sun', 'horse'],
};
const MUSLIM = /sultanate|emirate|caliphate|beylik|\bmosul|artuqid|eldiguzid|salghurid|ghurid|bornu|wadai|darfur|toucouleur|hadhramaut|khwarazm|swahili|gowa|maguindanao|volga bulgaria/i;
/** [field, emblem, second colour, hue of the field] */
const CLOTHS = [['#7d1f23', '#f0cb62', '#4d1015', 0], ['#a3471d', '#f6e7c4', '#6d2b10', 18], ['#c4922a', '#3a1d14', '#7d1f23', 42], ['#5c6b2c', '#f0dc9a', '#38431a', 72], ['#1d5a45', '#f0cb62', '#0f382a', 150], ['#1f6470', '#f4ecd8', '#113e46', 188], ['#1f3f72', '#f0cb62', '#10244a', 218], ['#46306f', '#f0cb62', '#2a1b48', 262], ['#6b2550', '#f0cb62', '#421430', 318]];
export function cultureFlag(entity, seed) {
  const name = entity.displayName || entity.name || '', hue = Number.isFinite(entity.color?.h) ? entity.color.h : seed % 360, far = h => { const d = Math.abs(h - hue) % 360; return Math.min(d, 360 - d); };
  const [field, ink, second] = CLOTHS.reduce((best, q) => far(q[3]) < far(best[3]) ? q : best);
  const list = MUSLIM.test(name) ? ['crescent'] : EMBLEMS[entity.cultureId] || ['sun', 'eagle', 'star'], motif = list[(seed >>> 5) % list.length], layout = seed % 4;
  const ground = layout === 1 ? F(second) + R(2, 2, 32, 20, field) : layout === 2 ? F(field) + R(0, 0, 6, 24, second) + R(6, 0, .9, 24, ink) : layout === 3 ? F(field) + R(0, 0, 36, 3.4, second) + R(0, 20.6, 36, 3.4, second) : F(field);
  return ground + arms(motif, ink, layout ? .74 : .86, layout === 2 ? 21 : 18, 12);
}

const tools = (x, y, k, c) => `<g transform="translate(${x} ${y}) scale(${k})">` + L('M-3.4 3.6L2.4 -2.4M.2 -4L4 -.4', c, 1.5) + L('M-1.6 -4A4.4 4.4 0 1 1 -3.4 3M-3.6 3L-4.8 4.4', c, 1.4) + '</g>';
/** Flags of nations that share an id with another age, by the name they bear: the Union of 1930 is not the Russia of 1871. */
const NAMED = {
  'soviet union': () => F('#cc1f1a') + tools(8, 8.6, .9, '#ffd42a') + S(8, 2.6, 1.7, '#ffd42a'),
  'german reich': e => e.government === 'military_junta' ? H('#111', '#fff', '#c8102e') : H('#111', '#dd0000', '#ffce00'), // from 1933 the old black, white and red; never the party's own flag
  'kingdom of italy': () => V('#008c45', '#f4f5f0', '#cd212a') + shield(18, 12, '#c8102e', 1.5, '#1f4fa3') + R(17.1, 7.4, 1.8, 9, '#fff') + R(14.2, 10, 7.6, 1.8, '#fff'),
  'republic of china': () => F('#d2001c') + R(0, 0, 18, 12, '#000095') + S(9, 6, 4.6, '#fff', 12, .62) + C(9, 6, 2.9, '#000095') + C(9, 6, 2.4, '#fff'),
  'chinese communists': () => F('#c8171b') + tools(18, 12, 1.5, '#ffd42a'),
  'british raj': () => F('#c8102e') + canton + C(27, 12, 4.6, '#1f3f8f') + S(27, 12, 3.4, '#fff', 8, .5) + ring(27, 12, 4.6, '#f2c230', .8),
  'morocco': () => F('#c1272d') + L('M18 6.2L21.5 17L12.3 10.4H23.7L14.5 17Z', '#006233', 1.2),
  'imperial state of persia': () => H('#239f40', '#fff', '#da0000') + rays(19.6, 10.6, 2, 4.2, 14, '#e5b92c', .8) + arms('lion', '#d9a520', .36, 18, 12.4),
  'spanish republic': () => H('#c60b1e', '#ffc400', '#5b2a6e'), 'spanish state': () => H(['#c60b1e', 1], ['#ffc400', 2], ['#c60b1e', 1]) + arms('eagle', '#2a2320', .4, 13, 12),
  'portuguese republic': () => FLAGS.modern.portugal(), 'hellenic republic': () => cross('#0d5eaf', '#fff', 4.6),
};
/** The inner drawing of the flag a nation bears by name, or ''. */
export function namedFlag(entity) { const f = NAMED[String(entity?.displayName || entity?.name || '').toLowerCase()] || NAMED[String(entity?.homeName || '').toLowerCase()]; return f ? f(entity) : ''; }

/** The inner drawing of a real flag, or '' when this realm has none on record. */
export function stateFlag(id) {
  const key = String(id || '').toLowerCase(); if (Object.hasOwn(ROSTER, key)) return ROSTER[key]();
  const m = /^realm_([a-z]+)_(.+)$/.exec(key), set = m && FLAGS[m[1]];
  return set && Object.hasOwn(set, m[2]) ? set[m[2]]() : '';
}
export const STATE_FLAG_IDS = Object.freeze([...Object.keys(ROSTER), ...Object.entries(FLAGS).flatMap(([era, set]) => Object.keys(set).map(k => `realm_${era}_${k}`))]);
