/* CT-B02: renderer has no authority over simulation, timer or saves. */
const LivingFrontier=(()=>{
 const scenes=new Map(),rigs=new Map(),zones=new Set(['back','front']),modes=new Set(['static','tile','drift']),motions=new Set(['static','wheel','sway','gait']);
 const idOK=x=>typeof x==='string'&&/^[a-z0-9_-]{1,64}$/.test(x),assetOK=x=>typeof x==='string'&&/^assets\/(?:frontier|living-frontier)\/[a-z0-9_\/-]+\.webp$/.test(x)&&!x.includes('..');
 const finite=(x,min,max)=>Number.isFinite(x)&&x>=min&&x<=max;
 const boxOK=b=>Array.isArray(b)&&b.length===4&&finite(b[0],-100,100)&&finite(b[1],-100,100)&&finite(b[2],.1,300)&&finite(b[3],.1,300);
 const pivotOK=p=>Array.isArray(p)&&p.length===2&&p.every(x=>finite(x,0,100));
 function validate(items,kind){if(!Array.isArray(items)||!items.length||items.length>48)throw Error('Invalid '+kind+' layers');const ids=new Set();for(const p of items){if(!p||!idOK(p.id)||ids.has(p.id)||!assetOK(p.src)||!boxOK(p.box)||!finite(p.order,0,99))throw Error('Invalid '+kind+' layer');ids.add(p.id);if(kind==='scene'){if(!zones.has(p.zone)||!modes.has(p.mode)||!finite(p.period??20,.25,180)||!finite(p.drift??-2,-30,30)||!finite(p.tile??100,10,300))throw Error('Invalid scene motion')}else if(!motions.has(p.motion)||!pivotOK(p.pivot)||!finite(p.period??1.8,.15,20)||!finite(p.phase??0,-20,20))throw Error('Invalid rig motion')}return JSON.parse(JSON.stringify(items)).sort((a,b)=>a.order-b.order)}
 function registerScene(id,layers){if(!idOK(id))throw Error('Invalid scene ID');const sorted=validate(layers,'scene');if(!sorted.some(x=>x.zone==='back'))throw Error('Scene needs a back layer');scenes.set(id,sorted)}
 function registerRig(id,parts){if(!idOK(id))throw Error('Invalid rig ID');rigs.set(id,validate(parts,'rig'))}
 function unregisterScene(id){scenes.delete(id)}function unregisterRig(id){rigs.delete(id)}
 function box(b){return 'left:'+b[0]+'%;top:'+b[1]+'%;width:'+b[2]+'%;height:'+b[3]+'%'}
 function world(id,zone){const parts=scenes.get(id);if(!parts)return '';const markup=parts.filter(p=>p.zone===zone).map(p=>{const tile=p.tile??100,ratio=100*tile/(100+tile),image='background-image:url('+p.src+')',style=box(p.box)+';z-index:'+p.order+';--lf-period:'+(p.period??20)+'s;--lf-drift:'+(p.drift??-2)+'%;--lf-tile:'+tile+'%;--lf-ratio:'+ratio+'%';return '<div class="lfPlane" data-ct-key="plane-'+p.id+'" data-mode="'+p.mode+'" style="'+style+(p.mode==='tile'?'':';'+image)+'">'+(p.mode==='tile'?'<div class="lfTileStrip" style="'+image+'"></div>':'')+'</div>'}).join('');return '<div class="lf'+(zone==='back'?'Back':'Front')+'" aria-hidden="true">'+markup+'</div>'}
 function backdrop(id,fallback){return '<div class="frontierScene" style="background-image:url(\''+fallback+'\')"></div>'+world(id,'back')}
 function rig(id,pace){const parts=rigs.get(id);if(!parts)return '';const speed=pace==='Strenuous'?.75:pace==='Slow'?1.35:1;return '<div class="lfRig" aria-hidden="true">'+parts.map(p=>'<img class="lfPart" data-ct-key="part-'+p.id+'" data-motion="'+p.motion+'" alt="" src="'+p.src+'" style="'+box(p.box)+';z-index:'+p.order+';transform-origin:'+p.pivot[0]+'% '+p.pivot[1]+'%;--lf-period:'+((p.period??1.8)*speed)+'s;--lf-phase:'+(p.phase??0)+'s">').join('')+'</div>'}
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
 return Object.freeze({registerScene,unregisterScene,registerRig,unregisterRig,backdrop,world,rig,render});
})();
