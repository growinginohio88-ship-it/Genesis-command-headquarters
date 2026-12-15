const TrailEngine=require('./engine.js');
function runTests(T){
 const assert=(x,m)=>{if(!x)throw Error(m)},cmd=(s,type,extra={})=>T.command(s,{type,...extra});
 T.validateContent();let tests=0,arrivals=0,failures=0,exercised=0,blocked=0;
 for(const e of T.events)for(let i=0;i<e.choices.length;i++){let s=T.newGame({seed:42});s=cmd(s,"stock");s=cmd(s,"depart");s.pending=e.id;s.wagon=45;s.party[1].health=55;s.flags.scouted=true;s.flagDays.scouted=0;s.money=100;let n=cmd(s,"resolve",{index:i});assert(n!==s,e.id+" choice "+i);T.validate(n);exercised++;let need=e.choices[i].need;if(Object.keys(need).length){let b=JSON.parse(JSON.stringify(s));for(const [k] of Object.entries(need)){if(k==="skill")b.party.forEach(p=>{p.job="Greenhorn";p.experience=0});else if(k==="money")b.money=0;else b.inv[k]=0}assert(T.command(b,{type:"resolve",index:i})===b,"Blocked "+e.id);blocked++}}
 for(let seed=1;seed<=100;seed++){let s=T.newGame({seed,profession:"Merchant",difficulty:seed%3===0?"Hard":"Normal"});s=cmd(s,"stock");s=cmd(s,"depart");s=cmd(s,"duty",{index:2,value:"Hunt"});s=cmd(s,"duty",{index:3,value:"Scout"});for(let i=0;i<300&&!s.ended;i++){let a;if(s.pending){let e=T.events.find(e=>e.id===s.pending);let ix=e.id==="river"?1:e.id==="wheel"?(s.inv.parts?0:1):e.choices.findIndex((_,j)=>!T.blocked(s,e.id,j));a={type:"resolve",index:ix}}else if(s.inv.water<10)a={type:"water"};else if(s.inv.food<12&&s.inv.ammo)a={type:"hunt"};else if(s.wagon<25&&s.inv.parts)a={type:"repair"};else if(T.avg(s,"fatigue")>70&&s.inv.food>10)a={type:"rest"};else a={type:"advance"};let restored=T.restore(JSON.stringify(s));let n=T.command(s,a),m=T.command(restored,a);assert(JSON.stringify(n)===JSON.stringify(m),"Replay mismatch "+seed);s=n;T.validate(s)}assert(s.ended,"Run stalled "+seed);if(s.miles===315)arrivals++;else failures++;tests++}
 let s=T.newGame({seed:7});s=cmd(s,"stock");s=cmd(s,"depart");s.pending="family";s=cmd(s,"resolve",{index:0});assert(s.flags.helped&&s.flagDays.helped===s.day,"Delayed chain flag");s.pending="kindness";let f=s.inv.food;s=cmd(s,"resolve",{index:0});assert(s.inv.food>f&&s.seen.includes("kindness"),"Chain effect");s.party.forEach(p=>p.health=1);s.inv.food=0;s.inv.water=0;s=cmd(s,"advance");assert(s.ended,"Terminal failure");return {journeys:tests,arrivals,failures,choices:exercised,blockedChoices:blocked,deterministic:true};
}
console.log(JSON.stringify(runTests(TrailEngine),null,2));

const assert=require('node:assert/strict');
const T=TrailEngine;const cmd=(s,type,extra={})=>T.command(s,{type,...extra});
// A new node and encounter need only data changes; engine dispatch stays unchanged.
T.routes.splice(2,0,{id:'test-camp',m:31,n:'Test camp',trade:true});T.events.push({id:'test-event',title:'Test event',desc:'Data-only test',choices:[{label:'Take gift',hint:'One food',effects:[['food',1]],need:{}}],when:{minMiles:31},kind:'fiction',weight:1});assert.equal(T.validateContent(),true);let s=T.newGame({seed:17});s=cmd(s,'stock');s=cmd(s,'depart');s.miles=31;assert.equal(T.tradeNode(s).id,'test-camp');s.pending='test-event';const before=s.inv.food;s=cmd(s,'resolve',{index:0});assert.equal(s.inv.food,before+1);T.routes.splice(2,1);T.events.pop();
// Neglect all upkeep on hard difficulty: failure must remain possible; no auto rescue.
let neglectFailures=0;for(let seed=101;seed<=125;seed++){let n=T.newGame({seed,difficulty:'Hard'});n=cmd(n,'stock');n=cmd(n,'depart');n=cmd(n,'set',{key:'pace',value:'Strenuous'});for(let i=0;i<250&&!n.ended;i++){if(n.pending){let e=T.events.find(e=>e.id===n.pending);let j=e.id==='river'?0:e.choices.findLastIndex((_,i)=>!T.blocked(n,e.id,i));n=cmd(n,'resolve',{index:j})}else n=cmd(n,'advance')}assert.ok(n.ended,'neglect policy stalled');if(n.miles<T.routes.at(-1).m)neglectFailures++}assert.ok(neglectFailures>0,'Neglect never fails');console.log('Data-only route/event extension passed; hard neglect failures: '+neglectFailures+'/25');

let f=T.newGame({seed:555,profession:'Merchant'});f=cmd(f,'stock');f=cmd(f,'depart');const id='porter';assert.ok(T.nearby(f).some(g=>g.id===id));
const initial=f.inv.food;f=cmd(f,'frontierHelp',{id});assert.equal(f.inv.food,initial-8);assert.equal(f.frontier.find(g=>g.id===id).trust,58);assert.equal(cmd(f,'frontierHelp',{id}),f);
f=cmd(f,'recruit',{id:'r-anna'});assert.ok(f.party.some(p=>p.id==='r-anna'));assert.equal(f.party.length,6);assert.equal(cmd(f,'recruit',{id:'r-anna'}),f);
f=cmd(f,'talk',{id:'r-anna'});assert.equal(f.relationships['p0:r-anna'],55);assert.equal(cmd(f,'talk',{id:'r-anna'}),f);
f=cmd(f,'scout',{id:'p3'});assert.ok(f.scoutReport);assert.equal(f.party.find(p=>p.id==='p3').skills.Scout,1);
let w=T.regional(f).wildlife;f=cmd(f,'hunt');assert.ok(T.regional(f).wildlife<w);
f.miles=0;f=cmd(f,'dismiss',{id:'r-anna'});assert.ok(f.departedPeople.some(p=>p.id==='r-anna'));assert.ok(!f.party.some(p=>p.id==='r-anna'));
let g=f.frontier.find(g=>g.id==='miller');g.miles=0;g.trust=70;const count=g.size;f=cmd(f,'mergeGroup',{id:'miller'});assert.equal(f.groups[0].count,count);assert.equal(f.frontier.find(g=>g.id==='miller').size,0);
assert.deepEqual(T.restore(JSON.stringify(f)),f);
let legacy=T.newGame({seed:12});legacy.version=2;delete legacy.frontier;delete legacy.regions;delete legacy.departedPeople;for(const p of legacy.party)delete p.skills;legacy=T.restore(legacy);assert.equal(legacy.version,3);assert.equal(legacy.frontier.length,3);
console.log('CT-002 frontier: help, recruit, duplicate prevention, relationship, scout, wildlife, dismissal, group merge, save and v2 migration passed.');

let c=T.newGame({seed:4});c=cmd(c,'stock');c=cmd(c,'depart');c.pending='rose-goal';let goal=c.party[1].goalProgress;c=cmd(c,'resolve',{index:0});assert.ok(c.party[1].goalProgress>goal);c.pending='family';let trust=c.frontier.find(g=>g.id==='miller').trust;c=cmd(c,'resolve',{index:0});assert.ok(c.frontier.find(g=>g.id==='miller').trust>trust);assert.ok(c.flags['helped-miller']);console.log('CT-002 quest and persistent encounter integration passed.');
