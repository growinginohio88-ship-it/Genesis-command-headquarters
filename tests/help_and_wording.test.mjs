/* The question marks and the wording of the pages (UI check of 23 December 2026). */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { helpHtml, optionHelp, readGuide } from '../honor-of-empires/web/src/ui/option_help.js';

const SRC = path.join(path.dirname(fileURLToPath(import.meta.url)), '../honor-of-empires/web/src');
const read = f => fs.readFileSync(path.join(SRC, f), 'utf8');
const files = (dir = '') => fs.readdirSync(path.join(SRC, dir), { withFileTypes: true })
  .flatMap(e => e.isDirectory() ? files(path.join(dir, e.name)) : e.name.endsWith('.js') ? [path.join(dir, e.name)] : []);
const unescape = t => t.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

test('every question mark opens the same layout: what it is, how to use it, what helps, good to know', () => {
  const h = helpHtml({ what: ['First line', 'Second line.'], steps: ['Do this.', 'Then that.'], helps: ['A tax cut'], tip: 'A tip.' }, '<i>more</i>');
  assert.match(h, /class="help-what">First line\.</);
  assert.equal((h.match(/<ol>.*<\/ol>/)[0].match(/<li>/g)).length, 2);
  assert.ok(h.indexOf('How to use it') < h.indexOf('What helps') && h.indexOf('What helps') < h.indexOf('Good to know'));
  assert.ok(h.endsWith('<i>more</i></div>'));
  assert.doesNotMatch(helpHtml({ what: 'Only this' }), /<ol>|<ul>|Good to know/);
});

test('a question mark beside a system keeps its text, steps and tip, and never lets text become HTML', () => {
  const html = optionHelp('Taxes "high"', 'What <b>it</b> is', false, null, { steps: ['One'], tip: 'Tip' });
  assert.doesNotMatch(html, /<b>/);
  const g = readGuide(unescape(html.match(/data-option-details="([^"]*)"/)[1]));
  assert.deepEqual(g, { what: ['What <b>it</b> is'], steps: ['One'], tip: 'Tip' });
  assert.doesNotMatch(helpHtml(g), /<b>it/);
  assert.deepEqual(readGuide('plain old text'), { what: 'plain old text' });
});

test('prices with resource pictures are never escaped into raw HTML', () => {
  for (const f of files('ui')) assert.doesNotMatch(read(f), /esc\(costText\((?!orderCost)/, f);
});

test('long how-to texts stay behind a question mark', () => {
  // text a page always shows, without any value of the moment in it
  for (const f of ['ui/game_ui.js', 'ui/statecraft_panels.js', 'ui/forces_panel.js', 'ui/option_panels.js', 'ui/council_chamber.js', 'ui/war_table.js'])
    for (const [, t] of read(f).matchAll(/<p class="note">([^<$]*)<\/p>/g)) if (!t.includes("'+")) assert.ok(t.length <= 150, `${f}: ${t}`);
});

test('every shared table a module uses is imported or made there', () => {
  // a missing import only shows when that line runs, in the middle of somebody's turn
  for (const f of files()) {
    const code = read(f).replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
    for (const name of new Set(code.match(/(?<![.\w$'"-])[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)*_BY_ID\b(?!['"]|:)/g) || []))
      assert.match(code, new RegExp(`(import[^;]*?\\b${name}\\b[^;]*?from)|((const|let|var)\\s[^;]*?\\b${name}\\b)`), `${f} uses ${name} without importing it`);
  }
});

test('every card of the war page has its own question mark', async () => {
  const { CARD_HELP } = await import('../honor-of-empires/web/src/ui/war_table.js');
  const used = [...read('ui/war_table.js').matchAll(/\bcard\('(\w+)'/g)].map(m => m[1]);
  assert.ok(used.length >= 10);
  for (const id of used) { const [what, more] = CARD_HELP[id] || []; assert.ok(what && more.steps.length >= 2 && more.tip, id); }
});
test('an army that is wiped out by fire gives back its general and its junior officers', async () => {
  const { releaseGeneral } = await import('../honor-of-empires/web/src/sim/util.js');
  const s = { greatPeople: { g: { role: 'general', assignment: 'a1' }, j: { role: 'junior_commander', assignment: 'a1' }, k: { role: 'general', assignment: 'a2' } } };
  releaseGeneral(s, { id: 'a1', generalId: 'g', juniorIds: ['j', 'k', 'gone'] });
  assert.deepEqual(s.greatPeople, { g: { role: 'none', assignment: null }, j: { role: 'none', assignment: null }, k: { role: 'general', assignment: 'a2' } });
  // nobody may take an army off the map without it
  for (const f of ['sim/bombardment.js', 'sim/field_works.js', 'sim/future.js']) for (const line of read(f).split('\n')) if (/delete (s|state)\.armies\[/.test(line)) assert.match(line, /releaseGeneral\(/, f);
});
