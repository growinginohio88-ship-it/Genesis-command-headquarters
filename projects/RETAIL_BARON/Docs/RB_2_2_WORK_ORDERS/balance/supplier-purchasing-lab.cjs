// C05 candidate supplier/order laboratory. Standalone reference model, NOT Unity runtime.
// Supplier terms and delay rates are fictional proposed game balance inputs.
const {catalog}=require('./realistic-economy-lab.cjs');
const suppliers=[
  {
    "id": "local",
    "name": "Local Express",
    "multBp": 11000,
    "fee": 150,
    "lead": 20,
    "delay": 10,
    "reliability": 98,
    "min": 1
  },
  {
    "id": "standard",
    "name": "Regional Wholesale",
    "multBp": 10000,
    "fee": 200,
    "lead": 45,
    "delay": 30,
    "reliability": 94,
    "min": 4
  },
  {
    "id": "bulk",
    "name": "Bulk Direct",
    "multBp": 8800,
    "fee": 450,
    "lead": 120,
    "delay": 60,
    "reliability": 88,
    "min": 12
  }
];
function int(n,label){if(!Number.isSafeInteger(n)||n<0)throw Error("Invalid "+label);return n;}

function quote(s,p,qty){int(qty,"quantity");if(qty<s.min)return null;const merchandise=int(Math.round(p.cost*s.multBp/10000)*qty,"merchandise");return {supplierId:s.id,sku:p.id,qty,merchandise,fee:s.fee,total:int(merchandise+s.fee,"total"),lead:s.lead,worstLead:s.lead+s.delay,reliability:s.reliability};}

function chooseSupplier(p,qty,{cash,reserve=0,deadline=60,policy="balanced",capacity=qty}){
  int(cash,"cash");int(reserve,"reserve");int(deadline,"deadline");int(capacity,"capacity");int(qty,"quantity");
  if(!["manual","balanced","economy","urgent"].includes(policy))throw Error("Unknown policy");
  if(policy==="manual"||qty>capacity)return null;
  const options=suppliers.map(s=>quote(s,p,qty)).filter(q=>q&&q.total<=Math.max(0,cash-reserve)&&q.worstLead<=deadline);
  const riskCost=q=>q.total+Math.round(q.total*(100-q.reliability)/100);
  options.sort((a,b)=>policy==="urgent"?a.worstLead-b.worstLead||a.total-b.total:policy==="balanced"?riskCost(a)-riskCost(b)||a.worstLead-b.worstLead:a.total-b.total||a.worstLead-b.worstLead);
  return options[0]??null;
}

function createShop(cash,capacity,reserve=0){
  int(cash,"cash");int(reserve,"reserve");const stock={},caps={};
  for(const [id,n] of Object.entries(capacity)){if(!catalog.some(p=>p.id===id))throw Error("Unknown SKU");caps[id]=int(n,"capacity");stock[id]=[];}
  return {openingCash:cash,cash,reserve,caps,stock,orders:[],clock:0,nextId:1,revenue:0,cogs:0,spent:0,refunds:0,missed:0};
}

function onHand(shop,id){return (shop.stock[id]??[]).reduce((n,b)=>n+b.qty,0);}

function inTransit(shop,id){return shop.orders.filter(o=>o.sku===id&&o.status==="pending").reduce((n,o)=>n+o.qty,0);}

function order(shop,sku,supplierId,qty,{automatic=false,roll=0}={}){
  const p=catalog.find(x=>x.id===sku),s=suppliers.find(x=>x.id===supplierId);
  if(!p||!s||!Object.hasOwn(shop.caps,sku))return null;
  int(roll,"delay roll");if(roll>=100)throw Error("roll must be below 100");
  const q=quote(s,p,qty);
  if(!q||qty>shop.caps[sku]-onHand(shop,sku)-inTransit(shop,sku)||q.total>Math.max(0,shop.cash-(automatic?shop.reserve:0)))return null;
  const o={...q,id:shop.nextId++,due:shop.clock+q.lead+(roll>=s.reliability?s.delay:0),status:"pending"};
  shop.cash-=q.total;shop.spent+=q.total;shop.orders.push(o);return o.id;
}

function cancel(shop,id){const o=shop.orders.find(x=>x.id===id&&x.status==="pending");if(!o||shop.clock>=o.due)return false;o.status="cancelled";shop.cash+=o.total;shop.refunds+=o.total;return true;}

function advance(shop,minutes){
  shop.clock+=int(minutes,"minutes");
  for(const o of shop.orders.filter(o=>o.status==="pending"&&o.due<=shop.clock).sort((a,b)=>a.due-b.due||a.id-b.id)){
    const unit=Math.floor(o.total/o.qty),extra=o.total%o.qty;
    if(extra)shop.stock[o.sku].push({qty:extra,cost:unit+1});
    if(o.qty>extra)shop.stock[o.sku].push({qty:o.qty-extra,cost:unit});
    o.status="delivered";
  }
}

function sell(shop,sku,qty,price){
  int(qty,"quantity");int(price,"sale price");if(!Object.hasOwn(shop.stock,sku))throw Error("Unknown SKU");
  const units=Math.min(qty,onHand(shop,sku));let remaining=units;
  while(remaining>0){const lot=shop.stock[sku][0],n=Math.min(remaining,lot.qty);shop.cogs+=n*lot.cost;lot.qty-=n;remaining-=n;if(lot.qty===0)shop.stock[sku].shift();}
  shop.revenue+=units*price;shop.cash+=units*price;shop.missed+=qty-units;return units;
}

function totals(shop){const inventory=Object.values(shop.stock).flat().reduce((n,b)=>n+b.qty*b.cost,0);const pending=shop.orders.filter(o=>o.status==="pending").reduce((n,o)=>n+o.total,0);return {cash:shop.cash,inventory,pending,cogs:shop.cogs,revenue:shop.revenue,grossProfit:shop.revenue-shop.cogs,spent:shop.spent,refunds:shop.refunds,missed:shop.missed};}

function test(){
  let checks=0;const check=(v,m)=>{if(!v)throw Error(m);checks++;};
  const apple=catalog.find(p=>p.id==="apples"),phone=catalog.find(p=>p.id==="phone");
  check(quote(suppliers[2],apple,6)===null,"bulk minimum");
  check(chooseSupplier(apple,6,{cash:10000,deadline:30,policy:"urgent"}).supplierId==="local","urgent speed");
  check(chooseSupplier(apple,6,{cash:10000,deadline:75,policy:"balanced"}).supplierId==="local","small order reliability");
  check(chooseSupplier(apple,12,{cash:10000,deadline:75,policy:"balanced"}).supplierId==="standard","larger balanced order");
  check(chooseSupplier(phone,12,{cash:200000,deadline:180,policy:"economy"}).supplierId==="bulk","bulk economy");
  check(chooseSupplier(apple,6,{cash:10000,reserve:9900})===null,"reserve");
  check(chooseSupplier(apple,6,{cash:10000,policy:"manual"})===null,"manual mode");
  check(chooseSupplier(apple,6,{cash:10000,capacity:5})===null,"capacity");
  check(chooseSupplier(apple,6,{cash:10000,deadline:10})===null,"deadline");
  const shop=createShop(5000,{apples:12},1000),id=order(shop,"apples","standard",6,{automatic:true,roll:99});
  check(id!==null&&shop.cash===4080,"pay once upfront");
  check(onHand(shop,"apples")===0&&inTransit(shop,"apples")===6,"stock in transit");
  check(order(shop,"apples","standard",7)===null,"pending orders reserve space");
  check(sell(shop,"apples",1,199)===0,"cannot sell incoming stock");
  advance(shop,45);check(onHand(shop,"apples")===0,"late delivery");
  advance(shop,30);check(onHand(shop,"apples")===6,"delivery arrives");
  advance(shop,100);check(onHand(shop,"apples")===6,"no duplicate delivery");
  check(!cancel(shop,id),"delivered not refundable");
  check(sell(shop,"apples",4,199)===4,"sale");
  check(totals(shop).grossProfit===796-614,"exact FIFO cost with allocated freight");
  const next=order(shop,"apples","local",2);check(next!==null,"second order");
  const before=shop.cash;check(cancel(shop,next)&&shop.cash===before+414,"full pre-delivery cancellation");
  check(!cancel(shop,next),"no duplicate refund");
  advance(shop,100);check(onHand(shop,"apples")===2,"cancelled stock never arrives");
  check(order(shop,"apples","bulk",12)===null,"capacity blocks bulk");
  const limited=createShop(1000,{apples:6},900);
  check(order(limited,"apples","local",1,{automatic:true})===null,"auto reserve at commit");
  check(order(limited,"apples","local",1)!==null,"manual override");
  const serialized=JSON.parse(JSON.stringify(limited));advance(serialized,30);
  check(onHand(serialized,"apples")===1,"pending orders survive serialization");
  advance(serialized,30);check(onHand(serialized,"apples")===1,"restore no repeat delivery");
  for(const s of [shop,limited,serialized]){
    const t=totals(s);check(s.openingCash-t.spent+t.refunds+t.revenue===t.cash,"cash identity");check(t.spent-t.refunds===t.cogs+t.inventory+t.pending,"cost identity");
  }
  return {checks,examples:[6,24,60].map(qty=>({qty,quotes:suppliers.map(s=>quote(s,apple,qty)).filter(Boolean)})),shop:totals(shop)};
}
if(require.main===module) console.log(JSON.stringify(test(),null,2));
module.exports={suppliers,quote,chooseSupplier,createShop,onHand,inTransit,order,cancel,advance,sell,totals,test};
