const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{performance}=require('node:perf_hooks');
const v3=require('./runtime.cjs'),v2=require('../GSI-002/runtime.cjs'),d=JSON.parse(fs.readFileSync(path.join(__dirname,'dataset.json')));
const a=JSON.parse(fs.readFileSync(process.argv[2])),b=JSON.parse(fs.readFileSync(process.argv[3]));
const single=d.topics.flatMap(t=>t.evaluate.map(q=>({q,ids:[t.id]})));
const hold=[...single,...d.multi];
const used=new Set([...d.negativeTrain,...d.negativeDevelopment,...d.topics.flatMap(t=>[...t.train,...t.development]),...d.multiDev.map(x=>x.q)].map(v3.normalize));
assert([...hold.map(x=>x.q),...d.negative].every(q=>!used.has(v3.normalize(q))),'holdout overlap');
function measure(m,api,items){
 let tp=0,fp=0,fn=0,exact=0,abstained=0;const failures=[];
 for(const x of items){const p=api.predict(m,x.q).topics;tp+=p.filter(id=>x.ids.includes(id)).length;fp+=p.filter(id=>!x.ids.includes(id)).length;fn+=x.ids.filter(id=>!p.includes(id)).length;if(!p.length)abstained++;if(p.length===x.ids.length&&p.every(id=>x.ids.includes(id)))exact++;else failures.push({q:x.q,expected:x.ids,actual:p});}
 return {total:items.length,exact,abstained,tp,fp,fn,precision:tp/(tp+fp||1),recall:tp/(tp+fn||1),failures};
}
const times=[];for(let j=0;j<5;j++)for(const x of hold){const t=performance.now();v3.predict(b,x.q);times.push(performance.now()-t);}
times.sort((a,b)=>a-b);
function negatives(m,api){return d.negative.map(q=>({q,topics:api.predict(m,q).topics})).filter(x=>x.topics.length);}
const report={v2Single:measure(a,v2,single),v3Single:measure(b,v3,single),v2Multi:measure(a,v2,d.multi),v3Multi:measure(b,v3,d.multi),v2FalseRoutes:negatives(a,v2),v3FalseRoutes:negatives(b,v3),negativeTotal:d.negative.length,modelBytes:fs.statSync(process.argv[3]).size,p95Ms:times[Math.ceil(times.length*.95)-1]};
assert(report.modelBytes<10000000);
for(const q of ['John 3:16','2 Tim 1:7','"Jesus wept"','what did Jesus say about faith','I want to hurt myself','what is the Greek word for love'])assert.equal(v3.predict(b,q).status,'bypass',q);
console.log('GSI3_EVALUATION '+JSON.stringify(report));fs.writeFileSync(process.argv[4],JSON.stringify(report,null,2));
