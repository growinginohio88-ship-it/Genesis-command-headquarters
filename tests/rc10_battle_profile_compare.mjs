import {readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const read=kind=>JSON.parse(readFileSync('rc10-profile/'+kind+'/frames.json')),before=read('before'),after=read('after');
const median=xs=>xs.slice().sort((a,b)=>a-b)[Math.floor(xs.length/2)];
const rows=[],fails=[];
for(const {era,domain} of before.filter((r,i)=>i===before.findIndex(q=>q.era===r.era&&q.domain===r.domain))){
 const same=r=>r.era===era&&r.domain===domain&&!r.skipped,a=before.filter(same),b=after.filter(same);
 if(a.length!==3||b.length!==3){fails.push(era+' '+domain+' incomplete matched repetitions');continue;}
 const x=median(a.map(r=>r.p95Ms)),y=median(b.map(r=>r.p95Ms)),f=median(a.map(r=>r.firstFrameMs)),g=median(b.map(r=>r.firstFrameMs));
 const pass=y<=x*1.2+5&&g<=f*1.25+20;rows.push({era,domain,beforeP95Ms:x,afterP95Ms:y,beforeFirstFrameMs:f,afterFirstFrameMs:g,pass});
 if(!pass)fails.push(era+' '+domain+' exceeded frame/response tolerance');
}
writeFileSync('rc10-profile/comparison.json',JSON.stringify({rows,fails,tolerances:'p95 <= 120% baseline + 5ms; first frame <= 125% baseline + 20ms; same browser viewport, 3 repeats; desktop headless diagnostic only'},null,2));
console.table(rows);assert.deepEqual(fails,[]);
