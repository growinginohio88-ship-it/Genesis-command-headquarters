import test from 'node:test';
import assert from 'node:assert/strict';
import { CULTURES } from '../../honor-of-empires/web/src/data/cultures.js';
import { militaryRankTitle,rankTrackFor } from '../../honor-of-empires/web/src/data/military_ranks.js';
import { rankDisplay,personRankDisplay,commanderRankFromGp } from '../../honor-of-empires/web/src/ui/rank_badges.js';
const eras=['ancient','bronze','iron','medieval','renaissance','industrial','modern','future'];
test('all cultures, eras, domains and tracks have ten ordered distinct grade labels and insignia',()=>{
 for(const culture of CULTURES)for(const eraId of eras)for(const branch of ['army','navy','air'])for(const track of ['troop','officer','commander']){
  const civ={cultureId:culture.id,eraId};const labels=[],art=[];
  for(let n=1;n<=10;n++){const title=militaryRankTitle(track,n,civ,branch),html=rankDisplay(track,n,civ,branch);labels.push(title);art.push(html);assert.ok(html.includes('military-rank-title'));assert.ok(html.includes('data-rank-level="'+n+'"'));assert.ok(html.includes('data-rank-track="'+track+'"'));}
  assert.equal(new Set(labels).size,10,culture.id+' '+eraId+' '+branch+' '+track);assert.equal(new Set(art).size,10);
 }
});
test('a junior officer never displays a senior commander insignia; promotion retains experience',()=>{
 const civ={cultureId:'italic',eraId:'iron'},gp={role:'junior_commander',commanderRank:10,xp:20};
 assert.equal(rankTrackFor(gp),'officer');assert.match(personRankDisplay(gp,civ),/data-rank-track="officer"/);
 const promoted={...gp,role:'general'};assert.equal(commanderRankFromGp(promoted),10);assert.match(personRankDisplay(promoted,civ),/data-rank-track="commander"/);
});
test('art motifs actually differ across cultures, and government affects appropriate senior title',()=>{
 const p=(cultureId,eraId)=>rankDisplay('commander',6,{cultureId,eraId}).replace(/data-rank-culture="[^"]+"/g,'').replace(/data-rank-era="[^"]+"/g,'');
 assert.notEqual(p('italic','iron'),p('aegean','iron'));assert.notEqual(p('italic','iron'),p('italic','medieval'));
 assert.notEqual(militaryRankTitle('commander',10,{eraId:'modern',government:'theocracy'}),militaryRankTitle('commander',10,{eraId:'modern',government:'republic'}));
});

test('naval and air badges retain their cultural identity, not just the metadata',()=>{
 for(const branch of ['navy','air']){
 const svg=(cultureId)=>{const h=rankDisplay('officer',7,{cultureId,eraId:'modern'},branch);return h.slice(h.indexOf('<svg'),h.indexOf('</svg>')+6).replace(/data-rank-culture="[^"]+"/g,'');};
 assert.notEqual(svg('italic'),svg('sinitic'));
 }
});
