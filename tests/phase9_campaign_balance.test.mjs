import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ERAS, TECHS } from '../honor-of-empires/web/src/data/rules.js';
import { Session, previewWorld, encodeSession } from '../honor-of-empires/web/src/sim/session.js';
import { decodeStoredSave } from '../honor-of-empires/web/src/sim/save_codec.js';

const turns=Number(process.env.HOE_CAMPAIGN_TURNS||20);
assert.ok(Number.isInteger(turns)&&turns>=20&&turns<=400);
const chosenEra=process.env.HOE_CAMPAIGN_ERA||null;
const activeResearch=process.env.HOE_CAMPAIGN_RESEARCH==='active';
for (const [index,era] of ERAS.entries()) {
  if(chosenEra&&era.id!==chosenEra)continue;
  test('Seeded '+era.id+' campaign: '+turns+' production turns with save/load',async()=>{
    const seed=Number(process.env.HOE_CAMPAIGN_SEED||202612110)+index;
    const settings={difficulty:'Classic',aiDensity:process.env.HOE_CAMPAIGN_DENSITY||'Low',aiMix:'Balanced Mix',naturalDisasters:true,wondersEnabled:true,pace:'Standard',eventsMode:'Standard',startingResources:'Standard',customCapitalName:'',customColorHex:'',customFlagMotif:'',customTraits:[],startEra:era.id,selectedNationId:null,people:'Woodland People',seed};
    const pv=previewWorld(settings);
    assert.ok(pv.eligible.length);
    let s=Session.newGame({settings,people:settings.people,playerName:'Phase 9 campaign '+era.id,homelandId:pv.eligible[0],seed:pv.seed,world:pv.world});
    const initialKnown=s.state.research[s.playerId]?.known?.length||0;
    let exileTurns=0,firstDefeat=null,firstVictory=null,erasSeen=new Set(),maxRevolts=0,maxArmies=0,eraTransitions=[],lastEra=s.state.civilizations[s.playerId].eraId,researchOrders=0;
    for(let turn=1;turn<=turns;turn++){
      // Idle mode measures passive survival. Active mode uses the same queued research orders a player can submit, never grants technology or resources.
      const civ=s.state.civilizations[s.playerId],R=s.state.research[s.playerId];
      if(activeResearch&&civ?.alive&&!R.current){
        const core=TECHS.find(t=>t.era===civ.eraId&&t.breakthrough&&t.advancesTo&&!R.known.includes(t.id));
        if(core){const order=s.order({type:'research',techId:core.id,path:true});assert.equal(order.accepted,true,civ.eraId+' research plan: '+order.reason);researchOrders++;}
        else{const t=TECHS.find(t=>t.era===civ.eraId&&!t.locked&&(!R.known.includes(t.id)||t.repeatable)&&t.requires.every(id=>R.known.includes(id)));if(t&&s.order({type:'research',techId:t.id}).accepted)researchOrders++;}
      }
      const r=await s.endTurn();
      assert.equal(r.advanced,true,era.id+' turn '+turn+': '+(r.reason||'not advanced'));
      const st=s.state;
      assert.equal(st.turn,turn);
      assert.equal(st.meta.lastCommittedTurn,turn);
      assert.equal(Object.keys(st.territories).length,807);
      for(const t of Object.values(st.territories)){
        assert.ok(!t.owner||st.civilizations[t.owner], 'unknown owner '+t.id);
      }
      for(const [id,res] of Object.entries(st.resources||{})){
        for(const [key,v] of Object.entries(res||{})){
          if(typeof v==='number')assert.ok(Number.isFinite(v),id+' nonfinite '+key);
        }
      }
      if(st.civilizations[s.playerId]?.exile)exileTurns++;
      if(!st.civilizations[s.playerId]?.alive&&firstDefeat===null)firstDefeat=turn;
      erasSeen.add(st.calendar.eraId);
      const nowEra=st.civilizations[s.playerId]?.eraId;if(nowEra!==lastEra){eraTransitions.push({turn,from:lastEra,to:nowEra,calendar:st.calendar});lastEra=nowEra;}
      maxRevolts=Math.max(maxRevolts,Object.values(st.territories).filter(t=>t.revolt).length);
      maxArmies=Math.max(maxArmies,Object.keys(st.armies||{}).length);
      if(st.victoryRecord&&!firstVictory)firstVictory={turn,path:st.victoryRecord.pathId,civId:st.victoryRecord.civId};
      if(turn===10||turn%50===0||turn===turns){
        const loaded=Session.fromEnvelope(decodeStoredSave(encodeSession(s).text));
        assert.ok(loaded.session,loaded.error);
        assert.equal(loaded.session.state.turn,turn);
        assert.deepEqual(loaded.session.state.resources,st.resources);
        assert.deepEqual(Object.fromEntries(Object.entries(loaded.session.state.territories).map(([id,t])=>[id,t.owner])),Object.fromEntries(Object.entries(st.territories).map(([id,t])=>[id,t.owner])));
        s=loaded.session;
      }
    }
    console.log('CAMPAIGN '+JSON.stringify({startEra:era.id,initialKnown,seed,density:settings.aiDensity,exileTurns,firstDefeat,mode:activeResearch?'active-research':'idle',researchOrders,eraTransitions,turns:s.state.turn,erasSeen:[...erasSeen],maxRevolts,maxArmies,firstVictory,finalYear:s.state.calendar,remainingNations:Object.values(s.state.civilizations).filter(c=>c.alive&&!c.isTribe).length,playerAlive:s.state.civilizations[s.playerId]?.alive}));
  });
}
