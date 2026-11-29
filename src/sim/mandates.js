/** Council / Cabinet Mandates (1.0.1). Replaces Ambitions ("Goals").
 *
 *  The governing body of the player's nation sets one task at a time. Its name and voice follow the government
 *  (Elder Council, Senate, Royal Privy Council, Parliament, Central Committee, High Command…). Tasks come from an
 *  era-scaled pool covering economy, military, expansion, infrastructure, diplomacy, stability and knowledge.
 *  Meeting one pays a minor reward in proportion to its size; then, after a short pause, the next mandate is issued.
 *  A mandate that runs out of time simply lapses: there is no penalty.
 *
 *  State lives in `state.mandates[civId]` so it is saved with the campaign. Older saves gain it on first tick. */
import { knows, menOf, isFleet, tradeAgreements, realmYield } from './effects.js';
import { civPace } from './util.js';
import { influenceCap } from './systems.js';
import { wondersOf } from './wonders.js';
import { ERAS } from '../data/rules.js';
import { WONDERS } from '../data/wonders.js';

const ERA_INDEX = Object.fromEntries(ERAS.map(e => [e.id, e.index]));
const COOLDOWN = 2;           // turns between one mandate ending and the next being issued
const HISTORY = 8;

/* ---------- the governing body ---------- */
export const COUNCIL_BODIES = {
  tribal_council: { name: 'The Elder Council', voice: 'The elders', seal: '🜂', advisor: 'Eldest of the Council' },
  tribal_despotism: { name: "The Warlord's Hall", voice: "The warlord's captains", seal: '⚔', advisor: 'First Captain' },
  tribal_horde: { name: 'The Great Kurultai', voice: 'The assembled khans', seal: '🏹', advisor: 'Keeper of the Kurultai' },
  chiefdom: { name: 'The Council of Chiefs', voice: 'The chiefs', seal: '🜃', advisor: 'Speaker of the Chiefs' },
  theocracy: { name: 'The High Priesthood', voice: 'The high priests', seal: '☉', advisor: 'High Priest' },
  city_state: { name: "The Oligarchs' Assembly", voice: 'The oligarchs', seal: '⚖', advisor: 'First Magistrate' },
  despotic_empire: { name: 'The Imperial Court', voice: 'The court', seal: '♛', advisor: 'Grand Vizier' },
  monarchy: { name: 'The Royal Council', voice: 'The royal council', seal: '♔', advisor: 'Lord Chancellor' },
  feudal_monarchy: { name: 'The Royal Privy Council', voice: 'The privy council', seal: '♔', advisor: 'Lord Chancellor' },
  republic: { name: 'The Senate', voice: 'The senators', seal: '🏛', advisor: 'Consul' },
  absolute_monarchy: { name: 'The Council of State', voice: 'The council of state', seal: '♚', advisor: 'First Minister' },
  constitutional_monarchy: { name: 'Parliament', voice: 'Parliament', seal: '♕', advisor: 'Prime Minister' },
  democratic_republic: { name: 'The Cabinet', voice: 'The cabinet', seal: '🏛', advisor: 'Chief of Staff' },
  vanguard_state: { name: 'The Central Committee', voice: 'The committee', seal: '★', advisor: 'General Secretary' },
  military_junta: { name: 'The High Command', voice: 'The generals', seal: '✠', advisor: 'Chief of the General Staff' },
  corporate_directorate: { name: 'The Board of Directors', voice: 'The board', seal: '◈', advisor: 'Chair of the Board' },
  planetary_hegemony: { name: 'The Hegemonic Directorate', voice: 'The directorate', seal: '✦', advisor: 'Directorate Prime' },
  synth_collective: { name: 'The Consensus Core', voice: 'The consensus', seal: '◉', advisor: 'Core Interlocutor' },
};
export function councilBody(state, civId) {
  const gov = state.civilizations[civId]?.government;
  return COUNCIL_BODIES[gov] ?? { name: 'The Council of State', voice: 'The council', seal: '♔', advisor: 'First Minister' };
}

/* ---------- what the nation has, measured ---------- */
const own = (s, pid) => Object.values(s.territories).filter(t => t.owner === pid);
const ownCities = (s, pid) => own(s, pid).map(t => s.cities[t.id]).filter(Boolean);
const METRIC = {
  gold: (s, pid) => s.resources[pid]?.gold ?? 0,
  influence: (s, pid) => s.resources[pid]?.influence ?? 0,
  territories: (s, pid) => own(s, pid).length,
  pop: (s, pid) => own(s, pid).reduce((n, t) => n + (t.pop || 0), 0),
  cities: (s, pid) => ownCities(s, pid).length,
  buildings: (s, pid) => ownCities(s, pid).reduce((n, c) => n + (c.buildings?.length || 0), 0),
  cityLevels: (s, pid) => ownCities(s, pid).reduce((n, c) => n + (c.level || 0), 0),
  walls: (s, pid) => ownCities(s, pid).filter(c => (c.walls || 0) > 0).length,
  roads: (s, pid) => own(s, pid).filter(t => (t.roads || 0) > 0).length,
  techs: (s, pid) => s.research?.[pid]?.known?.length ?? 0,
  men: (s, pid) => Object.values(s.armies).filter(a => a.owner === pid && !isFleet(a)).reduce((n, a) => n + menOf(a.units), 0),
  fleets: (s, pid) => Object.values(s.armies).filter(a => a.owner === pid && isFleet(a)).length,
  trade: (s, pid) => tradeAgreements(s, pid).length,
  alliances: (s, pid) => Object.entries(s.diplomacy || {}).filter(([k, r]) => k.split('|').includes(pid) && r.status === 'alliance').length,
  laws: (s, pid) => s.lawsAndDecisions?.[pid]?.laws?.length ?? 0,
  greatPeople: (s, pid) => Object.values(s.greatPeople || {}).filter(g => g.civId === pid && g.alive).length,
  wonders: (s, pid) => Object.values(wondersOf(s).built || {}).filter(b => b.owner === pid).length,
  stability: (s, pid) => s.civilizations[pid]?.stability ?? 0,
  integration: (s, pid) => { const ts = own(s, pid); return ts.length ? Math.round(ts.reduce((n, t) => n + (t.integration ?? 100), 0) / ts.length) : 100; },
};

/* ---------- the task pool ----------
 * kind 'gain': reach base + amount(base, scale). kind 'reach': reach an absolute target (offered only if not yet met).
 * size 1–3 sets the reward and the time allowed. cat picks the reward type. */
const ceil = Math.ceil, round = Math.round;
const TASKS = [
  // economy
  { id: 'treasury_s', cat: 'economy', size: 1, kind: 'gain', metric: 'gold', when: (c, inc) => inc.gold > 0.5, amount: (b, k, inc, turns) => Math.max(20, round(inc.gold * turns * 0.45 / 5) * 5), title: 'Fill the Treasury', obj: n => `Hold ${n} more gold than today.` },
  { id: 'treasury_l', cat: 'economy', size: 2, kind: 'gain', metric: 'gold', when: (c, inc) => inc.gold > 1, amount: (b, k, inc, turns) => Math.max(40, round(inc.gold * turns * 0.55 / 5) * 5), title: 'A War Chest', obj: n => `Build the treasury up by ${n} gold.` },
  { id: 'build_s', cat: 'economy', size: 1, kind: 'gain', metric: 'buildings', amount: () => 2, title: 'Raise New Works', obj: n => `Complete ${n} new buildings in your cities.` },
  { id: 'build_l', cat: 'economy', size: 2, kind: 'gain', metric: 'buildings', amount: () => 4, minEra: 1, title: 'A Programme of Works', obj: n => `Complete ${n} new buildings across the realm.` },
  { id: 'grow_city', cat: 'economy', size: 2, kind: 'gain', metric: 'cityLevels', amount: () => 1, title: 'A Greater City', obj: () => 'Raise one of your cities to its next level.' },
  { id: 'people', cat: 'economy', size: 1, kind: 'gain', metric: 'pop', when: (c, inc) => inc.food > 0, amount: b => Math.max(2, round(b * 0.05)), title: 'More Hands, More Mouths', obj: n => `Grow the population by ${n}k.` },
  { id: 'trade_pact', cat: 'diplomacy', size: 2, kind: 'gain', metric: 'trade', amount: () => 1, requires: 'currency', title: 'Open a Trade Route', obj: () => 'Sign one more trade agreement with a foreign nation.' },
  // influence & diplomacy
  { id: 'prestige_s', cat: 'diplomacy', size: 1, kind: 'gain', metric: 'influence', when: (c, inc, cap) => inc.influence > 0.3 && c < cap * 0.6, amount: (b, k, inc, turns) => Math.max(8, round(inc.influence * turns * 0.5)), title: 'Gather Prestige', obj: n => `Store ${n} more influence (✶).` },
  { id: 'alliance', cat: 'diplomacy', size: 3, kind: 'gain', metric: 'alliances', amount: () => 1, minEra: 1, title: 'A Sworn Ally', obj: () => 'Conclude one new alliance.' },
  // expansion & infrastructure
  { id: 'expand_s', cat: 'expansion', size: 1, kind: 'gain', metric: 'territories', amount: () => 1, title: 'Push the Frontier', obj: () => 'Bring one more territory under your rule.' },
  { id: 'expand_l', cat: 'expansion', size: 2, kind: 'gain', metric: 'territories', amount: () => 3, title: 'A Wider Realm', obj: n => `Bring ${n} more territories under your rule.` },
  { id: 'found_city', cat: 'expansion', size: 2, kind: 'gain', metric: 'cities', amount: () => 1, title: 'Found a City', obj: () => 'Hold one more city than today.' },
  { id: 'roads', cat: 'infrastructure', size: 1, kind: 'gain', metric: 'roads', amount: () => 2, requires: 'the_wheel', title: 'Pave the Way', obj: n => `Build roads in ${n} more territories.` },
  { id: 'roads_l', cat: 'infrastructure', size: 2, kind: 'gain', metric: 'roads', amount: () => 4, requires: 'the_wheel', minEra: 2, title: 'Arteries of the Realm', obj: n => `Build roads in ${n} more territories.` },
  { id: 'walls', cat: 'military', size: 2, kind: 'gain', metric: 'walls', amount: () => 1, requires: 'masonry', title: 'Raise the Walls', obj: () => 'Fortify one more city with walls.' },
  // military
  { id: 'levy', cat: 'military', size: 1, kind: 'gain', metric: 'men', amount: b => Math.max(500, round(b * 0.15 / 100) * 100), title: 'Call the Levy', obj: n => `Add ${n.toLocaleString()} men to your field armies.` },
  { id: 'host', cat: 'military', size: 2, kind: 'gain', metric: 'men', amount: b => Math.max(1500, round(b * 0.35 / 100) * 100), title: 'A Great Host', obj: n => `Add ${n.toLocaleString()} men to your field armies.` },
  { id: 'navy', cat: 'military', size: 2, kind: 'gain', metric: 'fleets', amount: () => 1, requires: 'sailing', title: 'Put to Sea', obj: () => 'Commission one more fleet.' },
  // stability & law
  { id: 'order', cat: 'stability', size: 1, kind: 'reach', metric: 'stability', target: c => Math.min(95, c + 6), when: c => c < 89, title: 'Order in the Realm', obj: n => `Raise national stability to ${n}.` },
  { id: 'calm', cat: 'stability', size: 2, kind: 'reach', metric: 'stability', target: c => Math.min(98, c + 12), when: c => c < 80, title: 'Quiet the Unrest', obj: n => `Raise national stability to ${n}.` },
  { id: 'law', cat: 'stability', size: 1, kind: 'gain', metric: 'laws', amount: () => 1, requires: 'code_of_laws', title: 'Write It Into Law', obj: () => 'Enact one new law.' },
  { id: 'integrate', cat: 'stability', size: 2, kind: 'reach', metric: 'integration', target: () => 100, when: c => c < 96, title: 'One People', obj: () => 'Fully integrate every territory (100% average integration).' },
  // knowledge & legacy
  { id: 'learn_s', cat: 'knowledge', size: 1, kind: 'gain', metric: 'techs', amount: () => 2, title: 'Patronise the Learned', obj: n => `Discover ${n} new technologies.` },
  { id: 'learn_l', cat: 'knowledge', size: 2, kind: 'gain', metric: 'techs', amount: () => 4, minEra: 1, title: 'An Age of Inquiry', obj: n => `Discover ${n} new technologies.` },
  { id: 'great_one', cat: 'knowledge', size: 2, kind: 'gain', metric: 'greatPeople', amount: () => 1, title: 'Seek Out Greatness', obj: () => 'Gain one more living Great Person.' },
  { id: 'wonder', cat: 'legacy', size: 3, kind: 'gain', metric: 'wonders', amount: () => 1, minEra: 0, wonders: true, title: 'A Wonder of the World', obj: () => 'Complete a World Wonder.' },
];
export const MANDATE_TASKS = TASKS;
const TASK_BY_ID = Object.fromEntries(TASKS.map(t => [t.id, t]));

const FLAVOR = {
  economy: ['The granaries and the coffers should be full before the year turns.', 'An empty purse rules nothing.', 'Build works that will outlast us all.'],
  diplomacy: ['Let our name be spoken with respect in foreign halls.', 'Make friends before you need them.'],
  expansion: ['There is good land beyond the border, and others are looking at it too.', 'The realm has room to grow.'],
  infrastructure: ['The roads are mud and the messengers slow.', 'Bind the provinces closer to the capital.'],
  military: ['Our neighbours are measuring our strength.', 'A realm that is unready invites the sword.'],
  stability: ['There is grumbling in the markets.', 'Order first; ambition after.'],
  knowledge: ['Pay the scholars and fill the libraries.', 'The future belongs to the curious.'],
  legacy: ['Raise a monument the ages will remember.'],
};

/* ---------- rewards ---------- */
const eraScale = (s, pid) => 1 + 0.5 * (ERA_INDEX[s.civilizations[pid]?.eraId] ?? 0);
// Minor by design: gold is tied to the nation's own income (a few turns' worth), the rest to the era.
function rewardFor(task, k, inc = { gold: 0 }, turns = 10) {
  const z = task.size;
  const gold = (w) => Math.max(15, Math.round((Math.max(0, inc.gold) * turns * 0.35 * w + 12 * k * z) / 5) * 5);
  switch (task.cat) {
    case 'military': return { kind: 'manpower', amount: Math.round(10 * 0.5 * k * z) / 10 };
    case 'stability': return { kind: 'stability', amount: 2 * z };
    case 'diplomacy': return { kind: 'influence', amount: Math.round(10 * k * z) };
    case 'knowledge': return { kind: 'research', amount: Math.round(30 * k * z) };
    case 'expansion': case 'infrastructure': return { kind: 'gold', amount: gold(0.9) };
    case 'legacy': return { kind: 'influence', amount: Math.round(15 * k * z) };
    default: return { kind: 'gold', amount: gold(1) };
  }
}
export function rewardText(r) {
  if (!r) return '';
  return r.kind === 'gold' ? `+${r.amount} gold` : r.kind === 'influence' ? `+${r.amount} influence` : r.kind === 'manpower' ? `+${r.amount}k manpower`
    : r.kind === 'stability' ? `+${r.amount} stability` : r.kind === 'research' ? `+${r.amount} research toward the current study` : '';
}
function applyReward(s, pid, r) {
  const res = s.resources[pid]; const civ = s.civilizations[pid];
  if (!res || !civ) return;
  if (r.kind === 'gold') res.gold = (res.gold || 0) + r.amount;
  else if (r.kind === 'influence') res.influence = (res.influence || 0) + r.amount;
  else if (r.kind === 'manpower') res.manpower = (res.manpower || 0) + r.amount;
  else if (r.kind === 'stability') civ.stability = Math.min(100, (civ.stability || 0) + r.amount);
  else if (r.kind === 'research') {
    const R = s.research?.[pid];
    if (R && R.current) R.progress = (R.progress || 0) + r.amount;
    else res.gold = (res.gold || 0) + r.amount; // nothing being studied: paid in gold instead
  }
}

/* ---------- choosing ---------- */
/** Net income per turn, the way the HUD shows it. */
function incomeOf(s, pid) {
  try { const y = realmYield(s, pid), pace = civPace(s, pid); return { gold: (y.gold - y.upkeepGold) * pace, influence: y.influence * pace, food: (y.food - y.foodUse - y.upkeepFood) * pace }; }
  catch { return { gold: 0, influence: 0, food: 0 }; }
}
const turnsFor = task => 6 + 4 * task.size;

function hash(str) { let h = 2166136261 >>> 0; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function offerable(s, pid, task) {
  const eraI = ERA_INDEX[s.civilizations[pid]?.eraId] ?? 0;
  if (task.minEra != null && eraI < task.minEra) return false;
  if (task.requires && !knows(s, pid, task.requires)) return false;
  if (task.wonders) {
    if (s.settings?.wondersEnabled === false) return false;
    const W = wondersOf(s); // only when some unbuilt wonder is already within the nation's knowledge
    if (!WONDERS.some(w => !W.built?.[w.id] && (!w.requires || knows(s, pid, w.requires)))) return false;
  }
  const c = METRIC[task.metric](s, pid);
  if (task.when && !task.when(c, incomeOf(s, pid), influenceCap(s, pid))) return false;
  if (task.kind === 'reach' && task.target(c) <= c) return false;
  return true;
}
function issue(s, pid, M) {
  const recent = M.history.slice(-4).map(h => h.id);
  const lastCat = M.history.length ? TASK_BY_ID[M.history[M.history.length - 1].id]?.cat : null;
  let pool = TASKS.filter(t => offerable(s, pid, t) && !recent.includes(t.id) && t.cat !== lastCat);
  if (!pool.length) pool = TASKS.filter(t => offerable(s, pid, t));
  if (!pool.length) return null;
  const pick = pool[hash(`${s.campaignId}|${pid}|${s.turn}|${M.seq}`) % pool.length];
  const k = eraScale(s, pid);
  const base = METRIC[pick.metric](s, pid);
  const turns = turnsFor(pick);
  const target = pick.kind === 'reach' ? pick.target(base) : base + pick.amount(base, k, incomeOf(s, pid), turns);
  const flv = FLAVOR[pick.cat] || FLAVOR.economy;
  M.seq += 1;
  return { id: pick.id, base, target, issuedTurn: s.turn, deadline: s.turn + turns, reward: rewardFor(pick, k, incomeOf(s, pid), turns), flavor: flv[hash(`${pick.id}|${M.seq}`) % flv.length] };
}

/* ---------- public API ---------- */
const fresh = () => ({ active: null, nextTurn: 0, seq: 1, done: 0, lapsed: 0, history: [] });
export function mandateStateOf(s, pid) { return s.mandates?.[pid] ?? null; }

/** Progress of the active mandate: { have, need, pct, met }. */
export function mandateProgress(s, pid, m) {
  const t = TASK_BY_ID[m?.id]; if (!t) return null;
  const cur = METRIC[t.metric](s, pid);
  const span = Math.max(1, m.target - m.base);
  const have = Math.max(0, Math.min(span, cur - m.base));
  return { cur, have, need: span, pct: Math.round(100 * have / span), met: cur >= m.target };
}

/** True when tickMandates would change something (so the UI only commits when needed). */
export function mandatesNeedTick(s, pid) {
  if (!s.civilizations[pid]?.alive) return false;
  const M = mandateStateOf(s, pid);
  if (!M) return true;
  if (!M.active) return s.turn >= M.nextTurn;
  const p = mandateProgress(s, pid, M.active);
  return !p || p.met || s.turn > M.active.deadline;
}

/** Mutates a draft state: completes / lapses the active mandate and issues the next one. Returns what happened. */
export function tickMandates(s, pid) {
  const events = [];
  if (!s.civilizations[pid]?.alive) return events;
  s.mandates = s.mandates || {};
  const M = s.mandates[pid] = s.mandates[pid] || fresh();
  if (M.active) {
    const t = TASK_BY_ID[M.active.id], p = mandateProgress(s, pid, M.active);
    if (!t || !p) { M.active = null; }
    else if (p.met) {
      applyReward(s, pid, M.active.reward);
      M.done += 1; M.history.push({ id: M.active.id, turn: s.turn, result: 'done', reward: M.active.reward });
      events.push({ type: 'completed', task: t, mandate: M.active });
      M.active = null; M.nextTurn = s.turn + COOLDOWN;
    } else if (s.turn > M.active.deadline) {
      M.lapsed += 1; M.history.push({ id: M.active.id, turn: s.turn, result: 'lapsed' });
      events.push({ type: 'lapsed', task: t, mandate: M.active });
      M.active = null; M.nextTurn = s.turn + COOLDOWN;
    }
    if (M.history.length > HISTORY) M.history.splice(0, M.history.length - HISTORY);
  }
  if (!M.active && s.turn >= M.nextTurn) {
    const m = issue(s, pid, M);
    if (m) { M.active = m; events.push({ type: 'issued', task: TASK_BY_ID[m.id], mandate: m }); }
    else M.nextTurn = s.turn + 1;
  }
  return events;
}

/** Everything the UI shows. */
export function mandateView(s, pid) {
  const body = councilBody(s, pid);
  const M = mandateStateOf(s, pid);
  const out = { body, done: M?.done ?? 0, lapsed: M?.lapsed ?? 0, history: (M?.history || []).slice().reverse().map(h => ({ ...h, title: TASK_BY_ID[h.id]?.title ?? h.id })), active: null, waitTurns: 0 };
  if (M?.active) {
    const t = TASK_BY_ID[M.active.id];
    if (t) {
      const amount = M.active.target - M.active.base;
      out.active = { ...M.active, title: t.title, cat: t.cat, size: t.size, objective: t.obj(t.kind === 'reach' ? M.active.target : amount), flavor: M.active.flavor || '', speaker: body.advisor, turnsLeft: Math.max(0, M.active.deadline - s.turn), progress: mandateProgress(s, pid, M.active), rewardText: rewardText(M.active.reward) };
    }
  } else if (M) out.waitTurns = Math.max(0, M.nextTurn - s.turn);
  return out;
}
