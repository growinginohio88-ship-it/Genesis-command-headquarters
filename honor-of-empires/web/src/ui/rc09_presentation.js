import { phase102Header } from './phase102_art.js';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ERAS=['ancient','bronze','iron','medieval','renaissance','industrial','modern','future'];
export function presentationEra(e){return e==='world_wars'?'industrial':ERAS.includes(e)?e:'ancient';}
export function popupHeader(era,kind,title,sub=''){
 const e=presentationEra(era);
 return '<header class="rc09-popup-header" data-era="'+e+'" style="--rc09-header:url(&quot;'+esc(phase102Header(kind,e))+'&quot;)"><h2>'+esc(title)+'</h2>'+(sub?'<p>'+esc(sub)+'</p>':'')+'</header>';
}
export const battleReportMark='<svg viewBox="0 0 32 32" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 4l5 1 15 15-4 4L5 9 4 4Zm24 0-5 1-15 15 4 4L27 9l1-5ZM6 22l4 4m12-4-4 4M4 28l4-4m20 4-4-4"/><circle cx="16" cy="16" r="7.2" fill="#25252a" stroke="#e3c98b"/><path d="M16 11.8v4.9" stroke="#fff0c4" stroke-width="2.4"/><circle cx="16" cy="20" r="1" fill="#fff0c4" stroke="none"/></svg>';
export function battleReportRows(state,canView){
 const unread=new Set(state.pendingBattleReports||[]);
 return (state.battleReports||[]).filter(canView).map(r=>({id:r.id,name:r.name||'Battle report',year:r.year||'',turn:r.turn,unread:unread.has(r.id),result:r.winnerId===state.playerCivilizationId?r.winRankLabel||'Victory':r.loserId===state.playerCivilizationId?r.loseRankLabel||'Defeat':'Battle concluded'})).sort((a,b)=>Number(b.unread)-Number(a.unread)||(b.turn??0)-(a.turn??0));
}
export function battleReportsFlyoutHtml(rows){return '<div class="rc09-report-heading"><b>Battle reports</b><button class="act sm" data-report-close aria-label="Close battle reports">×</button></div><div class="rc09-report-list">'+(rows.length?rows.map(r=>'<button data-report-id="'+esc(r.id)+'"><strong>'+esc(r.name)+(r.unread?' <span class="rc09-unread">NEW</span>':'')+'</strong><small>'+esc([r.year,r.result].filter(Boolean).join(' · '))+'</small></button>').join(''):'<p class="note">No battle reports to display.</p>')+'</div>';}
