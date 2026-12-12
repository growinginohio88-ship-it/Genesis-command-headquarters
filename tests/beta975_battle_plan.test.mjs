import test from 'node:test';
import assert from 'node:assert/strict';
import { battlePlanOf, battlePlanStrengthMultiplier } from '../honor-of-empires/web/src/sim/effects.js';
const st={research:{c:{known:['chivalry','total_war']}}};
const a={owner:'c',units:{swordsmen:5,horsemen:5},battlePlan:'flank_encircle'};
test('B975-03: exactly one legal plan multiplier, weighted mounted bonus and order precedence',()=>{
  assert.equal(battlePlanStrengthMultiplier(st,a,a.units,{attacking:true}),1.20);
  assert.equal(battlePlanStrengthMultiplier(st,a,a.units,{attacking:false}),0.95);
  const ordered={...a,battleCommand:{plan:'hold_line'}};
  assert.equal(battlePlanOf(st,ordered).id,'hold_line');
  assert.equal(battlePlanStrengthMultiplier(st,ordered,a.units,{attacking:false}),1.20);
  assert.equal(battlePlanStrengthMultiplier(st,ordered,a.units,{attacking:true}),0.90);
  const shock={...a,battlePlan:'shock_assault'};
  assert.equal(battlePlanStrengthMultiplier(st,shock,a.units,{attacking:true,siege:true}),1.40);
  assert.equal(battlePlanStrengthMultiplier({research:{c:{known:[]}}},a,a.units,{attacking:true}),1);
  assert.equal(battlePlanStrengthMultiplier(st,a,a.units,{attacking:true,naval:true}),1);
  assert.equal(battlePlanStrengthMultiplier(st,a,a.units,{attacking:true,air:true}),1);
});
