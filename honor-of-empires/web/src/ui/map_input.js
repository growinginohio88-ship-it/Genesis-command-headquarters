/** Pointer movement is applied once in the map's existing rAF, before painting.
 * Raw events only update coordinates; release flushes the final position before tap decisions.
 */
export function bindMapInput(map) {
  const el=map.canvas, pointers=new Map(), listeners=[];
  let moved=false,start=null,pinch=null,pending=false,dead=false;
  el.style.touchAction='none';
  const listen=(name,fn,options)=>{el.addEventListener(name,fn,options);listeners.push([name,fn,options]);};
  const queue=()=>{if(!pending){pending=true;map.scheduleFrame();}};
  const update=e=>{
    const p=pointers.get(e.pointerId);if(!p)return false;
    const changed=p.x!==e.clientX||p.y!==e.clientY;
    p.x=e.clientX;p.y=e.clientY;
    if(pointers.size===1&&start&&Math.abs(p.x-start.x)+Math.abs(p.y-start.y)>7)moved=true;
    return changed;
  };
  function flush() {
    if(!pending||dead)return;
    pending=false;
    if(pointers.size===1&&start&&moved){
      const p=pointers.values().next().value,s=map.scale(),k=1/Math.cos(map.tilt()*Math.PI/180);
      map.cam.x=start.cam.x-(p.x-start.x)/s;
      map.cam.y=start.cam.y-(p.y-start.y)/s*k;
      map.clamp();map.moveByHand();
    }else if(pointers.size===2&&pinch){
      const [a,b]=pointers.values(),r=map.host.getBoundingClientRect();
      map.zoomAround((a.x+b.x)/2-r.left,(a.y+b.y)/2-r.top,pinch.z*Math.hypot(a.x-b.x,a.y-b.y)/Math.max(1,pinch.d));
    }
  }
  listen('pointerdown',e=>{
    if(dead)return;flush();map.cancelCameraAnimation?.();
    el.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(pointers.size===1){moved=false;start={x:e.clientX,y:e.clientY,cam:{...map.cam}};}
    if(pointers.size===2){const [a,b]=pointers.values();pinch={d:Math.hypot(a.x-b.x,a.y-b.y),z:map.cam.z};moved=true;}
  });
  listen('pointermove',e=>{
    if(dead||!update(e))return;
    if((pointers.size===1&&moved)||(pointers.size===2&&pinch))queue();
  });
  function end(e,cancelled) {
    if(dead||!pointers.has(e.pointerId))return;
    if(!cancelled&&update(e)&&((pointers.size===1&&moved)||(pointers.size===2&&pinch)))pending=true;
    flush();
    const single=pointers.size===1;
    pointers.delete(e.pointerId);
    if(pointers.size<2)pinch=null;
    if(!cancelled&&single&&!moved&&start){const r=map.host.getBoundingClientRect();map.handleTap(e.clientX-r.left,e.clientY-r.top);}
    if(pointers.size===0){start=null;map.settle();}
    else if(pointers.size===1){const p=pointers.values().next().value;start={x:p.x,y:p.y,cam:{...map.cam}};}
    if(cancelled)moved=true;
  }
  listen('pointerup',e=>end(e,false));
  listen('pointercancel',e=>end(e,true));
  listen('lostpointercapture',e=>end(e,true));
  listen('wheel',e=>{
    if(dead)return;e.preventDefault();flush();
    const r=map.host.getBoundingClientRect();
    map.zoomAround(e.clientX-r.left,e.clientY-r.top,map.cam.z*Math.exp(-e.deltaY*.0016));
  },{passive:false});
  return {flush,destroy(){
    dead=true;pending=false;
    for(const [name,fn,options] of listeners)el.removeEventListener(name,fn,options);
    for(const id of pointers.keys())try{if(el.hasPointerCapture?.(id))el.releasePointerCapture(id);}catch{}
    pointers.clear();start=null;pinch=null;
  }};
}
