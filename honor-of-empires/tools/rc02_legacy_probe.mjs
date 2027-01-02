import { mkdirSync, writeFileSync } from 'node:fs';
import { Session, previewWorld } from '../web/src/sim/session.js';
import { legacyScoreForCiv } from '../web/src/sim/legacy_score.js';
import { evaluateVictoryProgress } from '../web/src/sim/victory.js';
import { historicalRealms } from '../web/src/sim/world.js';
import { ROSTER } from '../web/src/data/roster.js';
import { WONDERS } from '../web/src/data/wonders.js';
const rows = [];
for (const startEra of ['ancient','industrial','modern','future']) {
 const nations=startEra==='ancient'?ROSTER.filter(n=>n.era==='ancient'):historicalRealms(startEra),nation=nations.find(n=>/United States/.test(n.name))||nations.find(n=>!n.otherCentury);
 const settings={selectedNationId:nation?.id,placement:startEra==='ancient'?'Historical':'Realistic',...(startEra==='ancient'?{nationSize:'Single'}:{}),seed:31,startEra,gameLength:'long',difficulty:'Classic',aiDensity:'Low',people:nation?.people||'Woodland People',wondersEnabled:true,naturalDisasters:false,eventsMode:'Off'};
 const p=previewWorld(settings),game=Session.newGame({settings,people:settings.people,playerName:'RC02 Legacy probe',homelandId:p.eligible[0],seed:p.seed,world:p.world});
 const s=game.state,id=game.playerId,all=Object.values(s.civilizations).filter(c=>c.alive&&!c.isTribe);
 const remaining=WONDERS.filter(w=>!s.wonders?.built?.[w.id]&&s.wonders?.lost?.[w.id]==null).map(w=>w.id);
 const scores=all.map(c=>({name:c.displayName,id:c.id,start:legacyScoreForCiv(s,c.id).score,origin:c.victoryStart?.legacy}));
 rows.push({startEra,player:s.civilizations[id].displayName,remainingWonders:remaining,scores:scores.sort((a,b)=>b.start-a.start).slice(0,5),
 playerScore:legacyScoreForCiv(s,id).score,playerOrigin:s.civilizations[id].victoryStart,
 cultural:evaluateVictoryProgress(s,id).paths.find(p=>p.id==='cultural')});
}
mkdirSync('rc-evidence',{recursive:true});
writeFileSync('rc-evidence/rc02-legacy-openings.json',JSON.stringify(rows,null,2)+'\n');
console.log(JSON.stringify(rows,null,2));
