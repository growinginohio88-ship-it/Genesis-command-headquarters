import { campaignBattleView, renderCampaignBattle, mountBattleField } from './campaign_battle_view.js';
import { blueRedReport } from '../lab/battle_lab_results.js';
import { modernizationTracks, airSuperiorityCap, orbitalSupremacyCap } from '../sim/modernization.js';
import { orbitalPresence } from '../sim/systems.js';
import { openSiegeMode } from './siege_mode.js';
import { militaryBranch } from '../data/military_ranks.js';
import { personAttributes, seatAttribute } from '../sim/person_attributes.js';
import { councilSeatScale } from '../sim/council.js';
import { attributeCards, diplomacyCategoryIcon } from './phase104_art.js';
import { phase102Banner, phase102Emblem, phase102Header, phase102Resource } from './phase102_art.js';
import { bottomNavEmblem } from './bottom_nav_emblems.js';
import { canGainGreatPerson, recruitCandidate } from '../sim/great_people.js';
import { militaryProductionWork, militaryProductionSpeed, airRole, navalRole, aircraftPerWing, airBaseCapacity } from '../sim/military_industry.js';
import { corruptionOf } from '../sim/corruption.js';
import { NationalAdvisor, ADVISOR_LEVELS, ADVISOR_LABELS, advisorLevel } from './advisor.js';
import { engagementControlOf, setEngagementControl } from '../sim/battle_command.js';
import { BATTLE_PHASES, combatPhases, sharedCombatProfile, battleDurationLabel, availableCombatCapabilities, COMBAT_CAPABILITIES, COMBAT_PHASE_LABELS } from '../sim/combat_operations.js';
import { renderTacticalVisual, renderDomainReportVisual } from './tactical_visual.js';
import { BUILD_INFO, openProblemReport } from './beta_support.js';
import { encodeSession } from '../sim/session.js';
/**
 * Game screen: HUD, time controls, map interaction, panels. Reads frozen snapshots and dispatches
 * orders through the Session; never mutates game state (architecture baseline §2).
 */
import { LANDMARK_BY_TID } from '../data/landmarks.js';
import { MapView, hsl, geometry, wrapMapDeltaX } from './map_view.js';
import { SIEGE, TECHS, TECH_BY_ID, BUILDING_BY_ID, buildingSlotCount, buildingSupersedes, UNIT_BY_ID, UNITS, UNIT_BRANCHES, branchOfUnit, GOVERNMENTS, GOVERNMENT_BY_ID, LAWS, LAW_BY_ID, CITY_LEVELS, ERA_BY_ID, ERAS, FUTURE_AGES, BRANCHES, PEOPLES, settleCost, RESOURCE_LABELS, DECISIONS, INFLUENCE_COSTS, ROAD, TACTICS, COLONY, RAIL, ORG, IDEOLOGY } from '../data/rules.js';
import { VICTORY_RANKS, DEFEAT_RANKS, resolveCaptiveDisposition, countArmiesMen } from '../sim/battle_reports.js';
import { PEACE_CLAUSES, clauseCost, peaceBudget, annexableTerritories, evaluatePeaceDeal, executePeaceDeal } from '../sim/peace.js';
import { COVERT_OPS, covertOpCost, covertOpEligibility, spyBonus, spyNetwork, executeCovertOp } from '../sim/espionage.js';
import { OP_STANCES } from '../data/sandbox_traits.js';
import { GALACTIC_DOCTRINES, GALACTIC_OPS, orbitalPower, hasOrbitalSupremacy, hasActivePlanetaryShield, galacticOpCost, galacticOpEligibility, setGalacticDoctrine, executeGalacticOp } from '../sim/galactic_war.js';
import { AIR_MISSIONS, INDUSTRIAL_DOCTRINES, strategicPurchaseCost, MATERIALS, materialsCost, buyMaterials, isDroneUnit, setAirMission, setIndustrialDoctrine, availableLandDoctrines } from '../sim/warfare_24.js';
import { TECH_SYSTEM_UNLOCKS } from '../data/tech_unlocks.js';
import { dispatchSfx, playShotCues, stopShots } from './sfx.js';
import { rankDisplay, personRankDisplay, officerRankTitle, commanderRankFromGp } from './rank_badges.js';
import { maxJuniorCommanders, maxArmyUnits, maxSupportUnits, organizationCapabilities, armySizeTier, assignJuniorCommander, removeJuniorCommander, intelTierFor, formationLabel, recruitFormation, commandGroups, armyPersonnel, officerForceShare, frontCommander, frontCommandCapacity, recruitDisplayName } from '../sim/command_structure.js';
import { renderNewspaperHtml } from './newspaper.js';
import { EVENT_BY_ID } from '../data/events.js';
import { choiceLockReason } from '../sim/events.js';
import { eventStillSrc } from './event_art.js';
import { battleClipId, cityClipId, clipMedia, videoAllowed, eraKey } from './wo025_cinematics.js';
import { futureSceneHtml, futureBattleKind, futureCityKind, spaceArtThumb } from './future_visuals.js';
import { wo026BattleScene, wo026SpaceScene } from './wo026_cinematics.js';
import { BATTLE_PLANS, GOLD_SKILLS, setArmyBattlePlan, isArmyInSupply, hasShoreBombardment } from '../sim/war_depth.js';
import { pirateEraInfo, enactAntiPiracyCharter } from '../sim/piracy.js';
import { culturalUniquesForTech } from '../data/cultural_uniques.js';
import { govSystemOf, LEADER_TRAIT_BY_ID, ELECTION_PARTIES, PARTY_BY_ID, DIRECTIVES, DIRECTIVE_BY_ID, runGovernanceAction, electionChance, quoteGovernanceAutomation } from '../sim/governance.js';
import { evaluateVictoryProgress, victoryRace } from '../sim/victory.js';
import { HOW_TO_STOP } from '../sim/victory_watch.js';
import { legacyScoreForCiv, rankLegacyScores } from '../sim/legacy_score.js';
import { RELIGIOUS_STANCES, holyWarTitle, holyOrderUnitFor, religiousUnity, quoteReligiousMission, runReligiousAction } from '../sim/religion.js';
import { COUNCIL_AUTO_DESC, isCouncilAuto, toggleCouncilAuto } from '../sim/council_auto.js';
import { adminCapacity } from '../sim/administration.js';
import { automationRequests, urgentAutomationRequests, automationOverflow, automationPermissions, resolveAutomationRequest, resetAutomationPermission } from '../sim/automation_approval.js';
import { FIELD_WORKS, fieldWorkTier, buildFieldWork, quoteFieldWork, armyArtilleryPower, barrageTargets, BOMBARD_TECH } from '../sim/field_works.js';
import { fuelContractsHtml, forcesHtml, missileStoreHtml } from './forces_panel.js';
import { arsenalOf } from '../sim/real_powers.js';
import { strikeReach, strikeEstimate, strikeTarget, missilesOf, launchCost, seriesOffer, canBuildSeries, MISSILE_BY_ID, wingsOf, DRONE_BY_ID, dronesOf, carriesDrones } from '../sim/bombardment.js';
import { shotCues } from './bombard_fx.js';
import { developmentShare } from '../data/spending.js';
import { refreshFronts, renderFrontBar, frontsSection, frontAction, startFront, showFront, setObjective, armyFrontActions, joinFront, leaveFront } from './front_command.js';
import { frontPowers } from '../sim/front_ops.js';
import { ERA_MOTTOS } from '../data/cultural_uniques.js';
import { makePeace, capture, declareWar, applyPlayerAutomationPolicy } from '../sim/systems.js';
import { TERRITORIES, MAP_WIDTH, MAP_HEIGHT } from '../data/map_data.js';
import { FAITHS, FAITH_BY_ID, FAITH_RULES, IDEOLOGIES, IDEOLOGY_BY_ID } from '../data/faiths.js';
import { tacticEligibility, tacticsFor, builtTrenchLevel } from '../sim/tactics.js';
import { decisionsByCategory, lawsByCategory } from '../sim/laws.js';
import { spendingPageHtml, overtimeRowHtml, wonderOvertimeHtml, landSaleHtml, provinceSaleHtml, canalPanelHtml } from './option_panels.js';
import { greatPeoplePanelHtml, greatPeopleHelpHtml, decisionsPanelHtml, lawsPanelHtml, stabilityPanelHtml, treasuryPanelHtml, religionPanelHtml, diplomacyPanelHtml, espionagePanelHtml } from './statecraft_panels.js';
import { optionHelp } from './option_help.js';
import { pageHelpFor } from './page_help.js';
import { availableWarGoals, diplomaticView } from '../sim/diplomacy_depth.js';
import { TRAIT_BY_ID, CULTURE_BY_ID } from '../data/cultures.js';
import { TRANSFORMATION_BY_ID } from '../data/transformations.js';
import { uniqueUnitFor, nationUniqueUnit } from '../sim/transform.js';
import { terr, MAP, pushNews } from '../sim/world.js';
import { campaignHistoryOf } from '../sim/campaign_history.js';
import { realmYield, territoryYield, capacity, knows, availableBuildings, projectedBuildings, availableUnits, requiresIndustrialProduction, hasIndustrialProduction, unitCost, nextCityLevel, unitCount, combatUnitCount, supportUnitCount, isSupportUnit, unitsStrength, cityLevelInfo, nationStability, popOf, canCrossSea, isFleet, isAirGroup, canRebaseAirGroup, menOf, menPerUnit, effectiveWalls, foodStoreCap, hasHarbor, tradeCapacity, tradeAgreements } from '../sim/effects.js';
import { influenceCap, storeCap, overlordOf, vassalsOf, leviesFor } from '../sim/systems.js';
import { upgradeTarget, frontOf, colonyCluster as colonyClusterUI, validateOrder, findPath, findFleetPath, fleetTargetHostile, friendlyPort, atWar, allied, canEnter, neighbors, orderCost, committed, applyOrder } from '../sim/orders.js';
import { isZone, pointOf, zonesOf, fleetNeighbors, fleetLiftPersonnel, usedLiftPersonnel, placeName } from '../sim/sea.js';
import { transformOptions, currentNode } from '../sim/transform.js';
import { yearLabel, fromSigned, paceOf, yearsPerTurn, calendarYears, pairKey, civPace, turnSpanLabel } from '../sim/util.js';
import { ROLES, COUNTER } from '../data/combat.js';
import { AMBITIONS, ambitionState, legacyOf, HANDBOOK, HANDBOOK_BY_ID, topicForPanel, COACH } from './extras.js';
import { unitIcon, buildingIcon, resIcon, roleIcon, navIcon, dipIcon, govIcon, RES_IDS } from './icons.js';
import { flagSvg, portraitArt, unitCardArt, techSquareArt, buildingCardArt, eraBannerArt, cityBannerArt, armyUnitStripHtml, wonderArt } from './art.js';
import { WONDERS, WONDER_BY_ID, wondersOf, validateWonderOrder, wonderAtTerritory, wonderCrews } from '../sim/wonders.js';
import { councilDefFor, councilNameFor, councilSeatTitle, governmentSeats } from '../sim/government_councils.js';
import { COUNCIL_SEATS, councilOf, isSeatUnlocked, gpLevel, maxGreatPeopleCap } from '../sim/council.js';
import { EQUIP_TIERS, rankInfo, cityEquipTier, armyHealthPct, armyAvgRank, eraWarfareBonus, isEncircled } from '../sim/military_xp.js';
import { STRATEGIC, STRATEGIC_BY_ID, depositsOf } from '../data/resources.js';
import { eraMusic, applyMusicPrefs } from './music.js';
import { DOOM, DOOM_TRACKS, SPACE_BODIES, SPACE_BODY_BY_ID, SPACE, MEGAPROJECTS, MEGAPROJECT_BY_ID, minutesToMidnight, futureTechCost, roman } from '../data/future.js';
import { researchPath, validateResearchPlan, techEraAvailable, breakthroughShortfall, breakthroughNeed, knownInEra, infrastructureShortfall, buildingCostFor } from '../sim/research.js';
import { marketSalePrice, quoteResourceSale, quoteStrategicPurchase, sellResource, purchaseStrategic } from '../sim/resource_market.js';
import { researchPaceMultiplier, researchPointsPerTurn } from '../sim/research_pace.js';
import { nationalFoodCap } from '../sim/resource_flow.js';
import { doomOf, spaceOf, trackHolders, clockDrift, strikeWeapon, hasLaunchComplex, offWorld, techCost, techYear, aheadOfTime, KNOWN_STEP, naturalColonyGrowthTurn, COLONY_UNITS, colonyCapacity, colonyExpeditionCandidates } from '../sim/future.js';
import { strategicIncome, spaceYield, roleShares, supportOf, counterMult, overmatchProfile, overmatchMult, folkScale, peopleOf, unitManpower } from '../sim/effects.js';
import { returnOptions, RETURN_EVENT_TITLES } from '../sim/exile.js';
/** Population shown as real people: each era lets the same land hold far more (see data/expansion_11.js). */
const pplN = (k) => k >= 1e6 ? `${(k / 1e6).toFixed(2)}B` : k >= 1000 ? `${(k / 1000).toFixed(1)}M` : `${Math.round(k)}k`;
const scaleOf = (st, t) => folkScale(st, t, t?.owner && st.civilizations[t.owner] ? t.owner : st.playerCivilizationId);
const ppl = (st, t) => pplN(t.pop * scaleOf(st, t));
import { TOWN_FOCI, TOWN_LEVELS, TOWN_MAX_LEVEL, townSites, townsOf, townAt, townSlots, townLevelCap, townEffects, townNeeds, foundTownCost, upgradeTownCost } from '../sim/towns.js';
import { townArtPaths, townFocusBadgePath, bannerCulture, artCulture, cityCulture } from './map_sprites.js';

const reducedMotion = () => !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches || !!globalThis.document?.body?.classList.contains('no-motion');
// One approved scene or its exact still; approved loop seams were not certified.
const approvedScene = (id, prefs, label) => {
  const media = clipMedia(id); if (!media || prefs?.cinematics === false) return '';
  const image = `<img class="wo025-still" src="${media.poster}" alt="" aria-hidden="true">`;
  return `<figure class="wo025-scene">${image}${videoAllowed(prefs, reducedMotion()) ? `<video src="${media.video}" poster="${media.poster}" autoplay muted playsinline preload="metadata" onerror="this.remove()" aria-hidden="true"></video>` : ''}<figcaption>${label} · representative scene</figcaption></figure>`;
};
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uuBonusText = (uu) => {
  if (!uu) return '';
  const parts = [`+${uu.attackPct || 15}% atk`, `+${uu.defensePct || 15}% def`];
  if (uu.terrain && uu.terrainBonusPct) parts.push(`+${uu.terrainBonusPct}% in ${uu.terrain}`);
  if (uu.siegeBonusPct) parts.push(`+${uu.siegeBonusPct}% siege`);
  return parts.join(' · ');
};
const fmt = (n) => (Math.abs(n) >= 100 ? Math.round(n) : Math.round(n * 10) / 10).toLocaleString();
const p7Icon=(k)=>'<svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+({view:'<circle cx="10" cy="10" r="6"/><path d="m15 15 6 6"/>',manage:'<path d="m4 3 17 17M20 3 3 20M2 7l5-5M17 2l5 5M16 21l5-5M3 16l5 5"/>',city:'<path d="M3 20h18M5 20V9l7-6 7 6v11M9 20v-7h6v7M2 9h20"/>',none:'<circle cx="12" cy="12" r="9"/><path d="m5.5 5.5 13 13"/>',dip:'<path d="m2 8 5-4 5 3 5-3 5 4-3 7-4 4-4-3-3 1-6-6zM7 4l5 8 4-3 5 5"/>'}[k]||'')+'</svg>';
const compactMen=n=>n>=1000000?`${+(n/1000000).toFixed(1)}m`:n>=1000?`${+(n/1000).toFixed(1)}k`:String(Math.round(n));
const p7Meter=(label,current,max,display)=>{const p=Math.max(0,Math.min(100,max?current/max*100:0));return '<div class="phase7-meter"><span>'+label+' <b>'+display+'</b></span><div class="phase7-meter-track" role="meter" aria-label="'+label+'" aria-valuenow="'+Math.round(p)+'" aria-valuemin="0" aria-valuemax="100"><i class="'+(p<40?'low':p<75?'mid':'high')+'" style="width:'+p+'%"></i></div></div>';};
const ICON_FALLBACK = { food: '🌾', wood: '🪵', stone: '🪨', gold: '🪙', influence: '✶', manpower: '⚔', ...Object.fromEntries(STRATEGIC.map(r => [r.id, r.icon])) };
const ICON = new Proxy(ICON_FALLBACK, { get: (t, k) => (typeof k === 'string' && RES_IDS.includes(k)) ? resIcon(k) : t[k] });
const TOWN_EFFECT_LABEL = { foodPct: 'food', capacityPct: 'room to grow', growth: 'growth', wood: 'wood', stone: 'stone', gold: 'gold', goldPct: 'gold', research: 'research', influence: 'influence', stability: 'stability', manpower: 'manpower', manpowerPct: 'manpower', recruitSpeed: 'recruit speed', unitStrength: 'defence', startRank: 'veteran rank', buildSpeed: 'build speed', tradeRoutes: 'trade route', food: 'food' };
const PCT_KEYS = new Set(['foodPct', 'capacityPct', 'goldPct', 'manpowerPct', 'recruitSpeed', 'unitStrength', 'buildSpeed']);
const fmtEff = (k, v) => PCT_KEYS.has(k) ? `${+v.toFixed(1)}%` : `${+v.toFixed(2)}`;
export const URGENT_NEWS = /\b(wars?|warning|sieges?|besieged|revolts?|rebels?|rebellions?|disasters?|invasions?|invaded|nuclear|defeat(?:ed)?|crisis|crises)\b/i;
const plainCostText = (c) => Object.entries(c || {}).filter(([,v])=>v).map(([k,v])=>`${fmt(v)} ${RESOURCE_LABELS[k] || STRATEGIC.find(x=>x.id===k)?.name || k}`).join(' · ');
const costText = (c) => Object.entries(c || {}).filter(([, v]) => v).map(([k, v]) => `${ICON[k] || ''}${fmt(v)}`).join(' ');
const STANCE = { move: 'Move', attack: 'Attack', defend: 'Defend', raid: 'Raid', retreat: 'Withdraw' };
const FLEET_STANCE = { move: 'Sail', attack: 'Blockade', retreat: 'Withdraw' };
const WALL_NAME = ['', 'Palisade', 'Stone Walls', 'Fortress Walls', 'Castle'];

export class GameUI {
  constructor(root, session, { storage, saveRepository, onExitToMenu, prefs, onLoadSlot }) {
    this.root = root; this.s = session; this.storage = storage; this.saveRepository = saveRepository; this.onExitToMenu = onExitToMenu; this.onLoadSlot = onLoadSlot; this.prefs = prefs || {};
    root.classList?.add('imperial-prototype');
    this.panel = null; this.tab = {}; this.targeting = null; this.playing = 0; this.busy = false;
    root.innerHTML = `
      <div class="map-host" id="map-host"></div>
      <header class="hud-top">
        <button class="hud-flag-btn" id="hud-flag" title="Open Realm Overview"></button>
        <div class="date" id="date"></div>
        
        <div class="time">
          <button class="tbtn" id="t-pause" aria-pressed="true" title="Pause" aria-label="Pause"><svg viewBox="0 0 32 24" width="28" height="21" aria-hidden="true" focusable="false" fill="currentColor"><rect x="9" y="4" width="5" height="16" rx="1"/><rect x="18" y="4" width="5" height="16" rx="1"/></svg></button>
          <button class="tbtn" id="t-play" aria-pressed="false" title="Advance one turn" aria-label="Advance one turn"><svg viewBox="0 0 32 24" width="28" height="21" aria-hidden="true" focusable="false" fill="currentColor"><path d="M10 3L25 12 10 21Z"/></svg></button>
          <button class="tbtn" id="t-fast" aria-pressed="false" title="Automatic turn every 2.5 seconds" aria-label="Fast advance"><svg viewBox="0 0 32 24" width="28" height="21" aria-hidden="true" focusable="false" fill="currentColor"><path d="M4 4L16 12 4 20ZM17 4L29 12 17 20Z"/></svg></button><button class="tbtn" id="t-fast3" aria-pressed="false" title="Automatic turn every second" aria-label="Ultra-fast advance"><svg viewBox="0 0 32 24" width="28" height="21" aria-hidden="true" focusable="false" fill="currentColor"><path d="M2 5L11 12 2 19ZM12 5L21 12 12 19ZM22 5L31 12 22 19Z"/></svg></button>
        </div><div class="resbar"><div class="res" id="res"></div></div>
      </header>
      <div class="campaign-shortcuts" style="top:calc(var(--hud-b, 60px) + 8px)">
        <button class="campaign-shortcut" id="campaign-menu" aria-label="Menu" title="Menu" aria-expanded="false">${navIcon("menu")}</button>
        <button class="campaign-shortcut" id="campaign-news" aria-label="News" title="News" aria-pressed="false">${navIcon("news")}</button>
        <div class="hq-wrap"><button class="campaign-shortcut hq-toggle" id="hq-toggle" aria-expanded="false" title="Notification HQ"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/></svg></button><div class="hq-list" id="hq-list" hidden></div></div>
      </div>
      <div class="map-ctl" style="top:calc(var(--hud-b, 60px) + 6px)">
        <button class="fab" id="f-modes" title="Map modes">🗺</button>
        <button class="fab" id="f-home" title="Go to capital" aria-label="Go to capital"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" aria-hidden="true"><path d="M2 10 12 3l10 7H2zm2 9h16v2H4z" fill="currentColor"/><path d="M6 11v7m4-7v7m4-7v7m4-7v7" stroke-width="2"/><path d="M12 1v2M3 4l2 2m16-2-2 2" stroke-linecap="round"/></svg></button>
        <button class="fab" id="f-military" title="Map military management" aria-expanded="false">＋</button><div id="map-military-box" class="phase7-map-military" hidden></div>
      </div>
      <div class="modes" id="modes" hidden style="top:calc(var(--hud-b, 60px) + 6px)"></div>
      <div class="vignette-host" id="vignette-host" aria-live="polite"></div>
      <nav class="hud-nav" id="nav">
        ${[['realm', 'REALM'], ['military', 'MILITARY'], ['cities', 'CITIES'], ['research', 'TECH'], ['diplomacy', 'DIPLOMACY']]
          .map(([k, l]) => `<button class="nav" data-nav="${k}" aria-pressed="false"><span class="ic">${navIcon(k)}</span>${l}</button>`).join('')}
      </nav>
      <section class="sheet" id="sheet" aria-live="polite"><div class="grab" id="sheet-grab" role="button" aria-label="Drag to resize the panel" tabindex="0"><i></i></div><div class="sheet-h"><h3 id="sheet-title"></h3><button class="x help" id="sheet-help" aria-label="Help for this screen">?</button><button class="x" id="sheet-x" aria-label="Close">✕</button></div><div class="tabs" id="sheet-tabs"></div><div class="sheet-b" id="sheet-b"></div></section>
      <div class="toasts" id="toasts"></div>`;
    this.$ = (id) => root.querySelector('#' + id);
    this.recruitBranch = 'all'; this.recruitScope = 'current'; this.recruitQuery = ''; this.recruitQty = 1;
    this.map = new MapView(this.$('map-host'), { onTap: (tid, cands) => this.onMapTap(tid, cands), onBeforeTap:()=>this.dismissMapOverlays(), onArmyTap: (id, stack) => this.onArmyTap(id, stack), onBattleTap: (id) => this.onBattleTap(id), onShot: (...a) => this.onShot(...a), onZoomChange: (z) => this.syncZoomUi(z), isTargeting:()=>!!this.targeting, onCityOpen:tid=>{if(this.st.territories?.[tid]?.owner!==this.s.playerId||!this.st.cities?.[tid])return;this.onSheetClick({target:{closest:()=>({dataset:{a:'city',t:tid}})}});} });
    this.map.setFxMode?.(this.prefs?.mapFx === false ? 'minimal' : 'full');   // 0.35 map effects
    if (typeof window !== 'undefined') { window.__mapView = this.map; window.__ui = this; } // for the QA harness
    this.bind();
    this.initMapCommand();
    // keep the map buttons clear of the HUD, which wraps to several rows in portrait
    const hud = root.querySelector('.hud-top');
    const place = () => { const r = hud.getBoundingClientRect(); const b = Math.round(r.bottom - root.getBoundingClientRect().top); root.style.setProperty('--hud-b', `${b}px`); const nv = root.querySelector('.hud-nav')?.getBoundingClientRect(); if (nv?.height) root.style.setProperty('--nav-t', `${Math.round(root.getBoundingClientRect().bottom - nv.top)}px`); for (const el of root.querySelectorAll('.map-ctl, .modes, .campaign-shortcuts')) el.style.top = `${b + 8}px`; };
    this._placeHud = place;
    if (typeof ResizeObserver !== 'undefined') { this._hudObserver = new ResizeObserver(place); this._hudObserver.observe(hud); }
    window.addEventListener('resize', place);
    this.unsub = session.onChange((kind, data) => this.onSession(kind, data));
    this.refresh();
    if (this.st.campaignRetired && this.st.retirementRecord) { this.setPlay(0); this.showRetirementFinale(this.st.retirementRecord); }
    this.lastEra = this.player().eraId; this.map.basicCounters = !!this.prefs.basicCounters; this.map.tiltOn = this.prefs.tilt !== false; this.applyAccess();
    // Save whenever the app leaves the screen (Back, Home, app switcher, phone call), so closing loses nothing —
    // not even orders queued this turn.
    this._saveOnHide = (e) => {
      if (e?.type === 'pagehide' || document.hidden) {
        // During turn resolution GameCore still exposes the last committed snapshot and its
        // unchanged player queue. Saving that pair is safe and is preferable to skipping
        // recovery when Android backgrounds the app mid-turn.
        if (!this._recoverySavePromise) {
          this._recoverySavePromise = Promise.resolve(this.saveRepository?.saveRecovery(this.s))
            .catch(error => console.warn('Recovery save on hide failed', error))
            .finally(() => { this._recoverySavePromise = null; });
        }
      }
    };
    document.addEventListener('visibilitychange', this._saveOnHide);
    window.addEventListener('pagehide', this._saveOnHide);
    const cap = this.player().capitalId; if (cap) this.map.flyTo(cap, 5);
    this.advisor=new NationalAdvisor(this);
  }
  destroy() { this.advisor?.destroy(); this._hudObserver?.disconnect(); window.removeEventListener('resize', this._placeHud); if (window.__ui === this) delete window.__ui; if (window.__mapView === this.map) delete window.__mapView; document.removeEventListener('visibilitychange', this._saveOnHide); window.removeEventListener('pagehide', this._saveOnHide); this.unsub?.(); this.playing = 0; clearTimeout(this.timer); stopShots(); this.map?.destroy(); this.root.innerHTML = ''; }
  /** Build 4.1: Android hardware Back button & Escape handler inside active campaign. */
  handleBack() {
    const modals = this.root.querySelectorAll('.modal');
    if (modals.length) {
      const top = modals[modals.length - 1];
      this.dismissModalOutside(top);
      return true;
    }
    const chooser=this.root.querySelector('.chooser');if(chooser){chooser.remove();return true;}
    if (this.root.querySelector('.campaign-menu-flyout')) { this.closeCampaignMenu(); return true; }
    if (this.root.querySelector('.tpop-bg')) { this.closeTechPop(); return true; }
    if (this.targeting) { this.cancelTargeting(); return true; }
    if(this.mapCommand&&!this.panel){this.clearMapCommand();this.map.selectedArmy=null;this.map.selected=null;this.map.invalidate();return true;}
    if (this.panel) { this.closeSheet(); return true; }
    this.gameMenu();
    return true;
  }
  syncZoomUi(z) {
    const sl = this.$('f-zoom-slider'), lbl = this.$('f-zoom-lbl');
    if (sl) { const t = Math.max(0, Math.min(1, Math.log(Math.max(1, z)) / Math.log(32))); sl.value = String(Math.round(t * 100)); }
    if (lbl) lbl.textContent = z < 2.2 ? 'ATL' : z < 4.0 ? 'REG' : z < 6.8 ? 'FRT' : 'CTY';
  }
  /** Build 4.0: Non-blocking animated Mini-Event Vignette ribbon for major national milestones. */
  showMiniVignette({ icon = '★', art = null, kicker = 'DISPATCH', title = '', sub = '', tone = 'gold' }) {
    const host = this.$('vignette-host'); if (!host || !title) return;
    const card = document.createElement('div');
    card.className = `mini-vig tone-${tone}`;
    card.innerHTML = `${art ? `<img class="mv-art" src="${art}" onerror="this.style.display='none'" alt="">` : `<span class="mv-ic">${icon}</span>`}<div class="mv-body"><em>${esc(kicker)}</em><b>${esc(title)}</b>${sub ? `<span>${esc(sub)}</span>` : ''}</div>`;
    card.onclick = () => card.remove();
    host.append(card);
    while (host.children.length > 2) host.firstChild.remove();
    setTimeout(() => { card.classList.add('out'); setTimeout(() => card.remove(), 260); }, 4200);
  }
  get st() { return this.s.state; }
  player() { return this.st.civilizations[this.s.playerId]; }

  /* ---------- wiring ---------- */
  bind() {
    // A backdrop tap is a dismissal, never a confirmation or a click on the map beneath.
    this.root.addEventListener('click',e=>{
      const target=e.target;
      if(target.classList?.contains('modal')){e.preventDefault();e.stopPropagation();this.dismissModalOutside(target);return;}
      if(target.closest('.modal,.tpop-bg,#map-host'))return;
      const chooser=this.root.querySelector('.chooser');
      if(chooser&&!chooser.contains(target)){chooser.remove();e.preventDefault();e.stopPropagation();return;}
      const menu=this.root.querySelector('.campaign-menu-flyout');
      if(menu&&!menu.contains(target)&&!target.closest('#campaign-menu')){this.closeCampaignMenu();e.preventDefault();e.stopPropagation();}
    },true);
    this.root.addEventListener('click', e => {
      const help = e.target.closest('[data-option-details]');
      if (!help) return;
      e.stopPropagation();
      this.modal(help.dataset.optionLabel, '', `<p class="note">${esc(help.dataset.optionDetails)}</p>`, [['CLOSE', null]], { informational: true, returnFocus: help });
    }, true);
    this.root.addEventListener('pointerdown', e => { const b = e.target.closest('button, .act, .tc, [data-nav], [data-tab], [data-mode]'); if (b && !b.disabled) this.playCue('click'); }, { passive: true });
    this.$('nav').addEventListener('click', e => { const b = e.target.closest('[data-nav]'); if (!b) return; const k = b.dataset.nav; delete this.tab[k]; if (k === 'diplomacy') this.selCiv = null; if(k==='cities')this.expandedCities?.clear(); if(k==='research'){this.closeTechPop();this.selTech=null;} this.openPanel(k); this.$('sheet-b').scrollTop=0; const tree=this.$('sheet-b').querySelector('[data-scroll="tree"]');if(tree){tree.scrollLeft=0;tree.scrollTop=0;}  });
    this.$('campaign-menu').addEventListener('click', () => this.gameMenu());
    this.$('campaign-news').addEventListener('click', () => { this.closeCampaignMenu(); this.panel==='news'?this.closeSheet():this.openPanel('news'); });
    this.$('hq-toggle').addEventListener('click', () => { const list=this.$('hq-list'); list.hidden=!list.hidden; this.$('hq-toggle').setAttribute('aria-expanded',String(!list.hidden)); });
    this.$('hq-list').addEventListener('click', e => { const item=e.target.closest('[data-hq]'); if(!item)return; this.$('hq-list').hidden=true; this.$('hq-toggle').setAttribute('aria-expanded','false'); if(item.dataset.hq==='diplomacy'){this.selCiv=null;this.tab.diplomacy='offers';} this.openPanel(item.dataset.hq); });
    this.$('sheet-x').addEventListener('click', () => this.closeSheet());
    this.bindSheetDrag();
    this.$('sheet-b').addEventListener('toggle', e => { const d = e.target; if (d.dataset?.br) (this.brOpen = this.brOpen || {})[d.dataset.br] = d.open; }, true);
    this.$('sheet-help').addEventListener('click', () => {
      if(this.panel==='realm'&&['people','council','faith'].includes(this.tab.realm)){this.openStatecraftHelp(this.tab.realm);return;}
      const army=this.st.armies?.[this.selArmy],tabs={...this.tab};
      if(this.panel==='territory'&&this.st.territories?.[this.selTerr]?.owner!==this.s.playerId)tabs.territory='info';
      const help=pageHelpFor(this.panel,tabs,{cityPage:this.$('sheet-b').querySelector('[data-city-help-page]')?.dataset.cityHelpPage,
        selectedNation:!!this.selCiv,foreign:!!army&&army.owner!==this.s.playerId,
        domain:army&&isFleet(army)?'fleet':army&&isAirGroup(army)?'air':'land'});
      if(!help){this.toast('No help is available for this screen.',true);return;}
      this.modal(help.title.toUpperCase()+' · HELP','', '<p>'+esc(help.text)+'</p>',[['CLOSE',null]],{informational:true,returnFocus:this.$('sheet-help')});
    });
    this.$('hud-flag')?.addEventListener('click', () => { this.tab.realm = 'overview'; this.panel === 'realm' ? this.closeSheet() : this.openPanel('realm'); });
    this.root.querySelector('.resbar').addEventListener('click', e => { const open=e.target.closest('[data-res-group]'),pick=e.target.closest('[data-res-pick]');if(open){this.resourceOpen=this.resourceOpen===open.dataset.resGroup?null:open.dataset.resGroup;this.renderHud();return;}if(pick){this.resourceChoice[pick.dataset.group]=pick.dataset.resPick;if(pick.dataset.group==='advanced')this.resourceChoice.picked=true;this.resourceOpen=null;this.renderHud();this.openResourceDetails(pick.dataset.resPick);return;}const c=e.target.closest('[data-help]');if(c)this.openResourceDetails(c.dataset.help); });
    this.$('t-fast3').addEventListener('click', () => this.setPlay(this.playing === 2 ? 0 : 2));
    this.$('t-pause').addEventListener('click', () => this.setPlay(0));
    this.$('t-play').addEventListener('click', () => { this.setPlay(0); this.playCue('turn'); this.reviewThenEnd(); });
    this.$('t-fast').addEventListener('click', () => this.setPlay(this.playing === 1 ? 0 : 1));
    this.$('f-home').addEventListener('click', () => { const c = this.player().capitalId; if (c) this.map.animateTo(c, 6); });
    this.$('f-military').addEventListener('click',()=>{const box=this.$('map-military-box');box.hidden=!box.hidden;this.$('f-military').setAttribute('aria-expanded',String(!box.hidden));this.renderMapMilitary();});
    this.$('map-military-box').addEventListener('click',e=>{
      const b=e.target.closest('[data-quick-domain]');if(b){this.quickDomain=this.quickDomain===b.dataset.quickDomain?null:b.dataset.quickDomain;this.renderMapMilitary();return;}
      const a=e.target.closest('[data-quick-open]');if(a){this.tab.military=a.dataset.quickOpen;this.$('map-military-box').hidden=true;this.$('f-military').setAttribute('aria-expanded','false');this.openPanel('military');return;}
      const action=e.target.closest('[data-a]');if(action){this.$('map-military-box').hidden=true;this.$('f-military').setAttribute('aria-expanded','false');this.onSheetClick(e);}
    });
    const modes = this.$('modes');
    modes.innerHTML = ['political', 'terrain', 'population', 'culture', 'military', 'trade', 'supply', 'faith', 'resources'].map(m => `<button data-mode="${m}" aria-pressed="${m === 'political'}">${m.toUpperCase()}</button>`).join('');
    this.$('f-modes').addEventListener('click', () => { modes.hidden = !modes.hidden; });
    modes.addEventListener('click', e => { const b = e.target.closest('[data-mode]'); if (!b) return; this.map.setMode(b.dataset.mode); this.legend(b.dataset.mode); modes.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(x === b))); modes.hidden = true; });
    this.$('sheet-b').addEventListener('toggle', e => {
      const group = e.target.dataset.historyGroup;
      if (group === undefined || !e.target.open) return;
      const paper = e.target.querySelector('.paper');
      if (!paper.childElementCount) paper.innerHTML = this.historyRows(this.historyGroups?.get(Number(group)) || []);
    }, true);
    this.$('sheet-b').addEventListener('click', e => this.onSheetClick(e));
    this.$('sheet-b').addEventListener('keydown',e=>{if(e.target.matches('[data-a="expand-city"]')&&['Enter',' '].includes(e.key)){e.preventDefault();this.onSheetClick(e);}});
    this.$('sheet-b').addEventListener('input', e => {
      if (e.target && e.target.id === 'rec-search') {
        const pos = e.target.selectionStart;
        this.recruitQuery = e.target.value;
        this.rerenderCity?.();
        const inp = this.$('rec-search');
        if (inp) { inp.focus(); inp.setSelectionRange(pos, pos); }
      } else if (e.target?.matches('[data-rec-qty]')) {
        this.updateRecruitQuantity(e.target);
      } else if (e.target && e.target.id === 'rec-qty-sl') {
        this.recruitQty = Math.max(1, Math.min(20, Number(e.target.value) || 1));
        const lbl = this.$('sheet-b').querySelector('#rec-qty-val');
        if (lbl) lbl.textContent = `×${this.recruitQty}`;
        const cardsEl = this.$('sheet-b').querySelector('#rec-cards');
        if (cardsEl && this.cityView) cardsEl.innerHTML = this.vRecruitCardsHtml(this.cityView);
        else this.rerenderCity?.();
      } else if (e.target && e.target.id === 'gift-gold-sl') {
        const amt = Math.max(10, Number(e.target.value) || 25);
        const estOp = Math.min(18, Math.max(1, Math.round(amt / 15)));
        const lbl = this.$('sheet-b').querySelector('#gift-gold-val');
        if (lbl) lbl.textContent = `🪙${amt} (+${estOp} op)`;
        const btn = this.$('sheet-b').querySelector('#gift-gold-btn');
        if (btn) { const o = JSON.parse(btn.dataset.o); o.amount = amt; btn.dataset.o = JSON.stringify(o); btn.innerHTML = `${dipIcon('gift')} SEND ${amt}g`; }
      } else if (e.target && e.target.id === 'garr-keep-sl') {
        const pct = Number(e.target.value) || 0;
        this.garrisonKeepPct = pct;
        const lbl = this.$('sheet-b').querySelector('#garr-keep-val');
        if (lbl) lbl.textContent = pct === 0 ? 'All march' : `Keep ${pct}% on walls`;
      }
    });
    this.$('sheet-b').addEventListener('change', e => this.onSheetChange(e));
    this.$('sheet-tabs').addEventListener('click', e => {
      const b = e.target.closest('[data-tab]'); if (!b) return;
      if (this.panel === 'realm') this.tab.realm = b.dataset.tab === 'state' ? 'council' : b.dataset.tab;
      else { this.tab[this.panel] = b.dataset.tab; if(this.panel==='diplomacy') this.selCiv=null; }
      this.renderSheet();
    });
  }
  onSession(kind, data) {
    if (kind === 'orders') { if (data && data.accepted === false) this.toast(data.reason, true); this.refresh(); }
    if (kind === 'turn') { this.newsIssueTurn = null; this.refresh(); this.advisor?.onTurn(); }
    if (kind === 'immediate') this.refresh();
    if (kind === 'error') this.toast(`Turn could not be resolved: ${data.reason}`, true);
  }
  refresh() {
    const snap = this.s.snapshot;
    if(this.phase104LastState&&snap.state.turn!==this.phase104LastState.turn)this.phase104PreviousState=this.phase104LastState;
    this.phase104LastState=snap.state;
    this.map.setState(snap.state, snap.pendingOrders);
    this.map.setIntelligence(this.s.updateIntelligence());
    refreshFronts(this);
    this.renderMapCommand?.();
    this.syncMusic();
    this.renderHud();
    this.checkAmbitions();
    this.advisor?.refresh();
    if (this.panel === 'cityview') this.rerenderCity?.(); else if (this.panel) this.renderSheet();
  }

  /* ---------- HUD ---------- */
  renderHud() {
    const st = this.st, pid = this.s.playerId, r = st.resources[pid];
    const y = realmYield(st, pid), pace = civPace(st, this.s.playerId);
    const d = { food: (y.food - y.foodUse - y.upkeepFood) * pace, wood: y.wood * pace, stone: y.stone * pace, gold: (y.gold - y.upkeepGold) * pace, influence: y.influence * pace, manpower: y.manpower * pace };
    this.root.dataset.era = this.player().eraId;
    if(this.phase101NavEra!==this.player().eraId){this.phase101NavEra=this.player().eraId;this.$('nav').querySelectorAll('[data-nav]').forEach(b=>{const icon=b.querySelector('.ic'),src=bottomNavEmblem(b.dataset.nav,this.phase101NavEra);if(icon&&src){const img=document.createElement('img');img.className='phase104-nav-emblem';img.alt='';img.src=src;icon.replaceChildren(img);}});}
    this.renderPhase102Header();
    const hf = this.$('hud-flag'); if (hf) hf.innerHTML = flagSvg(this.player(), 'md');
    const si=strategicIncome(st,pid); const advanced=STRATEGIC.filter(x=>si.revealed.includes(x.id)).map(x=>x.id);
    this.resourceChoice ||= {common:'food'};
    // the header follows the age: the newest resource the nation actually holds, until the player picks one
    if(!this.resourceChoice.picked)this.resourceChoice.advanced=[...advanced].reverse().find(k=>(r[k]??0)>=1||(si.income?.[k]??0)>0)||advanced.at(-1);
    const resourceMark=(k,fallback)=>{const src=phase102Resource(k);return src?'<img src="'+src+'" alt="" style="width:1.35em;height:1.35em;object-fit:contain;vertical-align:middle">':fallback;};
    const chip=(k)=>'<button class="chip phase7-res-chip" data-help="'+k+'" title="'+esc(RESOURCE_LABELS[k]||STRATEGIC.find(x=>x.id===k)?.name||k)+'">'+'<span class="phase101-res-mark">'+resourceMark(k,ICON[k]||STRATEGIC.find(x=>x.id===k)?.icon||'◆')+'</span><b>'+fmt(r[k]??0)+(k==='manpower'?'k':'')+'</b><small>'+esc(RESOURCE_LABELS[k]||STRATEGIC.find(x=>x.id===k)?.name||k)+'</small></button>';
    const group=(name,keys)=>{let k=this.resourceChoice[name];if(!keys.includes(k))k=keys[0];this.resourceChoice[name]=k;if(!k)return '';return '<div class="phase7-res-group">'+chip(k)+'<button class="phase7-res-open" data-res-group="'+name+'" aria-label="Choose '+name+' resource" aria-expanded="'+(this.resourceOpen===name)+'">▾</button>'+(this.resourceOpen===name?'<div class="phase7-res-menu">'+keys.map(x=>'<button data-res-pick="'+x+'" data-group="'+name+'">'+resourceMark(x,ICON[x]||STRATEGIC.find(t=>t.id===x)?.icon||'◆')+' '+esc(RESOURCE_LABELS[x]||STRATEGIC.find(t=>t.id===x)?.name||x)+' '+fmt(r[x]??0)+'</button>').join('')+'</div>':'')+'</div>';};
    this.$('res').innerHTML=chip('gold')+group('common',['food','wood','stone'])+group('advanced',advanced)+chip('manpower')+chip('influence');
    const era = ERA_BY_ID[st.calendar.eraId];
    this.renderNotificationHQ(); this.renderMapMilitary();
    const D = st.doomsday; const doom = D ? `<button class="doom-pill ${D.clock >= 75 ? 'hot' : D.clock >= 50 ? 'warm' : ''}" data-doom title="The Doomsday Clock">◷ ${minutesToMidnight(D.clock)} MIN</button>` : '';
    this.$('date').innerHTML = `<b>${yearLabel(st.calendar)}</b><span>${era.name.toUpperCase().replace(/ ERA( & WORLD WARS)?$/, m => `<i class="date-era">${m.replace('&', '&amp;')}</i>`)} · TURN ${st.turn} · ${turnSpanLabel(st.calendar) || (calendarYears(st.calendar.worldEra ?? era.id) + 'Y')}</span>${doom}`;
    const db = this.$('date').querySelector('[data-doom]'); if (db) db.onclick = () => { this.tab.realm = 'doomsday'; this.openPanel('realm'); };
    if (st.victoryStatus.outcome === 'extinction' && !this.defeatShown) { this.defeatShown = true; this.setPlay(0); this.modal('MIDNIGHT', yearLabel(st.calendar), `<p class="note">The Doomsday Clock struck midnight. The Extinction Event swept the Earth, and ${esc(this.player().displayName)} had no colony beyond it. Its story ends here — with everyone else's.</p><p class="note">Legacy score: <b>${this.player().score}</b></p>`, [['MAIN MENU', () => this.onExitToMenu()]]); }
    if (D?.exodus && this.exodusShown !== D.exodus) { this.exodusShown = D.exodus; this.setPlay(0); this.modal('THE EXODUS', yearLabel(st.calendar), `<div class="modal-banner"><img onerror="this.style.display='none'" src="${eraBannerArt('future')}" alt=""></div><p class="note">Midnight came. The Earth burned. But your colonies beyond it endured, and ${esc(this.player().displayName)} lives on — among the ruins at home and among the stars.</p><p class="note">The few survivors rebuild. The game continues.</p>`, [['CONTINUE', null]]); }
    this.root.querySelectorAll('[data-nav]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.nav === this.panel)));
    this.$('campaign-news')?.setAttribute('aria-pressed',String(this.panel==='news'));

    if (st.victoryStatus.outcome === 'defeat' && !this.defeatShown) { this.defeatShown = true; this.setPlay(0); this.modal('YOUR NATION HAS FALLEN', yearLabel(st.calendar), `<div class="modal-banner defeat-banner" role="img" aria-label="The fall of a realm"><span aria-hidden="true">⚔</span></div><p class="note">${esc(this.player().displayName)} has lost its last territory. Its story ends here.</p><p class="note">Legacy score: <b>${this.player().score}</b></p>`, [['MAIN MENU', () => this.onExitToMenu()]]); }
  }
  setPlay(speed) {
    if (this.st?.campaignRetired && speed) speed = 0;
    this.playing = speed; clearTimeout(this.timer);
    this.$('t-pause').setAttribute('aria-pressed', String(!speed));
    this.$('t-play').setAttribute('aria-pressed', 'false');
    this.$('t-fast').setAttribute('aria-pressed', String(speed === 1));
    this.$('t-fast3').setAttribute('aria-pressed', String(speed === 2));
    this.$('t-play').setAttribute('aria-busy', String(!!this.busy));
    if (speed) this.schedule();
  }
  schedule() { clearTimeout(this.timer); if (this.st?.campaignRetired) { this.setPlay(0); return; } if (!this.playing) return; this.timer = setTimeout(async () => { if (!this.playing) return; if (!this.targeting && !document.querySelector('#game .modal')) { const pid = this.s.playerId; const manualBattle = Object.values(this.st?.activeEngagements || {}).some(e => [...(e.attackerArmyIds || []), ...(e.defenderArmyIds || [])].some(id => this.st.armies?.[id]?.owner === pid && engagementControlOf(this.st,this.st.armies[id]) === 'command')); if (manualBattle) { this.setPlay(0); this.reviewThenEnd(); } else await this.endTurn(true); } this.schedule(); }, [0, 2500, 1000][this.playing]); }
  nearestManualEngagement() {
    const pid = this.s.playerId, cam = this.map?.cam || { x: 0, y: 0 };
    const list = Object.values(this.st?.activeEngagements || {}).filter(e =>
      [...(e.attackerArmyIds || []), ...(e.defenderArmyIds || [])].some(id => this.st.armies?.[id]?.owner === pid && engagementControlOf(this.st,this.st.armies[id]) === 'command')
    );
    return list.sort((a, b) => {
      const A = terr(a.territoryId), B = terr(b.territoryId);
      return Math.hypot((A?.lx ?? 0) - cam.x, (A?.ly ?? 0) - cam.y) - Math.hypot((B?.lx ?? 0) - cam.x, (B?.ly ?? 0) - cam.y);
    })[0] || null;
  }
  jumpToNearestEngagement() {
    const engagement = this.nearestManualEngagement();
    if (!engagement) { this.openPanel('military'); return; }
    this.openPanel('military');
    this.map.animateTo(engagement.territoryId, 6);
  }
  /** What deserves a look before the turn ends. Critical items stop the player once with a compact warning; the rest only ride along. */
  renderMapMilitary() {
    const box=this.$('map-military-box');if(!box||box.hidden)return;
    const st=this.st,pid=this.s.playerId,armies=Object.values(st.armies||{}).filter(a=>a.owner===pid);
    const fleet=armies.filter(isFleet),land=armies.filter(a=>!isFleet(a)&&!isAirGroup(a));
    const air=armies.filter(a=>Object.keys(a.units||{}).some(u=>UNIT_BY_ID[u]?.air));
    const cityAir=Object.values(st.cities||{}).filter(c=>st.territories[c.territoryId]?.owner===pid).reduce((n,c)=>n+Object.entries(c.garrison||{}).filter(([u])=>UNIT_BY_ID[u]?.air).reduce((a,[,v])=>a+v,0),0);
    const domains=[['army','Army',land],...(knows(st,pid,'sailing')||fleet.length?[['fleet','Navy',fleet]]:[]),...(knows(st,pid,'aviation')||air.length||cityAir?[['air','Air',air]]:[])];
    if(!domains.some(d=>d[0]===this.quickDomain))this.quickDomain=null;
    const airCount=cityAir+air.reduce((n,a)=>n+Object.entries(a.units||{}).filter(([u])=>UNIT_BY_ID[u]?.air).reduce((z,[,v])=>z+v,0),0);
    box.innerHTML=domains.map(([id,label,units])=>{
      const open=this.quickDomain===id;
      return '<button data-quick-domain="'+id+'" aria-expanded="'+open+'">'+label+' <b>'+(id==='air'?airCount:units.length)+' '+(open?'▴':'▾')+'</b></button>'+(open?'<div class="phase7-quick-units">'+units.map(a=>'<button class="phase102-quick-row" data-a="army-view" data-id="'+esc(a.id)+'"><b>'+esc(a.name)+'</b><small>'+esc(st.greatPeople?.[a.generalId]?.name||'No commander')+' · '+(isFleet(a)?unitCount(a.units)+' ships':isAirGroup(a)?Object.entries(a.units).reduce((n,[u,v])=>n+aircraftPerWing(UNIT_BY_ID[u])*v,0)+' aircraft':compactMen(menOf(a.units,a.hp))+' troops')+' · Morale '+Math.round(a.morale??70)+'%</small></button>').join('')+(!units.length?'<small>'+(id==='air'?'Aircraft may be stationed in cities.':'No deployed units.')+'</small>':'')+'</div>':'');
    }).join('');
  }
  renderNotificationHQ() {
    const st=this.st,pid=this.s.playerId,civ=this.player(),pending=this.s.pending;
    const armies=Object.values(st.armies||{}).filter(a=>a.owner===pid);
    const knownFoes=Object.values(st.armies||{}).filter(a=>a.owner!==pid&&this.map.isVisible(a.territoryId)&&atWar(st,pid,a.owner));
    const cities=Object.values(st.cities||{}).filter(c=>st.territories[c.territoryId]?.owner===pid&&!c.ruins);
    const R=st.research[pid]||{},known=new Set(R.known||[]);
    const availableLaw=Object.values(lawsByCategory()).flat().some(l=>!(st.lawsAndDecisions?.[pid]?.laws||[]).includes(l.id)&&this.probe({type:'toggle_law',lawId:l.id,on:true})===true);
    const availableDecision=Object.values(decisionsByCategory()).flat().some(d=>this.probe({type:'decision',decisionId:d.id})===true);
    const statuses=[
      ['realm','Realm',availableLaw||availableDecision||Object.values(civ.shortages||{}).some(Boolean)||nationStability(st,pid)<40],
      ['military','Military',armies.some(a=>(a.morale??70)<45||armyHealthPct(a)<70||!isArmyInSupply(st,a)||Object.keys(a.units||{}).some(u=>upgradeTarget(st,pid,u))||this.probe({type:'rearm_army',armyId:a.id})===true||knownFoes.some(f=>f.territoryId===a.territoryId||(terr(a.territoryId)?.adj||[]).includes(f.territoryId)))],
      ['cities','Cities',cities.some(c=>c.siege||c.damage>0||(!(st.production[c.territoryId]?.queue?.length)&&!pending.some(o=>o.territoryId===c.territoryId&&['build','recruit','upgrade_city'].includes(o.type))))],
      ['research','Tech',!R.current&&!pending.some(o=>o.type==='research')&&TECHS.some(t=>!t.repeatable&&!t.locked&&!known.has(t.id)&&t.requires.every(k=>known.has(k))&&techEraAvailable(st,pid,t.id)&&!breakthroughShortfall(st,pid,t.id))],
      ['diplomacy','Diplomacy',!!civ.offers?.length]
    ];
    const emergency = {
      realm: nationStability(st,pid)<25 || Object.values(st.territories).some(t=>t.owner===pid&&t.revolt),
      military: armies.some(a=>(a.morale??70)<25||armyHealthPct(a)<35||knownFoes.some(f=>f.territoryId===a.territoryId)) || !!this.nearestManualEngagement(),
      cities: cities.some(c=>c.siege&&c.siege.by!==pid)
    };
    const levels=statuses.map(([key,label,needs])=>[key,label,emergency[key]?2:needs?1:0]);
    const urgency=Math.max(0,...levels.map(x=>x[2])),button=this.$('hq-toggle'), labels=['Ready','Needs attention','Emergency'];
    this.hqUrgency=urgency; button.classList.toggle('attention',urgency===1);button.classList.toggle('emergency',urgency===2);
    button.setAttribute('aria-label','Notification HQ: '+labels[urgency]);button.title='Notification HQ: '+labels[urgency];
    this.$('hq-list').dataset.era=civ.eraId;this.$('hq-list').innerHTML='<header class="phase102-hq-head"><img src="'+phase102Banner('notification',civ.eraId)+'" alt=""><b>Nation briefing</b><small>'+esc(labels[urgency])+'</small></header>'+levels.map(([key,label,level])=>'<button data-hq="'+key+'"><span class="hq-light'+(level===2?' emergency':level===1?' attention':'')+'" aria-label="'+labels[level]+'"></span><img class="phase102-mini-emblem" src="'+phase102Emblem(key,civ.eraId)+'" alt="">'+label+'</button>').join('');
  }
  turnReview() {
    const st = this.st, pid = this.s.playerId, crit = [], info = [];
    const civ = st.civilizations[pid], R = st.research[pid] ?? {}, known = new Set(R.known ?? []);
    const queued = this.s.pending.some(o => o.type === 'research') || R.current;
    if (!queued && TECHS.some(t => !t.repeatable && !t.locked && !known.has(t.id) && t.requires.every(r => known.has(r)) && techEraAvailable(st,pid,t.id) && !breakthroughShortfall(st,pid,t.id))) info.push({ text: 'Research is idle.', go: 'research' });
    const mine = (id) => st.territories[id]?.owner === pid;
    const capital = civ.capitalId && mine(civ.capitalId) ? civ.capitalId : null;
    const manualEngagements = Object.values(st.activeEngagements || {}).filter(e => [...(e.attackerArmyIds || []), ...(e.defenderArmyIds || [])].some(id => st.armies?.[id]?.owner === pid && engagementControlOf(st,st.armies[id]) === 'command'));
    if (manualEngagements.length) crit.push({ text: manualEngagements.length + ' active battle' + (manualEngagements.length === 1 ? ' needs' : 's need') + ' your attention.', go: 'military', kind: 'combat' });
    const foes = Object.values(st.armies).filter(a => a.owner !== pid && !isFleet(a) && !isAirGroup(a) && this.map.isVisible(a.territoryId) && atWar(st, pid, a.owner));
    if (capital && foes.some(a => a.territoryId === capital || (terr(capital).adj.includes(a.territoryId)))) crit.push({ text: `An enemy army is at the gates of ${terr(capital).name}.`, go: 'military' });
    const besieged=Object.values(st.cities).filter(c=>mine(c.territoryId)&&c.siege&&c.siege.by!==pid&&c.territoryId!==this.siegeMode?.tid);
    if(besieged.length)crit.push({text:besieged.length===1?`${besieged[0].name} is under siege.`:`${besieged.length} cities are under siege: ${besieged.slice(0,3).map(c=>c.name).join(', ')}${besieged.length>3?' and others':''}.`,go:'cities',siege:besieged[0].territoryId});
    if(nationStability(st,pid)<25)crit.push({text:'Critical national instability. Review the causes in Realm.',go:'realm'});
    if((st.resources?.[pid]?.food??1)<=0)crit.push({text:'Food reserves exhausted. Review the Ledger.',go:'realm'});
    const building = new Set(this.s.pending.filter(o => o.type === 'build' || o.type === 'recruit').map(o => o.territoryId));
    const idle = Object.values(st.cities).filter(c => mine(c.territoryId) && !c.ruins && !(st.production[c.territoryId]?.queue?.length) && !building.has(c.territoryId));
    if (idle.length) info.push({ text: `${idle.length} ${idle.length === 1 ? 'city has' : 'cities have'} nothing in production.`, go: 'cities' });
    return { crit, info };
  }
  reviewThenEnd() {
    if (this.busy) return;
    let r; try { r = this.turnReview(); } catch (e) { r = { crit: [], info: [] }; }
    if (!r.crit.length || (this.prefs.turnWarnings === false && !r.crit.some(x => x.kind === 'combat'))) return this.endTurn();
    const li = (x) => `<li>${esc(x.text)}</li>`;
    const combat = r.crit.find(x => x.kind === 'combat');
    this.modal('BEFORE YOU END THE TURN', '', `<ul>${r.crit.map(li).join('')}</ul>${r.info.length ? `<p class="note">${r.info.map(x => esc(x.text)).join(' ')}</p>` : ''}`,
      [[combat ? 'JUMP TO NEAREST BATTLE' : 'REVIEW', () => { this.siegeMode?.close(); if (combat) this.jumpToNearestEngagement(); else if (r.crit[0].siege) this.openSiegeDeck(r.crit[0].siege); else this.openPanel(r.crit[0].go); }], ['END TURN ANYWAY', () => this.endTurn()]],{backdropCancel:true});
  }
  async endTurn(auto = false) {
    if (this.st?.campaignRetired) { this.setPlay(0); this.toast('This campaign has been retired.'); return; }
    if (this.busy) return; this.busy = true;
    const btn = this.$('t-play'); btn.disabled = true; btn.setAttribute('aria-busy','true');
    let r = null;
    const pid=this.s.playerId, warsBefore=new Set(Object.entries(this.st.diplomacy||{}).filter(([k,v])=>k.split('|').includes(pid)&&v.status==='war').map(([k])=>k));
    try {
      this.cancelTargeting();
      await new Promise(res => setTimeout(res, 20));
      r = await this.s.endTurn();
    } catch (err) {
      console.error('End turn failed', err);
      this.toast('The turn could not be completed. Your last autosave is safe.', true);
    } finally {
      btn.disabled = false; btn.setAttribute('aria-busy','false'); this.busy = false;
    }
    if (!r?.advanced) return;
    this.siegeMode?.afterTurn();
    const newWar=Object.entries(this.st.diplomacy||{}).some(([k,v])=>k.split('|').includes(pid)&&v.status==='war'&&!warsBefore.has(k));
    if(auto&&newWar){this.setPlay(0);auto=false;}
    try { await this.afterTurn(r, auto); } catch (err) { console.error('Post-turn presentation failed', err); }
  }
  /** Everything shown after a turn resolves, one step at a time: turn report → new age → wonder → victory → battles → event. */
  async afterTurn(r, auto) {
    const era = this.player().eraId;
    const newAge = this.lastEra && era !== this.lastEra ? era : null;
    this.lastEra = era;
    try {
      await this.saveRepository.saveAutosave(this.s);
      if (newAge) await this.saveRepository.saveMilestone(this.s, newAge);
    } catch (e) { this.toast('Autosave failed — your previous saves are preserved. Check available device storage.', true); }
    const rep = r.report || {};
    for (const x of rep.rejected || []) this.toast(`Order not carried out: ${x.reason}`, true);
    const heads = rep.headlines || [];
    const pid = this.s.playerId;
    const doneW = (this.st.wonders?.completedThisTurn || []).find(x => x.owner === pid);
    const pendEv = this.st.histEvents?.pending?.[pid] || null;
    const reports = this.st.battleReports || [];
    const allPending = [...(this.st.pendingBattleReports || [])];
    const reportById = new Map(reports.map(report => [report.id, report]));
    // Only queue reports the player is currently allowed to inspect. An inaccessible
    // foreign report must not remain pending forever after the modal correctly denies it.
    const pendBats = allPending.filter(id => {
      const report = reportById.get(id);
      return !!report && this.canViewBattleReport(report);
    });
    const urgentNews=(this.st.newsLog||[]).some(n=>n.turn===this.st.turn&&(n.civIds||[]).includes(pid)&&URGENT_NEWS.test([n.kind,n.type,n.title,n.text].join(' ')));
    if(auto&&(newAge||pendEv||doneW||pendBats.length||urgentNews||this.hqUrgency===2||this.player().offers?.length||this.st.victoryRecord||urgentAutomationRequests(this.st,pid).length)){this.setPlay(0);auto=false;}
    // Trimmed, inaccessible, and auto-play reports are cleared so the notification queue stays bounded.
    const clearIds = auto ? allPending : allPending.filter(id => !pendBats.includes(id));
    if (clearIds.length) this.s.commitImmediate(d => { d.pendingBattleReports = (d.pendingBattleReports || []).filter(x => !clearIds.includes(x)); });
    const showBattles = (idx = 0) => {
      if (idx >= pendBats.length) {
        if (pendEv && !auto) this.showHistoricalEvent(pendEv);
        else if (pendEv && auto) this.toast(`Historical Event awaiting decision: ${pendEv.title}`);
        return;
      }
      const bid = pendBats[idx];
      const br = reports.find(x => x.id === bid);
      const battleEra = br?.eraId || this.player()?.eraId || 'ancient';
      if (br?.territoryId) this.map.triggerEffect(br.naval ? 'naval' : 'clash', br.territoryId);
      if (idx === 0 && auto) this.playCue('battle', battleEra, br);
      if (auto) {
        if (br) this.toast(`${br.name}: ${br.winnerId === pid ? br.winRankLabel : br.loseRankLabel}`);
        showBattles(idx + 1);
      } else {
        this.showBattleReport(bid, () => showBattles(idx + 1));
      }
    };
    const afterVictory = () => {
      // The simulation records the first victory for any nation (sim/victory.js applyVictoryCheck).
      const rec = this.st.victoryRecord;
      if (rec && !this.st.victoryClaimed) {
        this.s.commitImmediate(draft => { draft.victoryClaimed = rec.pathId; });
        if (rec.civId === pid) {
          const vp = evaluateVictoryProgress(this.st, pid);
          vp.achieved = vp.paths.find(p => p.id === rec.pathId) || vp.achieved;
          this.showVictoryFinale(vp);
        } else this.showRivalVictory(rec);
        return;
      }
      showBattles(0);
    };
    const afterWonder = () => {
      if (doneW && WONDER_BY_ID[doneW.id] && !auto) {
        const w = WONDER_BY_ID[doneW.id];
        this.playCue('triumph');
        this.showCinematic({ video: 'src/assets/cinematics/wonder_built.mp4', art: wonderArt(w), kicker: 'WORLD WONDER COMPLETED', title: w.name, quote: w.quote, body: `${w.text} (+${w.legacy} Legacy)`, onDone: afterVictory });
      } else { if (doneW && WONDER_BY_ID[doneW.id]) this.toast(`World Wonder completed: ${WONDER_BY_ID[doneW.id].name}`); afterVictory(); }
    };
    const afterReport = () => {
      const next = () => { if (newAge) this.eraModal(newAge, afterWonder); else afterWonder(); };
      const req = urgentAutomationRequests(this.st,pid)[0];
      if (req) this.showAutomationRequest(req.id,next); else next();
    };
    // At most one completed player-involved city event in the existing turn report.
    const cityEvent = (this.st.newsLog || []).find(n => n.turn === this.st.turn && (n.civIds || []).includes(pid) && cityClipId(n, this.st.civilizations?.[this.st.territories?.[n.territoryId]?.owner]?.eraId, !!this.st.cities?.[n.territoryId]));
    const citySceneId = cityEvent && cityClipId(cityEvent, this.st.civilizations?.[this.st.territories?.[cityEvent.territoryId]?.owner]?.eraId, !!this.st.cities?.[cityEvent.territoryId]);
    const futureCity = (this.st.newsLog || []).find(n => n.turn === this.st.turn && (n.civIds || []).includes(pid) && futureCityKind(n, this.st.civilizations?.[this.st.territories?.[n.territoryId]?.owner]?.eraId, !!this.st.cities?.[n.territoryId]));
    const cityScene = approvedScene(citySceneId, this.prefs, citySceneId === 'city_capture' ? 'City under assault' : 'City development') || (futureCity ? futureSceneHtml(futureCityKind(futureCity, this.st.civilizations?.[this.st.territories?.[futureCity.territoryId]?.owner]?.eraId, true), this.prefs, reducedMotion()) : '');
    const spaceScene = (this.st.newsLog || []).filter(n=>n.turn===this.st.turn&&(n.civIds||[]).includes(pid)).map(n=>wo026SpaceScene(n,this.prefs,reducedMotion())).find(Boolean)||'';
    if (auto || !heads.length || this.prefs.turnReports === false) { heads.slice(0, 3).forEach(h => this.toast(h)); afterReport(); }
    else this.modal(`TURN ${rep.turn}`, rep.year, `${cityScene || spaceScene}<ul>${heads.map(h => `<li>${esc(h)}</li>`).join('')}</ul>${(rep.worldHeadlines || []).length ? `<p class="note"><b>Across the world:</b> ${esc(rep.worldHeadlines.slice(0, 3).join(' · '))}</p>` : ''}`, [['CONTINUE', afterReport]],{backdropContinue:true});
  }
  eraModal(eraId, onDone = null) {
    const e = ERA_BY_ID[eraId]; if (!e?.systems) { onDone?.(); return; }
    this.setPlay(0);
    this.playCue('era', eraId);
    const useVid = ['medieval','renaissance'].includes(eraId) && videoAllowed(this.prefs, reducedMotion());
    const media = useVid
      ? `<div class="modal-banner cine-stage has-vid"><img class="cine-art kenburns" src="${eraBannerArt(eraId)}" alt="" style="display:none"><video class="cine-vid" src="src/assets/cinematics/era_advance.mp4" poster="src/assets/cinematics/era_advance.webp" autoplay muted loop playsinline onerror="this.previousElementSibling.style.display='';this.parentElement.classList.remove('has-vid');this.remove()"></video><div class="cine-vignette"></div><div class="cine-kicker">NEW ERA DAWNS</div></div>`
      : `<div class="modal-banner cine-stage"><img onerror="this.style.display='none'" class="cine-art kenburns" src="${eraBannerArt(eraId)}" alt=""><div class="cine-vignette"></div><div class="cine-kicker">NEW ERA DAWNS</div></div>`;
    this.modal(e.name.toUpperCase(), `${ERA_MOTTOS[eraId] || ''} · ${yearLabel(this.st.calendar)}`, `${media}<p class="note">A new age opens new paths. Research each technology to unlock its capabilities.</p>${e.systems.map(x => `<div class="row"><div class="main"><b>${esc(x.name.toUpperCase())}${x.tech && TECH_BY_ID[x.tech] ? ` <span class="pill">${esc(TECH_BY_ID[x.tech].name.toUpperCase())}${knows(this.st, this.s.playerId, x.tech) ? ' ✓' : ''}</span>` : ''}</b><span>${esc(x.text)}</span></div></div>`).join('')}`, [['SEE ERA MAP', () => { this.tab.realm = 'ages'; this.openPanel('realm'); onDone?.(); }], ['CONTINUE', () => onDone?.()]],{backdropContinue:true});
  }
  /** Build 1.9: Tiered tactile WebAudio cues & screen-shake for action weight (bigger actions = bigger feel). */
  playCue(tier = 'tap', eraId = null, extra = null) {
    if (this.prefs?.sfx === false) return;
    try {
      dispatchSfx(tier, eraId || this.player?.()?.eraId || 'ancient', extra);
    } catch {}
  }
  /** A shot on the map: its sounds, and a shake when it lands. A busy turn plays the first few; far-off wars are quieter. */
  onShot(q, wait, hit, moving) {
    if (this.prefs?.sfx !== false && q.order < 5) playShotCues(shotCues(q), wait, q.mine ? 1 : .45);
    if (moving && !q.down && (q.mine || q.kind === 'nuclear')) setTimeout(() => { if (this.root?.isConnected && this.map && !this.map.dead) this.shakeMap(); }, (wait + hit) * 1000);
  }
  shakeMap() {
    if (reducedMotion() || this.prefs?.motion) return;
    const el = this.$('map-host'); if (!el) return;
    el.classList.remove('map-shake'); void el.offsetWidth; el.classList.add('map-shake');
    setTimeout(() => el.classList.remove('map-shake'), 480);
  }
    toast(text, bad = false) {
    if ([...this.$('toasts').children].some(c => c.textContent === text)) return;
    const t = document.createElement('div'); t.className = 'toast' + (bad ? ' bad' : ''); t.textContent = text;
    // an open page has its title and close button where the message would go
    const sheet = this.$('sheet'), host = this.$('toasts'), hudB = parseFloat(getComputedStyle(this.root).getPropertyValue('--hud-b')) || 90;
    host.classList.toggle('low', !!sheet?.classList.contains('open') && sheet.getBoundingClientRect().top - this.root.getBoundingClientRect().top < hudB + 120);
    this.$('toasts').append(t); setTimeout(() => t.remove(), bad ? 4200 : 3200);
    while (this.$('toasts').children.length > 3) this.$('toasts').firstChild.remove();
  }
  modal(title, sub, html, buttons, { informational = false, returnFocus = null, backdropContinue = false, backdropCancel = false } = {}) {
    const m = document.createElement('div'); m.className = 'modal';
    // 0.35: the card wears the frame of the player's era (bronze and gold, iron and crimson… to a holo-panel)
    const eraId = this.st?.civilizations?.[this.s?.playerId]?.eraId || 'ancient', frame = eraId === 'world_wars' ? 'industrial' : eraId;
    m.innerHTML = `<div class="card hoe-event-modal" data-era="${frame}"><h2>${esc(title)}</h2>${sub ? `<div class="yr">${esc(sub)}</div>` : ''}${html}<div class="acts" style="justify-content:center">${buttons.map((b, i) => `<button class="act ${i === buttons.length - 1 ? 'primary' : ''}" data-i="${i}">${esc(b[0])}</button>`).join('')}</div></div>`;
    const dismiss = i => { m.remove(); buttons[i]?.[1]?.(); if (informational) { if (returnFocus?.isConnected) returnFocus.focus({ preventScroll: true }); } else this.afterModal?.(); };
    const safe=buttons.findIndex(([label,action])=>['CANCEL','LATER','CLOSE','BACK','RETURN','STAND DOWN','NOT YET'].includes(label.toUpperCase())||((!action||backdropContinue)&&['OK','CONTINUE','GOT IT'].includes(label.toUpperCase())));
    if(safe>=0)m.dismissOutside=()=>dismiss(safe);
    else if(backdropCancel)m.dismissOutside=()=>dismiss(-1);
    m.addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (b) dismiss(+b.dataset.i); });
    if (informational) {
      const card = m.querySelector('.card'); card.setAttribute('role', 'dialog'); card.setAttribute('aria-modal', 'true'); card.setAttribute('aria-label', title);
      m.addEventListener('keydown', e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); dismiss(0); } else if (e.key === 'Tab') { e.preventDefault(); m.querySelector('[data-i]')?.focus(); } });
    }
    this.root.append(m);
    if (informational) m.querySelector('[data-i]')?.focus({ preventScroll: true });
    return m;
  }
  probe(o) { return validateOrder({ ...o, civId: this.s.playerId, orderId: 'probe', expectedTurn: this.st.turn }, this.st, this.s.pending); }
  order(o, okMsg) {
    if(['assign_gp','assign_council','rename','set_army_auto'].includes(o.type)||(o.type==='set_government'&&this.st.turn===0)){
      const full={...o,civId:this.s.playerId,orderId:'immediate-ui',expectedTurn:this.st.turn};
      const res=this.s.commitImmediate(draft=>{const valid=validateOrder(full,draft,this.s.pending);if(valid!==true)return {ok:false,reason:valid};
        applyOrder(draft,full,{news:ev=>{draft.newsLog??=[];draft.newsLog.push({turn:draft.turn,...ev});}});return {ok:true};});
      this.toast(res?.ok?'Updated immediately.':res?.reason||'Cannot apply change.',!res?.ok);
      this.advisor?.onOrder(o,!!res?.ok);
      if(res?.ok){this.renderHud();this.rerender();}
      return {accepted:!!res?.ok,reason:res?.reason};
    }
    const r = this.s.order(o);
    if (r.accepted) {
      const curEra = this.player?.()?.eraId || 'ancient';
      // One cue per accepted order. The button press has already clicked, so no extra 'tap' is layered on a specific cue.
      let cued = true;
      if (o.type === 'recruit') this.playCue('recruit', curEra, UNIT_BY_ID[o.unitId]);
      else if (o.type === 'build' || o.type === 'build_road' || o.type === 'build_rail' || o.type === 'build_wonder' || o.type === 'upgrade_city' || o.type === 'settle' || o.type === 'rebuild_ruins') this.playCue('build', curEra);
      else if (o.type === 'research') this.playCue('research', curEra);
      else if (o.type === 'army_move' || o.type === 'form_army' || o.type === 'merge_armies' || o.type === 'split_army') this.playCue('march', curEra);
      else if (o.type === 'toggle_law' || o.type === 'set_government' || o.type === 'decision' || o.type === 'set_ideology' || o.type === 'set_faith') this.playCue('decree', curEra);
      else if ((o.type === 'diplomacy' && (o.action === 'gift_gold' || o.action === 'propose_trade' || o.action === 'buy_land')) || o.type === 'set_programme' || o.type === 'rush_work' || o.type === 'rush_wonder' || o.type === 'hire_company' || o.type === 'build_missiles' || o.type === 'take_loan' || o.type === 'repay_loan' || o.type === 'set_tax') this.playCue('coin', curEra);
      else cued = false;
      if (o.type === 'diplomacy' && o.action === 'declare_war') {
        const tgt = this.st.civilizations?.[o.targetCivId];
        this.playCue('war'); this.shakeMap();
        if (tgt?.capitalId) this.map.triggerEffect('war', tgt.capitalId);
        const warEra = this.player()?.eraId || 'ancient', medievalWar = warEra==='medieval';
        this.showCinematic({
          video: medievalWar ? 'src/assets/cinematics/war_declared.mp4' : null, // replacement shows a medieval muster; other eras retain their own illustration
          art: eraBannerArt(warEra),
          kicker: 'STATE OF WAR',
          title: `War with ${tgt?.displayName || 'Rival'}`,
          body: 'Your armies are mobilized. Strike decisively on the front.',
        });
      } else if (o.type === 'build' || o.type === 'upgrade_city' || o.type === 'settle' || o.type === 'build_wonder') {
        if (o.territoryId) this.map.triggerEffect('build', o.territoryId);
        if (o.type === 'settle') this.showMiniVignette({ icon: '🏛', art: eraBannerArt(curEra), kicker: 'NEW SETTLEMENT', title: terr(o.territoryId)?.name || 'New City', sub: 'Foundations laid — rises at End Turn', tone: 'gold' });
        else if (o.type === 'upgrade_city') this.showMiniVignette({ icon: '⬆', art: eraBannerArt(curEra), kicker: 'CITY EXPANSION', title: this.st.cities?.[o.territoryId]?.name || 'City', sub: 'Expanding walls & urban district', tone: 'gold' });
      } else if (o.type === 'transform') {
        const node = TRANSFORMATION_BY_ID[o.nodeId];
        this.showCinematic({ video: 'src/assets/cinematics/era_advance.mp4', art: eraBannerArt(curEra), kicker: 'NATION TRANSFORMATION', title: node?.name || 'New Realm', body: node?.text || 'A new national identity rises.', tone: 'gold' });
      } else if (o.type === 'diplomacy' && (o.action === 'denounce' || o.action === 'propose_alliance')) {
        const tgt = this.st.civilizations?.[o.targetCivId];
        this.showMiniVignette({ icon: o.action === 'denounce' ? '⚡' : '🤝', kicker: o.action === 'denounce' ? 'DIPLOMATIC WARNING' : 'ALLIANCE ENVOY', title: tgt?.displayName || 'Nation', sub: o.action === 'denounce' ? 'Formal denouncement dispatched (−25 opinion)' : 'Alliance proposal dispatched', tone: o.action === 'denounce' ? 'war' : 'ally' });
      } else if (!cued) {
        this.playCue('tap');
      }
      if (okMsg) this.toast(okMsg);
    }
    this.advisor?.onOrder(o,r.accepted);
    return r;
  }

  /* ---------- map interaction ---------- */
  /** Consume the first deliberate map tap when an overlay is open; pan/pinch never call this. */
  dismissMapOverlays(){
    if(this.targeting)return false;
    const chooser=this.root.querySelector('.chooser');
    if(chooser){chooser.remove();return true;}
    if(this.root.querySelector('.campaign-menu-flyout')){this.closeCampaignMenu();return true;}
    if(this.root.querySelector('.tpop-bg')){this.closeTechPop();return true;}
    if(this.panel||this.mapCommand){
      this.clearMapCommand();if(this.panel)this.closeSheet();
      this.map.hideInfo?.();this.map.clearCityFocus?.();this.map.selected=null;this.map.selectedArmy=null;
      this.map.invalidate();return true;
    }
    return false;
  }
  /** Only explicitly safe dismissal paths; mandatory decisions remain open. */
  dismissModalOutside(modal){
    if(modal.classList.contains('hist-event-modal'))return false;
    if(typeof modal.dismissOutside==='function'){modal.dismissOutside();return true;}
    const close=modal.querySelector('[data-x="close"],[data-sx="cancel"],[data-cancel],[data-r="0"],[data-pact="cancel"],[data-engage-close],[data-bact="close"],#tl-close,[data-skip]');
    if(!close||close.disabled)return false;
    close.click();return true;
  }
  onMapTap(tid, cands) {
    this.$('modes').hidden = true;
    if (this.targeting?.fleet && tid && !this.targeting.valid.has(tid) && !isZone(tid)) tid = zonesOf(tid).find(z => this.targeting.valid.has(z)) ?? tid;
    if (this.targeting) { if (tid && this.targeting.valid.has(tid)) this.issueMove(tid); else if (tid) this.toast('Not a valid destination for this command.', true); return; }
    if (!tid) { this.clearMapCommand(); this.map.selected = null; this.map.selectedArmy = null; this.map.dirty = true; this.map.invalidate(); return; }
    if (cands && cands.length > 1) { cands = cands.filter(id => this.map.isVisible(id)); if (cands.length > 1) { this.chooser(cands); return; } if (cands.length === 1) tid = cands[0]; }
    if (!this.map.isVisible(tid)) { this.fogNote(tid); return; }
    this.selectTerritory(tid);
  }
  /** A tap on land out of sight: what the player remembers of it, or that it is unknown. */
  fogNote(tid) {
    this.clearMapCommand();
    this.map.selected = null; this.map.dirty = true;
    if (!this.map.isExplored(tid)) { this.toast('Unexplored land. Send an army, horsemen or scouts, or exchange maps with a neighbour.'); return; }
    const k = this.map.knownTerritory(tid) || {}, owner = k.owner ? this.st.civilizations[k.owner]?.displayName : null;
    this.toast(`${k.cityName || terr(tid).name}${owner ? ' · ' + owner : ' · unclaimed'} — last seen turn ${k.turn ?? '?'}. Out of sight: no current news.`);
  }
  chooser(ids) {
    this.root.querySelector('.chooser')?.remove();
    const c = document.createElement('div'); c.className = 'chooser';
    c.style.left = '50%'; c.style.top = '30%'; c.style.transform = 'translateX(-50%)';
    c.innerHTML = `<div class="hdr">WHICH TERRITORY?</div>` + ids.map(id => `<button data-id="${id}">${esc(this.st.cities[id]?.name ?? terr(id).name)}</button>`).join('');
    c.addEventListener('click', e => { const b = e.target.closest('[data-id]'); if (!b) return; c.remove(); this.selectTerritory(b.dataset.id); });
    this.root.append(c);
  }
  selectTerritory(tid) { this.clearMapCommand(); this.map.selected = tid; this.map.selectedArmy = null; this.map.dirty = true; this.selTerr = tid; this.openPanel('territory'); }
  onArmyTap(armyId, stack = null) {
    if (this.targeting) { const at = this.st.armies[armyId]?.territoryId; if (at) this.onMapTap(at); return; }
    // several of your armies share one marker: each further tap brings up the next of them
    const mates = (stack || []).filter(id => this.st.armies[id]).sort(), here = mates.indexOf(this.mapCommand?.kind === 'army' ? this.mapCommand.id : null);
    if (mates.length > 1 && here >= 0) armyId = mates[(here + 1) % mates.length];
    const a = this.st.armies[armyId]; if (!a) return;
    this.armyStack = mates.length > 1 ? mates : null;
    this.map.selectedArmy = armyId; this.map.selected = a.territoryId; this.map.dirty = true;
    this.selArmy = armyId; this.tab.army='roster';
    if(a.owner===this.s.playerId){this.showMapCommand('army',armyId);return;}
    this.clearMapCommand();this.openPanel('army');
  }
  startTargeting(armyId, stance, fate = 'occupy') {
    this.clearMapCommand();
    const st = this.st, a = st.armies[armyId], pid = this.s.playerId;
    const valid = new Set();
    if (isFleet(a)) {
      const port = friendlyPort(st, pid);
      const seen = new Set([a.territoryId]); const q = [a.territoryId];
      while (q.length && seen.size < 900) { const x = q.shift(); for (const n of fleetNeighbors(st, pid, x, port)) if (!seen.has(n)) { seen.add(n); q.push(n); } }
      for (const id of seen) {
        if (id === a.territoryId) continue;
        if (stance === 'attack' ? fleetTargetHostile(st, pid, id) : true) valid.add(id);
      }
      if (!valid.size) { this.toast(stance === 'attack' ? 'No enemy ships or coast within reach. Declare war first.' : 'Nowhere to sail.', true); return; }
      this.targeting = { armyId, stance, fate, valid, fleet: true };
      this.map.highlight = valid; this.map.dimOthers = false; this.map.zonePick = true; this.map.dirty = true;
      this.closeSheet(true);
      this.showBanner(`${FLEET_STANCE[stance].toUpperCase()}: TAP A HIGHLIGHTED SEA OR PORT`, () => this.cancelTargeting());
      return;
    }
    // BFS reachable within 40 steps
    const prev = new Map([[a.territoryId, null]]); const q = [a.territoryId];
    while (q.length && prev.size < 500) { const x = q.shift(); for (const n of neighbors(st, pid, x)) { if (prev.has(n) || !canEnter(st, pid, n)) continue; prev.set(n, x); const owner = st.territories[n].owner; if (!(owner && atWar(st, pid, owner))) q.push(n); } }
    for (const id of prev.keys()) {
      if (id === a.territoryId && stance !== 'defend') continue;
      const owner = st.territories[id].owner;
      const enemy = owner && atWar(st, pid, owner);
      const hostileArmy = Object.values(st.armies).some(x => x.territoryId === id && atWar(st, pid, x.owner));
      if (stance === 'attack' || stance === 'raid') { if (enemy || hostileArmy) valid.add(id); }
      else if (stance === 'defend') { if (!enemy) valid.add(id); }
      else valid.add(id);
    }
    if (!valid.size) { this.toast(stance === 'attack' || stance === 'raid' ? 'No enemy within reach. Declare war in Diplomacy first.' : 'Nowhere to go.', true); return; }
    this.targeting = { armyId, stance, fate, valid };
    this.map.highlight = valid; this.map.dimOthers = false; this.map.dirty = true;
    this.closeSheet(true);
    this.showBanner(`${STANCE[stance].toUpperCase()}: TAP A HIGHLIGHTED TERRITORY`, () => this.cancelTargeting());
  }
  /** Bombard from the map: guns, warships, aircraft and missiles share one way of aiming. The range is laid over the map
   *  see-through, enemy land in it is red; the first tap shows what a strike would do, FIRE (or a second tap) sends it. */
  startBombard(armyId) { this.startStrike({ kind: 'guns', id: armyId }); }
  startStrike(src) {
    const st = this.st, pid = this.s.playerId, q = strikeReach(st, pid, src); if (!q.ok) { this.toast(q.reason, true); return; }
    this.clearMapCommand(); this.closeSheet(true);
    const at = pointOf(q.from), hits = new Set(q.tids), reach = new Set(Object.keys(st.territories).filter(id => q.radius !== Infinity && Math.hypot(wrapMapDeltaX(at.x, terr(id).lx), terr(id).ly - at.y) <= q.radius));
    if (src.kind !== 'air' && !isZone(q.from)) for (const id of terr(q.from).adj) if (st.territories[id]) reach.add(id);
    this.targeting = { strike: src, valid: hits };
    this.map.range = { x: at.x, y: at.y, radius: q.radius, reach, hits, target: null };
    if (q.radius >= 100) this.map.fitTo(q.radius === Infinity ? [q.from, ...new Set(q.tids.map(id => st.civilizations[st.territories[id].owner]?.capitalId).filter(id => hits.has(id)))] : [...reach, q.from]);
    this.map.invalidate();
    this.showBanner(`${this.strikeName(src)}: TAP ENEMY LAND IN RED`, () => this.cancelTargeting());
  }
  missileStoreHtml() {
    const st = this.st, pid = this.s.playerId, kinds = [...missilesOf(st, pid).map(m => m.id), ...(st.civilizations[pid].nuclear ? ['warheads'] : [])];
    return missileStoreHtml(st, pid, kinds.map(k => ({ offer: seriesOffer(st, pid, k), ok: this.pendingFor(o => o.type === 'build_missiles' && o.kind === k).length ? 'Ordered for this turn.' : canBuildSeries(st, pid, k) })), costText);
  }
  strikeName(src) { return src.kind === 'missile' ? (src.nuclear ? 'NUCLEAR ' : '') + MISSILE_BY_ID[src.missile].name.toUpperCase() : src.kind === 'air' ? 'AIR STRIKE' : src.kind === 'drone' ? DRONE_BY_ID[src.drone].name.toUpperCase() : 'BOMBARD'; }
  /** A tap on a target: show the likely effect first, fire on the second tap. */
  aimStrike(tid) {
    const t = this.targeting, src = t.strike; if (t.aim === tid) { this.cancelTargeting(); this.fireStrike(src, tid); return; }
    t.aim = tid; this.map.range.target = tid; this.map.invalidate();
    const e = strikeEstimate(this.st, this.s.playerId, src, tid); if (e.share < .02 && e.structure < 2) { this.showBanner(`${placeName(this.st, tid)}: nothing more to gain here this turn. Choose other land in red`, () => this.cancelTargeting()); return; }
    const pct = x => Math.round(x * 100) + '%';
    const parts = src.nuclear ? ['most of the people and troops there die', `Doomsday Clock +${DOOM.strikeClock[knows(this.st, this.s.playerId, 'fusion_warheads') ? 'fusion_warheads' : 'atomic']}`, 'every nation will hate you'] : [`troops −${pct(e.share)}`, `defences −${Math.round(e.structure)}`];
    if (e.aim < 1 && !src.nuclear) parts.push(`${pct(e.aim)} chance to hit`); if (e.thinned) parts.push(`${pct(e.thinned)} of the swarm shot down`); if (e.marks) parts.push('marks the target for your guns'); if (e.seen) parts.push('drones guide the guns');
    if (e.loss) parts.push(`about ${pct(e.loss)} of the aircraft lost`); if (e.intercept) parts.push(`${pct(e.intercept)} chance it is shot down`);
    const price = src.kind === 'missile' ? launchCost(this.st, this.s.playerId, MISSILE_BY_ID[src.missile], src.nuclear) : src.kind === 'drone' ? DRONE_BY_ID[src.drone].cost : null; if (price) parts.push(price.gold ? `costs ${fmt(price.gold)} gold` : 'from your store');
    this.showBanner(`${placeName(this.st, tid)}: ${parts.join(' · ')}`, () => this.cancelTargeting(), ['FIRE', () => this.aimStrike(tid)]);
  }
  bombard(armyId, tid) { return this.fireStrike({ kind: 'guns', id: armyId }, tid); }
  fireStrike(src, tid) {
    const res = this.s.commitImmediate(draft => strikeTarget(draft, this.s.playerId, src, tid, ev => { draft.newsLog ??= []; draft.newsLog.push({ turn: draft.turn, ...ev }); }));
    this.toast(res.ok ? res.summary : res.reason, !res.ok);
    if (res.ok) { this.map.watchShot(res.fromTid, res.toTid); this.refresh(); }
    return res;
  }
  /** The drones an army or fleet can send, newest first. */
  droneRows(armyId) {
    const st = this.st, pid = this.s.playerId;
    return dronesOf(st, pid).reverse().map(d => { const q = strikeReach(st, pid, { kind: 'drone', id: armyId, drone: d.id }); return `<div class="row"><div class="main"><b>${esc(d.name.toUpperCase())}</b><span>${esc(d.text)}</span><span class="cost">Range: ${this.reachText(d.radius)} · ${Math.round(d.aim * 100)}% chance to hit · ${costText(d.cost)}</span>${q.ok ? '' : `<span class="why">${esc(q.reason)}</span>`}</div><button class="act sm danger" data-a="drone" data-id="${armyId}" data-m="${d.id}" ${q.ok ? '' : 'disabled'}>AIM</button></div>`; }).join('') + '<p class="note">Land your drones reach is marked until the turn ends: your guns hit it 20% harder and your missiles aim better.</p>';
  }
  reachText(r) { return r === Infinity ? 'the whole world' : r < 35 ? 'the lands next door' : `about ${Math.round(r / 20)} territories`; }
  /** The missiles a site can launch: range, cost and what stands in the way. */
  missileRows(tid) {
    const st = this.st, pid = this.s.playerId, row = (m, nuclear) => { const src = { kind: 'missile', id: tid, missile: m.id, nuclear }, q = strikeReach(st, pid, src);
      return `<div class="row"><div class="main"><b>${nuclear ? '☢ NUCLEAR WARHEAD ON ' : ''}${esc(m.name.toUpperCase())}</b><span>${nuclear ? 'Kills most of the people and troops in one territory. Every nation will hate you for it.' : esc(m.text)}</span><span class="cost">Range: ${this.reachText(m.radius)}${nuclear ? '' : ` · ${Math.round(m.aim * 100)}% chance to hit`} · ${fmt(arsenalOf(st, pid)[m.id] || 0)} in store · ${Object.keys(launchCost(st, pid, m, nuclear)).length ? costText(launchCost(st, pid, m, nuclear)) : 'nothing to pay'}</span>${q.ok ? '' : `<span class="why">${esc(q.reason)}</span>`}</div><button class="act sm danger" data-a="missile" data-t="${tid}" data-m="${m.id}" data-n="${nuclear ? 1 : ''}" ${q.ok ? '' : 'disabled'}>AIM</button></div>`; };
    const list = missilesOf(st, pid), top = list.filter(m => m.nuclear).at(-1);
    return `<div class="sec">MISSILES</div>${list.map(m => row(m, false)).join('')}${top && st.civilizations[pid].nuclear ? row(top, true) : ''}`;
  }
  chooseFrontOfficer(id) {
    const st = this.st, f = st.fronts?.[id]; if (!f || f.owner !== this.s.playerId) return;
    const choices = Object.values(st.greatPeople || {}).filter(g => g.alive && g.civId === f.owner && g.role === 'none').map(g => [g.id, g.name]), current = frontCommander(st, f);
    if (current) choices.unshift(['remove', 'Return officer to reserve']);
    if (!choices.length) { this.toast('No unassigned Great People to command this group.', true); return; }
    this.chooserList('Army group officer', choices, x => { this.order(x === 'remove' ? { type: 'assign_gp', gpId: current.id, role: 'none' } : { type: 'assign_gp', gpId: x, role: 'front_commander', targetId: f.id }); this.refresh(); }, true, 'Search officers');
  }
  issueMove(tid) {
    if (this.targeting.strike) { this.aimStrike(tid); return; }
    const t = this.targeting; this.cancelTargeting();
    if (t.front) { setObjective(this, t.front, tid); return; }
    // an army told to march on its own leaves its front first
    const left = leaveFront(this, t.armyId, false);
    const path = t.fleet ? findFleetPath(this.st, this.s.playerId, this.st.armies[t.armyId].territoryId, tid) : findPath(this.st, this.s.playerId, this.st.armies[t.armyId].territoryId, tid, t.stance);
    // replace an existing pending order for this army
    for (const p of this.s.pending) if (p.type === 'army_move' && p.armyId === t.armyId) this.s.cancel(p.orderId);
    const r = this.order({ type: 'army_move', armyId: t.armyId, targetId: tid, stance: t.stance, fate: t.fate });
    if (r.accepted) this.toast(`${(t.fleet ? FLEET_STANCE : STANCE)[t.stance]} order: ${this.st.armies[t.armyId].name} → ${placeName(this.st, tid)} (${Math.max(1, (path?.length ?? 2) - 1)} steps)${left ? `, leaving ${left.name}` : ''}. Carried out at End Turn.`);
  }
  cancelTargeting() { if (!this.targeting) return; this.targeting = null; this.map.highlight = null; this.map.range = null; this.map.zonePick = false; this.map.dirty = true; this.hideBanner(); }
  showBanner(text, onCancel, act = null) { this.hideBanner(); const b = document.createElement('div'); b.className = 'banner'; b.innerHTML = `${esc(text)} ${act ? `<button class="act danger" data-go>${esc(act[0])}</button> ` : ''}<button class="act" data-stop>CANCEL</button>`; b.querySelector('[data-stop]').onclick = onCancel; if (act) b.querySelector('[data-go]').onclick = act[1]; this.root.append(b); this.bannerEl = b; }
  hideBanner() { this.bannerEl?.remove(); this.bannerEl = null; }

  /* ---------- contextual campaign command: map selection, not a modal ---------- */
  initMapCommand() {
    const style=document.createElement('style');
    style.textContent='.mc-title{display:flex;gap:10px;align-items:baseline;padding:3px 10px;font-size:12px;color:var(--mc-ink)}.mc-title b{font-size:13px}.mc-title span{opacity:.85}.mc-overlay{position:absolute;inset:0;pointer-events:none;z-index:17;--mc-edge:#bf9b5b;--mc-ink:#f6e8c8;--mc-a:#493b2b;--mc-b:#191a1b}.mc-overlay[hidden],.mc-arch[hidden]{display:none!important}.mc-bar,.mc-arch button{pointer-events:auto}.mc-bar{position:absolute;left:6px;right:6px;display:flex;flex-direction:column-reverse;max-height:min(42%,174px);overflow:auto;overscroll-behavior:contain;border:1px solid var(--mc-edge);border-radius:7px;background:linear-gradient(160deg,var(--mc-a),var(--mc-b));box-shadow:0 3px 12px #000a;padding:3px;gap:3px;color:var(--mc-ink)}.mc-row{display:grid;grid-template-columns:minmax(34px,1.3fr) minmax(28px,.75fr) repeat(10,minmax(0,1fr)) minmax(28px,.75fr);gap:3px;min-height:42px;flex:none}.mc-row button,.mc-row .mc-slot{position:relative;min-width:0;min-height:42px;overflow:hidden;display:flex;align-items:center;justify-content:center;border:1px solid var(--mc-edge);border-radius:4px;background:linear-gradient(135deg,var(--mc-a),var(--mc-b));color:var(--mc-ink);padding:0;box-shadow:inset 0 0 0 1px #0005}.mc-row button:active,.mc-arch button:active{filter:brightness(1.4)}.mc-row .mc-empty{opacity:.35;border-style:dashed}.mc-row .mc-image{width:100%;height:100%;position:absolute;inset:0;object-fit:cover}.mc-row .mc-caption{position:absolute;left:0;right:0;bottom:0;background:#101518df;padding:2px 1px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;text-align:center;font-size:8px;color:#fff}.mc-row .mc-health{position:absolute;bottom:0;left:0;height:3px;background:#79bf82;box-shadow:0 1px 1px #000}.mc-row .mc-caption:has(+.mc-health){bottom:3px}.mc-row .mc-arrow{flex-direction:column;font:bold 12px Georgia,serif;line-height:1;gap:2px}.mc-row .mc-plus{color:#83d399}.mc-arch{position:absolute;width:0;height:0;pointer-events:none}.mc-arch button{position:absolute;transform:translate(-50%,-50%);width:44px;height:44px;display:grid;place-items:center;border-radius:50%;border:1.5px solid var(--mc-edge);background:radial-gradient(circle at 30% 18%,var(--mc-a),var(--mc-b));box-shadow:0 3px 8px #000b,inset 0 0 0 2px #0005;color:var(--mc-ink);padding:5px;touch-action:manipulation}.mc-arch button:disabled{opacity:.45}.mc-arch button:has(.mc-art){padding:0;background:none;border:0;box-shadow:none}.mc-art{display:block;width:100%;height:100%;object-fit:contain;filter:drop-shadow(0 2px 2px #000a)}.mc-arch button:not(:disabled):active .mc-art{transform:scale(.95)}.mc-arch svg,.mc-row svg{width:100%;height:100%;max-width:32px;max-height:32px}.mc-arch small{position:absolute;top:100%;left:50%;transform:translateX(-50%);font:bold 9px system-ui,sans-serif;color:#fff;background:#12171ce8;border-radius:3px;white-space:nowrap;padding:1px 4px;text-shadow:0 1px #000}.mc-overlay[data-era=bronze]{--mc-edge:#c4925e;--mc-a:#67472d;--mc-b:#241a16}.mc-overlay[data-era=iron]{--mc-edge:#c3ab79;--mc-a:#4b5156;--mc-b:#24262b}.mc-overlay[data-era=medieval]{--mc-edge:#d0ad66;--mc-a:#5d2626;--mc-b:#211b1b}.mc-overlay[data-era=renaissance]{--mc-edge:#e2c586;--mc-a:#344052;--mc-b:#161f29}.mc-overlay[data-era=industrial],.mc-overlay[data-era=world_wars]{--mc-edge:#a5ad9b;--mc-a:#444f42;--mc-b:#1b2220}.mc-overlay[data-era=modern]{--mc-edge:#92b6c6;--mc-a:#304658;--mc-b:#16212d}.mc-overlay[data-era=future]{--mc-edge:#74d9e1;--mc-a:#1f4c60;--mc-b:#101f32}@media(max-width:480px){.mc-bar{left:2px;right:2px;padding:2px}.mc-row{gap:1px;grid-template-columns:32px 24px repeat(10,minmax(0,1fr)) 24px;min-height:38px}.mc-row button,.mc-row .mc-slot{min-height:38px}.mc-arch button{width:40px;height:40px}.mc-row .mc-caption{font-size:7px}}';
    this.root.append(style);
    const overlay=document.createElement('div');overlay.className='mc-overlay';overlay.hidden=true;overlay.innerHTML='<div class="mc-arch"></div><section class="mc-bar" aria-label="Selected formation or city"></section>';
    this.root.append(overlay);this.mcOverlay=overlay;this.mcBar=overlay.querySelector('.mc-bar');this.mcArch=overlay.querySelector('.mc-arch');
    overlay.addEventListener('click',e=>{const b=e.target.closest('[data-mc]');if(!b||b.disabled)return;e.stopPropagation();this.mapCommandAction(b.dataset.mc,b.dataset.id);});
    const tap=this.map.handleTap.bind(this.map);
    this.map.handleTap=(x,y)=>{
      const p=this.map.pickAt(x,y),hit=p?.sprite;
      if(!this.targeting&&hit&&['city','city_open'].includes(hit.kind)&&this.st.territories?.[hit.tid]?.owner===this.s.playerId&&this.st.cities?.[hit.tid]){
        this.map.clearCityFocus();this.map.hideInfo();this.map.selected=hit.tid;this.map.selectedArmy=null;this.map.invalidate();this.showMapCommand('city',hit.tid);return;
      }
      if(!this.targeting&&hit?.kind==='front'){this.map.hideInfo();showFront(this,hit.frontId);return;}
      if(!this.targeting&&!p?.armyId)this.clearMapCommand();
      tap(x,y);
    };
    const draw=this.map.draw.bind(this.map);
    this.map.draw=(...args)=>{const out=draw(...args);this.positionMapCommand();return out;};
  }
  mapCommandIcon(action) {
    // Original individually painted command medallions. Never substitute another era's artwork.
    const era=this.player().eraId,ctx=this.mapCommand,army=ctx?.kind==='army'?this.st.armies?.[ctx.id]:null;
    if(army&&!isFleet(army)&&!isAirGroup(army)&&['ancient','iron'].includes(era)&&['move','attack','defend','raid','manage'].includes(action))
      return '<img class="mc-art" src="src/assets/phase102/commands/'+era+'/'+action+'.webp" alt="" draggable="false">';
    // Dedicated engraved command emblems; distinct geometry for each action, with era materials from CSS.
    const shapes={
      move:'<path d="M5 23L26 8 23 17 31 17 31 22 15 22 15 28Z"/><path d="M5 30H26M8 27H16" fill="none"/>',
      attack:'<path d="M5 4L15 10 26 26 22 30 8 16Z M31 4L21 10 10 26 14 30 28 16Z"/><path d="M5 24L13 32M23 32L31 24" fill="none"/>',
      defend:'<path d="M18 3L31 8 29 21Q27 28 18 33 9 28 7 21L5 8Z"/><path d="M18 7V28M10 12H26" fill="none"/>',
      raid:'<path d="M19 3Q31 12 25 20 34 17 30 26 25 34 15 32 3 30 6 19 8 15 13 11 11 22 17 21 22 14 19 3Z"/><path d="M17 29Q12 23 19 20 25 26 17 29" fill="#30241e"/>',
      hold:'<path d="M8 6H28V30H8Z"/><path d="M14 11V25M22 11V25" fill="none" stroke-width="3"/>',
      manage:'<circle cx="15" cy="14" r="10" fill="none" stroke-width="3"/><circle cx="15" cy="14" r="6" fill="#9bb6be" fill-opacity=".4"/><path d="M23 22L32 31 28 35 19 26Z"/>',
      patrol:'<path d="M4 17L18 6 32 17 18 29Z"/><circle cx="18" cy="17" r="5" fill="#26363b"/><path d="M4 32H32" fill="none"/>',
      blockade:'<path d="M3 25L7 31H29L33 25Z M10 20H26L24 24H12Z M17 4H20V19H17Z"/><path d="M4 10H32M8 7V13M28 7V13" fill="none"/>',
      rebase:'<path d="M18 3L21 12 31 20 31 23 21 20 21 29 26 33 18 31 10 33 15 29 15 20 5 23 5 20 15 12Z"/>',
      superiority:'<path d="M18 3L21 12 33 21 21 19 18 32 15 19 3 21 15 12Z"/><path d="M6 7L11 12M30 7L25 12" fill="none"/>',
      cas:'<path d="M18 4L21 12 33 21 21 18 18 28 15 18 3 21 15 12Z"/><circle cx="18" cy="29" r="5" fill="none"/>',
      bombing:'<path d="M17 5L20 12 25 14 22 20 24 26 18 33 12 26 14 20 11 14 16 12Z"/><path d="M5 28H10M26 28H31" fill="none"/>',
      build:'<path d="M5 28V17L18 6 31 17V28Z"/><path d="M3 28H33M12 28V18H24V28M18 6V2" fill="none"/>',
      recruit:'<path d="M5 30V24Q18 14 31 24V30Z"/><path d="M11 17V11Q18 3 25 11V17Z"/><path d="M8 17H28M18 8V17" fill="none"/>',
      expand:'<path d="M5 28H31V33H5Z M8 19H28V24H8Z M12 10H24V15H12Z M18 2L24 8H12Z"/>',
      govern:'<path d="M4 12L18 4 32 12Z M6 28H30V32H6Z M9 15H13V26H9Z M16 15H20V26H16Z M23 15H27V26H23Z"/>',
      front:'<path d="M4 26L10 20 16 25 22 19 32 24V29L22 24 16 30 10 25 4 31Z"/><path d="M10 15V5M18 15V5M26 15V5M7 9L10 5 13 9M15 9L18 5 21 9M23 9L26 5 29 9" fill="none" stroke-width="2"/>',
      drones:'<g fill="none" stroke="currentColor" stroke-width="1.8"><path d="M11 11l14 14M25 11L11 25"/><circle cx="9" cy="9" r="4.5"/><circle cx="27" cy="9" r="4.5"/><circle cx="9" cy="27" r="4.5"/><circle cx="27" cy="27" r="4.5"/></g><path d="M14 14h8v8h-8z"/>',
      airstrike:'<path d="M18 3L21 13 33 19 33 22 21 19 20 27 24 30 24 32 18 30 12 32 12 30 16 27 15 19 3 22 3 19 15 13Z"/>',
      missile:'<path d="M18 2Q24 8 23 20L27 27 22 26H14L9 27 13 20Q12 8 18 2Z"/><path d="M16 29L18 34 20 29" fill="none" stroke-width="2"/>',
      bombard:'<path d="M4 27L22 12 27 18 10 31Z"/><circle cx="11" cy="29" r="5"/><path d="M27 10L32 5M29 14L34 13M24 7L25 2" fill="none" stroke-width="2"/>',
      vacant:'<path d="M8 32V27Q18 17 28 27V32Z"/><circle cx="18" cy="12" r="7"/>'
    };
    return '<svg viewBox="0 0 36 36" aria-hidden="true"><g fill="var(--mc-edge)" stroke="var(--mc-ink)" stroke-width="1" stroke-linejoin="round" stroke-linecap="round">'+(shapes[action]||shapes.manage)+'</g></svg>';
  }
  clearMapCommand(){this.mapCommand=null;if(this.map?.selectedFront){this.map.selectedFront=null;this.map.invalidate();}if(this.mcOverlay)this.mcOverlay.hidden=true;}
  showMapCommand(kind,id){
    if(this.panel)this.closeSheet(true);
    this.mapCommand={kind,id,expanded:false,support:false};this.renderMapCommand();this.map.invalidate();
    // the bar must not cover what was tapped: slide the map just enough to keep it in view with its commands
    const tid=kind==='army'?this.st.armies[id]?.territoryId:kind==='city'?id:null;
    if(tid&&!this.mcOverlay?.hidden){const host=this.map.host.getBoundingClientRect(),hud=this.root.querySelector('.hud-top')?.getBoundingClientRect().bottom??host.top;this.map.reveal(tid,{top:Math.max(0,hud-host.top),bottom:Math.max(0,host.bottom-this.mcBar.getBoundingClientRect().top)});}
  }
  renderMapCommand(){
    const ctx=this.mapCommand;if(!ctx||!this.mcOverlay)return;
    const st=this.st,pid=this.s.playerId,civ=this.player(),army=ctx.kind==='army'?st.armies[ctx.id]:null,city=ctx.kind==='city'?st.cities[ctx.id]:null;
    if(ctx.kind==='front'){renderFrontBar(this);this.positionMapCommand();return;}
    if(army?army.owner!==pid:!city||st.territories[ctx.id]?.owner!==pid){this.clearMapCommand();return;}
    this.mcOverlay.hidden=false;this.mcOverlay.dataset.era=civ.eraId;
    const war=Object.keys(st.civilizations).some(id=>id!==pid&&atWar(st,pid,id));
    const air=army&&isAirGroup(army),fleet=army&&isFleet(army);
    let actions=army?(air?[['rebase','Rebase',!Object.values(st.cities||{}).some(c=>c.territoryId!==army.territoryId&&canRebaseAirGroup(st,army,c.territoryId))],['superiority','Air superiority'],['cas','Close support'],...(knows(st,pid,'strategic_bombing')||knows(st,pid,'total_war')?[['bombing','Bombing',!Object.keys(army.units||{}).some(u=>UNIT_BY_ID[u]?.bomber)]]:[]),...(wingsOf(st,pid,{kind:'army',id:army.id}).length?[['airstrike','Air strike',!strikeReach(st,pid,{kind:'air',id:army.id}).ok]]:[]),['manage','Manage']]:fleet?[['move','Sail'],['blockade','Blockade',!war],...(knows(st,pid,BOMBARD_TECH)&&armyArtilleryPower(army)>0?[['bombard','Bombard',!barrageTargets(st,army).ok]]:[]),...(dronesOf(st,pid).length&&carriesDrones(army)?[['drones','Drones']]:[]),...(wingsOf(st,pid,{kind:'army',id:army.id}).length?[['airstrike','Air strike',!strikeReach(st,pid,{kind:'air',id:army.id}).ok]]:[]),...(army.order?[['hold','Hold position']]:[]),['manage','Manage']]:[['move','Move'],['attack','Attack',!war],['defend','Defend'],['raid','Raid',!war],...(frontPowers(st,pid).any?[['front',frontPowers(st,pid).fronts?'Front':'Trenches']]:[]),...(knows(st,pid,BOMBARD_TECH)&&armyArtilleryPower(army)>0?[['bombard','Bombard',!barrageTargets(st,army).ok]]:[]),...(dronesOf(st,pid).length&&carriesDrones(army)?[['drones','Drones']]:[]),['manage','Manage']]):[['build','Build',city.ruins],['recruit','Recruit',city.ruins||!!city.siege],...(nextCityLevel(st,ctx.id)?[['expand','Expand',this.probe({type:'upgrade_city',territoryId:ctx.id})!==true]]:[]),...(wingsOf(st,pid,{kind:'city',id:ctx.id}).length?[['airstrike','Air strike',!strikeReach(st,pid,{kind:'air',id:ctx.id,city:true}).ok]]:[]),...(st.territories[ctx.id]?.fieldWorks?.missile_site&&missilesOf(st,pid).length?[['missile','Missiles']]:[]),['govern','Govern'],['manage','Manage']];
    this.mcArch.innerHTML=actions.map(([key,label,disabled],i)=>'<button data-mc="'+key+'" aria-label="'+esc(label)+'" title="'+esc(label)+'" '+(disabled?'disabled':'')+'>'+this.mapCommandIcon(key)+'<small>'+esc(label)+'</small></button>').join('');
    const roman=n=>{let v=n,out='';for(const [k,l] of [[1000,'M'],[900,'CM'],[500,'D'],[400,'CD'],[100,'C'],[90,'XC'],[50,'L'],[40,'XL'],[10,'X'],[9,'IX'],[5,'V'],[4,'IV'],[1,'I']])while(v>=k){out+=l;v-=k;}return out;};
    const slot=(image,label,action,id,health,rank='')=>'<button class="mc-slot" data-mc="'+action+'" data-id="'+esc(id||'')+'" title="'+esc(label)+'" aria-label="'+esc(label)+'"><img class="mc-image" src="'+esc(image)+'" alt=""><span class="mc-caption">'+esc(label)+'</span>'+rank+(health===undefined?'':'<i class="mc-health" style="width:'+Math.max(0,Math.min(100,health))+'%"></i>')+'</button>';
    const empty='<span class="mc-slot mc-empty" aria-hidden="true"></span>';
    const officer=(gp,action,label,track='commander')=>'<button data-mc="'+action+'" title="'+esc(gp?.name||label)+'" aria-label="'+esc(gp?.name||label)+'">'+(gp?'<img class="mc-image" src="'+esc(portraitArt(gp,civ))+'" alt="">':this.mapCommandIcon('vacant'))+'<span class="mc-caption">'+esc(gp?.name||label)+'</span>'+(gp&&army?personRankDisplay(gp,civ,militaryBranch(army,UNIT_BY_ID),track):'')+'</button>';
    const row=(head,num,items,expand,plus)=>'<div class="mc-row">'+head+(expand?'<button class="mc-arrow" data-mc="expandRows" aria-expanded="'+ctx.expanded+'" aria-label="Expand command rows">'+(ctx.expanded?'⌄':'⌃')+'<b>'+num+'</b></button>':'<span class="mc-slot">'+num+'</span>')+items.concat(Array(Math.max(0,10-items.length)).fill(empty)).join('')+(plus?'<button class="mc-arrow mc-plus" data-mc="supportRows" aria-expanded="'+ctx.support+'" aria-label="Support units">'+(ctx.support?'⌄':'⌃')+'<b>+</b></button>':'<span></span>')+'</div>';
    const chunks=items=>{const r=[];for(let i=0;i<items.length;i+=10)r.push(items.slice(i,i+10));return r;};
    let rows=[];
    if(army){
      const unitSlots=(units,support)=>Object.entries(units||{}).flatMap(([u,n])=>{const d=UNIT_BY_ID[u];const attached=Boolean(isSupportUnit(u)||(fleet&&navalRole(d)==='transport')||(air&&airRole(d)==='recon'));if(!d||attached!==support)return [];const unique=uniqueUnitFor(st,pid,u);return Array.from({length:Math.max(0,Math.floor(n))},()=>slot(unitCardArt(d,civ,unique),unique?.name||d.name,'unit',u,Math.round((army.hp?.[u]??1)*100),rankDisplay('troop',rankInfo(army.xp?.[u]||0).rank+1,civ,militaryBranch(army,UNIT_BY_ID))));});
      const groups=commandGroups(st,army),all=unitSlots(army.units,false),support=unitSlots(army.units,true),main=st.greatPeople[army.generalId],canExpand=groups.length>1||all.length>10;
      const lead=officer(main,'officer',fleet?'Admiral':air?'Commander':'General');
      rows.push(row(lead,'I',ctx.expanded?unitSlots(groups[0]?.units||army.units,false).slice(0,10):all.slice(0,10),canExpand,support.length>0));
      if(ctx.expanded){
        const gList=groups.length?groups:[{officerId:army.generalId,units:army.units}];
        gList.forEach((g,i)=>{const parts=chunks(unitSlots(g.units,false));if(i===0)parts.shift();else if(!parts.length)parts.push([]);parts.forEach((items,j)=>rows.push(row(officer(st.greatPeople[g.officerId],'organization',i?'Unassigned':'Command',g.officerId===army.generalId?'commander':'officer'),roman(i+1)+(j||i===0?'·'+(i===0?j+2:j+1):''),items,false,false)));});
      }
      if(ctx.support)for(const items of chunks(support))rows.push(row(officer(null,'organization','Support'),'+',items,false,false));
    }else{
      const gov=st.greatPeople[st.territories[ctx.id]?.governorId],buildings=(city.buildings||[]).filter(u=>BUILDING_BY_ID[u]).map(u=>slot(buildingCardArt(BUILDING_BY_ID[u]),BUILDING_BY_ID[u].name,'build',u));
      const queue=(st.production?.[ctx.id]?.queue||[]).filter(q=>q.kind==='building'&&BUILDING_BY_ID[q.id]).map(q=>slot(buildingCardArt(BUILDING_BY_ID[q.id]),BUILDING_BY_ID[q.id].name+' · building','build',q.id,q.totalYears?100*(1-(q.yearsLeft||0)/q.totalYears):0));
      const pending=this.s.pending.filter(o=>o.type==='build'&&o.territoryId===ctx.id&&BUILDING_BY_ID[o.buildingId]).map(o=>slot(buildingCardArt(BUILDING_BY_ID[o.buildingId]),BUILDING_BY_ID[o.buildingId].name+' · queued','build',o.buildingId,0));
      const items=buildings.concat(queue,pending),parts=chunks(items);
      rows.push(row(officer(gov,'govern','Governor'),'I',parts[0]||[],parts.length>1,false));
      if(ctx.expanded)parts.slice(1).forEach((part,i)=>rows.push(row(officer(gov,'govern','Governor'),roman(i+2),part,false,false)));
    }
    const mates=army&&this.armyStack?.includes(army.id)?this.armyStack:null;
    if(army)rows.push('<div class="mc-title"><b>'+esc(army.name)+'</b>'+(mates?'<span>'+(mates.indexOf(army.id)+1)+' of '+mates.length+' here · tap again for the next</span>':'')+'</div>');
    this.mcBar.innerHTML=rows.join('');this.positionMapCommand();
  }
  positionMapCommand(){
    if(!this.mapCommand||!this.mcOverlay||this.mcOverlay.hidden)return;
    const ctx=this.mapCommand,m=this.map,root=this.root.getBoundingClientRect(),host=m.host.getBoundingClientRect(),nav=this.$('nav').getBoundingClientRect();
    this.mcBar.style.bottom=Math.max(0,root.bottom-nav.top+3)+'px';
    if(ctx.kind==='front'){this.mcArch.hidden=true;return;}
    let p=ctx.kind==='army'?m.badges.find(b=>b.armyId===ctx.id):null;
    if(!p){const tid=ctx.kind==='army'?this.st.armies[ctx.id]?.territoryId:ctx.id,g=geometry.byId.get(tid);if(g)p=m.toScreenFlat(g.lx,g.ly);}
    if(!p){this.mcArch.hidden=true;return;}
    const angle=m.tilt()*Math.PI/180,originY=m.H*.9,originX=m.W/2,v=p.y-m.oy-originY,k=1400/(1400-v*Math.sin(angle));
    const x=originX+(p.x-m.ox-originX)*k+host.left-root.left,y=originY+v*Math.cos(angle)*k+host.top-root.top;
    const hud=this.root.querySelector('.hud-top')?.getBoundingClientRect(),top=Math.max(0,(hud?.bottom||root.top)-root.top),bottom=this.mcBar.getBoundingClientRect().top-root.top;
    if(x<0||x>root.width||y<top||y>bottom){this.mcArch.hidden=true;return;}
    this.mcArch.hidden=false;const buttons=[...this.mcArch.children],many=buttons.length>5,radius=many?Math.min(136,Math.max(96,root.width*.32)):Math.min(111,Math.max(74,root.width*.25)),tall=many?Math.min(radius*.92,Math.max(80,bottom-top-54)):radius*.72,cx=Math.min(root.width-radius-25,Math.max(radius+25,x)),flip=y-top<tall&&bottom-y>tall,cy=flip?Math.min(bottom-tall-28,y+10):Math.max(top+tall+23,Math.min(bottom-28,y-10));
    this.mcArch.style.left=cx+'px';this.mcArch.style.top=cy+'px';
    buttons.forEach((b,i)=>{const half=many?1.5:1.14,a=buttons.length===1?0:-half+2*half*i/(buttons.length-1);b.style.left=Math.sin(a)*radius+'px';b.style.top=(flip?1:-1)*Math.cos(a)*tall+'px';});
  }
  mapCommandAction(action,id){
    const ctx=this.mapCommand;if(!ctx)return;
    if(action==='expandRows'||action==='supportRows'){const k=action==='expandRows'?'expanded':'support';ctx[k]=!ctx[k];this.renderMapCommand();return;}
    if(ctx.kind==='front'){if(action.startsWith('front:'))frontAction(this,action.slice(6),ctx.id);return;}
    if(ctx.kind==='city'){
      const tid=ctx.id;this.clearMapCommand();
      if(action==='airstrike'){this.startStrike({kind:'air',id:tid,city:true});return;}
      if(action==='missile'){const m=this.modal('MISSILES',placeName(this.st,tid),this.missileRows(tid),[['CLOSE','',null]]);m?.addEventListener?.('click',e=>{const b=e.target.closest('[data-a=missile]');if(!b)return;m.remove();this.startStrike({kind:'missile',id:tid,missile:b.dataset.m,nuclear:!!b.dataset.n});});return;}
      const a=({build:'city',recruit:'recruit-menu',expand:'city-expansion',govern:'choose-governor',manage:'city'})[action];
      if(a)this.onSheetClick({target:{closest:()=>({dataset:{a,t:tid}})}});return;
    }
    const a=this.st.armies[ctx.id];if(!a||a.owner!==this.s.playerId){this.clearMapCommand();return;}
    this.selArmy=a.id;this.selTerr=a.territoryId;
    if(['manage','officer','organization','unit'].includes(action)){
      this.clearMapCommand();this.tab.army=action==='organization'?'cmd':'roster';this.openPanel('army');
      if(action==='unit'&&id){const name=uniqueUnitFor(this.st,a.owner,id)?.name||UNIT_BY_ID[id]?.name;const cards=[...this.$('sheet-b').querySelectorAll('.roster-unit')];cards.find(c=>c.textContent.includes(name))?.scrollIntoView({block:'nearest'});}
      return;
    }
    if(action==='front'){const v=(this.frontViews||[]).find(x=>x.armies.includes(a.id));if(v)showFront(this,v.id);else startFront(this,a.id);return;}
    if(action==='bombard'){this.startBombard(a.id);return;}
    if(action==='drones'){this.clearMapCommand();const m=this.modal('DRONES',a.name,this.droneRows(a.id),[['CLOSE','',null]]);m?.addEventListener?.('click',e=>{const b=e.target.closest('[data-a=drone]');if(!b)return;m.remove();this.startStrike({kind:'drone',id:a.id,drone:b.dataset.m});});return;}
    if(action==='airstrike'){this.startStrike({kind:'air',id:a.id});return;}
    if(action==='hold'){const order={type:'army_stop',armyId:a.id};if(this.probe(order)!==true){this.toast('Cannot halt this formation.',true);return;}this.order(order);return;}
    if(action==='rebase'){
      const bases=Object.values(this.st.cities||{}).filter(c=>c.territoryId!==a.territoryId&&canRebaseAirGroup(this.st,a,c.territoryId));
      if(!bases.length){this.toast('No operational base within range.',true);return;}
      this.clearMapCommand();this.chooserList('Rebase air group',bases.map(c=>[c.territoryId,c.name]),tid=>this.order({type:'army_move',armyId:a.id,targetId:tid,stance:'move'}),true);return;
    }
    if(['superiority','cas','bombing'].includes(action)){
      // Existing air doctrine is national, not a fictitious independent squadron order.
      const result=this.s.commitImmediate(draft=>setAirMission(draft,this.s.playerId,action));
      this.toast(result?.ok?'National air mission: '+AIR_MISSIONS[action].name:result?.reason||'Mission unavailable.',!result?.ok);if(result?.ok)this.refresh();return;
    }
    this.startTargeting(a.id,action==='blockade'?'attack':action,this.fate||'occupy');
  }

  /* ---------- sheets ---------- */
  openPanel(k) {
    this.clearMapCommand();
    if (k === 'menu') { this.gameMenu(); return; }
    this.closeCampaignMenu();
    if (k !== 'research') this.closeTechPop();
    if (k !== 'realm') this.pickLeader = null;
    this.panel = k; this.$('sheet').classList.add('open'); this.renderSheet(); this.applySnap(); this.softGlow(); this.renderHud();
  }
  /** Soft pre-highlight: with one of your armies open, the enemy land it could reach glows faintly, before you pick an order. */
  softGlow() {
    let set = null; const st = this.st, pid = this.s.playerId;
    const a = this.panel === 'army' ? st.armies[this.selArmy] : null;
    if (a && a.owner === pid && !isFleet(a) && !this.targeting) {
      const prev = new Set([a.territoryId]); const q = [a.territoryId]; set = new Set();
      while (q.length && prev.size < 500) { const x = q.shift(); for (const n of neighbors(st, pid, x)) { if (prev.has(n) || !canEnter(st, pid, n)) continue; prev.add(n); const o = st.territories[n].owner; if (o && atWar(st, pid, o)) set.add(n); else q.push(n); } }
      if (!set.size) set = null;
    }
    if (this.map.soft !== set) { this.map.soft = set; this.map.dirty = true; }
  }
  /** Map panels (territory, army, city) are a bottom sheet with three heights, so the world stays visible above it. */
  isMapPanel() { return ['territory', 'army', 'cityview'].includes(this.panel); }
  applySnap(reframe = true) {
    const sh = this.$('sheet');
    if (this.isMapPanel()) { this.snap = this.snap || 'half'; sh.dataset.snap = this.snap; } else delete sh.dataset.snap;
    // Centered panels no longer need the camera shifted behind a docked drawer.
  }
  frameSelection() {
    if (!this.isMapPanel() || !this.selTerr) return;
    requestAnimationFrame(() => {
      const sh = this.$('sheet'), host = this.map.host; if (!host || !sh.classList.contains('open')) return;
      const land = document.documentElement.classList.contains('force-landscape') || (window.matchMedia('(orientation: landscape)').matches && !document.documentElement.classList.contains('force-portrait'));
      const hudB = parseFloat(getComputedStyle(this.root).getPropertyValue('--hud-b')) || 90;
      this.map.reveal(this.selTerr, land ? { top: hudB, right: host.clientWidth - sh.offsetLeft } : { top: hudB, bottom: host.clientHeight - sh.offsetTop });
    });
  }
  bindSheetDrag() {
    const g = this.$('sheet-grab'), order = ['peek', 'half', 'full']; let y0 = null, moved = false;
    const step = d => { const i = order.indexOf(this.snap || 'half') + d; if (i < 0) { this.closeSheet(); return; } this.snap = order[Math.min(2, i)]; this.applySnap(); };
    g.addEventListener('pointerdown', e => { y0 = e.clientY; moved = false; g.setPointerCapture(e.pointerId); });
    g.addEventListener('pointermove', e => { if (y0 != null && Math.abs(e.clientY - y0) > 6) moved = true; });
    g.addEventListener('pointerup', e => { if (y0 == null) return; const dy = e.clientY - y0; y0 = null; if (!this.isMapPanel()) return; if (moved && Math.abs(dy) > 24) step(dy < 0 ? 1 : -1); else if (!moved) { this.snap = this.snap === 'full' ? 'half' : this.snap === 'half' ? 'full' : 'half'; this.applySnap(); } });
    g.addEventListener('keydown', e => { if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); if (this.isMapPanel()) step(e.key === 'ArrowUp' ? 1 : -1); } else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (this.isMapPanel()) { this.snap = this.snap === 'full' ? 'half' : 'full'; this.applySnap(); } } });
  }
  closeSheet(keepSel) { this.pickLeader = null; this.closeTechPop(); this.panel = null; this.$('sheet').classList.remove('open'); this.map.soft = null; if (!keepSel) { this.map.selectedArmy = null; } this.map.dirty = true; this.renderHud(); }
  setTabs(list, key) {
    const cur = this.tab[key] && list.some(([k]) => k === this.tab[key]) ? this.tab[key] : list[0][0]; this.tab[key] = cur;
    this.$('sheet-tabs').classList?.toggle('phase6-folder-tabs',['realm','diplomacy'].includes(this.panel));
    this.$('sheet-tabs').innerHTML = list.map(([k, l]) => `<button data-tab="${k}" aria-pressed="${k === cur}">${l}</button>`).join('');
    const strip = this.$('sheet-tabs'), on = strip.querySelector?.('[aria-pressed="true"]');
    if (on && strip.scrollWidth > strip.clientWidth) strip.scrollLeft = Math.max(0, on.offsetLeft - (strip.clientWidth - on.offsetWidth) / 2); // the open tab stays in sight
    return cur;
  }
  renderPhase102Header() {
    const el=this.$('sheet-title')?.parentElement;if(!el)return;
    const p=this.panel,t=this.tab,rt=t.realm||'overview',a=this.st.armies?.[this.selArmy];
    const kind=p==='realm'?({overview:'realm',ambitions:'missions',decisions:'laws'}[rt]||rt):p==='military'?(t.military==='fleet'?'navy':t.military==='air'?'air':'military'):p==='army'?(t.army==='cmd'?'army-organization':t.army==='orders'?(a&&isFleet(a)?'navy':a&&isAirGroup(a)?'air':'army-orders'):'army-roster'):p||'realm';
    el.style.setProperty('--phase9-era-header','url("'+phase102Header(kind,this.player().eraId)+'")');
    const era=this.player().eraId;
    const fonts={ancient:'Georgia,serif',bronze:'Georgia,serif',iron:'Palatino,Georgia,serif',medieval:'Palatino,Georgia,serif',renaissance:'Baskerville,Georgia,serif',industrial:'Georgia,serif',modern:'Arial,sans-serif',future:'Arial,sans-serif'};
    el.dataset.era=era;
    el.style.backgroundImage='linear-gradient(90deg,rgba(12,15,18,.88),rgba(12,15,18,.30),rgba(12,15,18,.78)),var(--phase9-era-header)';
    el.style.backgroundSize='cover';
    el.style.backgroundPosition='center';
    el.style.minHeight='54px';
    const title=this.$('sheet-title');
    title.style.fontFamily=fonts[era]||fonts.ancient;
    title.style.fontSize='clamp(17px,2.7vw,23px)';
    title.style.fontWeight='700';
    title.style.letterSpacing=era==='future'?'0.10em':'0.035em';
    title.style.textShadow='0 2px 4px #000';
    title.style.color='#fff4d7';
  }
  renderSheet() {
    if (this.panel === 'cityview') { this.rerenderCity?.(); return; }
    try { this.renderSheetInner(); } catch (err) {
      // a panel that fails to draw must not take the turn loop down with it
      console.error(`Panel '${this.panel}' failed to render`, err);
      this.$('sheet-b').innerHTML = '<p class="note">This panel could not be shown. Close it and try again.</p>';
    }
  }
  renderSheetInner() {
    const p = this.panel; if (!p) return;
    this.$('sheet-tabs').innerHTML = '';
    const fn = { territory: this.vTerritory, army: this.vArmy, realm: this.vRealm, cities: this.vCities, military: this.vMilitary, research: this.vResearch, diplomacy: this.vDiplomacy, news: this.vNews, armory:this.vArmory, victory: ()=>['Victory Paths',this.campaignPageHtml('victory',this.vVictoryProgress())], history: ()=>['World History',this.campaignPageHtml('history',this.vChronicle())], 'era-map': ()=>['Era Map',this.campaignPageHtml('era-map',this.vAges())] }[p];
    const [title, html] = fn.call(this); this.renderPhase102Header?.(); if (p === 'research' && this.root.querySelector('.tpop-bg')) this.showTechPop(this.selTech);
    const sc = this.$('sheet-b').querySelector('[data-scroll="tree"]'); const keep = sc ? [sc.scrollLeft,sc.scrollTop] : null; const keepTab = this.tab.research;
    this.$('sheet-title').textContent = title; this.$('sheet-title').classList?.toggle('long', title.length > 11); this.$('sheet-b').innerHTML = html;
    const pool = this.$('sheet-b').querySelector?.('#talent-pool'); if (pool?.addEventListener) pool.addEventListener('toggle', () => { this.talentPoolOpen = pool.open; });
    const sc2 = this.$('sheet-b').querySelector('[data-scroll="tree"]');
    if (sc2) { if (keep != null && keepTab === this.treeTab) {sc2.scrollLeft=keep[0];sc2.scrollTop=keep[1];} else {const n=sc2.querySelector('.tc.current')||sc2.querySelector('.tc.open');if(n){const p=n.closest('.phase6-tech-node')||n;const z=this.techZoom||1;sc2.scrollLeft=Math.max(0,p.offsetLeft*z-40);sc2.scrollTop=Math.max(0,p.offsetTop*z-20);}} this.treeTab = this.tab.research;
      // Two-finger zoom stays local to the tech graph; single-finger scrolling remains native.
      if (sc2.addEventListener) {
        let pinch=null;
        const distance=t=>Math.hypot(t[0].clientX-t[1].clientX,t[0].clientY-t[1].clientY);
        sc2.addEventListener('touchstart',e=>{if(e.touches.length!==2)return;const rect=sc2.getBoundingClientRect(),t=e.touches;pinch={d:Math.max(1,distance(t)),z:this.techZoom||1,x:(t[0].clientX+t[1].clientX)/2-rect.left,y:(t[0].clientY+t[1].clientY)/2-rect.top,left:sc2.scrollLeft,top:sc2.scrollTop};},{passive:true});
        sc2.addEventListener('touchmove',e=>{if(!pinch||e.touches.length!==2)return;if(e.cancelable)e.preventDefault();const z=Math.max(.65,Math.min(1.25,pinch.z*distance(e.touches)/pinch.d)),ratio=z/pinch.z;this.techZoom=z;const graph=sc2.querySelector('.phase6-tree');if(graph)graph.style.zoom=String(z);sc2.scrollLeft=(pinch.left+pinch.x)*ratio-pinch.x;sc2.scrollTop=(pinch.top+pinch.y)*ratio-pinch.y;const label=this.$('sheet-b').querySelector('[data-a="tech-zoom"][data-step="0"]');if(label)label.textContent=Math.round(z*100)+'%';},{passive:false});
        const finish=()=>{pinch=null;};sc2.addEventListener('touchend',finish);sc2.addEventListener('touchcancel',finish);
      }
    }
  }
  pendingFor(pred) { return this.s.pending.filter(pred); }

  vTerritory() {
    const st = this.st, tid = this.selTerr, t = st.territories[tid], mt = terr(tid), pid = this.s.playerId;
    const city = st.cities[tid]; const owner = t.owner ? st.civilizations[t.owner] : null;
    const mine = t.owner === pid;
    const tTab = mine ? this.setTabs([['actions', 'CITY'], ['works', 'BUILD'], ['info', 'DETAILS']], 'territory') : 'info';
    const marchableGarrison = Object.entries(city?.garrison || {}).reduce((sum, [u, n]) => sum + (u !== 'militia' && !UNIT_BY_ID[u]?.naval && (!isSupportUnit(u) || maxSupportUnits(st, pid) > 0) && n > 0 ? n : 0), 0);
    const quickBar = mine ? `<div class="acts compact-bar"><button class="act sm primary" data-a="city" data-t="${tid}"><img src="${phase102Emblem('cities',this.player().eraId)}" alt="" style="width:22px;height:22px;object-fit:contain;vertical-align:middle"> CITY</button><button class="act sm" data-a="recruit-menu" data-t="${tid}">⚔ RECRUIT</button>${marchableGarrison > 0 ? `<button class="act sm" data-a="form-menu" data-t="${tid}">⚑ RAISE ARMY</button>` : ''}${city?.ruins ? `<button class="act sm primary" data-a="order" data-o='${JSON.stringify({ type: 'rebuild_ruins', territoryId: tid })}'>🔨 REBUILD</button>` : ''}</div>` : '';
    const summaryStrip = `<div class="stat-strip"><span>${mt.terrain[0].toUpperCase() + mt.terrain.slice(1)}${mt.coastal ? ' · ⚓' : ''}</span><span>👥 ${ppl(st, t)}/${pplN(capacity(st, tid) * scaleOf(st, t))}</span>${city && t.owner ? `<span>${city.ruins ? '🏚 Ruins' : '🏛 ' + cityLevelInfo(city.level).name}${city.walls ? ' · 🏰' + city.walls : ''}</span>` : ''}${t.roads >= 2 ? '<span>🚂 Rail</span>' : t.roads > 0 ? '<span>🛤 Road</span>' : ''}</div>`;
    if (mine && tTab === 'actions') {
      const y = territoryYield(st, tid), pace = civPace(st, this.s.playerId);
      let h = summaryStrip + quickBar;
      if (t.revolt) h += `<div class="sec">PROVINCE IN REVOLT</div><p class="note">Rebel strength: ${fmt(t.revolt.strength)} units. ${esc((t.revolt.causes || []).join(' · '))}</p>`;
      h += `<div class="yield-strip"><span>${ICON.food}${fmt((y.food - y.foodUse) * pace)}</span><span>${ICON.wood}${fmt(y.wood * pace)}</span><span>${ICON.stone}${fmt(y.stone * pace)}</span><span>${ICON.gold}${fmt(y.gold * pace)}</span></div>`;
      if (city?.siege) h += siegeBox(st, city, t);
      h += canalPanelHtml(st, pid, tid, this.optionCtx());
      if ((t.integration ?? 100) < 100) { const o = { type: 'integrate', territoryId: tid }; const v = this.probe(o); h += `<div class="row"><div class="main"><b>INTEGRATE · ${Math.round(t.integration)}%</b><span class="cost">✶${orderCost(st, { ...o, civId: pid }).influence} · +${INFLUENCE_COSTS.integrateStep}%</span></div><button class="act sm primary" data-a="order" data-o='${JSON.stringify(o)}' ${v !== true ? 'disabled' : ''}>INTEGRATE</button></div>`; }
      if (marchableGarrison > 1) {
        const keepPct = this.garrisonKeepPct ?? 0;
        h += `<div class="slider-card"><div class="sl-h"><span>⚑ RAISE ARMY GARRISON KEEP</span><b id="garr-keep-val">${keepPct === 0 ? 'All march' : `Keep ${keepPct}% on walls`}</b></div><input id="garr-keep-sl" type="range" min="0" max="75" step="25" value="${keepPct}"></div>`;
      }
      return [city && t.owner ? city.name : mt.name, h];
    }
    if (mine && tTab === 'works') return [city && t.owner ? city.name : mt.name, summaryStrip + this.vTerritoryWorks(tid)];
    let h = `<dl class="kv"><dt>OWNER</dt><dd class="flag-inline">${owner ? `${flagSvg(owner, 'sm')}${esc(owner.displayName)}${owner.isTribe ? ' (tribe)' : ''}` : 'Unclaimed'}</dd>
      <dt>TERRAIN</dt><dd>${mt.terrain[0].toUpperCase() + mt.terrain.slice(1)}${mt.coastal ? ' · coastal' : ''} · fertility ${mt.fertility}</dd>
      <dt>POPULATION</dt><dd>${ppl(st, t)} / ${pplN(capacity(st, tid) * scaleOf(st, t))} capacity</dd>
      ${(() => { const dep = depositsOf(mt).filter(id => knows(st, pid, STRATEGIC_BY_ID[id].reveal)); if (!dep.length) return ''; return `<dt>DEPOSITS</dt><dd>${dep.map(id => { const R = STRATEGIC_BY_ID[id]; const ext = city?.buildings.includes(R.extract); return `${ICON[id]} ${R.name}${ext ? ' (×2)' : mine ? ` · <span class="why">build a ${BUILDING_BY_ID[R.extract]?.name ?? R.extract} to double</span>` : ''}`; }).join('<br>')}</dd>`; })()}
      ${t.faith ? `<dt>FAITH</dt><dd>${esc(FAITH_BY_ID[t.faith]?.name)}${owner?.faith && owner.faith !== t.faith ? ' · <span class="why">not the state faith</span>' : ''}</dd>` : ''}
      ${t.owner ? `<dt>CULTURE</dt><dd>${esc(cultureName(st, t))}${t.integration < 100 ? ` · <span class="why">${Math.round(t.integration)}% productive (integrating)</span>` : ''}</dd>` : ''}
      ${city && t.owner ? `<dt>CITY</dt><dd>${esc(city.name)} · ${city.ruins ? 'ruins' : cityLevelInfo(city.level).name}${city.walls ? ` · walls ${city.walls}` : ''}${city.siege ? ' · <span class="why">BESIEGED</span>' : ''}</dd>` : ''}
      ${t.governorId ? `<dt>GOVERNOR</dt><dd>${esc(st.greatPeople[t.governorId]?.name)}</dd>` : ''}
      ${t.roads >= 2 ? '<dt>RAILWAY</dt><dd>Armies ride five territories a turn</dd>' : t.roads > 0 ? `<dt>ROAD</dt><dd>${knows(st, pid, 'engineering') ? 'Paved road' : 'Road'} · armies march faster</dd>` : ''}
      ${t.blockadedBy ? `<dt>BLOCKADE</dt><dd><span class="why">${esc(st.civilizations[t.blockadedBy]?.displayName)} galleys lie offshore</span></dd>` : ''}</dl>`;
    if (city?.siege && t.owner) h += siegeBox(st, city, t);
    h += canalPanelHtml(st, pid, tid, this.optionCtx());
    if (mine) {
      const y = territoryYield(st, tid), pace = civPace(st, this.s.playerId);
      const prev=this.phase104PreviousState,py=prev?.territories?.[tid]?.owner===pid?territoryYield(prev,tid):null,pp=prev?civPace(prev,pid):pace;
      const trend=(a,b)=>b==null?'—':a>b+0.001?'▲':a<b-0.001?'▼':'•';const rows=[['gold','Income',y.gold*pace,py?py.gold*pp:null],['food','Net food',(y.food-y.foodUse)*pace,py?(py.food-py.foodUse)*pp:null],['wood','Wood',y.wood*pace,py?py.wood*pp:null],['stone','Stone',y.stone*pace,py?py.stone*pp:null],['manpower','Population',t.pop,prev?.territories?.[tid]?.pop]];
      h+='<div class="sec">TERRITORY STATISTICS</div><div class="phase104-territory-stats">'+rows.map(([k,label,val,before])=>'<div>'+ICON[k]+'<span>'+label+'</span><b>'+esc(k==='manpower'?ppl(st,t):fmt(val))+'</b><strong class="'+(trend(val,before)==='▲'?'p7-up':trend(val,before)==='▼'?'p7-down':'')+'">'+trend(val,before)+'</strong></div>').join('')+'</div><div class="sec">TOWNS · '+townsOf(st,tid).length+'</div>'+townsOf(st,tid).map(town=>'<div class="row"><div class="main"><b>'+esc(town.name||townSites(tid)[town.site]?.n||'Town')+'</b><span>'+esc(TOWN_LEVELS[town.level-1]?.name||'Town')+'</span></div></div>').join('');
    } else if (!t.owner) {
      const queuedSettles = this.pendingFor(o => o.type === 'settle').length;
      const sc = settleCost(Object.values(st.territories).filter(x => x.owner === pid).length + queuedSettles, adminCapacity(st, pid).capacity);
      const queued = this.pendingFor(o => o.type === 'settle' && o.territoryId === tid).length;
      const v = validateOrder({ type: 'settle', civId: pid, territoryId: tid, orderId: 'probe', expectedTurn: st.turn }, st, this.s.pending);
      h += `<div class="sec">SETTLE</div><p class="note">Found a village here. Its ${ppl(st, t)} people join your nation.</p><div class="row"><div class="main"><b>FOUND A VILLAGE</b><span class="cost">${costText(sc)}k</span>${v !== true && !queued ? `<span class="why">${esc(v)}</span>` : ''}</div>${queued ? '<span class="pill queued">QUEUED</span>' : `<button class="act primary" data-a="settle" data-t="${tid}" ${v !== true ? 'disabled' : ''}>SETTLE</button>`}</div>`;
      if (knows(st, pid, 'cartography')) {
        const o = { type: 'colonize', territoryId: tid }; const cv = this.probe(o); const cq = this.pendingFor(p => p.type === 'colonize' && p.territoryId === tid).length;
        h += `<div class="row"><div class="main"><b>SEND COLONISTS</b><span>Found a colony from one of your ports. Colonies ship colonial goods home.</span><span class="cost">${costText(COLONY.cost)}k</span>${cv !== true && !cq ? `<span class="why">${esc(cv)}</span>` : ''}</div>${cq ? '<span class="pill queued">QUEUED</span>' : `<button class="act" data-a="order" data-o='${JSON.stringify(o)}' ${cv !== true ? 'disabled' : ''}>COLONIZE</button>`}</div>`;
      }
    } else if (owner) {
      const rel = st.diplomacy[pairKey(pid, owner.id)];
      if (rel?.status === 'war' && strikeWeapon(st, pid)) { const o = { type: 'wmd_strike', territoryId: tid }; const v = this.probe(o); h += `<div class="row"><div class="main"><b>${strikeWeapon(st, pid) === 'orbital_bombardment' ? 'ORBITAL STRIKE' : 'FUSION STRIKE'} ☢</b><span>Kill most of the people here, wreck the city and the armies in it. Moves the Doomsday Clock ${DOOM.strikeClock[strikeWeapon(st, pid)]} points; every nation will hate you.</span><span class="cost">${costText(orderCost(st,{...o,civId:pid}))}</span>${v !== true ? `<span class="why">${esc(v)}</span>` : ''}</div><button class="act danger" data-a="wmd" data-t="${tid}" ${v !== true ? 'disabled' : ''}>STRIKE</button></div>`; }
      if (rel?.status === 'war' && knows(st, pid, 'strategic_bombing') && city) { const o = { type: 'set_bomb_target', territoryId: tid }; h += `<div class="acts"><button class="act danger" data-a="order" data-o='${JSON.stringify(o)}'>BOMB THIS CITY</button></div>`; }
      if (!mine && this.player().eraId === 'future' && knows(st, pid, 'orbital_mechanics')) {
        const opsHtml = GALACTIC_OPS.map(op => {
          const cost = galacticOpCost(st, pid, op.id);
          const eligibility = galacticOpEligibility(st, pid, tid, op.id);
          const canExecute = eligibility === true;
          return `<div class="row"><div class="main"><b>${op.icon} ${esc(op.name)}</b><span class="cost">${Object.entries(cost).map(([key,amount])=>`${fmt(amount)} ${esc(key[0].toUpperCase()+key.slice(1))}`).join(" · ")}</span><span>${esc(op.text)}</span>${canExecute ? '' : `<span class="why">${esc(eligibility)}</span>`}</div><button class="act sm danger" data-a="galactic-op" data-op="${op.id}" data-t="${tid}" ${canExecute ? '' : 'disabled'}>EXECUTE</button></div>`;
        }).join('');
        h += `<div class="sec">GALACTIC OPERATIONS</div><p class="note">Future-era theatre actions. Operations require Orbital Mechanics, a hostile target, and a declared war; individual actions also require the listed resources and any special orbital conditions.</p>${opsHtml}`;
      }
      h += provinceSaleHtml(st, pid, tid, this.optionCtx());
      h += `<div class="acts"><button class="act" data-a="nation" data-c="${owner.id}">${esc(owner.displayName.toUpperCase())}</button></div><p class="note">Relations: ${rel?.status === 'war' ? '<span class="pill war">WAR</span>' : rel?.status === 'alliance' ? '<span class="pill ally">ALLIED</span>' : 'peace'} · opinion ${Math.round(rel?.opinion ?? 0)}</p>`;
    }
    return [city && t.owner ? city.name : mt.name, h];
  }
  vTerritoryWorks(tid) {
    const st=this.st,pid=this.s.playerId,t=st.territories[tid],pace=civPace(st,pid);let h='';
      if (knows(st, pid, 'the_wheel') && !(t.roads > 0)) {
        const o = { type: 'build_road', territoryId: tid }; const v = this.probe(o); const queued = (st.production[tid]?.queue ?? []).some(q => q.kind === 'road');
        h += `<div class="row"><div class="main"><b>🛤 BUILD ROAD</b><span class="cost">${costText(ROAD.cost)} · ${Math.max(1, Math.ceil(ROAD.years / pace))}t</span></div>${queued ? '<span class="pill queued">BUILDING</span>' : `<button class="act sm" data-a="order" data-o='${JSON.stringify(o)}' ${v !== true ? 'disabled' : ''}>BUILD</button>`}</div>`;
      }
      if (knows(st, pid, 'railways') && t.roads === 1) {
        const o = { type: 'build_rail', territoryId: tid }; const v = this.probe(o); const queued = (st.production[tid]?.queue ?? []).some(q => q.kind === 'rail');
        h += `<div class="row"><div class="main"><b>🚂 LAY RAILWAY</b><span class="cost">${costText(RAIL.cost)} · ${Math.max(1, Math.ceil(RAIL.years / pace))}t</span></div>${queued ? '<span class="pill queued">BUILDING</span>' : `<button class="act sm" data-a="order" data-o='${JSON.stringify(o)}' ${v !== true ? 'disabled' : ''}>BUILD</button>`}</div>`;
      }
      if (knows(st, pid, 'the_wheel') && tid !== this.player().capitalId) h += `<div class="acts"><button class="act sm" data-a="road-home" data-t="${tid}">🛤 ROAD TO CAPITAL</button>${knows(st, pid, 'railways') ? `<button class="act sm" data-a="rail-home" data-t="${tid}">🚂 RAIL TO CAPITAL</button>` : ''}</div>`;
      const curEraIdx = ERA_BY_ID[this.player().eraId]?.index ?? 0;
      const availFW = FIELD_WORKS.filter(w => !w.requires || knows(st,pid,w.requires));
      if (availFW.length) {
        const fwState = t.fieldWorks || {};
        h += `<div class="sec">FORTIFICATIONS</div><div class="acts">` + availFW.map(w => {
          const lv = fwState[w.id] || 0, max = w.maxLevel || 1, done = lv >= max, form = fieldWorkTier(st, pid, w.id);
          return `<button class="act sm ${lv > 0 ? 'primary' : ''}" data-a="build-fw" data-t="${tid}" data-fw="${w.id}" title="${esc(form.text)}" ${done ? 'disabled' : ''}>${w.icon} ${esc(form.name.toUpperCase())}${max > 1 ? ` ${lv}/${max}` : done ? ' ✓' : ''}</button>`;
        }).join('') + `</div>`;
      }
      if (t.fieldWorks?.missile_site && missilesOf(st, pid).length) h += this.missileRows(tid);
    return h||'<p class="note">No available roads or territory improvements.</p>';
  }
  vTrainingQueue(tid) {
    const st=this.st, pace=civPace(st,this.s.playerId);
    const queued=(st.production[tid]?.queue||[]).filter(it=>it.kind==='unit'&&UNIT_BY_ID[it.id]);
    const pending=this.pendingFor(o=>o.territoryId===tid&&o.type==='recruit'&&UNIT_BY_ID[o.unitId]);
    const card=(id,count,extra)=>'<div class="qi" style="min-width:104px;text-align:center"><img src="'+unitCardArt(UNIT_BY_ID[id],this.player(),uniqueUnitFor(st,this.s.playerId,id))+'" alt="" loading="lazy" style="width:90px;height:58px;object-fit:contain">'+extra+'<b style="display:block;white-space:normal">'+esc(count+'× '+UNIT_BY_ID[id].name)+'</b></div>';
    return '<div class="sec">IN TRAINING</div><div class="qstrip">'+(queued.map(it=>card(it.id,it.count,'<small>'+Math.max(1,Math.ceil((it.yearsLeft||0)/pace))+' turns</small><div class="bar"><i style="width:'+Math.max(0,Math.min(100,it.totalYears?100*(1-(it.yearsLeft||0)/it.totalYears):0))+'%"></i></div>')).join('')+pending.map(o=>card(o.unitId,o.count,'<button class="mini" data-a="cancel" data-id="'+esc(o.orderId)+'">UNDO</button>')).join('')||'<p class="note">No regiments in training.</p>')+'</div>';
  }
  vCity(tid) {
    const st = this.st, t = st.territories[tid], city = st.cities[tid], pid = this.s.playerId, pace = civPace(st, this.s.playerId);
    const q = (st.production[tid]?.queue ?? []).filter(it=>it.kind!=='unit'); const lv = cityLevelInfo(city.level);
    const slotsUsed = buildingSlotCount(city.buildings); const reservedSlots = buildingSlotCount(projectedBuildings(st,tid,this.s.pending));
    const govGp = t.governorId ? st.greatPeople[t.governorId] : null; let h = cityTabs(tid, 'build') + `<div class="city-banner"><img onerror="this.style.display='none'" src="${cityBannerArt(city, terr(tid),this.player().eraId,cityCulture(this.player(),tid))}" alt=""><div class="cb-ov"></div><div class="cb-content"><div class="cb-left">${flagSvg(this.player(), 'sm')}<div><b>${esc(city.name)} <button class="phase6-pencil" data-a="rename" data-kind="city" data-id="${tid}" aria-label="Rename city">✎</button></b><span>${city.ruins ? 'Ruins' : lv.name} · ${ppl(st, t)} people</span></div></div><div class="ch-stats"><span title="Garrison">⚔ ${unitCount(city.garrison) || 0}</span>${city.walls ? `<span title="Walls">🏰 ${WALL_NAME[city.walls]}</span>` : ''}<span title="Slots">▦ ${slotsUsed}/${lv.slots}</span></div></div><button class="cb-gov" data-a="choose-governor" data-t="${tid}" aria-label="Manage governor">${govGp?.alive?`<img onerror="this.style.display='none'" src="${portraitArt(govGp, this.player())}" alt=""><span>${esc(govGp.name)}</span>`:'<span>APPOINT GOVERNOR</span>'}</button><button class="act sm" style="position:absolute;right:8px;bottom:5px;z-index:2" data-a="automation-management">AUTO</button><button class="act sm" style="position:absolute;left:6px;top:5px;z-index:2" data-a="goto" data-t="${tid}" aria-label="Locate city">${p7Icon('view')}</button></div>`;

    if (city.siege) h += siegeBox(st, city, t);
    if (city.ruins) {
      const v = validateOrder({ type: 'rebuild_ruins', civId: pid, territoryId: tid, orderId: 'probe', expectedTurn: st.turn }, st, this.s.pending);
      return h + `<div class="row"><div class="main"><b>REBUILD</b><span class="cost">${costText(orderCost(st, { type: 'rebuild_ruins' }))}</span></div><button class="act primary" data-a="order" data-o='${JSON.stringify({ type: 'rebuild_ruins', territoryId: tid })}' ${v !== true ? 'disabled' : ''}>REBUILD</button></div>`;
    }
    // the city's buildings as tiles (built, under construction, empty slots)
    const avail = availableBuildings(st, tid);
    const upgradeOf = (id) => avail.find(b => buildingSupersedes(b.id,id));
    const building = q.filter(it => it.kind === 'building').map(it => it.id);
    const tiles = city.buildings.map(b => { const d = BUILDING_BY_ID[b]; const up = upgradeOf(b); return `<div class="tile imperial-building"><img src="${buildingCardArt(d)}" alt="" loading="lazy"><i>${bIcon(d)}</i><b>${esc(d.name)}</b>${up ? `<em>▲ ${esc(up.name)}</em>` : ''}</div>`; });
    for (const id of building) tiles.push(`<div class="tile building"><i>${bIcon(BUILDING_BY_ID[id])}</i><b>${esc(BUILDING_BY_ID[id].name)}</b><em>building…</em></div>`);
    for (let i = reservedSlots; i < lv.slots; i++) tiles.push(`<div class="tile empty"><i>＋</i><b>Empty slot</b></div>`);
    h += `<div class="sec">BUILDINGS</div><div class="tiles">${tiles.join('')}</div>`;
    // queue strip
    const pend = this.pendingFor(o => o.territoryId === tid && ['build', 'upgrade_city'].includes(o.type));
    if (q.length || pend.length) {
      h += `<div class="sec">QUEUE</div><div class="qstrip">` + q.map(it => { const name = it.kind === 'building' ? BUILDING_BY_ID[it.id].name : it.kind === 'unit' ? `${it.count}× ${UNIT_BY_ID[it.id].name}${it.toArmyId?' → '+(st.armies[it.toArmyId]?.name||'Army'):' → Garrison'}` : it.kind === 'road' ? 'Road' : it.kind === 'rail' ? 'Railway' : `Grow to ${CITY_LEVELS.find(c => c.level === it.level)?.name ?? 'next level'}`; const icon = it.kind === 'building' ? bIcon(BUILDING_BY_ID[it.id]) : it.kind === 'unit' ? (ROLES[UNIT_BY_ID[it.id].role]?.icon ?? '⚔') : it.kind === 'road' || it.kind === 'rail' ? '🛤' : '⬆'; const pct = it.totalYears ? Math.round(100 * (1 - (it.yearsLeft ?? 0) / it.totalYears)) : 0; return `<div class="qi"><i>${icon}</i><b>${esc(name)}</b>${it.auto ? '<em>AUTO</em>' : ''}<div class="bar"><i style="width:${Math.min(100, pct)}%"></i></div></div>`; }).join('')
        + pend.map(o => `<div class="qi pend"><i>${o.type === 'build' ? bIcon(BUILDING_BY_ID[o.buildingId]) : o.type === 'recruit' ? unitIcon(UNIT_BY_ID[o.unitId]) : '⬆'}</i><b>${esc(o.type === 'build' ? BUILDING_BY_ID[o.buildingId].name : o.type === 'recruit' ? `${o.count}× ${UNIT_BY_ID[o.unitId].name}${o.toArmyId?' → '+(st.armies[o.toArmyId]?.name||'Army'):' → Garrison'}` : 'City growth')}</b><button class="mini" data-a="cancel" data-id="${o.orderId}">UNDO</button></div>`).join('') + `</div>`;
    }
    h += overtimeRowHtml(st, pid, tid, this.optionCtx());
    // construction cards: upgrades first, then what fits, then what is locked
    const cards = avail.map(b => ({ b, v: validateOrder({ type: 'build', civId: pid, territoryId: tid, buildingId: b.id, orderId: 'probe', expectedTurn: st.turn }, st, this.s.pending) }))
      .sort((x, y) => (y.v === true) - (x.v === true) || Number(city.buildings.some(id=>buildingSupersedes(y.b.id,id))) - Number(city.buildings.some(id=>buildingSupersedes(x.b.id,id))) || x.b.name.localeCompare(y.b.name));
    h += `<div class="sec">CONSTRUCT · TAP TO BUILD</div>` + (cards.length ? `<div class="cards">` + cards.map(({ b, v }) => { const turns = Math.max(1, Math.ceil(b.years / pace)); return `<button class="card art-card bldg-card ${v === true ? '' : 'off'}" data-a="order" data-o='${JSON.stringify({ type: 'build', territoryId: tid, buildingId: b.id })}' ${v !== true ? 'disabled' : ''}><div class="card-art"><img onerror="this.style.display='none'" src="${buildingCardArt(b)}" alt="" loading="lazy"><span class="art-ic">${bIcon(b)}</span></div><div class="card-body"><b>${esc(b.name)}${city.buildings.some(id=>buildingSupersedes(b.id,id)) ? ' <em>▲</em>' : ''}</b><span>${esc(b.text)}</span><small>${costText(BUILDING_BY_ID[b.id] ? buildingCostFor(this.st, this.s.playerId, b.id) : b.cost)} · ${turns}t</small>${v !== true ? `<small class="why">${esc(v)}</small>` : ''}</div></button>`; }).join('') + `</div>` : '<p class="note">No buildings available. Grow the city or research new technologies.</p>');
    h += `<div class="sec">ROADS &amp; IMPROVEMENTS</div>` + this.vTerritoryWorks(tid);
    h += `<div class="sec">WONDERS</div>` + this.vCityWonders(tid,true);
    return h;
  }
  /** Satellite towns along this territory's roads (5 Dec 2026). */
  townsSection(tid) {
    const st = this.st, sites = townSites(tid); if (!sites.length) return '';
    const mt = terr(tid), towns = townsOf(st, tid), slots = townSlots(st, tid), pid = this.s.playerId;
    const townCiv = st.civilizations[st.territories[tid]?.owner];
    const focusIcon = (id, f) => `<img src="${townFocusBadgePath(id)}" width="18" height="18" alt="" style="vertical-align:middle;object-fit:contain"> ${esc(f.name)}`;
    const artThumb = (town, status = null) => { const p = townArtPaths(townCiv, tid, town, status); return `<span style="position:relative;display:inline-block;flex:0 0 52px;width:52px;height:52px"><img data-packed-town="${p.packedPath}" ${p.base?`src="${p.base}"`:``} width="52" height="52" alt="" style="object-fit:contain">${p.overlay ? `<img src="${p.overlay}" width="52" height="52" alt="" style="position:absolute;inset:0">` : ''} </span>`; };
    const pace = civPace(st, pid); // flat yields are per year in the economy: show them per turn
    const effText = (m, sign = '+') => Object.entries(m).filter(([k]) => TOWN_EFFECT_LABEL[k]).map(([k, v]) => `${sign}${fmtEff(k, PCT_KEYS.has(k) || k === 'stability' || k === 'tradeRoutes' || k === 'startRank' ? v : v * pace)} ${TOWN_EFFECT_LABEL[k]}`).join(', ');
    const focusChips = (mk, current) => Object.entries(TOWN_FOCI).filter(([id, f]) => id !== current && (!f.coastal || mt.coastal)).map(([id, f]) => {
      const o = mk(id); const v = this.probe(o);
      return `<button class="act sm" data-a="order" data-o='${JSON.stringify(o)}' ${v !== true ? `disabled title="${esc(v)}"` : `title="${esc(f.text)}"`}>${focusIcon(id, f)}</button>`;
    }).join('');
    let h = `<div class="sec">TOWNS · ${towns.length}/${slots} OF ${sites.length} SITES</div><p class="note">Towns grow along the roads. Your city supports ${slots} town${slots === 1 ? '' : 's'}; a town grows no larger than the city. Each focus yields more as the town grows, has needs, and unlocks a bonus at Town and City.</p>`;
    sites.forEach((site, i) => {
      const town = townAt(st, tid, i);
      const pend = this.pendingFor(o => o.territoryId === tid && o.site === i && ['found_town', 'upgrade_town', 'set_town_focus'].includes(o.type));
      const pendTag = pend.length ? `<span class="pill queued">QUEUED</span><button class="mini" data-a="cancel" data-id="${pend[0].orderId}">UNDO</button>` : '';
      if (town) {
        const f = TOWN_FOCI[town.focus], lvl = TOWN_LEVELS[town.level - 1];
        const bonuses = [2, 3].map(l => f.bonus[l] ? `${town.level >= l ? '✓' : '○'} ${esc(f.bonus[l].name)} (${esc(TOWN_LEVELS[l - 1].name)}): ${esc(effText(f.bonus[l].effects))}` : '').filter(Boolean).join('<br>');
        h += `<div class="row grow">${artThumb(town, pend.some(o=>o.type==='upgrade_town') ? 'under_construction' : null)}<div class="main"><b>${esc(site.n)} · ${esc(lvl.name)} · ${focusIcon(town.focus,f)}</b><span>${esc(effText(townEffects(town)))}${Object.keys(townNeeds(town)).length ? ` · needs ${esc(effText(townNeeds(town), '−'))}` : ''} per turn</span><span class="note">${bonuses}</span>`;
        if (town.level < TOWN_MAX_LEVEL) {
          const o = { type: 'upgrade_town', territoryId: tid, site: i }; const v = this.probe(o);
          h += `<span class="cost">Grow to ${esc(TOWN_LEVELS[town.level].name)}: ${costText(upgradeTownCost(st, pid, town.level + 1))}</span>${v !== true && !pend.length ? `<span class="why">${esc(v)}</span>` : ''}</div>${pendTag || `<button class="act primary" data-a="order" data-o='${JSON.stringify(o)}' ${v !== true ? 'disabled' : ''}>GROW</button>`}</div>`;
        } else h += `</div>${pendTag}</div>`;
        if (!pend.length) h += `<details class="auto"><summary>CHANGE FOCUS</summary><div class="acts">${focusChips(id => ({ type: 'set_town_focus', territoryId: tid, site: i, focus: id }), town.focus)}</div></details>`;
      } else {
        const probe = this.probe({ type: 'found_town', territoryId: tid, site: i, focus: 'farming' });
        h += `<div class="row">${pend.some(o=>o.type==='found_town') ? artThumb({level:1},'under_construction') : st.townArtRuins?.[tid]?.[i] ? artThumb(st.townArtRuins[tid][i],'burned_ruined') : ''}<div class="main"><b>○ ${esc(site.n)}</b><span>${site.r ? `On the road to ${esc(terr(site.r)?.name ?? '')}` : 'By the shore'}${site.h ? '' : ' · unnamed site'}</span><span class="cost">Found a village: ${costText(foundTownCost(st, pid))}</span>${probe !== true && !pend.length ? `<span class="why">${esc(probe)}</span>` : ''}</div>${pendTag}</div>`;
        if (!pend.length && probe === true) h += `<details class="auto"><summary>+ FOUND TOWN · CHOOSE FOCUS</summary><div class="acts">${focusChips(id => ({ type: 'found_town', territoryId: tid, site: i, focus: id }), null)}</div></details>`;
      }
    });
    return h;
  }
  vRecruit(tid) {
    const st = this.st, pid = this.s.playerId, pace = civPace(st, this.s.playerId);
    const curEraIdx = ERA_BY_ID[this.player().eraId]?.index ?? 0;
    const allUnlocked = availableUnits(st, pid).filter(u => !u.levy);
    const industryLimited = !hasIndustrialProduction(st,pid) && Object.values(UNIT_BY_ID).some(u=>requiresIndustrialProduction(u)&&(!u.requires||knows(st,pid,u.requires)));
    const industryHelp = industryLimited ? '<div class="sec phase8-section-head">ADVANCED EQUIPMENT'+optionHelp('Production','An operational Factory or Nanoforge anywhere in your nation enables fuel-dependent advanced equipment. Build one in a friendly unbesieged city; ordinary troops remain available. Strategic resources are still required.')+'</div>' : '';
    const ids = new Set(allUnlocked.map(u => u.id));
    const availableBranches=UNIT_BRANCHES.filter(b=>b.id!=='naval'&&b.id!=='air'||allUnlocked.some(u=>branchOfUnit(u)===b.id));
    if(!availableBranches.some(b=>b.id===this.recruitBranch))this.recruitBranch='all';
    // Scope: Current & Prior Era hides outdated lines automatically; All Unlocked shows every unlocked unit
    const scoped = allUnlocked.filter(u => {
      if (this.recruitDestination) return true;
      const eIdx = ERA_BY_ID[u.era]?.index ?? 0;
      if (u.upgradesTo && ids.has(u.upgradesTo) && !uniqueUnitFor(st,pid,u.id) && !u.elite && !u.special && u.role!=='support') return false;
      return eIdx >= Math.max(0, curEraIdx - 1) || u.id === 'militia';
    });
    const q = '';
    const qFiltered = q ? scoped.filter(u => {
      const uu = uniqueUnitFor(st, pid, u.id);
      return (u.name + ' ' + (uu?.name || '') + ' ' + (u.text || '') + ' ' + (u.era || '') + ' ' + branchOfUnit(u)).toLowerCase().includes(q);
    }) : scoped;

    // Count per branch before branch filtering
    const counts = { all: qFiltered.length };
    for (const b of UNIT_BRANCHES) if (b.id !== 'all') counts[b.id] = 0;
    for (const u of qFiltered) { const br = branchOfUnit(u); counts[br] = (counts[br] || 0) + 1; }

    const units = qFiltered.filter(u => this.recruitBranch === 'all' || branchOfUnit(u) === this.recruitBranch);
    units.sort((a, b) => {
      const ea = ERA_BY_ID[a.era]?.index ?? 0, eb = ERA_BY_ID[b.era]?.index ?? 0;
      if (eb !== ea) return eb - ea;
      return (b.attack + b.defense) - (a.attack + a.defense);
    });

    const beats = (r) => Object.entries(COUNTER[r] || {}).filter(([, v]) => v >= 0.3).map(([k]) => ROLES[k]?.name).filter(Boolean);
    const weak = (r) => Object.entries(COUNTER).filter(([k, row]) => (row[r] || 0) >= 0.4 && k !== r).map(([k]) => ROLES[k]?.name).filter(Boolean);

    const recQ = Math.max(1, Math.min(20, this.recruitQty || 1));
    const localArmies=Object.values(st.armies).filter(a=>a.owner===pid&&a.territoryId===tid&&!a.levyUntil);if(!localArmies.some(a=>a.id===this.recruitDestination))this.recruitDestination='';
    const dests=[['','City garrison'],...localArmies.map(a=>[a.id,(a.name||a.id)+' · '+formationLabel(st,a)])];
    const qtyHtml = '<div class="rec-tools rec-destinations"><span class="rec-lbl">RECRUIT TO</span>'+dests.map(([id,name])=>'<button class="mini '+((this.recruitDestination||'')===id?'on':'')+'" data-a="rec-dest" data-id="'+esc(id)+'" aria-pressed="'+((this.recruitDestination||'')===id)+'">'+esc(name)+'</button>').join('')+'</div>';
    const toolsHtml = qtyHtml;
    const pillsHtml = `<div class="rec-pills">` + availableBranches.map(b => `<button class="rpill ${this.recruitBranch === b.id ? 'on' : ''}" data-a="recruit-branch" data-b="${b.id}">${b.icon} ${esc(b.name)} <em>${counts[b.id] || 0}</em></button>`).join('') + `</div>`;

    this._lastRecruitUnits = units;
    const city=st.cities[tid];
    const defenses=availableBuildings(st,tid).filter(b=>b.effects?.walls).map(b=>{const o={type:'build',territoryId:tid,buildingId:b.id};const ok=this.probe(o);return '<div class="row"><div class="main"><b>'+esc(b.name)+'</b><span class="cost">'+esc(costText(BUILDING_BY_ID[b.id] ? buildingCostFor(this.st, this.s.playerId, b.id) : b.cost))+'</span></div><button class="act" data-a="order" data-o=\''+esc(JSON.stringify(o))+'\' '+(ok===true?'':'disabled')+'>BUILD</button></div>';}).join('');
    const garrison='<div class="sec">GARRISON &amp; DEFENSES</div><p class="note">'+esc(unitList(city.garrison||{})||'No trained forces')+' · Walls '+esc(WALL_NAME[city.walls]||'None')+'</p><div class="acts"><button class="act" data-a="form-menu" data-t="'+esc(tid)+'">RAISE ARMY</button>'+(Object.keys(city.garrison||{}).some(u=>city.garrison[u]>0&&UNIT_BY_ID[u]?.naval)?'<button class="act" data-a="fleet-menu" data-t="'+esc(tid)+'">RAISE FLEET</button>':'')+'</div>'+defenses+'<div class="sec">RECRUIT</div>';
    return cityTabs(tid, 'recruit') + (this.recruitDestination?'':garrison) + industryHelp + this.vTrainingQueue(tid) + toolsHtml + pillsHtml + `<div class="phase6-recruit-list" id="rec-cards">${this.vRecruitCardsHtml(tid, units)}</div>`;
  }
  updateRecruitQuantity(input) {
    const id=input.dataset.recQty,u=UNIT_BY_ID[id];if(!u)return;
    const n=Math.max(1,Math.min(Number(input.max)||1,Number(input.value)||1));
    this.recruitQtyByType??={};this.recruitQtyByType[id]=n;
    const per=u.naval?1:u.air?aircraftPerWing(u):menPerUnit(id),label=u.naval?'ships / groups':u.air?'aircraft':'soldiers';
    const cost=unitCost(this.st,this.s.playerId,id),display=input.closest('.phase6-recruit-row')?.querySelector('[data-rec-count]');
    const turns=input.closest('.phase6-recruit-row')?.querySelector('[data-rec-turns]');if(turns)turns.textContent=String(u.years?Math.max(1,Math.ceil(militaryProductionWork(u,n)/civPace(this.st,this.s.playerId)/militaryProductionSpeed(this.st.cities[this.cityView],u))):0);
    if(display)display.textContent=(u.naval||u.air?'':n+' × '+recruitFormation(id)+' · ')+(n*per).toLocaleString()+' '+label+' · '+plainCostText(Object.fromEntries(Object.entries(cost).map(([k,v])=>[k,v*n])))+' · '+Math.round(unitManpower(id)*n*10)/10+'k manpower';
  }
  vRecruitCardsHtml(tid, preUnits = null) {
    const st=this.st,pid=this.s.playerId,pace=civPace(st,pid);
    const units=preUnits||this._lastRecruitUnits||[];
    const render=u=>{
      const uu=uniqueUnitFor(st,pid,u.id), per=u.naval?1:u.air?aircraftPerWing(u):menPerUnit(u.id), label=u.naval?'ships / groups':u.air?'aircraft':'soldiers';
      const turnsFor=n=>u.years?Math.max(1,Math.ceil(militaryProductionWork(u,n)/pace/militaryProductionSpeed(st.cities[tid],u))):0;
      const cost=unitCost(st,pid,u.id);
      const costFor=n=>plainCostText(Object.fromEntries(Object.entries(cost).map(([k,v])=>[k,v*n])))+' · '+Math.round(unitManpower(u.id)*n*10)/10+'k manpower';
      // Use the real counter table, not independent hand-written bonuses.
      const role=u.naval||u.air?null:ROLES[u.role];
      const entries=Object.entries(COUNTER[u.role]||{});
      const describe=rows=>rows.sort((a,b)=>Math.abs(b[1])-Math.abs(a[1])).slice(0,3).map(([id,v])=>(ROLES[id]?.name||id)+' '+(v>0?'+':'')+Math.round(v*100)+'%').join(', ');
      const strong=describe(entries.filter(([,v])=>v>0)),weak=describe(entries.filter(([,v])=>v<0));
      const guidance=role?[role.text,strong?'Role advantage: '+strong+'.':'',weak?'Role disadvantage: '+weak+'.':'',entries.length?'Weighted by enemy composition; technology, terrain and support also matter.':''].filter(Boolean).join(' '):u.naval?'Fleet role: '+String(navalRole(u)||'ship')+'.':u.air?'Air role: '+String(airRole(u)||'aircraft').replaceAll('_',' ')+'.':'';
      const roleHelp=guidance?optionHelp('Unit role and counters',guidance):'';
      const dest=this.recruitDestination||'';let max=0,reason='Unavailable';const check=n=>validateOrder({type:'recruit',civId:pid,territoryId:tid,unitId:u.id,count:n,orderId:'probe',expectedTurn:st.turn,...(dest?{toArmyId:dest}:{})},st,this.s.pending);const first=check(1);if(first!==true)reason=String(first);else{max=1;let hi=2;const mp=unitManpower(u.id);const ceiling=mp>0?Math.min(Number.MAX_SAFE_INTEGER,Math.max(1,Math.floor((st.resources[pid]?.manpower||0)/mp)+1)):Number.MAX_SAFE_INTEGER;while(hi<ceiling&&check(hi)===true){max=hi;hi=Math.min(ceiling,hi*2);}hi=Math.min(hi,ceiling);if(check(hi)===true)max=hi;else while(hi-max>1){const mid=max+Math.floor((hi-max)/2);if(check(mid)===true)max=mid;else hi=mid;}}const qty=Math.min(max,Math.max(1,this.recruitQtyByType?.[u.id]||1));
      return '<div class="phase6-recruit-row"><img src="'+unitCardArt(u,this.player(),uu)+'" alt="" loading="lazy"><div class="main"><b>'+esc(recruitDisplayName(u.id,uu?.name||u.name))+' '+roleHelp+'</b><small>'+esc(((u.naval?navalRole(u):u.air?airRole(u):recruitFormation(u.id))||'Formation').replaceAll('_',' '))+' · <span data-rec-turns>'+turnsFor(Math.max(1,qty))+'</span> turns (base) · ⚔ '+u.attack+' · ⛨ '+u.defense+'</small><label class="phase6-recruit-quantity"><span data-rec-count>'+ (max?(u.naval||u.air?'':qty+' × '+recruitFormation(u.id)+' · ')+(qty*per).toLocaleString()+' '+label+' · '+esc(costFor(qty)):esc(reason)) +'</span><input type="range" min="1" max="'+Math.max(1,max)+'" value="'+Math.max(1,qty)+'" data-rec-qty="'+esc(u.id)+'" aria-label="Recruit quantity" '+(!max?'disabled':'')+'></label></div><button class="act" data-a="phase6-recruit" data-t="'+esc(tid)+'" data-unit="'+esc(u.id)+'" '+(!max?'disabled':'')+'>RECRUIT</button></div>';
    };
    const combat=units.filter(u=>branchOfUnit(u)!=='support'),support=units.filter(u=>branchOfUnit(u)==='support');
    return (combat.map(render).join('')+(support.length?'<div class="sec rec-support-heading">SUPPORT UNITS</div><div class="rec-support-list">'+support.map(render).join('')+'</div>':''))||'<p class="note">No unlocked troop types match this filter.</p>';
  }
  canViewBattleReport(rep) {
    if (!rep) return false;
    const pid = this.s.playerId;
    if (rep.attackerId === pid || rep.defenderId === pid || rep.winnerId === pid) return true;
    const tid = rep.territoryId;
    if (!tid) return false;
    if (this.st.territories?.[tid]?.owner === pid) return true;
    const intel = this.s.intelligence?.[pid];
    const historical = Number.isInteger(rep.turn) && rep.turn < (this.st.turn ?? 0);
    const known = historical ? intel?.explored : intel?.visible;
    return Array.isArray(known) && known.includes(tid);
  }
  /** Rome: Total War style Battle Report modal with casualty/wounded/POW ledger and prisoner disposition. */

  /** Battle Theater: animated strength, front line, generals, casualty ledger and captive disposition. */
  /** The siege war mode (siege_mode.js): opens on the city and stays with the siege from turn to turn. */
  openSiegeDeck(tid) { return openSiegeMode(this, tid); }

  showBattleReport(battleId, onNext) {
    const st = this.st, pid = this.s.playerId;
    const rep = (st.battleReports || []).find(b => b.id === battleId);
    if (!rep) { onNext?.(); return; }
    if (!this.canViewBattleReport(rep)) {
      this.toast('That battle report is outside your current intelligence.', true);
      onNext?.();
      return;
    }
    if (Array.isArray(st.pendingBattleReports) && st.pendingBattleReports.includes(battleId)) {
      this.s.commitImmediate(draft => { draft.pendingBattleReports = (draft.pendingBattleReports || []).filter(x => x !== battleId); });
    }
    const won = rep.winnerId === pid;
    const attWins = !!rep.attackerWins;
    const rankMeta = won ? (VICTORY_RANKS[rep.winRank] || VICTORY_RANKS.clear) : (DEFEAT_RANKS[rep.loseRank] || DEFEAT_RANKS.clear_defeat);
    const fmtN = n => Math.round(n || 0).toLocaleString();
    const att = rep.att || {}, def = rep.def || {};
    const attDep = Math.max(1, att.deployed || 1), defDep = Math.max(1, def.deployed || 1);
    const attRemPct = Math.max(0, Math.min(100, Math.round(((att.remaining ?? attDep) / attDep) * 100)));
    const defRemPct = Math.max(0, Math.min(100, Math.round(((def.remaining ?? defDep) / defDep) * 100)));
    const phaseLog = (rep.phases || []).filter(r => r && r.phase && r.phase !== 'withdrawal');
    const orbitRound=rep.combatRounds?.at(-1)||phaseLog.at(-1);
    const signedPct=v=>{const n=Math.round((v-1)*100);return (n>0?'+':'')+n+'%';};
    const orbitLine=Number.isFinite(orbitRound?.attackerOrbit)&&((orbitRound.attackerOrbitalPower||0)+(orbitRound.defenderOrbitalPower||0)>0)?'<div class="note">ORBIT · Attacker '+signedPct(orbitRound.attackerOrbit)+' · Defender '+signedPct(orbitRound.defenderOrbit)+' · Presence '+fmtN(orbitRound.attackerOrbitalPower)+' / '+fmtN(orbitRound.defenderOrbitalPower)+'</div>':'';
    const resolutionLabel = { collapse: 'Army collapse', morale: 'Morale failure', withdrawal: 'Withdrawal', resolution: 'Final phase resolution' }[rep.decidedBy];
    const takeaways=[];
    if(resolutionLabel)takeaways.push('Decision: '+resolutionLabel+'.');
    const recorded=phaseLog.filter(r=>Number.isFinite(r.pressure));
    if(recorded.length){const mean=recorded.reduce((n,r)=>n+r.pressure,0)/recorded.length;takeaways.push(mean>105?'Attackers held the average combat-strength advantage in recorded rounds.':mean<95?'Defenders held the average combat-strength advantage in recorded rounds.':'Recorded rounds were closely matched in combat strength.');}
    if(att.deployed>0&&def.deployed>0){const aLoss=100*(1-attRemPct/100),dLoss=100*(1-defRemPct/100);takeaways.push('Deployment losses: attacker '+Math.round(aLoss)+'%, defender '+Math.round(dLoss)+'%.');}
    const outcomeNotes=takeaways.length?'<div class="sec">BATTLE ASSESSMENT</div><div class="note">'+takeaways.slice(0,3).map(t=>'<p>'+esc(t)+'</p>').join('')+'</div>':'';
    const pressure = phaseLog.at(-1)?.pressure ?? rep.combatRounds?.at(-1)?.attackerPressure;
    const finalAttShare = Number.isFinite(pressure) ? Math.max(0, Math.min(100, Math.round(100 * pressure / (100 + Math.max(0, pressure))))) : 50;
    const attGen = attWins ? rep.winnerGeneral : rep.loserGeneral;
    const defGen = attWins ? rep.loserGeneral : rep.winnerGeneral;
    const sideCol = (label, name, gen, stats, isWin) =>
      '<div class="battle-side ' + (isWin ? 'win' : 'lose') + '">' +
      '<div class="bs-hdr"><span>' + label + '</span><b>' + esc(name || label) + '</b>' +
      (gen ? '<em>Cmdr: ' + esc(gen) + '</em>' : '') + '</div>' +
      '<div class="bs-row"><span>Deployed</span><b>' + fmtN(stats.deployed) + '</b></div>' +
      '<div class="bs-row bad"><span>Killed (KIA)</span><b>' + fmtN(stats.killed) + '</b></div>' +
      '<div class="bs-row warn"><span>Wounded (WIA)</span><b>' + fmtN(stats.wounded) + '</b></div>' +
      '<div class="bs-row"><span>Captured (POW)</span><b>' + fmtN(stats.captured) + '</b></div>' +
      '<div class="bs-row good"><span>Remaining</span><b>' + fmtN(stats.remaining) + '</b></div>' +
      (stats.recovered > 0 ? '<div class="bs-rec">+' + fmtN(stats.recovered) + ' wounded recovered to Manpower</div>' : '') +
      '</div>';
    const canDecideCaps = won && rep.captives > 0 && !rep.captiveFate;
    const ransomGold = Math.max(15, Math.round((rep.captives || 0) * 0.045));
    const relInf = Math.max(4, Math.min(30, Math.round((rep.captives || 0) / 250)));
    const conMen = Math.round((rep.captives || 0) * 0.6);
    const battleSceneId = battleClipId(rep);
    const redoneLandScene = ['ancient','bronze','iron','medieval','renaissance','industrial'].includes(battleSceneId) ? approvedScene(battleSceneId,this.prefs,'Battlefield') : '';
    const scene = redoneLandScene || wo026BattleScene(rep,this.prefs,reducedMotion()) || approvedScene(battleSceneId, this.prefs, rep.naval ? 'Naval engagement' : 'Battlefield') || futureSceneHtml(futureBattleKind(rep), this.prefs, reducedMotion());
    const fallbackEra = eraKey(rep.eraId);
    const fallbackScene = !scene && this.prefs?.cinematics !== false && ERAS.some(e => e.id === fallbackEra) ? `<figure class="wo025-scene"><img class="wo025-still" src="${eraBannerArt(fallbackEra)}" alt="" aria-hidden="true"><figcaption>Era illustration · no dedicated clip</figcaption></figure>` : '';
    const html =
      '<div class="battle-banner" style="border-color:' + rankMeta.color + '">' +
      '<div class="bb-rank" style="color:' + rankMeta.color + '">' + esc(rankMeta.label.toUpperCase()) + (rep.isLegendary ? ' ★' : '') + '</div>' +
      '<div class="bb-meta">' + esc(rep.year) + ' · ' + esc(rep.placeName) +
      (rep.durationLabel ? ' · ' + esc(rep.durationLabel) + ' of fighting' : rep.durationYears > 0 ? ' · ' + (Math.round(rep.durationYears * 10) / 10) + ' campaign years' : rep.durationTurns > 1 ? ' · ' + rep.durationTurns + ' campaign turns' : '') +
      (rep.highlight ? ' · ' + esc(rep.highlight) : '') + (rep.tacticText ? ' · ' + esc(rep.tacticText) : '') + '</div>' +
      (rep.isLegendary ? '<div class="bb-mon">⚔ LEGENDARY BATTLE MONUMENT MARKED ON THE MAP</div>' : '') +
      '</div>' +
      scene + fallbackScene + orbitLine +
      '<div class="battle-theater" id="bt-theater">' +
        '<div class="bt-strength">' +
          '<div><div class="bt-side-label">' + esc((rep.attackerName || 'Attacker').toUpperCase()) + '</div>' +
            '<div class="bt-nums"><span class="att">' + fmtN(att.remaining ?? att.deployed) + '</span><span>of ' + fmtN(att.deployed) + '</span></div>' +
            '<div class="bt-bar-row"><div class="bt-bar-att" style="width:50%" data-final="' + attRemPct + '"></div></div></div>' +
          '<div class="bt-vs">VS</div>' +
          '<div><div class="bt-side-label right">' + esc((rep.defenderName || 'Defender').toUpperCase()) + '</div>' +
            '<div class="bt-nums"><span>of ' + fmtN(def.deployed) + '</span><span class="def">' + fmtN(def.remaining ?? def.deployed) + '</span></div>' +
            '<div class="bt-bar-row"><div class="bt-bar-def" style="width:50%" data-final="' + defRemPct + '"></div></div></div>' +
        '</div>' +
        '<div class="bt-generals">' +
          '<div class="bt-gen ' + (attWins ? 'win' : 'lose') + '"><div class="portrait">⚔</div><div><b>' + esc(attGen || 'Field Command') + '</b><span>Attacker</span></div></div>' +
          '<div class="bt-gen ' + (!attWins ? 'win' : 'lose') + '"><div class="portrait">⛨</div><div><b>' + esc(defGen || 'Field Command') + '</b><span>Defender</span></div></div>' +
        '</div>' +
        '<div class="bt-ground"><div class="bt-ground-label"><span>STRENGTH IN THE LAST ROUND</span></div>' +
          '<div class="bt-front" id="bt-front"><div class="bt-front-att" style="width:50%" data-final="' + finalAttShare + '"></div>' +
          '<div class="bt-front-def" style="width:50%" data-final="' + (100 - finalAttShare) + '"></div>' +
          '<div class="bt-front-line" style="left:50%"></div><div class="bt-front-spark" id="bt-spark"></div></div>' +
          '<div class="bt-result-tag ' + (won ? 'win' : 'lose') + '" id="bt-result">' + esc(rankMeta.label.toUpperCase()) + (rep.isLegendary ? ' ★' : '') + '</div></div>' +
      '</div>' +
      outcomeNotes +
      (phaseLog.length ? '<details><summary>RECORDED COMBAT PHASES</summary><dl class="kv">' + phaseLog.slice(-8).map(r => '<dt>ROUND ' + fmtN(r.round) + ' · ' + esc(BATTLE_PHASES[r.phase]?.name || String(r.phase).replaceAll('_',' ')) + '</dt><dd>' + fmtN(r.attackerLost) + ' / ' + fmtN(r.defenderLost) + ' losses · resolve ' + fmtN(r.attackerResolve) + ' / ' + fmtN(r.defenderResolve) + (r.attackerDelegated || r.defenderDelegated ? ' · General commanded' : '') + '</dd>').join('') + '</dl></details>' : rep.combatRounds?.length ? '<div class="sec">RECORDED COMBAT PHASES</div><dl class="kv">' + rep.combatRounds.slice(-8).map(r => '<dt>ROUND ' + r.round + ' · ' + esc(r.phase.replaceAll('_',' ').toUpperCase()) + '</dt><dd>' + fmtN(r.attackerRemaining) + ' / ' + fmtN(r.defenderRemaining) + ' remaining</dd>').join('') + '</dl>' : '') +
      '<div class="battle-grid">' + sideCol('ATTACKER', rep.attackerName, attGen, att, attWins) + sideCol('DEFENDER', rep.defenderName, defGen, def, !attWins) + '</div>' +
      (canDecideCaps ? '<div class="captive-box"><div class="cb-title">FATE OF ' + fmtN(rep.captives) + ' CAPTIVES</div><div class="captive-acts">' +
        '<button class="act" data-cap="ransom">💰 RANSOM (+' + ransomGold + 'g)</button>' +
        '<button class="act" data-cap="release">🕊 RELEASE (+' + relInf + '✶)</button>' +
        '<button class="act" data-cap="conscript">⚔ CONSCRIPT (+' + fmtN(conMen) + ' men)</button>' +
        '<button class="act bad" data-cap="execute">☠ EXECUTE (Dread)</button></div></div>' :
        rep.captiveFate ? '<p class="note"><b>Captives:</b> ' + esc(rep.captiveFate) + '</p>' : '');
    const m = document.createElement('div'); m.className = 'modal';
    m.innerHTML = '<div class="card battle-modal"><h2>' + esc((rep.name || 'Battle Report').toUpperCase()) + '</h2>' + html +
      '<div class="acts" style="justify-content:center"><button class="act" data-bact="goto">VIEW ON MAP</button><button class="act primary" data-bact="close">CONTINUE</button></div></div>';
    m.addEventListener('click', e => {
      const capBtn = e.target.closest('[data-cap]');
      if (capBtn) {
        const res = this.s.commitImmediate(draft => resolveCaptiveDisposition(draft, pid, rep.id, capBtn.dataset.cap));
        if (res.ok) { this.toast(res.summary); this.refresh(); } else this.toast(res.reason, true);
        m.remove(); onNext?.(); return;
      }
      const actBtn = e.target.closest('[data-bact]');
      if (!actBtn) return;
      if (actBtn.dataset.bact === 'goto') this.map.animateTo(rep.territoryId, 6);
      m.remove(); onNext?.();
    });
    this.root.append(m);
    const battleEra = rep.eraId || this.player()?.eraId || 'ancient';
    this.playCue('battle', battleEra, rep);
    if (rep.isLegendary || ((att.deployed || 0) + (def.deployed || 0)) > 8000) this.shakeMap();
    requestAnimationFrame(() => {
      const calm = document.body.classList.contains('no-motion') ||
        !!window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
      const attBar = m.querySelector('.bt-bar-att'), defBar = m.querySelector('.bt-bar-def');
      const frontAtt = m.querySelector('.bt-front-att'), frontDef = m.querySelector('.bt-front-def');
      const frontLine = m.querySelector('.bt-front-line'), front = m.querySelector('#bt-front');
      const spark = m.querySelector('#bt-spark'), resultTag = m.querySelector('#bt-result');
      if (!attBar || !defBar) return;
      const aFinal = Number.isFinite(Number(attBar.dataset.final)) ? Number(attBar.dataset.final) : 50, dFinal = Number.isFinite(Number(defBar.dataset.final)) ? Number(defBar.dataset.final) : 50;
      const gFinal = Number.isFinite(Number(frontAtt?.dataset.final)) ? Number(frontAtt.dataset.final) : 50;
      if (calm) {
        attBar.style.width = aFinal + '%'; defBar.style.width = dFinal + '%';
        if (frontAtt) frontAtt.style.width = gFinal + '%';
        if (frontDef) frontDef.style.width = (100 - gFinal) + '%';
        if (frontLine) frontLine.style.left = gFinal + '%';
        if (resultTag) resultTag.classList.add('show');
        return;
      }
      void attBar.offsetWidth;
      attBar.style.width = aFinal + '%'; defBar.style.width = dFinal + '%';
      if (frontAtt) frontAtt.style.width = gFinal + '%';
      if (frontDef) frontDef.style.width = (100 - gFinal) + '%';
      if (frontLine) frontLine.style.left = gFinal + '%';
      if (front) front.classList.add('animating');
      if (spark) spark.style.left = gFinal + '%';
      if (resultTag) setTimeout(() => resultTag.classList.add('show'), 200);
    });
  }

  /** Historic Battlefield Plaque when clicking a crossed-swords Legendary Battle monument on the map. */
  onBattleTap(battleId) {
    if (this.st.activeEngagements?.[battleId]) { this.openEngagementModal(battleId); return; }
    const b = (this.st.historicBattles || []).find(x => x.id === battleId);
    if (!b) return;
    const fmtN = (n) => Math.round(n || 0).toLocaleString();
    const html = `
      <div class="battle-banner" style="border-color:#f7d560">
        <div class="bb-rank" style="color:#f7d560">⚔ ${esc((b.winRankLabel || 'Historic Victory').toUpperCase())}</div>
        <div class="bb-meta">${esc(b.year)} · ${esc(ERA_BY_ID[b.eraId]?.name || b.eraId)}${b.highlight ? ` · ${esc(b.highlight)}` : ''}</div>
      </div>
      <dl class="kv">
        <dt>VICTOR</dt><dd><b>${esc(b.winnerName)}</b>${b.winnerGeneral ? ` (Cmdr. ${esc(b.winnerGeneral)})` : ''} — ${fmtN(b.winnerDeployed)} deployed, ${fmtN(b.winnerKilled)} killed, ${fmtN(b.winnerWounded)} wounded</dd>
        <dt>VANQUISHED</dt><dd><b>${esc(b.loserName)}</b>${b.loserGeneral ? ` (Cmdr. ${esc(b.loserGeneral)})` : ''} — ${fmtN(b.loserDeployed)} deployed, ${fmtN(b.loserKilled)} killed, ${fmtN(b.loserWounded)} wounded</dd>
        <dt>CAPTIVES</dt><dd>${fmtN(b.captives)} taken${b.captiveFate ? ` · ${esc(b.captiveFate)}` : ''}</dd>
        ${b.tacticText ? `<dt>TACTICS</dt><dd>${esc(b.tacticText)}</dd>` : ''}
      </dl>`;
    const hasFull = (this.st.battleReports || []).some(r => r.id === b.id);
    const btns = hasFull ? [['FULL REPORT', () => this.showBattleReport(b.id)], ['CLOSE', null]] : [['CLOSE', null]];
    this.modal(`MONUMENT · ${b.name.toUpperCase()}`, `${b.placeName} · ${b.year}`, html, btns);
  }
  /** Build 1.7: Negotiated Peace Conference Modal (Age of History II style). */
  openPeaceConference(targetId) {
    const st = this.st, pid = this.s.playerId;
    const tCiv = st.civilizations[targetId]; if (!tCiv) return;
    // two ways round: what you demand of them, or what you offer them for peace
    let offering = peaceBudget(st, targetId, pid) > peaceBudget(st, pid, targetId);
    const blank = () => ({ annex: [], reparations: false, vassalize: false, humiliate: false });
    const landsOf = { demand: annexableTerritories(st, pid, targetId, terr), offer: annexableTerritories(st, targetId, pid, terr) };
    const deals = { demand: blank(), offer: { ...blank(), yield: true } };
    const OFFER_TEXT = { reparations: 'You pay them 5% of your treasury each turn for 10 turns.', vassalize: 'You become their tributary vassal.', humiliate: 'They gain 20 influence. You accept a 15-turn truce and disband a third of your field armies.' };
    const m = document.createElement('div'); m.className = 'modal';
    const render = () => {
      const side = offering ? 'offer' : 'demand', deal = deals[side], lands = landsOf[side];
      const ev = evaluatePeaceDeal(st, pid, targetId, deal), giving = offering && !!ev.yield;
      m.innerHTML = `<div class="card peace-modal">
        <h2>PEACE CONFERENCE</h2>
        <div class="yr">${esc(this.player().displayName)} &amp; ${esc(tCiv.displayName)}</div>
        <div class="peace-bar">
          <span>${offering ? `THEY WANT ABOUT: <b>${Math.ceil(peaceBudget(st, targetId, pid) * 0.5)} pts</b>` : `WAR SCORE LEVERAGE: <b>${ev.budget} pts</b>`}</span>
          <span>${offering ? 'YOUR OFFER' : 'DEMANDS'}: <b>${ev.totalCost} pts</b></span>
          <span class="${ev.willAccept ? 'good' : 'bad'}"><b>${ev.willAccept ? 'WILL ACCEPT ✓' : offering ? 'NOT ENOUGH ✗' : ev.totalCost ? 'TOO DEMANDING ✗' : 'THEY REFUSE ✗'}</b></span>
        </div>
        <div class="acts" style="justify-content:center;margin:8px 0" role="group" aria-label="Terms"><button class="act sm ${offering ? '' : 'primary'}" aria-pressed="${!offering}" data-pside="demand">YOU DEMAND</button><button class="act sm ${offering ? 'primary' : ''}" aria-pressed="${offering}" data-pside="offer">YOU OFFER</button></div>
        ${ev.willAccept ? '' : `<p class="note">${esc(offering && !giving ? 'Choose what you would give up for peace.' : ev.reason)}</p>`}
        <div class="sec">TREATY CLAUSES</div>
        <div class="peace-clauses">
          ${Object.values(PEACE_CLAUSES).map(cl => `<label class="pc-row"><input type="checkbox" data-cl="${cl.id}" ${deal[cl.id] ? 'checked' : ''}><span><b>${esc(offering ? ({ reparations: 'Pay Reparations', vassalize: 'Accept Vassalage', humiliate: 'Disarm and Submit' })[cl.id] : cl.name)}</b> (${offering ? clauseCost(st, targetId, pid, cl.id) : clauseCost(st, pid, targetId, cl.id)} pts) — ${esc(offering ? OFFER_TEXT[cl.id] : cl.text)}</span></label>`).join('')}
        </div>
        <div class="sec">${offering ? 'GIVE UP PROVINCES' : 'ANNEX PROVINCES'} (${lands.length} available)</div>
        <div class="peace-lands">
          ${lands.slice(0, 20).map(l => `<label class="pc-row"><input type="checkbox" data-anx="${l.id}" ${deal.annex.includes(l.id) ? 'checked' : ''}><span><b>${esc(l.name)}</b>${l.isCapital ? ' ★ Capital' : l.border ? ' · Border' : ''} · Pop ${l.pop}k · <b>${l.cost} pts</b></span></label>`).join('') || `<p class="note">${offering ? 'You have no province to give up.' : 'No territories available to annex.'}</p>`}
        </div>
        <div class="acts" style="justify-content:center;margin-top:10px">
          <button class="act" data-pact="cancel">CANCEL</button>
          <button class="act primary" data-pact="sign" ${ev.willAccept ? '' : 'disabled'}>SIGN PEACE TREATY</button>
        </div>
      </div>`;
    };
    render();
    m.addEventListener('change', e => {
      const t = e.target, deal = deals[offering ? 'offer' : 'demand'];
      if (t.dataset.cl) deal[t.dataset.cl] = t.checked;
      if (t.dataset.anx) {
        if (t.checked) { if (!deal.annex.includes(t.dataset.anx)) deal.annex.push(t.dataset.anx); }
        else deal.annex = deal.annex.filter(x => x !== t.dataset.anx);
      }
      render();
    });
    m.addEventListener('click', e => {
      const turn = e.target.closest('[data-pside]'); if (turn) { offering = turn.dataset.pside === 'offer'; render(); return; }
      const b = e.target.closest('[data-pact]'); if (!b) return;
      const deal = deals[offering ? 'offer' : 'demand'];
      if (b.dataset.pact === 'sign') {
        const res = this.s.commitImmediate(draft => executePeaceDeal(draft, pid, targetId, deal, makePeace, (ev) => pushNews(draft, ev), capture));
        this.toast(res.ok ? res.summary : res.reason, !res.ok);
        if (res.ok) {
          this.playCue('triumph');
          if (tCiv.capitalId) this.map.triggerEffect('peace', tCiv.capitalId);
          this.refresh();
          this.showCinematic({
            video: 'src/assets/cinematics/peace_treaty.mp4',
            art: 'src/assets/keyart/peace_treaty.webp',
            kicker: 'TREATY SIGNED',
            title: `Peace with ${tCiv.displayName}`,
            body: res.summary,
          });
        }
      }
      m.remove();
    });
    this.root.append(m);
  }
  /** Build 1.7: Custom Corps / Division Template Designer Modal. */
  openTimelapseModal() {
    const st = this.st;
    const frames = (st.historyLog && st.historyLog.length) ? st.historyLog : [{
      turn: st.turn, year: yearLabel(st.calendar), eraId: st.calendar.eraId,
      owners: Object.fromEntries(Object.values(st.territories || {}).filter(t => t.owner).map(t => [t.id, t.owner]))
    }];
    let idx = 0, playing = true, speed = 1, timer = null;
    const m = document.createElement('div'); m.className = 'modal';
    m.innerHTML = `<div class="card tl-modal">
      <h2>WORLD HISTORY TIMELAPSE</h2>
      <div class="yr" id="tl-yr">${esc(frames[0].year)} · Turn ${frames[0].turn}</div>
      <canvas id="tl-canvas" width="520" height="270" style="width:100%;height:auto;border-radius:8px;background:#0e2135;border:1px solid rgba(240,199,90,.35)"></canvas>
      <input id="tl-scrub" type="range" min="0" max="${Math.max(0, frames.length - 1)}" value="0" style="width:100%;margin:8px 0">
      <div id="tl-leaders" class="tl-leaders"></div>
      <div class="acts" style="justify-content:center;margin-top:8px">
        <button class="act" id="tl-play">⏸ PAUSE</button>
        <button class="act" id="tl-spd">1× SPEED</button>
        <button class="act primary" id="tl-close">CLOSE</button>
      </div>
    </div>`;
    this.root.append(m);
    const cv = m.querySelector('#tl-canvas'), ctx = cv.getContext('2d');
    const sx = cv.width / MAP_WIDTH, sy = cv.height / MAP_HEIGHT;
    // Reconstruct full owner maps from delta-compressed frames once on modal open
    const resolvedOwners = [];
    let accOwners = {};
    for (const f of frames) {
      if (f.owners) accOwners = { ...f.owners };
      else if (f.delta) {
        accOwners = { ...accOwners };
        for (const [k, v] of Object.entries(f.delta)) { if (v === null) delete accOwners[k]; else accOwners[k] = v; }
      }
      resolvedOwners.push(accOwners);
    }
    const drawFrame = (i) => {
      idx = Math.max(0, Math.min(frames.length - 1, i));
      const f = frames[idx], fOwners = resolvedOwners[idx] || {};
      m.querySelector('#tl-yr').textContent = `${f.year} · Turn ${f.turn} (${idx + 1}/${frames.length})`;
      m.querySelector('#tl-scrub').value = String(idx);
      ctx.fillStyle = '#0e2135'; ctx.fillRect(0, 0, cv.width, cv.height);
      const counts = {};
      for (const t of TERRITORIES) {
        const oid = fOwners[t.id];
        if (oid) counts[oid] = (counts[oid] || 0) + 1;
        const civ = oid ? st.civilizations[oid] : null;
        ctx.fillStyle = civ ? hsl(civ.color, civ.isPlayer ? 8 : 0) : '#3a424d';
        const r = Math.max(1.8, Math.sqrt(t.area || 20) * sx * 0.45);
        ctx.beginPath(); ctx.arc(t.lx * sx, t.ly * sy, r, 0, Math.PI * 2); ctx.fill();
      }
      // Highlight Legendary Battle Monuments that have occurred up to this turn
      for (const b of st.historicBattles || []) {
        if (b.turn > f.turn) continue;
        const g = TERRITORIES.find(x => x.id === b.territoryId); if (!g) continue;
        const fresh = b.turn === f.turn;
        ctx.fillStyle = fresh ? '#fff4b0' : '#f0c75a';
        ctx.beginPath(); ctx.arc(g.lx * sx, g.ly * sy, fresh ? 5 : 3, 0, Math.PI * 2); ctx.fill();
      }
      const top = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 5);
      m.querySelector('#tl-leaders').innerHTML = top.map(([cid, n]) => {
        const c = st.civilizations[cid];
        return `<span class="tl-tag" style="border-color:${c ? hsl(c.color) : '#888'}">${esc(c?.displayName || cid)} <b>${n}</b></span>`;
      }).join('');
    };
    const tick = () => {
      clearTimeout(timer);
      if (!playing || !m.isConnected) return;
      timer = setTimeout(() => {
        if (idx < frames.length - 1) { drawFrame(idx + 1); tick(); }
        else { playing = false; m.querySelector('#tl-play').textContent = '▶ REPLAY'; }
      }, Math.round(450 / speed));
    };
    m.querySelector('#tl-scrub').addEventListener('input', e => { playing = false; m.querySelector('#tl-play').textContent = '▶ PLAY'; drawFrame(+e.target.value); });
    m.querySelector('#tl-play').addEventListener('click', () => {
      if (idx >= frames.length - 1) idx = 0;
      playing = !playing;
      m.querySelector('#tl-play').textContent = playing ? '⏸ PAUSE' : '▶ PLAY';
      if (playing) { drawFrame(idx); tick(); }
    });
    m.querySelector('#tl-spd').addEventListener('click', () => { speed = speed === 1 ? 2 : speed === 2 ? 4 : 1; m.querySelector('#tl-spd').textContent = `${speed}× SPEED`; });
    m.querySelector('#tl-close').addEventListener('click', () => { clearTimeout(timer); m.remove(); });
    drawFrame(0);
    if (frames.length > 1) tick(); else { playing = false; m.querySelector('#tl-play').textContent = '▶ PLAY'; }
  }

  /** Composition, support cover and counter advice against the nearest enemy force. */
  armyMakeup(a) {
    const st = this.st; const sh = roleShares(a.units); const sp = supportOf(a.units);
    const roles = Object.entries(sh).sort((x, y) => y[1] - x[1]).map(([r, v]) => `${ROLES[r]?.name ?? r} ${Math.round(v * 100)}%`).join(' · ');
    const buffs = Object.entries(sp).filter(([, v]) => Math.abs(v) >= 1).map(([k, v]) => `${v > 0 ? '+' : ''}${Math.round(v)}% ${({ attackPct: 'attack', defensePct: 'defence', siegePct: 'siege', casualtyPct: 'losses', airDefPct: 'air defence' })[k]}`).join(', ');
    // nearest enemy army in this or a neighbouring land
    const near = [a.territoryId, ...(isZone(a.territoryId) ? [] : terr(a.territoryId).adj)];
    const foe = Object.values(st.armies).find(x => x.owner !== a.owner && near.includes(x.territoryId) && st.diplomacy[pairKey(a.owner, x.owner)]?.status === 'war' && !isFleet(x) && !isAirGroup(x) && this.map.isVisible(x.territoryId));
    let advice = '';
    if (foe) {
      const mult = (units, vs) => { const s1 = roleShares(units); let m = 0, n = 0; for (const [r, v] of Object.entries(s1)) { m += counterMult(r, roleShares(vs)) * v; n += v; } return n ? m / n : 1; };
      // Technology overmatch: the share of each force's strength left against the other's age of weapons.
      const ageMult = (units, vs) => { const prof = overmatchProfile(vs); let m = 0, n = 0; for (const [u, c] of Object.entries(units || {})) { const d = UNIT_BY_ID[u]; if (!d || c <= 0 || d.naval || d.air || d.role === 'support') continue; m += overmatchMult(d, prof) * c; n += c; } return n ? m / n : 1; };
      const ourAge = ageMult(a.units, foe.units), theirAge = ageMult(foe.units, a.units);
      const ours = mult(a.units, foe.units) * ourAge, theirs = mult(foe.units, a.units) * theirAge;
      const fs = roleShares(foe.units); const top = Object.entries(fs).sort((x, y) => y[1] - x[1])[0]?.[0];
      const all = availableUnits(st, a.owner); const ids = new Set(all.map(u => u.id));
      const can = new Set(all.filter(u => !(u.upgradesTo && ids.has(u.upgradesTo))).map(u => u.role));
      const answer = top && Object.entries(COUNTER).filter(([r, row]) => (row[top] || 0) >= 0.4 && can.has(r)).map(([r]) => ROLES[r]?.name).filter(Boolean);
      advice = `<dt>MATCHUP</dt><dd>vs ${esc(st.civilizations[foe.owner].displayName)}: <span class="${ours >= theirs ? 'good' : 'bad'}">your mix ×${ours.toFixed(2)}, theirs ×${theirs.toFixed(2)}</span>${answer?.length && ours < theirs ? ` · they field mostly ${ROLES[top]?.name}; bring ${answer.join(' or ')}` : ''}${ourAge < 0.95 ? ` · <span class="bad">outgunned by newer weapons (×${ourAge.toFixed(2)}); upgrade, recruit newer troops or fight from walls and rough ground</span>` : theirAge < 0.95 ? ` · <span class="good">your newer weapons outclass theirs (×${theirAge.toFixed(2)})</span>` : ''}</dd>`;
    }
    return `<dl class="kv"><dt>MAKE-UP</dt><dd>${roles || '—'}</dd>${buffs ? `<dt>SUPPORT</dt><dd>${buffs}</dd>` : ''}${advice}</dl>`;
  }
  /** A foreign army as reconnaissance sees it: who, where and roughly how many, never its exact make-up or orders. */
  foreignArmyIntel(a, civ) {
    const st = this.st, rep = this.map.intel?.lastKnownArmies?.[a.id], fleet = isFleet(a);
    const band = { small: 'Small (1–4)', moderate: 'Moderate (5–11)', large: 'Large (12–29)', massive: 'Massive (30+)' }[rep?.strength] || 'Unknown';
    const r = st.diplomacy[[this.s.playerId, a.owner].sort().join('|')];
    const standing = r?.status === 'war' ? '<span class="pill war">AT WAR</span>' : r?.status === 'alliance' ? '<span class="pill ally">ALLIED</span>' : 'At peace';
    return [`${civ?.displayName ?? 'Unknown'} · ${fleet ? 'Fleet' : 'Army'}`, `<dl class="kv"><dt>STANDING</dt><dd>${standing}</dd><dt>LOCATION</dt><dd>${esc(placeName(st, a.territoryId))}</dd><dt>ESTIMATED SIZE</dt><dd>${band}</dd><dt>COMMANDER</dt><dd>${a.generalId ? 'A general leads it' : 'None seen'}</dd><dt>OBSERVED</dt><dd>Turn ${rep?.turn ?? st.turn}</dd></dl><p class="note">Your scouts see this force but not its exact numbers, make-up or orders. Horsemen and recon troops see further; allies and intelligence-sharing partners show you what they see.</p>`];
  }
  airCommandStaffHtml(a){const st=this.st,pid=this.s.playerId,cap=maxJuniorCommanders(st,pid);if(!cap)return '';const groups=commandGroups(st,a),jrs=(a.juniorIds||[]).filter(id=>st.greatPeople[id]?.alive);const opts=Object.values(st.greatPeople||{}).filter(g=>g.alive&&g.civId===pid&&g.role==='none').map(g=>'<option value="'+esc(g.id)+'">'+esc(g.name)+'</option>').join('');return '<details class="note"><summary>COMMAND STAFF · '+groups.length+' groups</summary>'+groups.map(g=>'<div class="row"><div class="main"><b>'+esc(st.greatPeople[g.officerId]?.name||'Vacant command')+'</b><span>'+g.stacks+' wings · '+g.ready.toLocaleString()+' crew</span></div>'+(g.officerId&&g.officerId!==a.generalId?'<button class="act" data-a="inline-rmjr" data-id="'+a.id+'" data-gp="'+g.officerId+'">REMOVE</button>':'')+'</div>').join('')+(jrs.length<cap&&opts?'<div class="roster-select"><select id="roster-junior" aria-label="Choose officer">'+opts+'</select><button class="act" data-a="roster-junior" data-id="'+a.id+'">ADD OFFICER</button></div>':'')+'</details>';}
  vArmy() {
    const st = this.st, a = st.armies[this.selArmy], pid = this.s.playerId;
    if (!a) return ['Army', '<p class="note">This army no longer exists.</p>'];
    const mine = a.owner === pid; const civ = st.civilizations[a.owner];
    if (!mine && this.map.intel) return this.foreignArmyIntel(a, civ);
    const gp = a.generalId ? st.greatPeople[a.generalId] : null;
    if(isAirGroup(a)&&mine){
      const tab=this.setTabs([['roster','ROSTER'],['cmd','ORGANIZATION'],['orders','ORDERS']],'army');if(tab!=='orders')return [a.name,this.campaignPageHtml(tab==='cmd'?'army-organization':'army-roster',this.armyRosterHtml(a,tab==='cmd'))];
      const bases=Object.values(st.cities||{}).filter(c=>c.territoryId!==a.territoryId&&canRebaseAirGroup(st,a,c.territoryId)).sort((x,y)=>x.name.localeCompare(y.name));
      const fronts=Object.values(st.fronts||{}).filter(f=>f.owner===pid&&f.armies?.length);
      const support=knows(st,pid,'total_war')?'<div class="sec">ARMY GROUP SUPPORT '+optionHelp('Air support','The group remains nationally owned. A delegated commander can rebase to cover the assigned front; all aircraft still use their real operating range.')+'</div>'+fronts.map(f=>`<div class="row"><div class="main"><b>${esc(f.name)}</b></div><button class="act ${a.supportFrontId===f.id?'primary':''}" data-a="order" data-o='${JSON.stringify({type:'attach_air_group',armyId:a.id,frontId:a.supportFrontId===f.id?null:f.id})}'>${a.supportFrontId===f.id?'RELEASE':'ASSIGN'}</button></div>`).join(''):'';
      return [a.name,this.campaignPageHtml('air',`<div class="row"><div class="main"><b>${esc(a.name)}</b><span>${esc(placeName(st,a.territoryId))} · ${unitCount(a.units)} wings · ${Object.entries(a.units).reduce((n,[id,c])=>n+aircraftPerWing(UNIT_BY_ID[id])*c,0)} aircraft · Base capacity ${airBaseCapacity(st.cities[a.territoryId])} wings</span></div><button class="act" data-a="choose-commander" data-id="${a.id}">${esc(gp?.name||'APPOINT COMMANDER')}</button></div>`+armyUnitStripHtml(a.units,civ,UNIT_BY_ID,uid=>uniqueUnitFor(st,a.owner,uid),a,menPerUnit) +autoBox(this,'army',a.id)+this.airCommandStaffHtml(a)+support+`<div class="sec">REBASE ${optionHelp('Rebase','National air groups may move between your operational cities within the shortest wing range. They project air power but do not occupy territory.')}</div>`+(bases.map(c=>`<div class="row"><div class="main"><b>${esc(c.name)}</b></div><button class="act" data-a="order" data-o='${JSON.stringify({type:'army_move',armyId:a.id,targetId:c.territoryId,stance:'move'})}'>REBASE</button></div>`).join('')||'<p class="note">No other operational base within range.</p>')+`<div class="acts"><button class="act" data-a="order" data-o='${JSON.stringify({type:'garrison_army',armyId:a.id})}'>RETURN TO GARRISON</button></div>`)];
    }
    const fleet = isFleet(a), ST = fleet ? FLEET_STANCE : STANCE;
    const atkStr = fmt(unitsStrength(st, a.owner, a.units, { attacking: true, general: gp, naval: fleet, army: a })); const defStr = fmt(unitsStrength(st, a.owner, a.units, { attacking: false, general: gp, naval: fleet, army: a }));
    const livingMen = menOf(a.units, a.hp), fullMen = menOf(a.units);
    const hpPct = armyHealthPct(a);
    const rk = rankInfo(armyAvgRank(a));
    const eqW = EQUIP_TIERS[a.equip?.w || 0], eqA = EQUIP_TIERS[a.equip?.a || 0];
    const doc = eraWarfareBonus(st, a.owner, a.units, { attacking: true, naval: fleet });
    const org = fleet ? null : organizationCapabilities(st, a.owner);
    const cCnt = fleet ? 0 : combatUnitCount(a.units), sCnt = fleet ? 0 : supportUnitCount(a.units);
    const jrs = fleet ? [] : (a.juniorIds || []).map(id => st.greatPeople?.[id]).filter(g => g && g.alive);
    const aTab = mine ? this.setTabs([['roster','ROSTER'],['cmd','ORGANIZATION'],['orders','ORDERS']], 'army') : 'orders';
    const capBadges = fleet ? '' : `<div class="org-bar"><span class="pill">${esc(org.label.toUpperCase())}</span><span class="pill">⚔ ${cCnt}/${org.cap}</span>${org.supportCap > 0 || sCnt > 0 ? `<span class="pill ally">✚ ${sCnt}/${org.supportCap}</span>` : ''}${org.jrCap > 0 ? `<span class="pill">★ ${jrs.length}/${org.jrCap} JR</span>` : ''}<button class="act sm" data-a="army-dossier" data-id="${a.id}" style="margin-left:auto">RECORDS</button></div>`;
    const headerHtml = `<div class="army-cmd">${mine&&!fleet?autoBox(this,'army',a.id):''}${mine?`<button class="commander-select" data-a="choose-commander" data-id="${a.id}" aria-label="Choose commander">`:''}${gp ? `<div class="gp-frame${gp.historical ? ' leg' : ''}"><img onerror="this.style.display='none'" src="${portraitArt(gp, civ)}" alt=""></div>` : `<div class="gp-frame empty-cmd phase7-no-commander">${p7Icon("none")}</div>`}${mine?'</button>':''}<div class="ac-info"><div class="flag-inline">${flagSvg(civ, 'sm')}<b>${esc(a.name)}</b>${mine?`<button class="phase6-pencil" data-a="rename" data-kind="army" data-id="${a.id}" aria-label="Rename army">✎</button>`:''}</div><div class="ac-sub">${gp ? `${esc(gp.name)} · ${TRAIT_BY_ID[gp.trait].name} ${personRankDisplay(gp,civ,militaryBranch(a,UNIT_BY_ID))}` : fleet ? 'Fleet' : 'Army'} · ${esc(placeName(st, a.territoryId))}</div><div class="ac-stats"><span>⚔ ${atkStr}</span><span>⛨ ${defStr}</span><span>${fleet ? '⚓ ' + unitCount(a.units) + ' ships' : `${fmt(livingMen)} men (${hpPct}%)`}</span></div></div></div>` + capBadges;
    if (!mine) {
      let h = headerHtml + armyUnitStripHtml(a.units, civ, UNIT_BY_ID, (uid) => uniqueUnitFor(st, a.owner, uid), a, menPerUnit);
      if (!fleet) h += this.armyMakeup(a);
      return [a.name, h];
    }
    if (aTab==='roster'||aTab==='cmd') return [a.name, this.campaignPageHtml(aTab==='cmd'?'army-organization':'army-roster',this.armyRosterHtml(a,aTab==='cmd'))];
    if (fleet) return [a.name, this.campaignPageHtml('navy','<div class="phase102-orders-panel">'+headerHtml+this.fleetCommands(a)+'</div>')];
    const sc = st.cities[a.territoryId];
    const fr = frontOf(st, a.id);
    if (aTab === 'orders') {
      let h = headerHtml + '<div class="sec">Operational command</div>';
      if (sc?.siege && sc.siege.by === a.owner) h += siegeBox(st, sc, st.territories[a.territoryId]);
      if (isEncircled(st, a, terr)) h += '<p class="note"><span class="pill war">ENCIRCLED (−25% COMBAT)</span> Cut off from supply.</p>';
      if (sc?.siege && sc.siege.by === pid && sc.siege.walled && !a.order?.assault) { const o = { type: 'assault', armyId: a.id }; const v = this.probe(o); h += `<div class="row"><div class="main"><b>STORM WALLS</b><span>${(sc.wallHp ?? 100) > 0 ? 'Walls still stand — heavy losses.' : 'Walls breached!'}</span></div><button class="act sm danger" data-a="order" data-o='${JSON.stringify(o)}' ${v !== true ? 'disabled' : ''}>⚔ STORM</button></div>`; }
      const pend = this.pendingFor(o => o.armyId === a.id);
      if (pend.length) h += pend.map(o => `<div class="row"><div class="main"><b>${o.type === 'army_move' ? `${STANCE[o.stance]} → ${esc(placeName(st, o.targetId))}` : o.type.replace('_', ' ')} <span class="pill queued">QUEUED</span></b></div><button class="act sm" data-a="cancel" data-id="${o.orderId}">UNDO</button></div>`).join('');
      h += `<div class="acts compact-bar">${[['move', 'MOVE', ''], ['attack', 'ATTACK', 'danger'], ['defend', 'DEFEND', ''], ['raid', 'RAID', '']].map(([sn, lbl, cls]) => `<button class="act sm ${cls}" data-a="target" data-stance="${sn}"><img class="phase102-command-icon" src="${phase102Emblem(sn,civ.eraId)}" alt="">${lbl}</button>`).join('')}${a.order ? `<button class="act sm" data-a="order" data-o='${JSON.stringify({ type: 'army_stop', armyId: a.id })}'>⏹ HALT</button>` : ''}</div>`;
      if (knows(st, pid, BOMBARD_TECH) && armyArtilleryPower(a) > 0) { const q = barrageTargets(st, a); h += `<div class="acts"><button class="act sm danger" data-a="bombard-pick" data-id="${a.id}" ${q.ok ? '' : `disabled title="${esc(q.reason)}"`}>💥 BOMBARD</button></div>${q.ok ? '' : `<p class="note">${esc(q.reason)}</p>`}`; }
      h += `<div class="sec">STANCE &amp; TACTICS</div><div class="acts">${Object.values(OP_STANCES).map(os => `<span class="tactic-action"><button class="act sm ${(a.opStance || 'normal') === os.id ? 'primary' : ''}" data-a="set-op-stance" data-id="${a.id}" data-op="${os.id}">${os.icon} ${os.name.toUpperCase()}</button>${optionHelp(os.name, os.text)}</span>`).join('')}</div>`;
      h += this.tacticButtons(a);
      h += `<div class="slider compact"><label>CAPTURE</label><select data-fate>${['occupy', 'sack', 'raze'].map(f => `<option value="${f}" ${this.fate === f ? 'selected' : ''}>${f[0].toUpperCase() + f.slice(1)}</option>`).join('')}</select>${st.territories[a.territoryId].owner === pid && st.cities[a.territoryId] && !a.levyUntil ? `<button class="act sm" data-a="order" data-o='${JSON.stringify({ type: 'garrison_army', armyId: a.id })}'>🏰 GARRISON</button>` : ''}<button class="act sm danger" data-a="order" data-o='${JSON.stringify({ type: 'disband', armyId: a.id })}'>✕</button></div>`;
      const works = FIELD_WORKS.filter(w => ['trenches', 'earthworks'].includes(w.id) && knows(st, pid, w.requires)), here = st.territories[a.territoryId];
      const frontHtml = armyFrontActions(this, a), dig = here?.owner === pid ? works.map(w => { const q = quoteFieldWork(st, pid, a.territoryId, w.id), lv = here.fieldWorks?.[w.id] || 0; return `<button class="act sm" data-a="phase102-trench" data-id="${esc(a.id)}" data-work="${w.id}" ${q.ok ? '' : 'disabled'} title="${esc(q.ok ? w.text : q.reason)}">BUILD ${w.id === 'trenches' ? `TRENCHES ${Math.min(3, lv + 1)}/3` : 'DITCH AND BANK'}${q.ok ? ` · ${costText(q.cost)}` : lv >= (w.maxLevel || 1) ? ' ✓' : ''}</button>`; }).join('') : '';
      if (frontHtml || dig) h += `<div class="sec">${frontHtml ? 'Front &amp; field works' : 'Field works'}</div>${frontHtml}${dig ? `<div class="acts">${dig}</div>` : ''}`;
      return [a.name, this.campaignPageHtml('army-orders','<div class="phase102-orders-panel">'+h+'</div>')];
    }
    let organizationHtml = '';
    {
      let h = (org?.canGroupOOB ? this.armyOOBHtml(a) : '') + this.armyMakeup(a) + this.armyOrganizationHtml(a, org, jrs);
      const peers = Object.values(st.armies).filter(x => x.owner === pid && x.id !== a.id && x.territoryId === a.territoryId && !isFleet(x));
      if (peers.length) h += `<div class="sec">MERGE WITH CO-LOCATED</div><div class="acts">${peers.map(x => `<button class="act sm" data-a="order" data-o='${JSON.stringify({ type: 'merge_armies', armyId: a.id, intoArmyId: x.id })}'>⊕ ${esc(x.name.toUpperCase())}</button>`).join('')}</div>`;
      organizationHtml = h;
    }
    let h = headerHtml + organizationHtml + `<div class="stat-strip"><span>${rk.rank > 0 ? `${rk.glyph} ${esc(rk.label)}` : 'Rank 0'}</span><span>${eqW.tier > 0 ? `⚔ ${eqW.name} +${eqW.atkPct}%` : 'Std Gear'}</span>${doc.label ? `<span>${esc(doc.label)}</span>` : ''}</div>`;
    if (rk.rank >= 2) h += `<div class="acts"><button class="act sm primary" data-a="order" data-o='${JSON.stringify({ type: 'promote_officer', armyId: a.id })}'>★ PROMOTE OFFICER · ✶15</button></div>`;
    const gearTier = cityEquipTier(st, pid, a.territoryId);
    if (gearTier > (a.equip?.w || 0) && st.territories[a.territoryId]?.owner === pid && st.cities[a.territoryId] && !st.cities[a.territoryId].ruins) {
      const ro = { type: 'rearm_army', armyId: a.id };
      const rv = validateOrder({ ...ro, civId: pid, orderId: 'probe', expectedTurn: st.turn }, st, this.s.pending);
      const gm = EQUIP_TIERS[gearTier];
      h += `<div class="row"><div class="main"><b>EQUIP ${gm.name.toUpperCase()} (⚔+${gm.atkPct}%/⛨+${gm.defPct}%)</b><span class="cost">${costText(orderCost(st, { ...ro, civId: pid }))}</span></div><button class="act sm primary" data-a="order" data-o='${JSON.stringify(ro)}' ${rv !== true ? 'disabled' : ''}>EQUIP</button></div>`;
    }
    const ups = Object.keys(a.units).filter(u => upgradeTarget(st, pid, u));
    if (ups.length) h += `<div class="sec">UPGRADE UNITS</div>` + ups.map(u => { const o = { type: 'upgrade_units', armyId: a.id, unitId: u }; const v = validateOrder({ ...o, civId: pid, orderId: 'probe', expectedTurn: st.turn }, st, this.s.pending); return `<div class="row"><div class="main"><b>${a.units[u]}× ${UNIT_BY_ID[u].name} → ${upgradeTarget(st, pid, u).name}</b><span class="cost">${costText(orderCost(st, { ...o, civId: pid }))}</span></div><button class="act sm" data-a="order" data-o='${JSON.stringify(o)}' ${v !== true ? 'disabled' : ''}>UPGRADE</button></div>`; }).join('');
    const free = Object.values(st.greatPeople).filter(g => g.civId === pid && g.alive && g.role !== 'general');
    if (free.length) h += `<div class="sec">APPOINT GENERAL</div>` + free.map(g => `<div class="row gp-row"><div class="gp-frame${g.historical ? ' leg' : ''}"><img onerror="this.style.display='none'" src="${portraitArt(g, civ)}" alt="" loading="lazy"></div><div class="main"><b>${esc(g.name)}</b><span>${TRAIT_BY_ID[g.trait].name}${g.role !== 'none' ? ` · ${g.role}` : ''}</span></div><button class="act sm" data-a="order" data-o='${JSON.stringify({ type: 'assign_gp', gpId: g.id, role: 'general', targetId: a.id })}'>APPOINT</button></div>`).join('');
    return [a.name, h];
  }
  /** Build 3.9: Grouped Order of Battle (unlocked by Military Drill) separating combat branches and support attachments. */
  armyOOBHtml(a) {
    const groups = { infantry: [], ranged: [], cavalry: [], artillery: [], special: [], support: [] };
    for (const [uid, cnt] of Object.entries(a.units || {})) {
      if (!cnt) continue;
      const d = UNIT_BY_ID[uid]; if (!d || d.naval) continue;
      const br = d.role === 'support' ? 'support' : branchOfUnit(d);
      (groups[br] || groups.special).push(`${cnt}× ${d.name}`);
    }
    const labels = [['infantry', 'INFANTRY'], ['ranged', 'RANGED'], ['cavalry', 'MOBILE / ARMOR'], ['artillery', 'ARTILLERY / SIEGE'], ['special', 'SPECIAL'], ['support', 'SUPPORT ATTACHMENTS']];
    const cards = labels.filter(([k]) => groups[k].length).map(([k, lbl]) => `<div class="oob-card${k === 'support' ? ' sup' : ''}"><b>${lbl}</b><span>${groups[k].map(esc).join(' · ')}</span></div>`).join('');
    return cards ? `<div class="oob-grid">${cards}</div>` : '';
  }
  /** Build 3.9: Tech-evolving Organization & Junior Officers panel inside the army drawer. */
  armyOrganizationHtml(a, org, jrs) {
    const st = this.st, pid = this.s.playerId, civ = st.civilizations[a.owner] || {};
    const tot = unitCount(a.units);
    const availJrs = org.jrCap > 0 ? Object.values(st.greatPeople || {}).filter(g => g.civId === pid && g.alive && (!g.role||g.role==='none') && g.id !== a.generalId && !(a.juniorIds || []).includes(g.id)) : [];
    let out = '';
    if (org.jrCap > 0) {
      out += `<div class="sec">JUNIOR OFFICERS (${jrs.length}/${org.jrCap})</div>`;
      if (jrs.length) out += jrs.map(j => `<div class="row"><div class="main"><b>${esc(j.name)} ${personRankDisplay(j,civ,militaryBranch(a,UNIT_BY_ID),'officer')}</b><span>${esc(TRAIT_BY_ID[j.trait]?.name || j.trait)} · ${Math.round(officerForceShare(st,a,j.id)*100)}% personnel command</span></div><button class="act" data-a="inline-rmjr" data-id="${a.id}" data-gp="${j.id}">REMOVE</button></div>`).join('');
      if (jrs.length < org.jrCap && availJrs.length) out += `<div class="acts">${availJrs.slice(0, 3).map(g => `<button class="act" data-a="inline-addjr" data-id="${a.id}" data-gp="${g.id}">+ JR: ${esc(g.name.toUpperCase())}</button>`).join('')}</div>`;
      else if (!jrs.length) out += `<p class="note">Assign Great People as Junior Officers (commands a share of actual paid formations and can lead detachments).</p>`;
    }
    if (!a.levyUntil && tot >= 2) {
      const btns = [];
      btns.push(`<button class="act" data-a="split-quick" data-mode="half" data-id="${a.id}">SPLIT HALF</button>`);
      if (org.canDetachWing) btns.push(`<button class="act" data-a="split-quick" data-mode="wing" data-id="${a.id}">DETACH WING</button>`);
      if (org.canSplitRegiments) btns.push(`<button class="act primary" data-a="split-modal" data-id="${a.id}">ORGANIZE / SPLIT</button>`);
      if (org.canSplitDivisions && tot >= 4) btns.push(`<button class="act" data-a="split-quick" data-mode="div2" data-id="${a.id}">FORM 2 DIVISIONS</button>`);
      if (org.canSplitDivisions && tot >= 6) btns.push(`<button class="act" data-a="split-quick" data-mode="div3" data-id="${a.id}">DETACH 1/3 CORPS</button>`);
      if (org.canDetachSquad) btns.push(`<button class="act" data-a="split-quick" data-mode="squad" data-id="${a.id}">DETACH RAPID SQUAD</button>`);
      out += `<div class="sec">FORMATION &amp; ORGANIZATION (${esc(org.label.toUpperCase())})</div><div class="acts">${btns.join('')}</div>`;
    }
    return out;
  }
  /** Build 3.9: Compute balanced/wing/squad detachments and issue a split_army order. */
  quickSplitArmy(armyId, mode) {
    const st = this.st, pid = this.s.playerId, a = st.armies?.[armyId];
    if (!a || a.owner !== pid) return;
    const entries = Object.entries(a.units || {}).filter(([, n]) => n > 0);
    const tot = unitCount(a.units);
    if (tot < 2) { this.toast('Need at least 2 units to split.', true); return; }
    const req = {};
    const pickEntries = (pred, frac = 0.5) => {
      for (const [u, n] of entries) {
        if (!pred(u, UNIT_BY_ID[u])) continue;
        const take = Math.max(1, Math.floor(n * frac));
        if (take > 0) req[u] = take;
      }
    };
    let label = 'Detachment';
    if (mode === 'wing') {
      pickEntries((u, d) => d && (d.role === 'cav' || d.role === 'lightcav' || d.role === 'ranged' || d.role === 'siege' || d.role === 'art'), 1);
      label = 'Flank Wing';
    } else if (mode === 'squad') {
      pickEntries((u, d) => d && (d.role === 'armor' || d.role === 'cav' || d.role === 'lightcav' || d.role === 'gunship' || (d.speed || 1) >= 2), 0.5);
      if (unitCount(req) > 0) {
        const sup = entries.find(([u]) => isSupportUnit(u));
        if (sup) req[sup[0]] = 1;
      }
      label = 'Rapid Task Force';
    } else if (mode === 'div3') {
      pickEntries(() => true, 1 / 3);
      label = 'Division';
    } else {
      pickEntries(() => true, 0.5);
      label = mode === 'div2' ? 'Division' : 'Detachment';
    }
    // Ensure strict non-empty subset leaving >=1 unit in parent
    if (unitCount(req) < 1) { const first = entries.find(([, n]) => n >= 2) || entries[0]; if (first) req[first[0]] = Math.max(1, Math.floor(first[1] / 2)); }
    if (unitCount(req) >= tot) {
      const keys = Object.keys(req);
      const last = keys[keys.length - 1];
      req[last]--; if (req[last] <= 0) delete req[last];
    }
    if (unitCount(req) < 1 || unitCount(req) >= tot) { this.toast('Cannot split this formation cleanly.', true); return; }
    const aliveJrs = (a.juniorIds || []).filter(jid => st.greatPeople?.[jid]?.alive);
    const jrId = aliveJrs[0] || null;
    const nm = `${a.name.slice(0, 18)} ${label}`;
    this.order({ type: 'split_army', armyId: a.id, units: req, ...(jrId ? { juniorId: jrId } : {}), name: nm }, `${nm} will detach at End Turn${jrId ? ` under ${st.greatPeople[jrId].name}` : ''}.`);
  }
  /** Build 3.9: Custom Split & Organize modal (unlocked by Military Drill) with regiment/support sliders & Junior Officer promotion. */
  openSplitArmyModal(armyId) {
    const st = this.st, pid = this.s.playerId, a = st.armies?.[armyId];
    if (!a || a.owner !== pid) return;
    const entries = Object.entries(a.units || {}).filter(([, n]) => n > 0);
    const tot = unitCount(a.units);
    const sel = Object.fromEntries(entries.map(([u, n]) => [u, Math.floor(n / 2)]));
    if (unitCount(sel) < 1 && entries.length) sel[entries[0][0]] = 1;
    if (unitCount(sel) >= tot && entries.length) sel[entries[0][0]] = Math.max(0, sel[entries[0][0]] - 1);
    const jrs = (a.juniorIds || []).map(id => st.greatPeople?.[id]).filter(g => g && g.alive);
    let chosenJr = jrs[0]?.id || '';
    const org = organizationCapabilities(st, pid);
    const m = document.createElement('div'); m.className = 'modal';
    m.innerHTML = `<div class="card"><h2>ORGANIZE &amp; SPLIT ${esc(a.name.toUpperCase())}</h2><div class="yr" id="split-hdr"></div>
      <div class="slider-card compact"><div class="sl-h"><span>✂ QUICK SPLIT RATIO</span><b id="split-pct">50%</b></div><input id="split-ratio-sl" type="range" min="10" max="90" step="10" value="50"></div>
      <div id="split-rows" style="max-height:36vh;overflow:auto"></div><div id="split-jrs"></div>
      <div class="slider" style="margin-top:8px"><label>NAME</label><input id="split-name" type="text" maxlength="32" value="${esc(a.name.slice(0, 18))} Det." style="flex:1;padding:6px;background:rgba(3,7,20,.7);color:var(--ink);border:1px solid var(--gold-dim)"></div>
      <div class="acts" style="justify-content:center;margin-top:10px"><button class="act sm" data-sx="cancel">CANCEL</button><button id="split-confirm" class="act sm primary" data-sx="confirm">DETACH AT END TURN</button></div></div>`;
    const render = (syncSlider = true) => {
      const req = Object.fromEntries(Object.entries(sel).filter(([, n]) => n > 0));
      const cSel = combatUnitCount(req), sSel = supportUnitCount(req), rTot = unitCount(req);
      const remTot = tot - rTot;
      const valid = rTot >= 1 && remTot >= 1 && cSel <= org.cap && sSel <= org.supportCap;
      const pctNow = Math.round((rTot / Math.max(1, tot)) * 100);
      const hdr = m.querySelector('#split-hdr'); if (hdr) hdr.textContent = `DETACHING ${cSel}/${org.cap} COMBAT · ${sSel}/${org.supportCap} SUPPORT · PARENT KEEPS ${remTot}`;
      const pctEl = m.querySelector('#split-pct'); if (pctEl) pctEl.textContent = `${pctNow}%`;
      if (syncSlider) { const sl = m.querySelector('#split-ratio-sl'); if (sl) sl.value = String(Math.max(10, Math.min(90, Math.round(pctNow / 10) * 10))); }
      const rowsEl = m.querySelector('#split-rows');
      if (rowsEl) rowsEl.innerHTML = entries.map(([u, n]) => {
        const d = UNIT_BY_ID[u]; const isSup = isSupportUnit(u);
        return `<div class="split-row"><div class="main"><b>${esc(d?.name || u)}${isSup ? ' <span class="pill ally">SUPPORT</span>' : ''}</b><span>Parent keeps ${n - sel[u]} · Detaching <b>${sel[u]}</b> / ${n}</span></div><button class="act sm" data-sd="${u}" data-delta="-1">−</button><button class="act sm" data-sd="${u}" data-delta="1">+</button></div>`;
      }).join('');
      const jrsEl = m.querySelector('#split-jrs');
      if (jrsEl) jrsEl.innerHTML = jrs.length ? `<div class="sec">DETACHMENT COMMANDER</div><div class="acts"><button class="act sm ${!chosenJr ? 'primary' : ''}" data-sjr="">NO COMMANDER</button>${jrs.map(j => `<button class="act sm ${chosenJr === j.id ? 'primary' : ''}" data-sjr="${j.id}">★ ${esc(j.name.toUpperCase())}</button>`).join('')}</div>` : '';
      const cBtn = m.querySelector('#split-confirm'); if (cBtn) cBtn.disabled = !valid;
    };
    render(true);
    m.addEventListener('input', e => {
      if (e.target && e.target.id === 'split-ratio-sl') {
        const frac = Number(e.target.value) / 100;
        for (const [u, n] of entries) sel[u] = Math.round(n * frac);
        if (unitCount(sel) < 1 && entries.length) sel[entries[0][0]] = 1;
        if (unitCount(sel) >= tot && entries.length) { const k = entries.find(([u]) => sel[u] > 0)?.[0]; if (k) sel[k]--; }
        render(false);
      }
    });
    m.addEventListener('click', e => {
      const sd = e.target.closest('[data-sd]');
      if (sd) {
        const u = sd.dataset.sd, d = Number(sd.dataset.delta), mx = a.units[u] || 0;
        sel[u] = Math.max(0, Math.min(mx, (sel[u] || 0) + d));
        render(); return;
      }
      const sjr = e.target.closest('[data-sjr]');
      if (sjr) { chosenJr = sjr.dataset.sjr; render(); return; }
      const sx = e.target.closest('[data-sx]');
      if (!sx) return;
      if (sx.dataset.sx === 'confirm') {
        const req = Object.fromEntries(Object.entries(sel).filter(([, n]) => n > 0));
        const nm = m.querySelector('#split-name')?.value?.trim() || `${a.name.slice(0, 18)} Det.`;
        this.order({ type: 'split_army', armyId: a.id, units: req, ...(chosenJr ? { juniorId: chosenJr } : {}), name: nm }, `${nm} will detach at End Turn.`);
      }
      m.remove();
    });
    this.root.append(m);
  }
  fleetCommands(a) {
    const st = this.st, pid = this.s.playerId;
    const pend = this.pendingFor(o => o.armyId === a.id);
    let h = pend.map(o => `<div class="row"><div class="main"><b>${o.type === 'army_move' ? `${FLEET_STANCE[o.stance]} → ${esc(placeName(st, o.targetId))}` : o.type.replace('_', ' ')} <span class="pill queued">END TURN</span></b></div><button class="act" data-a="cancel" data-id="${o.orderId}">UNDO</button></div>`).join('');
    const lift = fleetLiftPersonnel(a);
    const liftUsed = usedLiftPersonnel(a,st.turn);
    h += `<div class="sec">COMMAND</div><p class="note">Transport lift: <b>${liftUsed.toLocaleString()}/${lift.toLocaleString()}</b> personnel committed this turn. Transport convoys and assault ships carry the most; submarines carry only small detachments. Station a fleet with spare lift on the route to ship an army across. A second fleet with warships clears enemy waters and blockades ports.</p><div class="acts"><button class="act" data-a="target" data-stance="move">SAIL</button><button class="act danger" data-a="target" data-stance="attack">BLOCKADE</button></div>
      <div class="acts">${a.order ? `<button class="act" data-a="order" data-o='${JSON.stringify({ type: 'army_stop', armyId: a.id })}'>HOLD</button>` : ''}${st.territories[a.territoryId].owner === pid && st.cities[a.territoryId] ? `<button class="act" data-a="order" data-o='${JSON.stringify({ type: 'garrison_army', armyId: a.id })}'>DOCK IN PORT</button>` : ''}${Object.values(st.armies).filter(x => x.owner === pid && x.id !== a.id && x.territoryId === a.territoryId && isFleet(x)).map(x => `<button class="act" data-a="order" data-o='${JSON.stringify({ type: 'merge_armies', armyId: a.id, intoArmyId: x.id })}'>MERGE INTO ${esc(x.name.toUpperCase())}</button>`).join('')}<button class="act danger" data-a="order" data-o='${JSON.stringify({ type: 'disband', armyId: a.id })}'>SCUTTLE</button></div>`;
    return h + this.tacticButtons(a);
  }
  policyPanel(kind) {
    const laws = kind === 'laws';
    const groups = laws ? lawsByCategory(this.st,this.s.playerId) : decisionsByCategory(this.st,this.s.playerId);
    const options = Object.keys(groups).filter(key => groups[key].length);
    const category = options.includes(this.tab[kind + 'Category']) ? this.tab[kind + 'Category'] : options[0];
    const select = `<div class="phase102-law-categories">${options.map(key=>`<button class="act ${key===category?'primary':''}" data-a="law-category" data-kind="${kind}" data-cat="${esc(key)}">${esc(key.replaceAll('_',' '))}</button>`).join('')}</div>`;
    const render = laws ? lawsPanelHtml : decisionsPanelHtml;
    return select + render(this.st, this.s.playerId, { category, probe: o => this.probe(o) });
  }
  tacticButtons(army, immediate = false) {
    const groups = { charge: 'Assault', hold: 'Defense', flank: 'Maneuver', skirmish: 'Maneuver' };
    const current = this.pendingFor(o => o.type === 'set_tactic' && o.armyId === army.id).at(-1)?.tactic || army.tactic;
    const byGroup = new Map();
    for (const [id, tactic] of tacticsFor(this.st, army)) {
      const name = tactic.group || groups[id];
      if (!byGroup.has(name)) byGroup.set(name, []);
      const order = { type: 'set_tactic', armyId: army.id, tactic: id };
      const allowed = immediate ? tacticEligibility(this.st, army, id) : this.probe(order);
      const action = immediate
        ? `data-engage-tactic="${esc(army.id)}" data-tactic="${id}"`
        : `data-a="order" data-o='${esc(JSON.stringify(order))}'`;
      const selected = current === id && allowed === true;
      byGroup.get(name).push(`<span class="tactic-action"><button class="act sm ${selected ? 'primary' : ''}" aria-pressed="${selected}" ${action} ${allowed === true ? '' : 'disabled'}>${esc(tactic.name)}</button>${optionHelp(tactic.name, tactic.text, allowed !== true && allowed)}</span>`);
    }
    return [...byGroup].map(([name, buttons]) => `<details class="tactic-group"><summary>${name}</summary><div class="acts">${buttons.join('')}</div></details>`).join('');
  }
  treasuryHtml() {
    return treasuryPanelHtml(this.st, this.s.playerId, { probe: o => this.probe(o), pending: this.s.pending });
  }
  /** What the builders in ui/option_panels.js need besides the state. */
  optionCtx() { return { probe: o => this.probe(o), pending: this.s.pending }; }
  vRealm() {
    const st = this.st, pid = this.s.playerId, civ = this.player();
    const stateTabs = [['council','COUNCIL'],['faith','RELIGION'],['people','GREAT PEOPLE']];
    const primary = [['overview','OVERVIEW'],...stateTabs,...(knows(st,pid,'cartography')||Object.values(st.territories).some(t=>t.owner===pid&&t.colony)?[['colonies','COLONIES']]:[]),...(knows(st,pid,'mass_media')?[['ideology','IDEOLOGY']]:[]),...(knows(st,pid,'orbital_mechanics')||st.space?.[pid]?[['space','SPACE']]:[]),...(civ.eraId==='future'||st.doomsday?[['doomsday','DOOMSDAY']]:[])];
    const stateIds = ['council','people','faith','laws','decisions'];
    const hidden = ['gov','stability','ambitions','chronicle','wonders','victory','ages','path','laws','decisions'];
    const valid = [...primary.map(x=>x[0]),...stateIds,...hidden];
    let tab = valid.includes(this.tab.realm) ? this.tab.realm : 'overview';
    if(tab==='state')tab='council';
    this.tab.realm=tab;
    this.tab.realmNav=primary.some(x=>x[0]===tab)?tab:'overview';
    this.setTabs(primary,'realmNav');
    const subNav=hidden.includes(tab)?'<div class="acts"><button class="act sm" data-a="realm-sub" data-sub="overview">← OVERVIEW</button></div>':'';
    const y = realmYield(st, pid), pace = civPace(st, this.s.playerId);
    const marketButton = (id, qty, buy = false, income = null) => { const q = buy ? quoteStrategicPurchase(st, pid, id, qty, this.s.pending, income) : quoteResourceSale(st, pid, id, qty, this.s.pending, income); const price = buy ? strategicPurchaseCost(st,pid,id,qty) : marketSalePrice(id) * qty; return `<button class="act" data-a="${buy ? 'buy-strategic' : 'sell-resource'}" data-res="${id}" data-qty="${qty}" ${q.ok ? '' : 'disabled'} title="${esc(q.ok ? (buy ? 'Purchase from market' : 'Sell surplus') : q.reason)}">${buy ? 'BUY' : 'SELL'} ${qty} (${price}g)</button>${q.ok ? '' : `<small class="why">${esc(q.reason)}</small>`}`; };
    let h = '';
    if (tab === 'overview') {
      const terrs = Object.values(st.territories).filter(t => t.owner === pid);
      const node = currentNode(st, pid);
      const lead=st.greatPeople?.[civ.leaderGpId],res=st.resources[pid],armies=Object.values(st.armies||{}).filter(a=>a.owner===pid&&!isFleet(a));
      const si=strategicIncome(st,pid);
      const nets={gold:(y.gold-y.upkeepGold)*pace,food:(y.food-y.foodUse-y.upkeepFood)*pace,wood:y.wood*pace,stone:y.stone*pace,manpower:y.manpower*pace,influence:y.influence*pace};
      for(const k of STRATEGIC.filter(x=>si.revealed.includes(x.id)))nets[k.id]=(si.income[k.id]||0)-(si.burn[k.id]||0);
      h=`<div class="imperial-realm-hero">${lead?'<img src="'+portraitArt(lead,civ)+'" alt="" loading="lazy">':''}<div><h2 class="phase8-nation-title"><button class="phase7-flag-edit" data-a="customize-banner" aria-label="Customize flag">${flagSvg(civ,'lg')}</button><span>${esc(civ.displayName)}</span> <button class="phase6-pencil" data-a="rename" data-kind="civ" data-id="${pid}" aria-label="Rename nation">✎</button></h2><p>${esc(lead?.name||'')}</p><span>${esc(ERA_BY_ID[civ.eraId].name)}</span><div style="display:flex;justify-content:flex-end"><button class="act sm" data-a="automation-management">AUTO</button></div></div></div>
      <div class="phase7-government"><b>Government</b><span>${esc(GOVERNMENT_BY_ID[civ.government].name)}</span><button class="act sm" data-a="realm-sub" data-sub="gov">ADOPT</button></div>
      <dl class="kv"><dt>PEOPLE</dt><dd>${esc(civ.people)}${node?' → '+esc(TRANSFORMATION_BY_ID[node]?.name):''}</dd><dt>ERA</dt><dd>${ERA_BY_ID[civ.eraId].name}</dd><dt>TERRITORIES</dt><dd>${terrs.length}</dd><dt>POPULATION</dt><dd>${pplN(peopleOf(st,pid))}</dd><dt>MANPOWER</dt><dd><button class="act sm" data-a="resource-details" data-res="manpower">${fmt(res.manpower??0)}k ›</button></dd><dt>INFLUENCE</dt><dd><button class="act sm" data-a="resource-details" data-res="influence">${fmt(res.influence??0)} ›</button></dd><dt>STABILITY</dt><dd><button class="act sm" data-a="realm-sub" data-sub="stability">${nationStability(st,pid)} ›</button></dd><dt>LEGACY</dt><dd>${civ.score}</dd></dl>
      <div class="phase7-government phase7-realm-actions"><button class="act" data-a="realm-sub" data-sub="ambitions">MISSIONS</button><button class="act" data-a="realm-sub" data-sub="path">CULTURE</button><button class="act" data-a="realm-sub" data-sub="laws">LAWS &amp; DECREES</button></div>
      <div class="sec phase8-economy-head"><span>ECONOMY BALANCE</span><button class="act sm" data-a="open-ledger" data-ltab="resources">LEDGER</button><button class="act sm" data-a="open-ledger" data-ltab="spending">SPENDING</button></div><div class="phase7-economy">${Object.entries(nets).filter(([k])=>k!=='manpower'&&k!=='influence').map(([k,v])=>'<div><button class="phase8-resource-name" data-a="resource-details" data-res="'+esc(k)+'">'+(ICON[k]||STRATEGIC.find(x=>x.id===k)?.icon||'◆')+' '+esc(RESOURCE_LABELS[k]||STRATEGIC.find(x=>x.id===k)?.name||k)+'</button><b>'+fmt(res[k]??0)+(k==='manpower'?'k':'')+'</b><strong class="'+(v>0?'p7-up':v<0?'p7-down':'')+'">'+(v>0?'▲ +':v<0?'▼ ':'• ')+fmt(v)+'</strong></div>').join('')}</div>`;
    } else if (tab === 'council') h = this.vCouncil();
    else if (tab === 'stability') h = stabilityPanelHtml(st, pid, { probe: o => this.probe(o) });
    else if (tab === 'wonders') h = this.vWonders();
    else if (tab === 'ambitions') h = this.vAmbitions();
    else if (tab === 'chronicle') h = this.vChronicle();
    else if (tab === 'ages') h = this.vAges();
    else if (tab === 'faith') h = this.campaignPageHtml('faith',this.vFaith());
    else if (tab === 'colonies') h = this.vColonies();
    else if (tab === 'ideology') h = this.vIdeology();
    else if (tab === 'space') h = this.vSpace();
    else if (tab === 'doomsday') h = this.vDoomsday();
    else if (tab === 'path') h = this.vNationPath();
    else if (tab === 'decisions' || tab === 'laws') {
      const LD = st.lawsAndDecisions[pid]; const active = (LD.active || []).filter(d => d.until > st.turn);
      const lawsHelp = `Influence (${fmt(st.resources[pid].influence)} / ${influenceCap(st, pid)}) fuels Laws, Decisions, Council/Dynasty actions, Covert Ops, Holy Wars, and Orbital Ops. Earn more through Era growth, World Wonders, Alliances & Trade, High Stability (80%+), High Faith Fervor, Grand Sanctuaries, Council Ministers, and Battlefield Victories.`;
      h = '';
      if (active.length) h += `<div class="sec">IN EFFECT</div>` + active.filter(a => DECISIONS.some(d => d.id === a.id)).map(a => `<div class="row"><div class="main"><b>${esc(DECISIONS.find(d => d.id === a.id).name.toUpperCase())}</b><span>${esc(DECISIONS.find(d => d.id === a.id).text)} Ends turn ${a.until}.</span></div></div>`).join('');
      h = this.campaignPageHtml('laws','<div class="sec phase8-section-head">LAWS'+optionHelp('Laws & Decrees',lawsHelp)+'</div>'+this.policyPanel('laws')+'<div class="sec">DECREES</div>'+h+this.policyPanel('decisions'));

    }
    else if (tab === 'victory') h = this.vVictoryProgress();
    else if (tab === 'gov') h = this.vGovernancePanel() + `<div class="sec">CHANGE GOVERNMENT</div>` + GOVERNMENTS.filter(g => civ.government === g.id || !g.eras || g.eras.some(e => ERA_BY_ID[e].index >= ERA_BY_ID[civ.eraId].index)).map(g => { const founding=st.turn===0&&!civ.foundingGovernmentChosen; const ok = (!g.requires || knows(st, pid, g.requires) || (civ.unlockedGovs||[]).includes(g.id) || (founding&&g.eras?.includes(civ.eraId))) && (!g.eras || g.eras.includes(civ.eraId)); const cur = civ.government === g.id; return `<div class="row ${ok ? '' : 'locked'}"><div class="main"><b>${govIcon(g.id)} ${g.name.toUpperCase()}${cur ? ' <span class="pill">CURRENT</span>' : ''}</b><span>${esc(g.text)}</span><span class="cost">${g.eras ? g.eras.map(e => ERA_BY_ID[e].name).join(' · ') : ''}</span>${!ok ? `<span class="why">${g.requires && !knows(st, pid, g.requires) ? `Requires ${TECH_BY_ID[g.requires].name}` : 'Adopted in a later age'}</span>` : ''}</div>${!cur ? `<button class="act" data-a="order" data-o='${JSON.stringify({ type: 'set_government', govId: g.id })}' ${ok && this.probe({ type: 'set_government', govId: g.id }) === true ? '' : 'disabled'}>ADOPT${founding?' (FREE)':' ✶'+INFLUENCE_COSTS.government}</button>` : ''}</div>`; }).join('') + '<p class="note">Your first constitution is free before ending turn zero. Later changes cost influence and stability.</p>';
    else if (tab === 'people') {
      const gps = Object.values(st.greatPeople).filter(g => g.civId === pid && g.alive);
      if (this.pickLeader) h = this.vPickLeader(gps);
      else h = greatPeoplePanelHtml(st, pid, {
        probe: order => this.probe(order),
        portraitArt,
        page: this.talentPage || 0,
        poolOpen: !!this.talentPoolOpen,
      });
    }
    return ['Realm', subNav + (tab==='people'?this.campaignPageHtml('people',h):h)];
  }
  /** Build 2.0: Government-Driven Leadership Mini-System (Dynasties/Heirs, Elections, Clans, Directives). */
  vGovernancePanel() {
    const st = this.st, pid = this.s.playerId, civ = this.player();
    const sys = govSystemOf(civ);
    const g = st.governance?.[pid];
    if (!g) return `<div class="sec">LEADERSHIP</div><p class="note">Advance one turn to establish your ruling court.</p>`;
    const rTr = LEADER_TRAIT_BY_ID[g.ruler?.traitId];
    let h = `<div class="gov-card"><div class="gc-kicker">${sys === 'dynasty' ? `DYNASTIC BLOODLINE · ${esc(g.dynastyName.toUpperCase())}` : sys === 'democracy' ? 'DEMOCRATIC ELECTIONS' : sys === 'clan' ? 'CLAN & TRIBAL COUNCIL' : sys === 'galactic' ? 'GALACTIC CONSENSUS' : 'STATE DIRECTORATE'}</div>`;
    h += `<div class="gc-ruler"><b>${esc(g.ruler?.name || 'Ruler')}</b> <span>Age ${g.ruler?.age || 30} · ${esc(rTr?.name || '')} (${esc(rTr?.text || '')})</span></div>`;
    if (sys === 'dynasty') {
      h += `<div class="gc-meta">Legitimacy: <b>${g.legitimacy ?? 80}%</b> (80%+: +4 stability, +0.25 influence; under 40%: −8 stability and a succession crisis when the ruler dies). Drifts toward your stability each turn. Tap a family member to name your Heir.</div>`;
      h += `<div class="gc-heirs">` + (g.heirs || []).map(hr => {
        const ht = LEADER_TRAIT_BY_ID[hr.traitId];
        const isH = g.designatedHeirId === hr.id;
        return `<div class="row"><div class="main"><b>${esc(hr.name)}${isH ? ' <span class="pill ally">DESIGNATED HEIR</span>' : ''}</b><span>Age ${hr.age} · ${esc(ht?.name || '')} (${esc(ht?.text || '')})</span></div>${isH ? '' : `<button class="act primary" data-a="gov-act" data-gact="designate_heir" data-heir="${hr.id}">NAME HEIR</button>`}</div>`;
      }).join('') + `</div>`;
      h += `<div class="acts"><button class="act" data-a="gov-act" data-gact="royal_match">💍 ROYAL MATCH · ✶12</button><button class="act" data-a="gov-act" data-gact="royal_tournament">🏇 ROYAL TOURNAMENT · 50g</button><button class="act" data-a="gov-act" data-gact="adopt_gp">👑 ADOPT GREAT PERSON · ✶15</button></div>`;
    } else if (sys === 'democracy') {
      const party = PARTY_BY_ID[g.partyId];
      const turnsLeft = Math.max(0, (g.nextElectionTurn || 0) - st.turn);
      h += `<div class="gc-meta">Ruling Faction: <b>${party?.icon || ''} ${esc(party?.name || '')}</b> (${esc(party?.text || '')}) · Approval: <b>${g.approval ?? 72}%</b> (80%+: +8% research; under 40%: −6 stability) · Your candidate's odds: <b>${Math.round(electionChance(g) * 100)}%</b> · ${g.electionDue ? '<span class="pill war">ELECTION DUE NOW</span>' : `Next Election in ${turnsLeft} turns`}</div>`;
      const cands = (g.candidates && g.candidates.length) ? g.candidates : ELECTION_PARTIES.map(p => ({ id: 'snap_' + p.id, name: p.name + ' Nominee', partyId: p.id, traitId: 'reformer', age: 42 }));
      h += `<div class="gc-heirs">` + cands.map(c => {
        const cp = PARTY_BY_ID[c.partyId], ct = LEADER_TRAIT_BY_ID[c.traitId];
        return `<div class="row"><div class="main"><b>${cp?.icon || ''} ${esc(c.name)}</b><span>${esc(cp?.name || '')}: ${esc(cp?.text || '')} · ${esc(ct?.name || '')}</span></div><button class="act primary" data-a="gov-act" data-gact="elect_candidate" data-cand="${c.id}">${g.electionDue ? 'BACK · ✶8' : 'SNAP ELECTION · ✶20'}</button></div>`;
      }).join('') + `</div>`
        + `<div class="acts" style="margin-top:6px"><button class="act" data-a="gov-act" data-gact="nominate_gp">🎖 NOMINATE GREAT PERSON · ✶8</button><button class="act" data-a="gov-act" data-gact="campaign_speech">🎙 CAMPAIGN SPEECH · 40g ✶5</button><button class="act" data-a="gov-act" data-gact="public_rally">🏛 PUBLIC RALLY · 60g</button></div>`;
    } else if (sys === 'clan') {
      h += `<div class="gc-meta">Clan Unity: <b>${g.unity ?? 80}%</b> (80%+: +6% attack, +3 stability; under 40%: −6 stability, −5% attack). Unlock Feudalism or Statecraft to evolve into Dynasties or Republics.</div>`;
      h += `<div class="acts"><button class="act primary" data-a="gov-act" data-gact="clan_assembly">🔥 CALL CLAN ASSEMBLY · ✶10</button></div>`;
    } else {
      const dir = DIRECTIVE_BY_ID[g.directiveId];
      h += `<div class="gc-meta">Active State Directive: <b>${dir?.icon || ''} ${esc(dir?.name || '')}</b> (${esc(dir?.text || '')}) · Bloc Loyalty: <b>${g.blocLoyalty ?? 78}%</b> (80%+: +10% build speed, +4 stability; under 40%: −8 stability, −10% gold)</div>`;
      h += `<div class="acts">${`<div class="acts" style="margin-bottom:6px"><button class="act" data-a="gov-act" data-gact="five_year_plan" data-plan="industry">🏭 5-YR INDUSTRY · ✶10</button><button class="act" data-a="gov-act" data-gact="five_year_plan" data-plan="harvest">🌾 5-YR HARVEST · ✶10</button><button class="act" data-a="gov-act" data-gact="five_year_plan" data-plan="mobilisation">⚔ 5-YR MOBILISE · ✶10</button><button class="act danger" data-a="gov-act" data-gact="party_purge">⚡ PARTY PURGE · ✶10</button></div>` + DIRECTIVES.map(d => `<button class="act ${g.directiveId === d.id ? 'primary' : ''}" data-a="gov-act" data-gact="set_directive" data-dir="${d.id}">${d.icon} ${esc(d.name.toUpperCase())}${g.directiveId === d.id ? ' ✓' : ' · ✶12'}</button>`).join('')}</div>`;
    }
    return h + `</div>`;
  }
  /** Build 2.0: 4-Path Campaign Victory Progress card plus voluntary Legacy retirement. */
  campaignPageHtml(kind,body){const era=this.player().eraId;return `<div class="phase102-page phase102-${kind}"><header class="phase102-hero"><img src="${phase102Banner(kind,era,this.player().government,bannerCulture(this.player()))}" alt=""><span>${esc(ERA_BY_ID[era].name)} · ${esc(yearLabel(this.st.calendar))}</span></header>${body}</div>`;}
  vVictoryProgress() {
    if (this.st.campaignRetired && this.st.retirementRecord) {
      const r = this.st.retirementRecord;
      return `<div class="sec">CAMPAIGN RETIRED</div><p class="note">Final Legacy rank: <b>#${r.rank} of ${r.totalCivs}</b> · Score <b>${fmt(r.score)}</b></p><button class="act primary" data-a="retirement-report">VIEW FINAL LEGACY RANKING</button>`;
    }
    const vp = evaluateVictoryProgress(this.st, this.s.playerId);
    // Build 1.1 victory watch: who is marching toward victory, and how to stop them
    const rivals = [...victoryRace(this.st)].filter(([cid]) => cid !== this.s.playerId).map(([cid, v]) => [cid, v.paths.filter(p => p.id !== 'ascension').sort((a, b) => b.pct - a.pct)[0]]).filter(([, p]) => p && p.pct >= 50).sort((a, b) => b[1].pct - a[1].pct).slice(0, 3);
    const watch = rivals.length ? `<div class="sec">MARCHING TOWARD VICTORY</div>` + rivals.map(([cid, p]) => `<div class="row"><div class="main"><b>${p.icon} ${esc(this.st.civilizations[cid].displayName)} · ${esc(p.name)} ${p.pct}%</b><span>${esc(p.detail)}</span><span class="why">To stop them: ${esc(HOW_TO_STOP[p.id] || '')}</span></div></div>`).join('') : '';
    return watch + `<div class="sec">VICTORY PATHS</div><div class="vic-grid">` + vp.paths.map(p => `<div class="vic-card ${p.won ? 'won' : ''}"><div class="vc-top"><b><img class="phase102-vic-emblem" src="${phase102Emblem(p.id,this.player().eraId)}" alt=""> ${esc(p.name)}</b><span>${p.pct}%</span></div><div class="bar"><i style="width:${p.pct}%"></i></div><small>${esc(p.detail)}</small></div>`).join('') + `</div><div class="acts" style="margin-top:12px"><button class="act" data-a="retire-campaign">RETIRE & RECORD LEGACY</button></div>`;
  }
  retireCampaign() {
    const st = this.st, pid = this.s.playerId;
    if (st.campaignRetired && st.retirementRecord) return this.showRetirementFinale(st.retirementRecord);
    const result = legacyScoreForCiv(st, pid);
    const ranked = rankLegacyScores(st), player = ranked.find(x => x.civId === pid);
    this.modal('RETIRE CAMPAIGN?', yearLabel(st.calendar),
      `<p class="note">This will end turn advancement and record your final Legacy score.</p><div class="kv"><dt>LEGACY SCORE</dt><dd><b>${fmt(result.score)}</b></dd><dt>MILITARY</dt><dd>${fmt(result.scoreParts.military)}</dd><dt>ECONOMY</dt><dd>${fmt(result.scoreParts.economy)}</dd><dt>INFLUENCE</dt><dd>${fmt(result.scoreParts.influence)}</dd><dt>CURRENT RANK</dt><dd>#${player?.rank || '—'} of ${ranked.length}</dd></div><p class="note">You can continue playing until you confirm. Retirement is final for this campaign save.</p>`,
      [['CANCEL', null], ['CONFIRM RETIREMENT', () => this.finalizeRetirement()]]);
  }
  async finalizeRetirement() {
    const st = this.st, pid = this.s.playerId, ranked = rankLegacyScores(st);
    const player = ranked.find(x => x.civId === pid);
    const score = player || { ...legacyScoreForCiv(st, pid), civId: pid, name: this.player().displayName, rank: ranked.length + 1 };
    const standings = ranked.slice(0, 10);
    if (!standings.some(x => x.civId === pid)) standings.push(score);
    const record = {
      civId: pid, turn: st.turn, year: yearLabel(st.calendar), score: score.score,
      scoreParts: score.scoreParts, rank: score.rank, totalCivs: ranked.length,
      standings: standings.map(x => ({ civId: x.civId, name: x.name, rank: x.rank, score: x.score, scoreParts: x.scoreParts })),
    };
    const result = this.s.commitImmediate(draft => { draft.campaignRetired = true; draft.retirementRecord = record; });
    if (!result.ok) { this.toast(result.reason || 'Could not record campaign retirement.', true); return; }
    this.setPlay(0);
    try { await this.saveRepository.saveAutosave(this.s); }
    catch (error) { console.warn('Retirement autosave failed', error); this.toast('Retirement recorded, but the automatic save failed. Keep this session open and retry saving.', true); }
    this.showRetirementFinale(record);
  }
  showRetirementFinale(record) {
    if (!record) return;
    const rows = (record.standings || []).map(x => `<div class="row" style="display:flex;justify-content:space-between;gap:12px"><span class="muted">#${x.rank}</span><b style="flex:1">${esc(x.name)}</b><span>${fmt(x.score)}</span></div>`).join('');
    const p = record.scoreParts || {};
    const html = `<div class="modal-banner"><div class="bb-rank">#${record.rank} OF ${record.totalCivs}</div><div class="bb-meta">FINAL LEGACY RANKING · ${esc(record.year || '')}</div></div><div class="kv"><dt>FINAL SCORE</dt><dd><b>${fmt(record.score)}</b></dd><dt>MILITARY</dt><dd>${fmt(p.military || 0)}</dd><dt>ECONOMY</dt><dd>${fmt(p.economy || 0)}</dd><dt>INFLUENCE</dt><dd>${fmt(p.influence || 0)}</dd></div><div class="sec">FINAL STANDINGS</div>${rows}`;
    this.modal('CAMPAIGN RETIRED', `TURN ${record.turn}`, html, [['MAIN MENU', () => this.onExitToMenu()]]);
  }
  /** Build 2.0: Grand Campaign Victory Finale Modal playing victory_exodus.mp4! */
  showRivalVictory(rec) {
    this.setPlay(0);
    const st = this.st, rival = st.civilizations[rec.civId];
    const html = `<div class="modal-banner defeat-banner" role="img" aria-label="A rival triumphs"><span aria-hidden="true">⚑</span></div>
      <p class="note"><b>${esc(rival?.displayName ?? 'A rival')}</b> has won by <b>${esc(rec.pathName)}</b>. ${esc(this.player().displayName)} did not prevail.</p>
      <p class="note">Legacy score: <b>${this.player().score}</b>. You may keep playing this world as a sandbox.</p>`;
    this.modal('A RIVAL HAS WON', yearLabel(st.calendar), html, [
      ['🎬 WATCH TIMELAPSE', () => this.openTimelapseModal()],
      ['CONTINUE SANDBOX', null],
      ['RETIRE & RECORD LEGACY', () => this.retireCampaign()],
      ['MAIN MENU', () => this.onExitToMenu()],
    ]);
  }
  showVictoryFinale(vp) {
    this.setPlay(0);
    this.playCue('triumph');
    const st = this.st, civ = this.player();
    const clip=['exodus','ascension'].includes(vp.achieved.id)?'victory_exodus':civ.eraId==='medieval'?'heroic_victory':null;
    const useVictoryVideo=clip&&videoAllowed(this.prefs,reducedMotion());
    const victoryArt=clip?'src/assets/cinematics/'+clip+'.webp':eraBannerArt(civ.eraId);
    const html = `
      <div class="modal-banner"><img src="${victoryArt}" alt="" style="width:100%;height:100%;object-fit:cover;border-radius:8px;${useVictoryVideo?'display:none':''}">${useVictoryVideo?`<video src="src/assets/cinematics/${clip}.mp4" poster="${victoryArt}" autoplay muted loop playsinline style="width:100%;height:100%;object-fit:cover;border-radius:8px" onerror="this.previousElementSibling.style.display='';this.remove()"></video>`:''}</div>
      <div class="battle-banner" style="border-color:#f7d560">
        <div class="bb-rank" style="color:#f7d560">${vp.achieved.icon} ${esc(vp.achieved.name.toUpperCase())}</div>
        <div class="bb-meta">${esc(civ.displayName)} · ${esc(yearLabel(st.calendar))} · Campaign Grade: <b>${vp.grade}</b></div>
      </div>
      <dl class="kv">
        <dt>EMPIRE</dt><dd>${vp.owned} provinces · ${vp.builtWonders} World Wonders · Legacy ${vp.legacy}</dd>
        <dt>HISTORY</dt><dd>${st.turn} turns · ${(st.historicBattles || []).length} Legendary Battle Monuments</dd>
      </dl>`;
    this.modal('VICTORY ACHIEVED', esc(civ.displayName), html, [
      ['🎬 WATCH TIMELAPSE', () => this.openTimelapseModal()],
      ['CONTINUE SANDBOX', null],
      ['RETIRE & RECORD LEGACY', () => this.retireCampaign()],
    ]);
  }
    vSpace() {
    const st = this.st, pid = this.s.playerId, S = spaceOf(st, pid), pace = civPace(st, this.s.playerId), y = spaceYield(st, pid), safe = offWorld(st, pid).length;
    let h = `<div class="panel-banner"><img onerror="this.style.display='none'" src="${eraBannerArt('future')}" alt=""><span>ORBITAL &amp; INTERSTELLAR PROGRAMME</span></div><p class="note">Reach orbit, then the planets, then the stars. Outposts grow naturally or can be developed with paid projects. They ship gold, research and metal home. Any colony beyond Earth orbit lets your nation survive the Extinction Event.</p>`;
    h += `<dl class="kv"><dt>LAUNCH COMPLEX</dt><dd>${hasLaunchComplex(st, pid) ? 'Ready' : '<span class="why">None — build one in a city</span>'}</dd><dt>FROM SPACE</dt><dd>${ICON.gold}${fmt(y.gold * pace)} · research ${fmt(y.research * pace)}${y.stone ? ` · stone ${fmt(y.stone * pace)}` : ''} per turn</dd><dt>AT MIDNIGHT</dt><dd>${safe ? `<b>Your nation survives</b> (${safe} colon${safe > 1 ? 'ies' : 'y'} beyond Earth)` : '<span class="why">Your nation would not survive</span>'}</dd></dl>`;
    const exile=this.player().exile;
    if(exile){
      const labels={rte_authorize:'Authorize Return to Earth',rte_train:'Train ground regiment',rte_transport:'Build transport',rte_target:'Choose landing site',rte_launch:'Launch expedition',rte_cancel:'Cancel preparation',rte_withdraw:'Evacuate surviving expedition'};
      h+='<div class="sec"><img src="./src/assets/icons/rte_return_to_earth.svg" alt="" width="24" height="24"> RETURN TO EARTH</div><p class="note">Provisional capital: '+esc(SPACE_BODY_BY_ID[exile.capitalBody]?.name||exile.capitalBody)+' · '+esc(exile.stage)+' · '+(exile.arriveTurn?'Arrival turn '+exile.arriveTurn:exile.retryTurn>st.turn?'Available turn '+exile.retryTurn:'')+'</p>';
      const origin=S.colonies.find(col=>col.body===(exile.originBody||exile.capitalBody));
      h+='<p class="note">Ground forces: '+esc(unitList(origin?.returnGround||exile.units||{})||'None')+' · Transport '+(exile.transport||0)+' · '+(exile.targetId?'Target '+esc(st.cities[exile.targetId]?.name||terr(exile.targetId)?.name||exile.targetId):'No landing site')+'</p>';
      h+=returnOptions(st,pid).map(o=>{const v=this.probe(o),label=labels[o.type]+(o.unitId?' · '+UNIT_BY_ID[o.unitId]?.name:o.territoryId?' · '+(st.cities[o.territoryId]?.name||terr(o.territoryId)?.name||o.territoryId):'');return '<div class="row"><div class="main"><b>'+esc(label)+'</b><span>'+esc(costText(orderCost(st,{...o,civId:pid}))||'No cost')+(v===true?'':' · '+esc(v))+'</span></div><button class="act" data-a="order" data-o=\''+JSON.stringify(o)+'\' '+(v===true?'':'disabled')+'>SELECT</button></div>';}).join('');
    }
    if (S.colonies.length) h += `<div class="sec">OUTPOSTS</div>` + S.colonies.map(c => { const b = SPACE_BODY_BY_ID[c.body]; const en = c.arriveTurn > st.turn; const o={type:'develop_colony',bodyId:c.body,expectedLevel:c.level};const legal=!en&&c.level<SPACE.maxLevel&&!c.development?this.probe(o):false;
      const militaryOptions=[{type:'fortify_colony',bodyId:c.body,expectedDefense:c.defenseLevel||0},...COLONY_UNITS.filter(id=>UNIT_BY_ID[id]&&knows(st,pid,UNIT_BY_ID[id].requires)).map(unitId=>({type:'recruit_colony',bodyId:c.body,unitId}))].filter(p=>p.type!=='fortify_colony'||knows(st,pid,'planetary_shield'));
      const military=!en&&c.level>=2?`<details class="note"><summary>DEFENSE · ${c.defenseLevel||0} · ORBITAL CRAFT ${unitCount(c.units||{})}/${colonyCapacity(c)}</summary><p>${esc(unitList(c.units||{})||'No local craft')}${c.militaryProject?' · Completes turn '+c.militaryProject.completeTurn:''}</p>${c.militaryProject?'':militaryOptions.map(p=>{const v=this.probe(p);return v===true?`<div class="row"><div class="main"><b>${p.type==='fortify_colony'?'Shield':esc(UNIT_BY_ID[p.unitId].name)}</b><span>${costText(orderCost(st,{...p,civId:pid}))}</span></div><button class="act" data-a="order" data-o='${JSON.stringify(p)}'>BUILD</button></div>`:'';}).join('')}</details>`:'';
      const missions=en?[]:colonyExpeditionCandidates(st,pid,c).filter(p=>this.probe(p)===true);
      const expedition=missions.length?`<details class="note"><summary>ORBITAL OPERATIONS</summary>${missions.map(p=>`<div class="row"><div class="main"><b>${esc(SPACE_BODY_BY_ID[p.targetBodyId].name)}${p.type==='assault_colony'?' · '+esc(st.civilizations[p.targetCivId]?.displayName||'Rival'):''}</b><span>${p.count} ${esc(UNIT_BY_ID[p.unitId].name)} · ${costText(orderCost(st,{...p,civId:pid}))}</span></div><button class="act" data-a="order" data-o='${JSON.stringify(p)}'>${p.type==='assault_colony'?'ASSAULT':'TRANSFER'}</button></div>`).join('')}</details>`:'';
      return `<div class="row">${spaceArtThumb(b.id)}<div class="main"><b>${esc(b.name.toUpperCase())} ${en ? '<span class="pill queued">EN ROUTE</span>' : `<span class="pill">LEVEL ${c.level}</span>`}${c.ark ? ' <span class="pill">ARK</span>' : ''}</b><span>${esc(b.ring)} · ${en ? `arrives turn ${c.arriveTurn}` : c.development?`development completes turn ${c.development.completeTurn}`:c.level < SPACE.maxLevel ? `grows on turn ${naturalColonyGrowthTurn(c)}` : 'fully grown'}</span><span class="cost">${en?'No production until arrival':yieldText(b.yield,c.level)+' a year'}</span>${!en&&!c.development&&c.level<SPACE.maxLevel?`<span class="cost">${costText(orderCost(st,{...o,civId:pid}))} · 4 turns${legal!==true&&legal?' · '+esc(legal):''}</span>`:''}</div>${legal===true?`<button class="act" data-a="order" data-o='${JSON.stringify(o)}'>DEVELOP</button>`:''}</div>`+military+expedition; }).join('');
    if(S.expeditions?.length)h+=`<details class="note"><summary>EXPEDITIONS IN TRANSIT · ${S.expeditions.length}</summary>${S.expeditions.map(e=>`<p>${esc(SPACE_BODY_BY_ID[e.targetBodyId]?.name||e.targetBodyId)} · ${e.count} ${esc(UNIT_BY_ID[e.unitId]?.name||e.unitId)} · ${e.returning?'Returning':'Arrives'} turn ${e.arriveTurn}</p>`).join('')}</details>`;
    const next = SPACE_BODIES.filter(b => !S.colonies.some(c => c.body === b.id));
    if (next.length) h += `<div class="sec">DESTINATIONS</div>` + next.map(b => { const o = { type: 'launch_colony', bodyId: b.id }; const v = this.probe(o); const known = knows(st, pid, b.requires); return `<div class="row ${v === true ? '' : 'locked'}">${spaceArtThumb(b.id)}<div class="main"><b>${esc(b.name.toUpperCase())}${b.interstellar ? ' <span class="pill">INTERSTELLAR</span>' : ''}</b><span>${esc(b.text)}</span><span class="cost">${known ? `${costText(orderCost(st, { ...o, civId: pid }))} · ${b.voyage} turn${b.voyage > 1 ? 's' : ''} voyage · ` : ''}${yieldText(b.yield, 1)} a year per level</span>${v !== true ? `<span class="why">${esc(v)}</span>` : ''}</div><button class="act" data-a="order" data-o='${JSON.stringify(o)}' ${v !== true ? 'disabled' : ''}>LAUNCH</button></div>`; }).join('');
    h += `<div class="sec">MEGAPROJECTS${S.project ? ` · ${esc(MEGAPROJECT_BY_ID[S.project.id].name.toUpperCase())} ${S.project.total - S.project.turnsLeft}/${S.project.total}` : ''}</div>` + MEGAPROJECTS.map(p => { const done = S.done.includes(p.id); const building = S.project?.id === p.id; const o = { type: 'build_megaproject', projectId: p.id }; const v = done || building ? null : this.probe(o); return `<div class="row ${done || building || v === true ? '' : 'locked'}">${spaceArtThumb(p.id)}<div class="main"><b>${esc(p.name.toUpperCase())}${done ? ' <span class="pill">COMPLETE</span>' : building ? ` <span class="pill queued">${S.project.turnsLeft} TURNS LEFT</span>` : ''}</b><span>${esc(p.text)}</span><span class="cost">${costText(p.cost)} · ${p.turns} turns${done || building || v === true ? '' : ` · needs ${p.requires.map(x => TECH_BY_ID[x].name).join(', ')}`}</span>${v && v !== true && !/^Requires/.test(v) ? `<span class="why">${esc(v)}</span>` : ''}</div>${done || building ? '' : `<button class="act" data-a="order" data-o='${JSON.stringify(o)}' ${v !== true ? 'disabled' : ''}>BUILD</button>`}</div>`; }).join('');
    return h;
  }
  vDoomsday() {
    const st = this.st, pid = this.s.playerId, D = doomOf(st), dr = clockDrift(st), turn = st.turn;
    const min = minutesToMidnight(D.clock);
    let h = `<div class="doom-clock ${D.clock >= 75 ? 'hot' : D.clock >= 50 ? 'warm' : ''}"><b>${min}</b><span>MINUTES TO MIDNIGHT</span><div class="bar"><i style="width:${Math.min(100, D.clock)}%"></i></div></div>`;
    h += `<dl class="kv"><dt>TREND</dt><dd>${dr.net >= 0 ? '<span class="why">toward midnight</span>' : 'away from midnight'} · ${dr.net >= 0 ? '+' : ''}${dr.net.toFixed(1)} a turn (threats +${dr.rise.toFixed(1)}, calm −${dr.fall.toFixed(1)})</dd>`;
    const active = [D.winterUntil > turn ? `Nuclear Winter (until turn ${D.winterUntil})` : '', D.climateUntil > turn ? `Runaway Climate (until turn ${D.climateUntil})` : '', D.plague ? `Pandemic in ${D.plague.tids.length} lands (until turn ${D.plague.until})` : '', D.tide ? `The Grey Tide in ${D.tide.tids.length} lands (until turn ${D.tide.until})` : ''].filter(Boolean);
    h += `<dt>UNDER WAY</dt><dd>${active.length ? active.map(esc).join(' · ') : 'No catastrophe'}</dd>${D.extinct ? `<dt>EXTINCTION</dt><dd>Turn ${D.extinct}${D.exodus ? ' · your Exodus' : ''}</dd>` : ''}</dl>`;
    h += `<p class="note">The Clock started when the first nation researched an endgame technology (Nuclear Fission or a doomsday technology). Nuclear-armed nations count as a weapons-of-mass-destruction threat. Every nation that holds a doomsday technology without its counter pushes the Clock forward each turn and risks a catastrophe — more often the closer it is to midnight. Counters, treaties, the World Assembly and time pull it back. At midnight only nations with colonies beyond Earth survive. A nation marching toward victory also pushes the Clock (${(dr.parts.victory || 0).toFixed(1)} a turn now).</p>`;
    h += `<div class="sec">THE SIX THREATS</div>` + Object.entries(DOOM_TRACKS).map(([k, T]) => {
      const { holders, unprotected } = trackHolders(st, k); const mine = T.techs.filter(t => knows(st, pid, t)); const safe = knows(st, pid, T.counter);
      const o = { type: 'sponsor_treaty', track: k }; const v = D.treaties[k] ? null : this.probe(o);
      return `<div class="row"><div class="main"><b>${T.icon} ${esc(T.name.toUpperCase())}${D.treaties[k] ? ' <span class="pill ally">TREATY</span>' : ''}${safe ? ' <span class="pill ally">PROTECTED</span>' : ''}${mine.length ? ' <span class="pill war">YOU HOLD IT</span>' : ''}</b><span>${holders.length ? `${holders.length} nation${holders.length > 1 ? 's' : ''} hold it; ${unprotected.length} without the counter (+${dr.parts[k].toFixed(1)} a turn).` : 'Nobody holds it yet.'} Catastrophe: ${esc(T.catastrophe)}.</span><span class="cost">${T.techs.map(t => TECH_BY_ID[t].name).join(' / ')} · counter: ${TECH_BY_ID[T.counter].name}</span>${v && v !== true && knows(st, pid, T.counter) ? `<span class="why">${esc(v)}</span>` : ''}</div>${v != null && knows(st, pid, T.counter) ? `<button class="act" data-a="order" data-o='${JSON.stringify(o)}' ${v !== true ? 'disabled' : ''}>TREATY ✶${DOOM.treaty.cost.influence}</button>` : ''}</div>`;
    }).join('');
    const w = strikeWeapon(st, pid);
    if (w) { const last = D.lastStrike[pid]; h += `<div class="sec">YOUR ARSENAL</div><p class="note">${w === 'orbital_bombardment' ? 'Orbital bombardment from your station: no fallout' : 'Fusion warheads'}. ${last != null && turn - last < DOOM.strike.cooldown ? `Ready again on turn ${last + DOOM.strike.cooldown}.` : 'Ready.'} Open an enemy territory at war with you to strike it.</p>`; }
    if (D.events.length) h += `<div class="sec">CATASTROPHES</div>` + D.events.slice(-8).reverse().map(e => `<div class="row"><div class="main"><b>${DOOM_TRACKS[e.track].icon} ${esc(DOOM_TRACKS[e.track].catastrophe.toUpperCase())}</b><span>Turn ${e.turn}</span></div></div>`).join('');
    return h;
  }
  vIdeology() {
    const st = this.st, pid = this.s.playerId, civ = this.player();
    let h = civ.ideology ? `<dl class="kv"><dt>IDEOLOGY</dt><dd>${esc(IDEOLOGY_BY_ID[civ.ideology].name)}</dd><dt>EFFECT</dt><dd>${fx(IDEOLOGY_BY_ID[civ.ideology].effects)}</dd></dl>` : '<p class="note">Choose the ideology of the state. Nations that share it draw together; rivals drift apart.</p>';
    const same = Object.values(st.civilizations).filter(c => c.alive && c.id !== pid && c.ideology && c.ideology === civ.ideology).map(c => esc(c.displayName));
    if (same.length) h += `<p class="note">Shares your ideology: ${same.slice(0, 8).join(', ')}${same.length > 8 ? '…' : ''}.</p>`;
    h += `<div class="sec">${civ.ideology ? `CHANGE · ✶${IDEOLOGY.changeCost}, 6 turns of upheaval` : 'CHOOSE AN IDEOLOGY'}</div>` + IDEOLOGIES.filter(i => i.id !== civ.ideology).map(i => { const o = { type: 'set_ideology', ideologyId: i.id }; const v = this.probe(o); return `<div class="row ${v === true ? '' : 'locked'}"><div class="main"><b><span class="swatch" style="background:hsl(${i.hue},45%,55%)"></span>${esc(i.name.toUpperCase())}</b><span class="cost">${fx(i.effects)}</span>${v !== true ? `<span class="why">${esc(v)}</span>` : ''}</div><button class="act" data-a="order" data-o='${JSON.stringify(o)}' ${v !== true ? 'disabled' : ''}>ADOPT</button></div>`; }).join('');
    return h;
  }
  vOrganisations() {
    const st = this.st, pid = this.s.playerId;
    if (!knows(st, pid, 'international_law')) return '<p class="note">Global organisations open in the Modern Era with International Law.</p>';
    const orgs = Object.values(st.organisations || {});
    let h = `<p class="note">${Object.values(ORG.kinds).map(k => `<b>${k.name}:</b> ${k.text}`).join('<br>')}</p>`;
    h += orgs.map(g => { const mine = g.members.includes(pid); const o = mine ? { type: 'leave_org', orgId: g.id } : { type: 'join_org', orgId: g.id }; const v = this.probe(o);
      return `<div class="row"><div class="main"><b>${esc(g.name.toUpperCase())} ${mine ? `<button class="phase6-pencil" data-a="rename" data-kind="org" data-id="${g.id}" aria-label="Rename">✎</button>` : ''} ${mine ? '<span class="pill ally">MEMBER</span>' : ''}</b><span>${ORG.kinds[g.kind].name} · ${g.members.length} member${g.members.length === 1 ? '' : 's'}: ${g.members.slice(0, 6).map(m => esc(st.civilizations[m]?.displayName)).join(', ')}${g.members.length > 6 ? '…' : ''}</span>${v !== true ? `<span class="why">${esc(v)}</span>` : ''}</div><button class="act ${mine ? '' : 'primary'}" data-a="order" data-o='${JSON.stringify(o)}' ${v !== true ? 'disabled' : ''}>${mine ? 'LEAVE' : 'JOIN'}</button></div>`; }).join('') || '<p class="note">No organisations yet.</p>';
    h += `<div class="sec">FOUND · ✶${ORG.foundCost.influence}</div><div class="acts">${Object.entries(ORG.kinds).map(([k, d]) => { const o = { type: 'found_org', kind: k }; const v = this.probe(o); return `<button class="act" data-a="order" data-o='${JSON.stringify(o)}' ${v !== true ? `disabled title="${esc(v)}"` : ''}>${d.name.toUpperCase()}</button>`; }).join('')}</div>`;
    return h;
  }
  vColonies() {
    const st = this.st, pid = this.s.playerId;
    const col = Object.values(st.territories).filter(t => t.owner === pid && t.colony);
    const y = realmYield(st, pid);
    let h = `<dl class="kv"><dt>COLONIES</dt><dd>${col.length} territories</dd><dt>COLONIAL GOODS</dt><dd>${ICON.gold}${fmt((y.colonial || 0) * civPace(st, this.s.playerId))} per turn</dd></dl><p class="note">Tap an unclaimed coast within ${COLONY.range} sea zones of a port and choose SEND COLONISTS. The open ocean needs Ocean Navigation. Settling inland from a colony extends it. ${COLONY.charterSize}+ connected colony territories can be chartered as a colonial nation: your vassal (tribute, joins your wars) until it is strong enough to seek independence.</p>`;
    const seen = new Set();
    for (const t of col) {
      if (seen.has(t.id)) continue;
      const cl = colonyClusterUI(st, pid, t.id); cl.forEach(x => seen.add(x));
      const o = { type: 'charter_colony', territoryId: t.id }; const v = this.probe(o);
      h += `<div class="row"><div class="main"><b>${esc((st.cities[cl[0]]?.name ?? terr(cl[0]).name).toUpperCase())} COLONY</b><span>${cl.length} territor${cl.length > 1 ? 'ies' : 'y'}: ${cl.slice(0, 6).map(x => esc(terr(x).name)).join(', ')}${cl.length > 6 ? '…' : ''}</span>${v !== true ? `<span class="why">${esc(v)}</span>` : ''}</div><button class="act" data-a="goto" data-t="${cl[0]}">VIEW</button><button class="act" data-a="order" data-o='${JSON.stringify(o)}' ${v !== true ? 'disabled' : ''}>CHARTER</button></div>`;
    }
    return h;
  }
  legend(mode) {
    let el = document.getElementById('map-legend');
    if (!el) { el = document.createElement('div'); el.id = 'map-legend'; document.body.appendChild(el); }
    const hud = document.querySelector('.hud, #hud, header'); el.style.top = ((hud?.getBoundingClientRect().bottom ?? 60) + 8) + 'px';
    this.legendMode = mode;
    if (mode === 'military') {
      el.innerHTML = `<b>FORCES &amp; STANDING</b>`
        + `<div><span class="swatch" style="background:#15428a"></span>Your Forces (Blue &amp; Gold)</div>`
        + `<div><span class="swatch" style="background:#a61b22"></span>Enemy at War (Crimson)</div>`
        + `<div><span class="swatch" style="background:#1b6b42"></span>Allies &amp; Vassals (Emerald)</div>`
        + `<div><span class="swatch" style="background:#5c5449"></span>Neutral Realms (Stone)</div>`
        + `<div class="dim">Size: Small (1–3) · ★★ Med (4–7) · ★★★ Full (8+)</div>`
        + `<b style="margin-top:6px;display:block">INTELLIGENCE</b>`
        + `<div><span class="swatch" style="background:#4b5158"></span>In sight · current</div>`
        + `<div><span class="swatch" style="background:#252c34"></span>Explored · remembered</div>`
        + `<div><span class="swatch" style="background:#0b1118"></span>Unexplored</div>`
        + `<div class="dim">Foreign forces show S / M / L / XL, an estimate. Dashed rings are old sightings.</div>`;
      el.hidden = false;
      return;
    }
    if(mode==='supply') { el.innerHTML='<b>SUPPLY &amp; BLOCKADES</b><div><span class="swatch" style="background:#9fe29b"></span>Supplied army / land link</div><div><span class="swatch" style="background:#67c9e8"></span>Fleet supply link</div><div><span class="swatch" style="background:#f36a63"></span>Cut-off force</div><div><span class="swatch" style="background:#f6b94d"></span>Blockaded port / territory</div><div class="dim">Local supplies can sustain a force even when its port is blocked.</div>';el.hidden=false;return; }
    if (mode !== 'faith') { el.hidden = true; return; }
    const land = {}; for (const t of Object.values(this.st.territories)) if (t.faith) land[t.faith] = (land[t.faith] || 0) + 1;
    el.innerHTML = `<b>FAITHS</b>` + Object.entries(land).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([id, n]) => `<div><span class="swatch" style="background:${faithColor(FAITH_BY_ID[id])}"></span>${esc(FAITH_BY_ID[id]?.name ?? id)} <i>${n}</i></div>`).join('') + '<div class="dim">Darker: lands not of their ruler\u2019s faith</div>';
    el.hidden = false;
  }
  vFaith() {
    const st = this.st, pid = this.s.playerId, civ = this.player(), era = ERA_BY_ID[civ.eraId].index;
    const lands = Object.values(st.territories).filter(t => t.owner === pid);
    const same = lands.filter(t => t.faith === civ.faith).length, other = lands.filter(t => t.faith && t.faith !== civ.faith).length;
    const rs = st.religion?.[pid] || { fervor: 45, stance: 'balanced' };
    const unity = religiousUnity(st, pid);
    const hwName = civ.faith ? holyWarTitle(civ.faith) : 'Great Holy War';
    const hOrd = civ.faith ? holyOrderUnitFor(civ.faith) : null;
    const rivalFaiths = civ.faith ? Object.values(st.civilizations).filter(c => c.alive && !c.isTribe && c.id !== pid && c.faith !== civ.faith).sort((a, b) => a.displayName.localeCompare(b.displayName)) : [];
    let h = civ.faith ? `<div class="gov-card"><div class="gc-kicker">LIVING FAITH · ${esc(FAITH_BY_ID[civ.faith].name.toUpperCase())}</div>
      <div class="gc-meta">Fervor: <b>${rs.fervor}%</b>${rs.fervor >= 78 && rs.stance !== 'tolerance' ? ' <span class="pill war">ZEALOTRY (−8% RESEARCH)</span>' : ''} · Religious Unity: <b>${unity}%</b> (${same}/${lands.length} lands) · Blessings: ${fx(FAITH_BY_ID[civ.faith].effects)}</div>
      <div class="acts">${Object.values(RELIGIOUS_STANCES).map(s => `<span class="tactic-action"><button class="act ${rs.stance === s.id ? 'primary' : ''}" data-a="rel-act" data-ract="set_rel_stance" data-stance="${s.id}">${s.icon} ${esc(s.name.toUpperCase())}${rs.stance === s.id ? ' ✓' : ' · ✶10'}</button>${optionHelp(s.name, s.text)}</span>`).join('')}</div>
      <div class="sec">RELIGIOUS ACTIONS</div>
      <div class="acts">
        <button class="act primary" data-a="rel-act" data-ract="raise_holy_order">⚔ RAISE ${esc((hOrd?.name || 'HOLY ORDER').toUpperCase())} · ✶15, 60g</button>
        <button class="act" data-a="rel-act" data-ract="grand_sanctuary" ${rs.sanctuaryTid ? 'disabled' : ''}>🏛 ${rs.sanctuaryTid ? 'GRAND SANCTUARY BUILT ✓' : 'GRAND SANCTUARY · ✶25, 120g'}</button>
        <button class="act" data-a="rel-act" data-ract="send_inquisitors">🔥 CONVERT PROVINCES · ✶10</button>
      </div>
      ${rivalFaiths.length && rs.stance !== 'tolerance' ? `<details class="tactic-group"><summary>PROCLAIM ${esc(hwName.toUpperCase())} · ✶25</summary><div class="acts">${rivalFaiths.map(c => `<button class="act danger" data-a="rel-act" data-ract="call_holy_war" data-target="${c.id}">⚔ ${esc(c.displayName.toUpperCase())}</button>`).join('')}</div>${optionHelp(hwName, '+18% attack and 3k volunteers. Choose the rival nation.')}</details>` : ''}
      ${rs.holyWarTarget && (rs.holyWarUntil || 0) > st.turn ? `<p class="note"><b>Active ${esc(hwName)}</b> against ${esc(st.civilizations[rs.holyWarTarget]?.displayName || rs.holyWarTarget)} until turn ${rs.holyWarUntil} (+18% attack).</p>` : ''}
    </div>`
      : '<p class="note">Choose the faith of your realm. Your capital takes it at once; the rest of your lands follow over time.</p>';
    if (civ.faith) h += religionPanelHtml(st, pid);
    // every faith of the age, grouped: open to you, a branch of your own, not yet met
    const list = FAITHS.filter(f => f.eraIndex <= era && f.id !== civ.faith).map(f => ({ f, o: { type: 'set_faith', faithId: f.id }, v: this.probe({ type: 'set_faith', faithId: f.id }) }));
    const row = ({ f, o, v }) => `<div class="row ${v === true ? '' : 'locked'}"><div class="main"><b><span class="swatch" style="background:${faithColor(f)}"></span>${esc(f.name.toUpperCase())}${f.parent ? ` <span class="pill">BRANCH OF ${esc(FAITH_BY_ID[f.parent].name.toUpperCase())}</span>` : ''}</b><span class="cost">${fx(f.effects)}</span>${v !== true ? `<span class="why">${esc(v)}</span>` : ''}</div>${v === true ? `<button class="act" data-a="order" data-o='${JSON.stringify(o)}'>${civ.faith ? 'CONVERT' : 'ADOPT'}</button>` : ''}</div>`;
    const open = list.filter(x => x.v === true), shut = list.filter(x => x.v !== true);
    // Review: long faith lists fold away so the panel fits a phone screen; the current faith stays in view.
    const openRows = open.length ? open.map(row).join('') : '<p class="note">No other faith has reached you yet.</p>';
    h += civ.faith
      ? `<details class="tactic-group"><summary>CHANGE FAITH · ${open.length} OPEN · ✶${FAITH_RULES.changeCost}, −15 STABILITY FOR 10 TURNS</summary>${openRows}</details>`
      : `<div class="sec">ESTABLISH A STATE FAITH</div>${openRows}`;
    if (shut.length) h += `<details class="tactic-group"><summary>NOT YET WITHIN REACH · ${shut.length}</summary>${optionHelp('Faith availability','A faith must be born in your region, grow out of your own faith, or reach you through your own lands, a neighbour, an ally or a trading partner.')}${shut.map(row).join('')}</details>`;
    // the world's faiths
    const land = {}, states = {}; for (const t of Object.values(st.territories)) if (t.faith) land[t.faith] = (land[t.faith] || 0) + 1;
    for (const c of Object.values(st.civilizations)) if (c.alive && c.faith) states[c.faith] = (states[c.faith] || 0) + 1;
    h += `<details class="tactic-group"><summary>FAITHS OF THE WORLD · ${Object.keys(land).length}</summary>` + Object.entries(land).sort((a, b) => b[1] - a[1]).map(([id, n]) => `<div class="row"><div class="main"><b><span class="swatch" style="background:${faithColor(FAITH_BY_ID[id])}"></span>${esc(FAITH_BY_ID[id]?.name ?? id)}</b><span>${n} lands · ${states[id] || 0} state${states[id] === 1 ? '' : 's'}</span></div></div>`).join('') + '</details>';
    return h;
  }
  vAges() {
    const st = this.st, pid = this.s.playerId, cur = ERA_BY_ID[this.player().eraId].index;
    const now=ERAS[cur], next=ERAS[cur+1], breakthrough=TECHS.find(t=>t.era===now.id&&t.breakthrough);let h='<div class="phase102-era-goal"><b>'+esc(next?'NEXT ERA · '+next.name:'FINAL ERA · '+now.name)+'</b>'+(breakthrough?'<p>Research '+esc(breakthrough.name)+' · '+Math.min(knownInEra(st,pid,now.id),breakthroughNeed(now.id))+'/'+breakthroughNeed(now.id)+' era technologies</p><div class="bar"><i style="width:'+Math.min(100,100*knownInEra(st,pid,now.id)/Math.max(1,breakthroughNeed(now.id)))+'%"></i></div><p>'+breakthrough.requires.map(k=>(knows(st,pid,k)?'✓ ':'○ ')+esc(TECH_BY_ID[k]?.name||k)).join(' · ')+'</p>':'<p>Continue developing your nation.</p>')+'</div>';
    for (const e of ERAS.filter(x => x.systems)) {
      const state = e.index < cur ? 'PASSED' : e.index === cur ? 'NOW' : 'AHEAD';
      h += `<div class="tier">${esc(e.name.toUpperCase())}${e.startYear != null ? ` · FROM ${esc(yearLabel(fromSigned(e.startYear)))}` : ' · FROM 4500 BC'} <span class="pill ${state === 'NOW' ? '' : 'queued'}">${state}</span></div><div class="age-banner ${state === 'AHEAD' ? 'dim' : ''}"><img onerror="this.style.display='none'" src="${phase102Banner('era-card',e.id)}" alt="" loading="lazy"></div>` + e.systems.map(x => { const open = x.tech ? knows(st, pid, x.tech) : e.index <= cur; return `<div class="row ${open ? '' : 'locked'}"><div class="main"><b>${esc(x.name.toUpperCase())}${open ? ' <span class="pill queued">OPEN</span>' : ''}</b><span>${esc(x.text)}</span>${x.tech && !open ? `<span class="cost">Opens with ${esc(TECH_BY_ID[x.tech].name)}</span>` : ''}</div></div>`; }).join('');
    }
    if (FUTURE_AGES.length) h += `<div class="tier">THE ROAD AHEAD · LATER BUILDS</div>` + FUTURE_AGES.map(a => `<div class="row locked"><div class="main"><b>${esc(a.name.toUpperCase())}</b><span>${esc(a.systems.join(' · '))}</span></div></div>`).join('');
    return h;
  }
  vNationPath() {
    const st = this.st, pid = this.s.playerId, opts = transformOptions(st, pid), cur = currentNode(st, pid);
    const A = this.player().assimilation, ad = this.player().adoptedPeoples || [];
    let h = `${A ? `<p class="note">Terrain Assimilation: most of your land lies in ${esc(A.people)} country (${A.turns} of 15 turns). Then you may adopt their ways under Decisions.</p>` : ''}${ad.length ? `<p class="note">Adopted ways: ${esc(ad.join(', '))}.</p>` : ''}<p class="note">Your ${esc(this.player().people)} can become any of these nations, wherever you live. Your laws, decisions, government, technology and buildings decide which open to you. Transforming keeps your land, people, armies and research.</p>`;
    const LABEL = ['ANCIENT CULTURES', 'NATIONS · BRONZE AGE', 'EMPIRES & BRANCHES · IRON AGE', 'REALMS · MEDIEVAL ERA', 'POWERS · RENAISSANCE', 'INDUSTRIAL ERA', 'MODERN ERA', 'FUTURE ERA'];
    for (const tier of [0, 1, 2, 3, 4, 5, 6, 7]) {
      // show what is reachable from here (and where you are); the full roster of a tier can be long
      let list = opts.filter(o => o.node.tier === tier);
      if (!list.length) continue;
      const near = list.filter(o => o.isNext || cur === o.node.id);
      if (near.length) list = near; else if (list.length > 6) { h += `<div class="tier">${LABEL[tier]}</div><p class="note">${list.length} nations — ${tier < (TRANSFORMATION_BY_ID[cur]?.tier ?? 0) ? 'your path has moved past this age' : 'open once you take a nation of the age before'}.</p>`; continue; }
      h += `<div class="tier">${LABEL[tier]}</div><div class="tree">` + list.map(o => {
        const n = o.node, isCur = cur === n.id;
        return `<div class="node ${isCur ? 'current' : o.available ? 'open' : ''}"><b class="flag-inline">${flagSvg(n, 'md')}${esc(n.name.toUpperCase())}</b>${n.offshoot ? ' <span class="pill">OFFSHOOT</span>' : ''}${o.adopted ? ` <span class="pill">${esc(n.people.replace(' People', '').toUpperCase())} WAYS</span>` : ''}${isCur ? ' <span class="pill">YOUR NATION</span>' : ''}<div class="note" style="margin:2px 0">${esc(n.text)}${Object.keys(n.effects).length ? ` <span class="cost">${fx(n.effects)}</span>` : ''}${n.uniqueUnit && n.rosterName ? ` Unique unit: ${esc(n.uniqueUnit.name)}.` : ''}</div>${n.flag ? `<div class="cost">Banner: ${esc(n.flag)}</div>` : ''}${n.history ? `<div class="cost">History: ${esc(n.history)}</div>` : ''}${n.from[0] !== 'root' && n.from.length <= 3 ? `<span class="cost">From: ${n.from.map(f => TRANSFORMATION_BY_ID[f]?.name).filter(Boolean).join(' / ')}</span>` : ''}${!isCur && !o.available ? `<span class="why">${esc(o.reasons.filter(r => r !== 'Another path was taken' || true).slice(0, 3).join(' · '))}</span>` : ''}${o.available ? `<div class="acts"><button class="act primary" data-a="transform" data-n="${n.id}">BECOME ${esc(n.name.toUpperCase())} · ✶${n.cost.influence}</button></div>` : ''}</div>`;
      }).join('') + '</div>';
    }
    return h;
  }
  vCities() {
    const st=this.st,pid=this.s.playerId;
    const territories=Object.values(st.territories).filter(t=>t.owner===pid);
    const list=territories.filter(t=>st.cities[t.id]).sort((a,b)=>b.pop-a.pop);
    this.expandedCities ||= new Set();
    let h='<div class="phase7-territory-overview">'+[['Territories',territories.length],['Cities',list.filter(t=>!st.cities[t.id].ruins).length],['Towns',list.reduce((n,t)=>n+townsOf(st,t.id).length,0)],['Population',pplN(peopleOf(st,pid))]].map(([label,value])=>'<div><b>'+value+'</b><small>'+label+'</small></div>').join('')+'</div>';
    h+=list.map(t=>{const c=st.cities[t.id],q=st.production[t.id]?.queue[0],gov=t.governorId?st.greatPeople[t.governorId]:null,open=this.expandedCities.has(t.id),towns=townsOf(st,t.id),sites=townSites(t.id);
      const action=(a,icon,label)=>'<button class="act phase7-square" data-a="'+a+'" data-t="'+t.id+'" aria-label="'+label+'">'+(icon==='city'?'<img src="'+phase102Emblem('cities',this.player().eraId)+'" alt="" style="width:26px;height:26px;object-fit:contain">':p7Icon(icon))+'</button>';
      const children=sites.map((site,i)=>{const town=townAt(st,t.id,i);if(!town)return '';const art=townArtPaths(this.player(),t.id,town);return '<div class="row phase7-town-row"><img data-packed-town="'+art.packedPath+'" '+(art.base?'src="'+art.base+'"':'')+' alt="" loading="lazy"><div class="main"><b>'+esc(site.n)+'</b><span>'+esc(TOWN_LEVELS[town.level-1]?.name||'Town')+' · '+esc(TOWN_FOCI[town.focus]?.name||'')+'</span><small>'+esc(Object.entries(townEffects(town)).filter(([k])=>TOWN_EFFECT_LABEL[k]).map(([k,v])=>fmtEff(k,PCT_KEYS.has(k)||k==='stability'||k==='tradeRoutes'||k==='startRank'?v:v*civPace(st,pid))+' '+TOWN_EFFECT_LABEL[k]).join(' · '))+'</small></div>'+action('goto','view','View town territory')+action('city-towns','city','Manage town')+'</div>';}).join('');
      const canBuild=!c.ruins&&towns.length<Math.min(townSlots(st,t.id),sites.length);
      return '<div class="row city-row phase7-city-row" data-a="expand-city" data-t="'+t.id+'" role="button" tabindex="0" aria-expanded="'+open+'">'+ '<button class="phase9-governor commander-select" data-a="choose-governor" data-t="'+t.id+'" aria-label="'+esc(gov?'Change governor '+gov.name:'Appoint governor')+'" title="'+esc(gov?gov.name:'Appoint governor')+'">'+(gov?.alive?'<img src="'+portraitArt(gov,this.player())+'" alt="" loading="lazy">':'<span class="phase7-no-commander">'+p7Icon('none')+'</span>')+'</button><div class="city-thumb"><img src="'+cityBannerArt(c,terr(t.id),this.player().eraId,cityCulture(this.player(),t.id))+'" alt="" loading="lazy"></div><div class="main"><b>'+esc(c.name)+' <button class="phase6-pencil" data-a="rename" data-kind="city" data-id="'+t.id+'" aria-label="Rename city">✎</button>'+(t.id===this.player().capitalId?' <span class="pill">CAPITAL</span>':'')+'</b><span>'+esc(c.ruins?'Ruins':cityLevelInfo(c.level).name)+' · '+ppl(st,t)+' · '+towns.length+' towns'+(c.siege?' · SIEGE':'')+(q?' · Production':'')+'</span></div>'+action('goto','view','View city')+action('city-manage-quick','city','Manage city')+'<span aria-hidden="true">'+(open?'▴':'▾')+'</span></div>'+(open?'<div class="phase7-town-list">'+children+(canBuild?'<button class="phase7-town-add" data-a="city-towns" data-t="'+t.id+'">＋ Build town</button>':'')+'</div>':'');
    }).join('');
    return ['Cities',h];
  }
  vMilitary() {
    const st = this.st, pid = this.s.playerId, r = st.resources[pid];
    const armies = Object.values(st.armies).filter(a => a.owner === pid);
    const naval=knows(st,pid,'sailing')||armies.some(isFleet), air=knows(st,pid,'aviation')||armies.some(a=>Object.keys(a.units||{}).some(u=>UNIT_BY_ID[u]?.air));
    const tab=this.setTabs([['army','ARMY'],...(naval?[['fleet','FLEET']]:[]),...(air?[['air','AIR']]:[])],'military');
    const y = realmYield(st, pid), pace = civPace(st, this.s.playerId);
    let h = `<dl class="kv"><dt>MANPOWER</dt><dd>${fmt(r.manpower)}k available</dd><dt>FIELD ARMIES</dt><dd>${armies.length} · ${(() => { const m = armies.reduce((n, a) => n + menOf(a.units), 0); return m >= 1e6 ? (m / 1e6).toFixed(2) + ' million' : fmt(m / 1000) + 'k'; })()} men under arms</dd><dt>UPKEEP</dt><dd>${ICON.gold}${fmt(y.upkeepGold * pace)} ${ICON.food}${fmt(y.upkeepFood * pace)} per turn</dd></dl>`;
    if (ERA_BY_ID[this.player().eraId].index >= 5) h += forcesHtml(st, pid) + this.missileStoreHtml();
    const activeEngagements = Object.values(st.activeEngagements || {}).filter(e => [...(e.attackerArmyIds || []), ...(e.defenderArmyIds || [])].some(id => st.armies?.[id]?.owner === pid));
    if (activeEngagements.length) h += `<div class="sec">ACTIVE ENGAGEMENTS (${activeEngagements.length})</div>` + activeEngagements.map(e => {
      const ownArmy = [...(e.attackerArmyIds || []), ...(e.defenderArmyIds || [])].map(id => st.armies?.[id]).find(a => a?.owner === pid);
      const enemyId = e.attackerId === pid ? e.defenderId : e.attackerId;
      const enemyName = st.civilizations[enemyId]?.displayName || enemyId;
      return `<div class="row"><div class="main"><b>${e.naval ? '⚓ ' : '⚔ '}${esc(placeName(st, e.territoryId).toUpperCase())} · ${esc(enemyName.toUpperCase())}</b><span>Round ${e.rounds} · ${esc((e.phase || 'engagement').replaceAll('_', ' ').toUpperCase())} · ${e.attackerRemaining?.toLocaleString?.() || 0} vs ${e.defenderRemaining?.toLocaleString?.() || 0} soldiers</span></div><button class="act" data-a="goto" data-t="${e.territoryId}">VIEW</button><button class="act primary" data-a="open-engagement" data-key="${esc(e.key)}">OPEN BATTLE</button>${ownArmy ? `<button class="act primary" data-a="army-details" data-id="${ownArmy.id}">MANAGE</button>` : ''}</div>`;
    }).join('');
    const unlocked=availableCombatCapabilities(st,pid);
    if(unlocked.length) h += '<details class="note"><summary>RESEARCHED WARFARE CAPABILITIES ('+unlocked.length+')</summary><p>'+unlocked.map(id=>esc(COMBAT_CAPABILITIES[id].label)).join(' · ')+'</p></details>';
    const armyOverview=h;h='';
    const airReports=(st.airBattleReports||[]).filter(r=>r.attackerId===pid||r.defenderId===pid).slice(-5).reverse();
    if(airReports.length) h += '<div class="sec">RECENT AIR OPERATIONS</div>'+airReports.map((r,idx)=>{
      const a=r.attackerId===pid, enemy=st.civilizations[a?r.defenderId:r.attackerId]?.displayName||'Rival';
      return `<div class="row"><div class="main"><b>✈ ${esc(placeName(st,r.territoryId))} · ${esc(enemy)}</b><span>Turn ${r.turn} · ${esc((a?r.attackerMission:r.defenderMission).replaceAll('_',' '))} · Strength ${a?r.attackerPower:r.defenderPower} vs ${a?r.defenderPower:r.attackerPower} · Aircraft lost ${a?r.attackerLost:r.defenderLost} (unmanned ${a?r.attackerUnmannedLost:r.defenderUnmannedLost})</span></div><button class="act" data-a="domain-report" data-domain="air" data-idx="${idx}">VIEW</button></div>`;
    }).join('');
    const orbitalReports = (st.orbitalBattleReports || [])
      .filter(report => report.attackerId === pid || report.defenderId === pid)
      .slice(-5).reverse();
    if (orbitalReports.length) {
      h += `<div class="sec">RECENT ORBITAL ENGAGEMENTS</div>` + futureSceneHtml('orbital', this.prefs, reducedMotion()) + orbitalReports.map((report,idx) => {
        const ownAttacking = report.attackerId === pid;
        const enemyId = ownAttacking ? report.defenderId : report.attackerId;
        const enemyName = st.civilizations[enemyId]?.displayName || enemyId;
        const ownPower = ownAttacking ? report.attackerPower : report.defenderPower;
        const enemyPower = ownAttacking ? report.defenderPower : report.attackerPower;
        const ownLoss = Math.round((ownAttacking ? report.attackerLossShare : report.defenderLossShare) * 100);
        const enemyLoss = Math.round((ownAttacking ? report.defenderLossShare : report.attackerLossShare) * 100);
        const outcome = report.winnerId === pid ? 'ADVANTAGE' : report.winnerId ? 'DISADVANTAGE' : 'CONTESTED';
        return `<div class="row"><div class="main"><b>☄ ORBITAL THEATRE · ${esc(enemyName.toUpperCase())}</b><span>Turn ${report.turn}${report.phase ? ' · '+esc(COMBAT_PHASE_LABELS[report.phase] || report.phase) : ''} · Fleet power ${fmt(ownPower)} vs ${fmt(enemyPower)} · Losses ${ownLoss}% / ${enemyLoss}%</span></div><span class="pill">${outcome}</span><button class="act" data-a="domain-report" data-domain="orbital" data-idx="${idx}">VIEW</button></div>`;
      }).join('');
    }
    const airU = (units) => Object.entries(units || {}).filter(([u]) => UNIT_BY_ID[u]?.air);
    const wings = [...Object.values(st.cities).filter(c => st.territories[c.territoryId]?.owner === pid).flatMap(c => airU(c.garrison)), ...armies.flatMap(a => airU(a.units))];
    if (wings.length || knows(st, pid, 'aviation')) {
      const fighters = wings.filter(([u]) => !UNIT_BY_ID[u].bomber).reduce((n, [, k]) => n + k, 0), bombers = wings.filter(([u]) => UNIT_BY_ID[u].bomber).reduce((n, [, k]) => n + k, 0);
      const civ = this.player();
      const drones = wings.filter(([u]) => isDroneUnit(u)).reduce((n, [, k]) => n + k, 0);
      const curAirMission = civ.airMission || 'superiority';
      h += `<div class="sec">AIR FORCE &amp; DRONE COMMAND</div><dl class="kv"><dt>AIR SUPERIORITY CEILING</dt><dd>${airSuperiorityCap(st,pid)}% · base 25%, radar interception, AWACS and airfield network</dd><dt>WINGS</dt><dd>${fighters} fighter · ${bombers} bomber${drones ? ` · <b>${drones} unmanned drone</b> (0 manpower loss · +1 ring recon)` : ''}</dd>${knows(st, pid, 'strategic_bombing') ? `<dt>BOMBING</dt><dd>${civ.bombTarget ? `${esc(placeName(st, civ.bombTarget))} <button class="act" data-a="order" data-o='${JSON.stringify({ type: 'set_bomb_target', territoryId: null })}'>CLEAR</button>` : 'Bombers choose the richest enemy city in range'}</dd>` : ''}</dl>`
        + `<div class="acts">${Object.values(AIR_MISSIONS).map(am => { const locked = am.id === 'bombing' && !knows(st, pid, 'strategic_bombing') && !knows(st,pid,'total_war'); return `<button class="act ${curAirMission === am.id ? 'primary' : ''}" ${locked ? 'disabled' : ''} data-a="set-air-mission" data-mission="${am.id}" title="${locked ? 'Requires Total War or Strategic Bombing' : esc(am.desc)}">${am.icon} ${esc(am.name.toUpperCase())}${locked ? ' 🔒' : curAirMission === am.id ? ' ✓' : ''}</button>`; }).join('')}</div>`
        + `<p class="note">${esc(AIR_MISSIONS[curAirMission]?.desc || '')} Unmanned drone wings suffer zero human manpower loss and expand recon sight by +1 ring.</p>`;
    }
    const airHtml=h;h=armyOverview;
    const frontSec = frontsSection(this);
    if (frontSec) h += `<div class="sec">${esc(frontSec.name)} ${optionHelp(frontSec.name, frontSec.help)}</div>${frontSec.html}`;
    const myCiv = this.player();
    const doctrines=availableLandDoctrines(st,pid);
    if(doctrines.length){
      const current=doctrines.find(d=>d.id===myCiv.industrialDoctrine);
      const latest=Math.max(...doctrines.map(d=>d.era||5));
      const top=doctrines.filter(d=>(d.era||5)===latest);
      const old=doctrines.filter(d=>(d.era||5)<latest);
      const buttons=items=>items.map(d=>`<button class="act ${current?.id===d.id?'primary':''}" data-a="set-ind-doc" data-doc="${d.id}" title="${esc(d.desc)}">${esc(d.name.toUpperCase())}${current?.id===d.id?' ✓':''}</button>`).join('');
      h+=`<div class="sec">MILITARY DOCTRINE ${optionHelp('Military doctrine','Choose one researched land doctrine. It changes combat strengths and specialization. New technology opens alternatives; older choices remain available.')}</div><p class="note">${current?esc(current.name+' — '+current.desc):'Choose a doctrine.'}</p><div class="acts">${buttons(top)}</div>`+(old.length?`<details><summary>EARLIER DOCTRINES</summary><div class="acts">${buttons(old)}</div></details>`:'');
    }
    if (knows(st,pid,'orbital_mechanics')) {
      const orbP = orbitalPower(st, pid);
      const curDoc = myCiv.galacticDoctrine;
      h += `<div class="sec">GALACTIC COMMAND · ORBITAL PRESENCE ${Math.round(orbitalPresence(st,pid))} · CEILING ${orbitalSupremacyCap(st,pid)}%</div>`
        + `<div class="acts">${Object.values(GALACTIC_DOCTRINES).map(gd => `<button class="act ${curDoc === gd.id ? 'primary' : ''}" data-a="set-galactic-doc" data-doc="${gd.id}" title="${esc(gd.text)}">${gd.icon} ${esc(gd.name.toUpperCase())}${curDoc === gd.id ? ' ✓' : ` · ✶${gd.cost}`}</button>`).join('')}</div>`
        + `<p class="note">${curDoc ? esc(GALACTIC_DOCTRINES[curDoc].text) : 'Choose a Galactic Military Doctrine. Tap any enemy territory at war to launch Orbital Drops, Orbital Plasma Barrages, Ion Cannon Shield-Breakers, or Sector Blockades.'}</p>`;
    }
    h += `<div class="acts"><button class="act primary" data-a="open-armory">ARMORY</button><button class="act" data-a="automation-management">AUTO</button></div>`;
    const militaryRow=a=>`<div class="phase6-army-row"><div class="phase6-army-command">${autoBox(this,'army',a.id)}<button class="commander-select" data-a="choose-commander" data-id="${a.id}" aria-label="Choose commander">${a.generalId&&st.greatPeople[a.generalId]?`<img src="${portraitArt(st.greatPeople[a.generalId],this.player())}" alt="" loading="lazy">`:'<span class="phase7-no-commander">'+p7Icon('none')+'</span>'}</button></div><div class="phase6-army-name"><div class="phase9-army-title"><b title="${esc(a.name)}">${esc(a.name)}</b><button class="phase6-pencil" data-a="rename" data-kind="army" data-id="${a.id}" aria-label="Rename army">✎</button></div><small title="${esc(placeName(st,a.territoryId))}">${esc(formationLabel(st,a))} · ${esc(placeName(st,a.territoryId))}</small>${personRankDisplay(st.greatPeople[a.generalId],this.player(),militaryBranch(a,UNIT_BY_ID))}</div><div class="phase6-army-stat" title="${isFleet(a)?'Hull strength':menOf(a.units,a.hp).toLocaleString()+' / '+menOf(a.units).toLocaleString()+' soldiers'}">${isFleet(a)?p7Meter("Hull strength",armyHealthPct(a),100,Math.round(armyHealthPct(a))+"%"):p7Meter("Soldiers",menOf(a.units,a.hp),menOf(a.units),compactMen(menOf(a.units,a.hp))+"/"+compactMen(menOf(a.units)))}</div><div class="phase6-army-stat">${p7Meter("Morale",a.morale??70,100,Math.round(a.morale??70)+"%")}</div><button class="act phase7-square" data-a="army-view" data-id="${a.id}" aria-label="View army">${p7Icon("view")}</button><button class="act phase7-square" data-a="army" data-id="${a.id}" aria-label="Manage army">${p7Icon("manage")}</button><button class="act sm danger disband-small" data-a="order" data-o='${JSON.stringify({type:'disband',armyId:a.id})}' aria-label="Disband army">✕</button></div>`;
    const ground=armies.filter(a=>!isFleet(a)&&!isAirGroup(a));
    h += '<div class="sec">ARMIES</div>'+(ground.map(militaryRow).join('')||'<p class="note">No field armies. Recruit in a city, then Raise Army from its garrison.</p>');
    const fleetHtml='<div class="acts"><button class="act" data-a="automation-management">AUTO</button><button class="act" data-a="open-armory">ARMORY</button></div><div class="sec">FLEET LOGISTICS</div><div class="acts"><button class="act primary" data-a="upgrade-all-armies" data-domain="fleet">UPGRADE ELIGIBLE SHIPS</button></div><div class="sec">FLEETS</div>'+(armies.filter(isFleet).map(militaryRow).join('')||'<p class="note">No fleets. Build ships at a Harbor, then Raise Fleet.</p>');
    h += `<div class="sec">GARRISONS</div>` + Object.values(st.territories).filter(t => t.owner === pid).map(t => { const c = st.cities[t.id]; const hasShip = Object.entries(c?.garrison || {}).some(([u, n]) => n > 0 && UNIT_BY_ID[u]?.naval); return unitCount(c?.garrison) ? `<div class="row"><div class="main"><b>${esc(c.name.toUpperCase())}</b><span>${unitList(c.garrison)}${c.walls ? ` · walls ${c.walls}` : ''}</span></div><button class="act" data-a="recruit-menu" data-t="${t.id}">RECRUIT</button><button class="act" data-a="form-menu" data-t="${t.id}">RAISE ARMY</button>${hasShip ? `<button class="act" data-a="fleet-menu" data-t="${t.id}">RAISE FLEET</button>` : ''}</div>` : ''; }).join('');
    const recentBats = (st.battleReports || []).filter(br => this.canViewBattleReport(br)).slice(0, 8);

    if (recentBats.length) {
      h += `<div class="sec">BATTLE CHRONICLE</div>` + recentBats.map(br => {
        const won = br.winnerId === pid;
        const rLbl = won ? br.winRankLabel : br.loseRankLabel;
        return `<div class="row"><div class="main"><b>${esc(br.name.toUpperCase())}${br.isLegendary ? ' ★' : ''}</b><span>${esc(br.year)} · ${esc(rLbl)}${br.captives && won && !br.captiveFate ? ` · ${br.captives.toLocaleString()} captives awaiting decision` : br.captiveFate ? ` · ${esc(br.captiveFate)}` : ''}</span></div><button class="act" data-a="goto" data-t="${br.territoryId}">MAP</button><button class="act primary" data-a="battle-report" data-id="${br.id}">REPORT</button></div>`;
      }).join('');
    }
    return ['Military',this.campaignPageHtml(tab==='fleet'?'navy':tab==='air'?'air':'military',tab==='fleet'?fleetHtml:tab==='air'?'<div class="acts"><button class="act" data-a="automation-management">AUTO</button><button class="act" data-a="open-armory">ARMORY</button></div>'+(airHtml||'<p class="note">No air wings yet.</p>')+'<div class="sec">NATIONAL AIR GROUPS</div>'+ (armies.filter(isAirGroup).map(militaryRow).join('')||'<p class="note">No independent groups.</p>')+Object.values(st.cities).filter(c=>st.territories[c.territoryId]?.owner===pid&&!c.ruins&&!c.siege&&Object.entries(c.garrison||{}).some(([u,n])=>UNIT_BY_ID[u]?.air&&n>0)).map(c=>`<div class="row"><div class="main"><b>${esc(c.name)}</b><span>Aircraft available at base</span></div><button class="act" data-a="air-group-menu" data-t="${c.territoryId}">FORM AIR GROUP</button></div>`).join(''):h)];
  }
  vResearch() {
    const st = this.st, pid = this.s.playerId, R = st.research[pid], pace = civPace(st, this.s.playerId);
    const diffusion = researchPaceMultiplier(st, pid);
    const rate = researchPointsPerTurn(st,pid,realmYield(st,pid));
    const curIdx = ERA_BY_ID[this.player().eraId].index;
    const SHORT = { ancient: 'ANCIENT', bronze: 'BRONZE', iron: 'IRON', medieval: 'MEDIEVAL', renaissance: 'RENAISS.', industrial: 'INDUSTRIAL', modern: 'MODERN', future: 'FUTURE' };
    if (this.tab.research && !ERA_BY_ID[this.tab.research]) this.tab.research = null; // older saves kept a branch here
    if (!this.tab.research) this.tab.research = this.player().eraId;
    const tab = this.setTabs(ERAS.map(e => [e.id, (e.index === curIdx ? '● ' : '') + SHORT[e.id]]), 'research');
    const pend = this.pendingFor(o => o.type === 'research').pop();
    const known = new Set(R.known);
    // research needed, with the same-era step applied as a plan unfolds
    const eraKnown = {}; for (const e of ERAS) eraKnown[e.id] = knownInEra(st, pid, e.id);
    const planTurns = (ids) => { const n = { ...eraKnown }; let need = 0; for (const id of ids) { const t = TECH_BY_ID[id]; need += t.repeatable ? techCost(st, pid, t) : Math.round(t.cost * (1 + KNOWN_STEP * (n[t.era] || 0))); n[t.era] = (n[t.era] || 0) + 1; if (id === R.current) need -= R.progress; else need -= R.partial?.[id] || 0; } return Math.max(1, Math.ceil(need / rate)); };
    const turnsOf = (t) => planTurns([t.id]);
    const rawQueue = pend ? (pend.path ? researchPath(st, pid, pend.techId) : [pend.techId]) : [R.current, ...(R.queue || [])].filter(Boolean);
    const queue = rawQueue.filter(id => TECH_BY_ID[id] && techEraAvailable(st, pid, id));
    const futureCurrent = !pend && R.current && TECH_BY_ID[R.current] && !techEraAvailable(st, pid, R.current) ? TECH_BY_ID[R.current] : null;
    // ── status card
    const cur = pend ? (queue.length ? TECH_BY_ID[queue[0]] : null) : R.current && techEraAvailable(st, pid, R.current) ? TECH_BY_ID[R.current] : null;
    let h = '<div class="rs-status">';
    if (cur) {
      const cost = techCost(st, pid, cur), prog = pend ? (R.partial?.[cur.id] || 0) : R.progress;
      h += `<div class="rs-now"><span class="rs-k">${pend ? 'FROM END TURN' : 'RESEARCHING'}</span><b>${esc(cur.name)}${cur.repeatable ? ' ' + roman((R.futureLevel || 0) + 1) : ''}</b><span class="rs-t">${turnsOf(cur)} turn${turnsOf(cur) === 1 ? '' : 's'}</span></div><div class="rs-bar"><i style="width:${Math.min(100, prog / Math.max(1, cost) * 100).toFixed(1)}%"></i></div>`;
      if (queue.length > 1) h += `<div class="rs-q">THEN ${queue.slice(1, 6).map(id => esc(TECH_BY_ID[id].name)).join(' › ')}${queue.length > 6 ? ` › +${queue.length - 6}` : ''} · ${planTurns(queue)} turns in all</div>`;
    } else h += `<div class="rs-now"><span class="rs-k">RESEARCHING</span><b class="why">${futureCurrent ? `Locked until the ${esc(ERA_BY_ID[futureCurrent.era]?.name || futureCurrent.era)} Era — choose an available technology.` : 'Nothing — tap a technology'}</b></div>`;
    const dev = realmYield(st, pid).developmentGold || 0;
    h += `<div class="rs-meta">${dev >= 1 ? `<span>🪙 Development: ${fmt(dev * civPace(st, pid))} gold a turn</span>` : ''}<span>📜 ${fmt(rate)} RP per turn${diffusion > 1 ? ` · +${Math.round((diffusion - 1) * 100)}% knowledge diffusion` : ''}</span>`;
    h += '</div><div style="display:flex;justify-content:flex-end"><button class="act sm" data-a="automation-management">AUTO</button></div></div>';
    // ── the era's technologies, grouped by branch (0.21: replaces the wide graph; prerequisites now show in the tap-open popup)
    // Tech tiers: one card per technology; tapping it researches its next tier (pips show I / II / III).
    const nodes = TECHS.filter(t => t.era === tab && !t.locked);
    const list = nodes.filter(t => !t.tierOf);
    const tierIds = (t) => t.tiers > 1 ? Array.from({ length: t.tiers }, (_, i) => i ? `${t.id}_${i + 1}` : t.id) : [t.id];
    const focusTier = (t) => TECH_BY_ID[tierIds(t).find(id => !known.has(id)) ?? t.id] || t;
    const pips = (t) => t.tiers > 1 ? `<i class="tier-pips" aria-label="Tier">${tierIds(t).map(id => known.has(id) ? '●' : '○').join('')}</i>` : '';
    const lanes = BRANCHES.filter(l => list.some(t => t.branch === l.id));
    const state = (t) => known.has(t.id) && !t.repeatable ? 'known' : !techEraAvailable(st, pid, t.id) ? 'locked' : queue[0] === t.id ? 'current' : queue.includes(t.id) ? 'queued' : t.requires.every(r => known.has(r)) && !breakthroughShortfall(st, pid, t.id) ? 'open' : 'locked';
    const chip = (card) => {
      const t = focusTier(card);
      const s0 = state(t), qi = queue.indexOf(t.id), lane = BRANCHES.find(l => l.id === t.branch);
      const unmet = t.requires.filter(r => !known.has(r));
      const sub = s0 === 'known' ? '✓ known' : !techEraAvailable(st, pid, t.id) ? `unlocks in ${esc(ERA_BY_ID[t.era]?.name || t.era)} Era` : s0 === 'locked' && unmet.length ? `needs ${esc(TECH_BY_ID[unmet[0]].name)}${unmet.length > 1 ? ` +${unmet.length - 1}` : ''}` : s0 === 'locked' && infrastructureShortfall(st, pid, t.id) ? `needs a ${esc(BUILDING_BY_ID[infrastructureShortfall(st, pid, t.id)]?.name || '')}` : s0 === 'locked' && breakthroughShortfall(st, pid, t.id) ? `needs ${breakthroughShortfall(st, pid, t.id)} more ${esc(ERA_BY_ID[t.era]?.name || t.era)} techs` : `${turnsOf(t)} turn${turnsOf(t) === 1 ? '' : 's'}`;
      const uInfo = techUnlockSummary(t.id, st, pid);
      const uIcons = (uInfo.cultural.length ? '👑' : '') + (uInfo.systems.length ? '⚙' : '') + (uInfo.support.length ? '🛡' : '') + (uInfo.laws.length || uInfo.govs.length ? '⚖' : '');
      const tag = t.breakthrough ? '<em class="tg era">ERA</em>' : card.doctrine ? '<em class="tg" title="Doctrine">⚔</em>' : card.gate ? '<em class="tg gate">KEY</em>' : t.doomsday ? `<em class="tg doom">${DOOM_TRACKS[t.doomsday].icon}</em>` : t.counter ? `<em class="tg ctr">${DOOM_TRACKS[t.counter].icon}</em>` : (uIcons ? `<em class="tg" title="Unlocks">${uIcons}</em>` : '');
      return `<button class="tc tc-has-art ${s0}${t.breakthrough ? ' bt' : ''}${this.selTech === t.id ? ' sel' : ''}" style="--lh:${lane?.hue ?? 40}" data-a="tech" data-id="${t.id}">${qi > 0 ? `<i class="qn">${qi + 1}</i>` : ''}<span class="tc-sq"><img onerror="this.style.display='none'" src="${techSquareArt(card)}" alt="" loading="lazy"></span><span class="tc-tx"><b>${esc(t.name)}${t.repeatable ? ' ' + roman((R.futureLevel || 0) + 1) : ''}${pips(card)}</b><span>${sub} · ${fmt(techCost(st,pid,t))} RP</span></span>${tag}${s0 === 'current' && !pend ? `<u style="width:${Math.min(100, R.progress / Math.max(1, techCost(st, pid, t)) * 100).toFixed(0)}%"></u>` : ''}</button>`;
    };
    const nKnown = nodes.filter(t => known.has(t.id)).length;
    h += `<div class="sec">${esc(ERA_BY_ID[tab].name.toUpperCase())} · ${nKnown}/${nodes.length} KNOWN</div>`;
    h += `<div class="tkey"><span><i class="k-open"></i>ready</span><span><i class="k-lock"></i>needs more</span><span><i class="k-known"></i>known</span><span><em class="tg gate">KEY</em>leads to the breakthrough</span></div>`;
    const bt = list.find(t=>t.breakthrough);
    const byId = new Map(list.map(t=>[t.id,t]));
    const depths = new Map();
    const depth = (id, visiting=new Set()) => {
      if(depths.has(id))return depths.get(id);
      if(visiting.has(id)||!byId.has(id))return 0;
      const next=new Set(visiting); next.add(id);
      const t=byId.get(id), d=Math.max(0,...t.requires.filter(r=>byId.has(r)).map(r=>depth(r,next)+1));
      depths.set(id,d);return d;
    };
    for(const t of list)depth(t.id);
    const cols=Math.max(0,...depths.values())+1, w=206, rh=88, head=24, pts=new Map();
    let y=0;
    for(const l of lanes){
      const items=list.filter(t=>t.branch===l.id);
      const buckets=new Map();
      for(const t of items){const c=depths.get(t.id)||0; if(!buckets.has(c))buckets.set(c,[]);buckets.get(c).push(t);}
      const rows=Math.max(1,...[...buckets.values()].map(x=>x.length));
      for(const [c,ts] of buckets)ts.sort((a,b)=>a.name.localeCompare(b.name)).forEach((t,i)=>pts.set(t.id,{x:12+c*w,y:y+head+i*rh}));
      y+=head+rows*rh+10;
    }
    const edges=list.flatMap(t=>t.requires.filter(r=>pts.has(r)&&pts.has(t.id)).map(r=>{const p=pts.get(r),q=pts.get(t.id),x=p.x+180,z=q.x,mid=(x+z)/2;return '<path d="M'+x+','+(p.y+30)+' H'+mid+' V'+(q.y+30)+' H'+z+'" fill="none" stroke="'+(known.has(r)?'#c8a65c':'#667080')+'" stroke-width="1.5"/>'; })).join('');
    h+='<div class="phase7-tree-wrap"><button class="phase7-tech-help" data-a="tech-help" aria-label="Technology tree help">?</button><div class="phase6-tree-scroll" data-scroll="tree" tabindex="0" aria-label="Technology tree"><div class="phase6-tree" style="zoom:'+(this.techZoom||1)+';width:'+(cols*w+24)+'px;height:'+Math.max(100,y)+'px"><svg class="phase6-tree-lines" width="'+(cols*w+24)+'" height="'+Math.max(100,y)+'" aria-hidden="true">'+edges+'</svg>'+list.map(t=>{const p=pts.get(t.id);return p?'<div class="phase6-tech-node" style="left:'+p.x+'px;top:'+p.y+'px">'+chip(t)+'</div>':''}).join('')+'</div></div>';
    h+='</div>';this.phase7TechHelp='';
    if(bt)this.phase7TechHelp+='<p class="note">Era breakthrough: '+Math.min(knownInEra(st,pid,tab),breakthroughNeed(tab))+'/'+breakthroughNeed(tab)+' era technologies.</p>';
    if (!list.length) h += '<p class="note">Nothing to research here yet.</p>';
    this.phase7TechHelp += `<p class="note">Tap a technology to inspect prerequisites and effects. Research Now selects an available technology; Research Path plans its prerequisites. Drag or pinch to navigate the tree.</p><p class="note">Technology drives every new capability: 👑 Cultural Unique Units · 🛡 Support Units · ⚙ Game Systems &amp; Fortifications · ⚖ Laws &amp; Governments · 🏗 Buildings · 🌟 Era Breakthroughs. Tap any tech for full unlocks.</p>`;
    // ── the popup for one technology (built on demand from this state)
    this._techPop = (id) => {
      const sel = TECH_BY_ID[id]; if (!sel) return '';
      const s0 = state(sel), eraLocked = !techEraAvailable(st, pid, sel.id), path = eraLocked ? [] : researchPath(st, pid, sel.id), lane = BRANCHES.find(l => l.id === sel.branch), uInfo = techUnlockSummary(sel.id, st, pid);
      const link = (r) => `<button class="tl ${known.has(r) ? 'ok' : 'why'}" data-a="tech" data-id="${r}">${known.has(r) ? '✓ ' : ''}${esc(TECH_BY_ID[r].name)}</button>`;
      const led = TECHS.filter(t => !t.locked && t.requires.includes(sel.id));
      const unlockRows = [
        uInfo.cultural.length ? `<div class="tp-k">👑 YOUR CULTURAL UNIQUE UNIT</div><p class="tp-u"><b>${uInfo.cultural.map(esc).join(' · ')}</b></p>` : '',
        uInfo.systems.length ? `<div class="tp-k">⚙ SYSTEMS &amp; OPTIONS INTRODUCED</div><p class="tp-u"><b>${uInfo.systems.map(esc).join(' · ')}</b></p>` : '',
        uInfo.support.length ? `<div class="tp-k">🛡 SUPPORT UNITS UNLOCKED</div><p class="tp-u">${uInfo.support.map(esc).join(' · ')}</p>` : '',
        uInfo.units.length ? `<div class="tp-k">⚔ UNITS UNLOCKED</div><p class="tp-u">${uInfo.units.map(esc).join(' · ')}</p>` : '',
        (uInfo.laws.length || uInfo.govs.length || uInfo.decisions.length) ? `<div class="tp-k">⚖ LAWS, GOVERNMENTS &amp; DECISIONS</div><p class="tp-u">${[...uInfo.govs, ...uInfo.laws, ...uInfo.decisions].map(esc).join(' · ')}</p>` : '',
        uInfo.defenses.length ? `<div class="tp-k">🏰 FIELD DEFENSES &amp; FORTIFICATIONS</div><p class="tp-u"><b>${uInfo.defenses.map(esc).join(' · ')}</b></p>` : '',
        (uInfo.buildings.length || uInfo.wonders.length || uInfo.resources.length) ? `<div class="tp-k">🏗 BUILDINGS, CITY TIERS, WONDERS &amp; RESOURCES</div><p class="tp-u">${[...uInfo.buildings, ...uInfo.wonders, ...uInfo.resources].map(esc).join(' · ')}</p>` : '',
      ].filter(Boolean).join('');
      return `<div class="tp-h" style="--lh:${lane?.hue ?? 40}"><span class="tp-sq"><img onerror="this.style.display='none'" src="${techSquareArt(sel)}" alt=""></span><b>${esc(sel.name.toUpperCase())}${sel.repeatable ? ' ' + roman((R.futureLevel || 0) + 1) : ''}</b><button class="x" data-tp="close" aria-label="Close">✕</button></div>
        <div class="tp-s">${esc(lane?.name ?? '')} · ${esc(ERA_BY_ID[sel.era].name)}${sel.breakthrough ? ` · BREAKTHROUGH → ${esc(ERA_BY_ID[sel.advancesTo].name)}` : sel.gate ? ' · KEY: the era breakthrough needs it' : ''}</div>
        ${sel.text ? `<p class="tp-t">${esc(sel.text)}</p>` : `<p class="tp-t">${sel.gate ? 'A key step toward the next age.' : 'Advances your civilization with new capabilities.'}</p>`}
        ${unlockRows}
        ${sel.doctrine ? `<div class="tp-k">⚔ DOCTRINE</div><p class="tp-u">First doctrine: full benefit. Later choices: +50% research cost, 25% secondary benefit. Overlapping operational doctrine bonuses do not stack.</p>` : ''}
        ${sel.needsBuilding ? `<div class="tp-k">🏗 NEEDS IN YOUR REALM</div><p class="tp-u">${infrastructureShortfall(st, pid, sel.id) ? '○ ' : '✓ '}${esc(BUILDING_BY_ID[sel.needsBuilding]?.name || sel.needsBuilding)} (or an upgraded replacement) · mastering it makes ${esc(BUILDING_BY_ID[sel.needsBuilding]?.name || '')} 25% cheaper to build</p>` : ''}
        ${sel.infraBuilding || sel.infraLaw ? `<div class="tp-k">🏗 INFRASTRUCTURE DISCOUNT</div><p class="tp-u">25% cheaper with ${[sel.infraBuilding && esc(BUILDING_BY_ID[sel.infraBuilding]?.name || ''), sel.infraLaw && esc(LAW_BY_ID[sel.infraLaw]?.name || '')].filter(Boolean).join(' or the law ')} in place.</p>` : ''}
        ${fx(sel.effects) !== '—' ? `<div class="tp-k">${sel.doctrine ? 'FULL PRIMARY MODIFIER' : 'PASSIVE MODIFIER'}</div><p class="tp-u">${esc(fx(sel.effects))}</p>` : ''}
        ${sel.requires.length ? `<div class="tp-k">NEEDS</div><div class="tp-l">${sel.requires.map(link).join('')}</div>` : ''}
        ${led.length ? `<div class="tp-k">LEADS TO</div><div class="tp-l">${led.slice(0, 8).map(t => `<button class="tl" data-a="tech" data-id="${t.id}">${esc(t.name)}</button>`).join('')}</div>` : ''}
        <p class="tp-c">${s0 === 'known' ? '✓ Discovered.' : eraLocked ? `Locked until the ${esc(ERA_BY_ID[sel.era]?.name || sel.era)} Era.` : `${fmt(techCost(st, pid, sel))} research · about ${turnsOf(sel)} turn${turnsOf(sel) === 1 ? '' : 's'} at ${fmt(rate)} a turn${aheadOfTime(st, sel) >= 0.01 ? `. Ahead of its time (${techYear(sel) < 0 ? `${-techYear(sel)} BC` : `AD ${techYear(sel)}`}): +${Math.round(aheadOfTime(st, sel) * 100)}% cost, less with every year that passes` : ''}`}${s0 !== 'known' && !eraLocked && developmentShare(sel) ? ` Development costs ${Math.max(1, Math.round(developmentShare(sel) * 100))}% of your gold income while you study it.` : ''}</p>
        <div class="tp-b">${!eraLocked && (s0 === 'open' || (sel.repeatable && s0 !== 'current')) ? `<button class="act primary" data-a="order" data-o='${JSON.stringify({ type: 'research', techId: sel.id })}'>RESEARCH NOW</button>` : ''}${!eraLocked && s0 === 'locked' && path.length && validateResearchPlan(st,pid,sel.id,path) ? `<button class="act primary" data-a="order" data-o='${JSON.stringify({ type: 'research', techId: sel.id, path: true })}'>RESEARCH PATH · ${path.length} techs · ~${planTurns(path)} turns</button>` : ''}${s0 === 'current' || s0 === 'queued' ? `<span class="pill queued">${s0 === 'current' ? 'IN PROGRESS' : 'QUEUED'}</span>` : ''}</div>`;
    };
    return ['Research', h];
  }
  /** Small popup with one technology's details; tap outside or ✕ to close. Rebuilt from the live state, so it stays correct. */
  showTechPop(id) {
    if (!this._techPop || !id) return;
    let bg = this.root.querySelector('.tpop-bg');
    if (!bg) {
      bg = document.createElement('div'); bg.className = 'tpop-bg'; bg.innerHTML = '<div class="tpop" role="dialog" aria-label="Technology"></div>';
      bg.addEventListener('click', e => {
        if (e.target === bg || e.target.closest('[data-tp]')) { this.closeTechPop(); return; }
        const o = e.target.closest('[data-a="order"]'); const result=this.onSheetClick(e); if (o && result?.accepted) this.closeTechPop();
      });
      this.root.append(bg);
    }
    bg.firstChild.innerHTML = this._techPop(id);
  }
  closeTechPop() { this.root.querySelector('.tpop-bg')?.remove(); }
  vDiplomacy() {
    const st = this.st, pid = this.s.playerId, me = this.player();
    const tab = this.setTabs([['all', 'NATIONS'], ...(knows(st, pid, 'international_law') ? [['orgs', 'ORGANISATIONS']] : []), ['offers', `OFFERS${me.offers?.length ? ' (' + me.offers.length + ')' : ''}`]], 'diplomacy');

    if (tab === 'orgs' && !this.selCiv) return ['Diplomacy', this.vOrganisations()];
    if (tab === 'offers') return ['Diplomacy', (me.offers || []).map(o => `<div class="row"><div class="main"><b>${esc(st.civilizations[o.fromCivId]?.displayName)}</b><span>${o.kind === 'peace' ? 'Offer peace' : o.kind === 'trade' ? 'Propose a trade agreement' : o.kind === 'protection' ? 'Ask for your protection (alliance)' : o.kind === 'vassal' ? 'Demand that you become their vassal (peace, tribute)' : o.kind === 'marriage' ? 'Propose a royal marriage' : o.kind === 'org' ? `Invite you to join the ${esc(st.organisations?.[o.orgId]?.name ?? 'organisation')}` : o.kind === 'map_exchange' ? 'Offer to exchange maps' : o.kind === 'intelligence' ? 'Offer to share military intelligence' : 'Propose an alliance'} · expires turn ${o.expiresTurn}</span></div><button class="act primary" data-a="order" data-o='${JSON.stringify({ type: 'accept_offer', offerId: o.id })}'>ACCEPT</button><button class="act" data-a="order" data-o='${JSON.stringify({ type: 'decline_offer', offerId: o.id })}'>DECLINE</button></div>`).join('') || this.vNoOffers()];
    if (this.selCiv && st.civilizations[this.selCiv]) return this.vNation(this.selCiv);
    const knownOwners=new Set(Object.values(st.territories).map(t=>this.map?.knownTerritory?.(t.id)?.owner).filter(Boolean));
    for(const [key,rel] of Object.entries(st.diplomacy||{}))if(key.split('|').includes(pid)&&(rel.status!=='peace'||rel.trade||rel.mapExchange||rel.intelligenceSharing||rel.marriage))knownOwners.add(key.split('|').find(x=>x!==pid));
    for(const offer of me.offers||[])knownOwners.add(offer.fromCivId);
    let civs = Object.values(st.civilizations).filter(c => c.alive && c.id !== pid && knownOwners.has(c.id));
    const n = new Set(); { for (const t of Object.values(st.territories)) if (t.owner === pid) for (const x of [...terr(t.id).adj, ...terr(t.id).sea]) { const o = st.territories[x]?.owner; if (o && o !== pid) n.add(o); } for (const [k, r] of Object.entries(st.diplomacy)) if (k.split('|').includes(pid) && r.status !== 'peace') n.add(k.split('|').find(x => x !== pid)); }
    civs.sort((a,b)=>Number(n.has(b.id))-Number(n.has(a.id))||b.score-a.score);
    return ['Diplomacy', civs.map((c,i) => { const group=(i===0||n.has(c.id)!==n.has(civs[i-1].id))?'<div class="sec">'+(n.has(c.id)?'NEIGHBORING NATIONS':'OTHER KNOWN NATIONS')+'</div>':''; const r = st.diplomacy[pairKey(pid, c.id)]; return `${group}<div class="row phase7-nation-row"><div class="main"><b class="flag-inline">${flagSvg(c, 'sm')}${esc(c.displayName.toUpperCase())}${r?.status === 'war' ? ' <span class="pill war">WAR</span>' : r?.status === 'alliance' ? ' <span class="pill ally">ALLY</span>' : ''}${r?.trade ? ' <span class="pill">TRADE</span>' : ''}</b><span>${c.isTribe ? 'Tribe' : ERA_BY_ID[c.eraId].name} · ${Object.values(st.territories).filter(t => t.owner === c.id).length} territories · opinion ${Math.round(r?.opinion ?? 0)}</span></div><button class="act" data-a="nation" data-c="${c.id}" aria-label="Diplomacy with ${esc(c.displayName)}">${p7Icon("dip")} DIPLOMACY</button></div>`; }).join('') || '<p class="note">No known nations yet.</p>'];
  }
  /** Nobody is asking: say what may come, and who would listen if you asked first. */
  vNoOffers() {
    const st = this.st, pid = this.s.playerId;
    const known = new Set(Object.values(st.territories).map(t => this.map?.knownTerritory?.(t.id)?.owner));
    const friends = Object.values(st.civilizations).filter(c => c.alive && !c.isTribe && c.id !== pid && known.has(c.id))
      .map(c => ({ c, r: st.diplomacy[pairKey(pid, c.id)], op: diplomaticView(st, c.id, pid).opinion })).filter(x => x.r && x.r.status !== 'war' && x.op > 0).sort((a, b) => b.op - a.op || a.c.id.localeCompare(b.c.id)).slice(0, 5);
    return `<div class="phase102-hero"><img src="${phase102Banner('auto-diplomacy', this.player().eraId)}" alt=""><span>No envoys are waiting</span></div><p class="note">Other nations send offers of peace, trade, alliance, marriage or protection here. Each one lapses after a few turns.</p>`
      + (friends.length ? `<div class="sec">MOST FRIENDLY TOWARD YOU</div>` + friends.map(({ c, r, op }) => `<div class="row phase7-nation-row"><div class="main"><b class="flag-inline">${flagSvg(c, 'sm')}${esc(c.displayName.toUpperCase())}${r.status === 'alliance' ? ' <span class="pill ally">ALLY</span>' : ''}${r.trade ? ' <span class="pill">TRADE</span>' : ''}</b><span>Opinion of you +${Math.round(op)}</span></div><button class="act" data-a="nation" data-c="${c.id}">OPEN</button></div>`).join('') : '');
  }
  vTrade() {
    const st = this.st, pid = this.s.playerId, pace = civPace(st, this.s.playerId);
    if (!knows(st, pid, 'currency')) return '<p class="note">Trade opens in the Bronze Age with Currency. Each trade agreement becomes a route over land or sea between your capitals; longer and road-paved routes earn more.</p>';
    const routes = Object.values(st.trade?.routes || {}).filter(r => r.a === pid || r.b === pid);
    const y = realmYield(st, pid);
    let h = `<dl class="kv"><dt>ROUTES</dt><dd>${tradeAgreements(st, pid).length} of ${tradeCapacity(st, pid)} in use</dd><dt>INCOME</dt><dd>${ICON.gold}${fmt(y.trade * pace)} per turn</dd></dl><p class="note">More routes: every 2 Markets, a Harbor, and Trade Networks. Wars, enemy armies on the road and enemy galleys on the sea lane cut a route. Turn on the TRADE map mode to see them.</p>`;
    h += routes.map(r => { const o = r.a === pid ? r.b : r.a; const c = st.civilizations[o]; return `<div class="row"><div class="main"><b class="flag-inline">${flagSvg(c, 'sm')}${esc(c.displayName.toUpperCase())} ${r.cut ? '<span class="pill war">CUT</span>' : `<span class="pill">${r.kind === 'sea' ? 'SEA' : 'LAND'}</span>`}</b><span>${r.cut ? 'No safe way through — the route earns nothing until it reopens.' : `${Math.max(1, r.path.length - 1)} steps${r.kind === 'land' ? ` · ${r.path.filter(x => st.territories[x].roads > 0).length} on roads` : ''}`}</span></div><button class="act" data-a="nation" data-c="${o}">OPEN</button></div>`; }).join('') || '<p class="note">No trade agreements yet. Propose one to a neighbour from their page.</p>';
    return h;
  }
  vNation(cid) {
    const st = this.st, pid = this.s.playerId, c = st.civilizations[cid], r = st.diplomacy[pairKey(pid, cid)] || { status: 'peace', opinion: 0 };
    const probe = (action, extra = {}) => validateOrder({ type: 'diplomacy', action, targetCivId: cid, civId: pid, orderId: 'probe', expectedTurn: st.turn, ...extra }, st, this.s.pending);
    const btn = (action, label, cls = '', extra = {}) => { const v = probe(action, extra); return `<button class="act ${cls}" data-a="order" data-o='${JSON.stringify({ type: 'diplomacy', action, targetCivId: cid, ...extra })}' ${v !== true ? `disabled title="${esc(v)}"` : ''}>${label}</button>`; };
    const view = diplomaticView(st, pid, cid), theirView = diplomaticView(st, cid, pid);
    const warGoals = availableWarGoals(st, pid, cid);
    const warGoalButtons = `<details class="tactic-group"><summary>${dipIcon('war')} DECLARE WAR</summary><div class="acts">${warGoals.map(goal => `${btn('declare_war', goal.name.toUpperCase() + ' ✶' + orderCost(st,{type:'diplomacy',action:'declare_war',civId:pid,targetCivId:cid,warGoal:goal.id}).influence, 'sm danger', { warGoal: goal.id, goalTarget: goal.territoryId || null })}${optionHelp(goal.name, goal.text)}`).join('')}</div></details>`;
    const pend = this.pendingFor(o => o.type === 'diplomacy' && o.targetCivId === cid);
    const h = `<div class="nation-dossier phase104-dossier">${flagSvg(c, 'lg')}${st.greatPeople?.[c.leaderGpId]?`<img class="phase104-leader" src="${portraitArt(st.greatPeople[c.leaderGpId],c)}" alt="">`:''}<div class="nd-info"><b>${esc(c.displayName.toUpperCase())}</b><span>${esc(st.greatPeople?.[c.leaderGpId]?.name||'')} · ${ERA_BY_ID[c.eraId].name} · ${GOVERNMENT_BY_ID[c.government].name} · ${esc(CULTURE_BY_ID[c.cultureId]?.name ?? 'Independent')}</span><b class="${theirView.opinion>0?'p7-up':theirView.opinion<0?'p7-down':''}">${theirView.opinion>0?'+':''}${theirView.opinion} · ${r.status==='war'?'At war':r.status==='alliance'?'Allied':theirView.opinion>=35?'Friendly':theirView.opinion<=-20?'Hostile':'Neutral'}</b></div></div><div class="acts"><button class="act" data-a="back-dip">‹ NATIONS</button><button class="act" data-a="goto" data-t="${c.capitalId}">VIEW ON MAP</button></div>
      <dl class="kv"><dt>STATUS</dt><dd>${r.status === 'war' ? `<span class="pill war">${dipIcon('war')} AT WAR</span>` : r.status === 'alliance' ? `<span class="pill ally">${dipIcon('alliance')} ALLIED</span>` : `${dipIcon('peace')} Peace`}${r.truceUntil > st.turn ? ` · truce until turn ${r.truceUntil}` : ''}${r.trade ? ` · ${dipIcon('trade')} trade agreement` : ''}${r.mapExchange ? ` · ${dipIcon('maps')} maps exchanged (turn ${r.mapExchangeTurn ?? '?'})` : ''}${r.intelligenceSharing ? ` · ${dipIcon('intel')} intelligence sharing` : ''}${r.marriage ? ` · ${dipIcon('marriage')} royal marriage` : ''}${r.overlord === pid ? ' · <b>your vassal</b>' : r.overlord === cid ? ' · <b>your overlord</b>' : ''}</dd>${c.faith ? `<dt>FAITH</dt><dd>${esc(FAITH_BY_ID[c.faith].name)}${this.player().faith ? (c.faith === this.player().faith ? ' · shares your faith' : ' · another faith') : ''}</dd>` : ''}${c.ideology ? `<dt>IDEOLOGY</dt><dd>${esc(IDEOLOGY_BY_ID[c.ideology].name)}${c.nuclear ? ' · ☢ nuclear power' : ''}</dd>` : c.nuclear ? '<dt>DETERRENT</dt><dd>☢ nuclear power</dd>' : ''}<dt>YOUR VIEW OF THEM</dt><dd>${view.opinion}</dd><dt>THEIR VIEW OF YOU</dt><dd>${theirView.opinion}</dd>${theirView.reasons.length ? `<dt>THEIR REASONS</dt><dd>${theirView.reasons.map(reason => `${esc(reason.label)} ${reason.value > 0 ? '+' : ''}${reason.value}`).join(' · ')}</dd>` : ''}<dt>ERA</dt><dd>${ERA_BY_ID[c.eraId].name}</dd><dt>CULTURE</dt><dd>${esc(CULTURE_BY_ID[c.cultureId]?.name ?? '—')}</dd><dt>GOVERNMENT</dt><dd>${govIcon(c.government)} ${GOVERNMENT_BY_ID[c.government].name}</dd>${(() => { const uu = nationUniqueUnit(st, cid); return uu ? `<dt>UNIQUE UNIT</dt><dd><b>${esc(uu.name)}</b>${uu.replaces && UNIT_BY_ID[uu.replaces] ? ` (${esc(UNIT_BY_ID[uu.replaces].name)})` : ''} · ${esc(uuBonusText(uu))}</dd>` : ''; })()}<dt>TERRITORIES</dt><dd>${Object.values(st.territories).filter(t => t.owner === cid).length} · ${fmt(popOf(st, cid))}k people</dd><dt>LEGACY</dt><dd>${c.score}</dd></dl>
      ${pend.length ? pend.map(o => `<div class="row"><div class="main"><b>${o.action.replace('_', ' ').toUpperCase()} <span class="pill queued">END TURN</span></b></div><button class="act" data-a="cancel" data-id="${o.orderId}">UNDO</button></div>`).join('') : ''}
      <div class="sec">${diplomacyCategoryIcon('war_peace')} WAR &amp; PEACE</div><div class="acts compact-bar">${r.status === 'war' ? `<button class="act sm primary" data-a="peace-conf" data-c="${cid}">${dipIcon('peace')} PEACE (${peaceBudget(st, pid, cid)} pts)</button>` : warGoalButtons + (r.status === 'peace' ? btn('denounce', `${dipIcon('denounce')} DENOUNCE ✶5`, 'sm') : '')}</div><div class="sec">${diplomacyCategoryIcon('trade')} TRADE</div><div class="acts compact-bar">${r.trade ? btn('cancel_trade', `${dipIcon('end_trade')} END TRADE`, 'sm') : btn('propose_trade', `${dipIcon('trade')} TRADE`, 'sm')}</div><div class="sec">${diplomacyCategoryIcon('treaties')} TREATIES</div><div class="acts compact-bar">${r.status === 'war' ? '' : btn('propose_map_exchange', `${dipIcon('maps')} ${r.mapExchange ? 'UPDATE MAPS' : 'MAPS'}`, 'sm')}${r.status === 'war' || r.status === 'alliance' ? '' : r.intelligenceSharing ? btn('end_intelligence_sharing', `${dipIcon('end_intel')} END INTEL`, 'sm') : btn('propose_intelligence_sharing', `${dipIcon('intel')} INTEL`, 'sm')}${r.status === 'alliance' ? btn('break_alliance', `${dipIcon('break_alliance')} BREAK ALLY`, 'sm') : btn('propose_alliance', `${dipIcon('alliance')} ALLY ✶5`, 'sm')}</div>
      ${knows(st, pid, 'fusion_warheads') && knows(st, cid, 'fusion_warheads') ? `<div class="sec">NUCLEAR ARMS CONTROL</div><p class="note">Bilateral arms-reduction agreements lower global tension. Disarmament stands down both signatories' nuclear arsenals until they jointly withdraw.</p><div class="acts">${r.armsReduction ? btn('end_arms_reduction', 'END ARMS REDUCTION', 'sm') : btn('propose_arms_reduction', 'PROPOSE ARMS REDUCTION · ✶10', 'sm')}${r.disarmament ? btn('withdraw_disarmament', 'PROPOSE JOINT WITHDRAWAL', 'sm danger') : btn('propose_disarmament', 'PROPOSE DISARMAMENT · ✶20', 'sm')}</div>` : ''}
      ${(() => { const maxG = Math.max(25, Math.min(500, Math.floor(st.resources[pid]?.gold || 0))); const defG = Math.min(50, maxG); const estOp = Math.min(18, Math.max(1, Math.round(defG / 15))); return `<div class="slider-card compact"><div class="sl-h"><span>${diplomacyCategoryIcon('relations')} ${dipIcon('gift')} SEND GOLD GIFT</span><b id="gift-gold-val">🪙${defG} (+${estOp} op)</b></div><div class="sl-row"><input id="gift-gold-sl" type="range" min="10" max="${maxG}" step="5" value="${defG}"><button id="gift-gold-btn" class="act sm primary" data-a="order" data-o='${JSON.stringify({ type: 'diplomacy', action: 'gift_gold', targetCivId: cid, amount: defG })}' >${dipIcon('gift')} SEND ${defG}g</button></div></div>`; })()}${Object.values(st.organisations || {}).filter(g => g.members.includes(pid) && !g.members.includes(cid)).map(g => btn('invite_org', `INVITE TO ${g.name.toUpperCase()}`, '', { orgId: g.id })).join('') ? `<div class="sec">ORGANISATIONS</div><div class="acts">${Object.values(st.organisations || {}).filter(g => g.members.includes(pid) && !g.members.includes(cid)).map(g => btn('invite_org', `INVITE TO ${g.name.toUpperCase()}`, '', { orgId: g.id })).join('')}</div>` : ''}<details class="tactic-group"><summary>${diplomacyCategoryIcon('demands')} CLAIMS &amp; WAR GOALS</summary>${diplomacyPanelHtml(st,pid,cid,{compact:true,probe:o=>this.probe(o)})}</details><details class="tactic-group"><summary>${diplomacyCategoryIcon('espionage')} ESPIONAGE · NETWORK ${Math.floor(spyNetwork(st,pid,cid).strength||0)}/100</summary>${espionagePanelHtml(st,pid,cid)}</details>` + `${knows(st, pid, 'feudalism') ? `<div class="sec">FEUDAL DIPLOMACY</div><div class="acts">${r.overlord === pid ? btn('release_vassal', 'RELEASE VASSAL') : ''}${!r.marriage && r.status !== 'war' ? btn('royal_marriage', `${dipIcon('marriage')} ROYAL MARRIAGE ✶20`) : ''}</div><p class="note">A vassal pays a fifth of its income as tribute and marches to your wars. Win the war first (war score ${Math.round((r.warScore?.[pid] || 0) - (r.warScore?.[cid] || 0))}; 10 needed). Marriages warm relations and make alliances easier (opinion 20).</p>` : ''}
      ${(knows(st, pid, 'mass_media') || knows(st, pid, 'computers') || knows(st, pid, 'orbital_mechanics')) ? (() => {
        const ops = [];
        if (knows(st, pid, 'computers')) { const o = { type: 'cyber_strike', targetCivId: cid }; const v = this.probe(o); ops.push(`<button class="act danger" data-a="order" data-o='${JSON.stringify(o)}' ${v !== true ? `disabled title="${esc(v)}"` : ''}>CYBER STRIKE · 🪙${DOOM.cyber.cost.gold}</button>`); }
        if (knows(st, pid, 'mass_media') && r.status !== 'war') { const o = { type: 'proxy_arms', targetCivId: cid }; const v = this.probe(o); ops.push(`<button class="act" data-a="order" data-o='${JSON.stringify(o)}' ${v !== true ? `disabled title="${esc(v)}"` : ''}>PROXY ARMS · 🪙${DOOM.proxy.cost.gold}</button>`); }
        if (knows(st, pid, 'orbital_mechanics') && r.status === 'war' && c.capitalId) { const o = { type: 'kinetic_strike', territoryId: c.capitalId }; const v = this.probe(o); ops.push(`<button class="act danger" data-a="order" data-o='${JSON.stringify(o)}' ${v !== true ? `disabled title="${esc(v)}"` : ''}>ORBITAL RODS · 🪙${DOOM.kinetic.cost.gold}</button>`); }
        return ops.length ? `<div class="sec">MODERN &amp; ORBITAL OPS</div><div class="acts">${ops.join('')}</div><p class="note">Covert cyber disruption, proxy arms transfers, and precision kinetic orbital strikes escalate global tension on the Doomsday Clock.</p>` : '';
      })() : ''}
      ${landSaleHtml(st, pid, cid, this.optionCtx())}
      <p class="note">Proposals are answered at End Turn. Alliances need opinion 35 or more; gifts raise opinion.</p>`;
    return [c.displayName, h];
  }
  vNews() {
    const st = this.st, pid = this.s.playerId;
    const tab = this.setTabs([['front', 'FRONT PAGE'], ['battles', 'BATTLES'], ['mine', 'YOUR NATION'], ['world', 'THE WORLD']], 'news');
    return ['World News', renderNewspaperHtml(st, pid, tab, this.newsIssueTurn ?? null, this.s.intelligence?.[pid] || null)];
  }

  /* ---------- sheet events ---------- */
  onSheetClick(e) {
    const b = e.target.closest('[data-a]'); if (!b || b.disabled) return;
    const a = b.dataset.a, st = this.st, pid = this.s.playerId;
    if(a==='expand-city'){this.expandedCities ||= new Set();const id=b.dataset.t;if(this.expandedCities.has(id))this.expandedCities.delete(id);else this.expandedCities.add(id);this.renderSheet();return;}
    if(a==='tech-help'){this.modal('TECHNOLOGY TREE','',this.phase7TechHelp||'', [['CLOSE',null]],{informational:true,returnFocus:b});return;}
    if(a==='rec-dest'){this.recruitDestination=b.dataset.id||'';this.rerenderCity?.();return;}
    if(a==='phase6-recruit'){const n=Number(b.closest('.phase6-recruit-row')?.querySelector('[data-rec-qty]')?.value),dest=this.recruitDestination||'';if(n)this.order({type:'recruit',territoryId:b.dataset.t,unitId:b.dataset.unit,count:n,...(dest?{toArmyId:dest}:{})});return;}
    if (a === 'order') { const o = JSON.parse(b.dataset.o); if(o.type==='disband'||(o.type==='assign_council'&&!o.gpId)||(o.type==='assign_gp'&&o.role==='none')){this.modal(o.type==='disband'?'DISBAND ARMY?':'REMOVE APPOINTEE?','', '<p class="note">Confirm this action.</p>', [['CANCEL',null],['CONFIRM',()=>this.order(o)]]);return;} if (o.type === 'research') {const pending=this.s.pending.filter(x=>x.type!=='research');const check=validateOrder({...o,civId:this.s.playerId,orderId:'replace-research-probe',expectedTurn:st.turn},st,pending);if(check!==true){this.toast(String(check),true);return {accepted:false,reason:check};}for(const p of this.pendingFor(x=>x.type==='research'))this.s.cancel(p.orderId);} return this.order(o); }
    if(a==='law-category'){this.tab[b.dataset.kind+'Category']=b.dataset.cat;this.renderSheet();return;}
    if(a==='phase102-trench'){const ar=st.armies[b.dataset.id];if(!ar||ar.owner!==this.s.playerId)return;const work=b.dataset.work||'trenches';if(!work){this.toast('Trench works unavailable.',true);return;}const result=this.s.commitImmediate(d=>buildFieldWork(d,this.s.playerId,ar.territoryId,work));if(result?.ok)this.refresh();this.toast(result?.ok?result.summary:result?.reason||'Cannot entrench here.',!result?.ok);return;}
    if (a === 'automation-management') { this.openAutomationManagement(); return; }
    if (a === 'open-armory') { this.openArmory(); return; }
    if(a==='armory-action'){const selected=this.armoryActions?.[Number(b.dataset.armoryAction)]||[];let n=0;this.s.batch(()=>{for(const o of selected)if(this.s.order(o).accepted)n++;});this.toast(n+' of '+selected.length+' orders queued.');this.renderSheet();return;}
    if (a === 'choose-governor') { this.chooseGovernor(b.dataset.t); return; }
    if (a === 'auto-toggle') { this.toggleAuto(b.dataset.kind, b.dataset.id); return; }
    if (a === 'pick-cancel') { this.endPick(); return; }
    if(a==='pick-relieve'){const P=this.pickLeader;if(!P)return;const id=P.kind==='terr'?st.territories[P.id]?.governorId:st.armies[P.id]?.generalId;const o=P.kind==='council'?{type:'assign_council',seatId:P.id,gpId:null}:{type:'assign_gp',gpId:id,role:'none'};if(P.kind==='council'||id)this.modal('REMOVE APPOINTEE?','','<p class="note">Return the official to the reserve?</p>',[['CANCEL',null],['CONFIRM',()=>{if(this.order(o).accepted)this.endPick();}]]);return;}
    if (a === 'pick-leader') {
      const P = this.pickLeader; if (!P) return; const gp = st.greatPeople[b.dataset.gp], role = P.kind === 'terr' ? 'governor' : 'general';
      if(!gp?.alive)return;
      if(P.kind==='council'){const r=this.order({type:'assign_council',seatId:P.id,gpId:gp.id});if(r.accepted)this.endPick();return;}
      if (!(gp.role === role && String(gp.assignment) === String(P.id))) { const r = this.order({ type: 'assign_gp', gpId: gp.id, role, targetId: P.id }); if (!r.accepted) { this.toast(r.reason || 'Cannot appoint.', true); return; } }
      if(P.appointmentOnly){this.toast(`${gp.name} appointed.`);this.endPick();return;}
      const r2 = this.order(P.kind === 'terr' ? { type: 'set_automation', territoryId: P.id, enabled: true } : { type: 'set_army_auto', armyId: P.id, enabled: true });
      if (!r2.accepted) { this.toast(r2.reason || 'Cannot automate.', true); return; }
      this.toast(`${gp.name} will run ${this.pickName()} from End Turn.`); this.endPick(); return;
    }
    if(a==='tech-zoom'){const step=Number(b.dataset.step);this.techZoom=step?Math.max(.65,Math.min(1.25,Math.round(((this.techZoom||1)+step*.15)*100)/100)):1;this.renderSheet();return;}
    if (a === 'tech') { this.selTech = b.dataset.id; const t = TECH_BY_ID[this.selTech]; if (t && t.era !== this.tab.research) this.tab.research = t.era; this.renderSheet(); this.showTechPop(this.selTech); return; }
    if (a === 'cancel') { this.s.cancel(b.dataset.id); return; }
    if(a==='claim-mission'){const id=b.dataset.id,pid=this.s.playerId;const result=this.s.commitImmediate(d=>{const mission=ambitionState(d,pid).find(x=>x.id===id);if(!mission?.done||mission.claimed)return {ok:false,reason:'Mission not available or already claimed.'};const civ=d.civilizations[pid];civ.missionClaims??={};civ.missionClaims[id]=true;for(const [k,n] of Object.entries(mission.reward))d.resources[pid][k]=(d.resources[pid][k]||0)+n;if(mission.greatPersonReward&&!(canGainGreatPerson(d,pid)&&recruitCandidate(d,pid)))d.resources[pid].influence=(d.resources[pid].influence||0)+10;return {ok:true};});this.toast(result?.ok?'Mission reward claimed.':result?.reason||'Unable to claim.',!result?.ok);this.rerender();return;}
    if (a === 'good-sites') { this.closeSheet(); this.showGoodSites(); return; }
    if (a === 'settle') { const r = this.order({ type: 'settle', territoryId: b.dataset.t }); if (r.accepted) this.toast(`Settlers will found a village in ${terr(b.dataset.t).name} at End Turn.`); return; }
    if(a==='city-manage-quick'){const tid=b.dataset.t;if(st.territories[tid]?.owner!==pid||!st.cities[tid])return;this.selTerr=tid;this.cityView=tid;this.panel='cityview';this.$('sheet-tabs').innerHTML='';this.$('sheet-title').textContent=st.cities[tid].name;this.rerenderCity=()=>{this.$('sheet-b').innerHTML=this.vCity(this.cityView);};this.rerenderCity();this.$('sheet').classList.add('open');this.applySnap(false);return;}
    if(a==='city-expansion'){this.selTerr=b.dataset.t;this.cityView=b.dataset.t;this.panel='cityview';this.$('sheet-tabs').innerHTML='';this.$('sheet-title').textContent='Expansion · '+st.cities[b.dataset.t].name;this.rerenderCity=()=>{const tid=this.cityView,nxt=nextCityLevel(this.st,tid);const o={type:'upgrade_city',territoryId:tid},v=nxt?this.probe(o):false;this.$('sheet-b').innerHTML=cityTabs(tid,'expansion')+(nxt?'<div class="row"><div class="main"><b>Grow to '+esc(nxt.name)+'</b><span>Needs '+nxt.minPop+'k people'+(nxt.techName?' and '+esc(nxt.techName):'')+'</span><span class="cost">'+costText(nxt.cost)+'</span></div><button class="act primary" data-a="order" data-o=\''+JSON.stringify(o)+'\' '+(v===true?'':'disabled')+'>GROW</button>'+optionHelp('City expansion',v===true?'Adds a building slot and increases capacity.':String(v))+'</div>':'<p class="note">Maximum city level reached.</p>')+this.townsSection(tid);};this.rerenderCity();this.$('sheet').classList.add('open');this.applySnap(false);return;}
    if(a==='city-territory'){this.selTerr=b.dataset.t;this.tab.territory='actions';this.openPanel('territory');return;}
    if(a==='city-towns'){this.selTerr=b.dataset.t;this.cityView=b.dataset.t;this.panel='cityview';this.$('sheet-tabs').innerHTML='';this.$('sheet-title').textContent='Towns · '+st.cities[b.dataset.t].name;this.rerenderCity=()=>{this.$('sheet-b').innerHTML=cityTabs(this.cityView,'towns')+this.townsSection(this.cityView);};this.rerenderCity();this.$('sheet').classList.add('open');this.applySnap(false);return;}
    if (a === 'city') { this.selTerr = b.dataset.t; this.panel = 'cityview'; this.$('sheet').classList.add('open'); this.applySnap(false); this.$('sheet-tabs').innerHTML = ''; this.$('sheet-title').textContent = st.cities[b.dataset.t].name; this.$('sheet-b').innerHTML = this.vCity(b.dataset.t); this.cityView = b.dataset.t; this.rerenderCity = () => { this.$('sheet-b').innerHTML = this.vCity(this.cityView); }; return; }
    if (a === 'recruit-menu') { this.recruitDestination=''; this.panel = 'cityview'; this.$('sheet-tabs').innerHTML = ''; this.$('sheet-title').textContent = `Recruit · ${st.cities[b.dataset.t].name}`; this.cityView = b.dataset.t; this.rerenderCity = () => { this.$('sheet-b').innerHTML = this.vRecruit(this.cityView); }; this.rerenderCity(); this.$('sheet').classList.add('open'); this.applySnap(false); return; }
    if (a === 'wonder-menu') { this.panel = 'cityview'; this.$('sheet-tabs').innerHTML = ''; this.$('sheet-title').textContent = `Wonders · ${st.cities[b.dataset.t].name}`; this.cityView = b.dataset.t; this.rerenderCity = () => { this.$('sheet-b').innerHTML = this.vCityWonders(this.cityView); }; this.rerenderCity(); this.$('sheet').classList.add('open'); this.applySnap(false); return; }
    if (a === 'customize-banner') { this.openBannerCustomizer(); return; }
    if(a==='air-group-menu'){const c=st.cities[b.dataset.t],units=Object.fromEntries(Object.entries(c?.garrison||{}).filter(([u,n])=>UNIT_BY_ID[u]?.air&&n>0));if(Object.keys(units).length)this.order({type:'form_army',territoryId:b.dataset.t,units});return;}
    if (a === 'fleet-menu') { const g = st.cities[b.dataset.t].garrison; const ships = {}; let tot = 0; for (const [u, n] of Object.entries(g || {})) if (UNIT_BY_ID[u]?.naval && n > 0) { ships[u] = n; tot += n; } if (tot) this.order({ type: 'form_army', territoryId: b.dataset.t, units: ships }, `A fleet of ${tot} warships will put to sea from ${st.cities[b.dataset.t].name} at End Turn.`); return; }
    if (a === 'recruit-branch') { this.recruitBranch = b.dataset.b; this.rerenderCity?.(); return; }
    if (a === 'recruit-scope') { this.recruitScope = b.dataset.s; this.rerenderCity?.(); return; }
    if (a === 'battle-report') { this.showBattleReport(b.dataset.id); return; }
    if (a === 'peace-conf') { this.openPeaceConference(b.dataset.c); return; }
    if (a === 'covert-op') {
      const cid = b.dataset.c, opId = b.dataset.op;
      const res = this.s.commitImmediate(draft => executeCovertOp(draft, this.s.playerId, cid, opId, (ev) => { draft.newsLog ??= []; draft.newsLog.push({ turn: draft.turn, ...ev }); }));
      this.toast(res.ok ? res.summary : res.reason, !res.ok || !res.success);
      if (res.ok) this.refresh();
      return;
    }
    if (a === 'set-op-stance') {
      const aid = b.dataset.id, op = b.dataset.op;
      const res = this.s.commitImmediate(draft => {
        const ar = draft.armies?.[aid];
        if (!ar || ar.owner !== this.s.playerId) return { ok: false };
        ar.opStance = op;
        return { ok: true, name: ar.name };
      });
      if (res?.ok) { this.toast(`${res.name}: ${OP_STANCES[op]?.name || op} stance active.`); this.refresh(); }
      return;
    }
    if (a === 'timelapse') { this.openTimelapseModal(); return; }
    if (a === 'build-fw') {
      const tid = b.dataset.t, fwId = b.dataset.fw;
      const res = this.s.commitImmediate(draft => buildFieldWork(draft, this.s.playerId, tid, fwId));
      this.toast(res.ok ? res.summary : res.reason, !res.ok);
      if (res.ok) { this.playCue('triumph'); this.map.triggerEffect('build', tid); this.refresh(); }
      return;
    }
    if (a === 'art-barrage') {
      const aid = b.dataset.id, tid = b.dataset.t;
      this.bombard(aid, tid);
      return;
    }
        if (a === 'council-auto') {
      const sid = b.dataset.seat;
      const res = this.s.commitImmediate(draft => toggleCouncilAuto(draft, this.s.playerId, sid));
      this.toast(res.ok ? res.summary : res.reason, !res.ok);
      if (res.ok) { this.playCue('tap'); this.refresh(); }
      return;
    }
    if (a === 'rel-act') {
      const ract = b.dataset.ract;
      const payload = { stance: b.dataset.stance, targetId: b.dataset.target };
      const res = this.s.commitImmediate(draft => runReligiousAction(draft, this.s.playerId, ract, payload, (ev) => { draft.newsLog ??= []; draft.newsLog.push({ turn: draft.turn, ...ev }); }, { declareWar }));
      this.toast(res.ok ? res.summary : res.reason, !res.ok);
      if (res.ok) {
        if (ract === 'call_holy_war') {
          this.playCue('war'); this.shakeMap();
          const tc = st.civilizations?.[b.dataset.target];
          if (tc?.capitalId) this.map.triggerEffect('war', tc.capitalId);
          this.showCinematic({ video: null, art: 'src/assets/keyart/holy_war.webp', kicker: 'HOLY WAR PROCLAIMED', title: `${holyWarTitle(this.player().faith)} vs ${tc?.displayName || 'Rival'}`, body: res.summary });
        } else { this.playCue('triumph'); }
        this.refresh();
      }
      return;
    }
        if (a === 'gov-act') {
      const act = b.dataset.gact;
      const payload = { heirId: b.dataset.heir, candId: b.dataset.cand, directiveId: b.dataset.dir, plan: b.dataset.plan };
      const res = this.s.commitImmediate(draft => runGovernanceAction(draft, this.s.playerId, act, payload));
      this.toast(res.ok ? res.summary : res.reason, !res.ok);
      if (res.ok) { this.playCue('triumph'); this.refresh(); }
      return;
    }
    if (a === 'anti-piracy') {
      const res = this.s.commitImmediate(draft => enactAntiPiracyCharter(draft, this.s.playerId, (ev) => { draft.newsLog ??= []; draft.newsLog.push({ turn: draft.turn, ...ev }); }));
      this.toast(res.ok ? res.summary : res.reason, !res.ok);
      if (res.ok) this.refresh();
      return;
    }
    if (a === 'retire-campaign') { this.retireCampaign(); return; }
    if (a === 'retirement-report') { this.showRetirementFinale(st.retirementRecord); return; }
    if (a === 'event-art-view') {
      const eventId = b.dataset.eventId, event = EVENT_BY_ID[eventId] || (RETURN_EVENT_TITLES[eventId]?{title:RETURN_EVENT_TITLES[eventId],era:'future'}:null);
      const era = event?.era || st.calendar?.eraId || 'ancient';
      const src = eventStillSrc(eventId, era);
      this.modal('HISTORICAL EVENT', event?.title || 'Event artwork', `<img src="${src}" alt="Historical event artwork" onerror="this.onerror=null;this.src='${eraBannerArt(era)}'" style="display:block;width:100%;max-width:800px;aspect-ratio:16/9;object-fit:contain;margin:0 auto;border-radius:8px"><p class="note" style="text-align:center;margin-top:8px">Historical event illustration</p>`, [['CLOSE', null]]);
      return;
    }
    if (a === 'news-turn') { this.newsIssueTurn = Number(b.dataset.nt); this.renderSheet(); return; }
    if (a === 'talent-page') {
      this.talentPage = Number(b.dataset.page); this.talentPoolOpen = true;
      this.renderSheet();
      this.root.querySelector('#talent-pool')?.scrollIntoView({ block: 'nearest' });
      return;
    }
    if(a==='gp-position'){const pid=this.s.playerId,gpId=b.dataset.gp,role=b.dataset.role,g=st.greatPeople[gpId];if(!g?.alive||g.civId!==pid)return;let entries=[];if(role==='council'){entries=[...COUNCIL_SEATS,...governmentSeats(this.player().government)].filter(s=>isSeatUnlocked(st,pid,s)&&!councilOf(st,pid)[s.id]).map(s=>[s.id,councilSeatTitle(st,pid,s.id),{type:'assign_council',seatId:s.id,gpId}]);}else if(role==='general'){entries=Object.values(st.armies||{}).filter(a=>a.owner===pid&&!a.generalId).map(a=>[a.id,a.name,{type:'assign_gp',gpId,role,targetId:a.id}]);}else if(role==='governor'){entries=Object.values(st.territories||{}).filter(t=>t.owner===pid&&!t.governorId&&st.cities[t.id]&&!st.cities[t.id].ruins).map(t=>[t.id,st.cities[t.id].name,{type:'assign_gp',gpId,role,targetId:t.id}]);}else if(role==='clergy'){entries=Object.values(st.territories||{}).filter(t=>t.owner===pid&&st.cities[t.id]&&!st.cities[t.id].ruins&&(t.id===this.player().capitalId||!Object.values(st.greatPeople).some(x=>x.alive&&x.role==='clergy'&&x.assignment===t.id))).map(t=>[t.id,st.cities[t.id].name,{type:'assign_gp',gpId,role,targetId:t.id}]);}entries=entries.filter(x=>this.probe(x[2])===true);if(!entries.length){this.toast('No open eligible positions.',true);return;}this.chooserList('Appoint '+g.name,entries.map(([id,label])=>[id,label]),id=>{const entry=entries.find(x=>x[0]===id);if(entry)this.order(entry[2]);},true,'Search positions');return;}
    if(a==='council-seat'){this.pickLeader={kind:'council',id:b.dataset.seat,from:'realm',returnRealm:'council',appointmentOnly:true};this.tab.realm='people';this.openPanel('realm');return;}
    if (a === 'realm-sub') { const page={victory:'victory',chronicle:'history',ages:'era-map'}[b.dataset.sub];if(page){this.openPanel(page);return;}this.tab.realm = b.dataset.sub; this.renderSheet(); return; }
    if (a === 'open-engagement') { this.openEngagementModal(b.dataset.key); return; }
    if (a === 'open-siege-deck') { this.openSiegeDeck(b.dataset.t); return; }
    if (a === 'army-details') { this.onArmyTap(b.dataset.id); return; }
    if (a === 'army-dossier') { const ar=st.armies[b.dataset.id]; if(ar?.owner===this.s.playerId)this.openArmyDetailsModal(ar.id);return; }
    if(a==='roster-tab'){this.tab.army=b.dataset.tab;this.renderSheet();return;}
    if(a==='roster-recruit-menu'){this.recruitDestination=b.dataset.id;this.recruitScope='all';this.recruitBranch='all';this.recruitQuery='';this.cityView=b.dataset.t;this.panel='cityview';this.$('sheet-tabs').innerHTML='';this.$('sheet-title').textContent='Recruit · '+st.cities[this.cityView].name;this.rerenderCity=()=>{this.$('sheet-b').innerHTML=this.vRecruit(this.cityView);};this.rerenderCity();this.$('sheet').classList.add('open');this.applySnap(false);return;}
    if(a==='roster-train'){const sel=this.root.querySelector('#roster-train-unit'),qty=this.root.querySelector('#roster-train-qty');if(!sel?.value)return;this.order({type:'recruit',territoryId:b.dataset.t,unitId:sel.value,count:Number(qty?.value||1),toArmyId:b.dataset.id});return;}
    if(a==='choose-commander'){const ar=st.armies[b.dataset.id];if(!ar||ar.owner!==this.s.playerId)return;this.pickLeader={kind:'army',id:ar.id,from:this.panel,appointmentOnly:true};this.tab.realm='people';this.openPanel('realm');return;}
    if(a==='legacy-choose-commander'){const ar=st.armies[b.dataset.id];if(!ar||ar.owner!==this.s.playerId)return;const people=Object.values(st.greatPeople||{}).filter(g=>g.alive&&g.civId===this.s.playerId&&g.role==='none');const choices=people.map(g=>[g.name,()=>this.order({type:'assign_gp',gpId:g.id,role:'general',targetId:ar.id})]);if(ar.generalId)choices.unshift(['REMOVE COMMANDER',()=>this.modal('REMOVE COMMANDER?','','<p class="note">Return the commander to the reserve?</p>',[['CANCEL',null],['CONFIRM',()=>this.order({type:'assign_gp',gpId:ar.generalId,role:'none'})]])]);this.modal('SELECT COMMANDER','', '<p class="note">Choose a Great Person from your reserve.</p>',[...choices,['CANCEL',null]]);return;}
    if(a==='roster-general'){const sel=this.root.querySelector('#roster-general');if(sel?.value)this.order({type:'assign_gp',gpId:sel.value,role:'general',targetId:b.dataset.id});return;}
    if(a==='roster-junior'){const sel=this.root.querySelector('#roster-junior');if(!sel?.value)return;const res=this.s.commitImmediate(d=>assignJuniorCommander(d,this.s.playerId,b.dataset.id,sel.value));this.toast(res.ok?res.summary:res.reason,!res.ok);if(res.ok)this.refresh();return;}
    if (a === 'split-quick') { this.quickSplitArmy(b.dataset.id, b.dataset.mode); return; }
    if (a === 'split-modal') { this.openSplitArmyModal(b.dataset.id); return; }
    if (a === 'inline-addjr') { const res = this.s.commitImmediate(d => assignJuniorCommander(d, this.s.playerId, b.dataset.id, b.dataset.gp)); this.toast(res.ok ? res.summary : res.reason, !res.ok); if (res.ok) this.refresh(); return; }
    if (a === 'inline-rmjr') { this.modal('REMOVE OFFICER?','','<p class="note">The officer returns to the reserve.</p>',[['CANCEL',null],['REMOVE',()=>{const res=this.s.commitImmediate(d=>removeJuniorCommander(d,this.s.playerId,b.dataset.id,b.dataset.gp));this.toast(res.ok?res.summary:res.reason,!res.ok);if(res.ok)this.refresh();}]]);return; }
    if (a === 'resource-details') { this.openResourceDetails(b.dataset.res); return; }
    if (a === 'open-ledger') { this.openLedgerModal(b.dataset.ltab || 'resources'); return; }
    if (a === 'domain-report') {
      const domain=b.dataset.domain,pid=this.s.playerId;
      if(!['air','orbital'].includes(domain))return;
      const reports=(domain==='air'?st.airBattleReports:st.orbitalBattleReports)||[];
      const r=blueRedReport(reports.filter(r=>r.attackerId===pid||r.defenderId===pid).slice(-5).reverse()[Number(b.dataset.idx)],pid);   // the player always on the left, in blue
      if(!r)return;
      const motion=!this.prefs?.motion && !document.body.classList.contains('no-motion') && !globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
      this.setPlay(0);
      const names=[r.attackerId,r.defenderId].map(id=>esc(st.civilizations[id]?.displayName||id));
      const loss=domain==='air'?`Aircraft losses: ${r.attackerLost} / ${r.defenderLost} · Unmanned: ${r.attackerUnmannedLost||0} / ${r.defenderUnmannedLost||0}`:`Fleet losses: ${Math.round(r.attackerLossShare*100)}% / ${Math.round(r.defenderLossShare*100)}%`;
      this.playCue('battle',domain==='orbital'?'future':(r.attackerEra||r.defenderEra||this.player().eraId),{...r,domain});

      const modal=document.createElement('div');modal.className='modal hoe-battle-overlay';
      const reportEra=domain==='orbital'?'future':([r.attackerEra,r.defenderEra,st.civilizations[r.attackerId]?.eraId,st.civilizations[r.defenderId]?.eraId].filter(x=>ERA_BY_ID[x]).sort((x,y)=>ERA_BY_ID[y].index-ERA_BY_ID[x].index)[0]||'industrial');
      const reportShare=(r.attackerPower+r.defenderPower)>0?100*r.attackerPower/(r.attackerPower+r.defenderPower):50;
      const airborne=domain==='air',commandName=airborne?'AIR COMMAND':'ORBITAL COMMAND';
      const reportSide=(id,name,power,lost,side)=>'<aside class="deck-report-side '+side+'"><div class="deck-report-flag">'+(st.civilizations[id]?flagSvg(st.civilizations[id],'lg'):'')+'</div><h3>'+name+'</h3><small>COMBAT POWER</small><b>'+Math.round(power||0).toLocaleString()+'</b><small>'+ (airborne?'AIRCRAFT LOST':'FLEET LOSS SHARE')+'</small><b class="deck-loss">'+lost+'</b>'+(airborne?'<div class="deck-domain-stat"><small>Mission flown</small><b>'+esc(AIR_MISSIONS[id===r.attackerId?r.attackerMission:r.defenderMission]?.name||'Not recorded')+'</b><small>Wings lost · '+esc((id===r.attackerId?r.attackerLostWings:r.defenderLostWings)??'—')+'</small><small>Drones lost · '+esc((id===r.attackerId?r.attackerUnmannedLost:r.defenderUnmannedLost)??'—')+'</small></div>':'<div class="deck-domain-stat"><small>Fleet exchange</small><b>'+esc(r.winnerId===id?'Orbital advantage':r.winnerId?'Opposing advantage':'Contested orbit')+'</b></div>')+'</aside>';
      const doctrine=domain==='air'?AIR_MISSIONS:GALACTIC_DOCTRINES,known=st.research?.[pid]?.known||[],civ=st.civilizations[pid];
      const current=domain==='air'?(civ?.airMission||'superiority'):civ?.galacticDoctrine;
      const options=Object.entries(doctrine).map(([id,d])=>{const locked=domain==='air'?(!known.includes('aviation')||id==='bombing'&&!known.includes('strategic_bombing')&&!known.includes('total_war')):!known.includes('orbital_mechanics')||(st.resources?.[pid]?.influence||0)<(d.cost||0);return '<button class="act '+(id===current?'primary':'')+'" data-domain-order="'+esc(id)+'" '+(locked||id===current?'disabled':'')+'>'+esc(d.name)+(domain==='orbital'&&d.cost?' · '+d.cost+' Influence':'')+'</button>';}).join('');
      const phaseName=id=>COMBAT_PHASE_LABELS[id]||BATTLE_PHASES[id]?.name||String(id||'Engagement').replaceAll('_',' ');
      const phaseText=airborne?'Sortie complete':'Round '+(r.round??'—')+' · '+phaseName(r.phase);
      const phaseIds=airborne?(r.phases||[]):combatPhases('orbital');
      const phaseStrip='<div class="eng-phase-rail deck-sortie-phases" aria-label="Recorded combat phases">'+phaseIds.map((id,i)=>'<div class="eng-phase-step '+(airborne?'past':id===r.phase?'current':'')+'"><small>'+String(i+1).padStart(2,'0')+'</small><b>'+esc(phaseName(id))+'</b></div>').join('')+'</div>';
      const theaterName=airborne?'AIRSPACE CONTEST':'ORBITAL SUPREMACY';
      const theaterLocation=airborne?[r.territoryId,r.opposingBaseId].filter(Boolean).map(id=>placeName(st,id)).join(' / '):'Orbital theater';
      const lostA=domain==='air'?String(r.attackerLost??0):Math.round((r.attackerLossShare||0)*100)+'%';
      const lostD=domain==='air'?String(r.defenderLost??0):Math.round((r.defenderLossShare||0)*100)+'%';
      modal.innerHTML='<div class="card hoe-combat-deck deck-domain-report deck-sortie-command" data-era="'+esc(reportEra)+'" data-domain="'+domain+'"><header class="deck-header"><div class="deck-title"><h2>'+commandName+'</h2><div class="yr">Campaign turn '+esc(r.turn)+' · '+esc(phaseText)+'</div></div><button class="act sm" data-report-close>CLOSE</button></header>'+phaseStrip+'<main class="deck-main">'+reportSide(r.attackerId,names[0],r.attackerPower,lostA,'deck-blue')+'<section class="deck-report-field campaign-bc06" data-domain="'+domain+'"><div class="deck-theater-heading"><b>'+theaterName+'</b><small>'+esc(theaterLocation)+'</small></div><div class="deck-pressure"><span>'+Math.round(reportShare)+'%</span><div class="deck-tug"><i style="width:'+reportShare+'%"></i></div><span>'+Math.round(100-reportShare)+'%</span></div><div data-engage-overhead>'+renderDomainReportVisual(r,domain,false)+'</div></section>'+reportSide(r.defenderId,names[1],r.defenderPower,lostD,'deck-red')+'</main><footer class="deck-footer"><button class="act" data-report-replay '+(!motion?'disabled':'')+'>REPLAY</button><button class="act" data-report-orders>'+(domain==='air'?'AIR MISSIONS':'FLEET DOCTRINE')+'</button><button class="act primary" data-report-close>CLOSE</button></footer><section class="deck-drawer" hidden><header class="deck-drawer-head"><b>NEXT TURN ORDERS</b><button class="act" data-report-orders>CLOSE</button></header><div class="deck-drawer-body"><p class="note">'+esc(airborne?'Choose the mission for future sorties.':'Choose fleet doctrine for future orbital operations.')+' '+esc(loss)+'</p><p class="note">'+esc(airborne?'Aircraft return to base after a sortie.':r.nextPhase?'Next phase: '+phaseName(r.nextPhase):'Awaiting the next fleet exchange.')+'</p><div class="acts">'+options+'</div></div></section></div>';
      modal.addEventListener('click',event=>{const orders=event.target.closest('[data-report-orders]'),choice=event.target.closest('[data-domain-order]');if(orders){const drawer=modal.querySelector('.deck-drawer');drawer.hidden=!drawer.hidden;return;}if(choice&&!choice.disabled){const id=choice.dataset.domainOrder,res=this.s.commitImmediate(draft=>(domain==='air'?setAirMission:setGalacticDoctrine)(draft,pid,id));this.toast(res?.ok?(res.summary||'Mission set for future operations.'):res?.reason||'Order not accepted',!res?.ok);if(res?.ok){modal.remove();this.refresh();this.onSheetClick({target:b});}return;}if(event.target.closest('[data-report-close]'))modal.remove();if(event.target.closest('[data-report-replay]')&&motion){paintField({animate:true});this.playCue('battle',reportEra,{...r,domain});}});
      this.root.append(modal);
      const flown=airborne?[r.attackerMission,r.defenderMission].map(id=>AIR_MISSIONS[id]?.name||''):[r.attackerId,r.defenderId].map(id=>GALACTIC_DOCTRINES[st.civilizations[id]?.galacticDoctrine]?.name||'Fleet action');
      const paintField=mountBattleField(modal.querySelector('[data-engage-overhead]'),o=>renderDomainReportVisual(r,domain,o.animate??motion,{aspect:o.aspect,names:[r.attackerId,r.defenderId].map(id=>st.civilizations[id]?.displayName||id),labels:flown,view:'attacker',caption:airborne?'SORTIE COMPLETE':'ROUND '+(r.round??'—')}));
      paintField({animate:motion});

      return;
    }
    if (a === 'set-air-mission') {
      const mid = b.dataset.mission;
      const res = this.s.commitImmediate(draft => setAirMission(draft, this.s.playerId, mid));
      this.toast(res.ok ? `Air Wing Mission set to ${AIR_MISSIONS[mid]?.name}` : res.reason, !res.ok);
      if (res.ok) this.refresh();
      return;
    }
    if (a === 'set-ind-doc') {
      const did = b.dataset.doc;
      const res = this.s.commitImmediate(draft => setIndustrialDoctrine(draft, this.s.playerId, did));
      this.toast(res.ok ? `Military Doctrine adopted: ${INDUSTRIAL_DOCTRINES[did]?.name}` : res.reason, !res.ok);
      if (res.ok) this.refresh();
      return;
    }
    if (a === 'sell-resource') {
      const resId = b.dataset.res, qty = Number(b.dataset.qty || 5);
      const res = this.s.commitImmediate(draft => sellResource(draft, this.s.playerId, resId, qty, this.s.pending));
      this.toast(res.ok ? `Sold ${res.amount} ${resId} for ${res.proceeds} gold` : res.reason, !res.ok);
      if (res.ok) { this.playCue('coin'); this.refresh(); }
      return;
    }
    if (a === 'buy-materials') {
      const id = b.dataset.res, res = this.s.commitImmediate(d => buyMaterials(d, pid, id, 5, storeCap(d, pid) - (d.resources[pid][id] || 0)));
      this.toast(res.ok ? `Bought ${res.bought} ${id} for ${fmt(res.cost)} gold` : res.reason, !res.ok); if (res.ok) { this.playCue('coin'); this.refresh(); } return;
    }
    if (a === 'fuel-contracts') { this.s.commitImmediate(d => { const c = d.civilizations[this.s.playerId]; c.fuelContracts = !c.fuelContracts; return { ok: true }; }); this.renderSheet(); return; }
    if (a === 'buy-strategic') {
      const resId = b.dataset.res, qty = Number(b.dataset.qty || 5);
      const res = this.s.commitImmediate(draft => purchaseStrategic(draft, this.s.playerId, resId, qty, this.s.pending));
      this.toast(res.ok ? `Bought +${res.bought} ${resId} for ${res.cost} gold` : res.reason, !res.ok);
      if (res.ok) { this.playCue('coin'); this.refresh(); }
      return;
    }
    if (a === 'set-galactic-doc') {
      const did = b.dataset.doc;
      const res = this.s.commitImmediate(draft => setGalacticDoctrine(draft, this.s.playerId, did));
      this.toast(res.ok ? res.summary : res.reason, !res.ok);
      if (res.ok) this.refresh();
      return;
    }
    if (a === 'galactic-op') {
      const tid = b.dataset.t, opId = b.dataset.op;
      const res = this.s.commitImmediate(draft => executeGalacticOp(draft, this.s.playerId, tid, opId, item => pushNews(draft, { ...item, turn: draft.turn + 1 })));
      this.toast(res.ok ? res.summary : res.reason, !res.ok);
      if (res.ok) {
        this.playCue('orbital');
        if (!reducedMotion() && !this.prefs?.motion) this.shakeMap();
        this.refresh();
        this.map.triggerEffect(opId, tid);
        const scene = futureSceneHtml(opId, this.prefs, reducedMotion());
        if (scene) this.modal('ORBITAL THEATRE OPERATION', GALACTIC_OPS.find(o => o.id === opId)?.name || 'Operation', scene + '<p class="note">' + esc(res.summary) + '</p>', [['CONTINUE', null]]);
      }
      return;
    }
    if (a === 'upgrade-all-armies') {
      let n = 0;
      this.s.batch(() => { for (const ar of Object.values(st.armies)) {
        if (ar.owner !== this.s.playerId || isFleet(ar)!==(b.dataset.domain==='fleet')) continue;
        for (const u of Object.keys(ar.units || {})) {
          if (!upgradeTarget(st, this.s.playerId, u)) continue;
          const r = this.s.order({ type: 'upgrade_units', armyId: ar.id, unitId: u });
          if (r.accepted) n++;
        }
      }
      });
    this.toast(n ? `Queued ${n} regiment upgrades across your armies at End Turn.` : 'No eligible regiments can be upgraded with current gold/tech.', !n);
      if (n) this.refresh();
      return;
    }
    if (a === 'rearm-all-armies') {
      let n = 0;
      this.s.batch(() => { for (const ar of Object.values(st.armies)) {
        if (ar.owner !== this.s.playerId || isFleet(ar)) continue;
        const r = this.s.order({ type: 'rearm_army', armyId: ar.id });
        if (r.accepted) n++;
      }
      });
    this.toast(n ? `Queued weapons & armour upgrades for ${n} armies at End Turn.` : 'No armies in cities with higher-tier Smithy/Armorer/Foundry.', !n);
      if (n) this.refresh();
      return;
    }
    if (a === 'road-home') { this.roadHome(b.dataset.t); return; }
    if (a === 'rail-home') { this.roadHome(b.dataset.t, true); return; }
    if (a === 'front-act') { frontAction(this, b.dataset.act, b.dataset.id); return; }
    if (a === 'front-join') { joinFront(this, b.dataset.id, b.dataset.front); return; }
    if (a === 'front-leave') { leaveFront(this, b.dataset.id); return; }
    if (a === 'drone') { this.startStrike({ kind: 'drone', id: b.dataset.id, drone: b.dataset.m }); return; }
    if (a === 'build-missiles') { this.order({ type: 'build_missiles', kind: b.dataset.m }); this.renderSheet(); return; }
    if (a === 'missile') { this.startStrike({ kind: 'missile', id: b.dataset.t, missile: b.dataset.m, nuclear: !!b.dataset.n }); return; }
    if (a === 'bombard-pick') { this.startBombard(b.dataset.id); return; }
    if (a === 'front-commander') { this.chooseFrontOfficer(b.dataset.id); return; }
    if (a === 'new-front') { startFront(this, b.dataset.id || null); return; }
    if (a === 'wmd') { const tid = b.dataset.t; const nm = st.cities[tid]?.name ?? terr(tid).name; this.modal('LAUNCH THE STRIKE?', nm, `<p class="note">This cannot be undone. Most of the people of ${esc(nm)} will die. A nation whose own weapons bring the clock to midnight cannot win by surviving it. Every nation's opinion of you falls by ${-DOOM.strike.opinion}${st.doomsday?.treaties?.wmd ? ' (doubled: you break the treaty)' : ''}, the World Assembly will condemn you, and the Doomsday Clock moves toward midnight.</p>`, [['STAND DOWN', null], ['LAUNCH', () => this.order({ type: 'wmd_strike', territoryId: tid }, `The strike on ${nm} launches at End Turn.`)]]); return; }
    if (a === 'form-menu') {
      const g = st.cities[b.dataset.t].garrison;
      const { cap } = maxArmyUnits(st, this.s.playerId), supCap = maxSupportUnits(st, this.s.playerId);
      const keepFrac = Math.max(0, Math.min(0.75, (this.garrisonKeepPct || 0) / 100));
      const units = {}; let cRoom = cap, sRoom = supCap;
      for (const [u, n] of Object.entries(g)) {
        if (u === 'militia' || UNIT_BY_ID[u]?.naval || UNIT_BY_ID[u]?.air || n <= 0) continue;
        const avail = Math.max(0, n - Math.floor(n * keepFrac));
        if (avail <= 0) continue;
        if (isSupportUnit(u)) { if (sRoom > 0) { const take = Math.min(avail, sRoom); units[u] = take; sRoom -= take; } }
        else if (cRoom > 0) { const take = Math.min(avail, cRoom); units[u] = take; cRoom -= take; }
      }
      if (!Object.keys(units).length) { this.toast('Only militia here (or support units needing support tech) — recruit soldiers first.', true); return; }
      this.order({ type: 'form_army', territoryId: b.dataset.t, units }, `A new army will muster in ${st.cities[b.dataset.t].name} at End Turn.`);
      return;
    }
    if (a === 'army-view') { const ar=st.armies[b.dataset.id]; if(!ar)return; this.closeSheet(true); this.map.selectedArmy=ar.id;this.map.selected=ar.territoryId;this.map.animateTo(ar.territoryId,Math.max(3,Math.min(60,this.map.cam.z*1.2)));if(ar.owner===this.s.playerId)this.showMapCommand('army',ar.id);return; }
    if (a === 'goto') { this.map.animateTo(b.dataset.t, 6); if (document.documentElement.classList.contains('force-portrait') || (!document.documentElement.classList.contains('force-landscape') && matchMedia('(orientation: portrait)').matches)) this.closeSheet(true); return; }
    if (a === 'army') { const ar=st.armies[b.dataset.id];if(!ar)return;this.clearMapCommand();this.selArmy=ar.id;this.selTerr=ar.territoryId;this.tab.army='roster';this.openPanel('army');return; }
    if (a === 'target') { this.startTargeting(this.selArmy, b.dataset.stance, this.fate || 'occupy'); return; }
    if (a === 'nation') { this.selCiv = b.dataset.c; this.openPanel('diplomacy'); return; }
    if (a === 'back-dip') { this.selCiv = null; this.renderSheet(); return; }
    if (a === 'transform') { const n = TRANSFORMATION_BY_ID[b.dataset.n]; this.modal(`BECOME ${n.name.toUpperCase()}?`, `${this.player().displayName} → ${n.name}`, `<p class="note">${esc(n.text)}</p><p class="note">New bonuses: ${fx(n.effects)}. Your previous nation's bonuses are replaced; your people's bonuses remain. Costs ✶${n.cost.influence}. Takes effect at End Turn.</p>`, [['NOT YET', null], ['TRANSFORM', () => this.order({ type: 'transform', nodeId: n.id }, `${n.name} will be proclaimed at End Turn.`)]]); return; }
    if (a === 'rename') { const cur = b.dataset.kind === 'civ' ? this.player().displayName : b.dataset.kind === 'city' ? st.cities[b.dataset.id].name : b.dataset.kind === 'gp' ? st.greatPeople[b.dataset.id]?.name : b.dataset.kind === 'front' ? st.fronts?.[b.dataset.id]?.name : b.dataset.kind === 'org' ? st.organisations?.[b.dataset.id]?.name : st.armies[b.dataset.id]?.name; this.askName(cur || '', (name) => this.order({ type: 'rename', kind: b.dataset.kind, id: b.dataset.id, name: name.slice(0, 32) }, 'Renamed.')); return; }
    if (a === 'gov-pick') {
      const gpId = b.dataset.gp;
      const owned = Object.values(st.territories).filter(t => t.owner === this.s.playerId).sort((x, y) => y.pop - x.pop);
      const items = owned.map(t => [t.id, st.cities[t.id]?.name || terr(t.id)?.name || t.id]);
      this.chooserList('Govern which territory?', items, targetId => this.order({ type: 'assign_gp', gpId, role: 'governor', targetId }, 'Governor appointed at End Turn.'), true);
      return;
    }
  }
  /** Queue a road on every territory of yours between here and the capital that lacks one. */
  roadHome(tid, rail = false) {
    const st = this.st, pid = this.s.playerId, cap = this.player().capitalId;
    const prev = new Map([[tid, null]]); const q = [tid]; let found = false;
    while (q.length && !found) { const x = q.shift(); for (const n of terr(x).adj) { if (prev.has(n) || st.territories[n].owner !== pid) continue; prev.set(n, x); if (n === cap) { found = true; break; } q.push(n); } }
    if (!found) { this.toast('No route through your own land to the capital.', true); return; }
    const path = []; let c = cap; while (c) { path.push(c); c = prev.get(c); }
    let n = 0, fail = null;
    if (rail) { let n = 0, fail = null; for (const t of path) { if (st.territories[t].roads >= 2 || (st.production[t]?.queue ?? []).some(x => x.kind === 'rail') || this.s.pending.some(o => o.type === 'build_rail' && o.territoryId === t)) continue; const r = this.s.order(st.territories[t].roads === 1 ? { type: 'build_rail', territoryId: t } : { type: 'build_road', territoryId: t }); if (r.accepted) n++; else { fail = r.reason; break; } } this.toast(n ? `${n} rail and road works ordered toward the capital.${fail ? ' Stopped: ' + fail : ''}` : (fail || 'The railway to the capital is complete.'), !n); return; }
    for (const t of path) { if (st.territories[t].roads > 0 || (st.production[t]?.queue ?? []).some(x => x.kind === 'road') || this.s.pending.some(o => o.type === 'build_road' && o.territoryId === t)) continue; const r = this.s.order({ type: 'build_road', territoryId: t }); if (r.accepted) n++; else { fail = r.reason; break; } }
    this.toast(n ? `${n} road${n > 1 ? 's' : ''} ordered toward the capital.${fail ? ' Stopped: ' + fail : ''}` : (fail || 'The road to the capital is already built.'), !n);
  }
  askName(current, fn) {
    const m = document.createElement('div'); m.className = 'modal';
    m.innerHTML = `<div class="card"><h2>RENAME</h2><div class="field" style="margin:10px 0"><input type="text" maxlength="32" value="${esc(current)}" style="width:100%;min-height:44px;font-size:16px;padding:8px;background:#030714;color:var(--ink);border:1px solid var(--gold-400)"></div><div class="acts" style="justify-content:center"><button class="act" data-r="0">CANCEL</button><button class="act primary" data-r="1">RENAME</button></div></div>`;
    const input = m.querySelector('input');
    const done = (ok) => { const v = input.value.trim(); m.remove(); if (ok && v && v !== current) fn(v); };
    m.addEventListener('click', e => { const b = e.target.closest('[data-r]'); if (b) done(b.dataset.r === '1'); });
    input.addEventListener('keydown', e => { if (e.key === 'Enter') done(true); if (e.key === 'Escape') done(false); });
    this.root.append(m); setTimeout(() => input.select(), 30);
  }
  chooserList(title, items, fn, searchable = false, searchLabel = 'Search territories') {
    this.root.querySelector('.chooser')?.remove();
    const c = document.createElement('div');
    c.className = 'chooser centered-chooser';
    c.innerHTML = `<div class="hdr">${esc(title)}</div>` +
      (searchable ? `<input type="search" aria-label="${esc(searchLabel)}" placeholder="${esc(searchLabel)}">` : '') +
      '<div class="chooser-options"></div><button data-id="">Cancel</button>';
    const options = c.querySelector('.chooser-options');
    const render = (query = '') => {
      const matches = items.filter(([, label]) => String(label).toLowerCase().includes(query));
      options.innerHTML = matches.map(([id, label]) => `<button data-id="${esc(id)}">${esc(label)}</button>`).join('') || '<p class="note">No matching options.</p>';
    };
    render();
    c.querySelector('input')?.addEventListener('input', e => render(e.target.value.trim().toLowerCase()));
    c.addEventListener('click', e => {
      const button = e.target.closest('[data-id]');
      if (!button) return;
      c.remove();
      if (button.dataset.id) fn(button.dataset.id);
    });
    this.root.append(c);
  }
  onSheetChange(e) {
    const t = e.target;
    if(t.matches('[data-rec-qty]')){this.updateRecruitQuantity(t);return;}
    if (t.matches('[data-treasury-rate]')) {
      this.order({ type: 'set_tax', kind: t.dataset.treasuryRate, rate: Number(t.value) });
      this.renderSheet();
      return;
    }
    if (t.matches('[data-programme]')) { this.order({ type: 'set_programme', programmeId: t.dataset.programme, level: Number(t.value) }); this.renderSheet(); return; }
    if (t.matches('[data-policy-category]')) { this.tab[t.dataset.policyCategory + 'Category'] = t.value; this.renderSheet(); return; }
    if (t.matches('[data-pr]')) { const tid = t.dataset.t; const cur = { ...(this.st.territories[tid].priorities || this.player().automationDefaults) }; cur[t.dataset.pr] = Number(t.value); for (const p of this.s.pending) if (p.type === 'set_automation' && p.territoryId === tid) this.s.cancel(p.orderId); this.order({ type: 'set_automation', territoryId: tid, enabled: this.st.territories[tid].automation===true, priorities: cur }); }
    if (t.matches('[data-fate]')) this.fate = t.value;
  }
  // keep sub-views fresh after order changes
  get panelIsCity() { return this.panel === 'cityview'; }

  /* ---------- in-game menu ---------- */
  /** A row in an army's panel: who commands it. */
  autoRow(kind, id) {
    const S = autoState(this, kind, id);
    return `<div class="row">${autoBox(this, kind, id)}<div class="main"><b>AUTOMATIC COMMAND${S.on ? ' <span class="pill ally">ON</span>' : ''}${S.pending ? ' <span class="pill queued">END TURN</span>' : ''}</b><span>${S.on ? (S.leader?.alive ? `${esc(S.leader.name)} commands this formation.` : 'Automation enabled; assign a commander to activate it.') : 'You give every order.'}</span></div></div>`;
  }
  /** Tick box pressed. Ticked → take control back; unticked → go to Great People to choose the leader. */
  toggleAuto(kind, id) {
    const S = autoState(this, kind, id), st = this.st;
    if(kind==='army'){if(st.armies[id]?.owner!==this.s.playerId)return;this.order({type:'set_army_auto',armyId:id,enabled:!S.on});return;}
    const type = kind === 'terr' ? 'set_automation' : 'set_army_auto', key = kind === 'terr' ? 'territoryId' : 'armyId';
    if (S.pending) { for (const p of this.pendingFor(x => (x.type === type && x[key] === id) || (x.type === 'assign_gp' && x.targetId === id && x.role === (kind === 'terr' ? 'governor' : 'general')))) this.s.cancel(p.orderId); this.toast('Automation cancelled.'); this.rerender(); return; }
    if (!S.on && S.leader?.alive) { this.order({type,[key]:id,enabled:true});this.rerender();return; }
    if (S.on) { this.order({ type, [key]: id, enabled: false }, `${kind === 'terr' ? (st.cities[id]?.name ?? 'The territory') : st.armies[id].name} returns to your hand at End Turn.`); this.rerender(); return; }
    this.pickLeader = { kind, id, from: this.panel }; this.tab.realm = 'people'; this.openPanel('realm');
  }
  endPick() { const P = this.pickLeader, from = P?.from; this.pickLeader = null; if (from === 'cityview') { this.panel='cityview';this.selTerr=P.id;this.cityView=P.id;this.$('sheet-tabs').innerHTML='';this.$('sheet-title').textContent=P.returnTitle||this.st.cities[P.id]?.name||'City';this.rerenderCity?.();this.renderHud(); } else if (from && from !== 'realm') this.openPanel(from); else {this.tab.realm=P?.returnRealm||'people';this.renderSheet();this.renderHud();} }
  rerender() { if (this.panel === 'cityview') this.rerenderCity?.(); else if (this.panel) this.renderSheet(); }
  pickName() { const P = this.pickLeader, st = this.st; return P.kind==='council'?councilSeatTitle(st,this.s.playerId,P.id):P.kind === 'terr' ? (st.cities[P.id]?.name ?? terr(P.id).name) : st.armies[P.id]?.name; }
  /** Great People page in "choose a leader" mode. */
  vPickLeader(gps) {
    const P=this.pickLeader,st=this.st,pid=this.s.playerId;
    const role=P.kind==='terr'?'governor':P.kind==='council'?'council':'general';
    const current=role==='governor'?st.territories[P.id]?.governorId:role==='council'?councilOf(st,pid)[P.id]:st.armies[P.id]?.generalId;
    const orderFor=g=>role==='council'?{type:'assign_council',seatId:P.id,gpId:g.id}:{type:'assign_gp',gpId:g.id,role,targetId:P.id};
    let h='<div class="pick"><b>APPOINT '+esc(this.pickName()||role)+'</b><button class="act" data-a="pick-cancel">CANCEL</button>'+(current?'<button class="act" data-a="pick-relieve">RELIEVE</button>':'')+'</div>';
    const eligible=gps.filter(g=>g.role==='none'||g.id===current);
    if(!eligible.length)return h+'<p class="note">No eligible Great People in reserve.</p><div class="acts"><button class="act primary" data-a="order" data-o=\''+JSON.stringify({type:'seek_great_person'})+'\'>SEEK A GREAT PERSON</button></div>';
    return h+eligible.map(g=>{const T=TRAIT_BY_ID[g.trait]||{},v=this.probe(orderFor(g));return '<div class="row gp-row phase102-picker"><div class="gp-frame"><img src="'+portraitArt(g,this.player())+'" alt="" loading="lazy"></div><div class="main"><b>'+esc(g.name)+'</b><span>'+esc(T.name||g.trait||'')+'</span>'+(role==='general'?personRankDisplay(g,this.player(),militaryBranch(st.armies[P.id],UNIT_BY_ID),'commander'):'')+attributeCards(g,role==='general'?'military':role==='governor'?'statecraft':seatAttribute([...COUNCIL_SEATS,...governmentSeats(this.player().government)].find(s=>s.id===P.id)))+'</div>'+(g.id===current?'<span class="pill">CURRENT</span>':'<button class="act primary" data-a="pick-leader" data-gp="'+esc(g.id)+'" '+(v===true?'':'disabled')+'>APPOINT</button>')+'</div>';}).join('');
  }
  applyAccess() {
    const sz = this.prefs.textSize || 0; document.documentElement.classList.toggle('text-lg', sz === 1); document.documentElement.classList.toggle('text-xl', sz === 2);
    document.body.classList.toggle('no-motion', !!this.prefs.motion); if (this.map) { this.map.accessibleColors = !!this.prefs.accessibleColors; this.map.dirty = true; } this.map?.setFxMode?.(this.prefs.mapFx === false || this.prefs.motion ? 'minimal' : 'full'); this.prefs.save?.();
  }
  vAmbitions() {
    const list=ambitionState(this.st,this.s.playerId), founding=list.filter(a=>a.id.startsWith('found_')), development=list.filter(a=>!a.id.startsWith('found_')&&!a.seat), council=list.filter(a=>a.seat);
    const render=a=>'<article class="phase102-mission"><img class="phase102-mission-emblem" src="'+phase102Emblem(a.done?'reward':'mission',this.player().eraId)+'" alt=""><div class="main"><b>'+esc(a.name)+'</b><span>'+ (a.seat?'Council · '+esc(a.seat)+' · ':'')+esc(a.hint)+'</span><div class="bar"><i style="width:'+Math.min(100,Math.round(100*a.have/a.need))+'%"></i></div><small>'+fmt(a.have)+' / '+fmt(a.need)+' · Reward: '+esc(plainCostText(a.reward))+(a.greatPersonReward?' + Great Person (or 10 influence if unavailable)':'')+'</small></div>'+(a.claimed?'<span class="pill">CLAIMED</span>':a.done?'<button class="act primary" data-a="claim-mission" data-id="'+esc(a.id)+'">CLAIM</button>':a.id==='roots'?'<button class="act" data-a="good-sites">SHOW SITES</button>':'')+'</article>';
    const established=founding.every(a=>a.done||a.claimed)||this.st.turn>=15;
    return this.campaignPageHtml('missions','<p class="note">Optional objectives. Complete them and collect rewards once.</p><div class="sec">FOUNDING THE NATION</div>'+founding.map(render).join('')+'<div class="sec">DEVELOPMENT MISSIONS</div>'+(established?development.map(render).join('')+'<div class="sec">COUNCIL PROPOSALS</div>'+(council.map(render).join('')||'<p class="note">Appoint councillors to receive proposals.</p>'):'<p class="note">Complete your founding objectives to open development missions.</p>'));
  }
  historyRows(events) {
    return events.slice().reverse().map(n => `<div class="item"><span class="t">TURN ${n.turn}</span><p>${esc(n.text)}</p></div>`).join('');
  }
  vChronicle() {
    const st = this.st, pid = this.s.playerId, L = legacyOf(st, pid);
    const history = campaignHistoryOf(st, pid);
    const groups = new Map();
    for (const n of history.events) { const group = Math.floor((n.turn || 0) / 25); if (!groups.has(group)) groups.set(group, []); groups.get(group).push(n); }
    this.historyGroups = groups;
    const timeline = [...groups.entries()].reverse().map(([g, events], i) => `<details class="tbr" data-history-group="${g}" ${i === 0 ? 'open' : ''}><summary><b>TURNS ${g * 25}–${g * 25 + 24}</b><small>${events.length} events</small></summary><div class="paper ${esc(st.calendar.eraId)}">${i === 0 ? this.historyRows(events) : ''}</div></details>`).join('') || '<p class="note">Your chronicle begins with your first great deeds.</p>';
    const careers = history.people.slice().reverse().map(g => `<div class="row"><div class="main"><b>${esc(g.name)}${g.historical ? ' ★' : ''}</b><span>${esc(TRAIT_BY_ID[g.trait]?.name || g.trait || 'Great Person')} · ${g.tier ? 'Career tier ' + g.tier + ' · ' : ''}${esc(g.role || 'Retired')}${g.served != null ? ' · ' + g.served + ' turns of service' : ''}${g.wins ? ' · ' + g.wins + ' victories' : ''}</span><small>Remembered from turn ${g.recordedTurn}</small></div></div>`).join('') || '<p class="note">Distinguished careers will be remembered here after service ends.</p>';
    return `<div class="sec">LEGACY</div><dl class="kv"><dt>TERRITORIES</dt><dd>${L.territories}</dd><dt>CITIES</dt><dd>${L.cities}</dd><dt>KNOWLEDGE</dt><dd>${L.techs} technologies</dd><dt>PEOPLE</dt><dd>${fmt(L.pop)}k</dd><dt>LEGACY</dt><dd><b>${fmt(L.score)}</b></dd></dl><p class="note">${esc(yearLabel(st.calendar))} · turn ${st.turn}. Your civilization's story is preserved across eras.</p><div class="sec">NATIONAL TIMELINE · ${history.events.length} EVENTS</div>${timeline}<div class="sec">DISTINGUISHED CAREERS · ${history.people.length}</div>${careers}`;
  }
  /** Empire Handbook: every topic, searchable; opens at the topic for the screen you were on. */
  handbook(topic) {
    document.querySelector('.modal.hb')?.remove();
    const m = document.createElement('div'); m.className = 'modal hb phase102-full-modal';
    m.innerHTML = `<div class="card"><h2>HOW TO PLAY</h2><div class="phase102-hero"><img src="${phase102Banner('handbook',this.player().eraId)}" alt=""><span>Build · Govern · Command · Advance</span></div><input type="search" class="hb-q" placeholder="Search: influence, roads, war…" aria-label="Search the handbook"><div class="hb-list">${HANDBOOK.map(h => `<details data-id="${h.id}" ${h.id === topic ? 'open' : ''}><summary>${esc(h.title)}</summary><p>${esc(h.text)}</p></details>`).join('')}</div><div class="acts" style="justify-content:center"><button class="act primary" data-x="close">CLOSE</button></div></div>`;
    m.addEventListener('click', e => { if (e.target.closest('[data-x]')) m.remove(); });
    m.querySelector('.hb-q').addEventListener('input', e => { const q = e.target.value.trim().toLowerCase(); for (const d of m.querySelectorAll('details')) { const h = HANDBOOK_BY_ID[d.dataset.id]; d.hidden = !!q && !(`${h.title} ${h.text}`.toLowerCase().includes(q)); } });
    this.root.append(m); m.querySelector('details[open]')?.scrollIntoView({ block: 'center' });
  }
  /** First-turn coach marks: a ring around one part of the screen at a time, once per player (until Handbook says otherwise). */
  maybeCoach(force) {
    if (!force && this.storage?.getItem('hoe_coach_done')) return;
    let i = 0; const root = this.root;
    const ov = document.createElement('div'); ov.className = 'coach'; root.append(ov);
    const show = () => {
      const c = COACH[i]; const el = root.querySelector(c.sel); const r = root.getBoundingClientRect(), b = el ? el.getBoundingClientRect() : { left: r.left, top: r.top, width: r.width, height: r.height };
      const full = c.sel === '#map-host';
      ov.innerHTML = `<div class="ring" style="${full ? 'display:none' : `left:${b.left - r.left - 6}px;top:${b.top - r.top - 6}px;width:${b.width + 12}px;height:${b.height + 12}px`}"></div><div class="tip ${b.top - r.top > r.height / 2 ? 'up' : 'down'}"><h4>${esc(c.title)}</h4><p>${esc(c.text)}</p><div class="acts"><button class="act" data-k="skip">SKIP</button><button class="act primary" data-k="next">${i === COACH.length - 1 ? 'GOT IT' : `NEXT ${i + 1}/${COACH.length}`}</button></div></div>`;
    };
    const finish = () => { ov.remove(); try { this.storage?.setItem('hoe_coach_done', '1'); } catch { } };
    ov.addEventListener('click', e => { const k = e.target.closest('[data-k]')?.dataset.k; if (!k) return; if (k === 'skip' || ++i >= COACH.length) finish(); else show(); });
    show();
  }
  /** Expansion sites: the best few settleable neighbours glow with stars for a short while. */
  showGoodSites() {
    const st = this.st, pid = this.s.playerId, ok = [];
    for (const t of Object.values(st.territories)) { if (t.owner) continue; const mt = terr(t.id); if (this.probe({ type: 'settle', territoryId: t.id }) === true) ok.push([t.id, mt.fertility * (t.pop || 1) * (mt.coastal ? 1.15 : 1) * (LANDMARK_BY_TID.has(t.id) ? 1.5 : 1)]); }
    ok.sort((a, b) => b[1] - a[1]); const top = ok.slice(0, 4).map(x => x[0]);
    if (!top.length) { this.toast('No open land beside you right now.'); return; }
    this.map.good = new Set(top); this.map.dirty = true; this.map.fitTo([...top, ...Object.values(st.territories).filter(t => t.owner === pid).map(t => t.id)]);
    this.toast('Gold stars mark the best land to settle next.'); clearTimeout(this.goodT); this.goodT = setTimeout(() => { this.map.good = null; this.map.dirty = true; }, 12000);
  }
  /** Quiet note when an ambition is fulfilled. */
  checkAmbitions() {
    const done = new Set(ambitionState(this.st, this.s.playerId).filter(a => a.done).map(a => a.id));
    if (this.ambDone) for (const a of AMBITIONS) if (done.has(a.id) && !this.ambDone.has(a.id)) this.toast(`Ambition fulfilled: ${a.name}.`);
    this.ambDone = done;
  }
  /** Era music: the peace playlist of the player's era, or its war playlist while a nation is at war with us
   *  or a hostile force stands on our land. */
  syncMusic() {
    const st = this.st, pid = this.s.playerId, me = st.civilizations[pid]; if (!me) return;
    let war = false;
    for (const [k, r] of Object.entries(st.diplomacy)) { if (r.status !== 'war') continue; const [a, b] = k.split('|'); const o = a === pid ? b : b === pid ? a : null; if (o && st.civilizations[o]?.alive && !st.civilizations[o].isTribe) { war = true; break; } }
    if (!war) war = Object.values(st.armies).some(a => a.owner !== pid && st.territories[a.territoryId]?.owner === pid && st.diplomacy[[pid, a.owner].sort().join('|')]?.status === 'war');
    eraMusic(me.eraId, war);
  }
  musicWord() { const v = this.prefs.musicVol ?? 25; return !this.prefs.music || !v ? 'OFF' : v <= 25 ? 'SOFT' : v <= 50 ? 'MEDIUM' : 'FULL'; }
  vCityWonders(tid, inline = false) {
    const st = this.st, pid = this.s.playerId, W = wondersOf(st);
    const city = st.cities[tid];
    if (st.settings?.wondersEnabled === false) return (inline?'':cityTabs(tid, 'wonders')) + '<p class="note">World Wonders are turned off in this campaign’s options.</p>';
    const here = wonderAtTerritory(st, tid);
    let h = (inline?'':cityTabs(tid, 'wonders')) + `<p class="note">World Wonders are unique across the entire world and appear directly on the map. Your builders raise ${wonderCrews(this.player()) === 1 ? 'one at a time (two from the Industrial Era)' : 'two at a time'}. If another nation finishes first, you recover 50% of your invested gold and stone.</p>`;
    if (here && here.wonder) {
      h += `<div class="row"><div class="main"><b>${here.wonder.glyph} ${esc(here.wonder.name.toUpperCase())} <span class="pill ${here.status === 'built' ? 'ally' : 'queued'}">${here.status === 'built' ? 'BUILT HERE' : `${here.record.turnsLeft} TURNS LEFT`}</span></b><span>${esc(here.wonder.text)}</span>${(here.status !== 'built' && wonderOvertimeHtml(st, pid, here.wonder.id, this.optionCtx())) || '</div>'}</div>`;
    }
    const list = WONDERS.filter(w=>((ERA_BY_ID[w.era]?.index??99)<=(ERA_BY_ID[this.player().eraId]?.index??0)&&(!w.requires||knows(st,pid,w.requires)))||W.built[w.id]?.territoryId===tid||(W.inProgress[w.id]||[]).some(x=>x.territoryId===tid)).map(w => ({ w, built: W.built[w.id], racing: W.inProgress[w.id] || [], v: validateWonderOrder(st, pid, tid, w.id, this.s.pending) }))
      .sort((a, b) => (b.v === true) - (a.v === true) || !!a.built - !!b.built);
    h += `<div class="cards">` + list.map(({ w, built, racing, v }) => {
      const reqs = [w.requires && TECH_BY_ID[w.requires]?.name, w.coastal ? 'Coastal' : null, w.terrains ? w.terrains.join('/') : null, w.building ? BUILDING_BY_ID[w.building]?.name : null].filter(Boolean).join(' · ');
      const status = built ? `Built by ${st.civilizations[built.owner]?.displayName ?? 'another nation'}` : racing.length ? `${racing.length} nation${racing.length > 1 ? 's' : ''} building` : '';
      return `<button class="card art-card bldg-card ${v === true ? '' : 'off'}" data-a="order" data-o='${JSON.stringify({ type: 'build_wonder', territoryId: tid, wonderId: w.id })}' ${v !== true ? 'disabled' : ''}><div class="card-art"><img onerror="this.style.display='none'" src="${wonderArt(w)}" alt="" loading="lazy"><span class="art-ic">${w.glyph}</span>${built ? '<span class="art-badge">BUILT</span>' : ''}</div><div class="card-body"><b>${esc(w.name)}</b><span>${esc(w.text)}</span><small>${costText(w.cost)} · ${w.turns}t · ${esc(reqs)}</small>${status ? `<small class="cost">${esc(status)}</small>` : ''}${v !== true ? `<small class="why">${esc(v)}</small>` : ''}</div></button>`;
    }).join('') + `</div>`;
    return h;
  }

  /** Shared approval/permission view. All orders still pass normal session validation and end-turn execution. */
  showAutomationRequest(id, onDone = null) {
    const pid = this.s.playerId;
    const request = automationRequests(this.st,pid).find(x=>x.id===id);
    if (!request) { this.toast('Request has expired.'); onDone?.(); return; }
    const order = request.payload;
    const directFieldWork = order.type === 'build_field_work';
    const directMission=order.type==='religious_mission';
    const directGovernance=order.type==='governance_action';
    const missionSourceActive=(state,p)=>isCouncilAuto(state,pid,request.sourceSeat)&&state.civilizations?.[pid]?.faith===p.faith&&!!state.territories?.[p.targetId]&&(p.targetOwner==null||state.territories[p.targetId].owner===p.targetOwner)&&(p.foreign?state.territories[p.targetId].owner!==pid:state.territories[p.targetId].owner===pid);
    const fieldSourceActive = (state,payload) => {
      const army=state.armies?.[payload.armyId],tile=state.territories?.[payload.territoryId];
      return !!army && army.owner===pid && army.territoryId===payload.territoryId && army.auto && !!state.greatPeople?.[army.generalId]?.alive && !isFleet(army) && tile?.owner===pid && (!army.order||['defend','hold'].includes(army.order.stance)) && (terr(payload.territoryId)?.adj||[]).some(n=>state.territories?.[n]?.owner && atWar(state,pid,state.territories[n].owner)) && (tile.fieldWorks?.[payload.workId]||0)===payload.level;
    };
    const sourceActive = req => directFieldWork ? fieldSourceActive(this.st,req.payload) : directMission ? missionSourceActive(this.st,req.payload) : (!req.sourceSeat||isCouncilAuto(this.st,pid,req.sourceSeat)) && (!req.sourceTerritory || (this.st.territories[req.sourceTerritory]?.owner===pid && autoState(this,'terr',req.sourceTerritory).on));
    const quote = payload => directGovernance?quoteGovernanceAutomation(this.st,pid,payload.action,payload.system):directMission?quoteReligiousMission(this.st,pid,payload.targetId):quoteFieldWork(this.st,pid,payload.territoryId,payload.workId);
    const checkOrder = payload => (directFieldWork||directMission||directGovernance) ? (quote(payload).ok || quote(payload).reason) : this.probe(payload);
    const currentCost = payload => (directFieldWork||directMission||directGovernance) ? quote(payload).cost : orderCost(this.st,{...payload,civId:pid});
    const legal = sourceActive(request) ? checkOrder(order) : 'The requesting official or assignment is no longer active.';
    const target = this.st.civilizations?.[order.targetCivId]?.displayName || this.st.cities?.[order.territoryId||order.targetId]?.name || (directMission?terr(order.targetId)?.name:'') || this.st.armies?.[order.armyId]?.name || SPACE_BODY_BY_ID[order.bodyId]?.name || '';
    const action = String(order.action || order.decisionId || order.opId || order.type).replace(/_/g,' ');
    const cost = legal===true ? currentCost(order) : request.cost;
    const detail = '<p class="note">Your '+esc(request.sourceSeat || (directFieldWork?'commander':request.sourceTerritory?'governor':'official'))+' requests: <b>'+esc(action)+'</b>'+ (target?' · '+esc(target):'')+'.</p><p class="note">Current cost: '+esc(costText(cost)||'None')+'</p>'+(directGovernance&&legal===true?'<p class="note">'+esc(quote(order).summary||'')+'</p>':'');
    let dialog;
    const decline = () => { const res=this.s.commitImmediate(d=>resolveAutomationRequest(d,pid,id,false)); if(!res.ok)this.toast(res.reason||'Request expired.',true); onDone?.(); };
    const accept = () => {
      const fresh=automationRequests(this.st,pid).find(x=>x.id===id);
      if (!fresh || !sourceActive(fresh)) {this.toast('Request is no longer active.',true);onDone?.();return;}
      const check=checkOrder(fresh.payload);
      if(check!==true){this.toast(String(check),true);onDone?.();return;}
      const updatedCost=currentCost(fresh.payload);
      if(JSON.stringify(Object.entries(updatedCost).sort())!==JSON.stringify(Object.entries(cost).sort())){this.toast('The cost has changed. Review the request again.',true);this.showAutomationRequest(id,onDone);return;}
      const remember=!!dialog.querySelector('[data-auto-remember]')?.checked;
      if(directGovernance){
        const result=this.s.commitImmediate(d=>{
          const p=fresh.payload;
          if(!isCouncilAuto(d,pid,request.sourceSeat))return {ok:false,reason:'The requesting steward is no longer active.'};
          const q=quoteGovernanceAutomation(d,pid,p.action,p.system);
          if(!q.ok)return q;
          if(JSON.stringify(Object.entries(q.cost).sort())!==JSON.stringify(Object.entries(cost).sort()))return {ok:false,reason:'The cost changed. Review again.'};
          const accepted=resolveAutomationRequest(d,pid,id,true,remember);if(!accepted.ok)return accepted;
          const outcome=runGovernanceAction(d,pid,p.action);
          if(outcome.ok){d.newsLog??=[];d.newsLog.push({turn:d.turn,kind:'politics',text:outcome.summary,civIds:[pid],importance:1});}
          return outcome;
        });
        this.toast(result.ok?result.summary:result.reason||'Political action failed.',!result.ok);onDone?.();return;
      }
      if(directMission){
        const result=this.s.commitImmediate(d=>{
          const p=fresh.payload;
          if(!missionSourceActive(d,p))return {ok:false,reason:'The requesting official, faith or target changed.'};
          const q=quoteReligiousMission(d,pid,p.targetId);if(!q.ok)return q;
          if(JSON.stringify(Object.entries(q.cost).sort())!==JSON.stringify(Object.entries(cost).sort()))return {ok:false,reason:'The cost changed. Review again.'};
          const accepted=resolveAutomationRequest(d,pid,id,true,remember);if(!accepted.ok)return accepted;
          const result=runReligiousAction(d,pid,'send_mission',{targetId:p.targetId});
          if(result.ok){d.newsLog??=[];d.newsLog.push({turn:d.turn,kind:'faith',text:result.summary,civIds:[pid],territoryId:p.targetId,importance:1});}
          return result;
        });
        this.toast(result.ok?result.summary:result.reason||'Mission failed.',!result.ok);onDone?.();return;
      }
      if(directFieldWork){
        const result=this.s.commitImmediate(d=>{
          const p=fresh.payload;
          if(!fieldSourceActive(d,p))return {ok:false,reason:'The requesting army or assignment changed.'};
          const q=quoteFieldWork(d,pid,p.territoryId,p.workId);
          if(!q.ok)return q;
          if(JSON.stringify(Object.entries(q.cost).sort())!==JSON.stringify(Object.entries(cost).sort()))return {ok:false,reason:'The cost changed. Review the request again.'};
          const accepted=resolveAutomationRequest(d,pid,id,true,remember);
          if(!accepted.ok)return accepted;
          return buildFieldWork(d,pid,p.territoryId,p.workId);
        });
        this.toast(result.ok?'Approved fortification constructed.':result.reason||'Construction failed.',!result.ok);onDone?.();return;
      }
      const before=new Set(this.s.pending.map(x=>x.orderId));
      const queued=this.s.order(fresh.payload);
      if(!queued.accepted){this.toast(queued.reason||'Order could not be queued.',true);onDone?.();return;}
      const added=this.s.pending.filter(x=>!before.has(x.orderId));
      const resolved=this.s.commitImmediate(d=>resolveAutomationRequest(d,pid,id,true,remember));
      if(!resolved.ok){for(const x of added)this.s.cancel(x.orderId);this.toast(resolved.reason||'Approval could not be saved.',true);}
      else this.toast('Approved order queued for End Turn.');
      onDone?.();
    };
    dialog=this.modal('AUTOMATION APPROVAL','Player decision required',detail+(legal===true?'<label class="note"><input type="checkbox" data-auto-remember> Don’t ask me again for this type of decision</label>':'<p class="note">'+esc(String(legal))+'</p>'),legal===true?[['DECLINE',decline],['LATER',onDone],['APPROVE',accept]]:[['DISMISS',decline],['LATER',onDone]]);
  }


  chooseGovernor(tid) {
    const t=this.st.territories?.[tid];if(!t||t.owner!==this.s.playerId)return;
    this.pickLeader={kind:'terr',id:tid,from:this.panel,appointmentOnly:true,returnTitle:this.$('sheet-title').textContent,returnRealm:this.tab.realm};
    this.tab.realm='people';this.openPanel('realm');
  }
  openArmory() { this.openPanel('armory'); }
  vArmory() {
    const st=this.st,pid=this.s.playerId;
    const owned=Object.values(st.armies||{}).filter(a=>a.owner===pid),naval=knows(st,pid,'sailing')||owned.some(isFleet),air=knows(st,pid,'aviation')||owned.some(isAirGroup);const branch=this.setTabs([['army','ARMY'],...(naval?[['fleet','NAVY']]:[]),...(air?[['air','AIR FORCE']]:[])],'armory');const list=owned.filter(a=>branch==='fleet'?isFleet(a):branch==='air'?isAirGroup(a):!isFleet(a)&&!isAirGroup(a));
    const actions=[];
    const button=(orders,label)=>{
      const eligible=orders.filter(o=>this.probe(o)===true);
      if(!eligible.length)return '';
      const i=actions.push(eligible)-1;
      return '<button class="act" data-a="armory-action" data-armory-action="'+i+'">'+esc(label)+'</button>';
    };
    let html='<div class="phase102-hero"><img src="'+phase102Banner('armory',this.player().eraId)+'" alt=""><span>National arsenal</span></div><div class="sec">EQUIPMENT &amp; MODERNIZATION</div>';
    const tracks=modernizationTracks(st,pid).filter(t=>t.branch===branch);
    if((ERA_BY_ID[this.player().eraId]?.index??0)>=5){
      html+='<div class="sec">NATIONAL PLATFORM REFITS</div><p class="note">Fit once for the entire nation. Existing and newly built machines receive the improvement.</p>';
      for(const t of tracks){
        html+='<details class="auto phase104-armory"><summary><b>'+esc(t.name.toUpperCase())+'</b><small>'+t.items.filter(m=>m.owned).length+' / '+t.items.length+' fitted</small></summary>';
        for(const m of t.items){
          const o={type:'modernize',refitId:m.id},why=m.owned?'Fitted':this.probe(o);
          html+='<div class="row"><div class="main"><b>'+esc(m.name)+'</b><span>'+esc(m.text)+'</span><span class="cost">'+costText(m.cost)+'</span>'+(why===true?'':'<small class="why">'+esc(String(why))+'</small>')+'</div>'+button([o],'FIT')+'</div>';
        }
        html+='</details>';
      }
    }
    const upgrades=list.flatMap(a=>Object.keys(a.units||{}).filter(u=>upgradeTarget(st,pid,u)).map(unitId=>({type:'upgrade_units',armyId:a.id,unitId})));
    const rearms=list.map(a=>({type:'rearm_army',armyId:a.id}));
    html+='<div class="acts">'+button(upgrades,'UPGRADE ALL ELIGIBLE')+button(rearms,'REARM ELIGIBLE ARMIES')+'</div>';
    let previousDomain=null;for(const army of list.sort((a,b)=>Number(isFleet(a))*2+Number(isAirGroup(a))-Number(isFleet(b))*2-Number(isAirGroup(b)))){const domain=isFleet(army)?'Navy':isAirGroup(army)?'Air force':'Land forces';if(domain!==previousDomain){html+='<div class="sec">'+domain+'</div>';previousDomain=domain;}
      const city=st.cities?.[army.territoryId];
      const rows=[];
      for(const o of upgrades.filter(o=>o.armyId===army.id)){
        const v=this.probe(o),from=UNIT_BY_ID[o.unitId],to=upgradeTarget(st,pid,o.unitId);
        rows.push('<div class="row phase104-armory-upgrade"><img src="'+unitCardArt(from,this.player(),uniqueUnitFor(st,pid,from.id))+'" alt=""><div class="main"><b>'+esc(from.name)+' → '+esc(to.name)+'</b><span>Attack '+from.attack+' → '+to.attack+' · Defense '+from.defense+' → '+to.defense+'</span><span class="cost">'+costText(orderCost(st,{...o,civId:pid}))+'</span>'+(v===true?'':'<small class="why">'+esc(v)+'</small>')+'</div>'+button([o],'UPGRADE')+'</div>');
      }
      const rearm={type:'rearm_army',armyId:army.id};
      const eqW=EQUIP_TIERS[army.equip?.w||0],eqA=EQUIP_TIERS[army.equip?.a||0],gear=EQUIP_TIERS[cityEquipTier(st,pid,army.territoryId)];
      rows.push('<div class="row"><div class="main"><b>Weapons: '+esc(eqW.name)+' · Armor: '+esc(eqA.name)+'</b><span>Attack +'+eqW.atkPct+'% · Defense +'+eqA.defPct+'%</span>'+(this.probe(rearm)===true?'<span>Rearm to '+esc(gear.name)+' · Attack +'+gear.atkPct+'% · Defense +'+gear.defPct+'%</span><span class="cost">'+costText(orderCost(st,{...rearm,civId:pid}))+'</span>':'')+'</div>'+button([rearm],'REARM')+'</div>');
      if(city&&st.territories[army.territoryId]?.owner===pid&&!city.siege&&!city.ruins){
        for(const [unitId,count] of Object.entries(city.garrison||{})){
          if(!count||!!UNIT_BY_ID[unitId]?.naval!==isFleet(army)||!!UNIT_BY_ID[unitId]?.air!==isAirGroup(army)||UNIT_BY_ID[unitId]?.levy)continue;
          const o={type:'reinforce_army',armyId:army.id,unitId,count:1};
          if(this.probe(o)!==true)continue;
          let max=1,hi=count;while(max<hi){const mid=Math.ceil((max+hi)/2);if(this.probe({...o,count:mid})===true)max=mid;else hi=mid-1;}
          rows.push('<div class="row phase104-armory-upgrade"><img src="'+unitCardArt(UNIT_BY_ID[unitId],this.player())+'" alt=""><div class="main"><b>'+esc(UNIT_BY_ID[unitId]?.name||unitId)+'</b><span>'+count+' trained in garrison</span></div>'+button([o],'+1')+(max>1?button([{...o,count:max}],'+'+max):'')+'</div>');
        }
      }
      html+='<details class="auto phase104-armory"><summary><b>'+esc(army.name)+'</b>'+personRankDisplay(st.greatPeople[army.generalId],this.player(),militaryBranch(army,UNIT_BY_ID))+'<small>'+esc(placeName(st,army.territoryId))+' · '+rows.length+' available actions</small></summary><div class="phase104-armory-units">'+Object.entries(army.units||{}).map(([id,n])=>'<div><img src="'+unitCardArt(UNIT_BY_ID[id],this.player())+'" alt=""><b>'+esc(UNIT_BY_ID[id]?.name||id)+'</b><small>× '+n+'</small>'+rankDisplay('troop',rankInfo(army.xp?.[id]||0).rank+1,this.player(),militaryBranch(army,UNIT_BY_ID))+'</div>').join('')+'</div>'+button(upgrades.filter(o=>o.armyId===army.id),'UPGRADE ARMY')+(rows.join('')||'<p class="note">No available changes. Move to a friendly city or research better equipment.</p>')+'</details>';
    }
    if(!list.length)html+='<p class="note">No deployed formations.</p>';
    this.armoryActions=actions;return ['Armory',html];
  }
  openAutomationManagement() {
    const pid=this.s.playerId, st=this.st,scope=['military','army','armory'].includes(this.panel)?'military':['cities','cityview','territory'].includes(this.panel)?'cities':this.panel==='research'?'research':this.panel==='diplomacy'?'diplomacy':'realm';
    const policy=this.player().automationPolicy||{};const seatScope={military:['war','logistics'],cities:['steward','infrastructure'],research:['science'],diplomacy:['diplomacy']};
    const requests=automationRequests(st,pid), permissions=automationPermissions(st,pid);
    const active=COUNCIL_SEATS.filter(seat=>(scope==='realm'||seatScope[scope]?.includes(seat.id))&&councilOf(st,pid)[seat.id]&&isSeatUnlocked(st,pid,seat)&&(['steward','war'].includes(seat.id)||knows(st,pid,'code_of_laws')));
    const cities=Object.values(st.territories||{}).filter(t=>t.owner===pid&&t.governorId&&st.greatPeople?.[t.governorId]?.alive);
    const armies=Object.values(st.armies||{}).filter(a=>a.owner===pid);
    const row=(name,kind,id,on)=>'<div class="row"><img class="phase102-mini-emblem" src="'+phase102Emblem(kind==='army'?'military':kind==='city'?'cities':'council',this.player().eraId)+'" alt=""><div class="main"><b>'+esc(name)+'</b></div><button class="act" data-am="'+kind+'" data-id="'+esc(id)+'" data-on="'+(on?'1':'0')+'">'+(on?'AUTO ✓':'MANUAL')+'</button></div>';
    let html='<div class="phase102-hero"><img src="'+phase102Banner('auto-'+scope,this.player().eraId)+'" alt=""><span>'+esc(scope==='realm'?'National automation':scope+' automation')+'</span></div><p class="note">Appointed officials manage routine work. Important or reserve-breaking proposals require approval; remembered permissions respect your chosen spending setting. Individual manual overrides take priority.</p><div class="acts"><button class="act" data-am="bulk-on">AUTO '+(scope==='realm'?'EVERYTHING':'THIS DEPARTMENT')+'</button><button class="act" data-am="bulk-off">PAUSE '+(scope==='realm'?'EVERYTHING':'THIS DEPARTMENT')+'</button></div>'+(scope==='realm'?'<div class="sec">SYSTEM DEFAULTS</div>'+['military','cities','research','diplomacy','court'].map(k=>'<div class="row"><div class="main"><b>'+esc(k)+'</b></div><button class="act" data-am="department" data-id="'+k+'" data-on="'+(policy[k]?'1':'0')+'">'+(policy[k]?'AUTO ✓':'MANUAL')+'</button></div>').join(''):'')+'<div class="sec">SPENDING &amp; PRIORITIES</div><label class="slider">Spending · '+(policy.spending??3)+' / 5 · lower preserves more reserves<input type="range" min="0" max="5" value="'+(policy.spending??3)+'" data-am-default="spending"></label>'+((scope==='realm'||scope==='cities')?['growth','food','industry','wealth','construction','military'].map(k=>'<label class="slider">'+esc(k)+'<input type="range" min="0" max="5" value="'+(this.player().automationDefaults?.[k]??3)+'" data-am-default="'+k+'"></label>').join(''):'')+'<div class="sec">PENDING APPROVALS</div>';
    html+=automationOverflow(st,pid)?'<p class="note">'+automationOverflow(st,pid)+' additional proposals deferred; officials will retry if still needed.</p>':'';
    html+=requests.length?requests.map((q,i)=>'<div class="row"><div class="main"><b>'+esc(q.category.replace(/[:_]/g,' '))+'</b></div><button class="act" data-am="request" data-id="'+i+'">REVIEW</button></div>').join(''):'<p class="note">No decisions awaiting approval.</p>';
    html+='<div class="sec">COUNCIL</div>'+ (active.length?active.map(seat=>row(councilSeatTitle(st,pid,seat.id),'seat',seat.id,isCouncilAuto(st,pid,seat.id))).join(''):'<p class="note">Appoint an eligible official to delegate.</p>');
    if(scope==='realm'||scope==='cities')html+='<div class="sec">CITIES</div>'+ (cities.length?cities.map(t=>row(st.cities?.[t.id]?.name||t.id,'city',t.id,autoState(this,'terr',t.id).on)+'<details class="auto"><summary>PRIORITIES</summary>'+['growth','food','industry','wealth','construction','military'].map(k=>'<label class="slider">'+esc(k)+'<input type="range" min="0" max="5" value="'+(t.priorities?.[k]??this.player().automationDefaults?.[k]??3)+'" data-am-pr="'+k+'" data-t="'+esc(t.id)+'"></label>').join('')+'</details>').join(''):'<p class="note">No appointed governors.</p>');
    if(scope==='realm'||scope==='military')html+='<div class="sec">ARMIES & FLEETS</div>'+ (armies.length?armies.map(a=>row(a.name,'army',a.id,autoState(this,'army',a.id).on)).join(''):'<p class="note">No appointed military commanders.</p>');
    html+='<div class="sec">APPROVAL PERMISSIONS</div>'+ (Object.keys(permissions).length?Object.keys(permissions).sort().map((key,i)=>'<div class="row"><div class="main"><b>'+esc(key.replace(/[:_]/g,' '))+'</b></div><button class="act" data-am="reset" data-id="'+i+'">ASK AGAIN</button></div>').join('')+'<button class="act" data-am="reset-all">RESET ALL</button>':'<p class="note">All major council proposals require approval.</p>');
    const dialog=this.modal((scope==='realm'?'NATIONAL':scope.toUpperCase())+' AUTOMATION','',html,[['CLOSE',null]]);dialog.classList.add('phase102-full-modal');
    dialog.addEventListener('change',e=>{const def=e.target.closest('[data-am-default]');if(def){const key=def.dataset.amDefault,n=Number(def.value);this.s.commitImmediate(d=>{const civ=d.civilizations[pid];if(key==='spending'){civ.automationPolicy??={};civ.automationPolicy.spending=n;}else{civ.automationDefaults={...civ.automationDefaults,[key]:n};}return {ok:true};});return;}const input=e.target.closest('[data-am-pr]');if(!input)return;const tid=input.dataset.t, t=this.st.territories[tid];if(!t||t.owner!==pid)return;const result=this.s.commitImmediate(d=>{const current=d.territories[tid];current.priorities={...(current.priorities||d.civilizations[pid].automationDefaults||{}),[input.dataset.amPr]:Number(input.value)};return {ok:true};});if(!result.ok)this.toast(result.reason||'Cannot change priorities.',true);});
    dialog.addEventListener('click',e=>{
      const b=e.target.closest('[data-am]'); if(!b)return;
      const kind=b.dataset.am,id=b.dataset.id;
      dialog.remove();
      if(kind==='request'){this.showAutomationRequest(requests[Number(id)]?.id,()=>this.openAutomationManagement());return;}
      if(kind==='seat'){const res=this.s.commitImmediate(d=>toggleCouncilAuto(d,pid,id));if(!res.ok)this.toast(res.reason||'Cannot change automation.',true);}
      if(kind==='bulk-on'||kind==='bulk-off'||kind==='department'){
        const on=kind==='department'?b.dataset.on!=='1':kind==='bulk-on',target=kind==='department'?id:scope;
        this.s.commitImmediate(d=>{const civ=d.civilizations[pid];civ.automationPolicy??={};
          const keys=target==='realm'?['military','cities','research','diplomacy','court']:[target];
          for(const key of keys)civ.automationPolicy[key]=on;
          if(keys.includes('court'))civ.gpAutomation=on;
          const seats=target==='realm'?COUNCIL_SEATS:COUNCIL_SEATS.filter(s=>seatScope[target]?.includes(s.id));
          for(const seat of seats)if(councilOf(d,pid)[seat.id]&&isCouncilAuto(d,pid,seat.id)!==on)toggleCouncilAuto(d,pid,seat.id);
          applyPlayerAutomationPolicy(d);return {ok:true};
        });this.toast('Department defaults updated. Individual overrides retained.');
      }
      if(kind==='city'||kind==='army'){const o=kind==='city'?{type:'set_automation',territoryId:id,enabled:b.dataset.on!=='1'}:{type:'set_army_auto',armyId:id,enabled:b.dataset.on!=='1'};this.order(o);}
      if(kind==='reset'||kind==='reset-all'){const category=kind==='reset'?Object.keys(permissions).sort()[Number(id)]:null;this.s.commitImmediate(d=>resetAutomationPermission(d,pid,category));}
      this.openAutomationManagement();
    });
  }
  openStatecraftHelp(tab) {
    const st=this.st,pid=this.s.playerId,civ=this.player();
    let title,html;
    if(tab==='people'){title='GREAT PEOPLE';html=greatPeopleHelpHtml(st,pid);}
    else if(tab==='council'){
      title=councilNameFor(st,pid).toUpperCase();
      html='<p>Appoint officials to manage their responsibilities. A matching trait increases an office’s bonus by 30%. Shared posts survive government changes; unique office holders move to suitable posts or return to reserve. Auto lets you control permissions and important decisions.</p>';
      for(const seat of [...COUNCIL_SEATS,...governmentSeats(civ.government)].filter(seat=>isSeatUnlocked(st,pid,seat))){
        const bonus=councilDefFor(civ.government)?.functionBonus?.[seat.id];
        html+='<div class="sec">'+esc(councilSeatTitle(st,pid,seat.id).toUpperCase())+'</div><p>'+esc(seat.text||seat.area||'')+' · '+esc(fx(seat.baseEffects))+(bonus?' · Government bonus: '+esc(fx(bonus)):'')+(COUNCIL_AUTO_DESC[seat.id]?' · Auto: '+esc(COUNCIL_AUTO_DESC[seat.id]):'')+'</p>';
      }
    }else{
      title='FAITH';html='<p>Research the appropriate faith technologies, adopt a state faith, and appoint clergy. Religious unity supports stability and peaceful integration. Missions and institutions promote conversion; missionary faiths can reach beyond your borders. Tolerance and other state policies provide alternative ways to sustain stability.</p><p>Use the available mission, clergy and institution controls. Their costs and eligibility depend on your technology, faith and local conditions. Staffed officials may request approval for important expenditure.</p>';
    }
    this.modal(title+' · HELP','',html,[['CLOSE',null]],{informational:true,returnFocus:this.$('sheet-help')});
  }
  vCouncil() {
    const st=this.st,pid=this.s.playerId,civ=this.player(),seats=councilOf(st,pid),gov=councilDefFor(civ.government),title=councilNameFor(st,pid);
    const available=[...COUNCIL_SEATS,...governmentSeats(civ.government)].filter(s=>isSeatUnlocked(st,pid,s));
    const leader=st.greatPeople?.[civ.leaderGpId];
    const card=seat=>{const gp=st.greatPeople?.[seats[seat.id]],name=councilSeatTitle(st,pid,seat.id),scale=gp?.alive?councilSeatScale(gp,st,pid,seat):0,effects={};for(const [k,v] of Object.entries(seat.baseEffects||{}))if(typeof v==='number')effects[k]=Math.round(v*scale);for(const block of [gov?.functionBonus?.[seat.id],seat.unique?seat.effects:null])for(const [k,v] of Object.entries(block||{}))if(typeof v==='number')effects[k]=Math.round(((effects[k]||0)+v*scale)*100)/100;return '<article class="phase102-seat"><button class="commander-select" data-a="council-seat" data-seat="'+esc(seat.id)+'" aria-label="Appoint '+esc(name)+'">'+(gp?.alive?'<img src="'+portraitArt(gp,civ)+'" alt="">':'<span class="vacant"><img src="'+phase102Emblem('council',civ.eraId)+'" alt=""><b>+</b></span>')+'</button><b>'+esc(name)+'</b><small>'+esc(gp?.alive?gp.name:'Vacant seat')+'</small><small>'+esc(gp?.alive?fx(effects):'No active bonus')+'</small>'+(gp?.alive?'<small>'+esc(seatAttribute(seat))+': '+personAttributes(gp)[seatAttribute(seat)]+'/100</small>':'')+(gp?.alive&&!seat.unique&&COUNCIL_AUTO_DESC[seat.id]?'<button class="act sm" data-a="council-auto" data-seat="'+esc(seat.id)+'">'+(isCouncilAuto(st,pid,seat.id)?'AUTO ✓':'MANUAL')+'</button>':'')+'</article>';};
    return this.campaignPageHtml('council','<div class="sec">'+esc(title)+' '+optionHelp('Council','Appoint officials using the Great People page. Office bonuses reflect the relevant attribute, career, and specialty.')+'</div><div class="phase104-council-tree"><article class="phase104-ruler">'+(leader?'<img src="'+portraitArt(leader,civ)+'" alt="">':'')+'<b>'+esc(leader?.name||civ.displayName)+'</b><small>National leader</small>'+(leader?attributeCards(leader,'statecraft'):'')+'</article><div class="phase104-tree-connector"></div><div class="phase102-council phase104-offices" data-government="'+esc(civ.government)+'">'+available.map(card).join('')+'</div></div>');
  }
  vWonders() {
    const st = this.st, W = wondersOf(st);
    if (st.settings?.wondersEnabled === false) return '<p class="note">World Wonders are disabled for this campaign.</p>';
    let h = `<p class="note">Every World Wonder can be built only once in history and appears on the world map. Capture a Wonder’s city to claim its empire bonuses; razing destroys it forever.</p>`;
    for (const e of ERAS) {
      const ws = WONDERS.filter(w => w.era === e.id);
      if (!ws.length) continue;
      h += `<div class="sec">${esc(e.name.toUpperCase())}</div>` + ws.map(w => {
        const b = W.built[w.id], prog = W.inProgress[w.id] || [];
        const owner = b ? st.civilizations[b.owner] : null;
        const place = b ? (st.cities[b.territoryId]?.name ?? terr(b.territoryId)?.name ?? '') : ''; const gone = W.lost?.[w.id];
        return `<div class="row"><div class="main"><b>${w.glyph} ${esc(w.name.toUpperCase())}${b ? ` <span class="pill ally">${esc(owner?.displayName ?? 'BUILT')}</span>` : prog.length ? ` <span class="pill queued">${prog.length} RACING</span>` : gone != null ? ' <span class="pill">LOST</span>' : ''}</b><span>${esc(w.text)}</span><span class="cost">${b ? `Standing in ${esc(place)} (Turn ${b.turn})` : gone != null ? `Built and lost before your time, in ${gone < 0 ? `${-gone} BC` : `AD ${gone}`}` : `${costText(w.cost)} · ${w.turns}t · ${w.requires ? TECH_BY_ID[w.requires]?.name : ''}${w.coastal ? ' · Coastal' : ''}${w.terrains ? ' · ' + w.terrains.join('/') : ''}`}</span></div>${b ? `<button class="act" data-a="goto" data-t="${b.territoryId}">VIEW</button>` : ''}</div>`;
      }).join('');
    }
    return h;
  }
  showCinematic({ video, art, kicker, title, quote, body, tone = null, onDone }) {
    if (this.prefs?.cinematics === false) { onDone?.(); return; }
    this.setPlay(0);
    const era=this.player()?.eraId;
    const wrongEra = (/war_declared/.test(video||'')&&era!=='medieval') || (/era_advance/.test(video||'')&&!['medieval','renaissance'].includes(era)) || (/wonder_built/.test(video||'')&&!['ancient','bronze','iron'].includes(era));
    const useVid = video && !wrongEra && videoAllowed(this.prefs, reducedMotion());
    const poster=useVid&&/(?:era_advance|war_declared|wonder_built)\.mp4$/.test(video)?video.replace(/\.mp4$/,'.webp'):art;
    const fxTone = tone || (/war|strike|raze|holy/i.test(`${kicker} ${title}`) ? 'war' : /peace|treaty/i.test(`${kicker} ${title}`) ? 'silver' : 'gold');
    const motes = !this.prefs?.motion ? `<div class="cine-motes tone-${fxTone}">${'<i></i>'.repeat(10)}</div>` : '';
    const m = document.createElement('div'); m.className = 'modal cinematic-modal';
    m.innerHTML = `<div class="card cine-card">
      <div class="cine-stage${useVid ? ' has-vid' : ''}">
        ${(art ? `<img class="cine-art kenburns" src="${art}" alt="" ${useVid?'style="display:none"':''} onerror="this.style.display='none'">` : '')}${useVid ? `<video class="cine-vid" src="${video}" ${poster ? `poster="${poster}"` : ''} autoplay muted loop playsinline onerror="if(this.previousElementSibling)this.previousElementSibling.style.display='';this.parentElement.classList.remove('has-vid');this.remove()"></video>` : ''}
        ${motes}
        <div class="cine-vignette"></div>
        <div class="cine-kicker">${esc(kicker || 'HISTORICAL MOMENT')}</div>
      </div>
      <h2>${esc((title || '').toUpperCase())}</h2>
      ${quote ? `<blockquote class="cine-quote">“${esc(quote)}”</blockquote>` : ''}
      ${body ? `<p class="note">${esc(body)}</p>` : ''}
      <div class="acts" style="justify-content:center;margin-top:10px"><button class="act sm primary" data-skip>CONTINUE</button></div>
    </div>`;
    m.querySelector('[data-skip]').onclick = () => { m.remove(); onDone?.(); };
    this.root.append(m);
  }
  showHistoricalEvent(ev) {
    if (!ev || document.querySelector('#game .hist-event-modal')) return;
    this.setPlay(0);
    const curEra = this.player()?.eraId || 'ancient';
    const m = document.createElement('div'); m.className = 'modal hist-event-modal';
    m.innerHTML = `<div class="card">
      <div class="modal-banner cine-stage ev-stage"><img onerror="this.onerror=null;this.src='${eraBannerArt(curEra)}'" class="cine-art kenburns" src="${eventStillSrc(ev.id, curEra)}" alt=""><div class="cine-vignette"></div><div class="cine-kicker">${esc((ev.subtitle || 'HISTORICAL EVENT').toUpperCase())} · TURN ${ev.turn}</div></div>
      <h2>${esc(ev.title.toUpperCase())}</h2>
      ${ev.treeName ? `<div class="ev-tree-name">${esc(ev.treeName.toUpperCase())}</div>` : ''}
      <p class="note">${esc(ev.text)}</p>
      ${ev.whatIf ? `<p class="ev-whatif">${esc(ev.whatIf)}</p>` : ''}
      ${ev.history ? `<details class="ev-history"><summary>${EVENT_BY_ID[ev.id]?.era === 'future' ? 'Story background' : 'In our history'}</summary><p>${esc(ev.history)}</p></details>` : ''}
      <div class="event-choices">${ev.choices.map((c, i) => {
        const lock = choiceLockReason(this.st, this.s.playerId, EVENT_BY_ID[ev.id]?.choices?.[i], !!ev.tree, ev.targetId);
        const tag = ev.tree && EVENT_BY_ID[ev.id]?.era !== 'future' && EVENT_BY_ID[ev.id]?.choices?.some(x=>x.historical) ? (c.historical ? '<span class="ev-tag ev-hist">AS IN HISTORY</span>' : '<span class="ev-tag ev-alt">ALTERNATE HISTORY</span>') : '';
        return `<div class="row event-choice${lock ? ' locked' : ''}" ${lock ? '' : `data-ch="${i}"`}><div class="main"><b>${esc(c.label)}</b>${tag}${lock ? `<span class="ev-lock">🔒 ${esc(lock)}</span>` : ''}</div>${optionHelp(c.label, c.note)}<button class="act sm primary"${lock ? ' disabled' : ''}>CHOOSE</button></div>`;
      }).join('')}</div>
    </div>`;
    m.addEventListener('click', e => {
      const b = e.target.closest('[data-ch]'); if (!b) return;
      const idx = Number(b.dataset.ch);
      const result=this.order({ type: 'resolve_event', eventId: ev.id, choiceIdx: idx }, `Decision queued: ${ev.choices[idx]?.label}.`);
      if(result?.accepted)m.remove();
    });
    this.root.append(m);
  }
  openBannerCustomizer() {
    const civ = this.player();
    const swatches = ['#2b5da8', '#a82b32', '#26734d', '#b88a28', '#6b3fa0', '#c45b28', '#2a7b88', '#3c4352'];
    const [h,s,l]=Array.isArray(civ.color)?civ.color:[civ.color?.h??214,civ.color?.s??70,civ.color?.l??48];
    const lum=l/100,amp=(s/100)*Math.min(lum,1-lum);
    const chan=n=>{const k=(n+h/30)%12;return Math.round(255*(lum-amp*Math.max(-1,Math.min(k-3,9-k,1)))).toString(16).padStart(2,'0');};
    const initialHex='#'+chan(0)+chan(8)+chan(4);
    const m = document.createElement('div'); m.className = 'modal';
    m.innerHTML = `<div class="card"><h2>CUSTOMIZE BANNER</h2><div class="yr">${esc(civ.displayName.toUpperCase())}</div>
      <div class="sec">REALM COLOR</div>
      <div class="swatch-row">${swatches.map(hex => `<button class="color-swatch" data-hex="${hex}" style="background:${hex}" aria-label="${hex}"></button>`).join('')}<input type="color" id="banner-hex" value="${initialHex}" aria-label="Custom color"></div>
      <div class="sec">HERALDIC MOTIF</div>
      <input type="text" id="banner-motif" class="text-in" maxlength="64" value="${esc(civ.flagDescription || '')}" placeholder="e.g. Golden eagle on crimson field">
      <p class="note">Keywords like eagle, sun, star, cross, crescent, lion, crown, tree, anchor, or wave automatically shape your flag emblem.</p>
      <div class="acts" style="justify-content:center;margin-top:12px"><button class="act" data-cancel>CANCEL</button><button class="act primary" data-apply>APPLY AT END TURN</button></div>
    </div>`;
    let chosenHex = initialHex;
    m.querySelectorAll('.color-swatch').forEach(b => b.addEventListener('click', () => {
      chosenHex = b.dataset.hex; m.querySelector('#banner-hex').value = chosenHex;
      m.querySelectorAll('.color-swatch').forEach(x => x.classList.toggle('on', x === b));
    }));
    m.querySelector('#banner-hex').addEventListener('input', e => { chosenHex = e.target.value; });
    m.querySelector('[data-cancel]').onclick = () => m.remove();
    m.querySelector('[data-apply]').onclick = () => {
      const motif = m.querySelector('#banner-motif').value.trim();
      this.order({ type: 'customize_banner', colorHex: chosenHex, flagDescription: motif }, 'Banner customization will take effect at End Turn.');
      m.remove();
    };
    this.root.append(m);
  }
  openEngagementModal(engagementKey) {
    const st = this.st, pid = this.s.playerId;
    const engagement = st.activeEngagements?.[engagementKey];
    if (!engagement) { this.toast('That engagement has already concluded.'); return; }
    if (engagement.attackerId !== pid && engagement.defenderId !== pid) { this.toast('That engagement is outside your command.'); return; }
    this.setPlay(0);
    const side = (ids, civId, isAttacker) => {
      const armies = (ids || []).map(id => st.armies?.[id]).filter(army => army && army.territoryId === engagement.territoryId && unitCount(army.units) > 0);
      const civ = st.civilizations[civId];
      const deployed = isAttacker ? engagement.deployedAttacker : engagement.deployedDefender;
      const remaining = countArmiesMen(armies);
      const weight=a=>Math.max(1,countArmiesMen([a]));
      const totalWeight=armies.reduce((n,a)=>n+weight(a),0);
      const average=(key,fallback)=>totalWeight?Math.round(armies.reduce((n,a)=>n+(a[key]??fallback)*weight(a),0)/totalWeight):0;
      const resolve = average('combatResolve',70);
      const morale = average('morale',70);
      const fatigue = average('fatigue',0);
      const supply = armies.filter(army => !army.lowSupply).length;
      const pct = deployed > 0 ? Math.max(0, Math.min(100, Math.round(remaining / deployed * 100))) : 0;
      const own = armies.filter(army => army.owner === pid);
      const roster = armies.map(army => {
        const general = army.generalId ? st.greatPeople?.[army.generalId] : null;
        const art = armyUnitStripHtml(army.units, civ, UNIT_BY_ID, (unitId) => uniqueUnitFor(st, army.owner, unitId), army, menPerUnit);
        return `<div class="eng-army"><b>${esc(army.name)}</b><span>${unitCount(army.units)} unit stacks · ${countArmiesMen([army]).toLocaleString()} ${engagement.naval?'crew':'soldiers'}${general ? ' · '+esc(general.name) : ''}</span>${personRankDisplay(general,civ,militaryBranch(army,UNIT_BY_ID),'commander')}<div>${art}</div></div>`;
      }).join('');
      return { armies, own, civ, name: civ?.displayName || civId, deployed, remaining, resolve, morale, fatigue, supply, pct, roster };
    };
    const attacker = side(engagement.attackerArmyIds, engagement.attackerId, true);
    const defender = side(engagement.defenderArmyIds, engagement.defenderId, false);
    const domain=engagement.naval?'naval':'land';
    const inferredProfile=sharedCombatProfile(st,engagement.attackerId,engagement.defenderId,domain);
    const phaseIds = combatPhases(engagement.combatProfile||inferredProfile);
    const phaseId = engagement.rounds && phaseIds.includes(engagement.phase) ? engagement.phase : (phaseIds.includes(engagement.nextPhase)?engagement.nextPhase:phaseIds[0]);
    const phase = BATTLE_PHASES[phaseId]?.name || String(phaseId || 'engagement').replaceAll('_',' ');
    const phaseNumber = Math.max(1, phaseIds.indexOf(phaseId)+1);
    const phaseRail = '<div class="eng-phase-rail" aria-label="Battle phases">'+phaseIds.map((id,i)=>'<div class="eng-phase-step '+(id===phaseId?'current':i<phaseNumber-1?'passed':'')+'"'+(id===phaseId?' aria-current="step"':'')+'><small>PHASE '+(i+1)+'</small><b>'+esc(BATTLE_PHASES[id]?.name||id)+'</b></div>').join('')+'</div>';
    const duration = engagement.battleDays ? battleDurationLabel(engagement.battleDays) : `${Math.round((engagement.elapsedYears || 0) * 10) / 10} campaign years`;
    const nextPhase = BATTLE_PHASES[phaseIds.includes(engagement.nextPhase)?engagement.nextPhase:phaseId] || BATTLE_PHASES.engagement;
    const effect = engagement.naval ? '⚓  🌊  ⚓' : (st.civilizations[pid]?.eraId === 'future' ? '⚡  ✦  ⚡' : ['industrial', 'modern'].includes(st.civilizations[pid]?.eraId) ? '💥  ✈  💥' : '⚔  🛡  ⚔');
    const stageArt = (data) => {
      const army = data.armies[0];
      if (!army) return '<span class="force">⚔</span>';
      const owner = st.civilizations[army.owner];
      return armyUnitStripHtml(army.units, owner, UNIT_BY_ID, unitId => uniqueUnitFor(st, army.owner, unitId), army, menPerUnit);
    };
    const battleView=campaignBattleView(st,engagement,attacker.armies,defender.armies,pid);
    const motionAllowed=!this.prefs.motion&&!document.body.classList.contains('no-motion')&&!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    this.lastBattleReplay??=new Map();
    const animate=motionAllowed&&battleView.canReplay&&this.lastBattleReplay.get(engagementKey)!==engagement.rounds;
    if(animate){this.lastBattleReplay.set(engagementKey,engagement.rounds);if(this.lastBattleReplay.size>64)this.lastBattleReplay.delete(this.lastBattleReplay.keys().next().value);}
    let battleMode='regiments',showResolved=battleView.resolved;

    const share=Math.max(0,Math.min(100,battleView.share));
    const pressure='<div class="deck-pressure" title="'+esc(engagement.naval?'Sea control':battleView.domain==='trench'?'Pressure on the trench line':'Battle pressure')+'"><span>'+Math.round(share)+'%</span><div class="deck-tug" role="img" aria-label="Relative battle pressure"><i style="width:'+share+'%;--pressure-from:'+(battleView.priorShare??share)+'%;--pressure-to:'+share+'%"></i></div><span>'+Math.round(100-share)+'%</span></div>';
    const deckBtn=(label,key)=>'<button type="button" class="act sm" data-deck-panel="'+key+'">'+label+'</button>';
    const compactSide=(data,label,key)=>{
      const gp=st.greatPeople?.[data.armies[0]?.generalId],snapshot=battleView.lab.state.armies['lab-'+key],units=Object.entries(snapshot?.units||{}).filter(([,n])=>n>0);
      const preview=units.map(([id,n])=>'<div class="deck-unit"><img src="'+esc(unitCardArt(UNIT_BY_ID[id],data.civ,null))+'" alt=""><span>'+esc(UNIT_BY_ID[id]?.name||id)+'</span><b>'+n+'</b></div>').join('');
      return '<aside class="eng-side deck-'+key+'"><div class="eng-side-head '+(gp?'deck-has-portrait':'')+'">'+(gp?'<img class="deck-portrait" src="'+esc(portraitArt(gp,data.civ))+'" alt="">':'')+'<span>'+label+(data.own.length?'<i class="deck-you">YOU</i>':'')+'</span><b class="flag-inline">'+(data.civ?flagSvg(data.civ,'sm'):'')+esc(data.name)+'</b><small class="deck-commander">'+esc(gp?.name||'No commander')+'</small></div><div class="eng-forcebar"><i style="width:'+data.pct+'%"></i></div><div class="eng-force-meta"><b>'+data.remaining.toLocaleString()+'</b> / '+data.deployed.toLocaleString()+' '+(engagement.naval?'crew':'soldiers')+'</div><div class="deck-loss">LOSSES · '+Math.max(0,data.deployed-data.remaining).toLocaleString()+'</div><div class="eng-condition"><span>Spirit <b>'+data.resolve+'</b></span><span>Morale <b>'+data.morale+'</b></span><span>Fatigue <b>'+data.fatigue+'</b></span><span>Supply <b>'+data.supply+'/'+data.armies.length+'</b></span></div><div class="deck-roster-summary">'+data.armies.length+(engagement.naval?(data.armies.length===1?' fleet':' fleets'):data.armies.length===1?' army':' armies')+' · '+units.reduce((n,[,count])=>n+count,0)+(engagement.naval?' ship stacks':' stacks')+'</div><div class="deck-unit-preview">'+preview+'</div>'+deckBtn('FORCES','forces')+'</aside>';
    };
    const forceRecords=[attacker,defender].map(data=>'<section class="deck-force-record"><h3>'+esc(data.name)+'</h3>'+data.roster+'</section>').join('');
    const m=document.createElement('div');m.className='modal hoe-battle-overlay';
    m.innerHTML=`<div class="card engagement-modal hoe-combat-deck" data-era="${esc(battleView.lab.era)}" data-domain="${battleView.domain}"><header class="deck-header"><div class="deck-title"><h2>${engagement.naval ? 'NAVAL ENGAGEMENT' : battleView.domain!=='trench'?'LAND BATTLE':builtTrenchLevel(st,engagement.territoryId,engagement.defenderId)>1?'TRENCH BATTLE':'LAND BATTLE · TRENCHES'} · ${esc(placeName(st, engagement.territoryId).toUpperCase())}</h2>
      <div class="yr">Round ${engagement.rounds} · Cycle ${engagement.cycle||1} · ${esc(duration)} fighting</div></div><button class="act sm" data-engage-close>CLOSE</button></header>${phaseRail}<main class="deck-main">${compactSide(attacker,"ATTACKER","blue")}<section class="campaign-bc06" data-domain="${battleView.domain}"><div class="campaign-bc06-top">${pressure}<div class="acts">${battleView.resolved?'<button class="act sm" data-engage-history>NEXT ORDERS</button>':''}<button class="act sm" data-engage-visual="regiments" aria-pressed="true">${engagement.naval?'SHIPS':'REGIMENTS'}</button><button class="act sm" data-engage-visual="symbols" aria-pressed="false">SYMBOLS</button>${motionAllowed&&battleView.canReplay?'<button class="act sm" data-engage-replay>REPLAY</button>':''}</div></div><div data-engage-overhead>${renderCampaignBattle(battleView,{animate,mode:battleMode})}</div><p class="note" data-engage-formation aria-live="polite">Tap a unit on the field for details</p>${engagement.lastRound&&(engagement.lastRound.attackerAirPower||engagement.lastRound.defenderAirPower||engagement.lastRound.attackerOrbitalPower||engagement.lastRound.defenderOrbitalPower)?'<p class="note">AIR × '+(engagement.lastRound.attackerAir??1).toFixed(2)+' / '+(engagement.lastRound.defenderAir??1).toFixed(2)+' · ORBIT × '+(engagement.lastRound.attackerOrbit??1).toFixed(2)+' / '+(engagement.lastRound.defenderOrbit??1).toFixed(2)+'</p>':''}</section>${compactSide(defender,"DEFENDER","red")}</main><footer class="deck-footer">${deckBtn(engagement.naval?"FLEET ORDERS":"TACTICS","orders")}${deckBtn(engagement.naval?"FLEET ROSTER":"FORCES","forces")}${deckBtn(engagement.naval?"SHIP LOG":"BATTLE LOG","records")}<button class="act primary deck-advance" data-engage-advance>ADVANCE</button></footer><section class="deck-drawer" role="dialog" aria-label="Battle details" hidden><header class="deck-drawer-head"><b data-deck-title>BATTLE ORDERS</b>${deckBtn("CLOSE","close")}</header><div class="deck-drawer-body"><div data-deck-pane="orders" hidden>      ${engagement.naval?'<div class="sec">FLEET ORDERS FOR THE NEXT ROUND</div>':'<div class="sec">PLAN FOR THE NEXT ROUND</div>'}
      ${engagement.naval?'<p class="note">Set naval tactics below. Land battle plans do not apply at sea.</p>':attacker.own.concat(defender.own).map(army => `<div class="eng-plan-row"><b>${esc(army.name)}</b><span class="note">${esc({command:'You command',delegate:'General commands',observe:'Observing'}[engagementControlOf(st,army)]||engagementControlOf(st,army))} · plan: ${esc(BATTLE_PLANS[army.battlePlan]?.requires && !knows(st, pid, BATTLE_PLANS[army.battlePlan].requires) ? 'Standard' : BATTLE_PLANS[army.battlePlan]?.name || 'Standard')}</span><div class="acts">${Object.values(BATTLE_PLANS).filter(plan=>!plan.requires||knows(st,pid,plan.requires)).map(plan => `<span class="tactic-action"><button class="act sm ${(army.battlePlan || 'standard') === plan.id ? 'primary' : ''}" data-engage-plan="${army.id}" data-plan="${plan.id}" ${plan.requires && !knows(st, pid, plan.requires) ? 'disabled' : ''}>${plan.icon} ${esc(plan.name.toUpperCase())}</button>${optionHelp(plan.name, plan.desc)}</span>`).join('')}</div></div>`).join('') || '<p class="note">No player-controlled force can receive orders in this engagement.</p>'}
      <div class="sec">${engagement.naval?'NAVAL TACTICS':'TACTICS'}${optionHelp(nextPhase.name, nextPhase.text)}</div>${attacker.own.concat(defender.own).map((army,i,all) => `<details class="eng-plan-row" ${all.length===1?'open':''}><summary>${esc(army.name)}</summary>${this.tacticButtons(army, true)}</details>`).join('')}<div class="sec">WHO COMMANDS${optionHelp('Battle commands', 'Each completed turn advances one combat round. Contested battles continue until collapse, morale failure, withdrawal or peace. Direct orders override delegation. Observe retains standing orders without prompts.')}</div><div class="acts"><button class="act" data-engage-command>TAKE COMMAND</button><button class="act" data-engage-delegate>DELEGATE TO GENERALS</button><button class="act" data-engage-observe>OBSERVE</button>${attacker.own.concat(defender.own).map(army => `<button class="act" data-engage-manage="${army.id}">MANAGE ${esc(army.name.toUpperCase())}</button>`).join('')}</div></div><div data-deck-pane="forces" hidden>${forceRecords}</div><div data-deck-pane="records" hidden><div class="eng-phase-brief"><b>${engagement.rounds?'LAST PHASE':'FIRST PHASE'}: ${esc(phase)}</b><span>NEXT: ${esc(nextPhase.name)}</span><small>${esc(nextPhase.text||'')}</small></div>${(engagement.log||[]).length ? `<details open><summary>RECORDED BATTLE PHASES</summary><dl class="kv">${engagement.log.slice(-6).reverse().map(r=>`<dt>${r.round} · ${esc(BATTLE_PHASES[r.phase]?.name || r.phase)}</dt><dd>${r.phase==='withdrawal' ? esc(r.army || '')+' · '+(r.lossPct || 0)+'% losses' : (r.attackerLost||0)+' / '+(r.defenderLost||0)+' losses'}</dd>`).join('')}</dl></details>` : ''}</div></div></section></div>`;
    const showDeckPane=key=>{
      const deck=m.querySelector('.hoe-combat-deck'),drawer=deck.querySelector('.deck-drawer');
      drawer.hidden=key==='close';deck.dataset.openPane=drawer.hidden?'':key;
      drawer.querySelector('[data-deck-title]').textContent=key==='orders'?'BATTLE ORDERS':key==='forces'?'FORCE RECORDS':'BATTLE RECORD';
      drawer.querySelectorAll('[data-deck-pane]').forEach(el=>el.hidden=el.dataset.deckPane!==key);
    };
    m.addEventListener('click',event=>{const btn=event.target.closest('[data-deck-panel]');if(btn)showDeckPane(btn.dataset.deckPanel);});
    const markPlayback=()=>{const deck=m.querySelector('.hoe-combat-deck');if(!deck)return;deck.classList.remove('deck-playing');void deck.offsetWidth;deck.classList.add('deck-playing');};
    if(animate){this.playCue('battle',battleView.lab.era,{...engagement.lastRound,domain:battleView.domain});markPlayback();}
    // Changing a standing order must not throw the player back to the top.
    const reopenAtCurrentPosition = () => {
      const panel = m.querySelector('.engagement-modal');
      const scrollTop = panel?.querySelector('.deck-drawer-body')?.scrollTop || 0;
      const openPane=panel?.dataset.openPane;
      const expanded = Array.from(panel?.querySelectorAll('details') || [], el => el.open);
      m.remove(); this.refresh(); this.openEngagementModal(engagementKey);
      const next = Array.from(document.querySelectorAll('.engagement-modal')).at(-1);
      if (!next) return;
      Array.from(next.querySelectorAll('details')).forEach((el, i) => { if (expanded[i] !== undefined) el.open = expanded[i]; });
      if(battleMode!=='regiments')next.querySelector('[data-engage-visual="'+battleMode+'"]')?.click();
      if(!showResolved&&battleView.resolved)next.querySelector('[data-engage-history]')?.click();
      if(openPane)next.querySelector('[data-deck-panel="'+openPane+'"]')?.click();
      const nextDrawer=next.querySelector('.deck-drawer-body');if(nextDrawer)nextDrawer.scrollTop=scrollTop;
    };
    const inspectFormation=node=>{if(!node)return;const detail=m.querySelector('[data-engage-formation]');detail.textContent=node.dataset.name+' · '+node.dataset.after+' stacks remaining · '+node.dataset.readiness+'% readiness'+(node.dataset.before!==node.dataset.after?' · '+node.dataset.before+' before this round':'');detail.title=detail.textContent;};
    m.addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target.closest('.ov-formation')){e.preventDefault();inspectFormation(e.target.closest('.ov-formation'));}});
    m.addEventListener('click', e => {
      const viewButton=e.target.closest('[data-engage-visual]'),replay=e.target.closest('[data-engage-replay]'),history=e.target.closest('[data-engage-history]');
      if(viewButton||replay||history){if(viewButton)battleMode=viewButton.dataset.engageVisual;if(history)showResolved=!showResolved;if(replay)showResolved=true;const playing=!!replay&&motionAllowed&&battleView.canReplay;paintField({animate:playing});m.querySelectorAll('[data-engage-visual]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.engageVisual===battleMode)));const toggle=m.querySelector('[data-engage-history]');if(toggle)toggle.textContent=showResolved?'NEXT ORDERS':'LAST ROUND';m.querySelector('.hoe-combat-deck')?.classList.remove('deck-playing');if(playing){markPlayback();this.playCue('battle',battleView.lab.era,{...engagement.lastRound,domain:battleView.domain});}return;}
      const formation=e.target.closest('.ov-formation');if(formation){inspectFormation(formation);return;}
      const planButton = e.target.closest('[data-engage-plan]');
      if (planButton) {
        const armyId = planButton.dataset.engagePlan, planId = planButton.dataset.plan;
        const res = this.s.commitImmediate(draft => { const result=setArmyBattlePlan(draft,pid,armyId,planId); if(result.ok) draft.armies[armyId].battleControl='command'; return result; });
        this.toast(res.ok ? `${res.summary} It will affect the next combat round.` : res.reason, !res.ok);
        reopenAtCurrentPosition(); return;
      }
      const tacticButton = e.target.closest('[data-engage-tactic]');
      if (tacticButton) {
        const armyId = tacticButton.dataset.engageTactic, tacticId = tacticButton.dataset.tactic;
        const res = this.s.commitImmediate(draft => {
          const army = draft.armies?.[armyId];
          if (!army || army.owner !== pid) return { ok: false, reason: 'That force is no longer available.' };
          const allowed = tacticEligibility(draft, army, tacticId);
          if (allowed !== true) return { ok: false, reason: allowed };
          army.tactic = tacticId; army.battleControl = 'command';
          return { ok: true, summary: `${army.name} will use ${TACTICS[tacticId].name} in the next combat round.` };
        });
        this.toast(res.summary || res.reason, !res.ok);
        reopenAtCurrentPosition(); return;
      }
      const manage = e.target.closest('[data-engage-manage]');
      if (manage) { const id = manage.dataset.engageManage; m.remove(); this.openArmyDetailsModal(id); return; }
      const mode = e.target.closest('[data-engage-command]') ? 'command' : e.target.closest('[data-engage-delegate]') ? 'delegate' : e.target.closest('[data-engage-observe]') ? 'observe' : null;
      if (mode) {
        const res = this.s.commitImmediate(draft => setEngagementControl(draft,pid,engagementKey,mode));
        this.toast(res.summary || res.reason, !res.ok); m.remove(); this.refresh(); return;
      }
      if (e.target.closest('[data-engage-advance]')) { m.remove(); this.reviewThenEnd(); }
      if (e.target.closest('[data-engage-close]')) m.remove();
    });
    this.root.append(m);
    const paintField=mountBattleField(m.querySelector('[data-engage-overhead]'),o=>renderCampaignBattle(battleView,{mode:battleMode,resolved:showResolved,...o}));
    paintField({animate});
  }

  /** Build 3.2: Army Details Modal — full stats, 5-stage size tier, unit ranks/gear, and 2->4 Tech-Unlocked Junior Commanders! */
  armyRosterHtml(a, editing=false) {
    const st=this.st,pid=this.s.playerId,civ=st.civilizations[a.owner],fleet=isFleet(a),c=st.cities[a.territoryId];
    const org=organizationCapabilities(st,pid),gp=a.generalId?st.greatPeople[a.generalId]:null;
    const officers=(a.juniorIds||[]).map(id=>st.greatPeople[id]).filter(g=>g?.alive);
    const orders=this.s.pending.filter(o=>o.armyId===a.id||o.type==='assign_gp'&&o.targetId===a.id);
    const adds=orders.filter(o=>o.type==='reinforce_army').reduce((out,o)=>(out[o.unitId]=(out[o.unitId]||0)+o.count,out),{});
    const projected={...a.units};for(const [u,n] of Object.entries(adds))projected[u]=(projected[u]||0)+n;
    const btn=(o,label)=>{const v=this.probe(o);return '<button class="act" data-a="order" data-o=\''+JSON.stringify(o)+'\' '+(v===true?'':'disabled title="'+esc(v)+'"')+'>'+esc(label)+'</button>';};
    const validCity=c&&!c.ruins&&!c.siege&&st.territories[a.territoryId]?.owner===pid;
    const personnel=Object.values(st.greatPeople||{}).filter(g=>g.alive&&g.civId===pid&&g.role==='none'&&g.id!==a.generalId&&!officers.some(j=>j.id===g.id));
    const options=personnel.map(g=>'<option value="'+esc(g.id)+'">'+esc(g.name+' · '+officerRankTitle(commanderRankFromGp(g),civ,militaryBranch(a,UNIT_BY_ID)))+'</option>').join('');
    const person=(g,label)=>'<div class="roster-officer"><div class="gp-frame sm">'+(g?'<img src="'+portraitArt(g,civ)+'" alt="" loading="lazy">':'<span class="phase7-no-commander">'+p7Icon('none')+'</span>')+'</div><div><small>'+label+'</small><b>'+esc(g?.name||'Vacant')+'</b>'+(g?personRankDisplay(g,civ,militaryBranch(a,UNIT_BY_ID),g.id===a.generalId?'commander':'officer'):'')+'</div></div>';
    const renderCards=(entries)=>entries.map(([u,n])=>{
      const d=UNIT_BY_ID[u],count=a.units[u]||0,hp=Math.round((a.hp?.[u]??1)*100),rank=rankInfo(a.xp?.[u]||0),uu=uniqueUnitFor(st,pid,u);
      const ready=count?fleet?count+' ships':isAirGroup(a)?count*aircraftPerWing(d)+' aircraft':Math.round(count*menPerUnit(u)*hp/100).toLocaleString()+' / '+(count*menPerUnit(u)).toLocaleString()+' men':'Not yet attached';
      const avail=validCity?Math.max(0,(c.garrison?.[u]||0)-this.s.pending.filter(p=>p.type==='reinforce_army'&&p.unitId===u&&st.armies[p.armyId]?.territoryId===a.territoryId).reduce((sum,p)=>sum+p.count,0)):0;
      return '<article class="roster-unit"><img src="'+unitCardArt(d,civ,uu)+'" alt="" loading="lazy"><div class="roster-unit-body"><b>'+esc(recruitDisplayName(u,uu?.name||d.name))+'</b><small>'+count+' × '+esc(recruitFormation(u))+(adds[u]?' · +'+adds[u]+' queued':'')+'</small><small>'+ready+'</small><div class="roster-health"><i style="width:'+hp+'%;background:'+(hp<45?'#d95e4f':hp<75?'#cda64e':'#58ae77')+'"></i></div><small>'+hp+'% strength</small>'+rankDisplay('troop',rank.rank+1,civ,militaryBranch(a,UNIT_BY_ID))+'<div class="acts">'+(editing&&avail?btn({type:'reinforce_army',armyId:a.id,unitId:u,count:1},'+ ADD'):'')+(editing&&count&&upgradeTarget(st,pid,u)?btn({type:'upgrade_units',armyId:a.id,unitId:u},'UPGRADE'):'')+'</div></div></article>';
    }).join('');
    const entries=Object.entries(projected).filter(([u,n])=>UNIT_BY_ID[u]&&n>0);
    const cards=renderCards(entries.filter(([u])=>branchOfUnit(UNIT_BY_ID[u])!=='support'));
    const supportCards=renderCards(entries.filter(([u])=>branchOfUnit(UNIT_BY_ID[u])==='support'));
    if(!editing){const stats=a.stats||{};const ready=fleet?unitCount(a.units)+' ships':isAirGroup(a)?Object.entries(a.units).reduce((n,[u,v])=>n+aircraftPerWing(UNIT_BY_ID[u])*v,0)+' aircraft':compactMen(menOf(a.units,a.hp))+' soldiers';return '<div class="army-roster phase102-roster"><div class="roster-summary"><b>'+esc(a.name)+'</b><span>'+esc(placeName(st,a.territoryId))+' · '+ready+'</span><span>Morale '+Math.round(a.morale??70)+'%</span></div><div class="sec">Command staff</div><div class="roster-staff">'+autoBox(this,'army',a.id)+person(gp,fleet?'ADMIRAL':'COMMANDER')+officers.map(g=>person(g,'OFFICER')).join('')+'</div><div class="sec">Composition</div><div class="roster-grid">'+cards+supportCards+'</div><div class="sec">Records</div><dl class="kv"><dt>Victories</dt><dd>'+(stats.wins||0)+'</dd><dt>Defeats</dt><dd>'+(stats.defeats||0)+'</dd><dt>Own casualties</dt><dd>'+Number(stats.kiaSuffered||0).toLocaleString()+'</dd><dt>Enemy casualties</dt><dd>'+Number(stats.kiaInflicted||0).toLocaleString()+'</dd><dt>Captives</dt><dd>'+Number(stats.captives||0).toLocaleString()+'</dd></dl></div>';}
    const reserve=validCity?Object.entries(c.garrison||{}).filter(([u,n])=>n>0&&UNIT_BY_ID[u]&&!!UNIT_BY_ID[u].naval===!!fleet&&!!UNIT_BY_ID[u].air===isAirGroup(a)&&!UNIT_BY_ID[u].levy).map(([u,n])=>{
      let max=0;for(let k=1;k<=Math.min(n,20);k++){if(this.probe({type:'reinforce_army',armyId:a.id,unitId:u,count:k})!==true)break;max=k;}
      return '<div class="roster-reserve"><img src="'+unitCardArt(UNIT_BY_ID[u],civ,uniqueUnitFor(st,pid,u))+'" alt="" loading="lazy"><div><b>'+esc(UNIT_BY_ID[u].name)+'</b><small>'+n+' trained · '+max+' available to add</small></div>'+btn({type:'reinforce_army',armyId:a.id,unitId:u,count:1},'+1')+(max>1?btn({type:'reinforce_army',armyId:a.id,unitId:u,count:max},'+'+max):'')+'</div>';
    }).join(''):'';
    const train=validCity?availableUnits(st,pid).filter(u=>!u.levy&&!!u.naval===!!fleet&&!!u.air===isAirGroup(a)&&this.probe({type:'recruit',territoryId:a.territoryId,unitId:u.id,count:1,toArmyId:a.id})===true):[];
    const peers=Object.values(st.armies).filter(x=>x.id!==a.id&&x.owner===pid&&x.territoryId===a.territoryId&&isFleet(x)===fleet);
    const merge=peers.map(x=>btn({type:'merge_armies',armyId:x.id,intoArmyId:a.id},'MERGE '+x.name)).join('');
    const pending=orders.map(o=>'<div class="row"><div class="main"><b>'+esc(o.type==='reinforce_army'?'Add '+o.count+' '+(UNIT_BY_ID[o.unitId]?.name||o.unitId):o.type.replaceAll('_',' '))+' <span class="pill queued">QUEUED</span></b></div><button class="act" data-a="cancel" data-id="'+esc(o.orderId)+'">UNDO</button></div>').join('');
    return '<div class="army-roster"><div class="roster-summary"><b>'+esc(a.name)+' <button class="phase6-pencil" data-a="rename" data-kind="army" data-id="'+a.id+'" aria-label="Rename army">✎</button></b><b>'+esc(placeName(st,a.territoryId))+'</b><button class="act sm danger disband-small" data-a="order" data-o=\''+JSON.stringify({type:'disband',armyId:a.id})+'\' aria-label="Disband army">DISBAND</button><span>'+ (fleet?unitCount(a.units)+' ships':menOf(a.units,a.hp).toLocaleString()+' / '+menOf(a.units).toLocaleString()+' soldiers')+'</span><span>Morale '+Math.round(a.morale??70)+'% · '+(isArmyInSupply(st,a)?'In supply':'Low supply')+'</span>'+(fleet?'':'<span>'+combatUnitCount(projected)+'/'+org.cap+' combat · '+supportUnitCount(projected)+'/'+org.supportCap+' support</span>')+'</div><div class="sec">COMMAND STAFF</div><div class="roster-staff">'+(!fleet?autoBox(this,'army',a.id):'')+'<button class="commander-select" data-a="choose-commander" data-id="'+a.id+'" aria-label="Choose commander">'+person(gp,fleet?'ADMIRAL':'COMMANDER')+'</button>' +officers.map(g=>person(g,'OFFICER · '+Math.round(officerForceShare(st,a,g.id)*100)+'%')+'<button class="act" data-a="inline-rmjr" data-id="'+a.id+'" data-gp="'+g.id+'">REMOVE</button>').join('')+'</div>'+(org.jrCap>0?'<details class="note"><summary>COMMAND ORGANIZATION · '+esc(formationLabel(st,a))+'</summary>'+commandGroups(st,a).map(g=>'<div class="row"><div class="main"><b>'+esc(st.greatPeople[g.officerId]?.name||'Vacant command')+'</b><span>'+g.ready.toLocaleString()+' / '+g.personnel.toLocaleString()+' personnel · '+Object.entries(g.units).map(([id,n])=>esc(n+' × '+(uniqueUnitFor(st,pid,id)?.name||UNIT_BY_ID[id].name)+' ('+recruitFormation(id)+')')).join(' · ')+'</span></div></div>').join('')+'</details>':'')+
    ''+
    (org.jrCap>officers.length&&options?'<div class="roster-select"><select id="roster-junior" aria-label="Choose officer">'+options+'</select><button class="act" data-a="roster-junior" data-id="'+a.id+'">ADD OFFICER</button></div>':'')+
    '<div class="imperial-roster-columns"><section><div class="sec">ARMY COMPOSITION</div><div class="roster-grid">'+cards+'</div>'+(supportCards?'<div class="sec">ATTACHED SUPPORT</div><div class="roster-grid imperial-support-grid">'+supportCards+'</div>':'')+'</section><section><div class="sec">REINFORCE &amp; RECRUIT</div>'+(validCity?(reserve||'<p class="note">No trained reserves available.</p>')+(train.length?'<div class="acts"><button class="act primary" data-a="roster-recruit-menu" data-id="'+a.id+'" data-t="'+a.territoryId+'">RECRUIT TROOPS</button></div>':'')+'<p class="note">Recruits join this army after training if it remains eligible here; otherwise they stay in the city garrison. Depleted units replenish from manpower on friendly land.</p>':'<p class="note">Move to a friendly, unbesieged city to add or train units.</p>')+'</section></div>'+
    '<div class="acts">'+(!fleet&&!a.levyUntil&&unitCount(a.units)>1?'<button class="act" data-a="split-modal" data-id="'+a.id+'">SPLIT / EDIT</button>':'')+merge+btn({type:'rearm_army',armyId:a.id},'REARM')+'<button class="act" data-a="army-dossier" data-id="'+a.id+'">RECORDS</button><button class="act" data-a="army-view" data-id="'+a.id+'">VIEW MAP</button></div>'+(pending?'<div class="sec">PENDING CHANGES</div>'+pending:'')+'</div>';
  }
  armyReinforcementHtml(a) {
    const st=this.st,pid=this.s.playerId,c=st.cities[a.territoryId];
    if(a.owner!==pid)return '';
    if(!c||st.territories[a.territoryId]?.owner!==pid||c.ruins||c.siege)return '<div class="sec">REINFORCEMENTS</div><p class="note">Move to a friendly city to add trained units.</p>';
    const available=Object.entries(c.garrison||{}).filter(([u,n])=>n>0&&UNIT_BY_ID[u]&&!!UNIT_BY_ID[u].naval===!!isFleet(a)&&!UNIT_BY_ID[u].levy);
    const rows=available.map(([u,n])=>{let max=0;for(let k=1;k<=Math.min(n,20);k++){if(this.probe({type:'reinforce_army',armyId:a.id,unitId:u,count:k})!==true)break;max=k;}return '<div class="row"><div class="main"><b>'+esc(UNIT_BY_ID[u].name)+'</b><span>'+n+' trained in garrison</span></div><button class="act" data-reinforce="'+u+'" data-count="1" '+(max<1?'disabled':'')+'>+1</button>'+(max>1?'<button class="act" data-reinforce="'+u+'" data-count="'+max+'">+'+max+'</button>':'')+'</div>';}).join('');
    return '<div class="sec">REINFORCEMENTS</div>'+(rows||'<p class="note">No compatible trained units in garrison.</p>')+'<div class="acts"><button class="act primary" data-army-recruit>RECRUIT AT THIS CITY</button><button class="act" data-army-manage>COMMAND / ORGANIZE</button></div>';
  }
  openArmyDetailsModal(armyId) {
    const st = this.st, pid = this.s.playerId, a = st.armies?.[armyId];
    if (!a) return;
    const civ = st.civilizations[a.owner];
    const isMine = a.owner === pid;
    const { cap, label: orgLabel } = maxArmyUnits(st, a.owner);
    const supCap = maxSupportUnits(st, a.owner);
    const cCnt = combatUnitCount(a.units), sCnt = supportUnitCount(a.units);
    const tier = armySizeTier(st, a);
    const stats = a.stats || { wins: 0, defeats: 0, kiaInflicted: 0, kiaSuffered: 0, captives: 0 };
    const gp = a.generalId ? st.greatPeople?.[a.generalId] : null;
    const jrCap = maxJuniorCommanders(st, a.owner);
    const jrs = (a.juniorIds || []).map(id => st.greatPeople?.[id]).filter(g => g && g.alive);
    const availJrs = isMine ? Object.values(st.greatPeople || {}).filter(g => g.civId === pid && g.alive && g.id !== a.generalId && !(a.juniorIds || []).includes(g.id)) : [];

    const m = document.createElement('div'); m.className = 'modal';
    const render = () => {
      const curA = this.st.armies?.[armyId]; if (!curA) { m.remove(); return; }
      const curJrs = (curA.juniorIds || []).map(id => this.st.greatPeople?.[id]).filter(g => g && g.alive);
      const curAvail = isMine ? Object.values(this.st.greatPeople || {}).filter(g => g.civId === pid && g.alive && g.id !== curA.generalId && !(curA.juniorIds || []).includes(g.id)) : [];
      const activeEngagement = Object.values(this.st.activeEngagements || {}).find(e => (e.attackerArmyIds || []).includes(curA.id) || (e.defenderArmyIds || []).includes(curA.id));
      const storedPlan = BATTLE_PLANS[curA.battlePlan || 'standard'];
      const activePlan = storedPlan && (!storedPlan.requires || knows(this.st, pid, storedPlan.requires)) ? storedPlan : BATTLE_PLANS.standard;
      const jrHtml = jrCap === 0
        ? `<p class="note">Research <b>Iron Working</b> to unlock 2 Junior Commander slots (commands assigned formations), and <b>Telegraph</b> for 4 slots.</p>`
        : curJrs.map(j => `<div class="row"><div class="main"><b>${esc(j.name)} ${personRankDisplay(j,civ,militaryBranch(curA,UNIT_BY_ID),'officer')}</b><span>${esc(TRAIT_BY_ID[j.trait]?.name || j.trait)} · ${Math.round(officerForceShare(this.st,curA,j.id)*100)}% personnel command · W/L: ${j.stats?.wins || 0}/${j.stats?.defeats || 0}</span></div>${isMine ? `<button class="act" data-rmjr="${j.id}">REMOVE</button>` : ''}</div>`).join('')
          + (isMine && curJrs.length < jrCap && curAvail.length ? `<div class="acts" style="margin-top:6px">${curAvail.slice(0, 4).map(g => `<button class="act primary" data-addjr="${g.id}">+ ASSIGN ${esc(g.name.toUpperCase())}</button>`).join('')}</div>` : '');
      m.innerHTML = `<div class="card"><h2>${esc(curA.name.toUpperCase())}</h2><div class="yr">${esc(orgLabel.toUpperCase())} · ${cCnt}/${cap} COMBAT · ${sCnt}/${supCap} SUPPORT · MAP SIZE TIER ${tier}/5</div>
        <dl class="kv">
          <dt>COMMANDER</dt><dd>${gp ? `${personRankDisplay(gp,civ,militaryBranch(curA,UNIT_BY_ID),'commander')} <b>${esc(gp.name)}</b> (${esc(TRAIT_BY_ID[gp.trait]?.name || gp.trait)})${gp.goldSkill && GOLD_SKILLS[gp.goldSkill] ? ` · <span class="pill ally">${GOLD_SKILLS[gp.goldSkill].icon} ${esc(GOLD_SKILLS[gp.goldSkill].name)}</span>` : ''}` : 'No Main General'}</dd>
          <dt>SUPPLY &amp; SUPPORT</dt><dd>${isArmyInSupply(this.st, curA) ? '<span style="color:#4ade80">✓ In Supply</span>' : '<span style="color:#f59e0b">⚠ Low Supply (progressive combat penalty — restore an operational supply route)</span>'}${hasShoreBombardment(this.st, curA.owner, curA.territoryId) ? ' · <span class="pill ally">⚓ SHORE BOMBARDMENT (+15%)</span>' : ''}</dd>
          <dt>RECORD</dt><dd><b>${stats.wins}W – ${stats.defeats}L</b> · Enemy KIA: ${stats.kiaInflicted.toLocaleString()} · Own KIA: ${stats.kiaSuffered.toLocaleString()} · Captives: ${stats.captives.toLocaleString()}</dd>
          ${activeEngagement ? `<dt>ACTIVE ENGAGEMENT</dt><dd>Round ${activeEngagement.rounds} · ${esc(BATTLE_PHASES[activeEngagement.phase]?.name || 'Engagement')} · ${activeEngagement.naval ? 'NAVAL' : 'LAND'} · ${activeEngagement.phaseDepth || 1}-stage depth</dd>` : ''}
          <dt>MORALE</dt><dd>${Math.round(curA.morale ?? 70)} / 100</dd><dt>COMBAT RESOLVE</dt><dd>${Math.round(curA.combatResolve ?? 70)} / 100</dd><dt>FATIGUE</dt><dd>${Math.round(curA.fatigue ?? 0)} / 100</dd><dt>WITHDRAWAL</dt><dd>${Math.round(curA.withdrawalCapability ?? 50)} / 100</dd><dt>${isFleet(curA)?'CREW':isAirGroup(curA)?'AIR PERSONNEL':'MANPOWER'}</dt><dd>${isFleet(curA)?countArmiesMen([curA]).toLocaleString():menOf(curA.units, curA.hp).toLocaleString()} ${isFleet(curA)?'crew':isAirGroup(curA)?'personnel':'soldiers'} · Strength ${Math.round(unitsStrength(this.st, curA.owner, curA.units, { attacking: true, army: curA,naval:isFleet(curA),air:isAirGroup(curA) }))}</dd>
        </dl>
        ${isMine&&!isFleet(curA)&&!isAirGroup(curA) ? `<div class="sec">TACTICAL BATTLE PLAN</div><div class="acts">${Object.values(BATTLE_PLANS).filter(bp => !bp.requires || knows(this.st, pid, bp.requires)).map(bp => `<button class="act ${(curA.battlePlan || 'standard') === bp.id ? 'primary' : ''}" data-bplan="${bp.id}" title="${esc(bp.desc)}">${bp.icon} ${esc(bp.name.toUpperCase())}</button>${optionHelp(bp.name, bp.desc)}`).join('')}</div><p class="note">${esc(activePlan?.desc || '')}</p>` : ''}
        ${isMine ? `<div class="sec">WITHDRAWAL ROUTES</div><div class="acts">${(isFleet(curA) ? fleetNeighbors(this.st, pid, curA.territoryId, friendlyPort(this.st, pid)) : (terr(curA.territoryId)?.adj || [])).filter(tid => { if (isFleet(curA)) return isZone(tid) ? !Object.values(this.st.armies || {}).some(enemy => enemy.id !== curA.id && isFleet(enemy) && enemy.territoryId === tid && atWar(this.st, pid, enemy.owner)) : friendlyPort(this.st, pid)(tid); const owner = this.st.territories[tid]?.owner; return !owner || owner === pid || allied(this.st, pid, owner); }).slice(0, 5).map(tid => `<button class="act" data-retreat="${tid}">↩ RETREAT TO ${esc(placeName(this.st, tid).toUpperCase())}</button>`).join('') || '<p class="note">No safe adjacent retreat route.</p>'}</div>` : ''}
        <div class="sec">JUNIOR COMMANDERS (${curJrs.length}/${jrCap})</div>${jrHtml || '<p class="note">No junior commanders assigned.</p>'}
        ${this.armyReinforcementHtml(curA)}
        <div class="sec">REGIMENTS &amp; RANKS</div>${armyUnitStripHtml(curA.units, civ, UNIT_BY_ID, (u) => uniqueUnitFor(this.st, curA.owner, u), curA, menPerUnit)}
        <div class="acts" style="justify-content:center;margin-top:10px"><button class="act primary" data-x="close">CLOSE</button></div></div>`;
    };
    render();
    m.addEventListener('click', e => {
      const reinforce=e.target.closest('[data-reinforce]');
      if(reinforce){this.order({type:'reinforce_army',armyId,unitId:reinforce.dataset.reinforce,count:Number(reinforce.dataset.count)},'Reinforcements will join at End Turn.');render();return;}
      if(e.target.closest('[data-army-manage]')){m.remove();this.onArmyTap(armyId);this.tab.army='org';this.renderSheet();return;}
      if(e.target.closest('[data-army-recruit]')){const tid=this.st.armies[armyId]?.territoryId;if(!tid)return;this.recruitDestination=armyId;m.remove();this.panel='cityview';this.cityView=tid;this.$('sheet-tabs').innerHTML='';this.$('sheet-title').textContent='Recruit · '+this.st.cities[tid].name;this.rerenderCity=()=>{this.$('sheet-b').innerHTML=this.vRecruit(tid);};this.rerenderCity();this.$('sheet').classList.add('open');this.applySnap(false);return;}
      const bpBtn = e.target.closest('[data-bplan]');
      if (bpBtn) {
        const res = this.s.commitImmediate(d => setArmyBattlePlan(d, pid, armyId, bpBtn.dataset.bplan));
        this.toast(res.ok ? res.summary : res.reason, !res.ok);
        if (res.ok) { this.refresh(); render(); }
        return;
      }
      const retreatBtn = e.target.closest('[data-retreat]');
      if (retreatBtn) {
        const targetId = retreatBtn.dataset.retreat;
        const res = this.s.commitImmediate(d => {
          const army = d.armies[armyId];
          if (!army || army.owner !== pid) return { ok: false, reason: 'Army not found.' };
          const owner = d.territories[targetId]?.owner;
          if (owner && owner !== pid && !allied(d, pid, owner)) return { ok: false, reason: 'Retreat destination is no longer safe.' };
          const legal = validateOrder({ type: 'army_move', civId: pid, armyId, stance: 'retreat', targetId }, d);
          if (legal !== true) return { ok: false, reason: typeof legal === 'string' ? legal : 'Withdrawal route is unavailable.' };
          army.order = { stance: 'retreat', targetId };
          army.auto = false;
          return { ok: true, summary: `${army.name} ordered to withdraw to ${placeName(d, targetId)}.` };
        });
        this.toast(res.ok ? res.summary : res.reason, !res.ok);
        if (res.ok) { this.refresh(); render(); }
        return;
      }
      const add = e.target.closest('[data-addjr]');
      if (add) {
        const res = this.s.commitImmediate(d => assignJuniorCommander(d, pid, armyId, add.dataset.addjr));
        this.toast(res.ok ? res.summary : res.reason, !res.ok);
        if (res.ok) { this.refresh(); render(); }
        return;
      }
      const rm = e.target.closest('[data-rmjr]');
      if (rm) {
        const res = this.s.commitImmediate(d => removeJuniorCommander(d, pid, armyId, rm.dataset.rmjr));
        this.toast(res.ok ? res.summary : res.reason, !res.ok);
        if (res.ok) { this.refresh(); render(); }
        return;
      }
      if (e.target.closest('[data-x]')) m.remove();
    });
    this.root.append(m);
  }

  /** Build 3.2: Unified Tap-Any-Resource Empire Ledger & Stats Hub (4 Tabs + Progressive Known Nations Intel). */
  openResourceDetails(key){
    const st=this.st,pid=this.s.playerId,res=st.resources[pid],y=realmYield(st,pid),pace=civPace(st,pid);
    const base={food:[y.food*pace,(y.foodUse+y.upkeepFood)*pace],wood:[y.wood*pace,0],stone:[y.stone*pace,0],gold:[y.gold*pace,y.upkeepGold*pace],manpower:[y.manpower*pace,0],influence:[y.influence*pace,0]};
    const si=strategicIncome(st,pid),strategic=STRATEGIC.find(x=>x.id===key),pair=base[key]||(strategic?[si.income[key]||0,si.burn[key]||0]:null);if(!pair)return;
    const [income,outgoing]=pair,net=income-outgoing,label=RESOURCE_LABELS[key]||strategic?.name||key;
    const queued=committed(st,pid,this.s.pending)[key]||0;
    const unit=key==='manpower'?'k':'';
    const additional=key==='influence'?'<dt>CAPACITY</dt><dd>'+fmt(influenceCap(st,pid))+'</dd><dt>USES</dt><dd>Laws, decrees, statecraft and diplomacy</dd>':key==='manpower'?'<dt>USES</dt><dd>Recruitment and military reinforcements</dd>':'';
    this.modal(label.toUpperCase(),'RESOURCE LEDGER','<dl class="kv"><dt>STOCK</dt><dd>'+fmt(res[key]||0)+unit+'</dd><dt>INCOME / TURN</dt><dd>+'+fmt(income)+unit+'</dd><dt>ONGOING UPKEEP / TURN</dt><dd>−'+fmt(outgoing)+unit+'</dd><dt>NET / TURN</dt><dd>'+(net>=0?'+':'')+fmt(net)+unit+'</dd><dt>QUEUED ORDERS</dt><dd>−'+fmt(queued)+unit+'</dd><dt>UNCOMMITTED STOCK</dt><dd>'+fmt((res[key]||0)-queued)+unit+'</dd>'+additional+'</dl>',[['CLOSE',null],['FULL LEDGER',()=>this.openLedgerModal('resources')]]);
  }
  /** Buy 500 units of wood or stone by the shipload. */
  materialsButton(id) {
    const st = this.st, pid = this.s.playerId; if (!MATERIALS.price[id] || !knows(st, pid, MATERIALS.requires)) return '';
    const q = buyMaterials(st, pid, id, 5, storeCap(st, pid) - (st.resources[pid][id] || 0), true);
    return ` <button class="act" data-a="buy-materials" data-res="${id}" ${q.ok ? '' : 'disabled'}>BUY 500 (${fmt(materialsCost(st, pid, id, 5))}g)</button>${q.ok ? '' : `<small class="why">${esc(q.reason)}</small>`}`;
  }
  phase7MarketDetails() {
    const st=this.st,pid=this.s.playerId,civ=this.player();
    const marketButton = (id, qty, buy = false, income = null) => { const q = buy ? quoteStrategicPurchase(st, pid, id, qty, this.s.pending, income) : quoteResourceSale(st, pid, id, qty, this.s.pending, income); const price = buy ? strategicPurchaseCost(st,pid,id,qty) : marketSalePrice(id) * qty; return `<button class="act" data-a="${buy ? 'buy-strategic' : 'sell-resource'}" data-res="${id}" data-qty="${qty}" ${q.ok ? '' : 'disabled'}>${buy ? 'BUY' : 'SELL'} ${qty} (${price}g)</button>${q.ok ? '' : '<small class="why">'+esc(q.reason)+'</small>'}`; };
    return `${knows(st, pid, 'currency') ? '<div class="sec">SURPLUS MARKET</div><p class="note">Sell spare materials for gold. Pending orders are protected.</p><dl class="kv">' + ['food','wood','stone'].map(k => '<dt>' + RESOURCE_LABELS[k].toUpperCase() + '</dt><dd>' + fmt(st.resources[pid][k]) + ' stored · ' + marketButton(k, 10) + this.materialsButton(k) + '</dd>').join('') + '</dl>' : ''}
        ${(() => { const si = strategicIncome(st, pid); const rows = STRATEGIC.filter(x => si.revealed.includes(x.id)); if (!rows.length) return ''; const hasMkt = knows(st, pid, 'currency'); return `<div class="sec">STRATEGIC RESOURCES${hasMkt ? ' &amp; MARKET' : ''}</div><dl class="kv">${rows.map(x => { return `<dt>${x.icon} ${x.name.toUpperCase()}</dt><dd>${fmt(st.resources[pid][x.id] || 0)}/${si.cap[x.id]} · +${fmt(si.income[x.id])} (${si.deposits[x.id]} dep)${si.burn[x.id] ? ` · −${fmt(si.burn[x.id])} burn` : ''}${civ.shortages?.[x.id] ? ' · <span class="why">SHORTAGE</span>' : ''}${hasMkt ? ` ${marketButton(x.id, 5, true, si)} ${marketButton(x.id, 5, false, si)}` : ' · <span class="why">Research Currency for market</span>'}</dd>`; }).join('')}</dl>${fuelContractsHtml(st, pid)}`; })()}
        ${st.piracy?.active ? `<div class="sec">MARITIME PIRACY</div><p class="note">${pirateEraInfo(st.calendar.eraId).icon} <b>${esc(pirateEraInfo(st.calendar.eraId).name)}</b> threat in your waters: <b>${st.piracy.byCiv?.[pid] || 0}%</b>. At 25%+ they skim your treasury, at 40%+ they cut sea-trade income, at 60%+ they raid your coast. Pressure grows with sea trade, ports and unrest; fleets at sea, harbours, Hunt the Pirates and Letters of Marque (Decisions), the Coastal Watch law and naval techs push them back. <button class="act primary" data-a="anti-piracy">ANTI-PIRACY CHARTER (90g · ✶12)</button></p>` : ''}`;
  }
  openLedgerModal(startTab = 'resources') {
    let tab = startTab === 'intel' ? 'resources' : startTab;
    const m = document.createElement('div'); m.className = 'modal';
    const render = () => {
      const st = this.st, pid = this.s.playerId, civ = st.civilizations[pid], res = st.resources[pid];
      const pace = civPace(st, this.s.playerId), y = realmYield(st, pid);
      const netFood = (y.food - y.foodUse - y.upkeepFood) * pace;
      const netGold = (y.gold - y.upkeepGold) * pace;
      const arrow = (v) => v > 0.05 ? '<span style="color:#4ade80">▲</span>' : v < -0.05 ? '<span style="color:#f87171">▼</span>' : '•';
      let body = '';
      if (tab === 'resources') {
        body = `<dl class="kv">
          <dt>🌾 FOOD</dt><dd>${arrow(netFood)} Stock <b>${fmt(res.food)} / ${fmt(nationalFoodCap(st,pid,y.pop))}</b> · +${fmt(y.food * pace)} farms − ${fmt((y.foodUse + y.upkeepFood) * pace)} pop/armies = <b>${netFood >= 0 ? '+' : ''}${fmt(netFood)}/turn</b></dd>
          <dt>🪙 GOLD</dt><dd>${arrow(netGold)} Treasury <b>${fmt(res.gold)}</b> · +${fmt((y.gold - y.trade) * pace)} tax/colonies + ${fmt(y.trade * pace)} trade − ${fmt((y.upkeepGold - (y.programmeGold || 0) - (y.developmentGold || 0)) * pace)} upkeep${y.developmentGold ? ` − ${fmt(y.developmentGold * pace)} development` : ''}${y.programmeGold ? ` − ${fmt(y.programmeGold * pace)} programmes` : ''} = <b>${netGold >= 0 ? '+' : ''}${fmt(netGold)}/turn</b></dd>
          <dt>🪵 WOOD</dt><dd>${arrow(y.wood)} Stock <b>${fmt(res.wood)} / ${fmt(storeCap(st,pid))}</b> · +${fmt(y.wood * pace)}/turn</dd>
          <dt>🪨 STONE</dt><dd>${arrow(y.stone)} Stock <b>${fmt(res.stone)} / ${fmt(storeCap(st,pid))}</b> · +${fmt(y.stone * pace)}/turn</dd>
          <dt>👥 MANPOWER</dt><dd>${arrow(y.manpower)} Pool <b>${fmt(res.manpower)}k</b> · +${fmt(y.manpower * pace)}k/turn</dd>
          <dt>📜 RESEARCH</dt><dd>${arrow(y.research)} <b>+${fmt(researchPointsPerTurn(st,pid,y))} RP/turn</b> (${st.research[pid]?.known?.length || 0} techs known)</dd>
          <dt>✶ INFLUENCE</dt><dd>${arrow(y.influence)} Stock <b>${fmt(res.influence)}</b> · +${fmt(y.influence * pace)}/turn</dd>
        </dl>`
        +'<div class="row"><div class="main"><b>INSTITUTIONAL CORRUPTION</b><span>'+corruptionOf(st,pid)+'% · Gold leakage '+fmt((y.corruptionLoss||0)*pace)+'/turn. See Stability for causes and reforms.</span></div></div>'+this.treasuryHtml()+this.phase7MarketDetails()+'<details class="phase7-trade-ledger"><summary>Trade routes</summary>'+this.vTrade()+'</details>';
      } else if (tab === 'spending') {
        body = spendingPageHtml(st, pid, this.optionCtx());
      } else if (tab === 'nation') {
        const s = civ.stats || { wins: 0, defeats: 0, kiaInflicted: 0, kiaSuffered: 0, captives: 0 };
        const totB = s.wins + s.defeats;
        const wr = totB ? Math.round((s.wins / totB) * 100) : 0;
        const terrs = Object.values(st.territories).filter(t => t.owner === pid).length;
        const uu=nationUniqueUnit(st,pid),node=currentNode(st,pid),over=overlordOf(st,pid),vassals=vassalsOf(st,pid);
        body = `<dl class="kv"><dt>HERITAGE</dt><dd>${esc(civ.people)}${node?' → '+esc(TRANSFORMATION_BY_ID[node]?.name):''}</dd><dt>GOVERNMENT</dt><dd>${esc(GOVERNMENT_BY_ID[civ.government]?.name)}</dd>${uu?`<dt>UNIQUE UNIT</dt><dd>${esc(uu.name)} · ${esc(uuBonusText(uu))}${uu.summary?' — '+esc(uu.summary):''}</dd>`:''}${civ.faith?`<dt>FAITH</dt><dd>${esc(FAITH_BY_ID[civ.faith]?.name)}</dd>`:''}${over?`<dt>OVERLORD</dt><dd>${esc(st.civilizations[over]?.displayName)} · tribute ${fmt(civ.tributePaid||0)}</dd>`:''}${vassals.length?`<dt>VASSALS</dt><dd>${vassals.map(v=>esc(st.civilizations[v]?.displayName)).join(', ')} · tribute ${fmt(vassals.reduce((n,v)=>n+(st.civilizations[v]?.tributePaid||0),0))}</dd>`:''}${civ.scoreParts?`<dt>LEGACY BREAKDOWN</dt><dd>Military ${civ.scoreParts.military} · Economy ${civ.scoreParts.economy} · Influence ${civ.scoreParts.influence}</dd>`:''}
          <dt>BATTLES</dt><dd><b>${s.wins} Wins – ${s.defeats} Defeats</b> (${wr}% win rate across ${totB} engagements)</dd>
          <dt>ENEMY KIA</dt><dd><b>${s.kiaInflicted.toLocaleString()}</b> enemy soldiers eliminated</dd>
          <dt>WAR LOSSES</dt><dd><b>${s.kiaSuffered.toLocaleString()}</b> own soldiers lost in battle</dd>
          <dt>CAPTIVES</dt><dd><b>${s.captives.toLocaleString()}</b> prisoners taken</dd>
          <dt>WAR EXHAUSTION</dt><dd><b>${Math.round(civ.warExhaustion || 0)}%</b> ${(civ.warExhaustion || 0) >= 25 ? `<span style="color:#f87171">(−${Math.min(12, Math.floor((civ.warExhaustion || 0) / 8))} stability, −${Math.floor((civ.warExhaustion || 0) / 10)}% gold)</span>` : '<span style="color:#4ade80">(Home front steady)</span>'}</dd>
          <dt>REALM</dt><dd>${terrs} territories · ${pplN(peopleOf(st, pid))} population · Stability ${nationStability(st, pid)} · Legacy ${civ.score}</dd>
        </dl>`;
      } else if (tab === 'military') {
        const myArmies = Object.values(st.armies || {}).filter(a => a.owner === pid);
        const myCmds = Object.values(st.greatPeople || {}).filter(g => g.civId === pid && g.alive && (g.role === 'general' || g.role === 'junior_commander' || g.commanderRank));
        body = `<div class="sec">ARMIES (${myArmies.length})</div>`
          + (myArmies.map(a => { const s = a.stats || { wins: 0, defeats: 0, kiaInflicted: 0, kiaSuffered: 0 }; return `<div class="row"><div class="main"><b>${esc(a.name)}</b><span>${unitCount(a.units)} units · ${s.wins}W–${s.defeats}L · KIA +${s.kiaInflicted.toLocaleString()} / −${s.kiaSuffered.toLocaleString()}</span></div><button class="act" data-adet="${a.id}">DETAILS</button></div>`; }).join('') || '<p class="note">No field armies.</p>')
          + `<div class="sec">COMMANDERS &amp; JUNIOR OFFICERS (${myCmds.length})</div>`
          + (myCmds.map(g => { const s = g.stats || { wins: 0, defeats: 0, kiaInflicted: 0 }; return `<div class="row"><div class="main"><b>${esc(g.name)} ${personRankDisplay(g,st.civilizations[g.civId],militaryBranch(st.armies[g.assignment],UNIT_BY_ID))}</b><span>${g.role === 'junior_commander' ? 'Junior Officer' : g.role==='general'||g.role==='front_commander'?'Commander':'Reserve veteran'} · ${s.wins}W–${s.defeats}L · ${s.kiaInflicted.toLocaleString()} enemy KIA</span></div></div>`; }).join('') || '<p class="note">No active commanders yet.</p>');
      } else if (tab === 'heroes') {
        const heroes = st.hallOfHeroes?.[pid] || [];
        body = `<p class="note">Hall of Heroes preserves your fallen ranked Generals &amp; Junior Commanders for eternity.</p>`
          + (heroes.length
            ? heroes.map(h => `<div class="row"><div class="main"><b>${esc(h.name)} ${rankDisplay(h.rankTrack||'commander',h.commanderRank,{...this.player(),eraId:h.rankEra||this.player().eraId,cultureId:h.rankCulture||this.player().cultureId,government:h.rankGovernment||this.player().government},h.rankBranch||'army')}</b><span>${esc(TRAIT_BY_ID[h.trait]?.name || h.trait)}${h.goldSkill && GOLD_SKILLS[h.goldSkill] ? ` · ${GOLD_SKILLS[h.goldSkill].icon} ${esc(GOLD_SKILLS[h.goldSkill].name)}` : ''} · ${h.wins}W–${h.defeats}L · ${h.kiaInflicted.toLocaleString()} enemy KIA · Passed ${esc(h.year)}</span></div></div>`).join('')
            : '<p class="note">No fallen heroes archived yet. Commanders who earn Silver or Gold Stars are enshrined here when they pass.</p>');
      } else {
        const rivals = Object.values(st.civilizations || {}).filter(c => c.alive && c.id !== pid && !c.isTribe);
        body = `<p class="note">More intelligence unlocks as you sign Trade agreements, research Statecraft/Radar/Satellites, or run Spy Networks.</p>`
          + rivals.map(c => {
            const it = intelTierFor(st, pid, c.id);
            const terrs = Object.values(st.territories).filter(t => t.owner === c.id).length;
            const pop = fmt(popOf(st, c.id)) + 'k';
            const mil = Math.round(Object.values(st.armies || {}).filter(a => a.owner === c.id).reduce((sum, a) => sum + unitsStrength(st, c.id, a.units), 0));
            const gold = fmt(st.resources[c.id]?.gold || 0);
            const techs = st.research[c.id]?.known?.length || 0;
            const cs = c.stats || { wins: 0, defeats: 0 };
            return `<div class="row"><div class="main"><b>${esc(c.displayName)} <span class="pill">${esc(ERA_BY_ID[c.eraId]?.name || c.eraId)}</span> <span class="pill">INTEL T${it}</span></b><span>Land: ${terrs}${it >= 2 ? ` · Pop: ${pop} · Mil: ${mil}` : ' · Pop/Mil: ?'}${it >= 3 ? ` · Gold: ${gold} · Techs: ${techs} · W/L: ${cs.wins}/${cs.defeats}` : ' · Econ/Tech: ?'}</span></div></div>`;
          }).join('') || '<p class="note">No rival nations discovered yet.</p>';
      }
      const guide={resources:["Resource ledger","Compare stock, income, ongoing upkeep and net change per turn. Negative net means reserves are shrinking. Change available tax rates, review debt and trade, or buy and sell eligible resources."],nation:["National records","Review your heritage, government, faith, relationships, battle record and war exhaustion. These are campaign statistics; use Realm and Diplomacy to change policy."],military:["Military records","Compare formations and commanders by unit counts and battle records. DETAILS opens the selected formation; use its organization or orders to manage it."],heroes:["Hall of Heroes","Review fallen decorated officers and their career achievements. This archive records qualifying service automatically; there is nothing to purchase or activate here."],spending:["Spending","Ways to use a full treasury: yearly programmes, soldiers for hire, overtime, great projects and provinces for sale. Each opens with its technology and orders are carried out when the turn ends."]}[tab];
      const old = m.querySelector('.ledger-body'), keep = old?.dataset.tab === tab ? old.scrollTop : 0;
      m.innerHTML = `<div class="card"><h2>EMPIRE LEDGER &amp; STATS ${guide?optionHelp(...guide):""}</h2>
        <div class="acts" style="justify-content:center;margin-bottom:8px">
          <button class="act ${tab === 'resources' ? 'primary' : ''}" data-ltab="resources">RESOURCES</button>
          <button class="act ${tab === 'nation' ? 'primary' : ''}" data-ltab="nation">NATION</button>
          <button class="act ${tab === 'military' ? 'primary' : ''}" data-ltab="military">ARMIES</button>
          <button class="act ${tab === 'heroes' ? 'primary' : ''}" data-ltab="heroes">HEROES</button>
          <button class="act ${tab === 'spending' ? 'primary' : ''}" data-ltab="spending">SPENDING</button>
        </div>
        <div class="ledger-body" data-tab="${tab}" style="max-height:58vh;overflow:auto">${body}</div>
        <div class="acts" style="justify-content:center;margin-top:10px"><button class="act" data-x="handbook">HANDBOOK</button><button class="act primary" data-x="close">CLOSE</button></div></div>`;
      if (keep) m.querySelector('.ledger-body').scrollTop = keep;
    };
    render();
    m.addEventListener('change', e => {
      const t = e.target;
      if (t.matches('[data-programme]')) { this.order({ type: 'set_programme', programmeId: t.dataset.programme, level: Number(t.value) }); render(); return; }
      if (!t.matches('[data-treasury-rate]')) return;
      this.order({ type: 'set_tax', kind: t.dataset.treasuryRate, rate: Number(t.value) });
      render();
    });
    m.addEventListener('click', e => {
      const lt = e.target.closest('[data-ltab]'); if (lt) { tab = lt.dataset.ltab; render(); return; }
      const cancel = e.target.closest('[data-a="cancel"]');
      if (cancel) { this.s.cancel(cancel.dataset.id); this.refresh(); render(); return; }
      const treasuryOrder = e.target.closest('[data-a="order"]');
      if (treasuryOrder && !treasuryOrder.disabled) {
        this.order(JSON.parse(treasuryOrder.dataset.o)); render(); return;
      }
      const market=e.target.closest('[data-a="sell-resource"],[data-a="buy-strategic"],[data-a="fuel-contracts"],[data-a="buy-materials"],[data-a="anti-piracy"]');if(market&&!market.disabled){this.onSheetClick(e);render();return;}
      const nation=e.target.closest('[data-a="nation"]');if(nation){m.remove();this.selCiv=nation.dataset.c;this.tab.diplomacy='all';this.openPanel('diplomacy');return;}
      const ad = e.target.closest('[data-adet]'); if (ad) { m.remove(); this.openArmyDetailsModal(ad.dataset.adet); return; }
      const x = e.target.closest('[data-x]'); if (!x) return;
      m.remove();
      if (x.dataset.x === 'history') { this.openPanel('history'); return; }
      if (x.dataset.x === 'timelapse') { this.openTimelapseModal(); return; }
      if (x.dataset.x === 'handbook') this.handbook();
    });
    this.root.append(m);
  }

  /** In-game menu option buttons: each one flips its own preference and relabels itself. */
  togglePref(p) {
    const P = this.prefs, k = p.dataset.pref, onOff = (v) => (v ? 'ON' : 'OFF');
    if(k==='advisorLevel'){const next=ADVISOR_LEVELS[(ADVISOR_LEVELS.indexOf(advisorLevel(P.advisorLevel))+1)%ADVISOR_LEVELS.length];this.advisor?.setLevel(next);p.textContent=ADVISOR_LABELS[next];}
    else if (k === 'music') {
      const steps = [[false, P.musicVol || 25], [true, 25], [true, 50], [true, 85]];
      const i = !P.music ? 0 : (P.musicVol ?? 25) <= 25 ? 1 : (P.musicVol ?? 25) <= 50 ? 2 : 3;
      const [on, v] = steps[(i + 1) % 4]; P.music = on; P.musicVol = v; applyMusicPrefs(P); p.textContent = this.musicWord();
    } else if (k === 'orient') {
      const modes = ['auto', 'landscape', 'portrait']; const next = modes[(modes.indexOf(P.orient || 'auto') + 1) % 3];
      P.orient = next; p.textContent = next.toUpperCase();
      document.documentElement.classList.toggle('force-portrait', next === 'portrait'); document.documentElement.classList.toggle('force-landscape', next === 'landscape');
      if (screen.orientation?.lock && next !== 'auto') screen.orientation.lock(next).catch(() => {}); else if (screen.orientation?.unlock && next === 'auto') { try { screen.orientation.unlock(); } catch { } }
      window.dispatchEvent(new Event('resize'));
    } else if (k === 'text') { P.textSize = ((P.textSize || 0) + 1) % 3; p.textContent = ['NORMAL', 'LARGE', 'LARGER'][P.textSize]; this.applyAccess(); }
    else if (k === 'cinematics') { P.cinematics = P.cinematics === false; p.textContent = onOff(P.cinematics !== false); }
    else if (k === 'motion') { P.motion = !P.motion; p.textContent = onOff(P.motion); this.applyAccess(); }
    else if (k === 'mapfx') { P.mapFx = P.mapFx === false; p.textContent = P.mapFx === false ? 'MINIMAL' : 'FULL'; this.map?.setFxMode?.(P.mapFx === false || P.motion ? 'minimal' : 'full'); }
    else if (k === 'tilt') { this.map.tiltOn = !this.map.tiltOn; P.tilt = this.map.tiltOn; this.map.dirty = true; p.textContent = onOff(this.map.tiltOn); }
    else if (k === 'sfx') { P.sfx = P.sfx === false; p.textContent = onOff(P.sfx !== false); }
    else if (k === 'basicCounters') { P.basicCounters = !P.basicCounters; this.map.basicCounters = P.basicCounters; this.map.dirty = true; p.textContent = P.basicCounters ? 'BASIC (FAST)' : 'ILLUSTRATED'; }
    else if (k === 'accessibleColors') { P.accessibleColors = !P.accessibleColors; p.textContent = onOff(P.accessibleColors); this.applyAccess(); }
    else if (k === 'turnReports') { P.turnReports = P.turnReports === false; p.textContent = onOff(P.turnReports !== false); }
    P.save?.();
  }
  startingGuide() { this.advisor?.choose(); }
  closeCampaignMenu(){this.root.querySelector('.campaign-menu-flyout')?.remove();this.$('campaign-menu')?.setAttribute('aria-expanded','false');}
  gameMenu(){
    if(this.root.querySelector('.campaign-menu-flyout')){this.closeCampaignMenu();return;}
    this.setPlay(0);
    const m=document.createElement('div');m.className='campaign-menu-flyout';m.setAttribute('role','dialog');m.setAttribute('aria-label','Campaign menu');
    const items=[['victory','Victory Paths'],['saves','Save / Load'],['tutorial','Tutorial'],['handbook','How to Play'],['options','Options'],['history','World History'],['timelapse','Timelapse'],['era-map','Era Map'],['credits','Credits'],['exit','Exit']];
    m.innerHTML=items.map(([id,label])=>id==='history'?'<div class="phase7-menu-pair"><button data-menu-action="history">World History</button><button data-menu-action="timelapse">Timelapse</button></div>':id==='timelapse'?'':'<button data-menu-action="'+id+'" class="'+(id==='victory'?'gold':'')+'">'+label+'</button>').join('');
    m.addEventListener('click',e=>{const k=e.target.closest('[data-menu-action]')?.dataset.menuAction;if(!k)return;this.closeCampaignMenu();
      if(k==='victory'||k==='history'){this.openPanel(k);}
      else if(k==='saves')this.openSaveLoad();
      else if(k==='tutorial')this.startingGuide();
      else if(k==='handbook')this.handbook();
      else if(k==='options')this.openGameOptions();
      else if(k==='timelapse')this.openTimelapseModal();
      else if(k==='era-map'){this.openPanel('era-map');}
      else if(k==='credits')this.modal('CREDITS','Honor of Empires','<p class="note">Genesis Entertainment · '+esc(BUILD_INFO.label)+'</p>',[['CLOSE',null]]);
      else if(k==='exit')this.modal('RETURN TO MAIN MENU?','','<p class="note">Save your campaign and return to the title screen.</p>',[['CANCEL',null],['SAVE & EXIT',async()=>{try{await this.saveRepository.saveAutosave(this.s);this.onExitToMenu();}catch(err){this.toast('Autosave failed: '+err.message,true);}}]]);
    });
    this.root.append(m);this.$('campaign-menu')?.setAttribute('aria-expanded','true');
  }
  async openSaveLoad(){
    const slots=await this.saveRepository.getManualSlots();
    const records=(await this.saveRepository.getAutosaves()).filter(Boolean);
    const m=document.createElement('div');m.className='modal';
    const rows=slots.map((rec,i)=>'<div class="row"><div class="main"><b>SLOT '+(i+1)+'</b><span>'+esc(rec?.metadata?.nation||'Empty')+(rec?.metadata?' · turn '+(rec.metadata.turn??0):'')+'</span></div><button class="act" data-save="'+(i+1)+'">SAVE</button>'+(rec?'<button class="act" data-load="'+esc(rec.id)+'">LOAD</button>':'')+'</div>').join('');
    const other=records.map(rec=>'<div class="row"><div class="main"><b>'+esc(rec.metadata?.nation||rec.id)+'</b><span>'+esc(rec.id)+' · turn '+(rec.metadata?.turn??0)+'</span></div><button class="act" data-load="'+esc(rec.id)+'">LOAD</button></div>').join('');
    m.innerHTML='<div class="card"><h2>SAVE / LOAD</h2><details class="save-slot-group"><summary class="sec">10 MANUAL SLOTS</summary>'+rows+'</details>'+(other?'<details class="save-slot-group" open><summary class="sec">AUTOSAVES</summary>'+other+'</details>':'')+'<div class="acts"><button class="act primary" data-x="close">CLOSE</button></div></div>';
    m.addEventListener('click',async e=>{const sb=e.target.closest('[data-save]'),lb=e.target.closest('[data-load]');if(sb){const slot=Number(sb.dataset.save),existing=await this.saveRepository.getRecord('manual:'+slot);if(existing&&sb.dataset.confirm!=='1'){sb.dataset.confirm='1';sb.textContent='OVERWRITE?';return;}try{await this.saveRepository.saveManual(slot,this.s,{overwrite:!!existing});m.remove();this.toast('Saved to slot '+slot+'.');}catch(err){this.toast('Save failed: '+err.message,true);}return;}
    if(lb){if(lb.dataset.confirm!=='1'){lb.dataset.confirm='1';lb.textContent='CONFIRM LOAD';return;}const env=await this.saveRepository.getEnvelope(lb.dataset.load);if(!env||env.corrupt){this.toast('Cannot read save.',true);return;}if(this.onLoadSlot){m.remove();await this.onLoadSlot(lb.dataset.load);}return;}
    if(e.target.closest('[data-x]'))m.remove();});this.root.append(m);
  }
  openGameOptions(){
    const m=document.createElement('div');m.className='modal';
    m.innerHTML=`<div class="card"><h2>OPTIONS</h2>
      <div class="sec">OPTIONS</div>
      <div class="row"><div class="main"><b>ADVISOR GUIDANCE</b>${optionHelp("Advisor guidance","Full setup and milestones, advanced milestones only, or off. Reopen Tutorial from the campaign menu.")}</div><button class="act" data-pref="advisorLevel">${ADVISOR_LABELS[advisorLevel(this.prefs.advisorLevel)]}</button></div>
      <div class="row"><div class="main"><b>ACCESSIBLE MAP COLORS</b>${optionHelp('Accessible map colors', 'Your realm is blue, enemies orange, allies teal, neutral nations use high-contrast colors. National flags are unchanged.')}</div><button class="act" data-pref="accessibleColors">${this.prefs.accessibleColors ? 'ON' : 'OFF'}</button></div>
      <div class="row"><div class="main"><b>MAP COUNTERS</b>${optionHelp("MAP COUNTERS", "Switch between detailed illustrated unit silhouettes (Tanks, Samurai, Redcoats, Walkers) and fast classic NATO counters.")}</div><button class="act" data-pref="basicCounters">${this.prefs.basicCounters ? 'BASIC (FAST)' : 'ILLUSTRATED'}</button></div>
      <div class="row"><div class="main"><b>CINEMATICS</b>${optionHelp("CINEMATICS", "Play short atmospheric video clips on War, Peace Treaties, Wonders, Era Advances, and Orbital Strikes.")}</div><button class="act" data-pref="cinematics">${this.prefs.cinematics === false ? 'OFF' : 'ON'}</button></div>
      <div class="row"><div class="main"><b>ACTION SFX</b>${optionHelp("ACTION SFX", "Tactile sound cues on major military and diplomatic commands.")}</div><button class="act" data-pref="sfx">${this.prefs.sfx === false ? 'OFF' : 'ON'}</button></div>
      <div class="row"><div class="main"><b>TURN REPORTS</b>${optionHelp("TURN REPORTS", "Show a summary after each turn")}</div><button class="act" data-pref="turnReports">${this.prefs.turnReports === false ? 'OFF' : 'ON'}</button></div>
      <div class="row"><div class="main"><b>MUSIC</b>${optionHelp("MUSIC", "Era music: calm in peace, stirring in war")}</div><button class="act" data-pref="music">${this.musicWord()}</button></div>
      <div class="row"><div class="main"><b>MAP TILT</b>${optionHelp("MAP TILT", "Tilt the map when zoomed in close")}</div><button class="act" data-pref="tilt">${this.map.tiltOn ? 'ON' : 'OFF'}</button></div>
      <div class="row"><div class="main"><b>SCREEN LAYOUT</b>${optionHelp("SCREEN LAYOUT", "Switch between Auto, Landscape, or Portrait")}</div><button class="act" data-pref="orient">${(this.prefs.orient || 'auto').toUpperCase()}</button></div>
      <div class="row"><div class="main"><b>TEXT SIZE</b>${optionHelp("TEXT SIZE", "Larger text in panels and cards")}</div><button class="act" data-pref="text">${['NORMAL', 'LARGE', 'LARGER'][this.prefs.textSize || 0]}</button></div>
      <div class="row"><div class="main"><b>REDUCE MOTION</b>${optionHelp("REDUCE MOTION", "Fewer animations and smooth moves")}</div><button class="act" data-pref="motion">${this.prefs.motion ? 'ON' : 'OFF'}</button></div>
      <div class="row"><div class="main"><b>MAP EFFECTS</b>${optionHelp("MAP EFFECTS", "Battle sparks, siege smoke, marching orders, moving trade. Minimal saves battery")}</div><button class="act" data-pref="mapfx">${this.prefs.mapFx === false ? 'MINIMAL' : 'FULL'}</button></div>

      <div class="acts"><button class="act" data-x="report">REPORT A PROBLEM</button><button class="act primary" data-x="close">RETURN</button></div><p class="note">${esc(BUILD_INFO.label)}</p></div>`;
    m.addEventListener('click',e=>{const p=e.target.closest('[data-pref]');if(p){this.togglePref(p);return;}const x=e.target.closest('[data-x]');if(x){m.remove();if(x.dataset.x==='report')openProblemReport({session:this.s,makeSave:()=>encodeSession(this.s).text});}});this.root.append(m);
  }
}


function unitList(units) { return Object.entries(units || {}).filter(([, n]) => n > 0).map(([u, n]) => `${n} ${UNIT_BY_ID[u]?.name ?? u}`).join(', '); }
export function siegeBox(st, city, t) {
  const by = st.civilizations[city.siege.by];
  const hp = Math.round(city.wallHp ?? 100);
  const supplied = hasHarbor(st, t.id) && !t.blockadedBy;
  return `<div class="sec">SIEGE</div><div class="acts"><button class="act primary" data-a="open-siege-deck" data-t="${esc(city.territoryId)}">COMMAND THE SIEGE</button></div><div class="siege-banner"><span class="siege-emblem" aria-hidden="true">⚔</span><span>BESIEGED · TURN ${city.siege.turns}</span></div><dl class="kv"><dt>BESIEGER</dt><dd class="flag-inline">${by ? flagSvg(by, 'sm') : ''}${esc(by?.displayName)}</dd>${city.walls ? `<dt>WALLS</dt><dd>${WALL_NAME[city.walls]}<div class="bar"><i style="width:${hp}%"></i></div>${hp > 0 ? `${hp}% standing` : '<span class="why">BREACHED</span>'}</dd>` : '<dt>WALLS</dt><dd>None — the city can be stormed at once</dd>'}<dt>FOOD</dt><dd>${fmt(Math.max(0, city.foodStore ?? 0))} left${supplied ? ' · supplied by sea' : t.blockadedBy ? ' · <span class="why">blockaded</span>' : ''}</dd></dl>`;
}
/** Automation state of a territory or army, as the player sees it: on (a leader runs it), pending (set this turn), or off. */
function autoState(ui, kind, id) {
  const st = ui.st;
  if (kind === 'terr') {
    const t = st.territories[id], on = !!(t.automation && t.governorId);
    const pend = ui.pendingFor(p => p.type === 'set_automation' && p.territoryId === id);
    return { on: pend.length ? !!pend[pend.length - 1].enabled : on, pending: pend.length > 0, leader: t.governorId ? st.greatPeople[t.governorId] : null };
  }
  const a = st.armies[id], on = !!(a.automationOverride ?? (a.auto || st.civilizations[a.owner]?.automationPolicy?.military));
  const pend = ui.pendingFor(p => p.type === 'set_army_auto' && p.armyId === id);
  return { on: pend.length ? !!pend[pend.length - 1].enabled : on, pending: pend.length > 0, leader: a.generalId ? st.greatPeople[a.generalId] : null };
}
/** The tick box beside a name: ticked = a leader runs it. Ticking takes you to Great People to choose the leader. */
function autoBox(ui, kind, id) {
  const S = autoState(ui, kind, id);
  return `<button class="chk ${S.on ? 'on' : ''}${S.pending ? ' pend' : ''}" role="checkbox" aria-checked="${S.on}" aria-label="${kind === 'terr' ? 'Governor runs this territory' : 'General commands this army'}" title="${S.on ? (S.leader?.alive ? 'Automation enabled. Tap to take control.' : 'Automation enabled; awaiting commander. Tap to disable.') : 'You control this. Tap to enable automation.'}" data-a="auto-toggle" data-kind="${kind}" data-id="${id}">${S.on ? '✓' : ''}</button>`;
}
function armyRow(st, a, pid, withGoto, ui) {
  const civ = st.civilizations[a.owner];
  const gp = a.generalId ? st.greatPeople[a.generalId] : null;
  return `<div class="row army-row-art">${ui && a.owner === pid ? autoBox(ui, 'army', a.id) : ''}${gp ? `<div class="gp-frame sm${gp.historical ? ' leg' : ''}"><img onerror="this.style.display='none'" src="${portraitArt(gp, civ)}" alt="" loading="lazy"></div>` : ''}<div class="main"><b class="flag-inline">${flagSvg(civ, 'sm')}${esc(a.name.toUpperCase())}${ui && a.owner === pid && autoState(ui, 'army', a.id).on ? ' <span class="pill ally">AUTO</span>' : ''}${a.owner !== pid && atWar(st, pid, a.owner) ? ' <span class="pill war">ENEMY</span>' : ''}</b><span>${esc(civ.displayName)} · ${unitList(a.units)}${a.order ? ` · ${(isFleet(a) ? FLEET_STANCE : STANCE)[a.order.stance]} → ${esc(placeName(st, a.order.targetId))}` : ''}</span></div>${withGoto ? `<button class="act" data-a="army-view" data-id="${a.id}">VIEW</button>` : ''}<button class="act" data-a="army-details" data-id="${a.id}">DETAILS</button><button class="act ${a.owner === pid ? 'primary' : ''}" data-a="army" data-id="${a.id}">${a.owner === pid ? 'COMMAND' : 'INSPECT'}</button></div>`;
}
function cultureName(st, t) { if (t.cultureId === 'player') return st.civilizations[st.playerCivilizationId].displayName; return CULTURE_BY_ID[t.cultureId]?.name ?? t.cultureId; }
const FXN = { role_inf: '% infantry', role_cav: '% cavalry', role_lightcav: '% light cavalry', role_ranged: '% archers & gunmen', role_spear: '% spears & pikes', role_siege: '% siege engines', role_art: '% artillery', role_armor: '% armour', role_elephant: '% war elephants', navalPct: '% naval strength', siegePct: '% siege', airPct: '% air power', spacePct: '% from space', launchPct: '% launch cost', colonialPct: '% colonial goods', airDefence: '% air defence', capacityPct: '% capacity', gold: ' gold', stone: ' stone', foodPct: '% food', woodPct: '% wood', stonePct: '% stone', goldPct: '% gold', researchPct: '% research', manpowerPct: '% manpower', attackPct: '% attack', defensePct: '% defence', tradePct: '% trade', growthPct: '% growth', mountedCostPct: '% mounted cost', upkeepPct: '% upkeep', stability: ' stability', influence: ' influence/yr', integration: ' integration/yr', buildSpeed: '% build speed', growth: '% growth/yr', research: ' research/yr', walls: ' walls', siege: '% siege', speed: ' speed', mountedPct: '% mounted', conversion: ' conversion', leviesPct: '% levies', tolerance: ' tolerance', tradeRoutes: ' trade route', faith: ' faith', harbor: ' harbor', warExhaustionPct: '% war exhaustion gain', piracyPct: '% pirate pressure', disasterPct: '% disaster harm', fuelPct: '% fuel burned', recruitCostPct: '% land unit gold cost', fuelCap: ' strategic storage', storeCap: ' wood & stone storage', quarantine: ' quarantine' };
const yieldText = (y, lv) => Object.entries(y).map(([k, v]) => `+${Math.round(v * lv * 10) / 10} ${k}`).join(' · ');
export const faithColor = (f) => !f ? '#777' : f.grey ? 'hsl(0,0%,62%)' : `hsl(${f.hue},${f.folk ? 28 : 50}%,${f.folk ? 50 : 55}%)`;
const cityTabs = (tid, on) => `<div class="ctabs" data-city-help-page="${on}"><button data-a="city" data-t="${tid}" class="${on === 'build' || on === 'wonders' ? 'on' : ''}">BUILD</button><button data-a="recruit-menu" data-t="${tid}" class="${on === 'recruit' ? 'on' : ''}">GARRISON</button><button data-a="city-expansion" data-t="${tid}" class="${on === 'expansion' || on === 'towns' ? 'on' : ''}">EXPAND</button></div>`;
/** A building's icon, by what it does. */
/** What a technology opens: buildings, units, governments, laws, systems of the age, strategic resources. */
let UNLOCK_INDEX = null;
function ensureUnlockIndex() {
  if (UNLOCK_INDEX) return UNLOCK_INDEX;
  UNLOCK_INDEX = {};
  const slot = (t) => (UNLOCK_INDEX[t] ??= { systems: [], defenses: [], support: [], units: [], govs: [], laws: [], decisions: [], buildings: [], wonders: [], resources: [] });
  for (const [tid, list] of Object.entries(TECH_SYSTEM_UNLOCKS)) for (const s of list) slot(tid).systems.push(s);
  for (const e of ERAS) for (const x of e.systems || []) if (x.tech && !x.resource) { const s = slot(x.tech).systems; if (!s.some(v => v.toLowerCase().includes(x.name.toLowerCase()))) s.push(x.name); }
  for (const fw of FIELD_WORKS) if (fw.requires) slot(fw.requires).defenses.push(`${fw.icon} ${fw.name}`);
  for (const cl of CITY_LEVELS) if (cl.requires) slot(cl.requires).buildings.push(`${cl.name} (City Tier ${cl.level})`);
  for (const u of UNITS) if (u.requires) { if (u.role === 'support') slot(u.requires).support.push(u.name); else slot(u.requires).units.push(u.name); }
  for (const g of GOVERNMENTS) if (g.requires) slot(g.requires).govs.push(g.name + ' (Government)');
  for (const l of LAWS) if (l.requires) slot(l.requires).laws.push(l.name + ' (Law)');
  for (const d of DECISIONS) if (d.requires && !d.hidden) slot(d.requires).decisions.push(d.name + ' (Decision)');
  for (const b of Object.values(BUILDING_BY_ID)) if (b.requires) slot(b.requires).buildings.push(b.name);
  for (const w of WONDERS) if (w.requires) slot(w.requires).wonders.push(`★ ${w.name}`);
  for (const r of STRATEGIC) if (r.reveal) slot(r.reveal).resources.push(r.name + ' deposits');
  return UNLOCK_INDEX;
}
function techUnlockSummary(id, st = null, pid = null) {
  const idx = ensureUnlockIndex();
  const base = idx[id] || { systems: [], defenses: [], support: [], units: [], govs: [], laws: [], decisions: [], buildings: [], wonders: [], resources: [] };
  const cus = (st && pid) ? culturalUniquesForTech(st, pid, id, UNIT_BY_ID).map(cu => `${cu.name} (replaces ${UNIT_BY_ID[cu.replaces]?.name || cu.replaces})`) : [];
  return {
    cultural: [...new Set(cus)],
    systems: [...new Set(base.systems)],
    defenses: [...new Set(base.defenses)],
    support: [...new Set(base.support)],
    units: [...new Set(base.units)],
    govs: [...new Set(base.govs)],
    laws: [...new Set(base.laws)],
    decisions: [...new Set(base.decisions)],
    buildings: [...new Set(base.buildings)],
    wonders: [...new Set(base.wonders)],
    resources: [...new Set(base.resources)],
  };
}
function techUnlocks(id, st = null, pid = null) {
  const u = techUnlockSummary(id, st, pid);
  return [...u.cultural, ...u.systems, ...u.defenses, ...u.support, ...u.units, ...u.govs, ...u.laws, ...u.decisions, ...u.buildings, ...u.wonders, ...u.resources];
}
const bIcon = (b) => b ? buildingIcon(b) : '▦';
function fx(e) { return Object.entries(e || {}).filter(([k, v]) => typeof v === 'number').map(([k, v]) => `${v > 0 ? '+' : ''}${v}${FXN[k] ?? ' ' + k}`).join(', ') || '—'; }
