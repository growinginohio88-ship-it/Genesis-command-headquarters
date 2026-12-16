const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 try{
  for(const width of [360,412]){
   const page=await browser.newPage({viewport:{width,height:780},isMobile:true,hasTouch:true,deviceScaleFactor:1});
   const errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   await page.goto(pathToFileURL(path.resolve(process.argv[2])).href,{waitUntil:'domcontentloaded',timeout:90000});
   await page.waitForFunction(()=>typeof window.searchV2==='function',{timeout:30000});
   async function search(q,mode='bible'){
     await page.locator(mode==='he'?'#tabHe':'#tabBible').click();
     const box=page.locator(mode==='he'?'#queryHe':'#queryBible');
     await box.fill(q); await box.press('Enter');
     await page.locator('#answerArea .resultshead').waitFor({state:'visible'});
   }
   async function topMatch(expected){
     const first=page.locator('#answerArea article.verse').first();
     const highlight=page.locator('#answerArea article.verse.atb-top-scripture');
     assert.equal(await highlight.count(),1,'exactly one highlighted scripture');
     assert(await first.evaluate(el=>el.classList.contains('atb-top-scripture')),'highest match first');
     if(expected)assert.equal(await first.locator('.ref').innerText(),expected,'correct top scripture');
     const style=await first.evaluate(el=>({border:getComputedStyle(el).borderLeftWidth,background:getComputedStyle(el).backgroundColor}));
     assert.equal(style.border,'3px','subtle top-match border');
     assert.equal(style.background,'rgb(255, 245, 223)','top-match background');
   }
   async function close(){await page.locator('#answerArea .answer-close').click();await page.locator('#answerArea .resultshead').waitFor({state:'detached'});}
   await search('obey');
   assert((await page.locator('#answerArea .count').innerText()).includes('matches'),'obey results');
   assert(await page.locator('#answerArea .atb-verse-link').first().isVisible(),'clickable Bible reference');
   await close();
   await search('obediance');
   assert((await page.locator('#answerArea').innerText()).includes('Showing Scripture related to obedience'),'spelling correction disclosed');
   await close();
   await search('Jn 3:16-18');
   assert.equal(await page.locator('#answerArea .atb-verse-link').count(),3,'reference range results');
   assert.deepEqual(await page.locator('#answerArea .atb-verse-link').allTextContents(),['John 3:16','John 3:17','John 3:18']);
   await topMatch('John 3:16');
   await close();
   await search('I need guidance');
   await topMatch('Proverbs 3:5');
   assert((await page.locator('#answerArea .context-heading').first().innerText()).includes('Proverbs 3:5'),'guidance leading context');
   await close();
   await search('John 3:16');
   await topMatch('John 3:16');
   const verse=page.locator('#answerArea .atb-verse-link').filter({hasText:/^John 3:16$/});
   assert.equal(await verse.count(),1);
   await verse.click();
   await page.waitForFunction(()=>document.getElementById('readerBook').value==='John'&&document.getElementById('readerChapter').value==='3');
   const target=page.locator('.reader-chapter-section[data-book="John"][data-chapter="3"] .reader-verse[data-verse="16"]');
   assert(await target.isVisible(),'exact reader target visible');
   const rect=await target.boundingBox();assert(rect&&rect.y>=0&&rect.y<780,'exact verse scrolled into viewport');
   await page.locator('#readerBook').selectOption('Genesis');
   await page.locator('#readerChapter').selectOption('50');
   async function chapter(book,ch){
     await page.evaluate(({book,ch})=>{
       const e=[...document.querySelectorAll('.reader-chapter-section')].find(s=>s.dataset.book===book&&s.dataset.chapter===String(ch));
       if(!e)throw Error('Missing chapter '+book+' '+ch);
       const sticky=document.querySelector('.reader-sticky');
       window.scrollTo(0,window.scrollY+e.getBoundingClientRect().top-sticky.getBoundingClientRect().height-3);
     },{book,ch});
     await page.waitForFunction(({book,ch})=>document.getElementById('readerBook').value===book&&document.getElementById('readerChapter').value===String(ch),{book,ch},{timeout:10000});
     const all=await page.locator('.reader-chapter-section').evaluateAll(a=>a.map(x=>x.dataset.book+' '+x.dataset.chapter));
     assert(all.length<=5&&all.length===new Set(all).size,'bounded and duplicate-free reader');
   }
   await chapter('Exodus',1); await chapter('Exodus',2); await chapter('Exodus',1); await chapter('Genesis',50); await chapter('Genesis',49);
   await search('What did Jesus say about obedience?','he');
   await topMatch();
   assert(await page.locator('#answerArea .meta .tag').count()>0,'direct speech results');
   assert((await page.locator('#answerArea .meta .tag').allTextContents()).every(x=>x.includes('Speaker: Jesus')),'speaker isolation');
   await close();
   await search('xyzqzx');
   assert.equal(await page.locator('#answerArea .atb-top-scripture').count(),0);
   assert(await page.locator('#answerArea .atb-search-suggestion').first().isVisible(),'honest related topic suggestions');
   await close();
   assert.equal(errors.length,0,'Uncaught browser errors: '+errors.join('; '));
   await page.close();
   console.log('PASS viewport',width);
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
