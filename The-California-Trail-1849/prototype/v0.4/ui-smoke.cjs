const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const data={},nodes={app:{innerHTML:''},name:{value:'Test'},profession:{value:'Carpenter'},seed:{value:'77'},cover:{value:'Standard'},team:{value:'Oxen'},portrait:{value:'0'},difficulty:{value:'Normal'},mentor:{value:'Low Advice'},trait:{value:'Steady'},succession:{checked:true},mysteries:{checked:true}};
const store={getItem:k=>data[k]??null,setItem:(k,v)=>{data[k]=String(v);store[k]=String(v)}};
const ctx=vm.createContext({console,document:{getElementById:id=>nodes[id]},window:{},localStorage:store,confirm:()=>true,alert:()=>{},setInterval:()=>1,clearInterval:()=>{},setTimeout:()=>{},Date,Math});
const root=__dirname,html=fs.readFileSync(path.join(root,'index.html'),'utf8');
for(const m of html.matchAll(/<script(?: src="([^"]+)")?>([\s\S]*?)<\/script>/g)){const src=m[1]?fs.readFileSync(path.join(root,m[1]),'utf8'):m[2];vm.runInContext(src,ctx,{filename:m[1]||'index.html'});}
const run=s=>vm.runInContext(s,ctx),has=t=>assert.ok(nodes.app.innerHTML.includes(t),t);
has('New Journey');run("go('setup')");has('Begin your journey');run('start()');has('Independence outfitters');run('stock();depart()');has('Next day');
for(const screen of ['camp','party','wagon','map','journal','supplies','travel']){run("go('"+screen+"')");assert.ok(nodes.app.innerHTML.length>100,screen);}
run("S.pending='family';go('encounter')");has('A stranded family');run('resolve(0)');has('Next day');run('save();go("title");resume()');assert.equal(run('S.flags.helped'),true);
run('go("title");chooseSlot(2);go("setup");start()');assert.equal(run('S.slot'),2);run('go("title");chooseSlot(1);resume()');assert.equal(run('S.slot'),1);assert.equal(run('S.flags.helped'),true);
run('S.ended=true;S.result="Test completed";save();go("summary")');has('Test completed');run('go("title");archives()');has('Test completed');run('viewArchive(0)');has('Test completed');assert.equal(run('readOnly'),true);
console.log('UI smoke: title/setup/outfit/travel/all tabs/encounter/save/slots/archive passed (mock DOM; not device rendering).');

assert.equal((html.match(/<\/html>/g)||[]).length,1);run('go("title");chooseSlot(3);go("setup");start();stock();depart();S.miles=20;go("map")');has('Trail discoveries');has('A quiet riverbank');run("dispatch('explore',{id:'blue-bank'})");has('Recorded: 1');run("go('camp')");has('Trail conditions');has('Clean up');run("go('journal')");has('Discoveries (1)');console.log('CT-003 map/camp/journal controls and clean document passed.');

run('go("title");chooseSlot(3);go("setup")');has('Custom challenge');run('start();stock();depart();go("wagon")');has('Wagon parts');run('S.party[1].health=65;S.trail.ailments.p1={kind:"Fever",severity:30,since:0,lastCare:-1};go("party")');has('Tend');has('Fever');run("dispatch('treat',{id:'p1'})");assert.ok(run('S.party[1].health')>65);run('go("camp")');has('Spring');console.log('CT-003 custom setup, wagon, treatment and seasonal display passed.');

run('go("title");chooseSlot(2);go("setup");start();stock();depart();S.miles=90;go("map")');has('A stand of willows');has('Record from trail');run("dispatch('observe',{id:'willow-shade'})");has('Recorded: 1');run('go("journal")');has('Observed');console.log('CT-003 optional observation and journal labels passed.');

run('go("title");chooseSlot(2);go("setup");start();stock();depart();S.miles=174;go("map")');has('Alcove Spring');has('Historical note');has('NPS Alcove Spring');run("dispatch('observe',{id:'spring-notes'})");run('go("journal")');has('Donner party');console.log('CT-003 historical notes visible on map and journal.');

run('go("title");chooseSlot(3);go("setup")');has('Character background and ambition');has('Travel alone');has('Wagon train');run('start();stock();depart();go("supplies")');has('Delivery contracts');has('Carry a bundle of letters');run("dispatch('acceptContract',{id:'letters-east'})");has('Active');run('go("party")');has('Personal journey');has('Change ambition');console.log('CT-004 setup, contracts and ambition controls passed.');

run('go("title");chooseSlot(3);go("setup");start();stock();depart();S.party=S.party.filter(p=>p.id==="p0");S.pending="fever";go("encounter")');has('You feel feverish and weak.');run('S.pending=null;S.inv.water=0;S.mentor="Full Mentor";go("travel")');has('Water is running low');console.log('P-CODE-01 solo encounter and mentor display passed.');

run('go("title");chooseSlot(3);go("setup");start();stock();depart();save()');let saved=run('JSON.stringify(S)');run('localStorage.setItem(key(slot),"{broken");go("title");resume()');assert.equal(run('JSON.stringify(S)'),saved);run('S.pending="river";save();go("title");resume()');assert.equal(run('S.pending'),'river');has('Big Blue crossing');console.log('P-CODE-01 corrupted primary save recovered from backup; interrupted crossing resumed.');

run('go("title");chooseSlot(3);go("setup")');has('Generate a character');run('quickSetup();start();stock();depart();go("party")');has('Practice skills');has('Background skill:');run('go("supplies")');has('Unload supplies');run('S.ended=true;S.result="Test ending";go("summary")');has('Each traveler’s story');has('The trail ends here');console.log('P-CODE-02 setup, party skills, work offers and personalized summary passed.');

run('go("title");chooseSlot(3);go("setup");start();stock();depart();S.pending="camp-alarm";go("encounter")');has("Trouble near camp");has("Guard skill reduces injury risk");run('resolve(2);S.ended=true;S.result="Test ending";go("summary")');has("Each traveler’s story");console.log("P-CODE-02 defensive decision UI and ending story passed.");

run('go("title");chooseSlot(3);go("setup");start();stock();depart();S.party=S.party.filter(p=>p.id==="p0");S.pending="river";go("encounter")');has("Historical place · invented story");assert.ok(!nodes.app.innerHTML.includes("<b>Hank</b>"));run('S.pending="light";go("encounter")');has("Folklore-inspired fiction");run('S.pending=null;go("map")');has("Historical notes · 1849");has("Kaw Nation");has("Pawnee Nation");has("not the surveyed distance");run('go("about")');has("no tribal approval is claimed");console.log("P-CONTENT-01 historical labels, source notes and no absent speaker passed.");
