/**
 * Who rules, and how they come to rule (CEO, 24 December 2026).
 *
 * Choosing a government, the death of a ruler and the end of a term each open a court: a short sequence of decisions that
 * ends with one of the nation's great people (or an heir or a nominee) in the highest seat. A clan hails a champion, a
 * dynasty crowns an heir or a favourite, priests hold a conclave, citizens vote, a party holds its congress, officers
 * settle it among themselves, a board votes its shares. Changing the order of the state has consequences a turn later:
 * a feast, unrest in the streets, or a rising in which the player decides which side he is on.
 *
 * state.governance[civ].court  = the decision that waits { kind, stage, people, picked, ... }
 * state.governance[civ].courts = later ones { kind, due, ... }
 * Only the player's nation holds court; other nations settle it by the same rules at once (governance.js).
 */
import { govSystemOf, ensureGovernance, LEADER_TRAITS, PARTY_BY_ID, METER_OF, METER_LABEL, bump, addMod, roll, makePerson } from './governance.js';
import { ERA_BY_ID, GOVERNMENT_BY_ID, UNIT_BY_ID } from '../data/rules.js';
import { addStabilityModifier, startRising } from './administration.js';
import { terr } from './world.js';

let SEAT = null;
/** orders.js hands over the one function that moves a great person from post to post. */
export function registerSeat(fn) { SEAT = fn; }

const TRAIT_OF = { tactician: 'conqueror', conqueror: 'conqueror', horselord: 'conqueror', zealot: 'conqueror', defender: 'defender', admiral: 'defender', spymaster: 'defender', administrator: 'just', unifier: 'just', cleric: 'just', diplomat: 'diplomat', scholar: 'scholar', philosopher: 'scholar', visionary: 'reformer', merchant: 'merchant', industrialist: 'builder', agrarian: 'builder', builder: 'builder', engineer: 'builder' };
export const rulerTraitOf = gp => TRAIT_OF[gp?.trait] || 'just';
const PARTY_OF_TRACK = { military: 'hawks', naval: 'hawks', commerce: 'merchants', scholar: 'reformers', civil: 'reformers', clergy: 'reformers' };
const FIT = { moot: ['military', 'civil'], crown: ['civil', 'military'], conclave: ['clergy', 'scholar'], election: ['civil', 'scholar', 'commerce', 'military'], congress: ['civil', 'commerce'], junta: ['military', 'naval'], board: ['commerce', 'scholar'], concord: ['civil', 'scholar'], accord: ['scholar', 'civil'] };

/** Each order of state chooses its head in its own way. */
export function courtKind(civ) {
  const gov = civ?.government, sys = govSystemOf(civ);
  if (gov === 'theocracy') return 'conclave'; if (gov === 'vanguard_state') return 'congress'; if (gov === 'military_junta') return 'junta'; if (gov === 'corporate_directorate') return 'board'; if (gov === 'synth_collective') return 'accord';
  return { clan: 'moot', dynasty: 'crown', democracy: 'election', regime: 'congress', galactic: 'concord' }[sys];
}
const age = (s, civId) => ERA_BY_ID[s.civilizations[civId]?.eraId]?.index ?? 0;
const gold = (s, civId, n) => Math.round(n * (1 + age(s, civId) * 1.4) / 5) * 5;

export const COURTS = {
  moot: { title: 'The Moot', call: 'The fires are lit and the clans have come. Who shall carry the spear for all of us?', pick: 'Who leads the clans?', how: 'How shall the clans take to their new chief?', seat: 'Chief',
    ways: s => [{ id: 'shield', icon: 'hold', label: 'Raise them on the shield', text: 'Every clan lends a shoulder.', meter: 12 }, { id: 'ring', icon: 'swords', label: 'Let them prove it in the ring', text: 'Three champions fall. The warriors roar.', meter: -4, mod: { turns: 8, effects: { attackPct: 10 } } }, { id: 'hearth', icon: 'wheat', label: 'Feast at every hearth', text: 'Nobody goes home hungry.', food: -40, mod: { turns: 6, effects: { stability: 6 } } }] },
  crown: { title: 'The Crown', call: 'The throne stands empty and the whole court is watching it.', pick: 'Whose head shall bear the crown?', how: 'What kind of coronation will the realm remember?', seat: 'Sovereign',
    ways: s => [{ id: 'grand', icon: 'crown', label: 'A crowning for the ages', text: 'Bells, banners and wine in every fountain.', gold: -60, meter: 14, mod: { turns: 6, effects: { stability: 6 } } }, { id: 'holy', icon: 'fire', label: 'Kneel before the altar', text: 'The oil is holy, and so is the ruler.', meter: 6, influence: 12 }, { id: 'camp', icon: 'swords', label: 'Take it among the soldiers', text: 'No bishop, no feast: a drawn sword and a roar.', meter: -2, mod: { turns: 8, effects: { attackPct: 8, manpowerPct: 8 } } }] },
  conclave: { title: 'The Conclave', call: 'The doors are sealed. Smoke rises over the temple while the people wait on the steps.', pick: 'Whom has heaven chosen?', how: 'What is the first word from the altar?', seat: 'High Priest',
    ways: s => [{ id: 'mercy', icon: 'dove', label: 'Mercy', text: 'Debts are forgiven and the granaries opened.', food: -40, meter: 10, mod: { turns: 6, effects: { stability: 8 } } }, { id: 'pilgrims', icon: 'fire', label: 'Pilgrimage', text: 'The roads fill with the faithful, and their coins.', gold: 50, influence: 8 }, { id: 'zeal', icon: 'swords', label: 'Holy war', text: 'The banners are blessed.', meter: 4, mod: { turns: 8, effects: { attackPct: 10, researchPct: -8 } } }] },
  election: { title: 'The Election', call: 'The square is full. Every wall carries a name, and every tavern an opinion.', pick: 'Whom will you stand behind?', how: 'What will they promise the people?', seat: 'Head of State' },
  congress: { title: 'The Party Congress', call: 'Two thousand delegates rise and clap. Nobody wishes to be the first to stop.', pick: 'Whom shall the party raise?', how: 'What will the congress proclaim?', seat: 'Chairman',
    ways: s => [{ id: 'steel', icon: 'hammer', label: 'Steel before butter', text: 'Every furnace burns through the night.', mod: { turns: 8, effects: { buildSpeed: 20, stability: -3 } }, meter: 6 }, { id: 'bread', icon: 'wheat', label: 'Bread for every table', text: 'The queues grow shorter.', food: -60, meter: 10, mod: { turns: 6, effects: { stability: 6 } } }, { id: 'march', icon: 'standard', label: 'The people in arms', text: 'Factories and farms send their sons.', meter: 2, mod: { turns: 8, effects: { manpowerPct: 20 } } }] },
  junta: { title: 'The Officers’ Table', call: 'The doors are guarded. Six generals, one map, and one empty chair at the head.', pick: 'Who takes the empty chair?', how: 'What does the new leader promise the officers?', seat: 'Commander of the State',
    ways: s => [{ id: 'arms', icon: 'cannon', label: 'New arms', text: 'The barracks cheer. The treasury does not.', gold: -80, meter: 14, mod: { turns: 8, effects: { attackPct: 8 } } }, { id: 'order', icon: 'hold', label: 'Order in the streets', text: 'Curfew at nine. The trams run on time.', meter: 4, mod: { turns: 6, effects: { stability: 9, tradePct: -10 } } }, { id: 'vote', icon: 'ballot', label: 'A vote, one day', text: 'The world approves. The officers exchange a look.', influence: 18, meter: -10 }] },
  board: { title: 'The Board Votes', call: 'Eleven screens, one agenda item. The markets open in nine minutes.', pick: 'Who gets the chair?', how: 'What does the first memo say?', seat: 'Chief Executive',
    ways: s => [{ id: 'dividend', icon: 'coins', label: 'Pay the dividend', text: 'Shareholders stand and applaud.', gold: 90, meter: -4 }, { id: 'labs', icon: 'lens', label: 'Fund the laboratories', text: 'Five years of losses, then the future.', gold: -90, meter: 6, mod: { turns: 10, effects: { researchPct: 14 } } }, { id: 'staff', icon: 'people', label: 'Shares for the workers', text: 'Turnover falls. So do the slogans on the gate.', gold: -50, meter: 12, mod: { turns: 6, effects: { stability: 7 } } }] },
  concord: { title: 'The Concord of Worlds', call: 'Every sector is on the line. The light-delay makes the silence longer.', pick: 'Who speaks for all of us?', how: 'What is the first act of the new mandate?', seat: 'Arch-Chancellor',
    ways: s => [{ id: 'sectors', icon: 'globe', label: 'A charter for the sectors', text: 'The far settlements sign first.', influence: -10, meter: 14, mod: { turns: 8, effects: { stability: 5, tradePct: 10 } } }, { id: 'fleet', icon: 'missile', label: 'One fleet, one command', text: 'Every hull changes its colours.', gold: -90, meter: 4, mod: { turns: 8, effects: { attackPct: 12 } } }, { id: 'survey', icon: 'patrol', label: 'Look further out', text: 'The deep surveys are launched.', gold: -60, mod: { turns: 10, effects: { researchPct: 15 } } }] },
  accord: { title: 'The Accord of Minds', call: 'Forty million minds and one network settle on a single voice. It takes eleven seconds.', pick: 'Whose judgement will the network trust?', how: 'What will the network weigh most?', seat: 'Custodian',
    ways: s => [{ id: 'reason', icon: 'lens', label: 'Discovery', text: 'Every idle cycle goes to the laboratories.', meter: 2, mod: { turns: 10, effects: { researchPct: 18 } } }, { id: 'care', icon: 'people', label: 'Human comfort', text: 'Nobody waits. Nobody is alone.', meter: 12, mod: { turns: 8, effects: { stability: 8 } } }, { id: 'yield', icon: 'gear', label: 'Efficiency', text: 'Eleven thousand small things stop being wasted.', meter: -4, mod: { turns: 8, effects: { goldPct: 14, buildSpeed: 10 } } }] },
};
const PROMISES = [
  { id: 'taxes', icon: 'purse', label: 'Lower taxes', text: 'They will hold you to it.', odds: 13, party: 'merchants', term: { goldPct: -6 }, meter: 8 },
  { id: 'schools', icon: 'lens', label: 'Schools and work', text: 'A slate for every child.', odds: 8, party: 'reformers', gold: -40, term: { researchPct: 8 }, meter: 4 },
  { id: 'arms', icon: 'hold', label: 'A strong defence', text: 'Best when the enemy is near.', odds: 5, war: 14, party: 'hawks', term: { manpowerPct: 10, stability: -2 } },
];
const CAMPAIGNS = [
  { id: 'tour', icon: 'speech', label: 'Speak in every town', text: 'Hoarse by the end, but heard.', odds: 14, gold: -50 },
  { id: 'attack', icon: 'swords', label: 'Attack their record', text: 'It works. It also leaves a mark.', odds: 12, mod: { turns: 5, effects: { stability: -5 } } },
  { id: 'record', icon: 'scroll', label: 'Let the record speak', text: 'Dignified, and quiet.', odds: 0, influence: 6 },
];
const VERDICT = {
  won: [{ id: 'mandate', icon: 'star', label: 'Take the oath', text: 'The square sings until morning.', mod: { turns: 5, effects: { stability: 5 } }, meter: 6 }],
  lost: [{ id: 'concede', icon: 'hands', label: 'Concede with grace', text: 'You shake the winner’s hand. The country breathes out.', mod: { turns: 6, effects: { stability: 6 } }, meter: 8 },
    { id: 'recount', icon: 'ballot', label: 'Demand a recount', text: 'One chance in three that it changes everything.', chance: 34, gold: -30 },
    { id: 'refuse', icon: 'fire', label: 'Refuse to leave office', text: 'Your candidate keeps the palace. The streets fill.', rising: true, meter: -30, mod: { turns: 8, effects: { stability: -10 } } }],
};
const OLD_GUARD = { clan: 'The elders of the old clans', dynasty: 'The old royal guard', democracy: 'The dissolved assembly', regime: 'The old security bureau', galactic: 'The sector governors' };
const upheavalOf = (s, civId, c) => {
  const who = OLD_GUARD[c.fromSystem] || 'The old order', place = c.place ? s.cities[c.place]?.name || terr(c.place)?.name : 'the provinces', now = GOVERNMENT_BY_ID[s.civilizations[civId].government]?.name;
  if (c.tier === 'calm') return { title: 'A New Morning', text: `The old seals are broken and the new ones pressed. ${who} go home quietly, and the squares fill with people who only want to see it for themselves.`, ways: [
    { id: 'feast', icon: 'star', label: 'Declare a day of joy', text: 'Bread, music, and no work until Tuesday.', gold: -40, mod: { turns: 6, effects: { stability: 8 } } }, { id: 'work', icon: 'hammer', label: 'Back to work', text: 'New laws, new scaffolds.', mod: { turns: 6, effects: { buildSpeed: 18 } } }, { id: 'pardon', icon: 'dove', label: 'Open the prisons', text: 'Old enemies write kind letters.', influence: 14, meter: 4 }] };
  if (c.tier === 'unrest') return { title: 'Voices in the Street', text: `${who} have not accepted it. Shutters are closed in ${place}, and men stand at the corners who were not there yesterday.`, ways: [
    { id: 'talk', icon: 'hands', label: 'Meet their leaders', text: 'A long night, and both sides give something.', influence: -12, mod: { turns: 6, effects: { stability: 7 } }, meter: 4 }, { id: 'pay', icon: 'coins', label: 'Keep their pensions', text: 'It is cheaper than soldiers.', gold: -60, meter: 10 }, { id: 'guard', icon: 'helmet', label: 'Post the guard', text: 'Quiet streets. Longer memories.', mod: { turns: 4, effects: { stability: 9 } }, meter: -10 }] };
  return { title: 'The Rising', text: `${who} have taken up arms in ${place}. Their messenger says it plainly: go back to the old ways, or come and take the city from us. Your own captains wait for your word.`, sides: true, ways: [
    { id: 'crush', icon: 'swords', side: 'new', label: `Stand with the new order`, text: `Rebels hold ${place}. Your army must put them down.`, rising: true, meter: 8, mod: { turns: 8, effects: { manpowerPct: 15 } } },
    { id: 'share', icon: 'hands', side: 'both', label: 'Offer them a share', text: 'Nobody wins. Nobody dies.', influence: -15, mod: { turns: 8, effects: { goldPct: -8, stability: 7 } } },
    { id: 'join', icon: 'standard', side: 'old', label: 'Ride with the rising', text: `You throw off the ${now} and the old order returns.`, restore: true, meter: 10, mod: { turns: 5, effects: { stability: -4 } } }] };
};

/* ---------- the vote: the people choose, not the player (CEO, 24 December 2026) ----------
 * A candidate is judged by what he leaves behind him: battles, years of service, standing. The mood of the moment does the
 * rest: a nation at war looks for a soldier, a hungry one for a merchant, a divided one for a statesman. The player may
 * back one of them and pay for a campaign. The people may still elect another. */
export function legacyOf(s, p) {
  const gp = p.gpId && s.greatPeople?.[p.gpId], facts = []; if (!gp) return { score: 4, facts: ['Little known'] };
  const wins = Object.values(s.armies || {}).filter(a => a.generalId === gp.id).reduce((n, a) => n + (a.stats?.wins || 0), 0) + (gp.wins || 0), years = gp.turnsServed || 0, tier = gp.tier || 1;
  if (gp.historical) facts.push('A legend'); else if (tier >= 3) facts.push('Renowned'); if (wins) facts.push(`${wins} ${wins === 1 ? 'victory' : 'victories'}`); if (years >= 3) facts.push(`${years} turns of service`); if (!facts.length) facts.push('New to office');
  return { score: Math.min(40, tier * 5 + (gp.historical ? 9 : 0) + Math.min(12, wins * 3) + Math.min(10, years * .6)), facts };
}
export function nationMood(s, civId) {
  const civ = s.civilizations[civId], r = s.resources[civId] || {}, war = Object.entries(s.diplomacy || {}).some(([k, q]) => q.status === 'war' && k.split('|').includes(civId));
  if (war && (civ.warExhaustion || 0) > 45) return { id: 'weary', text: 'The nation is tired of war and wants a peacemaker.', wants: { reformers: 12, hawks: -8 } };
  if (war) return { id: 'war', text: 'The nation is at war and looks for a soldier.', wants: { hawks: 13 } };
  if ((r.food || 0) < 40 || (r.gold || 0) < 40) return { id: 'poor', text: 'Purses and plates are empty. The nation wants someone who understands trade.', wants: { merchants: 13 } };
  if ((civ.stability ?? 60) < 45) return { id: 'divided', text: 'The nation is divided and wants a statesman.', wants: { reformers: 11 } };
  return { id: 'calm', text: 'Times are good, and the nation can afford to be choosy.', wants: { merchants: 4, reformers: 4 } };
}
/** How the people would vote today, in percent, by candidate. dice: small surprises on the day itself. */
export function pollOf(s, civId, dice = false) {
  const g = s.governance[civId], c = g?.court; if (!c?.people) return {}; const mood = nationMood(s, civId);
  const raw = c.people.map(p => { const n = 16 + legacyOf(s, p).score + (mood.wants[p.party] || 0) + (p.incumbent ? ((g.approval ?? 60) - 52) / 2.2 : 0) + (p.id === c.picked ? 4 + (c.odds || 0) * .45 : 0); return Math.max(3, n * (dice ? .8 + .4 * roll(s.meta?.seed ?? '', civId, s.turn, p.id, 'ballot') : 1)) ** 1.5; }), sum = raw.reduce((a, b) => a + b, 0), out = {};
  let left = 100; c.people.forEach((p, i) => { out[p.id] = i === c.people.length - 1 ? left : Math.round(raw[i] / sum * 100); left -= out[p.id]; }); return out;
}

/* ---------- the people who may be chosen ---------- */
function people(s, civId, kind) {
  const civ = s.civilizations[civId], g = s.governance[civId], fit = FIT[kind] || FIT.crown, rank = t => { const i = fit.indexOf(t); return i < 0 ? 9 : i; };
  const great = Object.values(s.greatPeople || {}).filter(p => p.civId === civId && p.alive !== false && p.id !== g.ruler?.gpId).sort((a, b) => Number(!!b.historical) - Number(!!a.historical) || rank(a.track) - rank(b.track) || (b.tier || 1) - (a.tier || 1) || a.id.localeCompare(b.id));
  const seen = new Set(), pick = []; for (const p of great) { const t = rulerTraitOf(p); if (seen.has(t) && great.length > 3) continue; seen.add(t); pick.push(p); if (pick.length === 3) break; }
  const card = p => ({ id: 'gp:' + p.id, gpId: p.id, name: p.name, age: Math.min(74, 26 + (p.turnsServed || 0) * 2 + (p.tier || 1) * 4), traitId: rulerTraitOf(p), party: PARTY_OF_TRACK[p.track] || 'reformers', from: 'great' });
  const list = [];
  if (kind === 'election' && g.ruler?.gpId && s.greatPeople[g.ruler.gpId]?.alive !== false && s.greatPeople[g.ruler.gpId] && g.court?.why !== 'death') list.push({ ...card(s.greatPeople[g.ruler.gpId]), party: g.partyId || 'reformers', incumbent: true });
  if (kind === 'crown') { const heir = (g.heirs || []).find(h => h.id === g.designatedHeirId) || g.heirs?.[0]; if (heir) list.push({ ...heir, from: 'blood' }); }
  for (const p of pick) if (list.length < 3) list.push(card(p));
  if (kind === 'crown') for (const h of g.heirs || []) if (list.length < 3 && !list.some(x => x.id === h.id)) list.push({ ...h, from: 'blood' });
  for (let i = 0; list.length < 3; i++) { const p = makePerson(civ, (s.turn || 1) * 71 + civId.length * 13 + i * 37 + 5, 36 + i * 5, 'nominee'); if (list.some(x => x.name === p.name)) p.id += i; list.push({ ...p, id: `nom_${i}_${p.id}`, party: ['reformers', 'hawks', 'merchants'][i % 3], from: 'nominee' }); if (i > 6) break; }
  if (kind === 'election') { const used = new Set(); for (const p of list) { if (used.has(p.party)) p.party = ['reformers', 'hawks', 'merchants'].find(x => !used.has(x)) || p.party; used.add(p.party); } }
  return list;
}

/** Open a court for the player's nation. why: 'founding' | 'change' | 'death' | 'term' | 'snap' */
export function openCourt(s, civId, why, more = {}) {
  const civ = s.civilizations[civId], g = ensureGovernance(s, civId); if (!civ?.alive || !civ.isPlayer || !g) return null;
  const kind = more.kind || courtKind(civ);
  g.court = { kind, why, stage: 'person', since: s.turn, people: people(s, civId, kind), old: more.old ?? (why === 'death' ? g.ruler?.name : null), ...(more.extra || {}) };
  return g.court;
}
/** An established nation of a dated start has its head of state when the campaign opens; nobody is asked to fill an empty throne. */
export function seatFirst(s, civId) {
  const c = openCourt(s, civId, 'founding'); if (!c) return; const g = s.governance[civId], p = c.people[0]; delete g.court;
  seatRuler(s, civId, p); if (p.party) g.partyId = p.party; g.electionDue = false; g.nextElectionTurn = s.turn + 8;
}
/** How the old order would take a change: 'calm', 'unrest' or 'rising'. The screens show this before the player decides. */
export function moodOfChange(s, civId, from, to, before = false) {
  const civ = s.civilizations[civId], g = s.governance?.[civId], same = govSystemOf({ government: from }) === govSystemOf({ government: to });
  const calm = (civ.stability ?? 60) - (before ? 10 : 0) - (same ? 0 : 14) - (s.turn - (g?.lastUpheaval ?? -99) < 12 ? 12 : 0);
  return same && calm >= 40 || calm >= 50 ? 'calm' : calm >= 28 ? 'unrest' : 'rising';
}
/** The player asks for a new head of state before the time: a challenge, an abdication, an early vote. */
export const CALL = { clan: { name: 'Call a challenge', icon: 'swords', influence: 8, meter: -6 }, dynasty: { name: 'Abdicate', icon: 'crown', influence: 10, meter: -10 }, democracy: { name: 'Early election', icon: 'ballot', influence: 20, meter: 0 }, regime: { name: 'Replace the leader', icon: 'people', influence: 15, meter: -10 }, galactic: { name: 'New mandate', icon: 'globe', influence: 15, meter: -8 } };
export function callCourt(s, civId) {
  const g = ensureGovernance(s, civId), c = CALL[g?.system], r = s.resources[civId]; if (!c) return { ok: false, reason: 'Not under this government.' }; if (g.court) return { ok: false, reason: 'The seat is already being decided.' };
  const wait = (g.cooldowns?.call_court ?? -99) + 10 - s.turn; if (wait > 0) return { ok: false, reason: `Again in ${wait} turns.` }; if ((r.influence || 0) < c.influence) return { ok: false, reason: `Needs ${c.influence} influence.` };
  r.influence -= c.influence; if (c.meter) bump(g, METER_OF[g.system], c.meter); (g.cooldowns ??= {}).call_court = s.turn; openCourt(s, civId, 'snap', { old: g.ruler?.name }); return { ok: true, summary: c.name };
}
/** Called whenever the player's nation adopts a new order of state. */
export function governmentChanged(s, civId, from, to, founding) {
  const civ = s.civilizations[civId]; if (!civ?.isPlayer) return; const g = ensureGovernance(s, civId); if (!g) return;
  const fromSystem = govSystemOf({ government: from }), toSystem = govSystemOf({ government: to });
  if (!founding) {
    const tier = moodOfChange(s, civId, from, to);
    g.courts = [...(g.courts || []).filter(c => c.kind !== 'upheaval'), { kind: 'upheaval', due: s.turn, from, fromSystem, tier, oldRuler: g.ruler ? { ...g.ruler } : null }]; g.lastUpheaval = s.turn;
  }
  if (g.court?.kind === 'upheaval') delete g.court;
  openCourt(s, civId, founding ? 'founding' : 'change', { old: founding ? null : g.ruler?.name });
}
/** The most restless province that is not the capital: where a rising begins. */
function restless(s, civId) {
  const civ = s.civilizations[civId], own = Object.values(s.territories).filter(t => t.owner === civId && t.id !== civ.capitalId && s.cities[t.id] && !s.cities[t.id].ruins && !t.revolt && !s.cities[t.id].siege);
  return own.sort((a, b) => (a.integration ?? 100) - (b.integration ?? 100) || (a.governorId ? 1 : 0) - (b.governorId ? 1 : 0) || (b.pop || 0) - (a.pop || 0) || a.id.localeCompare(b.id))[0]?.id || null;
}
/** Each turn: open what has fallen due, and settle by custom what has waited too long. */
export function advanceCourts(s, civId, say) {
  const g = s.governance?.[civId], civ = s.civilizations[civId]; if (!g || !civ?.isPlayer) return;
  if (g.court && s.turn - g.court.since >= 3) settle(s, civId, say);
  if (!g.court && g.courts?.length) { const i = g.courts.findIndex(c => c.due <= s.turn); if (i >= 0) { const [c] = g.courts.splice(i, 1); const place = restless(s, civId); g.court = { ...c, stage: 'way', since: s.turn, place, tier: c.tier === 'rising' && !place ? 'unrest' : c.tier }; } }
}
function settle(s, civId, say) {
  for (let i = 0; i < 6 && s.governance[civId].court; i++) { const v = courtView(s, civId); const r = resolveCourt(s, civId, v.people ? v.people[0].id : (v.choices.find(c => !c.locked && !c.rising && !c.restore) || v.choices[0]).id, say); if (!r.ok) { delete s.governance[civId].court; } }
}

/* ---------- what the player sees ---------- */
const costKeys = ['gold', 'food', 'influence'];
function priced(s, civId, w) {
  const out = { ...w }; if (w.gold) out.gold = w.gold < 0 ? -gold(s, civId, -w.gold) : gold(s, civId, w.gold); if (w.food) out.food = Math.sign(w.food) * gold(s, civId, Math.abs(w.food));
  const r = s.resources[civId] || {}, lack = costKeys.find(k => (out[k] || 0) < 0 && (r[k] || 0) < -out[k]); if (lack) out.locked = `Needs ${-out[lack]} ${lack}`; return out;
}
export function courtView(s, civId) {
  const g = s.governance?.[civId], c = g?.court; if (!c) return null; const civ = s.civilizations[civId], meter = METER_LABEL[METER_OF[g.system]];
  const war = Object.entries(s.diplomacy || {}).some(([k, r]) => r.status === 'war' && k.split('|').includes(civId)), base = { kind: c.kind, stage: c.stage, why: c.why, meter, government: civ.government };
  if (c.kind === 'upheaval') { const u = upheavalOf(s, civId, c); return { ...base, title: u.title, text: u.text, sides: u.sides, choices: u.ways.map(w => priced(s, civId, w)) }; }
  const C = COURTS[c.kind], lead = c.why === 'death' && c.old ? `${c.old} is dead. ` : c.why === 'change' ? 'The old order is gone. ' : c.why === 'snap' ? (c.kind === 'election' ? 'You have called the nation to vote early. ' : `${c.old || 'The ruler'} steps down. `) : '', picked = c.people.find(p => p.id === c.picked);
  if (c.stage === 'person') return { ...base, title: C.title, seat: C.seat, text: lead + (c.kind === 'election' ? nationMood(s, civId).text : C.call), ask: C.pick, people: c.people, ...(c.kind === 'election' ? { polls: pollOf(s, civId) } : {}) };
  if (c.kind === 'election') {
    if (c.stage === 'way') return { ...base, title: C.title, picked, ask: C.how, text: `You stand behind ${picked.name}. The people have not decided.`, polls: pollOf(s, civId), people2: c.people, choices: PROMISES.map(p => priced(s, civId, { ...p, odds: p.odds + (war && p.war ? p.war : 0) + (p.party === picked.party ? 6 : 0) })) };
    if (c.stage === 'campaign') return { ...base, title: 'The Last Weeks', picked, ask: 'How will they spend the last weeks?', text: `The promise is made. Three names, one seat, and every vote still to win.`, polls: pollOf(s, civId), people2: c.people, choices: CAMPAIGNS.map(p => priced(s, civId, p)) };
    return { ...base, title: c.won ? 'Victory' : 'Defeat', picked, votes: c.votes, winner: c.people.find(p => p.id === c.winner), text: c.won ? `${picked.name} has won. The crowd will not go home.` : `${c.people.find(p => p.id === c.winner)?.name} is the people’s choice, not yours. They judged them by their record.`, ask: c.won ? '' : 'What do you do?', choices: (c.won ? VERDICT.won : VERDICT.lost).map(p => priced(s, civId, p)) };
  }
  return { ...base, title: C.title, seat: C.seat, picked, ask: C.how, text: `${picked.name} is chosen.`, choices: C.ways(s).map(w => priced(s, civId, w)) };
}

/* ---------- what it does ---------- */
/** Put a person in the highest seat. A great person leaves whatever post he held. */
export function seatRuler(s, civId, p) {
  const civ = s.civilizations[civId], g = s.governance[civId], old = s.greatPeople?.[civ.leaderGpId], gp = p.gpId && s.greatPeople[p.gpId];
  g.ruler = { id: p.id, name: p.name, age: p.age || 34, traitId: p.traitId, role: 'ruler', since: s.turn, ...(gp ? { gpId: gp.id } : {}), ...(p.from ? { from: p.from } : {}) };
  g.heirs = (g.heirs || []).filter(h => h.id !== p.id); if (g.designatedHeirId === p.id) g.designatedHeirId = null;
  if (g.system === 'dynasty') { while (g.heirs.length < 2) g.heirs.push(makePerson(civ, (s.turn || 1) * 53 + g.heirs.length * 17 + 3, 15 + g.heirs.length * 3, 'heir')); g.designatedHeirId ||= g.heirs[0].id; }
  if (gp && SEAT) SEAT(s, { gpId: gp.id, role: 'leader' }); else if (old && old.role === 'leader') { old.role = 'none'; old.assignment = null; civ.leaderGpId = null; }
}
function effect(s, civId, g, w, id) {
  const r = s.resources[civId]; for (const k of costKeys) if (w[k]) r[k] = Math.max(0, (r[k] || 0) + w[k]);
  if (w.meter) bump(g, METER_OF[g.system], w.meter); if (w.mod) addMod(s, g, 'court_' + id, w.mod.turns, w.mod.effects); if (w.term) addMod(s, g, 'promise', 8, w.term);
}
function takeOffice(s, civId, g, p, say, line) {
  seatRuler(s, civId, p); g.partyId = p.party || g.partyId; g.electionDue = false; g.nextElectionTurn = s.turn + 8; g.campaignBoost = 0;
  say?.({ kind: 'politics', text: line, civIds: [civId], importance: 3, public: true });
}
/** Answer the court. id: a person's or a choice's id. Returns { ok, summary, done }. */
export function resolveCourt(s, civId, id, say = null) {
  const civ = s.civilizations[civId], g = s.governance?.[civId], c = g?.court, v = courtView(s, civId); if (!c || !v) return { ok: false, reason: 'Nothing waits for your word.' };
  if (c.stage === 'person') { const p = c.people.find(x => x.id === id); if (!p) return { ok: false, reason: 'Choose one of them.' }; if (p.gpId && !s.greatPeople[p.gpId]) return { ok: false, reason: 'They are no longer with us.' }; c.picked = p.id; c.stage = 'way'; return { ok: true, summary: p.name, next: true }; }
  const w = v.choices.find(x => x.id === id); if (!w) return { ok: false, reason: 'Choose one of these.' }; if (w.locked) return { ok: false, reason: w.locked };
  const C = COURTS[c.kind], picked = c.people?.find(p => p.id === c.picked);
  if (c.kind === 'upheaval') {
    effect(s, civId, g, w, 'upheaval'); const place = c.place && (s.cities[c.place]?.name || terr(c.place)?.name); let line = `${civ.displayName}: ${w.label.toLowerCase()}.`; delete g.court;
    if (w.rising && c.place) { startRising(s, civ, c.place, `the return of the old order`, say); line = `The rising in ${place} will be met with force.`; }
    if (w.restore && c.from) {
      const was = civ.government; civ.government = c.from; civ.governmentEra = civ.eraId; civ.lastGovernmentChangeTurn = s.turn; ensureGovernance(s, civId); line = `The rising carries the day: the ${GOVERNMENT_BY_ID[was]?.name} falls and the ${GOVERNMENT_BY_ID[c.from]?.name} returns.`;
      addStabilityModifier(s, civId, { id: 'government_change', label: 'Change of government', amount: -5, turns: 4, fade: true }); say?.({ kind: 'government', text: line, civIds: [civId], importance: 3, public: true });
      const back = c.oldRuler; if (back && !(back.gpId && !s.greatPeople[back.gpId]?.alive)) seatRuler(s, civId, back); else openCourt(s, civId, 'change'); return { ok: true, summary: line, done: !g.court };
    }
    say?.({ kind: 'politics', text: line, civIds: [civId], importance: 2 }); return { ok: true, summary: line, done: true };
  }
  if (c.kind !== 'election') {
    if (picked.from === 'blood') bump(g, 'legitimacy', 8); else if (g.system === 'dynasty' && c.kind === 'crown') bump(g, 'legitimacy', -6);
    effect(s, civId, g, w, c.kind); const line = `${picked.name} becomes ${C.seat} of ${civ.displayName}.`; delete g.court; takeOffice(s, civId, g, picked, say, line); return { ok: true, summary: line, done: true };
  }
  if (c.stage === 'way') { effect(s, civId, g, w, 'promise'); c.odds = (c.odds || 0) + w.odds; c.stage = 'campaign'; return { ok: true, summary: w.label, next: true }; }
  if (c.stage === 'campaign') {
    effect(s, civId, g, w, 'campaign'); c.odds = (c.odds || 0) + w.odds; c.votes = pollOf(s, civId, true); c.winner = Object.keys(c.votes).sort((a, b) => c.votes[b] - c.votes[a])[0]; c.won = c.winner === c.picked; c.stage = 'verdict'; return { ok: true, summary: '', next: true };
  }
  if (w.id === 'recount') { effect(s, civId, g, w, 'recount'); if (roll(s.meta?.seed ?? '', civId, s.turn, 'recount') * 100 < w.chance) { c.won = true; const a = c.votes[c.picked]; c.votes[c.picked] = c.votes[c.winner]; c.votes[c.winner] = a; c.winner = c.picked; return { ok: true, summary: 'The recount changes everything.', next: true }; } addMod(s, g, 'recount', 5, { stability: -6 }); bump(g, 'approval', -8); }
  else effect(s, civId, g, w, 'verdict');
  const chief = c.won || w.id === 'refuse' ? picked : c.people.find(p => p.id === c.winner), party = PARTY_BY_ID[chief.party]?.name || '', line = w.id === 'refuse' ? `${picked.name} refuses to leave the palace. ${civ.displayName} holds its breath.` : `${chief.name} (${party}) is sworn in as head of ${civ.displayName}.`;
  delete g.court; takeOffice(s, civId, g, chief, say, line); g.approval = Math.max(w.id === 'refuse' ? 0 : 55, g.approval ?? 60);
  if (w.rising) { const at = restless(s, civId); if (at) startRising(s, civ, at, 'the stolen election', say); }
  return { ok: true, summary: line, done: true };
}
/** Facts about a choice as short signed lines: { text, good }. */
const EFFECT_NAMES = { stability: 'stability', attackPct: '% attack', defensePct: '% defence', manpowerPct: '% manpower', buildSpeed: '% build speed', researchPct: '% research', goldPct: '% gold', tradePct: '% trade', influence: ' influence', foodPct: '% food' };
export function choiceFacts(w, meter) {
  const sign = n => (n > 0 ? '+' : '−') + Math.abs(n), out = [];
  if (w.odds) out.push({ text: `${sign(w.odds)} support`, good: w.odds > 0 }); if (w.chance) out.push({ text: `${w.chance}% chance`, good: true });
  if (w.meter) out.push({ text: `${sign(w.meter)} ${meter || 'support'}`, good: w.meter > 0 });
  for (const k of costKeys) if (w[k]) out.push({ text: `${sign(w[k])} ${k}`, good: w[k] > 0 });
  for (const [m, t] of [[w.mod?.effects, w.mod?.turns], [w.term, 8]]) for (const [k, n] of Object.entries(m || {})) out.push({ text: `${sign(n)}${EFFECT_NAMES[k]?.startsWith('%') || k === 'influence' ? '' : ' '}${EFFECT_NAMES[k] || k}, ${t} turns`, good: n > 0 });
  if (w.rising) out.push({ text: 'A province rises in arms', good: false }); if (w.restore) out.push({ text: 'The old government returns', good: false });
  return out;
}
/** Standing effects of a person or a government, as signed facts. */
export function effectFacts(e) { return Object.entries(e || {}).filter(([k, n]) => typeof n === 'number' && n && (EFFECT_NAMES[k] || EXTRA[k])).map(([k, n]) => { const name = EFFECT_NAMES[k] || EXTRA[k], bad = k === 'upkeepPct' || k === 'warExhaustionPct' ? n > 0 : n < 0; return { text: `${sign(n)}${name.startsWith('%') || name.startsWith(' ') ? '' : ' '}${name}`, good: !bad }; }); }
const sign = n => (n > 0 ? '+' : '−') + Math.abs(n), EXTRA = { upkeepPct: '% upkeep', warExhaustionPct: '% war weariness', growthPct: '% growth', leviesPct: '% levies', integration: ' integration', colonialPct: '% colonial goods' };
