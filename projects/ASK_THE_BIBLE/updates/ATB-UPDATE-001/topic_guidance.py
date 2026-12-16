"""Add offline, curated topic guidance without changing the KJV corpus."""
from pathlib import Path

def patch_guidance(raw):
    js=(Path(__file__).parent/"topic_guidance.js").read_bytes()
    def replace(old,new):
        nonlocal raw
        if raw.count(old)!=1:
            raise ValueError("Unexpected guidance patch anchor: "+repr(old))
        raw=raw.replace(old,new,1)
    anchor=b"  window.searchV2 = function (q, mode) {"
    replace(anchor,js+b"\n"+anchor)
    anchor=b"    var a = removeSpeakerTerms(analyzeQuestion(q), requestedSpeaker);"
    replace(anchor,anchor+b"""
    var guidance = atbGuidance(q,mode,requestedSpeaker);
    if(guidance && !guidance.augment){
      renderResults(q,guidance.results,mode,Object.assign(a,{atbGuidance:guidance}));
      return guidance.results;
    }""")
    anchor=b"    renderResults(q, results, mode, a);"
    replace(anchor,b"""
    if(guidance && guidance.augment){
      var unique = new Set();
      results = guidance.results.concat(results).filter(function(v){
        var k=ref(v)+(mode==='he'?'|'+v.speaker:'');
        if(unique.has(k))return false;unique.add(k);return true;
      });
      a.atbGuidance=guidance;
    }
"""+anchor)
    anchor=b"function renderOverview(q,results,mode,analysis){"
    replace(anchor,anchor+b"""
 if(analysis&&analysis.atbGuidance){
   const g=analysis.atbGuidance;
   if(g.atbType==='reference'){
     if(!g.known)return 'That verse reference was not found. Check the book, chapter and verse numbers.';
     if(!results.length)return 'This verse exists in the Bible, but its words are not attributed to a speaker in the current direct-speech index. Search the same reference in Ask the Bible to read it.';
     return 'Exact verse reference. Read it in context.';
   }
   return 'Related Scripture selected for '+g.topic+'. These passages may address the topic without using your exact words. '+(mode==='he'?'Only indexed words of the selected speaker are included.':'Read the surrounding passage for context.');
 }
""")
    anchor=b"if(!results.length){const e=document.createElement('div');e.className='empty';e.innerHTML='<strong>No matching passages found</strong>Try a shorter wording or a key biblical name or subject.';list.appendChild(e)}"
    replace(anchor,b"""if(!results.length){
      const e=document.createElement('div');e.className='empty';
      const title=document.createElement('strong');title.textContent='No confident match found';e.append(title);
      const message=document.createElement('p');message.textContent=mode==='he'?'Try a different topic, or use Ask the Bible to search the whole KJV.':'Try a shorter wording or choose a general Scripture topic below.';e.append(message);
      const topics=['hope','peace','faith','forgiveness','strength'];
      for(const topic of topics){
        const b=document.createElement('button');b.type='button';b.className='atb-search-suggestion';b.textContent=topic;
        b.addEventListener('click',()=>search(topic,mode));e.appendChild(b);
      }
      list.appendChild(e);
    }""")
    return raw
