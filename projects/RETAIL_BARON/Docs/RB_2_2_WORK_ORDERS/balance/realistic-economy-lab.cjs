// Retail Baron C05-BAL: isolated candidate economy laboratory, NOT Unity runtime.
// Run with Node.js: node realistic-economy-lab.cjs
// All monetary amounts are integer cents. Rates/traffic/overhead are proposed tuning assumptions.
// No existing source, UI, assets, saves or build files are modified by this tool.
// Source anchors: BLS 2025 NAICS 445 wages and BLS November 2026 average grocery prices; non-benchmark items and landed costs are estimates.
const catalog = [
  {
    "id": "apples",
    "unit": "1 lb bag",
    "cost": 120,
    "price": 199,
    "weight": 40
  },
  {
    "id": "greens",
    "unit": "1 lb romaine",
    "cost": 245,
    "price": 379,
    "weight": 24
  },
  {
    "id": "berries",
    "unit": "12 oz berries",
    "cost": 235,
    "price": 379,
    "weight": 20
  },
  {
    "id": "soda",
    "unit": "12 oz drink",
    "cost": 135,
    "price": 249,
    "weight": 30
  },
  {
    "id": "cereal",
    "unit": "12–16 oz box",
    "cost": 280,
    "price": 449,
    "weight": 20
  },
  {
    "id": "pasta",
    "unit": "1 lb box",
    "cost": 95,
    "price": 149,
    "weight": 30
  },
  {
    "id": "bread",
    "unit": "1 lb loaf",
    "cost": 125,
    "price": 219,
    "weight": 30
  },
  {
    "id": "pastry",
    "unit": "one pastry",
    "cost": 180,
    "price": 349,
    "weight": 18
  },
  {
    "id": "cake",
    "unit": "small whole cake",
    "cost": 1300,
    "price": 2199,
    "weight": 3
  },
  {
    "id": "honey",
    "unit": "12 oz jar",
    "cost": 440,
    "price": 699,
    "weight": 8
  },
  {
    "id": "nectar",
    "unit": "12 oz drink",
    "cost": 190,
    "price": 349,
    "weight": 10
  },
  {
    "id": "cheese",
    "unit": "8 oz specialty cheese",
    "cost": 640,
    "price": 999,
    "weight": 6
  },
  {
    "id": "headphones",
    "unit": "entry-level pair",
    "cost": 3000,
    "price": 4499,
    "weight": 3
  },
  {
    "id": "phone",
    "unit": "budget smartphone",
    "cost": 11500,
    "price": 14999,
    "weight": 1
  },
  {
    "id": "speaker",
    "unit": "compact speaker",
    "cost": 2500,
    "price": 3999,
    "weight": 3
  },
  {
    "id": "tire",
    "unit": "one touring tire",
    "cost": 8000,
    "price": 10999,
    "weight": 2
  },
  {
    "id": "battery",
    "unit": "one car battery",
    "cost": 10500,
    "price": 14999,
    "weight": 1
  },
  {
    "id": "oil",
    "unit": "5 qt motor oil",
    "cost": 1900,
    "price": 2799,
    "weight": 5
  },
  {
    "id": "seedlings",
    "unit": "one starter plant",
    "cost": 175,
    "price": 349,
    "weight": 12
  },
  {
    "id": "tools",
    "unit": "one hand garden tool",
    "cost": 800,
    "price": 1399,
    "weight": 5
  },
  {
    "id": "blooms",
    "unit": "one bouquet",
    "cost": 600,
    "price": 1199,
    "weight": 8
  },
  {
    "id": "icecream",
    "unit": "half gallon tub",
    "cost": 385,
    "price": 579,
    "weight": 12
  },
  {
    "id": "frostpeas",
    "unit": "12 oz bag",
    "cost": 95,
    "price": 169,
    "weight": 15
  }
];
const wages = {"cashier":1650,"stocker":1725,"supervisor":2400,"manager":3000};
const assumptions = {"businessMinutesPerRealMinute":30,"shiftMinutes":480,"starterCash":20000,"starterFixture":5500,"starterDailyRent":3200,"starterDailyUtilities":800,"offlineEfficiency":0.5,"offlineCapRealMinutes":480};
function requireInt(n,label){if(!Number.isSafeInteger(n)||n<0)throw Error(label+" must be a nonnegative safe integer");return n;}

function wageDue(role,minutes,count=1){requireInt(minutes,"minutes");requireInt(count,"count");if(!Object.hasOwn(wages,role))throw Error("unknown staff role");return requireInt(Math.round(wages[role]*minutes*count/60),"wages");}

function priceAt(product,basisPoints=10000){requireInt(basisPoints,"price multiplier");if(basisPoints<5000||basisPoints>15000)throw Error("price outside pilot range");return requireInt(Math.round(product.price*basisPoints/10000),"price");}

function chooseDemand(product,basisPoints=10000){priceAt(product,basisPoints);return product.weight*Math.max(0.2,1-1.5*(basisPoints/10000-1));}

function simulateShift(cfg){
  let cash=requireInt(cfg.cash,"cash"),openingCash=cash;
  const reserve=requireInt(cfg.reserve??0,"reserve"),minutes=requireInt(cfg.minutes??480,"minutes");
  if(minutes>480)throw Error("one shift max");
  const fixed=requireInt(cfg.fixed??0,"fixed overhead"),fixture=requireInt(cfg.fixture??0,"fixture spend");
  if(fixture>cash)throw Error("unaffordable fixtures");cash-=fixture;
  let revenue=0,cogs=0,purchased=0,overheadPaid=0,unpaid=0,unitsSold=0,missed=0;
  const stock={},capacity={},mix=cfg.mix??[];
  if(!mix.length||new Set(mix.map(x=>x.id)).size!==mix.length)throw Error("invalid assortment");
  const lookup=Object.fromEntries(catalog.map(p=>[p.id,p]));
  for(const row of mix){const p=lookup[row.id];if(!p)throw Error("unknown SKU");capacity[row.id]=requireInt(row.capacity,"capacity");stock[row.id]=0;requireInt(row.unitsPerHour,"unitsPerHour");priceAt(p,row.priceBp??10000);}
  const pay=(due)=>{const paid=Math.min(cash,due);cash-=paid;overheadPaid+=paid;unpaid+=due-paid;};
  const buy=(row,auto)=>{const p=lookup[row.id];const budget=Math.max(0,cash-(auto?reserve:0));const n=Math.min(capacity[row.id]-stock[row.id],Math.floor(budget/p.cost));const cost=n*p.cost;cash-=cost;purchased+=cost;stock[row.id]+=n;};
  const auto=!!cfg.auto;
  if(cfg.seedStock!==false)for(const row of mix)buy(row,false);
  for(let t=0;t<minutes;t+=60){
    const dt=Math.min(60,minutes-t);
    for(const row of mix){
      const p=lookup[row.id];
      const demand=Math.floor(row.unitsPerHour*dt/60*chooseDemand(p,row.priceBp??10000)/p.weight);
      for(let i=0;i<demand;i++){
        if(stock[row.id]===0&&(cfg.replenish!==false))buy(row,auto);
        if(stock[row.id]===0){missed++;continue;}
        stock[row.id]--;unitsSold++;cash+=priceAt(p,row.priceBp??10000);revenue+=priceAt(p,row.priceBp??10000);cogs+=p.cost;
      }
    }
    // Charge incremental cumulative payroll, avoiding per-tick rounding drift.
    let due=0;
    for(const [role,count] of Object.entries(cfg.staff??{}))due+=wageDue(role,t+dt,count)-wageDue(role,t,count);
    const overhead=Math.round(fixed*(t+dt)/480)-Math.round(fixed*t/480);
    pay(due+overhead);
  }
  const payroll=Object.entries(cfg.staff??{}).reduce((n,[role,count])=>n+wageDue(role,minutes,count),0);
  const overhead=Math.round(fixed*minutes/480);
  const inventory=Object.entries(stock).reduce((n,[id,qty])=>n+qty*lookup[id].cost,0);
  const profit=revenue-cogs-payroll-overhead;
  return {openingCash,cash,fixture,revenue,cogs,purchased,payroll,overhead,overheadPaid,unpaid,profit,inventory,unitsSold,missed,stock,margin:revenue?profit/revenue:0};
}

function runTests(){
  let checks=0;const check=(x,m)=>{if(!x)throw Error(m);checks++;};
  const mix=[{id:"apples",capacity:6,unitsPerHour:10},{id:"greens",capacity:6,unitsPerHour:8},{id:"berries",capacity:6,unitsPerHour:6}];
  const owner=simulateShift({cash:20000,fixture:3*5500,fixed:4000,mix});
  const lowTraffic=simulateShift({cash:150000,fixture:0,fixed:4000,mix,staff:{cashier:1,stocker:1},auto:true,reserve:25000});
  const staffed=simulateShift({cash:150000,fixture:0,fixed:4000,mix:mix.map(x=>({...x,unitsPerHour:x.unitsPerHour*2})),staff:{cashier:1,stocker:1},auto:true,reserve:25000});
  const highTicket=simulateShift({cash:250000,fixed:6000,mix:[{id:"phone",capacity:2,unitsPerHour:1},{id:"headphones",capacity:4,unitsPerHour:3},{id:"speaker",capacity:4,unitsPerHour:2}],staff:{cashier:1},auto:true,reserve:50000});
  const dry=simulateShift({cash:20000,minutes:60,mix:[{id:"apples",capacity:6,unitsPerHour:20}],replenish:false});
  const blocked=simulateShift({cash:10000,minutes:60,mix:[{id:"apples",capacity:6,unitsPerHour:10}],seedStock:false,auto:true,reserve:10000});
  const insolvent=simulateShift({cash:100,minutes:60,mix:[{id:"apples",capacity:6,unitsPerHour:0}],staff:{cashier:1},seedStock:false});
  const opening=simulateShift({cash:20000,fixture:5500,minutes:60,mix:[{id:"apples",capacity:6,unitsPerHour:6}]});
  check(catalog.length===23&&new Set(catalog.map(p=>p.id)).size===23,"catalog coverage");
  check(catalog.every(p=>Number.isSafeInteger(p.price)&&Number.isSafeInteger(p.cost)&&p.price>p.cost&&p.cost>0),"valid cents and margins");
  check(wageDue("cashier",480)===13200&&wageDue("stocker",480)===13800,"8 hour wages");
  check(wageDue("cashier",1)+wageDue("cashier",59)>=1649,"explicit business time");
  check(priceAt(catalog[0])===199&&priceAt(catalog[0],12500)===249,"cent rounding");
  check(chooseDemand(catalog[0],12500)<chooseDemand(catalog[0])&&chooseDemand(catalog[0],7500)>chooseDemand(catalog[0]),"price demand");
  check(catalog.find(x=>x.id==="phone").weight<catalog[0].weight,"high ticket demand weight");
  check(opening.unitsSold===6&&opening.cash>0,"first sale affordable");
  check(owner.profit>0&&owner.unpaid===0,"owner-run shift viable");
  check(lowTraffic.profit<0,"overstaffing must have consequence");
  check(staffed.profit>0&&staffed.unpaid===0,"staff viable at greater traffic");
  check(highTicket.profit>0,"high ticket example");
  check(dry.unitsSold===6&&dry.missed===14,"no inventory creation");
  check(blocked.purchased===0&&blocked.cash===10000,"reserve prevents automatic buying");
  check(insolvent.cash===0&&insolvent.unpaid===1550&&insolvent.profit===-1650,"unpaid payroll shown without negative cash");
  for(const r of [owner,lowTraffic,staffed,highTicket,dry,blocked,insolvent,opening]){
    check(r.openingCash-r.fixture-r.purchased+r.revenue-r.overheadPaid===r.cash,"cash reconciliation");
    check(r.purchased===r.cogs+r.inventory,"inventory reconciliation");
    check(r.profit===r.revenue-r.cogs-r.payroll-r.overhead,"profit reconciliation");
    check(r.overheadPaid+r.unpaid===r.payroll+r.overhead,"expense reconciliation");
  }
  return {checks,owner,lowTraffic,staffed,highTicket,dry,blocked,insolvent,opening};
}

if (require.main === module) console.log(JSON.stringify(runTests(), null, 2));
module.exports = {catalog,wages,assumptions,wageDue,priceAt,chooseDemand,simulateShift,runTests};
