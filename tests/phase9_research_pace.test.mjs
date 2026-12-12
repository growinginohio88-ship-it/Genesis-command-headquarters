import test from 'node:test';
import assert from 'node:assert/strict';
import {researchPointsPerTurn} from '../honor-of-empires/web/src/sim/research_pace.js';

test('world pace modifies actual research equally for the player and AI, with no artificial difficulty bonus',()=>{
 const state={settings:{pace:'Standard'},civilizations:{p:{eraId:'iron',alive:true,isPlayer:true},a:{eraId:'iron',alive:true}}};
 const realm={pop:100,research:5};
 const standard=researchPointsPerTurn(state,'p',realm,2);
 assert.equal(researchPointsPerTurn(state,'a',realm,2),standard);
 for(const [pace,mult] of [['Quick',1.6],['Slow',0.45]]){
  state.settings.pace=pace;
  assert.ok(Math.abs(researchPointsPerTurn(state,'p',realm,2)-standard*mult)<1e-9);
  assert.equal(researchPointsPerTurn(state,'a',realm,2),researchPointsPerTurn(state,'p',realm,2));
 }
});
