"""Targeted corrections from Muse's GSI-005 review; research branch only."""
from pathlib import Path
import json,re
def patch_review(raw):
    def replace(old,new):
        nonlocal raw
        if raw.count(old)!=1:raise ValueError("Review anchor: "+repr(old))
        raw=raw.replace(old,new,1)
    m=re.search(rb'^const CHRIST_MARKERS = (.+);$',raw,re.M)
    markers=json.loads(m[1])
    # Parable character's inner speech is not a direct personal utterance.
    assert markers.pop("Luke|16|3",None) is not None
    # Acts 20:35 already contains only the quotation; retain exact span.
    raw=raw[:m.start(1)]+json.dumps(markers,separators=(",",":")).encode()+raw[m.end(1):]
    m=re.search(rb'^const DIRECT_SPEECH_ENTRIES = (.+);$',raw,re.M)
    entries=json.loads(m[1]);old=len(entries)
    entries=[e for e in entries if not(e[:4]==["Revelation",1,8,"God"])]
    assert len(entries)==old-1
    raw=raw[:m.start(1)]+json.dumps(entries,ensure_ascii=False,separators=(",",":")).encode()+raw[m.end(1):]
    replace(b"  window.searchV2 = function (q, mode) {",(Path(__file__).parent/"review_remediation.js").read_bytes()+b"\n  window.searchV2 = function (q, mode) {")
    if b"if (jesusText) speeches.push({ speaker: 'Jesus', text: jesusText, delivery: 'Direct recorded speech' });" in raw:
        replace(b"if (jesusText) speeches.push({ speaker: 'Jesus', text: jesusText, delivery: 'Direct recorded speech' });",b"if (jesusText) speeches.push({ speaker: 'Jesus', text: jesusText, delivery: key==='Acts|20|35'?'Quotation reported by Paul':'Direct recorded speech' });")
    # Crisis safety takes precedence over matching quotation/phrase. All other
    # reviewed routes preserve exact reference and phrase behavior.
    replace(b"    var exact=precisionReference(subject,mode,requestedSpeaker);",b"""    var review=reviewedRoute(q,mode,requestedSpeaker);
    if(review&&review.type==='crisis'){
      var safe=reviewedResults(review,mode,requestedSpeaker);
      renderResults(q,safe,mode,Object.assign(a,{reviewRoute:review}));
      return safe;
    }
    var exact=precisionReference(subject,mode,requestedSpeaker);""")
    replace(b"    var guidance=atbGuidance(correction||(parsed&&mode==='bible')?subject:q,mode,requestedSpeaker);",b"""    if(review){
      var selected=reviewedResults(review,mode,requestedSpeaker);
      renderResults(q,selected,mode,Object.assign(a,{reviewRoute:review}));
      return selected;
    }
    var guidance=atbGuidance(correction||(parsed&&mode==='bible')?subject:q,mode,requestedSpeaker);""")
    # Exact range displays only selected hits, not adjacent context cards.
    # Context remains accessible through reader links; pastoral cards similarly
    # avoid incidental surrounding material until the reader opens them.
    if b"function renderOverview(q,results,mode,analysis){" in raw:
        replace(b"function renderOverview(q,results,mode,analysis){",b"""function renderOverview(q,results,mode,analysis){
 if(analysis&&analysis.reviewRoute)return analysis.reviewRoute.message+(mode==='he'&&!results.length?' No matching indexed direct speech is available; use Ask the Bible to read the whole passage.':'');""")
        replace(b"const chosen=results.slice(0,10),shown=new Set();",b"""const selectedOnly=analysis&&(analysis.reviewRoute||analysis.atbGuidance?.atbType==='reference');
   const chosen=results.slice(0,selectedOnly&&analysis.atbGuidance?.atbType==='reference'?176:10),shown=new Set();""")
        replace(b"(mode==='he'?[hit]:contextRowsFor(hit,2))",b"(mode==='he'||selectedOnly?[hit]:contextRowsFor(hit,2))")
    return raw
