// C06 regional standings and acquisition reference model, not Unity runtime.
// Fictional markets, candidate parameters; all money in cents, USD-equivalent.
const {netAssets}=require('./company-competition-lab.cjs');
const markets=[
  {
    "id": "lake_town",
    "name": "Lakeside Town",
    "region": "Lakes Region",
    "country": "United States",
    "demandBp": 8500,
    "costBp": 9000
  },
  {
    "id": "lake_city",
    "name": "Lakeside City",
    "region": "Lakes Region",
    "country": "United States",
    "demandBp": 13000,
    "costBp": 11500
  },
  {
    "id": "coast_town",
    "name": "Coastal Town",
    "region": "Coastal Region",
    "country": "United States",
    "demandBp": 10000,
    "costBp": 10500
  },
  {
    "id": "coast_city",
    "name": "Coastal City",
    "region": "Coastal Region",
    "country": "United States",
    "demandBp": 15000,
    "costBp": 13500
  },
  {
    "id": "north_city",
    "name": "Northern City",
    "region": "Northern Region",
    "country": "Canada",
    "demandBp": 11500,
    "costBp": 11000
  }
];
function nonnegative(n,label){if(!Number.isSafeInteger(n)||n<0)throw Error("Invalid "+label);return n;}

function createMarketState(){return {marketByStore:{},history:[],lastDay:-1,auctions:[],nextAuction:1};}

function market(id){return markets.find(m=>m.id===id);}

function assignMarket(state,w,storeId,marketId){if(!w.stores.some(s=>s.id===storeId)||!market(marketId))return false;if(state.marketByStore[storeId]&&state.marketByStore[storeId]!==marketId)return false;state.marketByStore[storeId]=marketId;return true;}

function marketEstimate(id,baseDemand,baseCost){const m=market(id);if(!m)throw Error("Unknown market");return {demand:Math.round(nonnegative(baseDemand,"demand")*m.demandBp/10000),cost:Math.round(nonnegative(baseCost,"cost")*m.costBp/10000)};}

function recordDay(state,w){
 if(!Number.isSafeInteger(w.day)||w.day<=state.lastDay)return false;
 const rows=[];
 for(const s of w.stores){
   const m=market(state.marketByStore[s.id]);
   if(!m)continue;
   if(!Number.isSafeInteger(s.lastSales)||s.lastSales<0||!Number.isSafeInteger(s.lastProfit))throw Error("Invalid store accounts");
   rows.push({ownerId:s.ownerId,storeId:s.id,marketId:m.id,sales:s.lastSales,profit:s.lastProfit});
 }
 state.history.push({day:w.day,rows});state.lastDay=w.day;
 state.history=state.history.filter(h=>h.day>w.day-30);return true;
}

function scopeMatches(m,scope,key){if(!m)return false;return scope==="global"||(scope==="local"&&m.id===key)||(scope==="regional"&&m.region===key)||(scope==="national"&&m.country===key);}

function standings(state,w,scope="global",key="",metric="sales"){
 if(!["local","regional","national","global"].includes(scope)||!["sales","profit","stores","value"].includes(metric))throw Error("Invalid ranking");
 if(metric==="value"&&scope!=="global")throw Error("Company value is global; use sales, profit or stores for local rankings");
 const rows=[];
 for(const c of w.companies){
  if(c.status==="acquired")continue;
  const stores=w.stores.filter(s=>s.ownerId===c.id&&scopeMatches(market(state.marketByStore[s.id]),scope,key));
  const history=state.history.flatMap(h=>h.rows).filter(r=>r.ownerId===c.id&&scopeMatches(market(r.marketId),scope,key));
  if(scope!=="global"&&!stores.length&&!history.length)continue;
  const sales=history.reduce((n,r)=>n+r.sales,0),profit=history.reduce((n,r)=>n+r.profit,0);
  rows.push({id:c.id,name:c.name,sales,profit,stores:stores.filter(s=>s.open).length,value:netAssets(w,c),status:c.status});
 }
 return rows.sort((a,b)=>b[metric]-a[metric]||a.id.localeCompare(b.id)).map((r,i)=>({...r,rank:i+1}));
}

function valuation(w,c){
 const book=Math.max(0,netAssets(w,c)),history=c.profitHistory.slice(-30);
 // Require at least seven observed days and a currently operating store for goodwill.
 const average=history.length>=7&&w.stores.some(s=>s.ownerId===c.id&&s.open)?Math.max(0,Math.floor(history.reduce((n,p)=>n+p,0)/history.length)):0;
 // Fictional 14-day earnings premium, tuned for game pacing, not a real-world valuation multiple.
 const goodwill=14*average;return {book,goodwill,asking:book+goodwill};
}

function commitments(state,id,exceptId=null){return state.auctions.filter(a=>a.status==="open"&&a.id!==exceptId).reduce((n,a)=>n+(a.bids.find(b=>b.buyerId===id)?.amount??0),0);}

function openSale(state,w,sellerId,{approved=false,duration=3}={}){
 const c=w.companies.find(c=>c.id===sellerId);
 if(!approved||!c||c.status!=="active"||c.unpaid>0||!w.stores.some(s=>s.ownerId===sellerId&&s.open)||state.auctions.some(a=>a.status==="open"&&a.sellerId===sellerId)||!Number.isSafeInteger(duration)||duration<1||duration>7)return null;
 const a={id:"a"+state.nextAuction++,sellerId,opened:w.day,closes:w.day+duration,asking:valuation(w,c).asking,status:"open",bids:[]};state.auctions.push(a);return a.id;
}

function bid(state,w,auctionId,buyerId,amount,{approved=false,reserve=0}={}){
 nonnegative(amount,"bid");nonnegative(reserve,"reserve");const a=state.auctions.find(a=>a.id===auctionId&&a.status==="open"),c=w.companies.find(c=>c.id===buyerId);
 if(!approved||!a||w.day>=a.closes||!c||c.status!=="active"||c.unpaid||buyerId===a.sellerId||state.auctions.some(x=>x.status==="open"&&x.sellerId===buyerId)||amount<a.asking||amount<=0||amount+reserve+commitments(state,buyerId,a.id)>c.cash)return false;
 const existing=a.bids.find(b=>b.buyerId===buyerId);
 if(existing&&amount<=existing.amount)return false;
 if(existing){existing.amount=amount;existing.reserve=reserve;existing.day=w.day;}else a.bids.push({buyerId,amount,reserve,day:w.day});
 return true;
}

function settle(state,w,id){
 const a=state.auctions.find(a=>a.id===id&&a.status==="open");if(!a||w.day<a.closes)return null;
 const s=w.companies.find(c=>c.id===a.sellerId);
 if(!s||s.status!=="active"||s.unpaid>0){a.status="cancelled";return {status:a.status};}
 const floor=Math.max(a.asking,valuation(w,s).asking);
 const eligible=a.bids.filter(b=>{
  const c=w.companies.find(c=>c.id===b.buyerId);
  return c&&c.status==="active"&&!c.unpaid&&b.buyerId!==s.id&&!state.auctions.some(x=>x.status==="open"&&x.sellerId===b.buyerId)&&b.amount>=floor&&c.cash>=b.amount+b.reserve+commitments(state,b.buyerId,a.id);
 }).sort((x,y)=>y.amount-x.amount||x.day-y.day||x.buyerId.localeCompare(y.buyerId));
 if(!eligible.length){a.status="unsold";return {status:a.status};}
 const win=eligible[0],b=w.companies.find(c=>c.id===win.buyerId);
 // Same share-purchase semantics as the company lab; no additional passive income.
 b.cash-=win.amount;b.cash+=s.cash;s.cash=0;
 for(const st of w.stores)if(st.ownerId===s.id)st.ownerId=b.id;
 s.status="acquired";w.transfers.push({day:w.day,buyerId:b.id,sellerId:s.id,price:win.amount});
 a.status="sold";a.winner=b.id;a.price=win.amount;return {status:a.status,winner:b.id,price:win.amount};
}

function stateHistoryDays(s){return s.history.length;}

function test(){
 let checks=0;const ck=(v,m)=>{if(!v)throw Error(m);checks++;};
 const c=(id,cash,profit=0)=>({id,name:id,cash,unpaid:0,status:"active",profitHistory:Array(7).fill(profit)});
 const store=(id,ownerId,sales,profit)=>({id,ownerId,sku:"apples",asset:10000,stock:0,open:true,lastSales:sales,lastProfit:profit});
 const w={day:1,companies:[c("Baron",200000),c("Town",50000,500),c("North",300000),c("Coast",60000)],stores:[store("s1","Baron",12000,2000),store("s2","Town",20000,3000),store("s3","North",90000,9000),store("s4","Coast",15000,1000)],transfers:[]};
 const st=createMarketState();
 for(const [i,m] of ["lake_town","lake_town","north_city","coast_city"].entries())ck(assignMarket(st,w,"s"+(i+1),m),"market assignment");
 ck(!assignMarket(st,w,"s1","coast_city"),"no silent relocation");
 ck(!assignMarket(st,w,"missing","lake_town"),"unknown store");
 ck(marketEstimate("lake_city",100,10000).demand===130&&marketEstimate("coast_city",100,10000).cost===13500,"regional variation");
 ck(recordDay(st,w)&&!recordDay(st,w),"one record per day");
 ck(standings(st,w,"local","lake_town")[0].id==="Town","local leader");
 ck(standings(st,w,"regional","Lakes Region").length===2,"regional scope");
 ck(standings(st,w,"national","United States").length===3,"national scope");
 ck(standings(st,w)[0].id==="North","global leader");
 ck(standings(st,w,"national","Canada").length===1,"separate country");
 ck(standings(st,w,"global","","value")[0].id==="North","asset rank");
 ck(valuation(w,w.companies[1]).asking===67000,"book plus profitable goodwill");
 ck(!openSale(st,w,"Town"),"sale approval");
 const a=openSale(st,w,"Town",{approved:true,duration:2});ck(!!a,"auction opened");
 ck(!openSale(st,w,"Town",{approved:true}),"no duplicate auction");
 ck(!bid(st,w,a,"Baron",80000),"bid approval");
 ck(!bid(st,w,a,"Baron",66000,{approved:true}),"minimum price");
 ck(!bid(st,w,a,"Baron",190000,{approved:true,reserve:20000}),"reserve");
 ck(bid(st,w,a,"Baron",80000,{approved:true,reserve:20000}),"player bid");
 ck(!bid(st,w,a,"Baron",80000,{approved:true}),"no duplicate bid");
 ck(bid(st,w,a,"North",85000,{approved:true,reserve:30000}),"rival bid");
 ck(commitments(st,"Baron")===80000,"pending commitment");
 const a2=openSale(st,w,"Coast",{approved:true,duration:2});
 ck(!bid(st,w,a2,"Baron",130000,{approved:true}),"no double commitment");
 ck(settle(st,w,a)===null,"no early close");
 w.day=3;
 ck(!bid(st,w,a,"Baron",90000,{approved:true}),"no late bid");
 const snapshot=JSON.parse(JSON.stringify({st,w}));
 const old=netAssets(w,w.companies[2])+netAssets(w,w.companies[1]);
 const sale=settle(st,w,a);ck(sale.winner==="North"&&sale.price===85000,"highest valid bid");
 ck(netAssets(w,w.companies[2])===old-85000,"purchase reconciliation");
 ck(w.stores[1].ownerId==="North"&&w.companies[1].cash===0,"one transfer");
 ck(settle(st,w,a)===null&&w.transfers.length===1,"no repeat settlement");
 ck(JSON.stringify(settle(snapshot.st,snapshot.w,a))===JSON.stringify(sale)&&JSON.stringify(snapshot.w)===JSON.stringify(w),"save continuity");
 ck(commitments(st,"Baron")===0,"losing bid released");
 ck(settle(st,w,a2).status==="unsold","no bidder no sale");
 ck(standings(st,w,"global").every(r=>r.id!=="Town"),"acquired company removed");
 // Historical trade remains with original owners; do not retroactively grant prior sales.
 ck(standings(st,w,"global").find(r=>r.id==="North").sales===90000,"no historical revenue transfer");
 w.day=31;for(const s of w.stores){s.lastSales=0;s.lastProfit=0;}recordDay(st,w);
 ck(stateHistoryDays(st)===1,"30 day window");
 const v={day:0,companies:[c("S",50000),c("B",100000),c("C",100000)],stores:[store("x","S",0,0)],transfers:[]},vs=createMarketState();
 const va=openSale(vs,v,"S",{approved:true,duration:1});
 bid(vs,v,va,"B",80000,{approved:true});bid(vs,v,va,"C",70000,{approved:true});
 v.companies[1].cash=100;v.day=1;ck(settle(vs,v,va).winner==="C","recheck affordability, fallback");
 const loss={day:0,companies:[c("S",50000,-500),c("B",100000)],stores:[store("x","S",0,0)],transfers:[]};
 ck(valuation(loss,loss.companies[0]).goodwill===0,"no negative goodwill");
 const ls=createMarketState(),la=openSale(ls,loss,"S",{approved:true,duration:1});
 bid(ls,loss,la,"B",60000,{approved:true});loss.companies[0].unpaid=100;loss.day=1;
 ck(settle(ls,loss,la).status==="cancelled","seller liability cancels");
 return {checks,sale,global:standings(snapshot.st,snapshot.w,"global"),local:standings(snapshot.st,snapshot.w,"local","lake_town"),markets:markets.map(m=>({name:m.name,...marketEstimate(m.id,100,10000)}))};
}
if(require.main===module) console.log(JSON.stringify(test(),null,2));
module.exports={markets,createMarketState,assignMarket,marketEstimate,recordDay,standings,valuation,commitments,openSale,bid,settle,test};
