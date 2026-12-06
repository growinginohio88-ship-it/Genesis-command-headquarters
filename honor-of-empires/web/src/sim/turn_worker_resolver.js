import { GameCore } from '../core/game_core_shell.js';
import { createSystems } from './systems.js';
import { compareOrders } from './orders.js';

// Exact same deterministic systems/comparator as synchronous gameplay; no new rules.
export async function resolveWorkerTurn(state, orders) {
  const core = new GameCore({initialState:state,systems:createSystems(),compareOrders,initialPendingOrders:orders});
  const result = await core.advanceTurn();
  return {result,state:result.advanced?core.getSnapshot().state:null,diagnostics:core.getDiagnostics()};
}
