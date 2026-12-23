/** Which official carries which duty, how much the player leaves to them, and how bold they are. Tables: data/council_duties.js. */
import { DUTIES, DUTY_BY_ID, OFFICE_COVER, CLERGY_SEAT, NEXT_IN_LINE, APPROACH } from '../data/council_duties.js';
import { councilOf, gpLevel, isSeatUnlocked } from './council.js';
import { seatDef } from './government_councils.js';
import { cancelSeatAutomationRequests } from './automation_approval.js';
import { isFleet, isAirGroup } from './effects.js';

const knows = (s, id, t) => !t || !!s.research?.[id]?.known?.includes(t);
export const LEADER = 'leader';
/** The founding offices, the navy and the ruler can act before Code of Laws. */
export const officeCanAct = (s, civId, seatId) => ['steward', 'war', 'navy', LEADER].includes(seatId) || String(seatId).startsWith('g:') || knows(s, civId, 'code_of_laws');

export function holderOf(s, civId, seatId) {
  const gp = s.greatPeople?.[seatId === LEADER ? s.civilizations?.[civId]?.leaderGpId : councilOf(s, civId)[seatId]];
  if (!gp?.alive || gp.civId !== civId) return null;
  return seatId === LEADER || isSeatUnlocked(s, civId, seatDef(s, civId, seatId)) ? gp : null;
}
const primarySeat = (gov, office) => office === 'faith' ? CLERGY_SEAT[gov] || 'steward' : OFFICE_COVER[gov]?.[office] || office;
/** Every seat that may carry a duty, best first; the ruler is always last. */
export function lineFor(s, civId, dutyId) {
  const d = DUTY_BY_ID[dutyId], gov = s.civilizations?.[civId]?.government, first = primarySeat(gov, d.office), line = [first];
  if (d.office === 'faith') line.push('steward'); else line.push(...(NEXT_IN_LINE[d.office] || []).map(x => primarySeat(gov, x)));
  line.push(LEADER);
  return [...new Set(line)].filter(id => id === LEADER || isSeatUnlocked(s, civId, seatDef(s, civId, id)));
}
export const dutyOpen = (s, civId, dutyId) => knows(s, civId, DUTY_BY_ID[dutyId]?.requires);
/** { seatId, gp, covering } for the person who carries a duty, or null when nobody but the ruler could. */
export function dutyHolder(s, civId, dutyId) {
  if (!dutyOpen(s, civId, dutyId)) return null;
  const line = lineFor(s, civId, dutyId);
  for (const seatId of line) { const gp = holderOf(s, civId, seatId); if (gp) return { seatId, gp, covering: seatId !== line[0] }; }
  return null;
}
/** The duties a seat carries now (for the ruler too). */
export const dutiesOf = (s, civId, seatId) => DUTIES.filter(d => { const h = dutyHolder(s, civId, d.id); return h ? h.seatId === seatId : dutyOpen(s, civId, d.id) && lineFor(s, civId, d.id)[0] === seatId; });

/* ---------- what the player set at each desk ---------- */
export const deskOf = (s, civId, seatId) => s.councilDesk?.[civId]?.[seatId] || {};
const editDesk = (s, civId, seatId) => (((s.councilDesk ??= {})[civId] ??= {})[seatId] ??= {});
/** An official acts as soon as they are appointed; the ruler only when told to. */
export const seatActs = (s, civId, seatId) => { const v = s.councilAuto?.[civId]?.[seatId], all = s.councilDefault?.[civId]; return v ?? (all ? all !== 'manual' : seatId !== LEADER); };
/** A setting for the whole government also holds for whoever is appointed later. */
export const decidesAloneAt = (s, civId, seatId) => deskOf(s, civId, seatId).alone ?? s.councilDefault?.[civId] === 'alone';
export const modeOf = (s, civId, seatId) => !seatActs(s, civId, seatId) ? 'manual' : decidesAloneAt(s, civId, seatId) ? 'alone' : 'ask';
export const approachOf = (s, civId, seatId) => APPROACH[deskOf(s, civId, seatId).approach ?? 2] || APPROACH[2];

/** The department switch for one formation. The navy and the air force follow the army's until they have their own. */
export const formationPolicy = (policy, a) => isFleet(a) ? policy?.navy ?? policy?.military : isAirGroup(a) ? policy?.air ?? policy?.military : policy?.military;
const policyOn = (civ, key) => key === 'court' ? !!civ?.gpAutomation : !!(key === 'navy' || key === 'air' ? civ?.automationPolicy?.[key] ?? civ?.automationPolicy?.military : civ?.automationPolicy?.[key]);
export function dutyOn(s, civId, dutyId) {
  const d = DUTY_BY_ID[dutyId]; if (d.policy) return policyOn(s.civilizations?.[civId], d.policy);
  const h = dutyHolder(s, civId, dutyId); return !!h && !deskOf(s, civId, h.seatId).off?.[dutyId];
}
/** The official who carries out a duty this turn, or null: { seatId, gp, covering, skill, alone, approach }. */
export function dutyActor(s, civId, dutyId) {
  const d = DUTY_BY_ID[dutyId], h = dutyHolder(s, civId, dutyId);
  if (!h || !seatActs(s, civId, h.seatId) || !officeCanAct(s, civId, h.seatId) || !dutyOn(s, civId, dutyId)) return null;
  const alone = decidesAloneAt(s, civId, h.seatId); if (d.alone && !alone) return null;
  return { ...h, alone, approach: approachOf(s, civId, h.seatId), skill: seatSkill(s, civId, h.seatId) * (h.covering ? 0.7 : 1) };
}
/**
 * An office whose official decides alone needs nobody on the spot: the steward runs cities without a governor, and the
 * war minister, the admiral and the air chief command formations without a general of their own.
 */
const runsAlone = (s, civId, dutyId) => civId === s.playerCivilizationId && !!s.civilizations?.[civId]?.isPlayer && !!dutyActor(s, civId, dutyId)?.alone;
export const officeRunsCities = (s, civId) => runsAlone(s, civId, 'cities');
export const officeCommands = (s, a) => !!a && runsAlone(s, a.owner, isFleet(a) ? 'fleets' : isAirGroup(a) ? 'wings' : 'command');
/** Somebody leads this formation: its own living general, or an office that decides alone. */
export const formationLed = (s, a) => !!s.greatPeople?.[a?.generalId]?.alive || officeCommands(s, a);
export function seatSkill(s, civId, seatId) {
  const gp = holderOf(s, civId, seatId); if (!gp) return 0;
  return Math.max(1, gpLevel(gp, s, civId) || 1) * (seatDef(s, civId, seatId)?.preferredTraits?.includes(gp.trait) ? 1.3 : 1);
}
/** The odds a delegated commander wants, set by the official over them (1 = the usual). */
export function commandOdds(s, civId, dutyId) { const h = dutyHolder(s, civId, dutyId); return h ? approachOf(s, civId, h.seatId).odds : 1; }

/* ---------- changes (used inside commitImmediate) ---------- */
export function setMode(s, civId, seatId, mode) {
  if (!['manual', 'ask', 'alone'].includes(mode)) return { ok: false, reason: 'Unknown setting.' };
  if (!holderOf(s, civId, seatId)) return { ok: false, reason: 'Appoint somebody to this office first.' };
  if (mode !== 'manual' && !officeCanAct(s, civId, seatId)) return { ok: false, reason: 'Requires technology: Code of Laws.' };
  ((s.councilAuto ??= {})[civId] ??= {})[seatId] = mode !== 'manual';
  const desk = editDesk(s, civId, seatId); desk.alone = mode === 'alone';
  if (mode === 'manual') cancelSeatAutomationRequests(s, civId, seatId);
  // an official who decides runs the whole department; taking it back returns the armies and cities too
  for (const d of dutiesOf(s, civId, seatId)) if (d.policy && (mode !== 'ask' || seatId !== LEADER)) setPolicy(s, civId, d.policy, mode !== 'manual');
  return { ok: true };
}
function setPolicy(s, civId, key, on) { const c = s.civilizations[civId]; if (key === 'court') c.gpAutomation = on; else (c.automationPolicy ??= {})[key] = on; }
export function setApproach(s, civId, seatId, n) {
  if (!Number.isInteger(n) || !APPROACH[n]) return { ok: false, reason: 'Unknown setting.' };
  const desk = editDesk(s, civId, seatId); if (n === 2) delete desk.approach; else desk.approach = n; return { ok: true };
}
export function setDuty(s, civId, dutyId, on) {
  const d = DUTY_BY_ID[dutyId]; if (!d || !dutyOpen(s, civId, dutyId)) return { ok: false, reason: 'Not open yet.' };
  if (d.policy) { setPolicy(s, civId, d.policy, on); return { ok: true }; }
  const h = dutyHolder(s, civId, dutyId); if (!h) return { ok: false, reason: 'Appoint somebody to this office first.' };
  const desk = editDesk(s, civId, h.seatId); if (on) { delete desk.off?.[dutyId]; } else { (desk.off ??= {})[dutyId] = true; }
  if (!on) cancelSeatAutomationRequests(s, civId, h.seatId);
  return { ok: true };
}
/** One setting for the whole government: every official at once. */
export function setGovernmentMode(s, civId, mode) {
  let n = 0; for (const seatId of [...Object.keys(councilOf(s, civId)), LEADER]) if (holderOf(s, civId, seatId) && setMode(s, civId, seatId, mode).ok) n++;
  if (n) (s.councilDefault ??= {})[civId] = mode;
  return n ? { ok: true, count: n } : { ok: false, reason: 'Appoint your first official to begin.' };
}
export function governmentMode(s, civId) {
  const m = new Set(Object.keys(councilOf(s, civId)).filter(id => holderOf(s, civId, id) && officeCanAct(s, civId, id) && dutiesOf(s, civId, id).length).map(id => modeOf(s, civId, id)));
  return m.size === 1 ? [...m][0] : m.size ? 'mixed' : 'manual';
}
/** What an official did, newest first, for their desk. */
export function noteDeed(s, civId, seatId, text) {
  const desk = editDesk(s, civId, seatId); desk.deeds = [{ turn: s.turn, text }, ...(desk.deeds || []).filter(x => x.text !== text)].slice(0, 4);
}
