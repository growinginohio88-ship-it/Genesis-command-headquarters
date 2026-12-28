/**
 * The computer nations think here while the player plays: the page sends the world as the turn begins, and gets back the
 * orders of every other nation (sim/thinking.js). It uses the very same planner as the page itself.
 */
let ready = null;
self.onmessage = async ({ data }) => {
  try {
    if (data.campaign) globalThis.__HOE_CAMPAIGN = data.campaign; // which map; read as the modules load
    if (data.save) { // pack an autosave and read it back, so that a damaged one is never stored
      const { compressSave, decodeStoredSave } = await import('./save_codec.js'), json = JSON.stringify(data.save), text = compressSave(json);
      if (JSON.stringify(decodeStoredSave(text)) !== json) throw new Error('Packed save does not read back');
      self.postMessage({ key: data.key, orders: text }); return;
    }
    ready ??= import('./systems.js').then(m => m.createSystems());
    const systems = await ready, freeze = v => { if (v && typeof v === 'object' && !Object.isFrozen(v)) { Object.freeze(v); for (const x of Object.values(v)) freeze(x); } return v; };
    const orders = systems.planAI(freeze(data.state), { expectedTurn: data.turn });
    self.postMessage({ key: data.key, orders });
  } catch (error) { self.postMessage({ key: data.key, error: String(error?.message || error) }); }
};
