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
import { actionCooldownReason, markActionUsed } from './action_limits.js';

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
  { id: 'defender',    name: 'The Iron-Willed', effects: { defensePct: 12, stability: 4 },        text: '+12% defence, +4 stability' },
  { id: 'reformer',    name: 'The Reformer',    effects: { researchPct: 10, buildSpeed: 15 },     text: '+10% research, +15% build speed' },
  { id: 'diplomat',    name: 'The Peacemaker',  effects: { influence: 0.6, tradePct: 15 },        text: '+0.6 influence/yr, +15% trade' },
];
export const LEADER_TRAIT_BY_ID = Object.fromEntries(LEADER_TRAITS.map(t => [t.id, t]));

export const ELECTION_PARTIES = [
  { id: 'reformers',   name: 'Civic Reformers',      icon: '📜', effects: { researchPct: 15, stability: 5 },       text: '+15% research, +5 stability' },
  { id: 'hawks',       name: 'National Hawks',       icon: '⚔', effects: { attackPct: 12, manpowerPct: 15 },      text: '+12% attack, +15% manpower' },
  { id: 'merchants',   name: 'Mercantile Coalition', icon: '💰', effects: { goldPct: 15, tradePct: 25, buildSpeed: 10 }, text: '+15% gold, +25% trade, +10% build speed' },
];
export const PARTY_BY_ID = Object.fromEntries(ELECTION_PARTIES.map(p => [p.id, p]));

export const DIRECTIVES = [
  { id: 'expansion',  name: 'Imperial Expansion',   icon: '⚔', effects: { attackPct: 12, manpowerPct: 15 },      text: '+12% attack, +15% manpower' },
  { id: 'prosperity', name: 'Industrial Prosperity',icon: '🏛', effects: { goldPct: 15, buildSpeed: 20 },         text: '+15% gold, +20% build speed' },
  { id: 'science',    name: 'Frontier Science',     icon: '✦', effects: { researchPct: 20, influence: 0.4 },     text: '+20% research, +0.4 influence/yr' },
];
export const DIRECTIVE_BY_ID = Object.fromEntries(DIRECTIVES.map(d => [d.id, d]));

function pickName(civ, seed) {
  const cult = CULTURES.find(c => c.id === civ?.cultureId) || CULTURES[seed % CULTURES.length];
  const pool = cult?.people || ['Aurelius', 'Helena', 'Cassian', 'Valeria', 'Marcus', 'Livia'];
  return pool[Math.abs(seed) % pool.length];
}

function makePerson(civ, seed, age, role = 'heir') {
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

/** A timed modifier read by governanceEffects (expired boosts are dropped as new ones are added). */
function addBoost(state, g, effects, turns) {
  const now = state.turn || 0;
  g.boosts = [...(g.boosts || []).filter(b => (b.until || 0) > now), { effects, until: now + turns }];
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
  if (g.system === 'dynasty' && (g.legitimacy || 0) >= 85) add({ stability: 4, influence: 0.25 });
  if (g.system === 'clan' && (g.unity || 0) >= 80) add({ attackPct: 6 });
  if (g.purgePenaltyUntil && g.purgePenaltyUntil > (state.turn || 0)) out.researchPct = (out.researchPct || 0) - 10;
  // timed boosts from 1-tap actions (stability is recomputed every turn, so a direct write would vanish next turn)
  for (const b of g.boosts || []) if ((b.until || 0) > (state.turn || 0)) add(b.effects);
  // approval matters in a democracy: a popular government steadies the realm, an unpopular one shakes it
  if (g.system === 'democracy') { const ap = g.approval ?? 70; add({ stability: Math.round((ap - 60) / 8) }); if (ap >= 75) add({ influence: 0.2 }); }
  if (g.fiveYearPlan && g.fiveYearUntil > (state.turn || 0)) {
    if (g.fiveYearPlan === 'industry') { out.stonePct = (out.stonePct || 0) + 30; out.buildSpeed = (out.buildSpeed || 0) + 30; }
    else if (g.fiveYearPlan === 'harvest') { out.foodPct = (out.foodPct || 0) + 25; }
    else if (g.fiveYearPlan === 'mobilisation') { out.manpowerPct = (out.manpowerPct || 0) + 30; }
  }
  return out;
}

/** Advance rulers, dynasties, heirs, and democratic election cycles each turn. */
export function advanceGovernance(state, newsFn) {
  const pid = state.playerCivilizationId;
  for (const civ of Object.values(state.civilizations || {})) {
    if (!civ.alive) continue;
    const g = ensureGovernance(state, civ.id);
    if (!g) continue;

    // Age ruler & heirs gently (1–3 years per turn capped so rulers last ~15–25 turns)
    const ageStep = civ.eraId === 'ancient' ? 3 : civ.eraId === 'bronze' ? 2 : 1;
    if (g.ruler) g.ruler.age += ageStep;
    for (const h of g.heirs || []) h.age += ageStep;

    if (g.system === 'dynasty' || g.system === 'clan') {
      // Natural succession around age 66–76
      if (g.ruler && g.ruler.age >= 68 && ((state.turn + civ.id.length) % 4 === 0 || g.ruler.age >= 76)) {
        const oldName = g.ruler.name;
        const next = (g.heirs || []).find(h => h.id === g.designatedHeirId) || (g.heirs || [])[0] || makePerson(civ, state.turn * 41 + civ.id.length, 26, 'ruler');
        g.heirs = (g.heirs || []).filter(h => h.id !== next.id);
        g.ruler = { ...next, role: 'ruler' };
        if (g.heirs.length < 2) g.heirs.push(makePerson(civ, state.turn * 53 + g.heirs.length * 17, 16, 'heir'));
        g.designatedHeirId = g.heirs[0]?.id || null;
        g.legitimacy = Math.max(55, Math.min(95, (g.legitimacy || 75) + 4));
        if (civ.id === pid && newsFn) {
          newsFn({ kind: 'politics', text: `${oldName} has passed. ${g.ruler.name} (${LEADER_TRAIT_BY_ID[g.ruler.traitId]?.name || ''}) ascends as the new ruler of ${civ.displayName}.`, civIds: [pid], importance: 3 });
        }
      }
    } else if (g.system === 'democracy') {
      // approval drifts back toward 60 between elections; campaign momentum is spent at the vote
      const ap = g.approval ?? 70; g.approval = Math.round(ap + Math.sign(60 - ap) * Math.min(1, Math.abs(60 - ap)));
      if ((state.turn || 0) >= (g.nextElectionTurn || 0)) {
        if (g.campaignBoost) { g.approval = Math.min(100, g.approval + Math.round(g.campaignBoost / 2)); g.campaignBoost = 0; }
        const seed = (state.turn || 1) * 71 + civ.id.length * 13;
        g.candidates = buildCandidates(civ, seed);
        if (civ.id === pid) {
          g.electionDue = true;
          if (newsFn) newsFn({ kind: 'politics', text: `National Elections are underway in ${civ.displayName}! Open Realm → Leadership to endorse a candidate.`, civIds: [pid], importance: 3 });
        } else {
          // AI auto-elects
          const pick = g.candidates[seed % g.candidates.length];
          g.ruler = { id: pick.id, name: pick.name, age: pick.age, traitId: pick.traitId, role: 'ruler' };
          g.partyId = pick.partyId;
          g.nextElectionTurn = (state.turn || 0) + 5;
          g.electionDue = false;
        }
      }
    }
  }
}

/** 1-Tap Governance Actions (executed via session.commitImmediate). */
export function runGovernanceAction(state, civId, action, payload = {}) {
  const wait = actionCooldownReason(state, civId, action);
  if (wait) return { ok: false, reason: wait };
  const res = governanceAction(state, civId, action, payload);
  if (res?.ok) markActionUsed(state, civId, action);
  return res;
}
function governanceAction(state, civId, action, payload = {}) {
  const civ = state.civilizations?.[civId];
  if (!civ?.alive) return { ok: false, reason: 'Your civilization is no longer active.' };
  const g = ensureGovernance(state, civId);
  const res = state.resources?.[civId];
  if (!g || !res) return { ok: false, reason: 'Governance unavailable.' };
  const allowedSystems = {
    designate_heir: ['dynasty', 'clan'], royal_match: ['dynasty'], adopt_gp: ['dynasty'],
    elect_candidate: ['democracy'], clan_assembly: ['clan'], set_directive: ['regime', 'galactic'],
    campaign_speech: ['democracy'], public_rally: ['democracy'], nominate_gp: ['democracy'], royal_tournament: ['dynasty'],
    party_purge: ['regime', 'galactic'], five_year_plan: ['regime', 'galactic'],
  };
  if (allowedSystems[action] && !allowedSystems[action].includes(g.system)) {
    return { ok: false, reason: 'This action is not available under your current government.' };
  }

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
    g.legitimacy = Math.min(100, (g.legitimacy || 75) + 8);
    if (!g.designatedHeirId) g.designatedHeirId = child.id;
    return { ok: true, summary: `Royal Match strengthened ${g.dynastyName}: ${child.name} (${LEADER_TRAIT_BY_ID[child.traitId]?.name}) joins the line of succession.` };
  }
  if (action === 'adopt_gp') {
    if ((g.heirs || []).length >= 4) return { ok: false, reason: 'Royal household already has 4 heirs.' };
    if ((res.influence || 0) < 15) return { ok: false, reason: 'Need 15 Influence.' };
    const gp = Object.values(state.greatPeople || {}).find(x => x.civId === civId && x.alive);
    if (!gp) return { ok: false, reason: 'No living Great Person available to adopt.' };
    res.influence -= 15;
    const adopted = { id: `adp_${gp.id}`, name: gp.name, age: 28, traitId: LEADER_TRAITS[gp.name.length % LEADER_TRAITS.length].id, role: 'heir', legitimacy: 85 };
    g.heirs = [...(g.heirs || []).slice(0, 3), adopted];
    g.designatedHeirId = adopted.id;
    return { ok: true, summary: `Adopted ${gp.name} into ${g.dynastyName} and named them Heir!` };
  }
  if (action === 'elect_candidate') {
    const candidates = (g.candidates && g.candidates.length) ? g.candidates : ELECTION_PARTIES.map(p => ({ id: 'snap_' + p.id, name: p.name + ' Nominee', partyId: p.id, traitId: 'reformer', age: 42 }));
    const c = candidates.find(x => x.id === payload.candId);
    if (!c) return { ok: false, reason: 'Candidate not found.' };
    if ((res.influence || 0) < 8) return { ok: false, reason: 'Need 8 Influence to back a campaign.' };
    res.influence -= 8;
    g.ruler = { id: c.id, name: c.name, age: c.age, traitId: c.traitId, role: 'ruler' };
    g.partyId = c.partyId;
    g.nextElectionTurn = (state.turn || 0) + 5;
    g.electionDue = false;
    g.approval = Math.min(100, (g.approval || 70) + 8);
    return { ok: true, summary: `${c.name} (${PARTY_BY_ID[c.partyId]?.name}) elected to lead ${civ.displayName}!` };
  }
  if (action === 'clan_assembly') {
    if ((res.influence || 0) < 10) return { ok: false, reason: 'Need 10 Influence.' };
    res.influence -= 10;
    g.unity = Math.min(100, (g.unity || 70) + 15);
    addBoost(state, g, { stability: 6 }, 5);
    return { ok: true, summary: `Clan Assembly held: Unity ${g.unity}%, +6 Stability for 5 turns.` };
  }
  if (action === 'set_directive') {
    const d = DIRECTIVE_BY_ID[payload.directiveId];
    if (!d) return { ok: false, reason: 'Unknown directive.' };
    if ((res.influence || 0) < 12) return { ok: false, reason: 'Need 12 Influence.' };
    res.influence -= 12;
    g.directiveId = d.id;
    g.blocLoyalty = Math.min(100, (g.blocLoyalty || 75) + 6);
    return { ok: true, summary: `State Directive shifted to ${d.name} (${d.text}).` };
  }
  if (action === 'campaign_speech') {
    const res = state.resources?.[civId];
    if (!res || (res.gold || 0) < 40 || (res.influence || 0) < 5) return { ok: false, reason: 'Need 40 Gold and 5 Influence.' };
    res.gold -= 40; res.influence -= 5;
    g.approval = Math.min(100, (g.approval || 70) + 14);
    g.campaignBoost = (g.campaignBoost || 0) + 18;
    return { ok: true, summary: `Campaign Speech delivered! Approval rose to ${g.approval}% (+18% election momentum).` };
  }
  if (action === 'public_rally') {
    const res = state.resources?.[civId];
    if (!res || (res.gold || 0) < 60) return { ok: false, reason: 'Need 60 Gold.' };
    res.gold -= 60;
    g.approval = Math.min(100, (g.approval || 70) + 10);
    addBoost(state, g, { stability: 5 }, 5);
    return { ok: true, summary: `Public Works Rally boosted Approval to ${g.approval}% and Stability +5 for 5 turns.` };
  }
  if (action === 'nominate_gp') {
    const livingGreatPeople = Object.values(state.greatPeople || {}).filter(x => x.civId === civId && x.alive);
    const gp = payload.gpId ? livingGreatPeople.find(x => x.id === payload.gpId) : livingGreatPeople[0];
    if (payload.gpId && !gp) return { ok: false, reason: 'Selected Great Person is unavailable.' };
    if (!gp) return { ok: false, reason: 'No living Great Person available to nominate.' };
    const res = state.resources?.[civId];
    if (!res || (res.influence || 0) < 8) return { ok: false, reason: 'Need 8 Influence.' };
    res.influence -= 8;
    g.candidates = g.candidates || [];
    const cand = { id: 'gp_cand_' + gp.id, name: gp.name, partyId: g.partyId || 'reformers', traitId: 'reformer', age: 38 + (gp.turnsServed || 0), fromGpId: gp.id };
    g.candidates = [cand, ...g.candidates.filter(c => c.id !== cand.id)].slice(0, 4);
    return { ok: true, summary: `${gp.name} nominated from your Great People pool to run in the election!` };
  }
  if (action === 'royal_tournament') {
    const res = state.resources?.[civId];
    if (!res || (res.gold || 0) < 50) return { ok: false, reason: 'Need 50 Gold.' };
    res.gold -= 50;
    g.legitimacy = Math.min(100, (g.legitimacy || 75) + 12);
    res.influence = (res.influence || 0) + 6;
    return { ok: true, summary: `Grand Royal Tournament held! Legitimacy ${g.legitimacy}%, +6 Influence.` };
  }
  if (action === 'party_purge') {
    const res = state.resources?.[civId];
    if (!res || (res.influence || 0) < 10) return { ok: false, reason: 'Need 10 Influence.' };
    res.influence -= 10;
    const civ = state.civilizations?.[civId];
    if (civ) civ.warExhaustion = Math.max(0, (civ.warExhaustion || 0) - 10);
    addBoost(state, g, { stability: 14 }, 4);
    g.purgePenaltyUntil = (state.turn || 0) + 4;
    return { ok: true, summary: 'Party Purge executed: +14 Stability for 4 turns, −10% War Exhaustion (−10% research for 4 turns).' };
  }
  if (action === 'five_year_plan') {
    const plan = payload.plan || 'industry';
    if (!['industry', 'harvest', 'mobilisation'].includes(plan)) return { ok: false, reason: 'Unknown Five-Year Plan.' };
    const res = state.resources?.[civId];
    if (!res || (res.influence || 0) < 10) return { ok: false, reason: 'Need 10 Influence.' };
    res.influence -= 10;
    g.fiveYearPlan = plan;
    g.fiveYearUntil = (state.turn || 0) + 5;
    const names = { industry: 'Heavy Industry Quota (+30% Stone & Build Speed)', harvest: 'Collectivised Harvest (+25% Food)', mobilisation: 'Red Mobilisation (+30% Manpower)' };
    return { ok: true, summary: `Five-Year Plan launched: ${names[g.fiveYearPlan] || g.fiveYearPlan} for 5 turns.` };
  }
  return { ok: false, reason: 'Unknown governance action.' };
}
