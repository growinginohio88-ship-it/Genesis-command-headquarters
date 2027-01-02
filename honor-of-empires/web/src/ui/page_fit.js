/** RC-03: discrete named sections, not horizontal leaves. Existing DOM controls
 * are moved (not copied); only a genuinely long section scrolls vertically. */
import { fillsWindow, scrollsWhole, POPUP_PANELS, pageKey } from './ui_map.js';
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
  this.ui=ui;this.root=ui.root;this.body=ui.$('sheet-b');this.chips=ui.$('sheet-chips');this.pager=ui.$('sheet-pager');this.foot=ui.$('sheet-foot');
  this.key='';this.part=null;this.leaf=0;this.at=0;this.groups=[];
  if(!this.body||typeof MutationObserver==='undefined')return;
  this.watch={childList:true,subtree:true};
  this.obs=new MutationObserver(list=>{if(list.some(m=>m.addedNodes.length||m.removedNodes.length))this.run();});
  this.obs.observe(this.body,this.watch);
  if(typeof ResizeObserver!=='undefined'){this.size=new ResizeObserver(()=>{const s=this.body.clientWidth+'x'+this.body.clientHeight;if(s!==this.last){this.last=s;this.run(true);}});this.size.observe(this.body);}
  this.chips.addEventListener('change',e=>{if(e.target.matches('select'))this.show(Number(e.target.value));});
  this.body.addEventListener('toggle',()=>this.measure(),true);
  this.body.addEventListener('load',()=>this.measure(),true);
 }
 destroy(){this.obs?.disconnect();this.size?.disconnect();}
 get flow(){return this.groups[this.at]?.flow;}
 run(resized=false){
  const ui=this.ui,panel=ui.panel,tab=ui.tab?.[panel],sheet=ui.$('sheet');
  if(!panel||!this.body.clientHeight)return;
  const popup=POPUP_PANELS.has(panel),whole=scrollsWhole(panel,tab),fills=fillsWindow(panel,tab);
  sheet.classList.toggle('page',!popup);sheet.classList.toggle('fills',fills);sheet.classList.toggle('scrolls',whole);sheet.classList.toggle('tabs-top',panel==='research');
  const key=[pageKey(panel,tab),panel==='diplomacy'?ui.selCiv||'':'',panel==='cityview'?ui.$('sheet-title').textContent:'',ui.pickLeader?'pick':''].join('|');
  if(key!==this.key){this.key=key;this.part=null;this.body.scrollTop=0;}
  try{
   if(popup||whole||fills){this.groups=[];this.bar();this.count();return;}
   if(resized&&this.body.querySelector(':scope > .fit-root'))this.unwrap();
   if(!this.body.querySelector(':scope > .fit-root'))this.build();else this.measure();
  }finally{this.obs.takeRecords();}
 }
 unwrap(){const nodes=this.blocks||[];this.body.replaceChildren(...nodes.map(b=>b.node));this.kept=nodes;}
 collect(parent,chain,out){for(const node of [...parent.childNodes]){
  if(node.nodeType===3&&!node.textContent.trim())continue;
  if(node.nodeType===1&&node.matches(WRAP))this.collect(node,[...chain,node],out);else out.push({node,chain});
 }}
 cityRail(){
  const rail=this.ui.$('sheet-tabs'),own=this.body.querySelector('.ctabs');
  if(own)rail.replaceChildren(own);else if(this.ui.panel!=='cityview'&&rail.querySelector('.ctabs'))rail.replaceChildren();
 }
 build(){
  const body=this.body;if(!this.kept)this.cityRail();
  const blocks=this.blocks=this.kept||this.collect(body,[],[]);this.kept=null;
  if(!blocks.length){this.groups=[];this.bar();this.count();return;}
  const named=blocks.some(b=>b.node.dataset?.part),parts=[];let cur=null;
  for(const b of blocks){
   const el=b.node,head=el.nodeType===1&&(named?el.dataset.part:el.matches(HEAD));
   if(head||!cur){const title=head?el.dataset.part||partName(headText(el)):'SUMMARY';
    cur={title,blocks:[]};parts.push(cur);}
   cur.blocks.push(b);
  }
  const root=document.createElement('div');root.className='fit-root';body.replaceChildren(root);
  const make=(list,title,titles)=>{const el=document.createElement('div'),flow=document.createElement('div');el.className='fit-part';flow.className='fit-flow';el.append(flow);root.append(el);const g={el,flow,title,titles,blocks:list,leaves:1};this.fill(g,list);return g;};
  // Prefer one compact page when all controls fit. Otherwise use explicit named sections.
  const one=make(blocks,'SUMMARY',parts.map(p=>p.title));
  if(parts.length===1||(!named&&one.flow.scrollHeight<=one.flow.clientHeight+2)){
   this.groups=[one];this.bar();this.show(0,0,true);return;
  }
  root.replaceChildren();this.groups=parts.map(p=>make(p.blocks,p.title,[p.title]));
  this.bar();const i=this.groups.findIndex(g=>g.title===this.part);this.show(i<0?0:i,0,true);
 }
 fill(g,blocks){
  g.flow.replaceChildren();let path=[],hosts=[g.flow];
  for(const b of blocks){
   let k=0;while(k<path.length&&path[k]===b.chain[k])k++;
   path=b.chain;hosts.length=k+1;
   for(let i=k;i<path.length;i++){const w=path[i].cloneNode(false);w.classList.add('fit-w');w.classList.remove('v6-tight','v6-flow');hosts[k+(i-k)].append(w);hosts.push(w);}
   hosts.at(-1).append(b.node);
  }
 }
 leaves(){return 1;}
 measure(){const g=this.groups[this.at];if(!g?.flow?.isConnected)return;g.flow.scrollLeft=0;this.count();}
 show(i,leaf=0,quiet=false){
  const g=this.groups[i];if(!g)return;this.at=i;this.part=g.title;this.leaf=0;
  this.groups.forEach((x,j)=>{x.el.hidden=j!==i;});
  const pick=this.chips.querySelector('select');if(pick)pick.value=String(i);
  g.flow.scrollTop=0;g.flow.scrollLeft=0;this.body.scrollTop=0;this.count();
  if(!quiet)this.ui.advisor?.refresh?.();
 }
 // Compatibility for callers: no leaf paging or swipe navigation remains.
 goLeaf(){this.leaf=0;}
 turn(){return false;}
 bar(){
  const many=this.groups.length>1;this.chips.hidden=!many;this.ui.$('sheet').classList.remove('crowded');
  this.chips.innerHTML=many?'<select aria-label="Part of this page">'+this.groups.map((g,i)=>'<option value="'+i+'">'+safe(g.title)+'</option>').join('')+'</select>':'';
 }
 count(){this.pager.hidden=true;this.foot.hidden=true;}
 reveal(el){
  const i=this.groups.findIndex(g=>g.flow?.contains(el));if(i<0){if(!this.body.contains(el))return false;}
  else if(i!==this.at)this.show(i,0,true);
  for(let p=el.parentElement;p&&p!==this.body;p=p.parentElement)if(p.tagName==='DETAILS')p.open=true;
  el.scrollIntoView?.({block:'nearest',inline:'nearest'});return true;
 }
}
