/* CT-B02: renderer has no authority over simulation, timer or saves. */
const LivingFrontier=(()=>{
 const scenes=new Map(),rigs=new Map(),portraits=new Map(),zones=new Set(['back','front']),modes=new Set(['static','tile','drift']),motions=new Set(['static','wheel','sway','gait','frames','projected-wheel']);
 const idOK=x=>typeof x==='string'&&/^[a-z0-9_-]{1,64}$/.test(x),assetOK=x=>typeof x==='string'&&/^assets\/(?:frontier|living-frontier)\/[a-z0-9_\/-]+\.webp$/.test(x)&&!x.includes('..');
 const finite=(x,min,max)=>Number.isFinite(x)&&x>=min&&x<=max;
 const boxOK=b=>Array.isArray(b)&&b.length===4&&finite(b[0],-100,100)&&finite(b[1],-100,100)&&finite(b[2],.1,300)&&finite(b[3],.1,300);
 const pivotOK=p=>Array.isArray(p)&&p.length===2&&p.every(x=>finite(x,0,100));
 function validate(items,kind){if(!Array.isArray(items)||!items.length||items.length>48)throw Error('Invalid '+kind+' layers');const ids=new Set();for(const p of items){if(!p||!idOK(p.id)||ids.has(p.id)||!assetOK(p.src)||!boxOK(p.box)||!finite(p.order,0,99))throw Error('Invalid '+kind+' layer');ids.add(p.id);if(kind==='scene'){if(!zones.has(p.zone)||!modes.has(p.mode)||!finite(p.period??20,.25,180)||!finite(p.drift??-2,-30,30)||!finite(p.tile??100,10,300))throw Error('Invalid scene motion')}else if(!motions.has(p.motion)||!pivotOK(p.pivot)||!finite(p.period??1.8,.15,20)||!finite(p.phase??0,-20,20))throw Error('Invalid rig motion');if(kind==='rig'&&p.motion==='frames'&&(!Number.isInteger(p.frames)||!finite(p.frames,2,32)||!Number.isInteger(p.idle??0)||!finite(p.idle??0,0,p.frames-1)))throw Error('Invalid frame strip');if(kind==='rig'&&p.motion==='projected-wheel'&&(p.pivot[0]!==50||p.pivot[1]!==50))throw Error('Projected wheel needs a centered axle')}return JSON.parse(JSON.stringify(items)).sort((a,b)=>a.order-b.order)}
 function registerScene(id,layers){if(!idOK(id))throw Error('Invalid scene ID');const sorted=validate(layers,'scene');if(!sorted.some(x=>x.zone==='back'))throw Error('Scene needs a back layer');scenes.set(id,sorted)}
 function registerRig(id,parts){if(!idOK(id))throw Error('Invalid rig ID');rigs.set(id,validate(parts,'rig'))}
 function unregisterScene(id){scenes.delete(id)}function unregisterRig(id){rigs.delete(id)}
 function hasScene(id){return scenes.has(id)}
 // Validate and decode the complete pack before switching from legacy fallback. No partial pack on failure.
 async function prepareCatalog(pack){
 const nextScenes=new Map(),nextRigs=new Map(),nextPortraits=new Map(),sources=new Set(),requirements=[];
 for(const [id,layers] of Object.entries(pack.scenes||{})){if(!idOK(id))throw Error('Invalid scene ID');const sorted=validate(layers,'scene');if(!sorted.some(p=>p.zone==='back'))throw Error('Scene needs a back layer');nextScenes.set(id,sorted);for(const p of sorted)sources.add(p.src)}
 for(const [id,parts] of Object.entries(pack.rigs||{})){if(!idOK(id))throw Error('Invalid rig ID');const sorted=validate(parts,'rig');nextRigs.set(id,sorted);for(const p of sorted){sources.add(p.src);if(p.motion==='frames'||p.motion==='projected-wheel')requirements.push(p)}}
 for(const [id,src] of Object.entries(pack.portraits||{})){if(!/^portrait_[a-z0-9_]{1,64}$/.test(id)||!assetOK(src))throw Error('Invalid portrait mapping');nextPortraits.set(id,src);sources.add(src)}
 const dimensions=new Map();for(const src of sources){const img=new Image();img.src=src;await img.decode();if(!img.naturalWidth||!img.naturalHeight)throw Error('Cannot decode '+src);dimensions.set(src,[img.naturalWidth,img.naturalHeight])}
 for(const p of requirements){const [w,h]=dimensions.get(p.src);if(p.motion==='frames'&&(w%p.frames!==0||w/p.frames<8||h<8))throw Error('Frame strip width not divisible or too small: '+p.src);if(p.motion==='projected-wheel'&&w!==h)throw Error('Projected wheel source must be square: '+p.src)}
 for(const [id,layers] of nextScenes)scenes.set(id,layers);for(const [id,parts] of nextRigs)rigs.set(id,parts);for(const [id,src] of nextPortraits)portraits.set(id,src)
 }
 function portrait(id,fallback){return portraits.get(id)||fallback}
 function unregisterPortrait(id){portraits.delete(id)}
 function box(b){return 'left:'+b[0]+'%;top:'+b[1]+'%;width:'+b[2]+'%;height:'+b[3]+'%'}
 function world(id,zone){const parts=scenes.get(id);if(!parts)return '';const markup=parts.filter(p=>p.zone===zone).map(p=>{const tile=p.tile??100,ratio=100*tile/(100+tile),image='background-image:url('+p.src+')',style=box(p.box)+';z-index:'+p.order+';--lf-period:'+(p.period??20)+'s;--lf-drift:'+(p.drift??-2)+'%;--lf-tile:'+tile+'%;--lf-ratio:'+ratio+'%';return '<div class="lfPlane" data-ct-key="plane-'+p.id+'" data-mode="'+p.mode+'" style="'+style+(p.mode==='tile'?'':';'+image)+'">'+(p.mode==='tile'?'<div class="lfTileStrip" style="'+image+'"></div>':'')+'</div>'}).join('');return '<div class="lf'+(zone==='back'?'Back':'Front')+'" aria-hidden="true">'+markup+'</div>'}
 function backdrop(id,fallback){return '<div class="frontierScene" style="background-image:url(\''+fallback+'\')"></div>'+world(id,'back')}
 function rig(id,pace){
 const parts=rigs.get(id);if(!parts)return '';const speed=pace==='Strenuous'?.75:pace==='Slow'?1.35:1;
 return '<div class="lfRig" aria-hidden="true">'+parts.map(p=>{
 const style=box(p.box)+';z-index:'+p.order+';transform-origin:'+p.pivot[0]+'% '+p.pivot[1]+'%;--lf-period:'+((p.period??1.8)*speed)+'s;--lf-phase:'+(p.phase??0)+'s',common='class="lfPart" data-ct-key="part-'+p.id+'" data-motion="'+p.motion+'"';
 if(p.motion==='frames')return '<div '+common+' style="'+style+';--lf-frames:'+p.frames+';--lf-strip-width:'+(p.frames*100)+'%;--lf-idle:'+(-100*(p.idle??0)/p.frames)+'%"><img class="lfFrameStrip" alt="" src="'+p.src+'"></div>';
 if(p.motion==='projected-wheel')return '<svg '+common+' style="'+style+'" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><g class="lfProjectedSpin"><image href="'+p.src+'" x="0" y="0" width="100" height="100"/></g></svg>';
 return '<img '+common+' alt="" src="'+p.src+'" style="'+style+'">';
 }).join('')+'</div>'
 }
 function walkers(people,pace,golden=false){const boxes=golden?[[37,53,6.5,24],[10,54,6.5,24],[49,46,7,25],[39,47,7,25],[57,44,6,23],[24,46,7,25],[62,43,6,22],[8,49,8,29]]:[[31,49,9,29],[14,49,9,29],[49,46,7,25],[39,47,7,25],[57,44,6,23],[24,46,7,25],[62,43,6,22],[8,49,8,29]];const entries=people.slice(0,boxes.length).map((p,i)=>{if(!idOK(p.id))return '';const body=rig(p.rig,pace);if(!body)return '';const b=boxes[i];return '<div class="lfWalker" data-ct-key="walker-'+p.id+'" style="'+box(b)+';z-index:'+i+'"><i class="lfFootShadow"></i>'+body+'</div>'}).join('');return entries?'<div class="lfWalkers" aria-hidden="true">'+entries+'</div>':''}
 function key(n){if(n.nodeType!==1)return '';return n.getAttribute('data-ct-key')||n.id||(['MAIN','NAV'].includes(n.tagName)?n.tagName:'')||(((n.parentNode?.nodeType===11||n.parentElement?.matches('#app, main, .view, .frontierTravel'))&&n.classList.length)?n.classList[0]:'')}
 function compatible(a,b){return a&&a.nodeType===b.nodeType&&(a.nodeType!==1||a.nodeName===b.nodeName&&key(a)===key(b))}
 function patch(a,b){if(a.isEqualNode(b))return;if(a.nodeType!==1){if(a.nodeValue!==b.nodeValue)a.nodeValue=b.nodeValue;return}
 const open=a.tagName==='DETAILS'&&a.open;
 for(const attr of Array.from(a.attributes))if(!(attr.name==='open'&&open)&&!b.hasAttribute(attr.name))a.removeAttribute(attr.name);
 for(const attr of Array.from(b.attributes))if(a.getAttribute(attr.name)!==attr.value)a.setAttribute(attr.name,attr.value);
 if(a.tagName==='INPUT'&&a.type==='range'&&a!==document.activeElement&&a.value!==b.value)a.value=b.value;
 children(a,b);
 if(a.tagName==='SELECT'&&a.value!==b.value)a.value=b.value;
 }
 function children(a,b){const prior=Array.from(a.childNodes),used=new Set();let cursor=a.firstChild;for(const wanted of Array.from(b.childNodes)){let match=cursor&&!used.has(cursor)&&compatible(cursor,wanted)?cursor:null;if(!match&&key(wanted))match=prior.find(n=>!used.has(n)&&compatible(n,wanted));if(!match){match=wanted.cloneNode(true);a.insertBefore(match,cursor)}else{if(match!==cursor)a.insertBefore(match,cursor);patch(match,wanted)}used.add(match);cursor=match.nextSibling}for(const n of prior)if(!used.has(n)&&n.parentNode===a)n.remove()}
 function render(app,html){if(!app.querySelector?.('.frontierTravel')||!document.createElement){app.innerHTML=html;return}const t=document.createElement('template');t.innerHTML=html;if(!t.content.querySelector('.frontierTravel')){app.innerHTML=html;return}children(app,t.content)}
 return Object.freeze({registerScene,unregisterScene,registerRig,unregisterRig,hasScene,prepareCatalog,portrait,unregisterPortrait,backdrop,world,rig,walkers,render});
})();
