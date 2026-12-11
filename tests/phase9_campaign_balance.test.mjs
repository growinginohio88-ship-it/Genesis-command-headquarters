import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ERAS } from '../honor-of-empires/web/src/data/rules.js';
import { Session, previewWorld, encodeSession } from '../honor-of-empires/web/src/sim/session.js';
import { decodeStoredSave } from '../honor-of-empires/web/src/sim/save_codec.js';

const turns=20;
for (const [index,era] of ERAS.entries()) {
  test('Seeded '+era.id+' campaign: '+turns+' production turns with save/load',async()=>{
    const seed=202612110+index;
    const settings={difficulty:'Classic',aiDensity:'Low',aiMix:'Balanced Mix',naturalDisasters:true,wondersEnabled:true,pace:'Standard',eventsMode:'Standard',startingResources:'Standard',customCapitalName:'',customColorHex:'',customFlagMotif:'',customTraits:[],startEra:era.id,selectedNationId:null,people:'Woodland People',seed};
    const pv=previewWorld(settings);
    assert.ok(pv.eligible.length);
    let s=Session.newGame({settings,people:settings.people,playerName:'Phase 9 campaign '+era.id,homelandId:pv.eligible[0],seed:pv.seed,world:pv.world});
    for(let turn=1;turn<=turns;turn++){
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
      if(turn===10||turn===turns){
        const loaded=Session.fromEnvelope(decodeStoredSave(encodeSession(s).text));
        assert.ok(loaded.session,loaded.error);
        assert.equal(loaded.session.state.turn,turn);
        assert.deepEqual(loaded.session.state.resources,st.resources);
        assert.deepEqual(Object.fromEntries(Object.entries(loaded.session.state.territories).map(([id,t])=>[id,t.owner])),Object.fromEntries(Object.entries(st.territories).map(([id,t])=>[id,t.owner])));
        s=loaded.session;
      }
    }
    console.log('ERA '+era.id+' seed '+seed+' committed '+s.state.turn+' turns; '+Object.keys(s.state.civilizations).length+' civilizations');
  });
}
