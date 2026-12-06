import { BUILD_INFO } from './build_info.js';
export { BUILD_INFO };
const errors = [];
let installed = false;
const DIAGNOSTICS_KEY='hoe_local_diagnostics_v1';
try { const saved=JSON.parse(localStorage.getItem(DIAGNOSTICS_KEY)||'[]'); if(Array.isArray(saved)) errors.push(...saved.filter(e=>e&&typeof e.message==='string').slice(-20)); } catch {}
const clip = (v, n=1500) => String(v ?? '').slice(0,n);
function remember(error, source) {
  const message = clip(error?.message || error || 'Unknown error');
  errors.push({time:new Date().toISOString(), source, message, stack:clip(error?.stack,2500)});
  if(errors.length>20) errors.shift();
  try { localStorage.setItem(DIAGNOSTICS_KEY,JSON.stringify(errors)); } catch {}
}
export function recordDiagnostic(error,source='game'){remember(error,source);}
export function installErrorCapture() {
  if(installed || typeof window==='undefined') return; installed=true;
  window.addEventListener('error', e=>remember(e.error || e.message,'error'));
  window.addEventListener('unhandledrejection', e=>remember(e.reason,'promise'));
}
// Android uses the system document picker, avoiding unsupported WebView blob downloads.
export async function exportTextFile(text, name) {
  const cap=globalThis.Capacitor;
  if(cap?.isNativePlatform?.() && cap.getPlatform?.()==='android'){
    const plugin=cap.Plugins?.HoeExport;
    if(!plugin?.saveText) throw Error('Native export unavailable in this build. Use the new beta APK.');
    const result=await plugin.saveText({name,text:String(text)});
    return !result.cancelled;
  }
  const url=URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'}));
  const a=document.createElement('a'); a.href=url; a.download=name; document.body.append(a); a.click(); a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),3000); return true;
}
export function openProblemReport({session,makeSave}={}) {
  const old=document.querySelector('.beta-report-modal'); if(old) old.remove();
  const m=document.createElement('div'); m.className='modal beta-report-modal';
  const card=document.createElement('div'); card.className='card'; m.append(card);
  card.innerHTML='<h2>REPORT A PROBLEM</h2><p class="note">Describe what happened. Nothing is sent automatically. Save the report and optionally your campaign, then share them with the beta coordinator.</p><p class="note" data-build></p><label>What happened?<textarea rows="5" style="width:100%" data-description placeholder="What were you doing? What did you expect?"></textarea></label><label style="display:block"><input type="checkbox" data-logs checked> Include recent error messages and stack traces</label><div class="acts"><button class="act primary" data-report>EXPORT REPORT</button><button class="act" data-save>EXPORT CAMPAIGN</button><button class="act" data-close>CLOSE</button></div><p class="note" role="status" data-status></p>';
  card.querySelector('[data-build]').textContent=BUILD_INFO.label;
  const status=card.querySelector('[data-status]'); const save=card.querySelector('[data-save]'); save.hidden=!makeSave;
  const safeName=()=>new Date().toISOString().replace(/[^0-9]/g,'').slice(0,14);
  card.querySelector('[data-report]').onclick=async()=>{try{
    const st=session?.state;
    const report={build:BUILD_INFO,time:new Date().toISOString(),description:clip(card.querySelector('[data-description]').value,10000),platform:clip(navigator.userAgent,300),turn:st?.turn??null,era:st?.civilizations?.[session?.playerId]?.eraId??null,errors:card.querySelector('[data-logs]').checked?errors.slice():[]};
    status.textContent=await exportTextFile(JSON.stringify(report,null,2),'HOE_report_'+safeName()+'.json')?'Report exported. Share it with your beta coordinator.':'Export cancelled.';
  }catch(e){status.textContent='Export failed: '+clip(e.message);}};
  save.onclick=async()=>{try{status.textContent=await exportTextFile(await makeSave(),'HOE_campaign_'+safeName()+'.hoe')?'Campaign exported. Share it with your beta coordinator.':'Export cancelled.';}catch(e){status.textContent='Export failed: '+clip(e.message);}};
  card.querySelector('[data-close]').onclick=()=>m.remove(); document.body.append(m);
}
