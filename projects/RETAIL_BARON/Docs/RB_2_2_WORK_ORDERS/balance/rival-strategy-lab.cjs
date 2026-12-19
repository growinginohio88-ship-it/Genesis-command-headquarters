// C06 autonomous rival strategy reference model; not live Unity runtime.
// Uses the prior competition and staffing labs. Fictional rules, no real-world predictions.
const {catalog,wages}=require('./realistic-economy-lab.cjs');
const {roles}=require('./staff-management-lab.cjs');
const {profiles,locations,world,addCompany,addStore,tick,netAssets}=require('./company-competition-lab.cjs');
const products=Object.fromEntries(catalog.map(p=>[p.id,p]));
const rules={"reviewDays":3,"horizonDays":7,"reserveDays":2,"minGain":500,"maxOpenStores":4,"maxTotalStores":8,"maxStaffPerStore":3,"newCapacity":360,"newAsset":30000,"setupFee":5000,"exitDays":2,"reductionFeeDays":1};
function clone(o){return JSON.parse(JSON.stringify(o));}

function company(w,id){return w.companies.find(c=>c.id===id);}

function owned(w,id){return w.stores.filter(s=>s.ownerId===id&&s.open);}

function dailyCosts(w,id){return owned(w,id).reduce((n,s)=>n+locations[s.location].rent+s.staff*wages.cashier*8,0);}

function reserve(w,id){const c=company(w,id);return c.unpaid+rules.reserveDays*dailyCosts(w,id);}

function candidates(w,id,demand){
 const c=company(w,id);if(!c||c.status!=="active")return [];
 const out=[];for(const policy of Object.keys(profiles))if(policy!==c.policy)out.push({kind:"price",policy});
 for(const s of owned(w,id).sort((a,b)=>a.id.localeCompare(b.id))){
  if(s.staff<rules.maxStaffPerStore&&120+s.staff*240<s.capacity)out.push({kind:"hire",store:s.id});
  if(s.staff>0)out.push({kind:"reduce",store:s.id});
  // No closure on the basis of one bad day: require actual loss, then forecast.
  if(w.day>=rules.reviewDays&&s.lastProfit<0)out.push({kind:"close",store:s.id});
 }
 if(owned(w,id).length<rules.maxOpenStores&&w.stores.filter(s=>s.ownerId===id).length<rules.maxTotalStores&&c.unpaid===0){
  for(const loc of Object.keys(locations))for(const sku of Object.keys(products))
   if((demand?.[loc]?.[sku]??0)>0&&!owned(w,id).some(s=>s.location===loc&&s.sku===sku))out.push({kind:"expand",location:loc,sku});
 }
 return out;
}

function applyDecision(w,id,a){
 const c=company(w,id);if(!c||c.status!=="active"||!a)return false;
 if(a.kind==="price"){if(!Object.hasOwn(profiles,a.policy)||a.policy===c.policy)return false;c.policy=a.policy;return true;}
 if(a.kind==="expand"){
  if(c.unpaid||!Object.hasOwn(locations,a.location)||!Object.hasOwn(products,a.sku)||owned(w,id).length>=rules.maxOpenStores||w.stores.filter(s=>s.ownerId===id).length>=rules.maxTotalStores||owned(w,id).some(s=>s.location===a.location&&s.sku===a.sku))return false;
  const cost=rules.newAsset+rules.setupFee,need=reserve(w,id)+rules.reserveDays*locations[a.location].rent;
  if(c.cash-cost<need)return false;
  return !!addStore(w,id,a.location,a.sku,{capacity:rules.newCapacity,asset:rules.newAsset,cashCost:cost});
 }
 const s=owned(w,id).find(s=>s.id===a.store);if(!s)return false;
 if(a.kind==="hire"){
  const wage=wages.cashier*8;if(c.unpaid||s.staff>=rules.maxStaffPerStore||120+s.staff*240>=s.capacity||c.cash-roles.cashier.hire<reserve(w,id)+rules.reserveDays*wage)return false;
  c.cash-=roles.cashier.hire;s.staff++;return true;
 }
 if(a.kind==="reduce"){
  const fee=rules.reductionFeeDays*wages.cashier*8;
  if(s.staff<1||c.cash<fee)return false;c.cash-=fee;s.staff--;return true;
 }
 if(a.kind==="close"){
  const fee=rules.exitDays*locations[s.location].rent+s.staff*rules.reductionFeeDays*wages.cashier*8;
  if(w.day<rules.reviewDays||s.lastProfit>=0||c.cash<fee)return false;
  c.cash-=fee;s.open=false;s.staff=0;return true;
 }
 return false;
}

function forecast(w,id,demand,action=null){
 const copy=clone(w);if(action&&!applyDecision(copy,id,action))return null;
 for(let d=0;d<rules.horizonDays;d++)tick(copy,demand);
 const c=company(copy,id);
 return {value:netAssets(copy,c),cash:c.cash,unpaid:c.unpaid,status:c.status,stores:owned(copy,id).length};
}

function chooseDecision(w,id,demand){
 const c=company(w,id);if(!c||c.status!=="active")return null;
 const baseline=forecast(w,id,demand);let best=null;
 for(const action of candidates(w,id,demand)){
  const f=forecast(w,id,demand,action);if(!f||f.unpaid>baseline.unpaid||f.status!=="active")continue;
  const gain=f.value-baseline.value;
  if(gain>=rules.minGain&&(!best||gain>best.gain))best={action,gain,baseline,forecast:f};
 }
 return best;
}

function reviewRivals(w,demand,aiIds){
 if(!Array.isArray(aiIds))throw Error("Explicit AI roster required");
 if(!w.strategy)w.strategy={lastReview:{},log:[]};
 const reviewed=[];
 for(const id of [...new Set(aiIds)].sort()){
  const c=company(w,id);if(!c||c.status!=="active")continue;
  const prev=w.strategy.lastReview[id];if(prev!==undefined&&w.day-prev<rules.reviewDays)continue;
  w.strategy.lastReview[id]=w.day;
  const pick=chooseDecision(w,id,demand);if(!pick||!applyDecision(w,id,pick.action))continue;
  const entry={day:w.day,id,action:pick.action,forecastGain:pick.gain};
  w.strategy.log.push(entry);reviewed.push(entry);
 }
 if(w.strategy.log.length>200)w.strategy.log=w.strategy.log.slice(-200);
 return reviewed;
}

function test(){
 let checks=0;const check=(v,m)=>{if(!v)throw Error(m);checks++;};
 const w=world(),p=addCompany(w,"player","Baron",200000),r=addCompany(w,"rival","Rival",200000);
 addStore(w,"player","town","apples",{capacity:360});addStore(w,"rival","town","apples",{capacity:360});
 const demand={town:{apples:240},suburb:{apples:250}};
 const snapshot=JSON.stringify(w),pick=chooseDecision(w,"rival",demand);
 check(JSON.stringify(w)===snapshot,"forecast is pure");check(pick&&pick.gain>=rules.minGain,"profitable decision exists");
 const initialPlayer=JSON.stringify(p),initialPlayerStores=JSON.stringify(owned(w,"player"));
 const actions=reviewRivals(w,demand,["rival","rival"]);
 check(actions.length===1,"one review per rival");check(JSON.stringify(p)===initialPlayer&&JSON.stringify(owned(w,"player"))===initialPlayerStores,"manual player unchanged");
 check(reviewRivals(w,demand,["rival"]).length===0,"same-day duplicate blocked");
 check(r.cash>=0&&r.unpaid===0,"budget maintained");
 const copy=clone(w);for(let i=0;i<12;i++){reviewRivals(w,demand,["rival"]);reviewRivals(copy,demand,["rival"]);const t=tick(w,demand);tick(copy,demand);check(Object.values(t).reduce((n,v)=>n+v.units,0)<=490,"finite market");}
 check(JSON.stringify(w)===JSON.stringify(copy),"deterministic save/review");
 check(owned(w,"rival").length<=rules.maxOpenStores,"bounded growth");
 check(w.strategy.log.every(x=>x.id==="rival"),"no player decisions");
 check(w.strategy.log.every((x,i,a)=>i===0||x.day-a[i-1].day>=rules.reviewDays),"cooldown");
 const scarce=world(),s=addCompany(scarce,"s","Scarce",20000);
 const ss=addStore(scarce,"s","town","apples",{capacity:360});
 check(!applyDecision(scarce,"s",{kind:"expand",location:"city",sku:"apples"}),"expansion reserve");
 check(!applyDecision(scarce,"s",{kind:"hire",store:ss.id}),"hire reserve");
 s.unpaid=100;check(!applyDecision(scarce,"s",{kind:"hire",store:ss.id}),"liability guard");
 const h=world(),hc=addCompany(h,"h","Busy",300000,"premium"),hs=addStore(h,"h","town","apples",{capacity:360});
 const hp=chooseDecision(h,"h",{town:{apples:350}});check(hp?.action.kind==="hire","hire only when additional sales justify cost");const oldCash=hc.cash;check(applyDecision(h,"h",hp.action)&&hs.staff===1&&hc.cash===oldCash-roles.cashier.hire,"hire charged once");
 check(!applyDecision(h,"h",{kind:"hire",store:hs.id}),"no hire beyond physical capacity");
 const dead=world(),dc=addCompany(dead,"d","Bad location",100000),ds=addStore(dead,"d","city","apples",{capacity:360});
 for(let i=0;i<3;i++)tick(dead,{});
 const close=chooseDecision(dead,"d",{});check(close?.action.kind==="close","loss-making location exits");const assets=ds.asset,closeCash=dc.cash;
 check(applyDecision(dead,"d",close.action)&&!ds.open&&dc.cash===closeCash-rules.exitDays*locations.city.rent&&ds.asset===assets,"exit costs and assets retained");
 check(!applyDecision(dead,"d",close.action),"no repeated closure");
 const redundant=world(),rc=addCompany(redundant,"r","Overstaffed",200000),rs=addStore(redundant,"r","town","apples",{capacity:360,staff:1});
 const reduce=chooseDecision(redundant,"r",{town:{apples:100}});
 check(reduce?.action.kind==="reduce","overstaffing addressed");check(applyDecision(redundant,"r",reduce.action)&&rs.staff===0,"reduction");
 const empty=world();addCompany(empty,"e","Idle",100000);check(chooseDecision(empty,"e",{})===null,"no speculative expansion without demand");
 const v=world();addCompany(v,"v","Valued",100000,"balanced");addStore(v,"v","town","apples",{capacity:120});
 const price=chooseDecision(v,"v",{town:{apples:120}});check(price?.action.kind==="price"&&price.action.policy==="premium","pricing based on forecast");
 return {checks,initialAction:actions[0],timeline:w.strategy.log,day:w.day,rivalStores:owned(w,"rival").length,rivalValue:netAssets(w,r),hire:hp,closure:close,reduction:reduce,pricing:price};
}
if(require.main===module) console.log(JSON.stringify(test(),null,2));
module.exports={rules,candidates,forecast,chooseDecision,reviewRivals,test};
