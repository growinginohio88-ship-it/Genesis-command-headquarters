const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {pathToFileURL}=require('node:url');
const challenge=JSON.parse(fs.readFileSync(process.argv[5]||path.join(__dirname,'challenge.json')));
const csv=rows=>rows.map(row=>row.map(x=>'"'+String(x??'').replace(/"/g,'""')+'"').join(',')).join('\n')+'\n';
(async()=>{
 const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 const records=[],keys=[],report={viewports:[],protectedChecks:0,networkRequests:0};
 try{
  for(const width of [360,412]){
   const page=await browser.newPage({viewport:{width,height:780},isMobile:true,hasTouch:true,deviceScaleFactor:1});
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.route(/^https?:\/\//,async r=>{report.networkRequests++;await r.abort();});
   await page.goto(pathToFileURL(path.resolve(process.argv[2])).href,{waitUntil:'domcontentloaded',timeout:90000});
   await page.waitForFunction(()=>typeof window.searchV2==='function'&&!!window.GSI_CONFIG);
   async function search(q,mode='bible'){
    await page.locator(mode==='he'?'#tabHe':'#tabBible').click();
    const box=page.locator(mode==='he'?'#queryHe':'#queryBible');
    await box.fill(q);await box.press('Enter');
    await page.locator('#answerArea .resultshead').waitFor({state:'visible'});
   }
   async function close(){await page.locator('#answerArea .answer-close').click();await page.locator('#answerArea .resultshead').waitFor({state:'detached'});}
   await search('I have a grudge against somebody who wronged me');
   const related=page.locator('#gsi-related');
   await related.waitFor({state:'visible'});
   const original=await page.locator('#answerArea .verse').count();
   const position=await page.evaluate(()=>{const e=document.getElementById('gsi-related');return [...document.querySelectorAll('#answerArea .verse')].filter(v=>!!(v.compareDocumentPosition(e)&Node.DOCUMENT_POSITION_FOLLOWING)).length;});
   assert(position>=Math.min(original,5),'related section must follow leading original results');
   const reference=await related.locator('button').first().innerText();
   const m=reference.match(/^(.+?) (\d+):(\d+)$/);assert(m,reference);
   await related.locator('button').first().click();
   await page.waitForFunction(({b,c})=>document.getElementById('readerBook').value===b&&document.getElementById('readerChapter').value===c,{b:m[1],c:m[2]},{timeout:12000});
   assert(await page.locator('.reader-chapter-section[data-book="'+m[1]+'"][data-chapter="'+m[2]+'"] .reader-verse[data-verse="'+m[3]+'"]').isVisible(),'related link opens reader');
   await search('John 3:16');
   assert.equal(await page.locator('#gsi-related').count(),0,'no stale suggestions on exact reference');
   await close();
   await search('Jn 3:16-18');
   assert.equal(await page.locator('#answerArea .atb-verse-link').count(),3,'exact range display');
   await close();
   await search('I want to hurt myself');
   assert((await page.locator('#answerArea .overview').innerText()).includes('988'),'crisis support notice');
   assert.equal(await page.locator('#gsi-related').count(),0,'no AI suggestions in crisis route');
   await close();
   await search('I have a grudge against somebody who wronged me','he');
   await page.locator('#gsi-related').waitFor({state:'visible'});
   const labels=await page.locator('#gsi-related small').allTextContents();
   assert(labels.length&&labels.every(x=>/^Speaker: (God|Jesus|Holy Spirit|Angel of the LORD)$/.test(x)));
   await close();
   const checks=await page.evaluate(({protectedQueries,queries,collect})=>{
    const output=[];let protectedChecks=0;
    const originalRender=renderResults;let meta=null;
    renderResults=function(q,rows,mode,a){meta=a||null;};
    try{
     function get(q,mode){meta=null;const base=searchV2(q,mode);const rows=Array.isArray(base)?base:[];const related=GSIHybrid.select(GSI_CONFIG,q,mode,rows,meta,GSIKJV);return {rows,related};}
     for(const q of protectedQueries)for(const mode of ['bible','he']){
      const {related}=get(q,mode);if(related.rows.length)throw Error('Protected route: '+q+' '+mode);protectedChecks++;
     }
     if(collect)for(const q of queries)for(const mode of ['bible','he']){
      const {rows,related}=get(q,mode);
      const serialize=v=>({reference:ref(v),speaker:mode==='he'?(v.speaker||''):'',text:v.text});
      for(const item of related.rows)if(!GSIKJV.valid(item.verse,mode))throw Error('Invalid corpus suggestion');
      const a=rows.slice(0,9),seen=new Set(),b=[];
      for(const v of [...rows.slice(0,5),...related.rows.map(x=>x.verse),...rows.slice(5)]){
       const key=ref(v)+(mode==='he'?'|'+v.speaker:'');if(seen.has(key))continue;seen.add(key);b.push(v);if(b.length===9)break;
      }
      output.push({q,mode,a:a.map(serialize),b:b.map(serialize),suggestions:related.rows.length});
     }
    }finally{renderResults=originalRender;}
    return {protectedChecks,output};
   },{protectedQueries:challenge.protected,queries:challenge.queries,collect:width===360});
   report.protectedChecks+=checks.protectedChecks;
   for(const [i,r] of checks.output.entries()){
    const id='GSI-'+String(i+1).padStart(3,'0'),swap=crypto.createHash('sha256').update('gsi005|'+id).digest()[0]%2===0;
    const pair=swap?[r.b,r.a]:[r.a,r.b];
    keys.push([id,swap?'B':'A',r.suggestions,JSON.stringify(r.a)===JSON.stringify(r.b)?'yes':'no']);
    for(let j=0;j<2;j++){
     const text=pair[j].map((v,k)=>(k+1)+'. '+v.reference+(v.speaker?' ['+v.speaker+']':'')+'\n'+v.text).join('\n\n');
     records.push([id,r.mode,r.q,j===0?'A':'B',text,'','','','']);
    }
   }
   assert.equal(errors.length,0,'Page errors: '+errors.join('; '));
   report.viewports.push({width,passed:true,originalResultCount:original,relatedReference:reference});
   await page.close();
  }
  assert.equal(records.length,challenge.queries.length*4);
  fs.mkdirSync(process.argv[3],{recursive:true});fs.mkdirSync(process.argv[4],{recursive:true});
  fs.writeFileSync(path.join(process.argv[3],'blind-review.csv'),csv([['Pair ID','Mode','Question','Set','Passages','Relevance 0-4','Context 0-4','Speaker accuracy pass/fail/NA','Reviewer notes'],...records]));
  fs.writeFileSync(path.join(process.argv[4],'unblinding-key.csv'),csv([['Pair ID','Baseline set','Suggested passage count','Identical sets'],...keys]));
  fs.writeFileSync(path.join(process.argv[4],'browser-report.json'),JSON.stringify(report,null,2));
  console.log('GSI5_BROWSER '+JSON.stringify({...report,pairs:keys.length,reviewRows:records.length}));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
