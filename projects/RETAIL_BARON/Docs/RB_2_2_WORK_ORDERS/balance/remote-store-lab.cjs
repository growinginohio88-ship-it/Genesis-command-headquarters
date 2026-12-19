// C06 remote store controls — shared company ledger reference model, not Unity runtime.
const {catalog,wages}=require('./realistic-economy-lab.cjs');
const {world,addCompany,addStore,tick,locations}=require('./company-competition-lab.cjs');
const products=Object.fromEntries(catalog.map(p=>[p.id,p]));
const managerFee=10000,managerDaily=wages.manager*8;
function integer(v,n){if(!Number.isSafeInteger(v)||v<0)throw Error("Invalid "+n);return v;}

function createControl(playerId,reserve=0){if(typeof playerId!=="string"||!playerId)throw Error("Player required");return {playerId,reserve:integer(reserve,"reserve"),stores:{},selected:null,lastSettledDay:-1};}

function own(state,w,id){return w.stores.find(s=>s.id===id&&s.ownerId===state.playerId);}

function company(state,w){return w.companies.find(c=>c.id===state.playerId);}

function config(state,s){const c=state.stores[s.id];return c?.ownerId===s.ownerId?c:{ownerId:s.ownerId,mode:"manual",manager:false,limit:0};}

function selectStore(state,w,id){if(!own(state,w,id))return false;state.selected=id;return true;}

function policy(state,w,id,mode,limit=0){const s=own(state,w,id);integer(limit,"daily purchase limit");if(!s||!s.open||!["manual","automatic"].includes(mode))return false;const cfg=config(state,s);if(mode==="automatic"&&!cfg.manager)return false;state.stores[id]={...cfg,mode,limit};return true;}

function dailyOverhead(state,w){return w.stores.filter(s=>s.ownerId===state.playerId&&s.open).reduce((n,s)=>n+locations[s.location].rent+s.staff*wages.cashier*8+(config(state,s).manager?managerDaily:0),0);}

function spendingRoom(state,w,committed=0){const c=company(state,w);return c?Math.max(0,c.cash-c.unpaid-state.reserve-integer(committed,"commitments")-dailyOverhead(state,w)):0;}

function assignManager(state,w,id,{approved=false,committed=0}={}){
 const s=own(state,w,id),c=company(state,w);if(!approved||!s||!s.open||!c||c.status!=="active"||config(state,s).manager||spendingRoom(state,w,committed)<managerFee+managerDaily)return false;
 c.cash-=managerFee;state.stores[id]={...config(state,s),manager:true};return true;
}

function releaseManager(state,w,id,{approved=false}={}){const s=own(state,w,id);if(!approved||!s||!config(state,s).manager)return false;state.stores[id]={...config(state,s),manager:false,mode:"manual",limit:0};return true;}

function manualBuy(state,w,id,qty,{approved=false,committed=0}={}){
 integer(qty,"quantity");const s=own(state,w,id),c=company(state,w);if(!approved||!s||!s.open||!c||c.status!=="active"||qty===0||qty>s.capacity-s.stock)return false;
 const cost=qty*products[s.sku].cost;
 // Player can use protected reserve but not already committed acquisition money or due debts.
 if(cost>Math.max(0,c.cash-c.unpaid-integer(committed,"commitments")))return false;
 c.cash-=cost;s.stock+=qty;return true;
}

function advanceDay(state,w,demand,expectedDay,{committed=0}={}){
 integer(committed,"commitments");
 if(expectedDay!==w.day||state.lastSettledDay>=expectedDay)return null;
 const result=tick(w,demand,(s,c)=>{
   if(c.id!==state.playerId)return {};
   const cfg=config(state,s);
   return {extraDailyCost:cfg.manager?managerDaily:0,purchaseLimit:cfg.manager&&cfg.mode==="automatic"?Math.min(cfg.limit,spendingRoom(state,w,committed)):0};
 });
 state.lastSettledDay=expectedDay;
 return result;
}

function dashboard(state,w){
 const c=company(state,w);if(!c)return null;
 const stores=w.stores.filter(s=>s.ownerId===state.playerId).map(s=>{
  const cfg=config(state,s);let status=!s.open?"Closed":s.lastProfit<0?"Losing money":s.stock===0&&cfg.mode==="manual"?"Needs stock":"Running";
  return {id:s.id,location:s.location,mode:cfg.mode,manager:cfg.manager,stock:s.stock,sales:s.lastSales,profit:s.lastProfit,status,attention:s.open&&(s.lastProfit<0||s.stock===0&&cfg.mode==="manual")};
 });
 return {cash:c.cash,unpaid:c.unpaid,reserve:state.reserve,selected:stores.some(s=>s.id===state.selected)?state.selected:null,sales:stores.reduce((n,s)=>n+s.sales,0),profit:stores.reduce((n,s)=>n+s.profit,0),stores,attention:stores.filter(s=>s.attention).length};
}

function test(){
 let checks=0;const ck=(v,m)=>{if(!v)throw Error(m);checks++;};
 const w=world(),c=addCompany(w,"p","Baron",2000000),r=addCompany(w,"r","Rival",1000000);
 const a=addStore(w,"p","town","apples",{capacity:120}),b=addStore(w,"p","city","phone",{capacity:120}),other=addStore(w,"r","suburb","apples");
 const st=createControl("p",20000);
 ck(!selectStore(st,w,other.id)&&selectStore(st,w,a.id),"only owned selection");
 ck(!policy(st,w,b.id,"automatic",300000),"manager required");
 ck(!assignManager(st,w,b.id),"approval");
 const cash=c.cash;ck(assignManager(st,w,b.id,{approved:true})&&c.cash===cash-managerFee,"hire once");
 ck(!assignManager(st,w,b.id,{approved:true}),"no duplicate manager");
 ck(policy(st,w,b.id,"automatic",300000),"delegate one store");
 ck(!manualBuy(st,w,a.id,10),"buy approval");
 ck(manualBuy(st,w,a.id,10,{approved:true})&&a.stock===10,"manual buy");
 ck(!manualBuy(st,w,a.id,111,{approved:true}),"stock bounds");
 const day=advanceDay(st,w,{town:{apples:20},city:{phone:50},suburb:{apples:80}},0);
 ck(a.lastUnits===10&&a.stock===0,"manual no automatic restock");
 ck(b.lastUnits===26&&b.lastSales===26*14999,"budget limits remote stock");
 ck(b.lastProfit===26*(14999-11500)-locations.city.rent-managerDaily,"manager payroll charged once");
 ck(other.lastUnits===80,"rival unaffected");
 ck(day.p.sales===a.lastSales+b.lastSales&&day.p.expenses===locations.town.rent+locations.city.rent+managerDaily,"one company ledger");
 const after=JSON.stringify(w);ck(advanceDay(st,w,{},0)===null&&JSON.stringify(w)===after,"stale day no duplicate");
 ck(dashboard(st,w).attention===1&&dashboard(st,w).selected===a.id,"attention and selection");
 ck(selectStore(st,w,b.id)&&dashboard(st,w).selected===b.id&&JSON.stringify(w)===after,"switch no simulation");
 const copy=JSON.parse(JSON.stringify({w,st}));
 ck(policy(st,w,b.id,"manual")&&policy(copy.st,copy.w,b.id,"manual"),"manual override");
 advanceDay(st,w,{city:{phone:50}},1);advanceDay(copy.st,copy.w,{city:{phone:50}},1);
 ck(JSON.stringify({w,st})===JSON.stringify(copy),"deterministic restore");
 ck(b.lastUnits===0&&b.lastProfit===-locations.city.rent-managerDaily,"manual does not fire manager or erase wages");
 ck(!releaseManager(st,w,b.id)&&releaseManager(st,w,b.id,{approved:true}),"release approval");
 advanceDay(st,w,{},2);ck(b.lastProfit===-locations.city.rent,"released wages stop");
 const limited=world(),lc=addCompany(limited,"p","Cash guard",1000000),ls=addStore(limited,"p","town","apples",{capacity:120}),l2=addStore(limited,"p","suburb","apples",{capacity:120});
 const x=createControl("p",50000);assignManager(x,limited,ls.id,{approved:true});assignManager(x,limited,l2.id,{approved:true});policy(x,limited,ls.id,"automatic",100000);policy(x,limited,l2.id,"automatic",100000);
 lc.cash=50000+dailyOverhead(x,limited)+30000;
 advanceDay(x,limited,{town:{apples:100},suburb:{apples:100}},0,{committed:30000});
 ck(ls.lastUnits===0&&l2.lastUnits===0,"reserve and commitments protect both stores");
 ck(lc.cash===80000,"only mandatory costs paid");
 const base=world();addCompany(base,"p","Old",100000);addStore(base,"p","town","apples");const clone=JSON.parse(JSON.stringify(base));
 ck(JSON.stringify(tick(base,{town:{apples:10}}))===JSON.stringify(tick(clone,{town:{apples:10}},()=>({})))&&JSON.stringify(base)===JSON.stringify(clone),"legacy unchanged");
 // Stale ownership cannot operate a transferred store, or inherit former owner's manager settings.
 b.ownerId="r";ck(!selectStore(st,w,b.id)&&!manualBuy(st,w,b.id,1,{approved:true})&&!policy(st,w,b.id,"automatic",500),"transfer invalidates controls");
 ck(dashboard(st,w).stores.length===1&&dashboard(st,w).selected===null,"dashboard ownership");
 return {checks,dayOne:day.p,dayOneManualUnits:10,dayOneAutoUnits:26,limitedCash:lc.cash,managerDaily,legacyChecks:require('./company-competition-lab.cjs').runTests().checks};
}
if(require.main===module) console.log(JSON.stringify(test(),null,2));
module.exports={createControl,selectStore,policy,assignManager,releaseManager,manualBuy,advanceDay,dashboard,spendingRoom,test};
