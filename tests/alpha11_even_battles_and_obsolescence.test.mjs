import test from 'node:test';
import assert from 'node:assert/strict';
const R='../honor-of-empires/web/src/';
const {createBattleLab,stepBattleLab,defaultForce,wallsOfAge}=await import(R+'lab/battle_lab_model.js');
const {UNIT_BY_ID,ERAS}=await import(R+'data/rules.js');
const {UNITS}=await import(R+'data/rules.js');
const {unitsStrength,wallHold,wallsOverrun,effectiveWalls,obsoleteRecruitmentTarget}=await import(R+'sim/effects.js');
const {radarEdge}=await import(R+'sim/systems.js');
const {planAttacks}=await import(R+'sim/front_ops.js');

const lab=o=>{const l=createBattleLab(o);for(const a of Object.values(l.state.armies))a.battleControl='delegate';return l;};
/** 1 = the attacker won, 0 = the defender did. */
function battle(o,max=80){
 const l=lab(o);let r;
 for(let i=0;i<max&&!(r=l.state.battleReports.at(-1))?.winnerId;i++)stepBattleLab(l);
 assert.ok(r?.winnerId,'the battle ends with a winner');
 return r.winnerId===l.playerId?1:0;
}

test('at sea both fleets fight with the same strength, whoever sailed in',()=>{
 for(const e of ERAS){
  const l=lab({domain:'naval',era:e.id}),units=defaultForce(e.id,'naval');
  const a=unitsStrength(l.state,l.playerId,units,{naval:true,attacking:true}),d=unitsStrength(l.state,l.playerId,units,{naval:true,attacking:false});
  assert.ok(a>0&&Math.abs(a-d)<1e-9,e.id);
 }
});
test('neither side of an even sea battle always wins',()=>{
 for(const era of ['bronze','renaissance','industrial']){
  const wins=[1,2,3,4,5,6,7,8].map(seed=>battle({domain:'naval',era,seed})).reduce((x,y)=>x+y,0);
  assert.ok(wins>0&&wins<8,`${era}: attacker won ${wins} of 8`);
 }
});
test('radar helps in the air without deciding an even fight',()=>{
 assert.equal(radarEdge({radar:1}),1);
 const edge=radarEdge({radar:1.5});assert.ok(edge>1&&edge<=1.2,`${edge}`);
});
test('walls hold against the weapons of their own age and go obsolete after it',()=>{
 const stone=2,line=6;
 for(const old of [{legionaries:10},{catapult:5},{knights:10}])assert.equal(wallHold(stone,old),1);
 assert.ok(wallHold(stone,{cannon:6,musketeers:6})<1);
 assert.equal(wallHold(stone,{main_battle_tank:8}),0);
 assert.ok(wallHold(line,{main_battle_tank:8})>wallHold(stone,{main_battle_tank:8}));
 const city={walls:stone,wallHp:100};
 assert.equal(effectiveWalls(city),2);assert.equal(effectiveWalls(city,{main_battle_tank:8}),0);
 assert.ok(wallsOverrun(city,{main_battle_tank:8})&&!wallsOverrun(city,{knights:8}));
});
test('a tank among spearmen does not make the walls obsolete for all of them',()=>{
 assert.ok(wallHold(2,{spearmen:200,main_battle_tank:1})>wallHold(2,{main_battle_tank:8}));
});
test('spearmen never beat tanks, however many there are',()=>{
 for(const n of [20,60,200])for(const seed of [1,2,3]){
  assert.equal(battle({domain:'land',era:'modern',seed,attacker:{spearmen:n},defender:{main_battle_tank:4}}),0,`${n} spearmen attacking`);
  assert.equal(battle({domain:'land',era:'modern',seed,attacker:{main_battle_tank:4},defender:{spearmen:n}}),1,`${n} spearmen defending`);
 }
});
test('no nation trains spearmen in the age of tanks',()=>{
 const l=lab({domain:'land',era:'modern'});
 for(const id of ['spearmen','hoplites','knights'])assert.ok(obsoleteRecruitmentTarget(l.state,l.playerId,id),id);
});
test('the siege bench uses walls of its own age',()=>{
 for(const e of ERAS){const l=lab({domain:'siege',era:e.id});assert.equal(l.state.cities[l.target].walls,wallsOfAge(e.id));assert.ok(wallHold(wallsOfAge(e.id),{era:e.index})>.7,e.id);}
});
test('a unit costs its price every year in the same proportion as its peers',()=>{
 for(const id of ['cannon','hover_tank','assault_walker']){const rate=u=>u.upkeep.gold/u.cost.gold,u=UNIT_BY_ID[id],peers=UNITS.filter(x=>x.era===u.era&&!x.naval&&x.upkeep?.gold).map(rate).sort((a,b)=>a-b),usual=peers[peers.length>>1];assert.ok(Math.abs(rate(u)/usual-1)<.15,`${id} ${rate(u)} beside ${usual}`);}
});
test('a front judges an attack on a city by siege strength, as the battle itself does',()=>{
 const guns=Object.values(UNIT_BY_ID).find(u=>u.siege>1&&u.era==='modern'&&!u.naval&&!u.air).id;
 const l=lab({domain:'siege',era:'modern',attacker:{[guns]:6}}),s=l.state,army=Object.values(s.armies).find(a=>a.owner===l.playerId);
 const front={id:'f',owner:l.playerId,enemy:s.territories[l.target].owner,armies:[army.id],stance:'advance'};
 const plan=planAttacks(s,front,[army],{line:[],enemyLine:[l.target],estimate:new Map([[l.target,1]]),threat:new Map()});
 const general=s.greatPeople?.[army.generalId]||null,o={attacking:true,army,general};
 const siege=unitsStrength(s,l.playerId,army.units,{...o,siege:true}),field=unitsStrength(s,l.playerId,army.units,o);
 assert.ok(siege>field*1.05,`${guns} is a siege weapon`);
 assert.ok(Math.abs(plan.total-siege)<1e-6,`${plan.total} should be ${siege}, not ${field}`);
});
