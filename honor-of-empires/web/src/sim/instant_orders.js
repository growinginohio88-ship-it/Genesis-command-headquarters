import { ensureTalentSupply } from './great_people.js';
/**
 * Orders that take effect when they are given (CEO, 24 December 2026).
 *
 * The player's order is checked and applied to the committed campaign at once, by the same rules the turn uses. What takes
 * time in the world still takes time: buildings and soldiers stand in their queues, marches begin now and go on turn by
 * turn, sieges wear on. Rivals plan afterwards and see what was done.
 * Limits of "once a turn" used to follow from the queue of orders; they are now remembered in the campaign itself.
 */
import { validateOrder, applyOrder } from './orders.js';
import { orderContext, marchNow, applyPlayerAutomationPolicy } from './systems.js';
import { pushNews } from './world.js';

/** What may be done only once in a turn, and how it is recognised. */
const ONCE = {
  hire_company: () => 'company', take_loan: () => 'loan', rush_work: o => 'rush:' + o.territoryId, rush_wonder: o => 'wonder:' + o.wonderId,
  siege_work: o => `work:${o.territoryId}:${o.workId}`, covert_op: o => 'spy:' + o.targetCivId,
  integrate: o => 'integrate:' + o.territoryId, seek_great_person: o => o.candidate != null ? 'seek:' + o.candidate : null,
  diplomacy: o => /^propose_|demand_|royal_|gift_|denounce|invite_/.test(o.action) ? `envoy:${o.targetCivId}:${o.action}` : null,
  set_government: () => 'government', transform: () => 'transform',
};
const WAIT = 'That has already been done this turn';
const actsOf = (s, civId) => { const c = s.civilizations[civId]; return c?.acts?.turn === s.turn ? c.acts.keys : []; };
/** Missile series: as many a turn as the queue used to allow. */
const seriesKey = o => 'series:' + o.kind+(o.territoryId!=null?':'+o.territoryId:'');

export function instantReason(s, o, pending = []) {
  const key = ONCE[o.type]?.(o), acts = actsOf(s, o.civId);
  if (key && acts.includes(key)) return WAIT;
  if(o.type==='build_missiles'){
    const prefix='series:'+o.kind;
    const made=acts.filter(k=>k===prefix||k.startsWith(prefix+':'));
    pending=[...pending,...made.map((key,i)=>({...o,territoryId:key===prefix?undefined:key.slice(prefix.length+1),orderId:'done-'+i,__done:true}))];
  }
  return validateOrder(o, s, pending);
}
/** Carry the order out on a draft of the campaign. Returns { ok, news } or { ok: false, reason }. */
export function applyNow(s, o, pending = []) {
  const why = instantReason(s, o, pending); if (why !== true) return { ok: false, reason: why };
  if(o.type==='build_missiles'&&o.territoryId==null){const used=actsOf(s,o.civId),p='series:'+o.kind+':';const site=Object.values(s.territories).find(t=>t.owner===o.civId&&t.fieldWorks?.missile_site&&!used.includes(p+t.id)&&!pending.some(q=>q.type==='build_missiles'&&q.kind===o.kind&&q.territoryId===t.id));if(site)o={...o,territoryId:site.id};}
  const camp = o.type === 'garrison_army' && s.armies[o.armyId]?.marchedTurn === s.turn ? s.armies[o.armyId].territoryId : null;
  const told = new Set(s.newsLog || []), had = new Set(Object.keys(s.armies)), parent = o.type === 'split_army' ? s.armies[o.armyId] : null;
  applyOrder(s, o, orderContext(s, n => pushNews(s, n)));
  const key = o.type === 'build_missiles' ? seriesKey(o) : ONCE[o.type]?.(o), civ = s.civilizations[o.civId];
  for (const k of [key, camp && 'camp:' + camp]) if (k && civ) civ.acts = { turn: s.turn, keys: [...actsOf(s, o.civId), k] };
  // a new army cannot use a second day's march by changing its name
  for (const id of Object.keys(s.armies)) if (!had.has(id)) { const a = s.armies[id]; if (a.owner === o.civId && (parent?.marchedTurn === s.turn || actsOf(s, o.civId).includes('camp:' + a.territoryId))) a.marchedTurn = s.turn; }
  const marched = o.type === 'army_move' ? marchNow(s, o.armyId) : false;
  applyPlayerAutomationPolicy(s);
  ensureTalentSupply(s,o.civId);
  return { ok: true, news: (s.newsLog || []).filter(n => !told.has(n)), marched };
}
