import assert from 'node:assert/strict';
import {GameUI,siegeBox} from '../honor-of-empires/web/src/ui/game_ui.js';
import {createBattleLab,stepBattleLab,domainAvailable} from '../honor-of-empires/web/src/lab/battle_lab_model.js';
import {readFileSync} from 'node:fs';
globalThis.document={createElement:()=>({innerHTML:'',addEventListener(){},querySelector(q){if(q==='.deck-drawer')return {hidden:true,closest:()=>({dataset:{}})};if(q==='[data-domain-next]')return {innerHTML:''};return null;}}),body:{classList:{contains:()=>false}}};
globalThis.requestAnimationFrame=()=>{};
assert.equal(domainAvailable('ancient','air'),false);assert.equal(domainAvailable('ancient','orbital'),false);assert.equal(domainAvailable('ancient','trench'),false);
for(const domain of ['land','naval','trench','siege','air','orbital']){
 const lab=createBattleLab({domain,era:domain==='orbital'?'future':'industrial'});let markup='';
 const u=Object.create(GameUI.prototype);Object.assign(u,{s:{state:lab.state,playerId:lab.playerId,pending:[],commitImmediate:fn=>fn(lab.state)},root:{append(el){markup=el.innerHTML}},prefs:{motion:false},setPlay(){},playCue(){},shakeMap(){},toast(){}});
 assert.equal(lab.state.battleLabPrecisionAir,undefined);
 if(lab.key){u.openEngagementModal(lab.key);assert.match(markup,/engagement-modal/);assert.match(markup,/hoe-combat-deck/);assert.match(markup,/ov-map/);assert.match(markup,/data-deck-panel="orders"/);assert.match(markup,/data-engage-advance/);}
 stepBattleLab(lab);assert.equal(lab.state.turn,1);
 if(lab.key){u.openEngagementModal(lab.key);assert.match(markup,/Round 1/);}
 else if(domain==='siege'){markup=siegeBox(lab.state,lab.state.cities[lab.target],lab.state.territories[lab.target]);assert.match(markup,/BESIEGED/);}
 else{u.onSheetClick({target:{closest:()=>({dataset:{a:'domain-report',domain,idx:'0'}})}});assert.match(markup,/deck-domain-report/);assert.match(markup,/COMBAT POWER/);assert.match(markup,domain==='air'?/AIR COMMAND/:/ORBITAL COMMAND/);assert.match(markup,domain==='air'?/AIRSPACE CONTEST/:/ORBITAL SUPREMACY/);assert.match(markup,/deck-sortie-phases/);assert.match(markup,/bc06\/miniatures\//);assert.match(markup,/data-domain-order/);}
 console.log(domain+' PASS: production renderer '+markup.length+' characters');
}
const ui=readFileSync(new URL('../honor-of-empires/web/src/lab/battle_lab_ui.js',import.meta.url),'utf8');assert.match(ui,/GameUI/);assert.doesNotMatch(ui,/createCommandScreen|battle_overhead/);
