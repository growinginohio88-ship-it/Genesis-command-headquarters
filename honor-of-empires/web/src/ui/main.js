import { eraBriefing } from '../data/era_identity.js';
import { applyOrientation } from './orientation.js';
import { BUILD_INFO, installErrorCapture, openProblemReport, exportTextFile } from './beta_support.js';
import { featuredNations, eraNations, nationOptionsHtml, nationListHtml, plainText, featuredCardHtml, nationHeadFactsHtml, peopleHeadFactsHtml, nationMapImage, nationDossierHtml, foundingDossierHtml, foundingFlagHtml, FOUNDING_PEOPLES, foundingCardHtml } from './nation_selection.js';
import { traitSeal } from './phase101_art.js';
import { SANDBOX_TRAITS } from '../data/sandbox_traits.js';
/** Entry point: Muse's main menu wired to the real campaign, the settlement sequence, saves and settings. */
import { terr, eraStartConfig, historicalStartYear } from '../sim/world.js';
import { startWord, FOUNDING_GOLD } from '../sim/founding.js';
import { startingTechOptions, validateStartingTechs } from '../sim/starting_research.js';
import { PEOPLES, ERAS, TECH_BY_ID } from '../data/rules.js';
import { ROSTER } from '../data/roster.js';
import { yearLabel, fromSigned, WORLD_PACES } from '../sim/util.js';
import { openingProfile, openingIntro } from './opening_presentation.js';
import { setEarlyModern, lookFromState } from './era_look.js';
import { INTERWAR_YEAR } from '../data/interwar.js';
import { flagSvg, emblemSvg, eraBannerArt, cityBannerArt } from './art.js';
import { CAMPAIGN_KEY, CAMPAIGN, IS_ISLES, campaignOf } from '../data/active_map.js';
import { ISLES_CHOICES } from '../data/isles_campaign.js';
import { startBanners } from './ad_banner.js';
import { store, openStore, onStore, isLocked, bindPremium, restorePremium, saysOf } from './store.js';
import { menuMusic, stopMusic, applyMusicPrefs, setMusicBackgrounded } from './music.js';

const storage = (() => { try { localStorage.setItem('__t', '1'); localStorage.removeItem('__t'); return localStorage; } catch { const m = new Map(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) }; } })();
let saveRepository = null, saveRepositoryPromise = null, SAVE_RECORD_IDS = null, latestContinue = null;
async function getSaveRepository() {
  if (!saveRepositoryPromise) {
    saveRepositoryPromise = (async () => {
      const { openSaveRepository, SAVE_RECORD_IDS: ids, latestContinue: selectContinue } = await import('../sim/save_repository.js');
      SAVE_RECORD_IDS = ids; latestContinue = selectContinue;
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
installErrorCapture();
for (const el of document.querySelectorAll('[data-build-info]')) el.textContent = BUILD_INFO.label;
$('beta-report')?.addEventListener('click', () => openProblemReport());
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
function openPanel(id) { Object.keys(panels).forEach(k => panels[k].classList.toggle('open', k === id)); scrim.classList.add('open'); panels[id].querySelector('h2')?.focus({ preventScroll: true }); if (id === 'panel-load') renderSlots(); if (id === 'panel-encyclopedia') import('./encyclopedia.js').then(m => { const box = document.getElementById('enc-search'); if (box && !box.firstChild) { box.innerHTML = m.encyclopediaHtml(); m.bindEncyclopedia(panels[id]); } }); if (id === 'panel-continue') renderContinue(); }
function closePanels() { scrim.classList.remove('open'); Object.values(panels).forEach(p => p.classList.remove('open')); }
document.querySelectorAll('[data-open]').forEach(b => b.addEventListener('click', () => { if (b.id === 'btn-continue' || b.id === 'continue-action') return; chime(); const id = b.getAttribute('data-open'); if (id === 'panel-new') freshSetup(); else openPanel(id); }));
document.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', () => { chime(440); closePanels(); }));
scrim.addEventListener('click', e => { if (e.target === scrim && !loading) closePanels(); });
/* ---------- Premium (ui/store.js) ---------- */
let premiumFrom = null;
function openPremium() { premiumFrom = [...document.querySelectorAll('.panel.open')].map(p => p.id).find(id => id !== 'panel-premium') || null; chime(); panels['panel-premium'].redraw(); openPanel('panel-premium'); }
function closePremium() { chime(440); if (premiumFrom) openPanel(premiumFrom); else closePanels(); premiumFrom = null; }
bindPremium(panels['panel-premium'], closePremium);
$('premium-ribbon').onclick = $('store-open').onclick = openPremium;
$('store-restore').onclick = async () => { $('store-note').textContent = 'Asking Google Play…'; const r = await restorePremium(); $('store-note').textContent = store.owned ? 'Premium is active.' : saysOf(r); };
$('store-choices').onclick = () => window.Capacitor?.Plugins?.HoeStore?.adChoices?.().catch(console.warn);
$('store-privacy').onclick = async () => { const { privacyHtml } = await import('./privacy.js'); openPremium(); $('panel-premium').innerHTML = privacyHtml(); };
/** Build 4.1: Unified Android hardware Back button & Escape handler for Capacitor/WebView & desktop. */
function handleAppBack() {
  if (loading) return true;
  if (settleMap && !$('game').hidden) { returnToSetup(); return true; }
  if (!$('game').hidden && window.__ui?.handleBack) return window.__ui.handleBack();
  // Panels are CSS-hidden until .open; the HTML hidden property is not the panel state.
  const openPanels = [...document.querySelectorAll('.panel.open')];
  if (panels['panel-new'].classList.contains('open') && !$('stage-people').hidden) { showStage(1); return true; } // one step back, as the page's own button does
  if (panels['panel-premium'].classList.contains('open')) { closePremium(); return true; }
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
const defaultSetup = () => ({ difficulty: 'Classic', aiDensity: 'Medium', nationSize: 'Single', placement: 'Historical', aiMix: 'Balanced Mix', naturalDisasters: true, wondersEnabled: true, pace: 'Standard', gameLength:'long', eventsMode: 'Standard', startingResources: 'Standard', customCapitalName: '', customColorHex: '', customFlagMotif: '', customTraits: [], customStartingTechs: null, startEra: 'ancient', startYear: INTERWAR_YEAR, selectedNationId: null, selectedNationName: null });
const setup = defaultSetup();
let people = null;
const peopleGrid = $('people-grid');
const ancientPeopleMarkup = FOUNDING_PEOPLES.map(foundingCardHtml).join('');
const DENSITY_NOTE = { Low: 'About 18% of all land starts under AI control.', Medium: 'About half the land starts under AI control.', Full: 'All land outside your reserved homeland begins occupied.' };
const SIZE_NOTE={Single:'Everyone starts with exactly one territory. Dense maps may create hundreds of local AI realms.',Multiple:'Several connected territories per nation; remote islands may form smaller realms.',Historical:'Era-inspired regional sizes and flagship nation weights; not exact historical borders.'};
const PLACEMENT_NOTE={Random:'Seeded randomized locations; the founding homeland respects coastal needs.',Historical:'Named nations begin near geographic homeland anchors when possible.',Realistic:'Every nation starts with the land, size and strength it had on the opening date.'};
function refreshWorldNote(){
 const later=setup.startEra!=='ancient';
 document.querySelector('#placement-seg [data-placement="Realistic"]').hidden=!later; // the first settlers of 4500 BC had no borders yet
 if(!later&&setup.placement==='Realistic')setup.placement='Historical';
 document.querySelectorAll('#placement-seg button').forEach(x=>x.setAttribute('aria-pressed',String(x.dataset.placement===setup.placement)));
 document.querySelectorAll('#nation-size-seg button').forEach(x=>x.setAttribute('aria-pressed',String(x.dataset.size===setup.nationSize)));
 $('nation-size-note').textContent=SIZE_NOTE[setup.nationSize];
 const real=setup.placement==='Realistic';
 for(const id of ['density-seg','nation-size-seg'])$(id).closest('.setup-block').hidden=real; // the map itself decides who is where, and how large
 $('placement-note').textContent=PLACEMENT_NOTE[setup.placement];
 $('world-load-note').textContent=real?'Borders follow the 814 territories of the map. Land without an organized state stays open to settle.':[
 setup.nationSize==='Single'?'Single-territory worlds create many AI nations; additional local identities are procedural. '+(setup.aiDensity!=='Low'?'High AI count may be slow on phones.':''):''
 ].filter(Boolean).join(' ');
 showAdvancedNow();
}
/** The present choices, beside the closed heading of the advanced options. */
function showAdvancedNow() {
  const on = id => document.querySelector(`#${id} button[aria-pressed="true"]`)?.textContent.trim().toLowerCase() || '';
  $('placement-seg').closest('details').querySelector('summary').dataset.now = (on('placement-seg') + ' · ' + (setup.gameLength==='short'?'Short Game':on('pace-seg') + ' pace')).replace(/^./, c => c.toUpperCase());
}
function seg(id, attr, fn) { document.querySelectorAll(`#${id} button`).forEach(b => b.addEventListener('click', () => { document.querySelectorAll(`#${id} button`).forEach(x => x.setAttribute('aria-pressed', 'false')); b.setAttribute('aria-pressed', 'true'); fn(b.getAttribute(attr)); showAdvancedNow(); chime(700); })); }
const START_YEAR_BY_ERA = Object.fromEntries(ERAS.map(e => [e.id, e.startYear ?? -4500]));
/* The founding age never has real borders, so while it is chosen the other ages show the year they would open with. */
const realBorders = () => setup.placement === 'Realistic' || (setup.startEra === 'ancient' && !setup.placementExplicit);
const eraLabel = id => yearLabel(fromSigned((realBorders() && historicalStartYear(id, setup.startYear)) || (START_YEAR_BY_ERA[id] ?? -4500)));
const ERA_NOTE = {
  ancient: 'Begin in 4500 BC. Choose where to settle, then rise through the ages.',
  bronze: 'Begin around 1500 BC: Egypt, the Hittites, Babylon and Shang China hold their true lands.',
  iron: 'Begin around 200 BC: Rome and Carthage face each other, and Han China and Maurya India rule the east.',
  medieval: 'Begin around 1200: Byzantium, England, France, Song China and the first Mongol khan.',
  renaissance: 'Begin around 1600: Spain, the Ottomans, the Mughals and Ming China at their full extent.',
  industrial: 'Begin in 1871: a new German Empire, Victorian Britain and the reunited United States.',
  modern: 'Begin in 1930: the banks have failed, old treaties are cracking, and the road to the Second World War lies open.',
  modern2026: 'Begin in 2026: today’s economies, armies, fleets and missile forces, as close to the real numbers as the game allows.',
  future: 'Begin in 2050: the great blocs of a new age divide the whole Earth.'
};
const SANDBOX_NOTE = 'A sandbox world: nations of this era start at a similar size instead of holding their real borders.';
function showEraNote() {
  const era = ERAS.find(e => e.id === setup.startEra) || ERAS[0];
  $('era-choice-label').innerHTML = '<b>' + esc(era.name.toUpperCase()) + '</b> <span>' + esc(eraLabel(era.id)) + '</span>';
  setEarlyModern(setup.startYear === INTERWAR_YEAR); const look = era.id + setup.startYear;
  if ($('era-art').dataset.era !== look) { $('era-art').dataset.era = look; $('era-art').src = eraBannerArt(era.id); }
  document.querySelectorAll('#era-tiles button').forEach((b, i) => { b.setAttribute('aria-pressed', String(ERAS[i].id === era.id)); b.querySelector('small').textContent = eraLabel(ERAS[i].id); if (ERAS[i].id === 'modern') { const img = b.querySelector('img'), src = eraBannerArt('modern'); if (img.getAttribute('src') !== src) img.src = src; } });
  $('era-note').textContent = (era.id !== 'ancient' && setup.placement !== 'Realistic' ? SANDBOX_NOTE : ERA_NOTE[era.id === 'modern' && setup.startYear !== INTERWAR_YEAR ? 'modern2026' : era.id] || '')+' '+eraBriefing(era.id,setup.startYear);
  $('today-start-wrap').hidden = era.id !== 'modern'; $('today-start').checked = setup.startYear !== INTERWAR_YEAR;
}
/* The slider holds the choice; the pictures are what people press. */
const pickBySlider = (tiles, slider) => $(tiles).addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  $(slider).value = b.dataset.value; $(slider).dispatchEvent(new Event('input', { bubbles: true }));
});
$('era-tiles').innerHTML = ERAS.map((e, i) => `<button type="button" data-value="${i}" aria-pressed="${!i}"><img src="${eraBannerArt(e.id)}" alt="" loading="lazy"><span>${esc(e.name.replace(/ (Era|Age)\b.*$/i, ''))}</span><small></small></button>`).join('');
pickBySlider('era-tiles', 'era-slider');
onStore(s => {
  document.querySelectorAll('#era-tiles button').forEach((b, i) => { const on = isLocked(ERAS[i].id); b.classList.toggle('locked', on); b.setAttribute('aria-label', ERAS[i].name + (on ? ', Premium' : '')); });
  $('premium-ribbon').hidden = !s.active || s.owned; $('premium-ribbon').innerHTML = `<b>PREMIUM</b><span>Six more starting ages${s.price ? ' · ' + esc(s.price) : ''}</span>`;
  $('store-settings').hidden = !s.active; $('store-state').textContent = s.owned ? 'PREMIUM IS ACTIVE' : 'FREE GAME'; $('store-open').textContent = s.owned ? 'VIEW' : 'SEE PREMIUM';
  $('store-state-note').textContent = s.owned ? 'Every starting age is open' : 'The tutorial, 4500 BC and 1200 are free'; $('store-choices-wrap').hidden = !s.adChoices || s.owned;
  if ($('stage-setup')) refreshSteps();
});
openStore().then(startBanners);
/* 1930 opens the Modern Era; one tick opens it in the present instead (CEO, 27 Dec 2026). */
$('today-start').addEventListener('change', e => {
  setup.startYear = e.target.checked ? 2026 : INTERWAR_YEAR; setup.customStartingTechs = null; renderStartingResearch();
  setup.selectedNationId = null; setup.selectedNationName = null; people = null;
  if ($('nation-name').dataset.auto === '1') { $('nation-name').value = ''; $('nation-name').dataset.auto = ''; }
  showEraNote(); refreshSteps(); chime(700);
});
$('era-slider').addEventListener('input', () => {
  const era = ERAS[Number($('era-slider').value)] || ERAS[0];
  if(setup.startEra===era.id)return;
  setup.startEra = era.id;
  if(!setup.placementExplicit||era.id==='ancient')setup.placement=era.id==='ancient'?'Historical':'Realistic';
  setup.customStartingTechs=null;
  renderStartingResearch();
  $('panel-new').dataset.era=setup.startEra;
  if (!setup.sizeExplicit) setup.nationSize = setup.startEra === 'ancient' ? 'Single' : 'Historical';
  setup.selectedNationId = null; setup.selectedNationName = null; people = null;
  if ($('nation-name').dataset.auto === '1') { $('nation-name').value = ''; $('nation-name').dataset.auto = ''; }
  showEraNote();
  refreshSteps();
  refreshWorldNote();
  renderNationChoices();
  $('people-next').disabled = true; $('chosen').classList.remove('has');
  chime(700);
});
const DIFF_NOTE = {
  Story: 'You start with 25% more in store and earn 15% more. Rivals keep smaller armies and leave you in peace for 30 turns. Goals are lower.',
  Classic: 'The same rules for everybody. Rivals leave you in peace for the first 20 turns.',
  Legendary: 'Bolder rivals keep larger armies, fight 3% better and attack after 12 turns. They get no free resources.',
  Grandmaster: 'Highly assertive rivals prioritize readiness and coordinate earlier against strong contenders. They fight 6% better and attack after 8 turns, but get no free resources.',
};
$('difficulty-tiles').innerHTML = Object.keys(DIFF_NOTE).map((v, i) => `<button type="button" data-value="${i}" aria-pressed="${v === setup.difficulty}"><i class="level-pips" aria-hidden="true">${'<i></i>'.repeat(i + 1)}</i><span>${v}</span></button>`).join('');
pickBySlider('difficulty-tiles', 'difficulty-slider');
$('difficulty-slider').addEventListener('input',()=>{const i=Number($('difficulty-slider').value),v=Object.keys(DIFF_NOTE)[i]||'Classic';setup.difficulty=v;$('difficulty-choice-label').textContent=v.toUpperCase();$('diff-note').textContent=DIFF_NOTE[v];document.querySelectorAll('#difficulty-tiles button').forEach((b,k)=>b.setAttribute('aria-pressed',String(k===i)));chime(700);});

function renderStartingResearch(){
  const block=$('starting-research-block'), toggle=$('custom-starting-tech'), host=$('starting-tech-choices');
  block.hidden=setup.startEra==='ancient';
  toggle.checked=Array.isArray(setup.customStartingTechs);
  host.replaceChildren();
  if(block.hidden||!toggle.checked)return;
  const start=eraStartConfig(setup.startEra,{historical:setup.placement==='Realistic',startYear:setup.startYear});
  const options=startingTechOptions(setup.startEra,start.known,TECH_BY_ID);
  const selected=new Set(setup.customStartingTechs);
  const result=validateStartingTechs(setup.startEra,start.known,TECH_BY_ID,[...selected]);
  const remaining=options.budget-[...selected].reduce((sum,id)=>sum+(TECH_BY_ID[id]?.cost||0),0);
  const status=document.createElement('p');status.className='idline';status.setAttribute('role','status');status.textContent=remaining+' / '+options.budget+' RP remaining. Unspent points do not carry over.'+(result.ok?'':' '+result.reason);host.append(status);
  const reset=document.createElement('button');reset.type='button';reset.className='act';reset.textContent='CLEAR SELECTION';reset.onclick=()=>{setup.customStartingTechs=[];renderStartingResearch();};host.append(reset);
  const byBranch=new Map();
  for(const tech of options.choices){const branch=tech.branch||'general';if(!byBranch.has(branch))byBranch.set(branch,[]);byBranch.get(branch).push(tech);}
  for(const [branch,techs] of byBranch){
    const group=document.createElement('details');group.open=techs.some(t=>selected.has(t.id));const summary=document.createElement('summary');summary.textContent=branch.replaceAll('_',' ').toUpperCase();group.append(summary);
    for(const tech of techs){
      const candidate=new Set(selected);
      if(selected.has(tech.id))candidate.delete(tech.id);else candidate.add(tech.id);
      const validation=validateStartingTechs(setup.startEra,start.known,TECH_BY_ID,[...candidate]);
      const label=document.createElement('label');label.className='setrow';
      const input=document.createElement('input');input.type='checkbox';input.checked=selected.has(tech.id);input.disabled=!validation.ok&&!selected.has(tech.id);
      const desc=document.createElement('span');desc.textContent=tech.name+' · '+tech.cost+' RP'+(!validation.ok&&!selected.has(tech.id)?' · '+(tech.requires||[]).filter(id=>!options.base.includes(id)&&!selected.has(id)).map(id=>TECH_BY_ID[id]?.name||id).join(', '):'');
      input.onchange=()=>{if(!input.checked){candidate.delete(tech.id);let changed=true;while(changed){changed=false;for(const id of [...candidate])if((TECH_BY_ID[id].requires||[]).some(req=>!candidate.has(req)&&!options.base.includes(req))){candidate.delete(id);changed=true;}}}setup.customStartingTechs=[...candidate];renderStartingResearch();};label.append(input,desc);group.append(label);
    }
    host.append(group);
  }
}
$('custom-starting-tech').addEventListener('change',()=>{const start=eraStartConfig(setup.startEra,{historical:setup.placement==='Realistic',startYear:setup.startYear});const options=startingTechOptions(setup.startEra,start.known,TECH_BY_ID);const historical=validateStartingTechs(setup.startEra,start.known,TECH_BY_ID,options.historical);setup.customStartingTechs=$('custom-starting-tech').checked?(historical.ok?options.historical:[]):null;renderStartingResearch();});
renderStartingResearch();

seg('density-seg', 'data-density', v => { setup.aiDensity = v; $('density-note').textContent = DENSITY_NOTE[v]; refreshWorldNote(); });
seg('nation-size-seg','data-size',v=>{setup.sizeExplicit=true;setup.nationSize=v;$('nation-size-note').textContent=SIZE_NOTE[v];refreshWorldNote();});
seg('placement-seg','data-placement',v=>{setup.placement=v;setup.placementExplicit=true;showEraNote();setup.selectedNationId=null;setup.selectedNationName=null;people=null;if($('nation-name').dataset.auto==='1'){$('nation-name').value='';$('nation-name').dataset.auto='';}refreshWorldNote();renderNationChoices();});
refreshWorldNote();
showEraNote();
$('sw-disasters').addEventListener('click', () => { setup.naturalDisasters = !setup.naturalDisasters; $('sw-disasters').setAttribute('aria-pressed', String(setup.naturalDisasters)); chime(); });
if ($('sw-wonders')) $('sw-wonders').addEventListener('click', () => { setup.wondersEnabled = !setup.wondersEnabled; $('sw-wonders').setAttribute('aria-pressed', String(setup.wondersEnabled)); chime(); });
function showGameLength() {
  const short = setup.gameLength === 'short';
  const note = $('game-length-note'); if (note) note.textContent = short ? 'About 25 turns per era with active research. All eras and systems remain.' : 'Original pace. More time to build your empire.';
  document.querySelectorAll('#pace-seg button').forEach(b=>{ b.disabled=short; });
  $('pace-note').textContent = short ? 'Short Game uses its own balanced pace.' : WORLD_PACES[setup.pace]?.note || '';
}
seg('game-length-seg','data-length',v=>{setup.gameLength=v==='short'?'short':'long';showGameLength();});
seg('pace-seg', 'data-pace', v => { if(setup.gameLength!=='short')setup.pace = v; showGameLength(); });
seg('events-seg', 'data-events', v => { setup.eventsMode = v; });
seg('res-seg', 'data-res', v => { setup.startingResources = v; });
const traitGrid = $('trait-grid');
if (traitGrid) {
  traitGrid.innerHTML = SANDBOX_TRAITS.map(t => `<button type="button" class="trait-pick" data-tr="${t.id}" aria-pressed="false" aria-label="${esc(t.name + ': ' + t.text)}" title="${esc(t.text)}"><span class="phase101-trait-icon">${traitSeal(t.id)}</span><b>${esc(t.short)}</b><small>${esc(t.gain)}</small></button>`).join('');
  /* The emblems name the main gain; the line below spells out everything the chosen ones give. */
  const showChosen = () => {
    const chosen = setup.customTraits.map(id => SANDBOX_TRAITS.find(t => t.id === id));
    traitGrid.classList.toggle('full', chosen.length > 1);
    $('trait-count').textContent = chosen.length ? chosen.length + ' OF 2 CHOSEN' : 'CHOOSE UP TO 2';
    $('trait-note').innerHTML = chosen.map(t => '<b>' + esc(t.name) + '</b> ' + esc(t.text)).join('<br>');
  };
  traitGrid.addEventListener('click', e => {
    const b = e.target.closest('[data-tr]'); if (!b) return;
    const id = b.dataset.tr;
    const idx = setup.customTraits.indexOf(id);
    if (idx >= 0) { setup.customTraits.splice(idx, 1); b.setAttribute('aria-pressed', 'false'); }
    else if (setup.customTraits.length < 2) { setup.customTraits.push(id); b.setAttribute('aria-pressed', 'true'); }
    else { $('trait-note').textContent = 'Two traits are the limit. Tap a chosen one to give it up first.'; return; }
    showChosen(); chime();
  });
}
$('nation-name')?.addEventListener('input', e => { e.target.dataset.auto = ''; });
if ($('banner-color-setup')) $('banner-color-setup').addEventListener('change', e => { setup.customColorHex = e.target.value; });
/** Only the Ancient start chooses a homeland on the map. Every later nation already has its land and capital. */
function refreshSteps() {
  const ancient = setup.startEra === 'ancient';
  document.querySelector('#steps li[data-step="2"]').textContent = ancient ? 'PEOPLE' : 'NATION';
  document.querySelector('#steps li[data-step="3"]').textContent = ancient ? 'HOMELAND' : 'CAMPAIGN';
  const locked = isLocked(setup.startEra); $('setup-next').classList.toggle('locked', locked);
  $('setup-next').textContent = locked ? 'UNLOCK' + (store.price ? ' · ' + store.price : ' WITH PREMIUM') : ancient ? 'CHOOSE PEOPLE' : 'CHOOSE NATION';
  $('people-next').textContent = ancient ? 'CHOOSE HOMELAND' : 'BEGIN CAMPAIGN';
}
/** The New Game action resets setup; internal Back and premium return still use openPanel. */
function freshSetup() {
  if (loading || startingCampaign || game || settleMap) return;
  Object.keys(setup).forEach(key => delete setup[key]); Object.assign(setup, defaultSetup());
  people = null; listedFor = ''; premiumFrom = null;
  for (const id of ['nation-name','capital-name','banner-motif-setup','nation-search']) { const el = $(id); if (el) { el.value = ''; delete el.dataset.auto; } }
  if ($('banner-color-setup')) $('banner-color-setup').value = '#2b5da8';
  $('era-slider').value = '0'; $('difficulty-slider').value = '1';
  $('difficulty-choice-label').textContent = 'CLASSIC'; $('diff-note').textContent = DIFF_NOTE.Classic;
  document.querySelectorAll('#difficulty-tiles button').forEach((b,i) => b.setAttribute('aria-pressed', String(i === 1)));
  for (const [id, key, value] of [['game-length-seg','length',setup.gameLength],['density-seg','density',setup.aiDensity],['pace-seg','pace',setup.pace],['events-seg','events',setup.eventsMode],['res-seg','res',setup.startingResources]]) document.querySelectorAll(`#${id} button`).forEach(b => b.setAttribute('aria-pressed',String(b.dataset[key] === value)));
  for (const id of ['sw-disasters','sw-wonders']) $(id)?.setAttribute('aria-pressed','true');
  $('density-note').textContent = DENSITY_NOTE[setup.aiDensity]; showGameLength();
  traitGrid?.classList.remove('full'); traitGrid?.querySelectorAll('[data-tr]').forEach(b => b.setAttribute('aria-pressed','false'));
  if ($('trait-count')) $('trait-count').textContent = 'CHOOSE UP TO 2'; if ($('trait-note')) $('trait-note').textContent = '';
  for (const d of panels['panel-new'].querySelectorAll('details')) d.open = false;
  showEraNote(); refreshWorldNote(); renderStartingResearch(); renderNationChoices(false); showStage(1); openPanel('panel-new');
}
function showStage(n) {
  refreshSteps();
  ['stage-setup', 'stage-people'].forEach((id, i) => { $(id).hidden = (i + 1) !== n; });
  document.querySelectorAll('#steps li').forEach(li => { const s = Number(li.dataset.step); li.classList.toggle('current', s === n); li.classList.toggle('done', s < n); if (s === n) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current'); });
  for (const box of panels['panel-new'].querySelectorAll('.cs-scroll,.phase7-nation-list,.phase7-nation-info,#chosen-collage')) box.scrollTop = 0;
  if (n === 2) { renderNationList(); showNationView('list'); }
}
/** On a narrow screen the nations and the details take turns below the flag; a wide one shows both. */
function showNationView(view) {
  $('nation-layout').dataset.view = view;
  document.querySelectorAll('#nation-tabs button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.view === view)));
}
$('nation-tabs').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; chime(620); showNationView(b.dataset.view); });
/** Every nation of the age with its flag, below the six featured ones. Built when the page is opened. */
let listedFor = '';
function renderNationList() {
  const era = setup.startEra, key = era + '|' + setup.placement + '|' + setup.startYear; $('nation-browser').hidden = era === 'ancient';
  if (listedFor !== key) { listedFor = key; $('nation-search').value = ''; $('nation-list').innerHTML = era === 'ancient' ? '' : nationListHtml(era, setup.placement, setup.startYear); $('nation-count').textContent = era === 'ancient' ? '' : eraNations(era, setup.placement, setup.startYear).length; filterNations(); }
  markNationRow();
}
function markNationRow() { document.querySelectorAll('#nation-list .nation-row').forEach(r => r.setAttribute('aria-pressed', String(r.dataset.nationId === setup.selectedNationId))); }
function filterNations() {
  const words = plainText($('nation-search').value).split(/\s+/).filter(Boolean); let any = false;
  document.querySelectorAll('#nation-list .nation-group').forEach(g => { let n = 0; g.querySelectorAll('.nation-row').forEach(r => { r.hidden = !words.every(w => r.dataset.find.includes(w)); if (!r.hidden) n++; }); g.hidden = !n; if (n) any = true; });
  $('nation-list').classList.toggle('none', !any);
}
$('nation-search').addEventListener('input', filterNations);
$('nation-list').addEventListener('click', e => { const r = e.target.closest('.nation-row'); if (r) chooseNation(r.dataset.nationId); });
/** The art looks of cities come with the map code: fetched when the nation page is first opened, used once there. */
let cityLook = null;
const capitalPicture = n => cityLook && n.capitalId ? cityBannerArt(null, terr(n.capitalId), n.era, cityLook({ historicalRealmId: n.id, capitalId: n.capitalId })) : null;
$('setup-next').addEventListener('click', () => { if (isLocked(setup.startEra)) { openPremium(); return; } renderNationChoices(); chime(); showStage(2); if (!cityLook) import('./map_sprites.js').then(m => { cityLook = m.bannerCulture; }).catch(() => {}); });
document.querySelectorAll('[data-back]').forEach(b => b.addEventListener('click', () => { chime(440); showStage(Number(b.dataset.back)); }));
const nationSelect = () => $('era-nation-select');
function resetNationDossier() {
  $('chosen-name').textContent = setup.startEra === 'ancient' ? 'CHOOSE YOUR PEOPLE' : 'CHOOSE YOUR NATION';
  $('chosen-cap').textContent = setup.startEra === 'ancient' ? 'Six founding peoples and the first named realms wait for a leader.' : 'Lead a great power, or any other nation of the age.';
  $('chosen').classList.remove('has');
  $('chosen-collage').innerHTML = ''; $('chosen-flag').innerHTML = ''; $('chosen-facts').innerHTML = '';
  $('chosen-art').src = eraBannerArt(setup.startEra); $('chosen-art').classList.remove('map');
  $('nation-tabs').querySelector('[data-view="details"]').disabled = true; showNationView('list'); markNationRow();
  $('people-next').disabled = true;
}
/** The cards load a painted flag each, so the opening menu leaves them out; the nation page always asks again. */
function renderNationChoices(cards = true) {
  const era = setup.startEra;
  $('panel-new').dataset.era=era;
  const select = nationSelect();
  select.innerHTML = nationOptionsHtml(era,setup.placement, setup.startYear); listedFor = '';
  $('featured-title').textContent = era === 'ancient' ? 'FOUNDING PEOPLES' : 'LEADING POWERS';
  document.querySelector('#nation-tabs [data-view="list"]').textContent = era === 'ancient' ? 'PEOPLES' : 'NATIONS';
  if (!cards) peopleGrid.replaceChildren();
  else if (era === 'ancient') {
    peopleGrid.innerHTML = ancientPeopleMarkup + FOUNDING_PEOPLES.map(p=>{const nations=eraNations(era,setup.placement, setup.startYear).filter(n=>n.people===p);return nations.length?'<h4 class="phase101-culture-title">Named realms · '+esc(p)+'</h4>'+nations.map(featuredCardHtml).join(''):'';}).join('');
    peopleGrid.setAttribute('aria-label', 'Founding peoples and named Ancient realms');
    $('people-stage-lede').textContent = 'Choose a founding people, or browse optional named Ancient realms.';
  } else {
    peopleGrid.setAttribute('aria-label', 'Six featured nations');
    peopleGrid.innerHTML = featuredNations(era,setup.placement, setup.startYear).map(featuredCardHtml).join('');
    $('people-stage-lede').textContent = 'Choose a featured nation or explore all '+eraNations(era,setup.placement, setup.startYear).length+' realms of the '+(ERAS.find(e => e.id === era)?.name || era)+'.';
  }
  const selected = setup.selectedNationId || (era === 'ancient' && people ? 'people:'+people : '');
  if (selected && [...select.options].some(o=>o.value===selected)) chooseNation(selected, false);
  else { select.value=''; resetNationDossier(); }
}
function chooseNation(value, sound=true) {
  const nation = eraNations(setup.startEra,setup.placement, setup.startYear).find(n=>n.id===value);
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
  $('chosen-name').classList.toggle('long', /\S{13}/.test($('chosen-name').textContent)); // one long word must fit beside the flag
  $('chosen').classList.add('has');
  $('chosen-cap').textContent = nation ? (nation.otherCentury ? 'From another century of this era' : nation.cultureGroup === 'State of the period' ? 'A state of ' + nation.yearLabel : nation.cultureGroup) : PEOPLES[people]?.text || 'Founding culture';
  $('chosen-flag').innerHTML = nation ? flagSvg(nation, 'lg') : foundingFlagHtml(people);
  $('chosen-facts').innerHTML = nation ? nationHeadFactsHtml(nation) : peopleHeadFactsHtml(people);
  const map = nation && nationMapImage(nation), art = $('chosen-art');
  art.src = map || (nation ? capitalPicture(nation) || eraBannerArt(nation.era) : cityBannerArt(null, { coastal: people === 'Coastal People' }, 'ancient', people.toLowerCase().replace(' people', ''))); art.classList.toggle('map', !!map);
  $('chosen-collage').innerHTML = nation ? nationDossierHtml(nation, capitalPicture(nation)) : foundingDossierHtml(people);
  $('nation-tabs').querySelector('[data-view="details"]').disabled = false; markNationRow();
  $('people-next').disabled = false;
  if(sound)chime(720);
}
nationSelect().addEventListener('change', e=>chooseNation(e.target.value));
$('chosen-collage').addEventListener('click',e=>{const b=e.target.closest('[data-preview-image]');if(!b)return;const box=$('chosen-collage');const img=box.querySelector('.nation-era-art');if(img){img.src=b.dataset.previewImage;box.querySelectorAll('[data-preview-image]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));}});
peopleGrid.addEventListener('click', event => {
  const card = event.target.closest('.people');
  if (!card || !peopleGrid.contains(card)) return;
  chooseNation(card.dataset.nationId || 'people:'+card.dataset.people);
});
$('people-next').addEventListener('click', () => { if (!people) return; chime(520); beginSettlement(); });
renderNationChoices(false);

/* ---------- settlement sequence (charter §3) ---------- */
let game = null, settleMap = null, startingCampaign = false;
function returnToSetup(){
  if(startingCampaign||loading)return;
  settleMap?.destroy();settleMap=null;
  const root=$('game');root.classList.remove('opening-map','opening-enter');root.replaceChildren();root.hidden=true;
  openPanel('panel-new');showStage(2);
}
function setLoadingProfile(era,message){
  const profile=openingProfile(era);
  $('loading-era-art').src=profile.art;
  $('loading-era-label').textContent=profile.name+' · '+eraLabel(era);
  $('h-load-ing').textContent='PREPARING YOUR CAMPAIGN';
  $('loading-lede').textContent=message;
}
function beginSettlement() {
  if(loading||startingCampaign)return;
  if(isLocked(setup.startEra)){openPremium();return;}
  loading=true;setLoadingProfile(setup.startEra,'Generating your world…');openPanel('panel-loading');
  setTimeout(async()=>{
    try{
      const [{MapView},{previewWorld}]=await Promise.all([import('./map_view.js'),import('../sim/session.js')]);
      setup.customCapitalName=$('capital-name')?.value.trim()||'';
      setup.customFlagMotif=$('banner-motif-setup')?.value.trim()||'';
      if(setup.customStartingTechs!==null){const start=eraStartConfig(setup.startEra,{historical:setup.placement==='Realistic',startYear:setup.startYear});const result=validateStartingTechs(setup.startEra,start.known,TECH_BY_ID,setup.customStartingTechs);if(!result.ok)throw Error(result.reason);}
      const settings={...setup,customStartingTechs:setup.customStartingTechs===null?null:[...setup.customStartingTechs],people,seed:Math.floor(Math.random()*1e9)};
      const pv=previewWorld({...settings,deferHomeland:settings.startEra==='ancient'});
      if(!pv.eligible.length)throw Error('No starting territory is available for this setup.');
      if(settings.startEra!=='ancient'){ // established nations: the capital is known, so the campaign opens at once
        const score=id=>terr(id).fertility*terr(id).pop*(terr(id).coastal?1.15:1);
        startingCampaign=true;
        try{await startGame(pv,settings,settings.placement==='Realistic'?pv.eligible[0]:pv.eligible.slice().sort((a,b)=>score(b)-score(a))[0]);}finally{startingCampaign=false;}
        loading=false;closePanels();return;
      }
      const root=$('game');root.hidden=false;root.classList.add('opening-map');root.innerHTML='<div class="map-host" id="settle-host"></div><div class="toasts" id="settle-toasts"></div>';
      applyOrientation(prefs.orient);
      settleMap=new MapView($('settle-host'),{onTap:(tid,cands)=>onSettleTap(tid,cands,pv,settings)});
      settleMap.tiltOn=false;settleMap.setFxMode('minimal');
      const reserved=pv.world.deferredStart?pv.eligible:(pv.world.playerTerritories||pv.eligible);
      settleMap.setCampaignPreview({owners:pv.world.owners,civs:pv.world.civs,playerTerritories:pv.world.playerTerritories||[],era:settings.startEra});
      settleMap.highlight=new Set(pv.eligible);settleMap.dimOthers=false;
      const {rankHomelands}=await import('../sim/founding.js');
      // a named realm is sent to its real home; a founding people may begin anywhere
      const nation=eraNations(settings.startEra,settings.placement,settings.startYear).find(n=>n.id===settings.selectedNationId);
      const {ranked,count:close,near}=rankHomelands(pv.eligible,nation,settings.placement);pv.near=near;
      // the recommended capital is the one that opens best, measured by the game's own economy
      try{
        const [{Session},{capitalIncome,startScore}]=await Promise.all([import('../sim/session.js'),import('../sim/founding.js')]);
        const first=ranked[0],base=Session.newGame({settings:pv.world.deferredStart?{...settings,homelandId:first}:settings,people,playerName:'Preview',homelandId:first,seed:pv.seed,world:pv.world.deferredStart?undefined:pv.world}).state,pid=base.playerCivilizationId;
        pv.incomeOf=id=>(pv.incomes??=new Map()).get(id)??(pv.incomes.set(id,capitalIncome(base,pid,id)),pv.incomes.get(id));
        const tried=ranked.slice(0,close).sort((a,b)=>startScore(pv.incomeOf(b))-startScore(pv.incomeOf(a)));ranked.splice(0,tried.length,...tried);
      }catch(error){console.warn('Capital preview unavailable',error);}
      pv.best=ranked[0];pv.good=new Set(ranked.slice(0,Math.min(3,close)));settleMap.good=pv.good;
      const realmName=$('nation-name').value.trim()||setup.selectedNationName||defaultName(people);
      const count=pv.world.startingCount||pv.world.playerTerritories?.length||1;
      const head=document.createElement('header');head.id='opening-map-header';
      head.innerHTML='<div class="opening-map-title"><span class="opening-kicker">'+esc(eraLabel(settings.startEra))+' · '+esc(openingProfile(settings.startEra).name)+'</span><h2>'+esc(count>1?'CONFIRM YOUR REALM':'CHOOSE YOUR HOMELAND')+'</h2><p>'+esc(realmName)+' · '+count+' starting '+(count===1?'territory':'territories')+'</p></div><button type="button" class="act" id="opening-back">BACK</button><div class="opening-legend"><span><i class="legend-home"></i>Your starting land</span><span><i class="legend-rival"></i>Rival realms</span><span><i class="legend-neutral"></i>Neutral land</span></div>';
      head.querySelector('#opening-back').onclick=returnToSetup;root.append(head);
      let k=0;
      const nb=document.createElement('div');nb.className='map-ctl opening-map-controls';
      nb.innerHTML='<button class="fab" title="Recommended capital" aria-label="Recommended capital">★</button><button class="fab" title="View starting region" aria-label="View starting region">⤢</button>';
      nb.children[0].onclick=()=>{const id=ranked[k++%ranked.length];settleMap.flyTo(id,4);onSettleTap(id,null,pv,settings);};
      nb.children[1].onclick=()=>settleMap.fitTo(reserved);
      root.append(nb);
      settleMap.fitTo(reserved);if(count===1)settleMap.flyTo(pv.best,4);
      onSettleTap(pv.best,null,pv,settings);
      loading=false;closePanels();
    }catch(error){
      loading=false;settleMap?.destroy();settleMap=null;const root=$('game');root.classList.remove('opening-map');root.replaceChildren();root.hidden=true;
      openPanel('panel-new');showStage(2);toast((setup.startEra==='ancient'?'Could not open the homeland map: ':'Could not start the campaign: ')+error.message);
    }
  },60);
}
function onSettleTap(tid,cands,pv,settings){
  if(startingCampaign||!settleMap)return;
  document.querySelector('#game .chooser')?.remove();
  if(!tid)return;
  if(cands&&cands.length>1){cands=cands.filter(c=>pv.eligible.includes(c));if(cands.length>1){chooser(cands,id=>onSettleTap(id,null,pv,settings));return;}if(cands.length===1)tid=cands[0];}
  if(!pv.eligible.includes(tid)){toast('Choose one of the gold-highlighted territories.');return;}
  const t=terr(tid);settleMap.selected=tid;settleMap.invalidate();
  document.querySelector('#settle-card')?.remove();
  const card=document.createElement('section');card.id='settle-card';card.className='opening-confirm';
  const count=pv.world.startingCount||pv.world.playerTerritories?.length||1;
  const label=pv.best===tid?(pv.near?'RECOMMENDED · NEAR YOUR REAL HOME':'RECOMMENDED CAPITAL'):'SELECTED CAPITAL';
  card.innerHTML='<div class="opening-confirm-info"><span class="opening-kicker">'+label+'</span><h3>'+esc(t.name)+'</h3><p>'+esc(t.terrain[0].toUpperCase()+t.terrain.slice(1))+(t.coastal?' · Coastal':'')+' · Fertility '+esc(t.fertility)+'</p><span class="opening-confirm-hint">'+(count>1?'Tap a highlighted territory to choose your capital.':'Drag or pinch to inspect the map.')+'</span></div><button class="act primary" id="opening-start">'+(count>1?'CONFIRM REALM':'SETTLE HERE')+'</button>';
  if(pv.incomeOf){
    const y=pv.incomeOf(tid),sign=n=>(n>=0?'+':'−')+Math.abs(n).toFixed(1),[word,why]=startWord(y),box=document.createElement('p');
    box.className='settle-income';box.dataset.start=word.toLowerCase();box.innerHTML='<b>'+esc(word)+' start</b> <span>'+sign(Math.max(y.gold,FOUNDING_GOLD))+' gold</span> <span>'+sign(y.food)+' food a turn</span><small>'+esc(why)+'</small>';
    card.querySelector('.opening-confirm-info h3').after(box);
  }
  card.querySelector('button').onclick=async()=>{if(startingCampaign)return;startingCampaign=true;const btn=card.querySelector('button');btn.disabled=true;btn.textContent='PREPARING…';try{await startGame(pv,settings,tid);}catch(error){if(btn.isConnected){btn.disabled=false;btn.textContent='TRY AGAIN';}toast('Could not start campaign: '+error.message);}finally{startingCampaign=false;}};
  $('game').append(card);
}
async function startGame(pv,settings,tid){
  chime(520);const {Session}=await import('../sim/session.js');
  const name=$('nation-name').value.trim()||setup.selectedNationName||defaultName(people);
  const session=Session.newGame({settings:pv.world.deferredStart ? {...settings,homelandId:tid} : settings,people,playerName:name,homelandId:tid,seed:pv.seed,world:pv.world.deferredStart ? undefined : pv.world});
  await launch(session,true);
}
function defaultName(p) { return ({ 'Woodland People': 'The Forest Clans', 'Mountain People': 'The Hill Clans', 'Plains People': 'The Plains Folk', 'Coastal People': 'The Shore Folk', 'Desert People': 'The Sand Tribes', 'Arctic People': 'The Northern Folk' })[p] || 'Your Nation'; }
/* ---------- the tutorial campaign: its own map, opened by reloading the page ---------- */
/** Reload into the map a campaign is played on. `note` says what to open there: { start: nationId, difficulty } or { load: saveId }. */
function openCampaign(campaign, note) {
  try { sessionStorage.setItem(CAMPAIGN_KEY, JSON.stringify({ campaign, ...note })); } catch { toast('This browser does not let the game change maps. Allow site data and try again.'); return; }
  location.reload(); return true;
}
async function startIsles(nationId, difficulty, story = 'guided') {
  const [{ Session }, { historicalRealms, generateHistoricalWorld }] = await Promise.all([import('../sim/session.js'), import('../sim/world.js')]);
  const nation = historicalRealms('medieval').find(n => n.id === nationId), seed = Math.floor(Math.random() * 1e9);
  const settings = { startEra: 'medieval', placement: 'Realistic', campaign: 'isles', selectedNationId: nation.id, difficulty, aiDensity: 'Full', nationSize: 'Historical', aiMix: 'Historical', startingResources: 'Standard', disastersEnabled: true, wondersEnabled: true, story };
  const session = Session.newGame({ settings, people: nation.people, playerName: nation.name, homelandId: nation.capitalId, seed, world: generateHistoricalWorld({ seed, ...settings }) });
  prefs.advisorLevel = 'full';
  await launch(session, true);
}
{
  const box = $('isles-choices'); let pick = ISLES_CHOICES[0].id;
  const draw = () => { box.innerHTML = ISLES_CHOICES.map(c => `<button type="button" class="isles-choice" role="radio" aria-checked="${c.id === pick}" data-n="${c.id}">${flagSvg({ id: c.id, name: c.name, displayName: c.name }, 'md')}<span><b>${esc(c.name)}</b><small>${esc(c.leader)} · ${esc(c.level)}</small></span><span class="txt">${esc(c.text)}</span></button>`).join(''); };
  draw();
  box.addEventListener('click', e => { const b = e.target.closest('[data-n]'); if (!b) return; pick = b.dataset.n; draw(); box.querySelector('[aria-checked="true"]').focus(); chime(); });
  $('isles-start').addEventListener('click', () => { $('isles-start').disabled = true; openCampaign('isles', { start: pick, difficulty: $('isles-difficulty').value, story: $('isles-story').value }); });
}
async function openWaitingCampaign() {
  let note = null;
  try { note = JSON.parse(sessionStorage.getItem(CAMPAIGN_KEY) || 'null'); sessionStorage.removeItem(CAMPAIGN_KEY); } catch { /* nothing waits */ }
  if (!note) return;
  try { if (note.open) document.querySelector(`[data-open="${note.open}"]`)?.click(); else if (note.start) await startIsles(note.start, note.difficulty || 'Story', note.story); else if (note.load) await loadSlot(note.load, { resume: !!note.resume, protect: note.protect || [] }); }
  catch (error) { console.error(error); toast('Could not open the campaign: ' + error.message); }
  document.documentElement.classList.remove('opening-campaign');
}
async function launch(session, fresh) {
  lookFromState(session.state);
  const repository = await getSaveRepository();
  const { GameUI } = await import('./game_ui.js');
  if (fresh) {
    const initialEra = session.state.civilizations[session.playerId]?.eraId;
    await repository.saveAutosave(session); // do not enter an unsaved new campaign
    if (initialEra) repository.saveMilestone(session, initialEra).catch(error => console.warn('Initial era milestone failed', error));
  }
  settleMap?.destroy(); settleMap = null; // stop the homeland map's render loop and observers
  const root = $('game'); game?.destroy(); root.inert = false; root.hidden = false; root.innerHTML = '';
  game = new GameUI(root, session, { storage, saveRepository: repository, prefs, onExitToMenu: exitToMenu, onLoadSlot: loadSlot });
  import('./ui_v6.js').then(m => m.installV6(root)).catch(() => {});
  applyOrientation(prefs.orient);
  root.classList.remove('opening-map');
  if (fresh) {
    const active=game,st=session.state,civ=st.civilizations[session.playerId],cap=civ.capitalId;
    // the opening view shows the home country; a far island or colony must not push it out to a world map
    const home=new Set([cap]),queue=[cap];
    while(queue.length)for(const n of terr(queue.pop()).adj||[])if(st.territories[n]?.owner===civ.id&&!home.has(n)){home.add(n);queue.push(n);}
    const land=[...home];
    if(land.length>1)game.map.fitTo(land);else game.map.flyTo(cap,4);
    game.setPlay(0);
    root.classList.add('opening-enter');
    const intro=openingIntro(st,st.cities[cap]?.name||terr(cap).name);
    const show=()=>{if(game!==active||root.hidden)return;active.modal(intro.title,yearLabel(st.calendar)+' · TURN 0',intro.html,[['BEGIN',()=>active.advisor.choose()]]);};
    if(prefs.motion||matchMedia('(prefers-reduced-motion: reduce)').matches)show();else requestAnimationFrame(show);
  } else game.advisor.resume();
}
/** Save the active committed state and queue before replacing or discarding its UI. */
async function preserveActive(protect = []) {
  const active = game;
  if (!active) return null;
  if (active.busy || active.switching) throw new Error('Finish the current turn or save before switching campaigns.');
  active.switching = true; active.root.inert = true; active.setPlay(0); active.playAgain = false;
  try {
    await active.saving; await active._recoverySavePromise;
    return await active.saveRepository.saveAutosave(active.s, { protect });
  } catch (error) { active.switching = false; active.root.inert = false; throw error; }
}
async function exitToMenu(newGame = false) {
  if (loading || game?.switching) return;
  try { await preserveActive(); }
  catch (error) { game?.toast('Could not save — campaign kept open. ' + error.message, true); return; }
  for (const [id, key] of [['sw-sfx','sfx'], ['sw-mapfx','mapFx'], ['sw-motion','motion']]) {
    $(id)?.setAttribute('aria-pressed', String(!!prefs[key]));
  }
  document.querySelectorAll('#orient-seg button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.orient === prefs.orient)));
  $('sw-music')?.setAttribute('aria-pressed', String(!!prefs.music)); if ($('music-vol')) { $('music-vol').value = String(prefs.musicVol ?? 25); $('music-vol').dispatchEvent(new Event('input')); } menuMusic(); game?.destroy(); game = null; const root = $('game'); root.inert = false; root.innerHTML = ''; root.classList.remove('opening-map','opening-enter'); root.hidden = true; closePanels(); if (IS_ISLES) { if (newGame) openCampaign('world', { open:'panel-new' }); else location.reload(); return; } if (newGame) freshSetup(); refreshMenu(); }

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
async function loadSlot(id, { resume = false, protect = [] } = {}) {
  if (loading || game?.switching) return;
  loading = true;
  const active = game;
  try {
    const repository = await getSaveRepository();
    // Drain in-flight autosaves before resolving the exact selected slot.
    if (active?.busy) throw new Error('Finish the current turn before loading.');
    if (active) { active.root.inert = true; active.setPlay(0); await active.saving; await active._recoverySavePromise; }
    const env = await repository.getEnvelope(id);
    if (!env || env.corrupt) throw new Error(env?.reason || 'That slot is empty or unreadable.');
    const wanted = campaignOf(env.committedState);
    const old = await preserveActive([id]);
    const protectedSlots = [...new Set([id, old?.id, ...protect].filter(Boolean))];
    if (wanted !== CAMPAIGN) {
      if (!openCampaign(wanted, { load:id, resume, protect:protectedSlots })) throw new Error('Could not switch maps.');
      return;
    }
    const { Session } = await import('../sim/session.js');
    const r = Session.fromEnvelope(env);
    if (!r.session) throw new Error(r.error || 'Save could not be restored.');
    // Explicit Load is an intentional timeline selection; mark it current without rewriting its source slot.
    if (!resume) await repository.saveAutosave(r.session, { protect:protectedSlots });
    closePanels(); await launch(r.session, false);
  } catch (error) {
    if (active === game && active) { active.switching = false; active.root.inert = false; active.toast('Cannot load: ' + error.message, true); }
    else { $('load-note').textContent = 'Cannot load: ' + error.message; toast('Cannot load: ' + error.message); }
    chime(330);
  } finally { loading = false; }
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
      const result = await exportTextFile(text, `HonorOfEmpires_${name}_turn${env?.label?.turn ?? ''}.hoe`);
      $('load-note').textContent = result ? 'Export requested. Choose a location to save the file.' : 'Export canceled.';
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
const continueLabel = record => `${record.id === 'recovery:active' ? 'Recovery' : record.id.startsWith('manual:') ? 'Manual slot ' + record.id.split(':')[1] : 'Autosave ' + record.id.split(':')[1]} · ${slotLabel(record)} · ${record.campaignId}`;
async function renderContinue() {
  const repository = await getSaveRepository();
  const record = await latestContinue(repository);
  const recovery = record?.id === 'recovery:active';
  $('continue-lede').textContent = recovery ? 'A recovery point is available.' : record ? `${record.metadata?.nation ?? 'Your nation'} awaits your command.` : 'No campaign is under way.';
  $('continue-body').textContent = record ? continueLabel(record) : 'When you begin a campaign, it will be waiting for you here.';
  const btn = $('continue-action');
  btn.textContent = recovery ? 'RECOVER LAST SESSION' : record ? 'RESUME CAMPAIGN' : 'NEW CAMPAIGN';
  btn.onclick = async e => { e.stopImmediatePropagation(); const current = await latestContinue(repository); if (current && current.id === record?.id && current.campaignId === record.campaignId && current.metadata?.turn === record.metadata?.turn && current.metadata?.savedAt === record.metadata?.savedAt) await loadSlot(current.id, { resume:true }); else if (current) await renderContinue(); else freshSetup(); };
  btn.removeAttribute('data-open');
}
async function refreshMenu() {
  const repository = await getSaveRepository();
  const record = await latestContinue(repository);
  const sub = $('continue-sub');
  sub.hidden = !record; if (record) sub.textContent = continueLabel(record);
}
$('btn-continue').addEventListener('click', async e => {
  e.stopImmediatePropagation(); chime();
  if (loading) return;
  const repository = await getSaveRepository();
  const record = await latestContinue(repository);
  if (record && record.id !== 'recovery:active') await loadSlot(record.id, { resume:true });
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
document.querySelectorAll('#orient-seg button').forEach(b => { b.setAttribute('aria-pressed', String(b.dataset.orient === prefs.orient)); b.addEventListener('click', () => { document.querySelectorAll('#orient-seg button').forEach(x => x.setAttribute('aria-pressed', 'false')); b.setAttribute('aria-pressed', 'true'); prefs.orient = b.dataset.orient; prefs.save(); applyOrientation(prefs.orient); chime(); }); });
/* ---------- exit ---------- */
$('exit-btn')?.addEventListener('click', () => { closePanels(); $('farewell').classList.add('open'); });
$('return-btn')?.addEventListener('click', () => { $('farewell').classList.remove('open'); chime(); });

function toast(text) { const h = $('settle-toasts') || ($('game').hidden ? $('menu-note') : $('game')); if (h?.id === 'menu-note') { h.textContent = text; clearTimeout(toast.t); toast.t = setTimeout(() => { if (h.textContent === text) h.textContent = ''; }, 3200); return; } if ([...h.children].some(c => c.textContent === text)) return; const t = document.createElement('div'); t.className = 'toast'; t.textContent = text; h.append(t); setTimeout(() => t.remove(), 2800); while (h.children.length > 2) h.firstChild.remove(); }
function chooser(ids, fn) { const c = document.createElement('div'); c.className = 'chooser'; c.style.left = '50%'; c.style.top = '30%'; c.style.transform = 'translateX(-50%)'; c.innerHTML = '<div class="hdr">WHICH TERRITORY?</div>' + ids.map(id => `<button data-id="${id}">${esc(terr(id).name)}</button>`).join(''); c.addEventListener('click', e => { const b = e.target.closest('[data-id]'); if (!b) return; c.remove(); fn(b.dataset.id); }); $('game').append(c); }

applyOrientation(prefs.orient);
applyMusicPrefs(prefs); menuMusic();
// Warm the save repository after the menu's first paint; Continue/Load can also initialize it on demand.
const warmSaveRepository = () => getSaveRepository().then(refreshMenu).catch(error => console.warn('Save repository initialization failed', error));
if (typeof window.requestIdleCallback === 'function') window.requestIdleCallback(warmSaveRepository, { timeout: 6000 });
else setTimeout(warmSaveRepository, 2000);
openWaitingCampaign();
window.__hoe = { get game() { return game; }, storage, initSaves: getSaveRepository };
