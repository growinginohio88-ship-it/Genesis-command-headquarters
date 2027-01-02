import test from 'node:test';
import assert from 'node:assert/strict';
import { Session, previewWorld } from '../honor-of-empires/web/src/sim/session.js';
import { historicalRealms } from '../honor-of-empires/web/src/sim/world.js';
import { WONDERS } from '../honor-of-empires/web/src/data/wonders.js';
import { culturalTargets, wonderHoldings, wondersPossible, reviewAccords, HERITAGE } from '../honor-of-empires/web/src/sim/cultural_victory.js';
import { evaluateVictoryProgress } from '../honor-of-empires/web/src/sim/victory.js';
import { legacyScoreForCiv } from '../honor-of-empires/web/src/sim/legacy_score.js';
const make=era=>{
 const n=historicalRealms(era).find(n=>n.id==='nat_modern_191')||historicalRealms(era).find(n=>!n.otherCentury);
 const settings={seed:41,startEra:era,selectedNationId:n?.id,people:n?.people||'Woodland People',placement:'Realistic',gameLength:'long',difficulty:'Classic',naturalDisasters:false,wondersEnabled:true};
 const p=previewWorld(settings);
 return Session.newGame({settings,people:settings.people,playerName:'Cultural QA',homelandId:p.eligible[0],seed:p.seed,world:p.world});
};

// CEO decision, 2 January 2027: two thirds of every World Wonder the world can have, however each was won.
test('dated Long starts ask for two thirds of the possible Wonders, at every difficulty',()=>{
 for(const era of ['industrial','modern','future']){
  const game=make(era),s=game.state,id=game.playerId;
  const available=WONDERS.filter(w=>s.wonders?.lost?.[w.id]==null);
  const t=culturalTargets(s,id);
  assert.ok(t.wonderGoal>0&&t.wonderGoal<=available.length,era);
  assert.equal(t.wonderGoal,Math.ceil(available.length*2/3));
  assert.ok(t.legacyGain>=2000&&t.legacyGain>=(s.civilizations[id].victoryStart.legacy||0)*.5);
  assert.equal(evaluateVictoryProgress(s,id).achieved,null);
  assert.deepEqual(culturalTargets(Session.fromEnvelope(game.envelope()).session.state,id),t);
  const save=structuredClone(s);save.wonders.built={};
  assert.deepEqual(culturalTargets(save,id),t,'a razed Wonder can be raised again, so the goal does not move');
  for(const scale of [.85,1,1.15,1.3])assert.equal(culturalTargets(s,id,scale).wonderGoal,t.wonderGoal);
 }
});

test('disabled Wonders never grant an empty victory',()=>{
 const s=structuredClone(make('modern').state),id=s.playerCivilizationId;
 assert.equal(culturalTargets(s,id).possible,wondersPossible(s));
 s.settings.wondersEnabled=false;
 assert.equal(culturalTargets(s,id).available,false);
 assert.equal(evaluateVictoryProgress(s,id).paths.find(p=>p.id==='cultural').won,false);
 assert.match(evaluateVictoryProgress(s,id).paths.find(p=>p.id==='cultural').detail,/unavailable/);
});

test('Wonders count by conquest, purchase, vassalage and accord; new Legacy and the era gate remain',()=>{
 const game=make('modern'),s=structuredClone(game.state),id=game.playerId,c=s.civilizations[id],t=culturalTargets(s,id);
 s.wonders.built={};const pool=WONDERS.filter(w=>s.wonders?.lost?.[w.id]==null).slice(0,t.wonderGoal);
 const [a,b]=Object.values(s.civilizations).filter(x=>x.id!==id&&x.alive&&!x.isTribe).map(x=>x.id);
 // one inherited, one built, one in a vassal's land, one pledged by a friend
 pool.forEach((w,i)=>{s.wonders.built[w.id]={owner:i===0?a:i===1?b:id,territoryId:c.capitalId,turn:i%2};});
 const key=x=>[id,x].sort().join('|'),tie=(x,o)=>{s.diplomacy[key(x)]={status:'peace',opinion:0,...s.diplomacy[key(x)],...o};};
 assert.equal(wonderHoldings(s).get(id).total,t.wonderGoal-2);
 tie(a,{status:'alliance',overlord:id});tie(b,{status:'peace',heritage:id});
 assert.deepEqual(wonderHoldings(s).get(id),{own:t.wonderGoal-2,vassals:1,pledged:1,total:t.wonderGoal});
 const path=()=>evaluateVictoryProgress(s,id).paths.find(p=>p.id==='cultural');
 assert.equal(path().won,false,'new Wonders alone are insufficient');
 // A seeded end-state contract witness, not a claim of an autoplay campaign win.
 c.renown=(c.renown||0)+t.legacyGoal-legacyScoreForCiv(s,id).score+1;
 assert.equal(path().won,true);
 tie(b,{status:'war'});assert.equal(path().won,false,'war suspends a Heritage Accord');
 reviewAccords(s,()=>HERITAGE.opinion);assert.equal(s.diplomacy[key(b)].heritage,undefined,'and ends it');
 tie(b,{status:'peace',heritage:id});reviewAccords(s,()=>HERITAGE.keep-1);assert.equal(s.diplomacy[key(b)].heritage,undefined,'lost friendship ends it too');
 tie(b,{heritage:id});assert.equal(path().won,true);
 const v=evaluateVictoryProgress(s,id);
 assert.equal(v.paths.find(p=>p.id==='exodus').won,false,'Legacy grants no space achievements');
 assert.equal(v.paths.find(p=>p.id==='diplomatic').won,false,'Legacy grants no alliances or earned influence');
 c.eraId='ancient';assert.equal(path().won,false,'the era gate remains');
});
