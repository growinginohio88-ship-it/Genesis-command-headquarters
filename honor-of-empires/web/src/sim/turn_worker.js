import { resolveWorkerTurn } from './turn_worker_resolver.js';
self.onmessage = async ({data}) => {
  const id = data?.id;
  try { const payload = await resolveWorkerTurn(data.state,data.orders); self.postMessage({id,payload}); }
  catch(error) { self.postMessage({id,error:String(error?.message||error)}); }
};
