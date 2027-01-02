/**
 * Facts as tiles, not as a ledger (CEO, 24 December 2026).
 *
 * Pages write their figures as plain label-and-value lists (<dl class="kv">). This turns each pair into a small tile with
 * the emblem of its subject, a large figure, and green or red where the figure is a gain or a loss. Longer texts keep the
 * width they need. Nothing about the pages themselves has to know.
 */
import { dressRealUnits } from '../data/real_units.js';
import { engraved } from './emblems.js';
const SUBJECT = [[/gold|income|tax|treasur|money|cost|upkeep|price|debt|loan|profit|earn|wage|saving/i, 'coins'], [/food|harvest|grain|hunger|growth/i, 'wheat'], [/manpower|soldier|army|armies|garrison|guard|troop|men\b|force/i, 'helmet'], [/tank|gun|artiller|batter/i, 'cannon'], [/aircraft|air\b|wing|plane|bomber/i, 'plane'], [/drone/i, 'drones'], [/ship|fleet|navy|submarine|carrier|harbou?r|port/i, 'anchor'], [/missile|rocket/i, 'missile'], [/nuclear|warhead/i, 'atom'], [/stabil|order|unity|legitim|approv|loyal/i, 'scales'], [/people|popul|citizen|subject/i, 'people'], [/city|cities|town|provinc|territor|land/i, 'city'], [/wall|defen[cs]e|fort/i, 'castle'], [/research|science|tech|knowledge/i, 'lens'], [/faith|relig|god/i, 'fire'], [/trade|route|market|export|import/i, 'ship'], [/victor|wins?\b|score|legacy|fame|prestige/i, 'star'], [/defeat|casualt|loss|killed|war\b/i, 'swords'], [/law|decree|decision/i, 'scroll'], [/leader|ruler|king|queen|crown|govern/i, 'crown'], [/turn|year|time|date|age\b/i, 'clock'], [/influence|diplom|opinion|allian|treat/i, 'hands'], [/build|work|construct|production/i, 'hammer'], [/capital/i, 'standard']];
export const subjectOf = label => (SUBJECT.find(([re]) => re.test(label)) || [0, 'seal'])[1];
export function dressFacts(root, era) {
  if (root?.nodeType !== 1) return;
  const lists = [...(root.matches?.('dl.kv') ? [root] : []), ...root.querySelectorAll('dl.kv')];
  for (const dl of lists) {
    if (dl.dataset.tiles || dl.closest('[data-plain]')) continue; dl.dataset.tiles = '1'; let pair = null; const all = [];
    for (const el of [...dl.children]) { if (el.tagName === 'DT') { pair = document.createElement('div'); pair.className = 'fact'; el.before(pair); pair.append(el); all.push(pair); } else if (pair && el.tagName === 'DD') pair.append(el); }
    for (const f of all) {
      const dt = f.querySelector('dt'), dd = f.querySelector('dd'); if (!dd) continue; const text = dd.textContent.trim();
      const mark = document.createElement('i'); mark.className = 'fact-ic'; mark.innerHTML = engraved(subjectOf(dt.textContent), era); f.prepend(mark);
      if (text.length > 20 || dd.querySelector('button,select')) f.classList.add('wide');
      if (!dd.querySelector('.p7-up,.p7-down')) { if (/^\+\s?[\d.]/.test(text) && !/^\+0(\.0+)?\b/.test(text)) dd.classList.add('p7-up'); else if (/^[−-]\s?[\d.]/.test(text)) dd.classList.add('p7-down'); }
    }
  }
}
export function watchFacts(root, eraOf) {
  if (typeof MutationObserver === 'undefined' || !root?.isConnected) return null;
  const seen = new MutationObserver(list => { for (const m of list) for (const n of m.addedNodes) dressRealUnits(n); for (const m of list) for (const n of m.addedNodes) if (n.nodeType === 3) dressSigns(n); else if (n.nodeType === 1 && !n.classList.contains('fact')) { dressFacts(n, eraOf()); dressSigns(n); } });
  seen.observe(root, { childList: true, subtree: true }); dressRealUnits(root); dressFacts(root, eraOf()); dressSigns(root); return seen;
}

/* A gain reads green and a loss red wherever a rule states its effect: "+12% food, −3 stability". For what it is better to
   have less of (upkeep, unrest, prices), fewer is the gain. */
const LESS = 'upkeep|costs?|prices?|unrest|corruption|inflation|attrition|casualt\\w*|losses|tension|loan|debt|resistance|war weariness|exhaustion|pollution';
const LESS_AFTER = new RegExp(`^\\s*(?:[\\w-]+\\s){0,2}?(?:${LESS})`, 'i'), LESS_BEFORE = new RegExp(`(?:${LESS})[:\\s]*$`, 'i');
const SIGNED = /([+\u2212-]\s?\d[\d,.]*(?:%|[kMBT]\b)?)/;
const PLAIN = '.council,.cc,.tech-tree,.techpanel,.np,.hud-nav,[data-plain],button.act,button.x,button.mini,select,textarea,svg,script,style', MARKED = '.sg-up,.sg-dn,.p7-up,.p7-down,.p7-flat,.up,.down,.good,.bad,.neg';
/* On a dark plate the colors are lighter. The plate is known by its own lettering: light letters stand on dark. */
const onDark = el => { const c = (getComputedStyle(el).color.match(/[\d.]+/g) || [0, 0, 0]).map(Number); return c[0] * .3 + c[1] * .59 + c[2] * .11 > 140; };
export function dressSigns(root) {
  if (root?.nodeType === 3) root = root.parentElement;
  if (root?.nodeType !== 1 || root.closest(PLAIN)) return;
  if (typeof getComputedStyle === 'function') for (const el of root.querySelectorAll(MARKED)) if (!el.dataset.signs) { el.dataset.signs = '1'; if (el.childNodes.length === 1 && el.firstChild.nodeType === 3 && /^-\s?\d/.test(el.textContent)) el.firstChild.data = el.textContent.replace('-', '\u2212'); if (el.parentElement && onDark(el.parentElement)) el.classList.add('lit'); }
  const found = [], walk = document.createTreeWalker(root, 4);
  while (walk.nextNode()) { const node = walk.currentNode; if (SIGNED.test(node.data) && !node.parentElement.closest(MARKED) && !node.parentElement.closest(PLAIN) && node.parentElement.tagName !== 'BUTTON') found.push(node); }
  for (const node of found) {
    const el = node.parentElement, lit = onDark(el) ? ' lit' : '', parts = node.data.split(new RegExp(SIGNED, 'g')), out = document.createDocumentFragment(); let any = false;
    parts.forEach((part, i) => {
      const before = parts[i - 1] || '';
      if (i % 2 === 0 || /[\w)]$/.test(before) || /^.\s?0(?:\.0+)?%?$/.test(part)) { if (part) out.append(part); return; }
      const alone = parts.length === 3 && !parts[0].trim() && !parts[2].trim(), after = parts[i + 1]?.trim() ? parts[i + 1] : alone ? el.nextSibling?.textContent || '' : '', lead = before.trim() ? before : alone ? el.previousSibling?.textContent || '' : '';
      const up = part[0] === '+', better = LESS_AFTER.test(after) || (!/^\s*\w/.test(after) && LESS_BEFORE.test(lead)) ? !up : up, b = document.createElement('b');
      b.className = (better ? 'sg-up' : 'sg-dn') + lit; b.dataset.signs = '1'; b.textContent = part.replace(/^-/, '\u2212'); out.append(b); any = true;
    });
    if (any) node.replaceWith(out);
  }
}
