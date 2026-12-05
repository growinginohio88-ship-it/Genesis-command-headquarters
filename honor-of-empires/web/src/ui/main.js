import { featuredNations, eraNations, nationOptionsHtml, featuredCardHtml, nationDossierHtml, FOUNDING_PEOPLES } from './nation_selection.js';
import { SANDBOX_TRAITS } from '../data/sandbox_traits.js';
/** Entry point: Muse's main menu wired to the real campaign, the settlement sequence, saves and settings. */
import { terr, datedScenarioNations } from '../sim/world.js';
import { PEOPLES, ERAS } from '../data/rules.js';
import { ROSTER } from '../data/roster.js';
import { yearLabel, fromSigned, WORLD_PACES } from '../sim/util.js';
import { peopleCollageHtml, flagSvg, emblemSvg } from './art.js';
import { menuMusic, stopMusic, applyMusicPrefs, setMusicBackgrounded } from './music.js';

const storage = (() => { try { localStorage.setItem('__t', '1'); localStorage.removeItem('__t'); return localStorage; } catch { const m = new Map(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) }; } })();
let saveRepository = null, saveRepositoryPromise = null, SAVE_RECORD_IDS = null;
async function getSaveRepository() {
  if (!saveRepositoryPromise) {
    saveRepositoryPromise = (async () => {
      const { openSaveRepository, SAVE_RECORD_IDS: ids } = await import('../sim/save_repository.js');
      SAVE_RECORD_IDS = ids;
      saveRepository = await openSaveRepository({ legacyStorage: storage });
      if (saveRepository.migrationError) console.warn('[SaveRepository] legacy migration deferred:', saveRepository.migrationError);
      if (saveRepository.durable) {
        saveRepository.verifyStorage().then(retained => {
          saveRepository.persistenceRetained = retained;
          saveRepository.storageVerified = true;
          console.info('[SaveRepository] backend=IndexedDB persistence=' + (retained ? 'retained' : 'initialized'));
        }).catch(error => console.warn('[SaveRepository] IndexedDB verification failed', error));
      } else {
        console.info('[SaveRepository] backend=localStorage-fallback reason=' + (saveRepository.fallbackReason || 'IndexedDB unavailable'));
      }
      return saveRepository;
    })().catch(error => { saveRepositoryPromise = null; throw error; });
  }
  return saveRepositoryPromise;
}
const prefs = Object.assign({ sfx: true, music: true, musicVol: 25, mapFx: true, motion: (() => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; } })(), orient: 'auto', turnReports: true }, (() => { try { const o = JSON.parse(storage.getItem('hoe_prefs') || '{}'); return o && typeof o === 'object' && !Array.isArray(o) ? o : {}; } catch { try { storage.removeItem('hoe_prefs'); } catch {} return {}; } })());
prefs.save = () => storage.setItem('hoe_prefs', JSON.stringify({ ...prefs, save: undefined }));
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* ---------- menu chime (WebAudio) ---------- */
let actx = null;
function chime(freq = 660) {
  if (!prefs.sfx) return;
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)(); if (actx.state === 'suspended') actx.resume();
    const o = actx.createOscillator(), g = actx.createGain(); o.type = 'sine'; o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, actx.currentTime); g.gain.exponentialRampToValueAtTime(0.08, actx.currentTime + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, actx.currentTime + 0.28);
    o.connect(g); g.connect(actx.destination); o.start(); o.stop(actx.currentTime + 0.3);
  } catch { /* decoration only */ }
}

/* ---------- panels ---------- */
const scrim = $('scrim'); const panels = {}; document.querySelectorAll('.panel').forEach(p => { panels[p.id] = p; });
let loading = false;
function openPanel(id) { Object.keys(panels).forEach(k => panels[k].classList.toggle('open', k === id)); scrim.classList.add('open'); panels[id].querySelector('h2')?.focus({ preventScroll: true }); if (id === 'panel-load') renderSlots(); if (id === 'panel-continue') renderContinue(); }
function closePanels() { scrim.classList.remove('open'); Object.values(panels).forEach(p => p.classList.remove('open')); }
document.querySelectorAll('[data-open]').forEach(b => b.addEventListener('click', () => { if (b.id === 'btn-continue' || b.id === 'continue-action') return; chime(); openPanel(b.getAttribute('data-open')); }));
document.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', () => { chime(440); closePanels(); }));
scrim.addEventListener('click', e => { if (e.target === scrim && !loading) closePanels(); });
/** Build 4.1: Unified Android hardware Back button & Escape handler for Capacitor/WebView & desktop. */
function handleAppBack() {
  if (loading) return true;
  if (!$('game').hidden && window.__ui?.handleBack) return window.__ui.handleBack();
  // Panels are CSS-hidden until .open; the HTML hidden property is not the panel state.
  const openPanels = [...document.querySelectorAll('.panel.open')];
  if (openPanels.length) { closePanels(); return true; }
  if (panels['panel-exit']) { openPanel('panel-exit'); return true; }
  return false;
}
if (typeof window !== 'undefined') {
  window.__hoeHandleBack = handleAppBack;
  const capApp = window.Capacitor?.Plugins?.App;
  if (capApp?.addListener) {
    capApp.addListener('backButton', ({ canGoBack }) => {
      if (!handleAppBack() && !canGoBack) capApp.exitApp?.();
    });
    capApp.addListener('appStateChange', ({ isActive }) => setMusicBackgrounded(!isActive));
  }
}
document.addEventListener('keydown', e => { if (e.key === 'Escape') handleAppBack(); });

/* ---------- new campaign ---------- */
const setup = { difficulty: 'Classic', aiDensity: 'Medium', nationSize: 'Multiple', placement: 'Historical', aiMix: 'Balanced Mix', naturalDisasters: true, wondersEnabled: true, pace: 'Standard', eventsMode: 'Standard', startingResources: 'Standard', customCapitalName: '', customColorHex: '', customFlagMotif: '', customTraits: [], startEra: 'ancient', selectedNationId: null, selectedNationName: null };
let people = null;
const peopleGrid = $('people-grid');
const ancientPeopleMarkup = peopleGrid.innerHTML;
const DENSITY_NOTE = { Low: 'About 18% of all land starts under AI control.', Medium: 'About half the land starts under AI control.', Full: 'All land outside your reserved homeland begins occupied.' };
const SIZE_NOTE={Single:'Everyone starts with exactly one territory. Dense maps may create hundreds of local AI realms.',Multiple:'Several connected territories per nation; remote islands may form smaller realms.',Historical:'Era-inspired regional sizes and flagship nation weights; not exact historical borders.'};
const PLACEMENT_NOTE={Random:'Seeded randomized locations; the founding homeland respects coastal needs.',Historical:'Named nations begin near geographic homeland anchors when possible.',Dated:'Source-derived polity territories at the starting year; coverage and nation size are fixed by available historical data.'};
function refreshWorldNote(){
 const datedAvailable=datedScenarioNations(setup.startEra).length>0;
 const datedButton=document.querySelector('#placement-seg [data-placement="Dated"]');
 datedButton.disabled=!datedAvailable;
 if(setup.placement==='Dated'&&!datedAvailable)setup.placement='Historical';
 document.querySelectorAll('#placement-seg button').forEach(x=>x.setAttribute('aria-pressed',String(x.dataset.placement===setup.placement)));
 const dated=setup.placement==='Dated';
 document.querySelectorAll('#density-seg button,#nation-size-seg button').forEach(x=>x.disabled=dated);
 $('placement-note').textContent=PLACEMENT_NOTE[setup.placement];
 $('world-load-note').textContent=dated?'Recorded historical polities only. Unmapped regions stay neutral. Boundaries and capital placement are coarse approximations.':[
 !datedAvailable?'Dated map unavailable at this start year. Homeland and random modes remain available.':'',
 setup.nationSize==='Single'?'Single-territory worlds create many AI nations; additional local identities are procedural. '+(setup.aiDensity!=='Low'?'High AI count may be slow on phones.':''):''
 ].filter(Boolean).join(' ');
}
function seg(id, attr, fn) { document.querySelectorAll(`#${id} button`).forEach(b => b.addEventListener('click', () => { document.querySelectorAll(`#${id} button`).forEach(x => x.setAttribute('aria-pressed', 'false')); b.setAttribute('aria-pressed', 'true'); fn(b.getAttribute(attr)); chime(700); })); }
const START_YEAR_BY_ERA = Object.fromEntries(ERAS.map(e => [e.id, e.startYear ?? -4500]));
const eraLabel = id => yearLabel(fromSigned(START_YEAR_BY_ERA[id] ?? -4500));
const ERA_NOTE = {
  ancient: 'Begin in 4500 BC. Build your first settlement and rise through the ages.',
  bronze: 'Begin in 3300 BC. Earlier technologies and core Bronze Age systems are established; the Bronze breakthrough remains to pursue. Nations and capital regions use historical homeland anchors; borders remain a playable procedural setup, not exact period borders.',
  iron: 'Begin in 1200 BC. Earlier technologies and core Iron Age systems are established; the Iron breakthrough remains to pursue. Nations and capital regions use historical homeland anchors; borders remain a playable procedural setup, not exact period borders.',
  medieval: 'Begin in AD 500. Earlier technologies and core Medieval systems are established; the Medieval breakthrough remains to pursue. Nations and capital regions use historical homeland anchors; borders remain a playable procedural setup, not exact period borders.',
  renaissance: 'Begin in AD 1450. Earlier technologies and core Renaissance systems are established; the Renaissance breakthrough remains to pursue. Nations and capital regions use historical homeland anchors; borders remain a playable procedural setup, not exact period borders.',
  industrial: 'Begin in AD 1760. Earlier technologies and core Industrial systems are established; the Industrial breakthrough remains to pursue. Nations and capital regions use historical homeland anchors; borders remain a playable procedural setup, not exact period borders.',
  modern: 'Begin in AD 1945. Earlier technologies and core Modern systems are established; the Modern breakthrough remains to pursue. Nations and capital regions use historical homeland anchors; borders remain a playable procedural setup, not exact period borders.',
  future: 'Begin in AD 2050. Choose a Future-era nation; its capital region follows its approximate geographic homeland anchor.'
};
document.querySelectorAll('#era-seg button[data-era]').forEach(b => b.addEventListener('click', () => {
  document.querySelectorAll('#era-seg button').forEach(x => x.setAttribute('aria-pressed', 'false'));
  b.setAttribute('aria-pressed', 'true');
  setup.startEra = b.dataset.era;
  setup.selectedNationId = null; setup.selectedNationName = null; people = null;
  if ($('nation-name').dataset.auto === '1') { $('nation-name').value = ''; $('nation-name').dataset.auto = ''; }
  $('era-note').textContent = ERA_NOTE[setup.startEra] || '';
  refreshWorldNote();
  renderNationChoices();
  $('people-next').disabled = true; $('chosen').classList.remove('has');
  chime(700);
}));
const DIFF_NOTE = {
  Story: 'A head start for you; rivals are weaker, slower to anger and slow to gang up on a leader.',
  Classic: 'An even contest: rivals start, fight and research as you do.',
  Legendary: 'Rivals start richer, research and earn 10% faster, field larger, stronger armies and turn on a leader sooner.',
  Grandmaster: 'Rivals start far richer, earn 20% faster, fight 20% harder, attack early and unite quickly against a leader.',
};
seg('difficulty-seg', 'data-diff', v => { setup.difficulty = v; const n = $('diff-note'); if (n) n.textContent = DIFF_NOTE[v] || ''; });
seg('density-seg', 'data-density', v => { setup.aiDensity = v; $('density-note').textContent = DENSITY_NOTE[v]; refreshWorldNote(); });
seg('nation-size-seg','data-size',v=>{setup.nationSize=v;$('nation-size-note').textContent=SIZE_NOTE[v];refreshWorldNote();});
seg('placement-seg','data-placement',v=>{setup.placement=v;setup.selectedNationId=null;setup.selectedNationName=null;people=null;if($('nation-name').dataset.auto==='1'){$('nation-name').value='';$('nation-name').dataset.auto='';}refreshWorldNote();renderNationChoices();});
refreshWorldNote();
$('sw-disasters').addEventListener('click', () => { setup.naturalDisasters = !setup.naturalDisasters; $('sw-disasters').setAttribute('aria-pressed', String(setup.naturalDisasters)); chime(); });
if ($('sw-wonders')) $('sw-wonders').addEventListener('click', () => { setup.wondersEnabled = !setup.wondersEnabled; $('sw-wonders').setAttribute('aria-pressed', String(setup.wondersEnabled)); chime(); });
seg('pace-seg', 'data-pace', v => { setup.pace = v; const n = $('pace-note'); if (n) n.textContent = WORLD_PACES[v]?.note || ''; });
seg('events-seg', 'data-events', v => { setup.eventsMode = v; });
seg('res-seg', 'data-res', v => { setup.startingResources = v; });
const traitGrid = $('trait-grid');
if (traitGrid) {
  traitGrid.innerHTML = SANDBOX_TRAITS.map(t => `<button type="button" class="mini trait-pick" data-tr="${t.id}" aria-pressed="false" title="${esc(t.text)}" style="padding:5px 8px;border-radius:6px;border:1px solid rgba(232,197,116,.3);background:rgba(255,255,255,.05);color:#f3ead7;font-size:11px;cursor:pointer">${t.icon} ${esc(t.name)}</button>`).join('');
  traitGrid.addEventListener('click', e => {
    const b = e.target.closest('[data-tr]'); if (!b) return;
    const id = b.dataset.tr;
    const idx = setup.customTraits.indexOf(id);
    if (idx >= 0) { setup.customTraits.splice(idx, 1); b.setAttribute('aria-pressed', 'false'); b.style.background = 'rgba(255,255,255,.05)'; b.style.color = '#f3ead7'; }
    else if (setup.customTraits.length < 2) { setup.customTraits.push(id); b.setAttribute('aria-pressed', 'true'); b.style.background = '#e8c574'; b.style.color = '#191307'; }
    else { let n = $('trait-note'); if (!n) { n = document.createElement('p'); n.id = 'trait-note'; n.className = 'idline'; n.setAttribute('role', 'status'); traitGrid.after(n); } n.textContent = 'You can pick up to 2 custom national traits. Tap one to drop it first.'; clearTimeout(n._t); n._t = setTimeout(() => { n.textContent = ''; }, 3500); }
    chime();
  });
}
$('nation-name')?.addEventListener('input', e => { e.target.dataset.auto = ''; });
if ($('banner-color-setup')) $('banner-color-setup').addEventListener('change', e => { setup.customColorHex = e.target.value; });
function showStage(n) {
  ['stage-setup', 'stage-people'].forEach((id, i) => { $(id).hidden = (i + 1) !== n; });
  document.querySelectorAll('#steps li').forEach(li => { const s = Number(li.dataset.step); li.classList.toggle('current', s === n); li.classList.toggle('done', s < n); });
  panels['panel-new'].scrollTop = 0;
}
$('setup-next').addEventListener('click', () => { renderNationChoices(); chime(); showStage(2); });
document.querySelectorAll('[data-back]').forEach(b => b.addEventListener('click', () => { chime(440); showStage(Number(b.dataset.back)); }));
const nationSelect = () => $('era-nation-select');
function resetNationDossier() {
  $('chosen-name').textContent = setup.startEra === 'ancient' ? 'CHOOSE YOUR PEOPLE' : 'CHOOSE YOUR NATION';
  $('chosen-cap').textContent = setup.startEra === 'ancient' ? 'Begin with a founding people or choose an optional named Ancient realm.' : 'Select a featured nation or browse the complete era roster.';
  $('chosen').classList.remove('has');
  $('chosen-collage').innerHTML = '';
  $('people-next').disabled = true;
}
function renderNationChoices() {
  const era = setup.startEra;
  const select = nationSelect();
  select.innerHTML = nationOptionsHtml(era,setup.placement);
  if (era === 'ancient') {
    peopleGrid.innerHTML = ancientPeopleMarkup;
    peopleGrid.setAttribute('aria-label', 'Six founding peoples');
    $('people-stage-lede').textContent = 'Choose a founding people, or browse optional named Ancient realms.';
  } else {
    peopleGrid.setAttribute('aria-label', 'Six featured nations');
    peopleGrid.innerHTML = featuredNations(era,setup.placement).map(featuredCardHtml).join('');
    $('people-stage-lede').textContent = (setup.placement==='Dated'?'Choose a source-mapped polity from the dated map. ':'Choose a featured nation or explore all ')+eraNations(era,setup.placement).length+' realms of the '+(ERAS.find(e => e.id === era)?.name || era)+'.';
  }
  const selected = setup.selectedNationId || (era === 'ancient' && people ? 'people:'+people : '');
  if (selected && [...select.options].some(o=>o.value===selected)) chooseNation(selected, false);
  else { select.value=''; resetNationDossier(); }
}
function chooseNation(value, sound=true) {
  const nation = eraNations(setup.startEra,setup.placement).find(n=>n.id===value);
  const founder = setup.startEra === 'ancient' && value.startsWith('people:') ? value.slice(7) : null;
  if (!nation && !FOUNDING_PEOPLES.includes(founder)) {
    people=null; setup.selectedNationId=null; setup.selectedNationName=null;
    if ($('nation-name').dataset.auto==='1') { $('nation-name').value=''; $('nation-name').dataset.auto=''; }
    peopleGrid.querySelectorAll('.people').forEach(c=>c.setAttribute('aria-pressed','false'));
    nationSelect().value=''; resetNationDossier(); return;
  }
  people = nation?.people || founder;
  setup.selectedNationId = nation?.id ?? null;
  setup.selectedNationName = nation?.name ?? null;
  peopleGrid.querySelectorAll('.people').forEach(c=>c.setAttribute('aria-pressed',String(nation ? c.dataset.nationId===nation.id : !c.dataset.nationId && c.dataset.people===founder)));
  nationSelect().value=value;
  const nn = $('nation-name');
  if (!nn.value.trim() || nn.dataset.auto === '1') { nn.value = nation?.name ?? ''; nn.dataset.auto = nation ? '1' : ''; }
  $('chosen-name').textContent = (nation?.name ?? people).toUpperCase();
  $('chosen').classList.add('has');
  $('chosen-cap').textContent = nation ? 'Campaign identity · '+nation.cultureGroup : (PEOPLES[people]?.text ?? '');
  $('chosen-collage').innerHTML = nation ? nationDossierHtml(nation) : peopleCollageHtml(people);
  $('people-next').disabled = false;
  if(sound)chime(720);
}
nationSelect().addEventListener('change', e=>chooseNation(e.target.value));
peopleGrid.addEventListener('click', event => {
  const card = event.target.closest('.people');
  if (!card || !peopleGrid.contains(card)) return;
  chooseNation(card.dataset.nationId || 'people:'+card.dataset.people);
});
$('people-next').addEventListener('click', () => { if (!people) return; chime(520); beginSettlement(); });
renderNationChoices();

/* ---------- settlement sequence (charter §3) ---------- */
let game = null, settleMap = null;
function beginSettlement() {
  loading = true; $('loading-lede').textContent = 'Raising the world…'; panels['panel-loading'].querySelector('h2').textContent = eraLabel(setup.startEra); openPanel('panel-loading');
  setTimeout(async () => {
    try {
    const [{ MapView }, { previewWorld }] = await Promise.all([import('./map_view.js'), import('../sim/session.js')]);
    setup.customCapitalName = $('capital-name')?.value.trim() || '';
    setup.customFlagMotif = $('banner-motif-setup')?.value.trim() || '';
    const settings = { ...setup, people, seed: Math.floor(Math.random() * 1e9) };
    const pv = previewWorld(settings);
    loading = false; closePanels();
    const root = $('game'); root.hidden = false; root.innerHTML = `<div class="map-host" id="settle-host" style="position:absolute;inset:0"></div><div class="toasts" id="settle-toasts"></div>`;
    applyOrientation();
    settleMap = new MapView($('settle-host'), { onTap: (tid, cands) => onSettleTap(tid, cands, pv, settings) });
    settleMap.highlight = new Set(pv.eligible); settleMap.dimOthers = true; settleMap.tiltOn = false; settleMap.dirty = true;
    settleMap.fitTo(pv.eligible);
    const card = document.createElement('div'); card.className = 'modal'; card.id = 'settle-welcome';
    card.innerHTML = `<div class="card"><h2>${settings.placement==='Dated'?'CONFIRM YOUR CAPITAL':'CHOOSE YOUR HOMELAND'}</h2><div class="yr">${esc(eraLabel(settings.startEra))} · ${esc(ERAS.find(e => e.id === settings.startEra)?.name.toUpperCase() || "ANCIENT ERA")}</div><p class="note">Your ${esc(people)} must choose land to settle. The highlighted territories are open to you. Pinch to zoom, drag to look around, and tap one — or press ★ for suggestions. Gold-starred land is the best for a first home, and the best is already chosen for you.</p><div class="acts" style="justify-content:center"><button class="act primary">TO THE MAP</button></div></div>`;
    card.querySelector('button').onclick = () => card.remove(); root.append(card);
    // cycle through suggested homelands, best land first; the best few glow gold with a star, the best is pre-selected
    const score = id => terr(id).fertility * terr(id).pop * (terr(id).coastal ? 1.15 : 1);
    const ranked = pv.eligible.slice().sort((a, b) => score(b) - score(a));
    pv.best = ranked[0]; pv.good = new Set(ranked.slice(0, 5)); settleMap.good = pv.good;
    if (pv.best) { settleMap.animateTo(pv.best, 4, 900); onSettleTap(pv.best, null, pv, settings); }
    let k = 0;
    const nb = document.createElement('div'); nb.className = 'map-ctl'; nb.style.top = 'calc(10px + env(safe-area-inset-top))';
    nb.innerHTML = '<button class="fab" title="Suggest a homeland">★</button><button class="fab" title="Show all open land">⤢</button><button class="fab" title="Back to campaign setup" aria-label="Back to campaign setup">↩</button>';
    nb.children[0].onclick = () => { const id = ranked[k++ % ranked.length]; settleMap.animateTo(id, 5, 700); onSettleTap(id, null, pv, settings); };
    nb.children[1].onclick = () => settleMap.fitTo(pv.eligible);
    nb.children[2].onclick = () => { chime(440); settleMap?.destroy(); settleMap = null; const r = $('game'); r.innerHTML = ''; r.hidden = true; openPanel('panel-new'); showStage(2); };
    root.append(nb);
    } catch (error) {
      loading = false; closePanels(); $('game').hidden = true;
      toast('Could not open the homeland map: ' + error.message);
    }
  }, 60);
}
function onSettleTap(tid, cands, pv, settings) {
  document.querySelector('#game .chooser')?.remove();
  if (!tid) return;
  if (cands && cands.length > 1) { cands = cands.filter(c => pv.eligible.includes(c)); if (cands.length > 1) { chooser(cands, id => onSettleTap(id, null, pv, settings)); return; } if (cands.length === 1) tid = cands[0]; }
  if (!pv.eligible.includes(tid)) { toast('That land is not open to your people. Choose a highlighted territory.'); return; }
  const t = terr(tid); settleMap.selected = tid; settleMap.dirty = true;
  document.querySelector('#settle-card')?.remove();
  const card = document.createElement('div'); card.className = 'banner'; card.id = 'settle-card'; card.style.top = 'auto'; card.style.bottom = 'calc(14px + env(safe-area-inset-bottom))';
  card.innerHTML = `<div style="font-size:14px">${esc(t.name.toUpperCase())}${pv.best === tid ? ' <span style="color:var(--gold-200)">★ RECOMMENDED</span>' : pv.good?.has(tid) ? ' <span style="color:var(--gold-200)">★ GOOD LAND</span>' : ''}</div><div style="font:600 14px 'Cormorant Garamond',Georgia,serif;letter-spacing:0;color:var(--ink-dim);margin:4px 0 8px">${t.terrain[0].toUpperCase() + t.terrain.slice(1)}${t.coastal ? ' · coastal' : ''} · fertility ${t.fertility} · ${t.pop}k people · ${t.adj.length} neighbours</div><button class="act primary">SETTLE HERE</button>`;
  card.querySelector('button').onclick = async () => { try { await startGame(pv, settings, tid); } catch (error) { toast('Could not start campaign: ' + error.message); } };
  $('game').append(card);
}
async function startGame(pv, settings, tid) {
  chime(520);
  const { Session } = await import('../sim/session.js');
  const name = $('nation-name').value.trim() || setup.selectedNationName || defaultName(people);
  const session = Session.newGame({ settings, people, playerName: name, homelandId: tid, seed: pv.seed, world: pv.world });
  await launch(session, true);
}
function defaultName(p) { return ({ 'Woodland People': 'The Forest Clans', 'Mountain People': 'The Hill Clans', 'Plains People': 'The Plains Folk', 'Coastal People': 'The Shore Folk', 'Desert People': 'The Sand Tribes', 'Arctic People': 'The Northern Folk' })[p] || 'Your Nation'; }
async function launch(session, fresh) {
  const repository = await getSaveRepository();
  const { GameUI } = await import('./game_ui.js');
  if (fresh) {
    const initialEra = session.state.civilizations[session.playerId]?.eraId;
    repository.saveAutosave(session).catch(error => console.warn('Initial autosave failed', error));
    if (initialEra) repository.saveMilestone(session, initialEra).catch(error => console.warn('Initial era milestone failed', error));
  }
  settleMap?.destroy(); settleMap = null; // stop the homeland map's render loop and observers
  const root = $('game'); root.hidden = false; root.innerHTML = '';
  game?.destroy();
  game = new GameUI(root, session, { storage, saveRepository: repository, prefs, onExitToMenu: exitToMenu });
  applyOrientation();
  if (fresh) {
    const cap = session.state.civilizations[session.playerId].capitalId;
    game.afterModal = () => { game.afterModal = null; setTimeout(() => game.maybeCoach(), 350); };
    game.map.flyTo(cap, 1.4); setTimeout(() => game.map.animateTo(cap, 6, 1400), 200);
    setTimeout(() => game.modal('THE FIRST SETTLEMENT', `${esc(yearLabel(session.state.calendar))} · TURN 0`, `<p class="note"><b>${esc(session.state.civilizations[session.playerId].displayName)}</b> takes root in ${esc(terr(cap).name)}. The campaign is paused until you are ready.</p><ul><li><b>Tap your territory</b> to manage the city, recruit and raise armies.</li><li><b>Tap an army</b> to Move, Attack, Defend or Raid.</li><li><b>Tap empty land</b> next to yours to settle it.</li><li><b>Research</b> advances your civilization toward its next era.</li><li><b>Realm → Nation Path</b> shows the nations your people can become.</li><li><b>END TURN</b> carries out your orders. ▶ plays turns automatically.</li></ul>`, [['BEGIN', null]]), 1700);
  }
}
function exitToMenu() { $('sw-music')?.setAttribute('aria-pressed', String(!!prefs.music)); if ($('music-vol')) { $('music-vol').value = String(prefs.musicVol ?? 25); $('music-vol').dispatchEvent(new Event('input')); } menuMusic(); game?.destroy(); game = null; const root = $('game'); root.innerHTML = ''; root.hidden = true; refreshMenu(); }

/* ---------- continue / load ---------- */
function slotLabel(record) {
  if (!record) return 'Empty';
  if (record.corrupt) return 'Unreadable save';
  const m = record.metadata || {};
  if (!m.nation) return 'Saved campaign';
  const ms = Math.max(0, Number(m.playtimeMs) || 0);
  const playtime = ms >= 3600000 ? `${Math.floor(ms/3600000)}h ${Math.floor(ms%3600000/60000)}m` : `${Math.floor(ms/60000)}m`;
  const saved = m.savedAt ? new Date(m.savedAt).toLocaleString() : 'Unknown save time';
  const dateLabel = m.calendar ? yearLabel(m.calendar) : 'Date unknown';
  return `${m.displayName ? m.displayName + ' · ' : ''}${m.nation} · ${m.era || 'Era'} · ${dateLabel} · turn ${m.turn ?? 0} · ${m.territories ?? '?'} territories · ${playtime} played · ${m.build || 'build ?'} · ${saved}`;
}
async function loadSlot(id) {
  const repository = await getSaveRepository();
  const env = await repository.getEnvelope(id);
  if (!env) { $('load-note').textContent = 'That slot is empty.'; chime(330); return; }
  const { Session } = await import('../sim/session.js');
  const r = Session.fromEnvelope(env);
  if (!r.session) { $('load-note').textContent = `Cannot load: ${r.error}`; chime(330); return; }
  closePanels(); await launch(r.session, false);
}
const slotTool = 'style="flex:0 0 auto;padding:6px 9px;font-size:11px;border-radius:6px;border:1px solid rgba(232,197,116,.35);background:rgba(255,255,255,.05);color:#f3ead7;cursor:pointer"';
async function renderSlots() {
  const repository = await getSaveRepository();
  if (!repository.durable) $('load-note').textContent = 'Warning: this WebView cannot provide durable IndexedDB storage. Saves use the available browser storage and may be lost if app data is cleared. ' + repository.fallbackReason;
  const storedRecords = await repository.list();
  const records = await Promise.all(storedRecords.map(async record => { const env = await repository.getEnvelope(record.id); return env?.corrupt ? { ...record, corrupt: true } : record; }));
  const byId = new Map(records.map(r => [r.id, r]));
  const autos = SAVE_RECORD_IDS.autosaves.map(id => byId.get(id));
  const manuals = SAVE_RECORD_IDS.manuals.map(id => byId.get(id));
  const rows = [
    ...autos.map((r,i) => ({ id: r?.id || SAVE_RECORD_IDS.autosaves[i], label: 'AUTOSAVE ' + (i+1), record: r, kind: 'AUTO' })),
    ...manuals.map((r,i) => ({ id: SAVE_RECORD_IDS.manuals[i], label: 'MANUAL SLOT ' + (i+1), record: r, kind: 'MANUAL' }))
  ];
  $('slots').innerHTML = rows.map(row => {
    const r = row.record, l = slotLabel(r);
    return `<div style="display:flex;gap:6px;align-items:stretch"><button class="slot ${r ? '' : 'empty'}" data-slot="${row.id}" style="flex:1"><span class="num">${row.kind === 'AUTO' ? 'A' + (rows.indexOf(row)+1) : String(rows.indexOf(row)-2).padStart(2,'0')}</span><span><b>${row.label}</b><span>${esc(l)}</span></span></button>${r && row.kind === 'MANUAL' && !r.corrupt ? `<button ${slotTool} data-rename="${row.id}">RENAME</button>` : ''}${r && !r.corrupt ? `<button ${slotTool} data-export="${row.id}">EXPORT</button>` : ''}${r ? `<button ${slotTool} data-del="${row.id}">DELETE</button>` : ''}</div>`;
  }).join('') + `<div style="margin-top:10px;text-align:center"><button ${slotTool} id="import-save">IMPORT A SAVE FILE…</button><input type="file" id="import-file" accept=".hoe,.txt,.json" hidden></div>`;
  $('slots').querySelectorAll('[data-slot]').forEach(b => b.addEventListener('click', () => loadSlot(b.dataset.slot)));
  $('slots').querySelectorAll('[data-rename]').forEach(b => b.addEventListener('click', async () => {
    const slot = Number(b.dataset.rename.split(':')[1]);
    const record = await repository.getRecord(b.dataset.rename);
    const current = record?.metadata?.displayName || record?.metadata?.nation || '';
    const name = window.prompt('Name this saved campaign (32 characters maximum):', current);
    if (name === null) return;
    try { await repository.renameManual(slot, name); $('load-note').textContent = 'Save renamed.'; await renderSlots(); }
    catch (error) { $('load-note').textContent = 'Could not rename save: ' + error.message; }
  }));
  $('slots').querySelectorAll('[data-del]').forEach(b => b.addEventListener('click', async () => {
    const k = b.dataset.del;
    if (b.dataset.confirm !== '1') { b.dataset.confirm = '1'; b.textContent = 'CONFIRM'; setTimeout(() => { if (b.isConnected) { b.dataset.confirm = ''; b.textContent = 'DELETE'; } }, 3000); return; }
    await repository.deleteRecord(k); $('load-note').textContent = 'Save deleted.'; await renderSlots(); refreshMenu();
  }));
  $('slots').querySelectorAll('[data-export]').forEach(b => b.addEventListener('click', async () => {
    try {
      const text = await repository.exportRecord(b.dataset.export); if (!text) return;
      const env = await repository.getEnvelope(b.dataset.export);
      const name = (env?.label?.nation || 'campaign').replace(/[^a-z0-9]+/gi, '_');
      const url = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
      const a = document.createElement('a'); a.href = url; a.download = `HonorOfEmpires_${name}_turn${env?.label?.turn ?? ''}.hoe`; document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
    } catch (error) { $('load-note').textContent = `Could not export: ${error.message}`; }
  }));
  $('import-save').addEventListener('click', () => $('import-file').click());
  $('import-file').addEventListener('change', async ev => {
    const file = ev.target.files?.[0]; if (!file) return;
    try {
      const slotText = window.prompt('Choose an import destination: manual slot 1–10.', '1');
      if (slotText === null) return;
      const slot = Number(slotText);
      if (!Number.isInteger(slot) || slot < 1 || slot > 10) throw new Error('Choose a manual slot from 1 through 10.');
      const existing = await repository.getRecord('manual:' + slot);
      if (existing && !window.confirm('Manual slot ' + slot + ' is occupied. Replace that save?')) return;
      await repository.importManual(slot, await file.text(), { overwrite: !!existing });
      $('load-note').textContent = `Imported into manual slot ${slot}.`; chime(720);
    } catch (error) { $('load-note').textContent = `Could not import: ${error.message}`; chime(330); }
    await renderSlots();
  });
}
async function renderContinue() {
  const repository = await getSaveRepository();
  const record = await repository.latestAutosave();
  const env = record ? await repository.getEnvelope(record.id) : null;
  const recovery = await repository.recoveryIfNewer();
  $('continue-lede').textContent = recovery ? 'A newer recovery point is available.' : env && !env.corrupt ? `${env.label?.nation ?? 'Your nation'} awaits your command.` : 'No campaign is under way.';
  $('continue-body').textContent = recovery ? slotLabel(recovery) : env && !env.corrupt ? slotLabel(record) : 'When you begin a campaign, it will be waiting for you here.';
  const btn = $('continue-action');
  btn.textContent = recovery ? 'RECOVER LAST SESSION' : env && !env.corrupt ? 'RESUME CAMPAIGN' : 'NEW CAMPAIGN';
  btn.onclick = e => { e.stopImmediatePropagation(); if (recovery) loadSlot('recovery:active'); else if (env && !env.corrupt) loadSlot(record.id); else openPanel('panel-new'); };
  btn.removeAttribute('data-open');
}
async function refreshMenu() {
  const repository = await getSaveRepository();
  const recovery = await repository.recoveryIfNewer();
  const record = await repository.latestAutosave();
  const sub = $('continue-sub');
  if (recovery) { sub.hidden = false; sub.textContent = 'Recovery available · ' + slotLabel(recovery); }
  else if (record) { sub.hidden = false; sub.textContent = slotLabel(record); }
  else sub.hidden = true;
}
$('btn-continue').addEventListener('click', async e => {
  e.stopImmediatePropagation(); chime();
  const repository = await getSaveRepository();
  const recovery = await repository.recoveryIfNewer();
  const record = await repository.latestAutosave();
  if (recovery) openPanel('panel-continue');
  else if (record) loadSlot(record.id);
  else openPanel('panel-continue');
}, true);

/* ---------- settings ---------- */
function wireSwitch(id, key, fn) { const sw = $(id); if (!sw) return; sw.setAttribute('aria-pressed', String(!!prefs[key])); sw.addEventListener('click', () => { prefs[key] = !prefs[key]; sw.setAttribute('aria-pressed', String(prefs[key])); prefs.save(); fn?.(prefs[key]); chime(prefs[key] ? 700 : 380); }); }
wireSwitch('sw-sfx', 'sfx'); wireSwitch('sw-mapfx', 'mapFx'); wireSwitch('sw-motion', 'motion', on => document.body.classList.toggle('no-motion', on));
wireSwitch('sw-music', 'music', () => applyMusicPrefs(prefs));
{
  const vol = $('music-vol'), lab = $('music-vol-label');
  const word = v => v <= 0 ? 'Silent' : v <= 25 ? 'Soft' : v <= 60 ? 'Medium' : 'Full';
  if (vol) {
    vol.value = String(prefs.musicVol ?? 25); lab.textContent = word(+vol.value);
    vol.addEventListener('input', () => { prefs.musicVol = +vol.value; lab.textContent = word(prefs.musicVol); prefs.save(); applyMusicPrefs(prefs); });
  }
}
document.body.classList.toggle('no-motion', !!prefs.motion);
document.querySelectorAll('#orient-seg button').forEach(b => { b.setAttribute('aria-pressed', String(b.dataset.orient === prefs.orient)); b.addEventListener('click', () => { document.querySelectorAll('#orient-seg button').forEach(x => x.setAttribute('aria-pressed', 'false')); b.setAttribute('aria-pressed', 'true'); prefs.orient = b.dataset.orient; prefs.save(); applyOrientation(); chime(); }); });
function applyOrientation() {
  document.documentElement.classList.toggle('force-portrait', prefs.orient === 'portrait');
  document.documentElement.classList.toggle('force-landscape', prefs.orient === 'landscape');
  const lock = screen.orientation?.lock;
  if (lock && prefs.orient !== 'auto') screen.orientation.lock(prefs.orient).catch(() => { /* browsers allow locking only in full screen or an installed app */ });
  else if (screen.orientation?.unlock && prefs.orient === 'auto') { try { screen.orientation.unlock(); } catch { } }
  window.dispatchEvent(new Event('resize'));
}

/* ---------- exit ---------- */
$('exit-btn')?.addEventListener('click', () => { closePanels(); $('farewell').classList.add('open'); });
$('return-btn')?.addEventListener('click', () => { $('farewell').classList.remove('open'); chime(); });

function toast(text) { const h = $('settle-toasts') || ($('game').hidden ? $('menu-note') : $('game')); if (h?.id === 'menu-note') { h.textContent = text; clearTimeout(toast.t); toast.t = setTimeout(() => { if (h.textContent === text) h.textContent = ''; }, 3200); return; } if ([...h.children].some(c => c.textContent === text)) return; const t = document.createElement('div'); t.className = 'toast'; t.textContent = text; h.append(t); setTimeout(() => t.remove(), 2800); while (h.children.length > 2) h.firstChild.remove(); }
function chooser(ids, fn) { const c = document.createElement('div'); c.className = 'chooser'; c.style.left = '50%'; c.style.top = '30%'; c.style.transform = 'translateX(-50%)'; c.innerHTML = '<div class="hdr">WHICH TERRITORY?</div>' + ids.map(id => `<button data-id="${id}">${esc(terr(id).name)}</button>`).join(''); c.addEventListener('click', e => { const b = e.target.closest('[data-id]'); if (!b) return; c.remove(); fn(b.dataset.id); }); $('game').append(c); }

applyOrientation();
applyMusicPrefs(prefs); menuMusic();
// Warm the save repository after the menu's first paint; Continue/Load can also initialize it on demand.
const warmSaveRepository = () => getSaveRepository().then(refreshMenu).catch(error => console.warn('Save repository initialization failed', error));
if (typeof window.requestIdleCallback === 'function') window.requestIdleCallback(warmSaveRepository, { timeout: 6000 });
else setTimeout(warmSaveRepository, 2000);
window.__hoe = { get game() { return game; }, storage, initSaves: getSaveRepository };
