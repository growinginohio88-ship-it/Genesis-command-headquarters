/** RC-03: discrete named sections, not horizontal leaves. Existing DOM controls
 * are moved (not copied); only a genuinely long section scrolls vertically. */
import { fillsWindow, scrollsWhole, POPUP_PANELS, pageKey } from './ui_map.js';
const FEW_PAGES = 6, FEW_PARTS = 3; // this many or fewer are tabs; more are a dropdown
const WRAP = '.v6-page,.phase102-page,.wt,.wt-cards';
const HEAD = '.sec,.tier';
const safe = v=>String(v??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;');
export function partName(text) {
 const t=String(text||'').replace(/\s+/g,' ').replace(/\s*\?\s*$/,'').trim();
 const name=t.split(' · ')[0].replace(/\s*\(\d[^)]*\)\s*$/,'').trim()||t;
 return name.length>26?name.slice(0,25).trimEnd()+'…':name;
}
const headText=el=>{const c=el.cloneNode(true);c.querySelectorAll?.('button,svg,.pill').forEach(x=>x.remove());return c.textContent;};
export class PageFit {
 constructor(ui){
  this.ui=ui;this.root=ui.root;this.body=ui.$('sheet-b');this.chips=ui.$('sheet-chips');
  this.key='';this.part=null;this.at=0;this.groups=[];
  if(!this.body||typeof MutationObserver==='undefined')return;
  this.watch={childList:true,subtree:true};
  this.obs=new MutationObserver(list=>{if(list.some(m=>m.addedNodes.length||m.removedNodes.length))this.run();});
  this.obs.observe(this.body,this.watch);
  if(typeof ResizeObserver!=='undefined'){this.size=new ResizeObserver(()=>{const s=this.body.clientWidth+'x'+this.body.clientHeight;if(s!==this.last){this.last=s;this.run(true);}});this.size.observe(this.body);}
  this.chips.addEventListener('change',e=>{if(e.target.matches('select'))this.show(Number(e.target.value));});
  this.chips.addEventListener('click',e=>{const b=e.target.closest('[data-part-tab]');if(b)this.show(Number(b.dataset.partTab));});
  // An order redraws the page: the player stays where he was reading.
  this.body.addEventListener('scroll',e=>{if(e.target===this.flow)this.top=e.target.scrollTop;},true);
  this.body.addEventListener('toggle',()=>this.measure(),true);
  this.body.addEventListener('load',()=>this.measure(),true);
 }
 destroy(){this.obs?.disconnect();this.size?.disconnect();}
 get flow(){return this.groups[this.at]?.flow;}
 run(resized=false){
  const ui=this.ui,panel=ui.panel,tab=ui.tab?.[panel],sheet=ui.$('sheet');
  if(!panel||!this.body.clientHeight)return;
  const popup=POPUP_PANELS.has(panel),whole=scrollsWhole(panel,tab),fills=fillsWindow(panel,tab);
  sheet.classList.toggle('page',!popup);sheet.classList.toggle('fills',fills);sheet.classList.toggle('scrolls',whole);
  const key=[pageKey(panel,tab),panel==='diplomacy'?ui.selCiv||'':'',panel==='cityview'?ui.$('sheet-title').textContent:'',ui.pickLeader?'pick':''].join('|');
  if(key!==this.key){this.key=key;this.part=null;this.top=0;this.body.scrollTop=0;}
  try{
   if(popup||whole||fills){this.groups=[];this.bar();return;}
   if(resized&&this.body.querySelector(':scope > .fit-root'))this.unwrap();
   if(!this.body.querySelector(':scope > .fit-root'))this.build();else this.measure();
  }finally{this.picker();this.obs.takeRecords();}
 }
 unwrap(){const nodes=this.blocks||[];this.body.replaceChildren(...nodes.map(b=>b.node));this.kept=nodes;}
 collect(parent,chain,out){for(const node of [...parent.childNodes]){
  if(node.nodeType===3&&!node.textContent.trim())continue;
  if(node.nodeType===1&&node.matches(WRAP))this.collect(node,[...chain,node],out);else out.push({node,chain});
 }return out;}
 cityRail(){
  const rail=this.ui.$('sheet-tabs'),own=this.body.querySelector('.ctabs');
  if(own)rail.replaceChildren(own);else if(this.ui.panel!=='cityview'&&rail.querySelector('.ctabs'))rail.replaceChildren();
 }
 build(){
  const body=this.body;if(!this.kept)this.cityRail();
  const blocks=this.blocks=this.kept||this.collect(body,[],[]);this.kept=null;
  if(!blocks.length){this.groups=[];this.bar();return;}
  const named=blocks.some(b=>b.node.dataset?.part),parts=[];let cur=null;
  // A hidden hero picture, a back button or a filter strip is no section of its own: it opens the section after it.
  const light=b=>b.node.nodeType===1&&b.node.matches('.phase102-hero,.fit-back,[data-strip],[hidden]:not([data-part])');
  for(const b of blocks){
   const el=b.node,head=el.nodeType===1&&(named?el.dataset.part:el.matches(HEAD));
   if(head||!cur){
    const title=head?el.dataset.part||partName(headText(el)):'SUMMARY';
    if(cur&&cur.title==='SUMMARY'&&cur.blocks.every(light))cur.title=title;
    else{cur={title,blocks:[]};parts.push(cur);}
   }
   cur.blocks.push(b);
  }
  const root=document.createElement('div');root.className='fit-root';body.replaceChildren(root);
  const make=(list,titles)=>{const el=document.createElement('div'),flow=document.createElement('div');el.className='fit-part';flow.className='fit-flow';el.append(flow);root.append(el);const g={el,flow,title:titles[0],titles,blocks:list};this.fill(g,list);return g;};
  const fits=g=>g.flow.scrollHeight<=g.flow.clientHeight+2;
  // Prefer one compact page when all controls fit. Otherwise use explicit named sections.
  const one=make(blocks,parts.map(p=>p.title));
  if(parts.length===1||(!named&&fits(one))){this.groups=[one];this.bar();this.show(0,true,this.top);return;}
  root.replaceChildren();const groups=[];
  for(const p of parts){
   const prev=groups.at(-1),g=make(p.blocks,[p.title]);
   if(prev&&!named){
    // Neighbours share a section while both fit on it; a few opening lines never ask for a tap of their own.
    const short=groups.length===1&&prev.titles.length===1&&prev.short;
    const both=make([...prev.blocks,...p.blocks],[...prev.titles,p.title]);
    if(short||fits(both)){prev.el.remove();g.el.remove();groups[groups.length-1]=both;both.el.hidden=true;continue;}
    both.el.remove();this.fill(prev,prev.blocks);this.fill(g,g.blocks);
   }
   g.short=this.contentHeight(g.flow)<body.clientHeight*(groups.length?.4:.7);groups.push(g);g.el.hidden=true;
  }
  for(const g of groups){const names=g.titles.filter(t=>t!=='SUMMARY'||g.titles.length===1);g.title=names.slice(0,2).join(' · ')+(names.length>2?' +':'');}
  this.groups=groups;this.bar();
  const i=groups.findIndex(g=>g.titles.includes(this.part));this.show(i<0?0:i,true,i<0?0:this.top);
 }
 contentHeight(flow){const last=[...flow.children].filter(e=>e.getClientRects().length).at(-1);return last?last.getBoundingClientRect().bottom-flow.getBoundingClientRect().top+flow.scrollTop:0;}
 fill(g,blocks){
  g.flow.replaceChildren();g.el.querySelectorAll(':scope > .fit-strip').forEach(x=>x.remove());let path=[],hosts=[g.flow];
  for(const b of blocks){
   // Filters and totals (data-strip) stay in sight above the part that scrolls.
   if(b.node.dataset?.strip!=null){let s=g.el.querySelector(':scope > .fit-strip');if(!s){s=document.createElement('div');s.className='fit-strip';g.flow.before(s);}s.append(b.node);continue;}
   let k=0;while(k<path.length&&path[k]===b.chain[k])k++;
   path=b.chain;hosts.length=k+1;
   for(let i=k;i<path.length;i++){const w=path[i].cloneNode(false);w.classList.add('fit-w');w.classList.remove('v6-tight','v6-flow');hosts[k+(i-k)].append(w);hosts.push(w);}
   hosts.at(-1).append(b.node);
  }
 }
 measure(){const g=this.groups[this.at];if(!g?.flow?.isConnected)return;g.flow.scrollLeft=0;}
 show(i,quiet=false,top=0){
  const g=this.groups[i];if(!g)return;this.at=i;this.part=g.titles[0];
  this.groups.forEach((x,j)=>{x.el.hidden=j!==i;});
  const pick=this.chips.querySelector('select');if(pick)pick.value=String(i);
  for(const b of this.chips.querySelectorAll('[data-part-tab]'))b.setAttribute('aria-pressed',String(Number(b.dataset.partTab)===i));
  g.flow.scrollTop=this.top=top||0;g.flow.scrollLeft=0;this.body.scrollTop=0;
  if(!quiet)this.ui.advisor?.refresh?.();
 }
 bar(){
  const many=this.groups.length>1;this.chips.hidden=!many;
  this.chips.innerHTML=many?'<select aria-label="Part of this page">'+this.groups.map((g,i)=>'<option value="'+i+'">'+safe(g.title)+'</option>').join('')+'</select>'
   +(this.groups.length<=FEW_PARTS?'<div class="part-tabs">'+this.groups.map((g,i)=>'<button data-part-tab="'+i+'">'+safe(g.title)+'</button>').join('')+'</div>':''):'';
 }
 /** The row under the title. A few pages are tabs, many are a dropdown, both the same height (CEO, 1 Jan 2027). The parts of a long page share the row. */
 picker(){
  const ui=this.ui,pages=ui.$('sheet-page'),count=ui.$('sheet-tabs').querySelectorAll('[data-tab]').length,own=!!ui.$('sheet-tabs').querySelector('.ctabs'),tabs=own||(count>0&&count<=FEW_PAGES);
  pages.hidden=!count||tabs;ui.$('sheet').classList.toggle('few-pages',tabs);ui.$('sheet').classList.toggle('few-parts',this.groups.length>1&&this.groups.length<=FEW_PARTS);
  ui.$('sheet-pick').hidden=pages.hidden&&this.chips.hidden;
 }
 reveal(el){
  const i=this.groups.findIndex(g=>g.flow?.contains(el));if(i<0){if(!this.body.contains(el))return false;}
  else if(i!==this.at)this.show(i,true);
  for(let p=el.parentElement;p&&p!==this.body;p=p.parentElement)if(p.tagName==='DETAILS'&&el!==p.querySelector(':scope > summary'))p.open=true;
  el.scrollIntoView?.({block:'nearest',inline:'nearest'});return true;
 }
}
