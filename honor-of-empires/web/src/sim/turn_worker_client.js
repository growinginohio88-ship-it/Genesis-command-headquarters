// One persistent module worker; all game transactions remain in the authoritative core.
let worker = null, sequence = 0;
const pending = new Map();
function reset(reason) {
  const old = worker; worker = null; old?.terminate();
  for (const item of pending.values()) { clearTimeout(item.timer); item.reject(new Error(reason)); }
  pending.clear();
}
export function resolveTurnOffThread(state, orders) {
  if (typeof Worker !== 'function') return Promise.resolve(null);
  if (!worker) {
    try { worker = new Worker(new URL('./turn_worker.js', import.meta.url), {type:'module',name:'hoe-turn'}); }
    catch (error) { return Promise.reject(new Error('Unable to start turn worker: '+error.message)); }
    worker.onmessage = ({data}) => {
      const item = pending.get(data?.id); if (!item) return;
      pending.delete(data.id); clearTimeout(item.timer);
      if (data.error) item.reject(new Error(data.error)); else item.resolve(data.payload);
    };
    worker.onerror = e => { e.preventDefault?.(); reset('Turn worker failed: '+(e.message||'unknown error')); };
    worker.onmessageerror = () => reset('Turn worker returned an unreadable response');
  }
  return new Promise((resolve,reject) => {
    const id = ++sequence;
    const timer = setTimeout(() => reset('Turn resolution timed out; retry from the unchanged campaign'), 120000);
    pending.set(id,{resolve,reject,timer});
    try { worker.postMessage({id,state,orders}); }
    catch(error) { pending.delete(id); clearTimeout(timer); reject(error); }
  });
}
