// C06 company competition reference model; not live Unity runtime.
// Monetary values are integer cents. Demand, policies and valuation assumptions are provisional.
const {catalog,wages}=require('./realistic-economy-lab.cjs');
const products=Object.fromEntries(catalog.map(p=>[p.id,p]));
const profiles={"value":{"priceBp":9500,"service":95},"balanced":{"priceBp":10000,"service":100},"premium":{"priceBp":11500,"service":110}};
const locations={"town":{"shoppers":240,"rent":4000},"suburb":{"shoppers":360,"rent":6500},"city":{"shoppers":600,"rent":12000}};
function integer(v,n){if(!Number.isSafeInteger(v)||v<0)throw Error("Invalid "+n);return v;}

function world(){return {day:0,companies:[],stores:[],nextStore:1,transfers:[],initialCapital:0};}

function addCompany(w,id,name,cash,policy="balanced"){if(!id||w.companies.some(c=>c.id===id)||!Object.hasOwn(profiles,policy))throw Error("Invalid company");integer(cash,"capital");const c={id,name,cash,policy,unpaid:0,profitHistory:[],salesHistory:[],status:"active",invested:cash};w.companies.push(c);w.initialCapital+=cash;return c;}

function addStore(w,ownerId,location,sku,{capacity=120,asset=10000,cashCost=asset,staff=0,stock=0}={}){
 const c=w.companies.find(c=>c.id===ownerId);
 if(!c||c.status!=="active"||!Object.hasOwn(locations,location)||!Object.hasOwn(products,sku))return null;
 for(const [v,n] of [[capacity,"capacity"],[asset,"asset"],[cashCost,"cost"],[staff,"staff"],[stock,"stock"]])integer(v,n);
 if(!capacity||stock>capacity||asset>cashCost||c.cash<cashCost+stock*products[sku].cost)return null;
 c.cash-=cashCost+stock*products[sku].cost;const s={id:"s"+w.nextStore++,ownerId,location,sku,capacity,asset,staff,stock,open:true,reputation:70,lastSales:0,lastProfit:0,lastUnits:0};w.stores.push(s);return s;
}

function distributeDemand(w,location,sku,units){
 integer(units,"demand");const eligible=w.stores.filter(s=>s.open&&s.location===location&&s.sku===sku&&w.companies.find(c=>c.id===s.ownerId)?.status==="active").sort((a,b)=>a.id.localeCompare(b.id));
 const entries=eligible.map(s=>{const c=w.companies.find(c=>c.id===s.ownerId),p=profiles[c.policy];return {s,weight:Math.max(1,Math.round((50+s.reputation)*p.service*10000/p.priceBp))};});
 const sum=entries.reduce((n,e)=>n+e.weight,0);if(!sum)return [];
 let assigned=0;for(const e of entries){const exact=units*e.weight/sum;e.units=Math.floor(exact);e.remainder=exact-e.units;assigned+=e.units;}
 entries.sort((a,b)=>b.remainder-a.remainder||a.s.id.localeCompare(b.s.id));for(let i=0;i<units-assigned;i++)entries[i].units++;
 return entries.map(e=>({id:e.s.id,units:e.units}));
}

function tick(w,demand,controls=null){
 const totals=Object.fromEntries(w.companies.map(c=>[c.id,{sales:0,cogs:0,expenses:0,payments:0,units:0}]));
 for(const s of w.stores){s.lastSales=s.lastProfit=s.lastUnits=0;}
 const plans={};
 for(const loc of Object.keys(locations))for(const sku of Object.keys(products)){
   const units=demand?.[loc]?.[sku]??0;integer(units,"market demand");
   for(const a of distributeDemand(w,loc,sku,units))plans[a.id]=a.units;
 }
 // Stable iteration. Shared corporate cash is rechecked before each store purchase.
 for(const s of [...w.stores].sort((a,b)=>a.id.localeCompare(b.id))){
   const c=w.companies.find(c=>c.id===s.ownerId);if(!s.open||c.status!=="active")continue;
   const p=products[s.sku],policy=profiles[c.policy],wanted=plans[s.id]??0;
   const capacity=Math.min(s.capacity,120+s.staff*240);
   const control=controls?.(s,c)??{};
   const expenses=locations[s.location].rent+s.staff*wages.cashier*8+integer(control.extraDailyCost??0,"extra daily cost");
   // Set aside outstanding liabilities and this store's daily costs before buying.
   const budget=Math.min(Math.max(0,c.cash-c.unpaid-expenses),integer(control.purchaseLimit??Number.MAX_SAFE_INTEGER,"purchase limit"));
   const purchased=Math.min(Math.max(0,Math.min(wanted,capacity)-s.stock),Math.floor(budget/p.cost));
   c.cash-=purchased*p.cost;s.stock+=purchased;
   const sold=Math.min(s.stock,capacity,wanted),price=Math.round(p.price*policy.priceBp/10000);
   s.stock-=sold;c.cash+=sold*price;
   const paid=Math.min(c.cash,expenses);c.cash-=paid;c.unpaid+=expenses-paid;
   s.lastSales=sold*price;s.lastUnits=sold;s.lastProfit=s.lastSales-sold*p.cost-expenses;
   s.reputation=Math.max(0,Math.min(100,s.reputation+(wanted===0?0:sold>=wanted?2:-3)));
   const t=totals[c.id];t.sales+=s.lastSales;t.cogs+=sold*p.cost;t.expenses+=expenses;t.payments+=paid;t.units+=sold;
 }
 for(const c of w.companies){
   const t=totals[c.id];const priorLiability=Math.max(0,c.unpaid-(t.expenses-t.payments));
   const debtPaid=Math.min(c.cash,priorLiability);c.cash-=debtPaid;c.unpaid-=debtPaid;
   c.profitHistory.push(t.sales-t.cogs-t.expenses);c.salesHistory.push(t.sales);
   if(c.profitHistory.length>30)c.profitHistory.shift();if(c.salesHistory.length>30)c.salesHistory.shift();
   // Explicit closure, no invented bailout. A later recapitalization policy is separate.
   if(c.cash===0&&c.unpaid>0&&w.stores.filter(s=>s.ownerId===c.id&&s.open).every(s=>s.stock===0)){
     c.status="distressed";for(const s of w.stores.filter(s=>s.ownerId===c.id))s.open=false;
   }
 }
 w.day++;return totals;
}

function netAssets(w,c){return c.cash-c.unpaid+w.stores.filter(s=>s.ownerId===c.id).reduce((n,s)=>n+s.asset+s.stock*products[s.sku].cost,0);}

function ranking(w,metric="value"){
 if(!["value","sales","profit","stores"].includes(metric))throw Error("Invalid ranking");
 return w.companies.map(c=>{const value=netAssets(w,c),sales=c.salesHistory.reduce((n,v)=>n+v,0),profit=c.profitHistory.reduce((n,v)=>n+v,0),stores=w.stores.filter(s=>s.ownerId===c.id&&s.open).length;return {id:c.id,name:c.name,value,sales,profit,stores,status:c.status};}).sort((a,b)=>b[metric]-a[metric]||a.id.localeCompare(b.id)).map((c,i)=>({...c,rank:i+1}));
}

function acquire(w,buyerId,sellerId,price,{approved=false}={}){
 integer(price,"price");const b=w.companies.find(c=>c.id===buyerId),s=w.companies.find(c=>c.id===sellerId);
 if(!approved||!b||!s||b===s||b.status!=="active"||s.status==="acquired"||s.unpaid>0||price<Math.max(0,netAssets(w,s))||b.cash<price)return false;
 // Share purchase: assets, target cash and stores transfer once; price exits to former owners.
 b.cash-=price;b.cash+=s.cash;s.cash=0;for(const store of w.stores)if(store.ownerId===s.id)store.ownerId=b.id;
 s.status="acquired";w.transfers.push({day:w.day,buyerId,sellerId,price});return true;
}

function runTests(){
 let checks=0;const check=(v,m)=>{if(!v)throw Error(m);checks++;};
 const w=world();addCompany(w,"player","Baron Retail",50000,"balanced");addCompany(w,"rival","Town Market",50000,"value");addCompany(w,"weak","Grand Goods",30000,"premium");
 addStore(w,"player","town","apples",{asset:10000,capacity:120});
 addStore(w,"rival","town","apples",{asset:10000,capacity:120});
 addStore(w,"weak","town","apples",{asset:10000,capacity:120,staff:1});
 const demand={town:{apples:240}};
 check(distributeDemand(w,"town","apples",240).reduce((n,x)=>n+x.units,0)===240,"shared market conservation");
 check(distributeDemand(w,"town","apples",0).every(x=>x.units===0),"zero demand");
 const initial=ranking(w);
 for(let i=0;i<5;i++){const t=tick(w,demand);check(Object.values(t).reduce((n,x)=>n+x.units,0)<=240,"no invented customers");check(w.stores.every(s=>s.stock>=0&&s.stock<=s.capacity),"inventory bounds");check(w.companies.every(c=>c.cash>=0&&c.unpaid>=0),"cash bounds");}
 check(w.companies.find(c=>c.id==="weak").status==="distressed","weak rival closes");
 check(ranking(w).find(c=>c.id==="weak").rank===3,"declining rival ranks lower");
 check(ranking(w,"profit")[0].profit>ranking(w,"profit")[2].profit,"performance ranking");
 const restored=JSON.parse(JSON.stringify(w));tick(w,demand);tick(restored,demand);check(JSON.stringify(w)===JSON.stringify(restored),"deterministic save");
 const city=addStore(w,"player","city","apples",{asset:15000,capacity:120});check(city!==null,"second independent store");
 const beforeCity=city.reputation;tick(w,{town:{apples:240},city:{apples:0}});check(city.lastSales===0&&city.reputation===beforeCity,"independent market and stock");
 check(ranking(w,"stores").find(c=>c.id==="player").stores===2,"store count");
 const a=world(),buyer=addCompany(a,"b","Buyer",200000),seller=addCompany(a,"s","Seller",50000);
 const target=addStore(a,"s","town","apples",{asset:10000,stock:4});
 const price=netAssets(a,seller);
 check(!acquire(a,"b","s",price),"approval");check(!acquire(a,"b","s",price-1,{approved:true}),"valuation floor");
 const combined=netAssets(a,buyer)+netAssets(a,seller);check(acquire(a,"b","s",price,{approved:true}),"acquisition");check(target.ownerId==="b"&&seller.cash===0&&seller.status==="acquired","one ownership");
 check(netAssets(a,buyer)===combined-price,"purchase payment and assets reconcile");check(!acquire(a,"b","s",price,{approved:true}),"no duplicate buyout");
 tick(a,{town:{apples:100}});check(seller.salesHistory.at(-1)===0&&buyer.salesHistory.at(-1)>0,"no duplicate revenue");
 check(a.stores.length===1,"no duplicate stores");
 const b=world(),c=addCompany(b,"poor","Poor",10000);addStore(b,"poor","town","apples",{asset:10000,staff:1});tick(b,{town:{apples:100}});check(c.status==="distressed"&&c.unpaid>0,"liability retained");
 return {checks,initial,final:ranking(w),byProfit:ranking(w,"profit"),stores:w.stores.map(s=>({id:s.id,owner:s.ownerId,location:s.location,sales:s.lastSales,profit:s.lastProfit})),acquisitionPrice:price};
}
if(require.main===module) console.log(JSON.stringify(runTests(),null,2));
module.exports={profiles,locations,world,addCompany,addStore,distributeDemand,tick,netAssets,ranking,acquire,runTests};
