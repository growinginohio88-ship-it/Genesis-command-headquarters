/* Research-only browser integration. Existing results and counts are unchanged. */
(function(){
'use strict';
const render=renderResults;
renderResults=function(q,results,mode,analysis){
 const outcome=render.apply(this,arguments);
 const area=document.getElementById('answerArea');
 if(!area)return outcome;
 area.querySelector('#gsi-related')?.remove();
 try{
  const related=GSIHybrid.select(window.GSI_CONFIG,q,mode,results,analysis,GSIKJV);
  if(!related.rows.length)return outcome;
  const section=document.createElement('section');section.id='gsi-related';
  const h=document.createElement('h3');h.textContent='Related Scripture';section.append(h);
  const description=document.createElement('p');description.textContent='Experimental topic suggestions. These passages may relate to your question without using the same words.';section.append(description);
  for(const item of related.rows){
    const v=item.verse,article=document.createElement('article'),button=document.createElement('button');
    button.type='button';button.textContent=ref(v);button.addEventListener('click',()=>searchReader(ref(v)));
    article.append(button);
    if(mode==='he'){const speaker=document.createElement('small');speaker.textContent='Speaker: '+v.speaker;article.append(speaker);}
    const text=document.createElement('p');text.textContent=v.text;article.append(text);
    section.append(article);
  }
  // Keep the first five original matches ahead of optional suggestions.
  const cards=area.querySelectorAll('.verse');
  const anchor=cards[Math.min(cards.length,5)-1]||area.querySelector('.resultshead');
  if(anchor)anchor.after(section);else area.append(section);
 }catch(e){console.warn('GSI experiment skipped:',e.message);}
 return outcome;
};
})();
