import test from 'node:test';
import assert from 'node:assert/strict';
import { CULTURES } from '../../honor-of-empires/web/src/data/cultures.js';
import { militaryRankTitle,rankTrackFor } from '../../honor-of-empires/web/src/data/military_ranks.js';
import { rankBadgeSrc,rankDisplay,personRankDisplay,commanderRankFromGp } from '../../honor-of-empires/web/src/ui/rank_badges.js';
import { rankInfo } from '../../honor-of-empires/web/src/sim/military_xp.js';
const eras=['ancient','bronze','iron','medieval','renaissance','industrial','modern','future'];
test('all cultures, eras, domains and tracks have ten ordered distinct grade labels and insignia',()=>{
 for(const culture of CULTURES)for(const eraId of eras)for(const branch of ['army','navy','air'])for(const track of ['troop','officer','commander']){
  const civ={cultureId:culture.id,eraId};const labels=[],art=[];
  for(let n=1;n<=10;n++){const title=militaryRankTitle(track,n,civ,branch),html=rankDisplay(track,n,civ,branch);labels.push(title);art.push(html);assert.ok(html.includes('military-rank-title'));assert.ok(html.includes('data-rank-level="'+n+'"'));assert.ok(html.includes('data-rank-track="'+track+'"'));}
  assert.equal(new Set(labels).size,10,culture.id+' '+eraId+' '+branch+' '+track);assert.equal(new Set(art).size,10);
 }
});
test('a junior officer keeps the officer titles; promotion retains experience',()=>{
 const civ={cultureId:'italic',eraId:'iron'},gp={role:'junior_commander',commanderRank:10,xp:20};
 assert.equal(rankTrackFor(gp),'officer');assert.match(personRankDisplay(gp,civ),/data-rank-track="officer"/);
 const promoted={...gp,role:'general'};assert.equal(commanderRankFromGp(promoted),10);assert.match(personRankDisplay(promoted,civ),/data-rank-track="commander"/);
});
test('every rank has its picture: silver one to five, gold one to five, and nothing of the old plates is left',async()=>{
 const {existsSync,readFileSync,readdirSync}=await import('node:fs');const web=new URL('../../honor-of-empires/web/',import.meta.url);
 for(const track of ['troop','officer','commander'])for(let n=1;n<=10;n++)assert.ok(existsSync(new URL(rankBadgeSrc(track,n),web)),track+' '+n);
 assert.equal(readdirSync(new URL('src/assets/ranks/',web)).length,20);
 assert.equal(rankBadgeSrc('commander',99),rankBadgeSrc('commander',10));assert.equal(rankBadgeSrc('troop',0),rankBadgeSrc('troop',1));
 const code=readFileSync(new URL('src/ui/rank_badges.js',web),'utf8');assert.ok(!/plate\(|RankBadgeSvg|const crest/.test(code));
 assert.deepEqual([0,4,5,9].map(x=>[rankInfo(x).metal,rankInfo(x).count]),[['silver',1],['silver',5],['gold',1],['gold',5]]);
});
test('government gives the most senior commander a fitting title',()=>{
 assert.notEqual(militaryRankTitle('commander',10,{eraId:'modern',government:'theocracy'}),militaryRankTitle('commander',10,{eraId:'modern',government:'republic'}));
});
