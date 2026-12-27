/**
 * Honor of Empires — Build 2.0 Government-Driven Leadership & Politics Engine.
 * Your active Government determines the live political mini-system:
 *  - Dynastic (Monarchy, Feudal, Absolute, Constitutional, Autocratic, Theocracy):
 *      Ruling Dynasty bloodline, Sovereign, Family Members, 1-tap Designate Heir (Rome: Total War style),
 *      Royal Match, and Adopt Veteran General.
 *  - Democratic / Republican (Republic, City-State, Democratic Republic):
 *      Term-based Elections, 3 Political Factions (Civic Reformers, National Hawks, Mercantile Coalition),
 *      Candidate Endorsements & Approval Rating.
 *  - Clan / Tribal (Clan Council, Warlord Rule, Khaganate, Chiefdom):
 *      Chieftain/Khan, Clan Unity meter, Call Assembly & Name Champion Successor.
 *  - Regime / Directorate (Vanguard State, Military Junta, Corporate Directorate):
 *      Supreme Leader/CEO, 3 Power Blocs, Loyalty balance & Directive Shift.
 *  - Galactic / Neural (Planetary Hegemony, Neural Consensus):
 *      Arch-Chancellor / Core Matrix, Sector Mandate & Grand Directive.
 */
import { CULTURES } from '../data/cultures.js';
import { nationNamesFor } from '../data/nation_names.js';
import { generatedPersonIdentity } from '../data/person_identity.js';
import { terr } from './world.js';
import { hashString } from './util.js';
import { campaignOf } from '../data/active_map.js';
import { ISLES_RULERS } from '../data/isles_campaign.js';

export const GOV_SYSTEM_OF = {
  tribal_council: 'clan',
  tribal_despotism: 'clan',
  tribal_horde: 'clan',
  chiefdom: 'clan',
  monarchy: 'dynasty',
  feudal_monarchy: 'dynasty',
  absolute_monarchy: 'dynasty',
  constitutional_monarchy: 'dynasty',
  despotic_empire: 'dynasty',
  theocracy: 'dynasty',
  republic: 'democracy',
  city_state: 'democracy',
  democratic_republic: 'democracy',
  vanguard_state: 'regime',
  military_junta: 'regime',
  corporate_directorate: 'regime',
  planetary_hegemony: 'galactic',
  synth_collective: 'galactic',
};

export const LEADER_TRAITS = [
  { id: 'just',        name: 'The Just',        effects: { stability: 6, influence: 0.3 },        text: '+6 stability, +0.3 influence/yr' },
  { id: 'conqueror',   name: 'The Conqueror',   effects: { attackPct: 10, manpowerPct: 10 },      text: '+10% attack, +10% manpower' },
  { id: 'builder',     name: 'The Builder',     effects: { buildSpeed: 20, goldPct: 8 },          text: '+20% build speed, +8% gold' },
  { id: 'scholar',     name: 'The Wise',        effects: { researchPct: 15, influence: 0.2 },     text: '+15% research, +0.2 influence/yr' },
  { id: 'merchant',    name: 'The Magnificent', effects: { goldPct: 15, tradePct: 20 },           text: '+15% gold, +20% trade' },
  { id: 'defender',    name: 'The Iron-Willed', effects: { defensePct: 12, stability: 4, warExhaustionPct: -15 }, text: '+12% defence, +4 stability, war exhaustion builds 15% slower' },
  { id: 'reformer',    name: 'The Reformer',    effects: { researchPct: 10, buildSpeed: 15 },     text: '+10% research, +15% build speed' },
  { id: 'diplomat',    name: 'The Peacemaker',  effects: { influence: 0.6, tradePct: 15 },        text: '+0.6 influence/yr, +15% trade' },
];
export const LEADER_TRAIT_BY_ID = Object.fromEntries(LEADER_TRAITS.map(t => [t.id, t]));

export const ELECTION_PARTIES = [
  { id: 'reformers',   name: 'Civic Reformers',      icon: '📜', effects: { researchPct: 15, stability: 5 },       text: '+15% research, +5 stability' },
  { id: 'hawks',       name: 'National Hawks',       icon: '⚔', effects: { attackPct: 12, manpowerPct: 15, warExhaustionPct: -15 }, text: '+12% attack, +15% manpower, war exhaustion builds 15% slower' },
  { id: 'merchants',   name: 'Mercantile Coalition', icon: '💰', effects: { goldPct: 15, tradePct: 25, buildSpeed: 10 }, text: '+15% gold, +25% trade, +10% build speed' },
];
export const PARTY_BY_ID = Object.fromEntries(ELECTION_PARTIES.map(p => [p.id, p]));

export const DIRECTIVES = [
  { id: 'expansion',  name: 'Imperial Expansion',   icon: '⚔', effects: { attackPct: 12, manpowerPct: 15, warExhaustionPct: -15 }, text: '+12% attack, +15% manpower, war exhaustion builds 15% slower' },
  { id: 'prosperity', name: 'Industrial Prosperity',icon: '🏛', effects: { goldPct: 15, buildSpeed: 20 },         text: '+15% gold, +20% build speed' },
  { id: 'science',    name: 'Frontier Science',     icon: '✦', effects: { researchPct: 20, influence: 0.4 },     text: '+20% research, +0.4 influence/yr' },
];
export const DIRECTIVE_BY_ID = Object.fromEntries(DIRECTIVES.map(d => [d.id, d]));

function pickName(civ, seed) {
  const home = civ?.capitalId ? terr(civ.capitalId) : null, nation = { civ, country: home?.country };
  const cult = CULTURES.find(c => c.id === civ?.cultureId) || CULTURES.find(c => c.id === home?.cultureId);
  return generatedPersonIdentity(cult?.id || 'celtic', hashString(`ruler|${civ?.id}|${seed}`), null, nation).name;
}

export function makePerson(civ, seed, age, role = 'heir') {
  const tr = LEADER_TRAITS[Math.abs(seed * 7 + 3) % LEADER_TRAITS.length];
  return {
    id: `ldr_${Math.abs(seed).toString(36)}_${age}`,
    name: pickName(civ, seed),
    age,
    traitId: tr.id,
    role,
    legitimacy: 70 + (Math.abs(seed) % 25),
  };
}

export function govSystemOf(civ) {
  return GOV_SYSTEM_OF[civ?.government || 'tribal_council'] || 'clan';
}

/* ---------- Meters, timed modifiers and cooldowns (1.1 governance pass) ----------
 * Every system has one meter: Legitimacy (dynasty), Unity (clan), Approval (democracy) or Bloc Loyalty (regime).
 * Meters drift each turn toward a level set by the realm's stability, so actions matter but do not stack forever.
 * High meters grant bonuses, low ones cost stability. Actions grant timed modifiers that the stability
 * calculation reads, and each action has a cooldown. */
export const METER_OF = { dynasty: 'legitimacy', clan: 'unity', democracy: 'approval', regime: 'blocLoyalty', galactic: 'blocLoyalty' };
export const METER_LABEL = { legitimacy: 'Legitimacy', unity: 'Clan Unity', approval: 'Approval', blocLoyalty: 'Bloc Loyalty' };
export const ACTION_COOLDOWN = {
  royal_match: 8, royal_tournament: 6, adopt_gp: 12, campaign_speech: 2, public_rally: 5, nominate_gp: 6,
  clan_assembly: 6, war_feast: 8, gift_giving: 6, sell_bonds: 8, call_court: 10, set_directive: 6, party_purge: 10, five_year_plan: 10, snap_election: 10,
};
export const METER_HIGH = {
  legitimacy: { stability: 4, influence: 0.25 },
  unity: { attackPct: 6, stability: 3 },
  approval: { researchPct: 8, influence: 0.3 },
  blocLoyalty: { buildSpeed: 10, stability: 4 },
};
export const METER_LOW = {
  legitimacy: { stability: -8, influence: -0.2 },
  unity: { stability: -6, attackPct: -5 },
  approval: { stability: -6, goldPct: -5 },
  blocLoyalty: { stability: -8, goldPct: -10 },
};
const clamp100 = (x) => Math.max(0, Math.min(100, Math.round(x)));
export function bump(g, meter, d) { g[meter] = clamp100((g[meter] ?? 70) + d); return g[meter]; }
export function addMod(state, g, id, turns, effects) {
  g.mods = (g.mods || []).filter(m => m.until > (state.turn || 0) && m.id !== id);
  g.mods.push({ id, until: (state.turn || 0) + turns, effects });
}
function cooldownLeft(state, g, action) {
  const cd = ACTION_COOLDOWN[action]; const last = g.cooldowns?.[action];
  return cd && last != null ? Math.max(0, last + cd - (state.turn || 0)) : 0;
}
function useAction(state, g, action) { g.cooldowns ??= {}; g.cooldowns[action] = state.turn || 0; }
/** Deterministic 0..1 roll for one decision (same campaign, turn and choice: same result). */
export function roll(...parts) {
  let h = 2166136261 >>> 0; const s = parts.join('|');
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0) / 4294967296;
}
/** Chance (0.1..0.92) that the candidate you back wins: approval and campaign momentum decide it. */
export function electionChance(g) {
  return Math.max(0.1, Math.min(0.92, 0.3 + ((g.approval ?? 70) - 50) / 80 + (g.campaignBoost || 0) / 100));
}

/** Ensure a civilization has an initialized governance record matching its current government. */
export function ensureGovernance(state, civId) {
  state.governance ??= {};
  const civ = state.civilizations?.[civId];
  if (!civ) return null;
  const sys = govSystemOf(civ);
  let g = state.governance[civId];
  const seedBase = (civId.length * 131 + (state.turn || 1) * 37 + (civ.displayName?.length || 5) * 17);

  if (!g) {
    const ruler = makePerson(civ, seedBase, 32, 'ruler');
    const dynName = `House of ${ruler.name.split(' ')[0]}`;
    g = state.governance[civId] = {
      system: sys,
      dynastyName: dynName,
      ruler,
      heirs: [
        makePerson(civ, seedBase + 11, 18, 'heir'),
        makePerson(civ, seedBase + 29, 14, 'heir'),
      ],
      designatedHeirId: null,
      legitimacy: 82,
      unity: 80,
      partyId: 'reformers',
      nextElectionTurn: (state.turn || 0) + 5,
      electionDue: false,
      candidates: [],
      approval: 74,
      directiveId: 'prosperity',
      blocLoyalty: 78,
    };
    const past = campaignOf(state) === 'isles' && !(state.turn > 1) && ISLES_RULERS[civ.displayName];
    if (past) {
      [g.ruler, ...g.heirs].forEach((p, i) => { p.name = past[i * 2]; p.age = past[i * 2 + 1]; });
      g.dynastyName = `House of ${/ I$/.test(past[0]) ? 'Plantagenet' : past[0].replace(/^\S+ (Og )?/, '')}`;
    }
    g.designatedHeirId = g.heirs[0].id;
  }

  // Sync system type if the player changed their government
  if (g.system !== sys) {
    g.system = sys;
    if (sys === 'dynasty' && (!g.heirs || !g.heirs.length)) {
      g.heirs = [makePerson(civ, seedBase + 13, 19, 'heir'), makePerson(civ, seedBase + 31, 15, 'heir')];
      g.designatedHeirId = g.heirs[0].id;
    }
    if (sys === 'democracy') {
      g.nextElectionTurn = (state.turn || 0) + 4;
      g.electionDue = false;
      g.candidates = buildCandidates(civ, seedBase);
    }
  }
  return g;
}

function buildCandidates(civ, seed) {
  return ELECTION_PARTIES.map((p, i) => ({
    id: `cand_${p.id}_${Math.abs(seed + i * 19)}`,
    name: pickName(civ, seed + i * 23 + 5),
    partyId: p.id,
    traitId: LEADER_TRAITS[Math.abs(seed + i * 11) % LEADER_TRAITS.length].id,
    age: 34 + (Math.abs(seed + i * 7) % 20),
  }));
}

/** Return active empire-wide modifier effects from your current Ruler / Party / Directive. */
export function governanceEffects(state, civId) {
  const g = state.governance?.[civId];
  if (!g) return {};
  const out = {};
  const add = (eff) => { for (const [k, v] of Object.entries(eff || {})) if (typeof v === 'number') out[k] = (out[k] || 0) + v; };
  if (g.ruler?.traitId) add(LEADER_TRAIT_BY_ID[g.ruler.traitId]?.effects);
  if (g.system === 'democracy' && g.partyId) add(PARTY_BY_ID[g.partyId]?.effects);
  if ((g.system === 'regime' || g.system === 'galactic') && g.directiveId) add(DIRECTIVE_BY_ID[g.directiveId]?.effects);
  const meter = METER_OF[g.system];
  if (meter) { const v = g[meter] ?? 70; if (v >= 80) add(METER_HIGH[meter]); else if (v < 40) add(METER_LOW[meter]); }
  for (const m of g.mods || []) if (m.until > (state.turn || 0)) add(m.effects);
  if (g.purgePenaltyUntil && g.purgePenaltyUntil > (state.turn || 0)) out.researchPct = (out.researchPct || 0) - 10;
  if (g.fiveYearPlan && g.fiveYearUntil > (state.turn || 0)) {
    if (g.fiveYearPlan === 'industry') { out.stonePct = (out.stonePct || 0) + 30; out.buildSpeed = (out.buildSpeed || 0) + 30; }
    else if (g.fiveYearPlan === 'harvest') { out.foodPct = (out.foodPct || 0) + 25; }
    else if (g.fiveYearPlan === 'mobilisation') { out.manpowerPct = (out.manpowerPct || 0) + 30; }
  }
  return out;
}

/** Advance rulers, dynasties, heirs, and democratic election cycles each turn. */
export function advanceGovernance(state, newsFn, court = null) {
  const pid = state.playerCivilizationId;
  for (const civ of Object.values(state.civilizations || {})) {
    if (!civ.alive) continue;
    const first = !state.governance?.[civ.id], g = ensureGovernance(state, civ.id);
    if (!g) continue;
    if (first && court && civ.id === pid && campaignOf(state) !== 'isles') { if ((state.settings?.startEra ?? 'ancient') === 'ancient' || !court.seat) court.open(state, pid, 'founding'); else court.seat(state, pid); } // a new people chooses its first head of state; an old nation has one already

    // Age ruler & heirs gently (1–3 years per turn capped so rulers last ~15–25 turns)
    const ageStep = civ.eraId === 'ancient' ? 3 : civ.eraId === 'bronze' ? 2 : 1;
    if (g.ruler) g.ruler.age += ageStep;
    for (const h of g.heirs || []) h.age += ageStep;

    // Severe sustained instability can actually reach the low-meter threshold;
    // a stable realm recovers gradually, never by more than two points per turn.
    const meter = METER_OF[g.system];
    if (meter) {
      const target = 30 + clamp100(civ.stability ?? 60) * 0.6; const v = g[meter] ?? 70;
      g[meter] = clamp100(v + Math.max(-2, Math.min(2, target - v)));
    }
    g.mods = (g.mods || []).filter(m => m.until > (state.turn || 0));
    if (civ.id !== pid) aiGovernance(state, civ, g);
    movePublicMood(state, civ, g);
    // a ruler who is one of the great people lives and dies as they do
    const gpRuler = g.ruler?.gpId, gone = gpRuler && state.greatPeople?.[gpRuler]?.alive === false || gpRuler && !state.greatPeople?.[gpRuler];
    if (gone) g.ruler.age = 99; else if (gpRuler) g.ruler.age = Math.min(66, g.ruler.age);
    if (court && civ.id === pid && g.court) continue; // the seat is being decided
    if (court && civ.id === pid && g.ruler?.age >= 68 && g.system !== 'democracy' && ((state.turn + civ.id.length) % 4 === 0 || g.ruler.age >= 76)) {
      newsFn?.({ kind: 'politics', text: `${g.ruler.name} of ${civ.displayName} is dead. The seat stands empty.`, civIds: [pid], importance: 3, public: true });
      const before = g[meter] ?? 70; if (before < 40) addMod(state, g, 'succession_crisis', 6, { stability: -10 }); else if (before >= 80) addMod(state, g, 'smooth_succession', 4, { stability: 4 });
      court.open(state, pid, 'death'); g.ruler.age = 60; continue;
    }
    if (gone && g.system === 'democracy') { g.ruler.age = 60; delete g.ruler.gpId; g.nextElectionTurn = state.turn; }
    if (g.system === 'dynasty' || g.system === 'clan') {
      // Natural succession around age 66–76
      if (g.ruler && g.ruler.age >= 68 && ((state.turn + civ.id.length) % 4 === 0 || g.ruler.age >= 76)) {
        const oldName = g.ruler.name;
        const next = (g.heirs || []).find(h => h.id === g.designatedHeirId) || (g.heirs || [])[0] || makePerson(civ, state.turn * 41 + civ.id.length, 26, 'ruler');
        g.heirs = (g.heirs || []).filter(h => h.id !== next.id);
        g.ruler = { ...next, role: 'ruler' };
        if (g.heirs.length < 2) g.heirs.push(makePerson(civ, state.turn * 53 + g.heirs.length * 17, 16, 'heir'));
        g.designatedHeirId = g.heirs[0]?.id || null;
        const before = g[meter] ?? 70;
        let note = '';
        if (before < 40) { addMod(state, g, 'succession_crisis', 6, { stability: -10 }); note = ' A succession crisis shakes the realm (−10 stability for 6 turns).'; }
        else if (before >= 80) { addMod(state, g, 'smooth_succession', 4, { stability: 4 }); note = ' The succession is smooth (+4 stability for 4 turns).'; }
        bump(g, meter, before < 40 ? 10 : 2);
        newsFn?.({ kind: 'politics', text: `${oldName} has passed. ${g.ruler.name} (${LEADER_TRAIT_BY_ID[g.ruler.traitId]?.name || ''}) ascends as the new ruler of ${civ.displayName}.${note}`, civIds: [civ.id], importance: civ.id === pid ? 3 : 1, public: true });
      }
    } else if (g.system === 'regime' || (g.system === 'galactic' && civ.government !== 'synth_collective')) {
      // Directorate leadership changes use the existing loyalty meter and timed modifiers.
      // A contested handover is avoidable through stable government and available loyalty actions.
      if (g.ruler && g.ruler.age >= 68 && ((state.turn + civ.id.length) % 4 === 0 || g.ruler.age >= 76)) {
        const oldName = g.ruler.name;
        const before = g.blocLoyalty ?? 70;
        const seed = Math.floor(roll(state.meta?.seed ?? '', civ.id, state.turn, 'directorate_succession') * 1000000000);
        g.ruler = makePerson(civ, seed, 38 + seed % 15, 'ruler');
        const contested = before < 40;
        if (contested) addMod(state, g, 'directorate_contest', 6, { stability: -8 });
        else if (before >= 80) addMod(state, g, 'directorate_mandate', 4, { stability: 4 });
        bump(g, 'blocLoyalty', contested ? 8 : 2);
        const note = contested ? ' Rival blocs contest the handover (−8 stability for 6 turns).' : before >= 80 ? ' The blocs support an orderly handover (+4 stability for 4 turns).' : '';
        newsFn?.({ kind: 'politics', text: `${oldName} leaves office. ${g.ruler.name} takes leadership of ${civ.displayName}.${note}`, civIds: [civ.id], importance: civ.id === pid ? 3 : 1, public: true });
      }
    } else if (g.system === 'democracy') {
      if (g.electionDue && civ.id === pid && (state.turn || 0) >= (g.nextElectionTurn || 0) + 3) {
        // the player let the vote run its course: the incumbents keep power only with the people behind them
        const r = resolveElection(state, civ, g, null);
        if (newsFn) newsFn({ kind: 'politics', text: r.summary, civIds: [pid], importance: 3 });
      } else if (!g.electionDue && (state.turn || 0) >= (g.nextElectionTurn || 0)) {
        const seed = (state.turn || 1) * 71 + civ.id.length * 13;
        g.candidates = buildCandidates(civ, seed);
        if (civ.id === pid) {
          g.electionDue = true; court?.open(state, pid, 'term');
          if (newsFn) newsFn({ kind: 'politics', text: `National Elections are underway in ${civ.displayName}! The nation waits for your voice.`, civIds: [pid], importance: 3 });
        } else {
          // Same approval, incumbency, outcome effects and cooldown as an unattended player election.
          const result=resolveElection(state,civ,g,null);
          newsFn?.({kind:'politics',text:result.summary,civIds:[civ.id],importance:1,public:true});
        }
      }
    }
  }
}

/** What each order of state lives on. Land won or lost and war itself move the mood of a nation in a different way. */
export const MOOD = {
  clan: { won: 4, lost: -5, war: 1, peace: 0, words: ['Land won', 'Land lost', 'War'] }, dynasty: { won: 3, lost: -4, war: 0, peace: 0, words: ['Land won', 'Land lost', 'Long peace'] },
  democracy: { won: 1, lost: -6, war: -1, peace: 1, words: ['Peace', 'Land lost', 'War'] }, regime: { won: 4, lost: -7, war: 0, peace: 0, words: ['Land won', 'Land lost', ''] }, galactic: { won: 2, lost: -5, war: -1, peace: 1, words: ['Peace', 'Land lost', 'War'] },
};
function movePublicMood(state, civ, g) {
  const M = MOOD[g.system], meter = METER_OF[g.system]; if (!M || !meter || civ.isTribe) return; const land = Object.values(state.territories).reduce((n, t) => n + (t.owner === civ.id ? 1 : 0), 0), war = Object.entries(state.diplomacy || {}).some(([k, r]) => r.status === 'war' && k.split('|').includes(civ.id));
  if (g.land != null) { const d = land - g.land; const step = (d > 0 ? Math.min(2, d) * M.won : d < 0 ? Math.max(-2, d) * -M.lost : 0) + (war ? M.war : M.peace); if (step) bump(g, meter, step); g.moved = step; }
  g.land = land;
}

/** Decide an election. `backedId`: the candidate the nation campaigns for (null: no endorsement). */
function resolveElection(state, civ, g, backedId) {
  const cands = (g.candidates && g.candidates.length) ? g.candidates : ELECTION_PARTIES.map(p => ({ id: 'snap_' + p.id, name: p.name + ' Nominee', partyId: p.id, traitId: 'reformer', age: 42 }));
  const backed = cands.find(c => c.id === backedId) || cands.find(c => c.partyId === g.partyId) || cands[0];
  const chance = backedId ? electionChance(g) : Math.max(0.15, Math.min(0.85, ((g.approval ?? 70) - 25) / 60));
  const won = roll(state.meta?.seed ?? '', civ.id, state.turn || 0, backed.id) < chance;
  const rivals = cands.filter(c => c.id !== backed.id);
  const winner = won || !rivals.length ? backed : rivals[Math.floor(roll(civ.id, state.turn || 0, 'rival') * rivals.length)];
  g.ruler = { id: winner.id, name: winner.name, age: winner.age, traitId: winner.traitId, role: 'ruler' };
  g.partyId = winner.partyId;
  g.nextElectionTurn = (state.turn || 0) + 8;
  g.electionDue = false;
  g.campaignBoost = 0;
  g.approval = clamp100(won ? Math.max(g.approval ?? 60, 62) + 6 : 55);
  if (won) addMod(state, g, 'mandate', 5, { stability: 5 });
  const pct = Math.round(chance * 100);
  return { ok: true, won, summary: won
    ? `${winner.name} (${PARTY_BY_ID[winner.partyId]?.name}) wins the election (${pct}% odds) and leads ${civ.displayName} with a fresh mandate (+5 stability for 5 turns).`
    : `${backedId ? `${backed.name} loses` : 'The incumbents lose'} the election (${pct}% odds). ${winner.name} (${PARTY_BY_ID[winner.partyId]?.name}) now leads ${civ.displayName}.` };
}

/** AI rulers use the same actions as the player, mostly to steady a shaky realm. */
function aiGovernance(state, civ, g) {
  const res = state.resources?.[civ.id]; if (!res || civ.isTribe) return;
  const meter = METER_OF[g.system]; const low = (g[meter] ?? 70) < 55 || (civ.stability ?? 70) < 50;
  if (!low) return;
  const pick = { dynasty: 'royal_tournament', clan: 'clan_assembly', democracy: 'public_rally', regime: 'party_purge', galactic: 'party_purge' }[g.system];
  if (pick && !cooldownLeft(state, g, pick) && (res.gold || 0) > 150 && (res.influence || 0) > 25) runGovernanceAction(state, civ.id, pick, {});
}

/** 1-Tap Governance Actions (executed via session.commitImmediate). */
export function runGovernanceAction(state, civId, action, payload = {}) {
  const civ = state.civilizations?.[civId];
  if (!civ?.alive) return { ok: false, reason: 'Your civilization is no longer active.' };
  const g = ensureGovernance(state, civId);
  const res = state.resources?.[civId];
  if (!g || !res) return { ok: false, reason: 'Governance unavailable.' };
  const allowedSystems = {
    designate_heir: ['dynasty', 'clan'], royal_match: ['dynasty'], adopt_gp: ['dynasty'],
    elect_candidate: ['democracy'], clan_assembly: ['clan'], set_directive: ['regime', 'galactic'],
    campaign_speech: ['democracy'], public_rally: ['democracy'], nominate_gp: ['democracy'], royal_tournament: ['dynasty'],
    war_feast: ['clan'], gift_giving: ['clan'], sell_bonds: ['democracy'],
    party_purge: ['regime', 'galactic'], five_year_plan: ['regime', 'galactic'],
  };
  if (allowedSystems[action] && !allowedSystems[action].includes(g.system)) {
    return { ok: false, reason: 'This action is not available under your current government.' };
  }
  const wait = cooldownLeft(state, g, action === 'elect_candidate' && !g.electionDue ? 'snap_election' : action);
  if (wait) return { ok: false, reason: `Available again in ${wait} turn${wait === 1 ? '' : 's'}.` };
  const r = runAction(state, civ, g, res, action, payload);
  if (r.ok) useAction(state, g, action === 'elect_candidate' && !r.dueElection ? 'snap_election' : action);
  return r;
}

function runAction(state, civ, g, res, action, payload) {
  const civId = civ.id;

  if (action === 'designate_heir') {
    const h = (g.heirs || []).find(x => x.id === payload.heirId);
    if (!h) return { ok: false, reason: 'Heir not found.' };
    g.designatedHeirId = h.id;
    return { ok: true, summary: `${h.name} designated as Heir to ${g.dynastyName}.` };
  }
  if (action === 'royal_match') {
    if ((res.influence || 0) < 12) return { ok: false, reason: 'Need 12 Influence.' };
    if ((g.heirs || []).length >= 4) return { ok: false, reason: 'Royal household already has 4 heirs.' };
    res.influence -= 12;
    const child = makePerson(civ, (state.turn || 1) * 97 + g.heirs.length * 29 + 7, 15, 'heir');
    g.heirs.push(child);
    bump(g, 'legitimacy', 8);
    if (!g.designatedHeirId) g.designatedHeirId = child.id;
    return { ok: true, summary: `Royal Match strengthened ${g.dynastyName}: ${child.name} (${LEADER_TRAIT_BY_ID[child.traitId]?.name}) joins the line of succession.` };
  }
  if (action === 'adopt_gp') {
    if ((g.heirs || []).length >= 4) return { ok: false, reason: 'Royal household already has 4 heirs.' };
    if ((res.influence || 0) < 15) return { ok: false, reason: 'Need 15 Influence.' };
    const gp = Object.values(state.greatPeople || {}).find(x => x.civId === civId && x.alive);
    if (!gp) return { ok: false, reason: 'No living Great Person available to adopt.' };
    res.influence -= 15;
    bump(g, 'legitimacy', -4); // adopting outside the bloodline unsettles the court a little
    const adopted = { id: `adp_${gp.id}`, name: gp.name, age: 28, traitId: LEADER_TRAITS[gp.name.length % LEADER_TRAITS.length].id, role: 'heir', legitimacy: 85 };
    g.heirs = [...(g.heirs || []).slice(0, 3), adopted];
    g.designatedHeirId = adopted.id;
    return { ok: true, summary: `Adopted ${gp.name} into ${g.dynastyName} and named them Heir!` };
  }
  if (action === 'elect_candidate') {
    const candidates = (g.candidates && g.candidates.length) ? g.candidates : ELECTION_PARTIES.map(p => ({ id: 'snap_' + p.id, name: p.name + ' Nominee', partyId: p.id, traitId: 'reformer', age: 42 }));
    const c = candidates.find(x => x.id === payload.candId);
    if (!c) return { ok: false, reason: 'Candidate not found.' };
    const due = !!g.electionDue; const cost = due ? 8 : 20;
    if ((res.influence || 0) < cost) return { ok: false, reason: `Need ${cost} Influence to back ${due ? 'a campaign' : 'a snap election'}.` };
    res.influence -= cost;
    if (!due) g.candidates = candidates;
    return { ...resolveElection(state, civ, g, c.id), dueElection: due };
  }
  if (action === 'clan_assembly') {
    if ((res.influence || 0) < 10) return { ok: false, reason: 'Need 10 Influence.' };
    res.influence -= 10;
    bump(g, 'unity', 15);
    addMod(state, g, 'clan_assembly', 5, { stability: 6 });
    return { ok: true, summary: `Clan Assembly held: Unity ${g.unity}%, +6 stability for 5 turns.` };
  }
  const scale = ['ancient', 'bronze', 'iron', 'medieval', 'renaissance', 'industrial', 'modern', 'future'].indexOf(civ.eraId) + 1 || 1;
  if (action === 'war_feast') {
    if ((res.food || 0) < 30 * scale) return { ok: false, reason: `Need ${30 * scale} food.` };
    res.food -= 30 * scale; bump(g, 'unity', 6); addMod(state, g, 'war_feast', 6, { attackPct: 10 });
    return { ok: true, summary: `The war feast lasts three nights: +10% attack for 6 turns, Unity ${g.unity}%.` };
  }
  if (action === 'gift_giving') {
    if ((res.gold || 0) < 25 * scale) return { ok: false, reason: `Need ${25 * scale} gold.` };
    res.gold -= 25 * scale; bump(g, 'unity', 12); res.influence = (res.influence || 0) + 4;
    return { ok: true, summary: `Rings and cattle change hands: Unity ${g.unity}%, +4 influence.` };
  }
  if (action === 'sell_bonds') {
    const sum = 60 * scale; res.gold = (res.gold || 0) + sum; bump(g, 'approval', -8);
    return { ok: true, summary: `Citizens lend the state ${sum} gold. Approval ${g.approval}%.` };
  }
  if (action === 'set_directive') {
    const d = DIRECTIVE_BY_ID[payload.directiveId];
    if (!d) return { ok: false, reason: 'Unknown directive.' };
    if ((res.influence || 0) < 12) return { ok: false, reason: 'Need 12 Influence.' };
    if (g.directiveId === d.id) return { ok: false, reason: 'That directive is already in force.' };
    res.influence -= 12;
    g.directiveId = d.id;
    bump(g, 'blocLoyalty', 4);
    return { ok: true, summary: `State Directive shifted to ${d.name} (${d.text}).` };
  }
  if (action === 'campaign_speech') {
    if (!res || (res.gold || 0) < 40 || (res.influence || 0) < 5) return { ok: false, reason: 'Need 40 Gold and 5 Influence.' };
    res.gold -= 40; res.influence -= 5;
    bump(g, 'approval', 6);
    g.campaignBoost = Math.min(36, (g.campaignBoost || 0) + 12);
    return { ok: true, summary: `Campaign Speech delivered! Approval ${g.approval}%, election momentum +${g.campaignBoost}% (your candidate's odds: ${Math.round(electionChance(g) * 100)}%).` };
  }
  if (action === 'public_rally') {
    if (!res || (res.gold || 0) < 60) return { ok: false, reason: 'Need 60 Gold.' };
    res.gold -= 60;
    bump(g, 'approval', 8);
    addMod(state, g, 'public_rally', 5, { stability: 5 });
    return { ok: true, summary: `Public Works Rally: Approval ${g.approval}%, +5 stability for 5 turns.` };
  }
  if (action === 'nominate_gp') {
    const livingGreatPeople = Object.values(state.greatPeople || {}).filter(x => x.civId === civId && x.alive);
    const gp = payload.gpId ? livingGreatPeople.find(x => x.id === payload.gpId) : livingGreatPeople[0];
    if (payload.gpId && !gp) return { ok: false, reason: 'Selected Great Person is unavailable.' };
    if (!gp) return { ok: false, reason: 'No living Great Person available to nominate.' };
    if ((res.influence || 0) < 8) return { ok: false, reason: 'Need 8 Influence.' };
    res.influence -= 8;
    g.candidates = g.candidates || [];
    const cand = { id: 'gp_cand_' + gp.id, name: gp.name, partyId: g.partyId || 'reformers', traitId: 'reformer', age: 38 + (gp.turnsServed || 0), fromGpId: gp.id };
    g.candidates = [cand, ...g.candidates.filter(c => c.id !== cand.id)].slice(0, 4);
    return { ok: true, summary: `${gp.name} nominated from your Great People pool to run in the election!` };
  }
  if (action === 'royal_tournament') {
    if (!res || (res.gold || 0) < 50) return { ok: false, reason: 'Need 50 Gold.' };
    res.gold -= 50;
    bump(g, 'legitimacy', 10);
    res.influence = (res.influence || 0) + 6;
    addMod(state, g, 'royal_tournament', 3, { stability: 4 });
    return { ok: true, summary: `Grand Royal Tournament held! Legitimacy ${g.legitimacy}%, +6 Influence, +4 stability for 3 turns.` };
  }
  if (action === 'party_purge') {
    if (!res || (res.influence || 0) < 10) return { ok: false, reason: 'Need 10 Influence.' };
    res.influence -= 10;
    civ.warExhaustion = Math.max(0, (civ.warExhaustion || 0) - 10);
    bump(g, 'blocLoyalty', 15);
    addMod(state, g, 'party_purge', 5, { stability: 10 });
    g.purgePenaltyUntil = (state.turn || 0) + 4;
    return { ok: true, summary: `Party Purge executed: Bloc Loyalty ${g.blocLoyalty}%, +10 stability for 5 turns, −10 war exhaustion (−10% research for 4 turns).` };
  }
  if (action === 'five_year_plan') {
    const plan = payload.plan || 'industry';
    if (!['industry', 'harvest', 'mobilisation'].includes(plan)) return { ok: false, reason: 'Unknown Five-Year Plan.' };
    if ((res.influence || 0) < 10) return { ok: false, reason: 'Need 10 Influence.' };
    res.influence -= 10;
    g.fiveYearPlan = plan;
    g.fiveYearUntil = (state.turn || 0) + 5;
    const names = { industry: 'Heavy Industry Quota (+30% Stone & Build Speed)', harvest: 'Collectivised Harvest (+25% Food)', mobilisation: 'Red Mobilisation (+30% Manpower)' };
    return { ok: true, summary: `Five-Year Plan launched: ${names[g.fiveYearPlan] || g.fiveYearPlan} for 5 turns.` };
  }
  return { ok: false, reason: 'Unknown governance action.' };
}


/** Only these existing political actions may be proposed by an appointed steward.
 * Quote on isolated government, civilization and resource records so previews cannot spend or mutate.
 */
export function quoteGovernanceAutomation(state,civId,action,expectedSystem){
  const civ=state.civilizations?.[civId],res=state.resources?.[civId];
  const system=govSystemOf(civ);
  const allowed={dynasty:'royal_tournament',clan:'clan_assembly',democracy:'public_rally',regime:'party_purge',galactic:'party_purge'};
  if(!civ?.alive||!res||system!==expectedSystem||allowed[system]!==action)return {ok:false,reason:'Government or action changed.'};
  const proposal=governanceAutomationProposal(state,civId);
  if(!proposal||proposal.action!==action)return {ok:false,reason:'Political support is no longer needed.'};
  const draft={...state,civilizations:{...state.civilizations,[civId]:structuredClone(civ)},resources:{...state.resources,[civId]:{...res}},governance:{...state.governance}};
  if(state.governance?.[civId])draft.governance[civId]=structuredClone(state.governance[civId]);
  const result=runGovernanceAction(draft,civId,action);
  if(!result.ok)return result;
  const cost={};for(const [k,v] of Object.entries(res))if(Number.isFinite(v)&&v>(draft.resources[civId][k]??0))cost[k]=v-draft.resources[civId][k];
  return {ok:true,cost,summary:result.summary};
}
export function governanceAutomationProposal(state,civId){
  const civ=state.civilizations?.[civId],g=state.governance?.[civId];
  if(!civ?.alive||!g||g.system!==govSystemOf(civ))return null;
  const meter=METER_OF[g.system];
  if((g[meter]??70)>=55&&(civ.stability??70)>=50)return null;
  const action={dynasty:'royal_tournament',clan:'clan_assembly',democracy:'public_rally',regime:'party_purge',galactic:'party_purge'}[g.system];
  return action?{type:'governance_action',action,system:g.system}:null;
}
