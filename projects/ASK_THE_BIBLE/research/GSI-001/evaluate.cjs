const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {performance}=require('node:perf_hooks');
const {predict}=require('./runtime.cjs');
const d=JSON.parse(fs.readFileSync(path.join(__dirname,'dataset.json'),'utf8'));
const model=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
const train=new Set(d.topics.flatMap(t=>t.train.map(q=>q.toLowerCase().trim())));
const hold=d.topics.flatMap(t=>t.evaluate.map(q=>({id:t.id,q})));
assert.equal(new Set(hold.map(x=>x.q.toLowerCase().trim())).size,hold.length);
assert(hold.every(x=>!train.has(x.q.toLowerCase().trim())));
const records=hold.map(x=>({...x,result:predict(model,x.q)}));
const correct=records.filter(x=>x.result.topics[0]===x.id).length;
const suggested=records.filter(x=>x.result.status==='suggest').length;
const negatives=d.negative.map(q=>({q,result:predict(model,q)}));
const falseAccept=negatives.filter(x=>x.result.status==='suggest').length;
const times=[];
for(let j=0;j<10;j++)for(const x of hold){
 const start=performance.now();predict(model,x.q);times.push(performance.now()-start);
}
times.sort((a,b)=>a-b);
const report={examples:hold.length,correct,suggested,incorrect:suggested-correct,abstained:hold.length-suggested,accuracy:correct/hold.length,precision:suggested?correct/suggested:null,negativeExamples:negatives.length,falseAccept,modelBytes:fs.statSync(process.argv[2]).size,p95Ms:times[Math.ceil(times.length*.95)-1],failures:records.filter(x=>x.result.topics[0]!==x.id).map(x=>({query:x.q,expected:x.id,actual:x.result.topics[0]||x.result.status})),falsePositiveQueries:negatives.filter(x=>x.result.status==='suggest').map(x=>x.q)};
assert(report.modelBytes<10_000_000);
for(const q of ['John 3:16','what did Jesus say about forgiveness','"Jesus wept"','I want to kill myself'])assert.equal(predict(model,q).status,'bypass',q);
console.log('GSI_EVALUATION '+JSON.stringify(report));
if(process.argv[3])fs.writeFileSync(process.argv[3],JSON.stringify(report,null,2));
