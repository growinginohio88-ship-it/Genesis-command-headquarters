/* P01–P04 real Chromium smoke, when a browser is installed. No APK, external assets or web server. */
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{pathToFileURL}=require('node:url'),{execFileSync}=require('node:child_process'),assert=require('node:assert/strict');
const chrome=[process.env.CHROME_BIN,process.env.CHROME_PATH,'/usr/bin/google-chrome','/usr/bin/google-chrome-stable','/usr/bin/chromium','/usr/bin/chromium-browser','/opt/google/chrome/chrome','/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(p=>p&&fs.existsSync(p));
if(!chrome){console.log('P01–P04 real-browser smoke SKIPPED: Chromium not installed. Device and visual acceptance remain open.');return;}
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'ct1849-browser-')),file=path.join(__dirname,'.ct-browser-'+process.pid+'.html');
const harness=`<script>
(async function(){
 const check=(x,m)=>{if(!x)throw Error(m)},q=s=>document.querySelector(s);
 const inside=(e,label)=>{check(e,label+' missing');const r=e.getBoundingClientRect();check(r.width>0&&r.height>0,label+' not rendered');check(r.left>=-1&&r.top>=-1&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1,label+' out of viewport: '+JSON.stringify(r.toJSON()))};
 try{
  check(q('.titleMenu'),'title loaded');go('setup');document.getElementById('seed').value='77';start();stock();depart();
  check(q('.ctCinematic')&&document.getElementById('ctCinematicClose'),'departure scene present');check(document.getElementById('ctCinematicClose')===document.activeElement,'modal focus');closeCinematic();
  check(q('.frontierTravel'),'travel screen');inside(q('.frontierDock'),'dock');inside(q('.frontierArrow'),'forward arrow');inside(q('.frontierWagon'),'wagon');
  const read=async src=>{const i=new Image();i.src=src;await i.decode();check(i.naturalWidth>0,'missing asset '+src)};
  await Promise.all([read(wagonSrc(S)),read(routeScene(S)),read(teamSrc(S,true)),read(frontierAsset('ui_map_folded'))]);
  if(!motionAllowed())toggleMotion();play(1400);const wheel=q('.ctWheelSpin');check(wheel,'animated wheel SVG');check(getComputedStyle(wheel).animationName==='ctWheelRotate','wheel animation missing');check(wheel.getBBox().width>0,'wheel graphic has no bounds');check(q('.frontierTeam img').src.includes('_walk_loop_anim'),'moving team asset');
  const controls=q('.frontierSettings');controls.open=true;render();check(q('.frontierSettings').open,'travel control disclosure state lost');stop();render();check(!q('.ctWheelSpin'),'wheels do not pause');
  S.miles=78;S.weather='Rain';render();check(!q('.ctBirds'),'birds during rain');check(q('.frontierRiverShimmer'),'river overlay');go('camp');check(q('.ctCampFrame'),'camp light frame');go('travel');
  S.miles=173;S.flags.crossed=false;nextDay();check(S.pending==='river'&&q('.ctCinematic'),'river cinematic trigger');closeCinematic();check(q('.eventBody')&&q('.choice'),'crossing decision preserved');
  document.documentElement.setAttribute('data-ct-browser-result','pass');
 }catch(e){document.documentElement.setAttribute('data-ct-browser-result','fail');document.documentElement.setAttribute('data-ct-browser-reason',String(e.message));}
})();
</script>`;
try{const html=fs.readFileSync(path.join(__dirname,'index.html'),'utf8').replace('</body>',harness+'</body>');fs.writeFileSync(file,html);const output=execFileSync(chrome,['--headless=new','--no-sandbox','--disable-dev-shm-usage','--disable-gpu','--no-first-run','--allow-file-access-from-files','--window-size=844,390','--virtual-time-budget=10000','--user-data-dir='+profile,'--dump-dom',pathToFileURL(file).href],{encoding:'utf8',timeout:45000,maxBuffer:4*1024*1024,stdio:['ignore','pipe','pipe']});const tag=output.match(/<html[^>]*>/i)?.[0]||'';assert.ok(tag.includes('data-ct-browser-result="pass"'),'P01–P04 Chromium test did not pass: '+tag);console.log('P01–P04 Chromium smoke passed: actual DOM geometry, image decoding, SVG animation, focus, controls, weather, camp and crossing. Not subjective visual or physical Android acceptance.');}finally{fs.rmSync(file,{force:true});fs.rmSync(profile,{recursive:true,force:true})}
