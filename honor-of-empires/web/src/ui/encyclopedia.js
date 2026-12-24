/** The encyclopedia: everything the game is made of, found by typing a few letters. Read straight from the rules, so it cannot go out of date. */
import { UNITS, UNIT_BY_ID, BUILDINGS, TECHS, TECH_BY_ID, GOVERNMENTS, LAWS, DECISIONS, ERA_BY_ID } from '../data/rules.js';
import { WONDERS } from '../data/wonders.js';
import { FAITHS, IDEOLOGIES } from '../data/faiths.js';
import { LANDMARKS } from '../data/landmarks.js';
import { STRATEGIC } from '../data/resources.js';
import { SIEGE_WORKS } from '../data/siege_works.js';
import { armOfUnit } from '../sim/air_command.js';
import { PAGE_HELP } from './page_help.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const plain = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const tech = id => id && TECH_BY_ID[id] ? `Needs ${TECH_BY_ID[id].name}.` : '';
const era = id => ERA_BY_ID[id]?.name || '';
const costOf = c => Object.entries(c || {}).filter(([, n]) => n > 0).map(([k, n]) => `${n} ${k}`).join(', ');
const ARM = { land: 'Land unit', sea: 'Ship', air: 'Aircraft', drones: 'Drone' };
let entries = null;
export function encyclopediaEntries() {
  if (entries) return entries; const out = [], seen = new Set();
  const add = (kind, name, when, ...text) => { const key = kind + '|' + name; if (!name || seen.has(key)) return; seen.add(key); out.push({ kind, name, when: when || '', text: text.filter(Boolean).join(' '), key: plain(name) }); };
  for (const u of UNITS) if (!u.levy) { const t = TECH_BY_ID[u.requires]; add(ARM[armOfUnit(u)], u.name, era(u.era || t?.era), `Attack ${u.attack}, defence ${u.defense}.`, u.text, tech(u.requires), costOf(u.cost) && `Costs ${costOf(u.cost)}.`, UNIT_BY_ID[u.upgradesTo] && `Later becomes ${UNIT_BY_ID[u.upgradesTo].name}.`); }
  for (const b of BUILDINGS) add('Building', b.name, era(TECH_BY_ID[b.requires]?.era), b.text, tech(b.requires), costOf(b.cost) && `Costs ${costOf(b.cost)}.`);
  for (const t of TECHS) { const opens = [...UNITS, ...BUILDINGS].filter(x => x.requires === t.id).map(x => x.name); add('Technology', t.name, era(t.era), t.text, t.requires?.length ? `Follows ${t.requires.map(id => TECH_BY_ID[id]?.name).filter(Boolean).join(' and ')}.` : '', opens.length ? `Opens ${opens.slice(0, 6).join(', ')}.` : ''); }
  for (const g of GOVERNMENTS) add('Government', g.name, (g.eras || []).map(era).join(', '), g.text, tech(g.requires));
  for (const l of LAWS || []) add('Law', l.name, era(TECH_BY_ID[l.requires]?.era), l.text, tech(l.requires));
  for (const d of DECISIONS || []) add('Decree', d.name, era(TECH_BY_ID[d.requires]?.era), d.text, tech(d.requires));
  for (const w of WONDERS) add('Wonder', w.name, era(w.era), w.text, tech(w.requires));
  for (const f of FAITHS) add('Faith', f.name, '', f.text || f.bonus);
  for (const i of IDEOLOGIES) add('Ideology', i.name, '', i.text);
  for (const l of LANDMARKS) add('Landmark', l.name, '', l.text);
  for (const r of STRATEGIC) add('Resource', r.name, era(r.era), r.text);
  for (const s of SIEGE_WORKS) for (const a of s.ages || []) add('Siege work', a.name, era(TECH_BY_ID[a.tech]?.era), a.text, tech(a.tech));
  for (const p of Object.values(PAGE_HELP)) add('How to play', p.title, '', p.what, ...p.steps, p.tip);
  return entries = out;
}
/** The best matches for a few typed letters: names that start with them first, then names and texts that hold them. */
export function searchEncyclopedia(query, limit = 40) {
  const q = plain(query).trim(); if (q.length < 2) return [];
  const words = q.split(/\s+/);
  return encyclopediaEntries().map(e => { const body = plain(e.text), kind = plain(e.kind);
    if (!words.every(w => e.key.includes(w) || body.includes(w) || kind.includes(w))) return null;
    return [e, e.key === q ? 0 : e.key.startsWith(q) ? 1 : words.every(w => e.key.includes(w)) ? 2 : 3]; })
    .filter(Boolean).sort((a, b) => a[1] - b[1] || a[0].name.localeCompare(b[0].name)).slice(0, limit).map(([e]) => e);
}
const kinds = () => [...new Set(encyclopediaEntries().map(e => e.kind))];
export const entryHtml = e => `<details class="enc-hit"><summary><b>${esc(e.name)}</b><span>${esc([e.kind, e.when].filter(Boolean).join(' · '))}</span></summary><p>${esc(e.text)}</p></details>`;
export const encyclopediaHtml = () => `<div class="enc-find"><label><span>Search the encyclopedia</span><input type="search" class="enc-q" placeholder="A unit, building, law, technology…" autocomplete="off" spellcheck="false"></label><select class="enc-kind" aria-label="Browse by kind"><option value="">Browse by kind</option>${kinds().map(k => `<option>${esc(k)}</option>`).join('')}</select></div><div class="enc-hits" aria-live="polite"></div>`;
/** Wires the search box inside `host`. */
export function bindEncyclopedia(host) {
  const q = host.querySelector('.enc-q'), k = host.querySelector('.enc-kind'), hits = host.querySelector('.enc-hits'); if (!q || !hits) return;
  const show = () => {
    const kind = k?.value || '', text = q.value;
    const list = text.trim().length >= 2 ? searchEncyclopedia(text, 200).filter(e => !kind || e.kind === kind).slice(0, 40) : kind ? encyclopediaEntries().filter(e => e.kind === kind) : [];
    hits.innerHTML = list.length ? list.map(entryHtml).join('') : text.trim().length >= 2 ? '<p class="note">Nothing found. Try fewer letters.</p>' : '';
    host.classList.toggle('enc-busy', list.length > 0 || text.trim().length >= 2);
  };
  q.addEventListener('input', show); k?.addEventListener('change', show); q.addEventListener('keydown', e => e.stopPropagation());
}
