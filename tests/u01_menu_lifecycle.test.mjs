import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const main = readFileSync(new URL('../honor-of-empires/web/src/ui/main.js', import.meta.url), 'utf8');
const ui = readFileSync(new URL('../honor-of-empires/web/src/ui/game_ui.js', import.meta.url), 'utf8');
const fresh = main.slice(main.indexOf('function freshSetup()'), main.indexOf('function showStage(n)'));
const preserve = main.slice(main.indexOf('async function preserveActive('), main.indexOf('async function exitToMenu('));
const load = main.slice(main.indexOf('async function loadSlot('), main.indexOf('const slotTool ='));

test('title New Game resets abandoned setup, people, nation and custom values while Back remains separate', () => {
  const elements = new Map(), $ = id => { if (!elements.has(id)) elements.set(id,{value:'previous',dataset:{auto:'1'},setAttribute(){},textContent:''}); return elements.get(id); };
  const calls = [], setup = { startEra:'future', selectedNationId:'old', selectedNationName:'Old', customTraits:['old'], placementExplicit:true, customStartingTechs:['old'] };
  const context = vm.createContext({ setup, defaultSetup:()=>({startEra:'ancient',selectedNationId:null,selectedNationName:null,customTraits:[],customStartingTechs:null,aiDensity:'Medium',pace:'Standard'}), people:'old',listedFor:'old',premiumFrom:'old',loading:false,startingCampaign:false,game:null,settleMap:null,$,document:{querySelectorAll:()=>[]},traitGrid:null,DIFF_NOTE:{Classic:'classic'},DENSITY_NOTE:{Medium:'medium'},WORLD_PACES:{Standard:{note:'standard'}},panels:{'panel-new':{querySelectorAll:()=>[]}},showGameLength(){},showEraNote(){},refreshWorldNote(){},renderStartingResearch(){},renderNationChoices(v){calls.push(['choices',v]);},showStage(n){calls.push(['stage',n]);},openPanel(id){calls.push(['panel',id]);}});
  vm.runInContext(fresh+'\nfreshSetup()',context);
  assert.deepEqual(calls,[['choices',false],['stage',1],['panel','panel-new']]);
  assert.equal(setup.startEra,'ancient'); assert.equal(setup.selectedNationId,null); assert.equal(setup.customStartingTechs,null); assert.equal(setup.placementExplicit,undefined); assert.equal(context.people,null);
  for(const id of ['nation-name','capital-name','banner-motif-setup','nation-search']) assert.equal($(id).value,'');
  assert.match(main,/if \(id === 'panel-new'\) freshSetup\(\); else openPanel\(id\)/);
  assert.match(main,/openPanel\('panel-new'\);showStage\(2\)/); // intentional Homeland Back
  assert.match(ui,/\['new','New Game'\]/); assert.match(ui,/SAVE & NEW GAME',\(\)=>this\.onExitToMenu\(true\)/);
});

test('campaign switching waits for previous saves, protects requested slot, and unlocks on a write failure', async () => {
  let resolve; const prior = new Promise(r=>{resolve=r;}); const calls=[];
  const game={root:{inert:false},s:{campaign:'current'},busy:false,playing:2,playAgain:true,saving:prior,setPlay(n){this.playing=n;},saveRepository:{async saveAutosave(s,opts){calls.push([s,Array.from(opts.protect)]);return {id:'autosave:2'};}}};
  const context=vm.createContext({game}); vm.runInContext(preserve,context);
  const pending=vm.runInContext("preserveActive(['autosave:1'])",context);
  assert.equal(game.switching,true); assert.equal(game.root.inert,true); assert.equal(game.playing,0); assert.equal(calls.length,0); resolve();
  assert.equal((await pending).id,'autosave:2'); assert.deepEqual(calls,[[game.s,['autosave:1']]]);
  game.switching=false; game.root.inert=false; game.saveRepository.saveAutosave=async()=>{throw Error('quota');};
  await assert.rejects(vm.runInContext('preserveActive()',context),/quota/); assert.equal(game.switching,false); assert.equal(game.root.inert,false);
  game.busy=true; await assert.rejects(vm.runInContext('preserveActive()',context),/Finish the current turn/);
});

test('exact slot load preserves outgoing session and passes both protected slots to the loaded checkpoint', async () => {
  // Execute the actual function with a Session dependency stub; no browser or native device is claimed.
  const calls=[], old={root:{inert:false},s:{id:'old'},busy:false,setPlay(){},toast(){},saveRepository:null};
  const repository={async getEnvelope(id){calls.push(['read',id]);return {committedState:{settings:{campaign:'world'},campaignId:'selected'}};},async saveAutosave(s,opts){calls.push(['save',s.id,Array.from(opts.protect)]);return {id:s.id==='old'?'autosave:2':'autosave:3'};}}; old.saveRepository=repository;
  const context=vm.createContext({game:old,loading:false,getSaveRepository:async()=>repository,campaignOf:()=> 'world',CAMPAIGN:'world',Session:{fromEnvelope:env=>({session:{id:env.committedState.campaignId}})},closePanels(){},launch(s,fresh){calls.push(['launch',s.id,fresh]);},chime(){},toast(){},$:()=>({textContent:''})});
  vm.runInContext(preserve+'\n'+load.replace("const { Session } = await import('../sim/session.js');",''),context);
  await vm.runInContext("loadSlot('autosave:1')",context);
  assert.deepEqual(calls,[['read','autosave:1'],['save','old',['autosave:1']],['save','selected',['autosave:1','autosave:2']],['launch','selected',false]]);
  assert.equal(context.loading,false);
});
