/**
 * Real quantities (CEO, 28 Dec 2026): "I want resource numbers to match realistic numbers… costs on all levels, era by era."
 *
 * The simulation counts goods in lots. How much one lot holds depends on the age of the player's nation: a lot of gold is a
 * few talents in the Bronze Age and a hundred thousand in 1930; a lot of coal is a million tons. Every store, price and
 * income is shown in these quantities, so all of them keep their proportions and the balance of the game is untouched.
 * Nothing here is saved, and no rule reads it.
 *
 * Checked against history: England about 1200 holds some 90,000 tons of grain and a treasury near a million silver pennies;
 * a castle takes some 10,000 tons of stone; the United States of 1930 keep over a hundred million tons of coal and several
 * million of grain, and a tank regiment costs some twenty million.
 */
import { headcount } from './numbers.js';
/*              ancient bronze iron medieval renaissance industrial 1930  2026   future */
const LOTS = {
  gold:      [10,     100,   1e3,  1e3,     1e3,        1e4,       1e5,  1e7,   1e8],
  food:      [10,     100,   100,  100,     100,        1e3,       1e3,  1e4,   1e4],
  wood:      [10,     10,    100,  100,     100,        1e3,       1e3,  1e4,   1e4],
  stone:     [10,     10,    100,  100,     100,        1e3,       1e3,  1e4,   1e4],
  bronze:    [10,     10,    10,   10,      10,         1e3,       1e3,  1e3,   1e3],
  iron:      [100,    100,   100,  100,     100,        1e4,       1e4,  1e5,   1e5],
  horses:    [1e3,    1e3,   1e3,  1e3,     1e3,        1e3,       1e3,  1e3,   1e3],
  saltpetre: [100,    100,   100,  100,     100,        100,       1e3,  1e3,   1e3],
  coal:      [1e6,    1e6,   1e6,  1e6,     1e6,        1e6,       1e6,  1e6,   1e6],
  oil:       [1e6,    1e6,   1e6,  1e6,     1e6,        1e6,       1e6,  1e7,   1e7],
  uranium:   [100,    100,   100,  100,     100,        100,       100,  100,   100],
  helium3:   [1,      1,     1,    1,       1,          1,         1,    1,     1],
};
export const UNIT_OF = Object.freeze({ gold: '', food: 'tons', wood: 'tons', stone: 'tons', bronze: 'tons', iron: 'tons', horses: 'head', saltpetre: 'tons', coal: 'tons', oil: 'barrels', uranium: 'tons', helium3: 'tons' });
const AGES = ['ancient', 'bronze', 'iron', 'medieval', 'renaissance', 'industrial', 'modern', 'future'];
/** Which column applies. A campaign that began in 1930 keeps its money: a thousandfold jump on some New Year's Day would be absurd. */
export function columnOf(eraId, startYear = null, startEra = null) {
  const i = Math.max(0, AGES.indexOf(eraId)), late = startEra === 'future' || (startEra === 'modern' && !(startYear && startYear < 1950));
  return i < 6 ? i : i === 6 ? (late ? 7 : 6) : (late ? 8 : 7);
}
let now = null; // { col, pace } of the campaign on screen; without one, plain lots are shown (tests, tools)
export function setRealUnits(column, pace = 1) { now = column == null ? null : { col: column, pace }; }
export const lotOf = id => now && LOTS[id] ? LOTS[id][now.col] : 1;
export const DONE = '\u2060'; // an invisible mark: this figure is already a real quantity
/** 950, 34.4k, 6.8M, 1.2B, 3.4T */
export function short(v) {
  const a = Math.abs(v), cut = (n, s) => (n >= 100 ? String(Math.round(n)) : String(Math.round(n * 10) / 10)) + s;
  if (a >= 999.5e9) return cut(a / 1e12, 'T'); if (a >= 999.5e6) return cut(a / 1e9, 'B'); if (a >= 999.5e3) return cut(a / 1e6, 'M'); if (a >= 9995) return cut(a / 1e3, 'k');
  return (a >= 100 ? Math.round(a) : Math.round(a * 10) / 10).toLocaleString('en-US');
}
/** A quantity of a good without its sign's word: "91M". Unknown goods (influence, research) are left as they are. */
export function amount(id, v) {
  if (id === 'manpower') return headcount(v);
  const text = (v < 0 ? '−' : '') + short((Number(v) || 0) * lotOf(id)); return now && LOTS[id] ? text + DONE : text;
}
const WORDS = 'gold|food|wood|stone|bronze|iron|horses|saltpetre|saltpeter|coal|oil|uranium|helium-3';
const ID = w => { const k = w.toLowerCase(); return k === 'helium-3' ? 'helium3' : k === 'saltpeter' ? 'saltpetre' : k; };
const NOT_GOODS = '(?!\\s*(?:mines?|deposits?|fields?|wells?|walls?|age|ages|working|works|roads?|towns?|coins?|tax|tools|weapons?|ore|refiner|plants?|powder|guard|gate|curtain|bridge|circle)\\b)';
const NUMBER = '(\\d[\\d,]*(?:\\.\\d+)?)(?![\\d.,%kMBT×]|' + DONE + ')';
const PER_YEAR = new RegExp(NUMBER + '((?: more)? (?:' + WORDS + '|materials \\(stone\\)|influence|research))(?:/yr| a year)\\b', 'gi');
const GOODS = new RegExp('(\\b(?:in|of|by|AD|since|from) )?' + NUMBER + '((?: more| extra| of)? (' + WORDS + ')\\b)' + NOT_GOODS, 'gi');
const LEFT = new RegExp('((' + WORDS + ')\\b[^()\\d]{0,14}\\()' + NUMBER + '( available| left| in store|\\))', 'gi');
const MAYBE = new RegExp('(?:' + WORDS + ')\\b[^()\\d]{0,14}\\(\\d|\\d.{0,12} (?:' + WORDS + '|influence(?:/yr| a year)|research(?:/yr| a year)|materials)', 'i');
const num = s => Number(s.replace(/,/g, ''));
const goodIn = words => { const m = new RegExp(WORDS, 'i').exec(words); return m ? ID(m[0]) : /materials/i.test(words) ? 'stone' : null; };
/** Rewrite the figures in a sentence written in lots: "+2 wood/yr", "Not enough gold: 60 gold". */
export function realText(text) {
  if (!now || !MAYBE.test(text)) return text;
  return text.replace(PER_YEAR, (m, n, words) => { const id = goodIn(words), v = num(n) * now.pace; return (id ? short(v * lotOf(id)) + DONE : short(v)) + words.replace(/materials \(stone\)/i, 'stone') + ' a turn'; })
    .replace(GOODS, (m, before, n, words, word) => { if (before && /^\d{3,4}$/.test(n)) return m; return (before || '') + short(num(n) * lotOf(ID(word))) + DONE + words; })
    .replace(LEFT, (m, before, word, n, after) => before + short(num(n) * lotOf(ID(word))) + DONE + after);
}
/** Keep every sentence the game writes in real quantities. Runs before gains and losses are colored. */
export function dressRealUnits(root) {
  if (!now || !root) return;
  if (root.nodeType === 3) { if (MAYBE.test(root.data)) { const t = realText(root.data); if (t !== root.data) root.data = t; } return; }
  if (root.nodeType !== 1 || root.closest('[data-plain-units],textarea,input,script,style')) return;
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); while (w.nextNode()) { const n = w.currentNode; if (MAYBE.test(n.data)) { const t = realText(n.data); if (t !== n.data) n.data = t; } }
}
