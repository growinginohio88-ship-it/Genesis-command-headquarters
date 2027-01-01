/** Actual per-phase stock reconciliation. Only the most recent committed turn is retained.
 * A stage delta is net movement, not a claim that every event inside the stage is production. */
const snapshot=s=>Object.fromEntries(Object.entries(s.resources||{}).map(([id,r])=>[id,Object.fromEntries(Object.entries(r).filter(([,v])=>typeof v==='number'&&Number.isFinite(v)))]));
export function beginTurnLedger(s){const opening=snapshot(s);return {opening,previous:opening,stages:{}};}
export function recordTurnStage(ledger,s,stage){if(!ledger)return;const next=snapshot(s),changes={};for(const id of new Set([...Object.keys(ledger.previous),...Object.keys(next)])){
 const old=ledger.previous[id]||{},now=next[id]||{},delta={};for(const key of new Set([...Object.keys(old),...Object.keys(now)])){const n=(now[key]||0)-(old[key]||0);if(n!==0)delta[key]=n;}if(Object.keys(delta).length)changes[id]=delta;
 }ledger.stages[stage]=changes;ledger.previous=next;}
export function finishTurnLedger(ledger,s,turn){return {turn,opening:ledger.opening,stages:ledger.stages,closing:snapshot(s)};}
export function ledgerFor(s,id){const l=s.lastResourceLedger;if(!l)return null;return {turn:l.turn,opening:l.opening[id]||{},closing:l.closing[id]||{},stages:Object.fromEntries(Object.entries(l.stages).map(([k,v])=>[k,v[id]||{}]))};}
