import test from 'node:test';
import assert from 'node:assert/strict';
import { Session, previewWorld } from '../honor-of-empires/web/src/sim/session.js';
import { historicalRealms } from '../honor-of-empires/web/src/sim/world.js';
import { WONDERS } from '../honor-of-empires/web/src/data/wonders.js';
import { culturalTargets, culturalWonderSlots } from '../honor-of-empires/web/src/sim/cultural_victory.js';
import { evaluateVictoryProgress } from '../honor-of-empires/web/src/sim/victory.js';
import { legacyScoreForCiv } from '../honor-of-empires/web/src/sim/legacy_score.js';
const make=era=>{
 const n=historicalRealms(era).find(n=>n.id==='nat_modern_191')||historicalRealms(era).find(n=>!n.otherCentury);
 const settings={seed:41,startEra:era,selectedNationId:n?.id,people:n?.people||'Woodland People',placement:'Realistic',gameLength:'long',difficulty:'Classic',naturalDisasters:false,wondersEnabled:true};
 const p=previewWorld(settings);
 return Session.newGame({settings,people:settings.people,playerName:'Cultural QA',homelandId:p.eligible[0],seed:p.seed,world:p.world});
};

test('dated Long starts require only new Wonders that actually remain available, with stable saved targets',()=>{
 for(const era of ['industrial','modern','future']){
  const game=make(era),s=game.state,id=game.playerId;
  const available=WONDERS.filter(w=>!s.wonders?.built?.[w.id]&&s.wonders?.lost?.[w.id]==null);
  const t=culturalTargets(s,id);
  assert.ok(t.wonderGoal>0&&t.wonderGoal<=available.length,era);
  assert.equal(t.wonderGoal,Math.min(8,available.length));
  assert.ok(t.legacyGain>=2000&&t.legacyGain>=(s.civilizations[id].victoryStart.legacy||0)*.5);
  assert.equal(evaluateVictoryProgress(s,id).achieved,null);
  assert.deepEqual(culturalTargets(Session.fromEnvelope(game.envelope()).session.state,id),t);
  const save=structuredClone(s);save.wonders.built={};save.wonders.lost={};
  assert.deepEqual(culturalTargets(save,id),t,'opening targets do not move when old sites change');
  for(const scale of [.85,1,1.15,1.3])assert.ok(culturalTargets(s,id,scale).wonderGoal<=available.length);
 }
});

test('old saves derive available Wonders, and disabled Wonders never grant an empty victory',()=>{
 const s=structuredClone(make('modern').state),id=s.playerCivilizationId;delete s.civilizations[id].victoryStart.wondersAvailable;
 assert.equal(culturalTargets(s,id).wonderGoal,Math.min(8,culturalWonderSlots(s)));
 s.settings.wondersEnabled=false;
 assert.equal(culturalTargets(s,id).available,false);
 assert.equal(evaluateVictoryProgress(s,id).paths.find(p=>p.id==='cultural').won,false);
 assert.match(evaluateVictoryProgress(s,id).paths.find(p=>p.id==='cultural').detail,/unavailable/);
});

test('the recalibrated Long path still needs new Legacy and an uncontested lead; other achievement gates remain',()=>{
 const game=make('modern'),s=structuredClone(game.state),id=game.playerId,c=s.civilizations[id],t=culturalTargets(s,id);
 const remaining=WONDERS.filter(w=>!s.wonders?.built?.[w.id]&&s.wonders?.lost?.[w.id]==null);
 for(const w of remaining.slice(0,t.wonderGoal))s.wonders.built[w.id]={owner:id,territoryId:c.capitalId,turn:1};
 const path=()=>evaluateVictoryProgress(s,id).paths.find(p=>p.id==='cultural');
 assert.equal(path().won,false,'new Wonders alone are insufficient');
 // A seeded end-state contract witness, not a claim of an autoplay campaign win.
 const strongest=Math.max(...Object.keys(s.civilizations).filter(k=>k!==id).map(k=>legacyScoreForCiv(s,k).score));
 c.renown=(c.renown||0)+Math.max(t.legacyGoal,strongest*1.5+1)-legacyScoreForCiv(s,id).score+1;
 assert.equal(path().won,true);
 const rival=Object.values(s.civilizations).find(x=>x.id!==id&&x.alive&&!x.isTribe);
 rival.renown=(rival.renown||0)+legacyScoreForCiv(s,id).score*2;
 assert.equal(path().won,false,'rival superiority remains required');
 const v=evaluateVictoryProgress(s,id);
 assert.equal(v.paths.find(p=>p.id==='exodus').won,false,'Legacy grants no space achievements');
 assert.equal(v.paths.find(p=>p.id==='diplomatic').won,false,'Legacy grants no alliances or earned influence');
 c.eraId='ancient';assert.equal(path().won,false,'the era gate remains');
});
