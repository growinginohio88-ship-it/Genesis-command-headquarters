/**
 * Thinking ahead (27 Dec 2026). Working out the moves of a hundred and fifty nations is the longest part of a turn, so it
 * begins as soon as the turn does, on another core of the phone, while the player looks at his own. When he ends the
 * turn the moves are usually there. All nations therefore plan from the same picture: the world as the turn began. Every
 * order is still checked against the world as it is when the turn is resolved. Without workers, or when one fails, the
 * page plans by itself as before.
 */
export class Thinking {
  constructor(campaign) {
    this.job = null; this.dead = false; this.seq = 0; this.waiting = new Map();
    try {
      this.worker = new Worker(new URL('./ai_worker.js', import.meta.url), { type: 'module' });
      this.worker.onmessage = ({ data }) => { const w = this.waiting.get(data.key); this.waiting.delete(data.key); w?.(data.error ? null : data.orders); if (data.error) this.stop(); };
      this.worker.onerror = () => this.stop();
    } catch { this.dead = true; }
    this.campaign = campaign;
  }
  /** Begin on this turn's moves. Asking twice for the same turn changes nothing. */
  begin(state) {
    if (this.dead || this.job?.turn === state.turn && this.job.id === state.campaignId) return;
    const key = ++this.seq;
    try { const done = new Promise(res => this.waiting.set(key, res)); this.worker.postMessage({ key, turn: state.turn, state, campaign: this.campaign }); this.job = { turn: state.turn, id: state.campaignId, done }; }
    catch { this.stop(); }
  }
  /** Pack a save away from the screen: its text, already read back and compared, or null when the page has to do it. */
  async pack(envelope) {
    if (this.dead) return null; const key = ++this.seq;
    try { const done = new Promise(res => this.waiting.set(key, res)); this.worker.postMessage({ key, save: envelope }); const text = await done; return typeof text === 'string' ? text : null; }
    catch { this.waiting.delete(key); return null; }
  }
  /** The orders for this turn, or null when the page has to plan by itself. */
  async orders(state) { return this.dead || this.job?.turn !== state.turn || this.job.id !== state.campaignId ? null : this.job.done; }
  stop() { this.dead = true; this.job = null; try { this.worker?.terminate(); } catch { /* gone already */ } for (const w of this.waiting.values()) w(null); this.waiting.clear(); }
}
