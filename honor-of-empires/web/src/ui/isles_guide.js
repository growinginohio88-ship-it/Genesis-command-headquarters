/**
 * The guide of the War for the Isles (CEO, 24 December 2026): one voice, one task at a time, and a finger on the button.
 * Scenes of the years after 1297 open over the map, and its great battles are fought on the ordinary battle screen;
 * afterwards the player sees what they did beside what really happened.
 * When the Isles are won the guide shows the history they wrote, and then the game that waits beyond the map.
 */
import { NationalAdvisor, advisorLevel, normalizeAdvisor, milestoneFor } from './advisor.js';
import { storyFor, beginStory, storyBeat, storyOrder, storyDeed, storyNext, storyChoose, storyFight, storyBattleEnd } from '../sim/isles_story.js';
import { effectFacts } from '../sim/succession.js';
import { faceOf } from './government_hall.js';
import { eraBannerArt, artUrl, islesSceneArt, unitCardArt } from './art.js';
import { emblem, engraved, EMBLEM_AGES } from './emblems.js';
import { slip } from './action_show.js';
import { geometry } from './map_view.js';
import { CAMPAIGN_KEY } from '../data/active_map.js';
import { ERA_BY_ID, UNIT_BY_ID } from '../data/rules.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
/** What a decision brings, as short signed facts. */
export function sceneFacts(f = {}) {
  const sign = n => (n > 0 ? '+' : '−') + Math.abs(n), out = [];
  for (const k of ['gold', 'food', 'influence']) if (f[k]) out.push({ text: `${sign(f[k])} ${k}`, good: f[k] > 0 });
  if (f.army) out.push({ text: `+1 army: ${f.army.name}`, good: true }); if (f.fleet) out.push({ text: '+1 fleet', good: true }); if (f.gp) out.push({ text: `${f.gp.name} serves you`, good: true });
  if (f.lands) out.push({ text: `+${f.lands.length} ${f.lands.length === 1 ? 'province' : 'provinces'}`, good: true }); for (const n of f.unite || []) out.push({ text: `${n.replace(/^(Kingdom|House|Lordship|Earldom|Principality) of (the )?/, '')} joins you`, good: true });
  if (f.lose) out.push({ text: `${f.lose} is lost`, good: false }); if (f.ruler) out.push({ text: `${f.ruler.gp || f.ruler.name} rules`, good: true });
  for (const x of effectFacts(f.mod?.effects)) out.push({ ...x, text: `${x.text}, ${f.mod.turns} turns` });
  const short = n => n.replace(/^(Kingdom|Lordship|Earldom|Principality) of (the )?/, '');
  if (f.ally) out.push({ text: `Alliance: ${short(f.ally)}`, good: true }); if (f.peace) out.push({ text: `Peace: ${short(f.peace)}`, good: true }); if (f.war) out.push({ text: `War: ${short(f.war)}`, good: false }); if (f.claimAll) out.push({ text: `Claims on ${short(f.claimAll)}`, good: true }); if (f.free) out.push({ text: `${short(f.free)} breaks free`, good: true });
  if (f.rival) out.push({ text: `${short(f.rival.realm)} ${Object.values(f.rival.effects)[0] < 0 ? 'weakened' : 'strengthened'}`, good: Object.values(f.rival.effects)[0] < 0 });
  const o = Object.entries(f.opinion || {}).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, 2); for (const [n, v] of o) out.push({ text: `${short(n)} ${v > 0 ? 'pleased' : 'angered'}`, good: v > 0 });
  return out.slice(0, 6);
}
const sceneStyle = id => `--ct-art:url('${artUrl(islesSceneArt(id))}')`;
const chips = list => `<span class="gh-chips">${list.map(f => `<em class="${f.good ? 'up' : 'down'}">${esc(f.text)}</em>`).join('')}</span>`;

/** The governor buttons of land that is still new to us. */
const list0 = (ui, root) => [...root.querySelectorAll('[data-a="choose-governor"]')].filter(e => (ui.st.territories[e.dataset.t]?.integration ?? 100) < 100);
export class IslesGuide extends NationalAdvisor {
  constructor(ui) { super(ui); this.guided = !!ui.st.story || ui.st.settings?.story !== 'free'; this.pointer = document.createElement('div'); this.pointer.className = 'ig-point'; this.pointer.hidden = true; this.pointer.innerHTML = engraved('up', 'medieval'); ui.root.append(this.pointer); this.tick = setInterval(() => { if (!document.hidden && this.card && this.beat?.kind === 'task' && !this.beat.done) this.point(true); }, 450); }
  get beat() { return this.guided && this.level === 'full' ? storyBeat(this.ui.st) : null; }
  setLevel(v) { this.ui.prefs.advisorLevel = advisorLevel(v); this.ui.prefs.save?.(); if (v === 'full') this.start(); else this.close(); }
  choose() { this.setLevel(this.guided ? 'full' : 'milestones'); }
  resume() { if (this.guided) this.start(); }
  start() { if (!this.guided || this.level !== 'full') return; if (!this.ui.st.story) this.commit(d => ({ ok: beginStory(d) })); this.show(); }
  commit(fn) { let out; const r = this.ui.s.commitImmediate(d => (out = fn(d) || { ok: true })); return r?.ok === false ? r : out; }
  close() { this.clearTarget?.(); if (this.pointer) this.pointer.hidden = true; if (this.ui?.map) { this.ui.map.beacon = null; this.ui.map.invalidateFx?.(); } this.card?.remove(); this.card = null; this.lesson = null; this.kind = null; this.root?.querySelector('.ig-scene')?.remove(); }
  destroy() { clearInterval(this.tick); super.destroy(); this.pointer?.remove(); }
  skipAll() { this.commit(d => { if (d.story) d.story.closed = true; return { ok: true }; }); this.progress.finished = true; this.persist(); this.close(); }
  onOrder(o, accepted) { if (!accepted || !this.beat || this.beat.kind !== 'task') return; const apply = () => { if (this.commit(d => ({ ok: storyOrder(d, o) }))?.ok) this.show(); }; if (this.ui.s._draft) setTimeout(apply); else apply(); }
  onTurn() { if (this.beat) this.show(); else if (!this.guided && this.level !== 'off') { const l = milestoneFor(this.ui.st, this.ui.s.playerId, this.progress.seen); if (l) this.progress.seen.push(l.id); } }
  refresh() {
    if (this.queued || !this.guided) return; this.queued = true;
    requestAnimationFrame(() => { this.queued = false; const b = this.beat; if (!b || !this.root.isConnected) return; if (b.kind === 'task' && b.id === 'look' && !b.done && this.ui.map.selected === b.prize?.id) { this.commit(d => ({ ok: storyDeed(d, 'look') })); this.show(); return; } if ((!this.card || b.kind !== 'task' && b.stage !== 'fighting') && !this.root.querySelector('.ig-scene')) { this.show(); return; } if (b.kind === 'task' && b.done && !this.cheered) { this.show(); return; } this.point(); });
  }
  /** Draw whatever the story asks for now. */
  show() {
    const b = this.beat; if (!b) { this.close(); return; } if (this.root.querySelector('.court,.ig-scene')) return;
    if (b.kind !== 'task') {
      this.clearTarget(); this.card?.remove(); this.card = null; this.pointer.hidden = true; if (b.kind === 'battle' && b.stage === 'fighting') { this.fighting(b); return; }
      if (this.root.querySelector('.modal:not(.ig-scene),.battle-moment')) { clearTimeout(this.later); this.later = setTimeout(() => this.show(), 700); return; }
      if (b.kind === 'scene') this.scene(b); else if (b.stage === 'ready') this.battle(b); else this.battleOver(b); return;
    }
    if (!this.card) { this.card = document.createElement('aside'); this.card.className = 'ig'; this.card.setAttribute('aria-live', 'polite'); this.root.append(this.card); this.card.addEventListener('click', e => this.press(e)); }
    const st = this.ui.st, pid = this.ui.s.playerId, voice = Object.values(st.greatPeople).find(p => p.civId === pid && p.alive !== false && p.name === b.story.voice), g = st.governance?.[pid], face = voice ? { gpId: voice.id } : g?.ruler || { id: 'voice', name: b.story.voice, traitId: 'conqueror' };
    this.card.classList.toggle('done', b.done); this.card.classList.toggle('small', !!this.small);
    this.card.innerHTML = `<button class="ig-face" data-ig="fold" aria-label="${this.small ? 'Open the guide' : 'Fold the guide'}"><img src="${faceOf(st, pid, face)}" alt=""></button><div class="ig-body"><header><b>${esc(b.title)}</b><small>${b.nth} / ${b.tasks}</small></header><p>${esc(b.text)}</p><div class="ig-goal" data-ig="show" role="button" tabindex="0">${b.done ? engraved('star', 'medieval') : '<i></i>'}<span>${esc(b.goal)}</span></div>${b.also && !b.done ? `<small class="ig-also">${esc(b.also)}</small>` : ''}<footer>${b.done ? '' : `<button class="act primary" data-ig="show">SHOW ME</button><button class="act" data-ig="skip">SKIP</button><button class="act" data-ig="end">END GUIDE</button>`}</footer></div>`;
    if (b.done && !this.cheered) { this.cheered = true; this.pointer.hidden = true; this.clearTarget(); this.ui.playCue('triumph', 'medieval'); clearTimeout(this.next); this.next = setTimeout(() => this.advance(), 1900); }
    this.point();
  }
  advance(skipped = false) { clearTimeout(this.next); this.cheered = false; const r = this.commit(d => storyNext(d, skipped)); if (r?.paid) slip(this.ui, { icon: 'coins', head: 'WELL DONE', line: 'The treasury thanks you.', chips: [{ text: `+${r.paid} gold`, good: true }] }); if (!this.beat) { this.finish(); return; } this.show(); }
  press(e) {
    const k = e.target.closest('[data-ig]')?.dataset.ig; if (!k) return; if (k === 'field') { this.ui.openEngagementModal(this.beat?.key); return; }
    if (k === 'fold') { this.small = !this.small; this.show(); } else if (k === 'skip') this.advance(true); else if (k === 'show') this.navigate();
    else if (k === 'end') this.ui.modal('END THE GUIDE?', '', '<p class="note">The campaign goes on without it. The Isles are still yours to win.</p>', [['CANCEL', null], ['END GUIDE', () => this.skipAll()]]);
  }
  navigate() {
    const b = this.beat, t = b?.task; if (!t) return; const goal = b.prize && geometry.byId.get(b.prize.id), steps = a => { const g = geometry.byId.get(a.territoryId); return g && goal ? Math.hypot(g.lx - goal.lx, g.ly - goal.ly) : 0; }; this.ui.setPlay(0); this.small = innerWidth < 900 || innerHeight < 500;
    if (t.on === 'map' || !t.panel) { this.ui.closeSheet(); if (b.prize) this.ui.map.flyTo(b.prize.id, Math.max(3.2, this.ui.map.cam.z)); }
    else if (t.panel === 'army') { const pid = this.ui.s.playerId, best = Object.values(this.ui.st.armies).filter(a => a.owner === pid && !Object.keys(a.units).some(u => UNIT_BY_ID[u]?.naval)).sort((a, b) => Number(!!b.generalId) - Number(!!a.generalId) || steps(a) - steps(b))[0]; this.ui.selArmy = best?.id; this.ui.tab.army = 'roster'; this.ui.openPanel('army'); }
    else { if (t.panel === 'diplomacy') this.ui.selCiv = null; if (t.tab) this.ui.tab[t.panel] = t.tab; if (b.id === 'war') this.ui.selCiv = b.prize?.owner || null; if (b.id === 'attack' || b.id === 'march') { this.ui.warTable ??= { plan: 'guard', sea: 'blockade', share: 100, aim: 'armies', drones: 3, missiles: 1, front: 'hold' }; this.ui.warTable.foe = b.prize?.owner; this.ui.warTable.arm = 'land'; } this.ui.openPanel(t.panel); }
    this.show();
  }
  clearTarget() { this.root.querySelectorAll('.ig-target').forEach(x => x.classList.remove('ig-target')); }
  /** Put the finger on the next thing to press, or the light on the land that matters. */
  point(quiet = false) {
    const b = this.beat; this.clearTarget(); if (!b || b.kind !== 'task') return; const map = this.ui.map, want = ['look', 'march', 'attack', 'capture', 'next', 'war'].includes(b.id) && !b.done ? b.prize?.id : null; if (map.beacon !== want) { map.beacon = want; map.invalidateFx(); }
    if (b.done || this.root.querySelector('.modal')) { this.pointer.hidden = true; return; }
    const seen = e => e && !e.disabled && !e.closest('.ig') && e.getClientRects().length > 0 && !(e.closest('.sheet') && !this.ui.panel); let el = null;
    if (this.ui.targeting) { this.pointer.hidden = true; return; }
    for (const s of b.task.at || []) { let list = [...this.root.querySelectorAll(s)]; if (/data-foe/.test(s)) list = [...this.root.querySelectorAll(`[data-a="nation"][data-c="${b.prize?.owner}"]`)]; if (/data-new/.test(s)) list = list0(this.ui, this.root); list = list.filter(x => !x.disabled); el = list.find(seen); if (el && s.startsWith('[data-nav') && this.ui.panel) el = null; if (!el && list.length && this.ui.panel) { if (!quiet) this.ui.fit?.reveal(list[0]); el = list.find(seen); } if (el) break; }
    if (!el) { this.pointer.hidden = true; return; } el.classList.add('ig-target');
    const r = this.root.getBoundingClientRect(), q = el.getBoundingClientRect(), below = q.top - r.top < 60; this.pointer.hidden = false; this.pointer.classList.toggle('below', below); this.pointer.style.left = q.left - r.left + q.width / 2 + 'px'; this.pointer.style.top = (below ? q.bottom : q.top) - r.top + 'px';
    if (this.card) { const h = this.card.getBoundingClientRect(), hit = q.right > h.left && q.left < h.right && q.bottom > h.top && q.top < h.bottom; if (hit) this.card.classList.toggle('right'); }
  }
  scene(b) {
    this.ui.setPlay(0); this.ui.playCue('decree', 'medieval'); const m = document.createElement('div'); m.className = 'modal court ig-scene'; m.dataset.era = 'medieval'; this.root.append(m); let picked = null;
    const art = sceneStyle(b.art);
    m.innerHTML = `<div class="ct" style="${art}"><header><small class="ig-year">AD ${b.year}</small><h2>${esc(b.title)}</h2><p>${esc(b.text)}</p></header><h3>What do you do?</h3><div class="ct-cards" data-n="${b.choices.length}">${b.choices.map(c => `<button class="ct-card way" data-scene="${c.i}">${engraved(c.fx?.ruler ? 'crown' : c.fx?.army || c.fx?.war ? 'swords' : c.fx?.ally || c.fx?.peace ? 'hands' : c.fx?.gold > 0 ? 'coins' : c.fx?.influence > 0 ? 'scroll' : 'hold', 'medieval')}<b>${esc(c.label)}</b><small>${esc(c.text)}</small>${chips(sceneFacts(c.fx))}</button>`).join('')}</div></div>`;
    m.addEventListener('click', e => {
      const c = e.target.closest('[data-scene]'); if (c && !picked) { const i = Number(c.dataset.scene); picked = b.choices.find(x => x.i === i); const r = this.commit(d => storyChoose(d, i)); if (!r?.ok) { picked = null; this.ui.toast(r?.reason || 'Not possible now.', true); return; }
        m.innerHTML = `<div class="ct ig-result" style="${art}"><header><h2>${picked.history ? 'So It Was' : 'History Turns'}</h2></header><div class="ig-two"><section class="${picked.history ? 'same' : 'new'}">${engraved(picked.history ? 'scroll' : 'star', 'medieval')}<h4>Your story</h4><b>${esc(picked.label)}</b><p>${esc(picked.text)}</p></section><section>${engraved('scroll', 'medieval')}<h4>Our history</h4><b>AD ${b.year}</b><p>${esc(b.was)}</p></section></div><button class="act primary" data-go>CONTINUE</button></div>`; this.ui.playCue(picked.history ? 'decree' : 'triumph', 'medieval'); this.ui.refresh(); return; }
      if (e.target.closest('[data-go]')) { m.remove(); this.ui.refresh(); const cap = this.ui.player().capitalId; this.ui.map.playScene(picked.fx?.war ? 'war' : picked.fx?.peace ? 'peace' : picked.fx?.army ? 'muster' : 'decree', cap, { to: picked.fx?.war ? Object.values(this.ui.st.civilizations).find(x => x.displayName === picked.fx.war)?.capitalId : null }); if (!this.beat) this.finish(); else this.show(); }
    });
  }
  /** A battle of the story: the field before it is fought. */
  battle(b) {
    this.ui.setPlay(0); this.ui.playCue('war', 'medieval'); const m = document.createElement('div'); m.className = 'modal court ig-scene'; m.dataset.era = 'medieval'; this.root.append(m);
    const host = (units, label, civ) => `<section><h4>${esc(label)}</h4><b>${esc(civ)}</b><div class="ig-host">${Object.entries(units).map(([id, n]) => `<figure><img src="${unitCardArt(UNIT_BY_ID[id], null, null)}" alt=""><figcaption>${n} ${esc(UNIT_BY_ID[id].name)}</figcaption></figure>`).join('')}</div></section>`;
    m.innerHTML = `<div class="ct ig-result" style="${sceneStyle(b.art)}"><header><small class="ig-year">AD ${b.year}</small><h2>${esc(b.title)}</h2><p>${esc(b.text)}</p></header><div class="ig-two">${host(b.mine, 'Your side', this.ui.player().displayName)}${host(b.theirs, 'The enemy', b.foe)}</div><button class="act primary" data-go>${b.naval ? 'TAKE THE HELM' : 'LEAD THE BATTLE'}</button></div>`;
    m.addEventListener('click', e => { if (!e.target.closest('[data-go]')) return; const r = this.commit(storyFight); if (!r?.ok) { this.ui.toast(r?.reason || 'Not possible now.', true); m.remove(); this.advance(true); return; } m.remove(); this.ui.refresh(); this.ui.openEngagementModal(r.key); });
  }
  /** The player stepped away from a battle that is not over. */
  fighting(b) {
    if (this.root.querySelector('.hoe-battle-overlay')) { clearTimeout(this.later); this.later = setTimeout(() => this.refresh(), 900); return; }
    this.card = document.createElement('aside'); this.card.className = 'ig ig-field'; this.card.setAttribute('aria-live', 'polite'); this.root.append(this.card); this.card.addEventListener('click', e => this.press(e));
    this.card.innerHTML = `<div class="ig-body"><header><b>${esc(b.title)}</b></header><p>Your men are still fighting.</p><footer><button class="act primary" data-ig="field">BACK TO THE FIELD</button></footer></div>`;
  }
  /** What the day brought, beside what happened on the real field. */
  battleOver(b) {
    const r = this.commit(storyBattleEnd); if (!r?.ok) return; const m = document.createElement('div'); m.className = 'modal court ig-scene'; m.dataset.era = 'medieval'; this.root.append(m);
    m.innerHTML = `<div class="ct ig-result" style="${sceneStyle(b.art)}"><header><h2>${r.won ? 'The Field Is Yours' : 'The Field Is Lost'}</h2></header><div class="ig-two"><section class="${r.won ? 'new' : 'same'}">${engraved(r.won ? 'swords' : 'hold', 'medieval')}<h4>Your story</h4><b>${esc(b.title)}</b><p>${r.won ? `${r.left} ${b.naval ? r.left === 1 ? 'ship stays' : 'ships stay' : r.left === 1 ? 'company stays' : 'companies stay'} with you.` : 'The survivors find their own way home. The war goes on.'}</p>${chips(sceneFacts(r.fx))}</section><section>${engraved('scroll', 'medieval')}<h4>Our history</h4><b>AD ${b.year}</b><p>${esc(r.was)}</p></section></div><button class="act primary" data-go>CONTINUE</button></div>`;
    this.ui.playCue(r.won ? 'triumph' : 'decree', 'medieval'); this.ui.refresh(); m.addEventListener('click', e => { if (!e.target.closest('[data-go]')) return; m.remove(); if (!this.beat) this.finish(); else this.show(); });
  }
  finish() { this.close(); this.progress.finished = true; this.persist(); showWrittenHistory(this.ui); }
}

/** The history the player wrote: held to the old road, or turned from it. */
export function showWrittenHistory(ui, done = () => showBeyond(ui)) {
  const p = ui.st.story?.path || []; if (!p.length) { done(); return; } const turned = p.filter(x => !x.history && !x.battle).length, fields = p.filter(x => x.battle), held = fields.filter(x => x.won).length;
  const m = document.createElement('div'); m.className = 'modal court ig-scene'; m.dataset.era = 'medieval'; ui.root.append(m);
  m.innerHTML = `<div class="ct ig-result" style="--ct-art:url('${artUrl(islesSceneArt('victory'))}')"><header><h2>The History You Wrote</h2><p>${turned ? `You turned from the old road ${turned === 1 ? 'once' : turned + ' times'}.` : 'You walked the old road to the end.'}${fields.length ? ` You won ${held} of ${fields.length} great ${fields.length === 1 ? 'battle' : 'battles'}.` : ''}</p></header><ol class="ig-path">${p.map(x => `<li class="${x.history || x.battle && !x.won ? '' : 'new'}"><small>${x.year}</small><b>${esc(x.title)}</b><span>${esc(x.choice)}</span></li>`).join('')}</ol><button class="act primary" data-go>WHAT LIES BEYOND</button></div>`;
  m.addEventListener('click', e => { if (e.target.closest('[data-go]')) { m.remove(); done(); } });
}
const AGE_LINES = { ancient: 'A fire, forty people, and a river nobody has named yet.', bronze: 'The first walls. The first kings. The first tax collectors.', iron: 'Legions, roads, and maps that end in a drawing of a lion.', medieval: 'You have seen a small corner of this one.', renaissance: 'Gunpowder, painters, and ships that do not come back for two years.', industrial: 'Railways, trenches and smoke. Everything becomes faster, including war.', modern: 'Jets, drones and satellites. One red button, and a great many reasons.', future: 'Orbit. Mars. A light on a hill that is no longer on Earth.' };
const AGE_MARKS = { ancient: ['fire', 'helmet', 'city'], bronze: ['crown', 'ship', 'swords'], iron: ['standard', 'castle', 'scroll'], medieval: ['hold', 'castle', 'crown'], renaissance: ['cannon', 'map', 'ship'], industrial: ['rail', 'cannon', 'gear'], modern: ['plane', 'drones', 'atom'], future: ['missile', 'globe', 'patrol'] };
/** The whole game, one age at a time, after the small one is done. */
export function showBeyond(ui) {
  ui.setPlay(0); const m = document.createElement('div'); m.className = 'modal ig-beyond'; ui.root.append(m); let at = -1, timer = 0;
  const step = () => {
    clearTimeout(timer); at++; const era = EMBLEM_AGES[at];
    if (!era) { m.innerHTML = `<div class="ib last" style="--ib:url('${artUrl(eraBannerArt('future'))}')"><div><h2>One World. Eight Ages.</h2><p class="ib-facts"><span><b>814</b> provinces</span><span><b>8</b> ages</span><span><b>18</b> governments</span><span><b>6,500</b> years</span></p><p>These islands were fifty-five of them. Everything you learned here works there.</p><div class="ib-go"><button class="act" data-stay>STAY IN THE ISLES</button><button class="act primary" data-world>BEGIN A NEW WORLD</button></div></div></div>`; return; }
    m.innerHTML = `<div class="ib" style="--ib:url('${artUrl(eraBannerArt(era))}')"><div><small>${at + 1} / 8</small><h2>${esc(ERA_BY_ID[era].name.replace(/ & World Wars/, ''))}</h2><p>${AGE_LINES[era]}</p><span class="ib-marks">${AGE_MARKS[era].map(k => engraved(k, era)).join('')}</span></div></div>`; ui.playCue('era', era); timer = setTimeout(step, 5200);
  };
  m.addEventListener('click', e => { if (e.target.closest('[data-stay]')) { m.remove(); return; } if (e.target.closest('[data-world]')) { try { sessionStorage.setItem(CAMPAIGN_KEY, JSON.stringify({ campaign: 'world', open: 'panel-new' })); } catch { /* the menu opens instead */ } Promise.resolve(ui.saveRepository?.saveAutosave?.(ui.s)).finally(() => location.reload()); return; } if (EMBLEM_AGES[at]) step(); });
  step();
}
export { storyFor, normalizeAdvisor, emblem };
