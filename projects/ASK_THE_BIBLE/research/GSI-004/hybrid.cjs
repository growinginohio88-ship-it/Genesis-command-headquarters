/* GSI-004: isolated candidate retrieval; never mutates or reorders base results. */
(function(root){
'use strict';
const norm=q=>String(q).toLowerCase().replace(/\s+/g,' ').trim();
const key=(row,mode,ref)=>ref(row)+(mode==='he'?'|'+row.speaker:'');
function select(config,q,mode,base,analysis,source){
 const empty=reason=>({reason,topics:[],rows:[]});
 if(!['bible','he'].includes(mode)||!Array.isArray(base))return empty('unsupported');
 if(analysis?.reviewRoute)return empty('reviewed-route');
 if(analysis?.atbCorrection||['reference','phrase'].includes(analysis?.atbGuidance?.atbType))return empty('exact-or-corrected');
 if(config.v3.bypass(q)||config.v2.bypass(q)||norm(q).split(' ').length<2)return empty('protected');
 // Never infer a requested speaker. All explicit or potentially ambiguous
 // named-speaker questions in direct-speech mode remain with the old engine.
 if(mode==='he'&&/\b(?:god|lord|jesus|christ|angel|holy|jehovah|father|son|spirit|ghost)\b/i.test(q))return empty('speaker-protected');
 if(/\b(?:denarius|denarii|shekel|cubit|talent|firmament)\b/i.test(q)&&/\b(?:meaning|mean|define|what is)\b/i.test(q))return empty('definition');
 // A negative instruction or dictionary request must not be treated as a
 // positive topic request. Leave the original search behavior intact.
 if(/\b(?:not (?:seeking|looking for|asking (?:for|about)|interested in)|instead of (?:advice|verses|scripture) (?:on|about)|(?:meaning|definition) of (?:the )?word)\b/i.test(q))return empty('scope-protected');
 const p3=config.v3.predict(config.model3,q),p2=config.v2.predict(config.model2,q);
 if(p3.status!=='suggest')return empty('abstain');
 let ids=p3.topics.slice(0,2);
 if(ids.length===1){
   if(p2.status==='suggest'&&p2.topics[0]!==ids[0])return empty('disagreement');
   if(p2.status!=='suggest'){
      const match=config.model3.aliases[ids[0]]?.some(t=>(' '+config.v3.normalize(q)+' ').includes(' '+t+' '));
      const d=p3.diagnostic||[];
      if(!match||!d[0]||d[0].score-(d[1]?.score||0)<.10)return empty('weak-single');
   }
 }
 const seen=new Set(base.slice(0,5).map(v=>key(v,mode,source.ref))),rows=[],topics=[];
 // Round robin so a second topic has a chance to appear. Duplicate references
 // below the first five base results can be surfaced as related passages.
 const queues=ids.map(id=>({id,refs:(config.refs[id]||[]).slice()}));
 for(let round=0;round<4&&rows.length<4;round++){
   for(const queue of queues){
     const reference=queue.refs[round];if(!reference)continue;
     for(const v of source.resolve(reference,mode)){
       if(source.ref(v)!==reference||!source.valid(v,mode))continue;
       const k=key(v,mode,source.ref);if(seen.has(k))continue;
       seen.add(k);rows.push({topic:queue.id,verse:v});
       if(!topics.includes(queue.id))topics.push(queue.id);
       if(rows.length===4)break;
     }
     if(rows.length===4)break;
   }
 }
 return {reason:rows.length?'related':'no-new-verified',topics,rows};
}
const api={select};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.GSIHybrid=api;
})(typeof globalThis!=='undefined'?globalThis:this);
