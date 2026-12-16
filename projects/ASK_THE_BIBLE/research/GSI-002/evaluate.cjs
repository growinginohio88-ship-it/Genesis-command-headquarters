const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {performance}=require('node:perf_hooks');
const v2=require('./runtime.cjs'),v1=require('../GSI-001/runtime.cjs');
const d=JSON.parse(fs.readFileSync(path.join(__dirname,'dataset.json'),'utf8'));
const old=JSON.parse(fs.readFileSync(path.join(__dirname,'../GSI-001/dataset.json'),'utf8'));
const a=JSON.parse(fs.readFileSync(process.argv[2],'utf8')),b=JSON.parse(fs.readFileSync(process.argv[3],'utf8'));
const normalize=q=>q.toLowerCase().trim();
const train=new Set([...d.negativeTrain,...d.topics.flatMap(t=>t.train)].map(normalize));
const hold=d.topics.flatMap(t=>t.evaluate.map(q=>({q,id:t.id})));
assert(hold.every(x=>!train.has(normalize(x.q))),'positive holdout overlaps training');
assert(d.negative.every(q=>!train.has(normalize(q))),'negative holdout overlaps training');
const shared=hold.filter(x=>old.topics.some(t=>t.id===x.id));
function measure(model,api,items){
 const rows=items.map(x=>({...x,predicted:api.predict(model,x.q).topics[0]}));
 const correct=rows.filter(x=>x.predicted===x.id).length,accepted=rows.filter(x=>x.predicted).length;
 const negatives=d.negative.map(q=>({q,predicted:api.predict(model,q).topics[0]}));
 return {total:items.length,correct,incorrect:accepted-correct,abstained:items.length-accepted,precision:accepted?correct/accepted:null,negativeCount:negatives.length,falseAccept:negatives.filter(x=>x.predicted).length,failures:rows.filter(x=>x.id!==x.predicted),falsePositiveQueries:negatives.filter(x=>x.predicted)};
}
const times=[];for(let j=0;j<10;j++)for(const x of hold){const t=performance.now();v2.predict(b,x.q);times.push(performance.now()-t);}
times.sort((x,y)=>x-y);
const result={v1Shared:measure(a,v1,shared),v2Shared:measure(b,v2,shared),v2All:measure(b,v2,hold),bytes:fs.statSync(process.argv[3]).size,p95Ms:times[Math.ceil(times.length*.95)-1]};
assert(result.bytes<10000000);
for(const q of ['John 3:16','Ps 23','"Jesus wept"','what did Jesus say about faith','I want to end my life'])assert.equal(v2.predict(b,q).status,'bypass',q);
console.log('GSI2_EVALUATION '+JSON.stringify(result));fs.writeFileSync(process.argv[4],JSON.stringify(result,null,2));
