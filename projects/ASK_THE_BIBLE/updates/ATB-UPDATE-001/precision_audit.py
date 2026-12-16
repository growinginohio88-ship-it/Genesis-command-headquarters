"""Second-pass precision and full recorded-speech restoration.
Applies only to the verified release source after prior maintenance patches.
"""
from pathlib import Path
import json,re

SPEECH_BLOCKS=[
 ("Matthew",5,3,48),("Matthew",6,1,34),("Matthew",7,1,27),
 ("Matthew",11,28,30),("Matthew",23,3,39),("Matthew",24,5,51),
 ("Matthew",25,1,46),("Mark",13,6,37),("Luke",6,21,38),
 ("Luke",6,40,49),("John",14,1,4),("John",14,10,21),
 ("John",14,24,31),("John",15,1,27),("John",16,1,16),
 ("John",16,20,24),("John",16,26,28),("John",16,32,33),("John",17,2,26)
]
def restore_continuous_speech(raw):
    corpus=re.search(rb'^const FULL_KJV_DATA = (.+);$',raw,re.M)
    markers=re.search(rb'^const CHRIST_MARKERS = (.+);$',raw,re.M)
    data=json.loads(corpus[1]); index=json.loads(markers[1])
    changed=0
    for book,ch,start,end in SPEECH_BLOCKS:
        for vs in range(start,end+1):
            key=f"{book}|{ch}|{vs}"
            # Only extend existing Jesus attribution in reviewed continuous discourse.
            assert key in index,key
            words=data[book][str(ch)][str(vs)]
            if index[key]!=[[0,len(words)]]:
                index[key]=[[0,len(words)]];changed+=1
    assert changed==121,changed
    return raw[:markers.start(1)]+json.dumps(index,separators=(",",":")).encode()+raw[markers.end(1):]

def patch_precision(raw):
    js=(Path(__file__).parent/"precision_audit.js").read_bytes()
    def replace(old,new):
        nonlocal raw
        if raw.count(old)!=1:raise ValueError("Precision anchor changed: "+repr(old))
        raw=raw.replace(old,new,1)
    anchor=b"  window.searchV2 = function (q, mode) {"
    replace(anchor,js+b"\n"+anchor)
    replace(b"    var requestedSpeaker = mode === 'he' ? requestedSpeechSpeaker(q) : null;",
            b"""    var parsed=precisionSubject(q);
    var requestedSpeaker=mode==='he'?(parsed?parsed.speaker:requestedSpeechSpeaker(q)):null;
    var subject=parsed?parsed.subject:q;""")
    replace(b"    var a = removeSpeakerTerms(analyzeQuestion(q), requestedSpeaker);",
            b"""    var a=parsed?analyzeQuestion(subject):removeSpeakerTerms(analyzeQuestion(q),requestedSpeaker);
    var exact=precisionReference(subject,mode,requestedSpeaker);
    if(!exact && subject){precisionMaps();exact=precisionPhrase(subject,mode,requestedSpeaker,idx);}
    if(exact){
      renderResults(q,exact.results,mode,Object.assign(a,{atbGuidance:exact}));
      return exact.results;
    }""")
    # Already parsed subject, so do not remove a speaker name when it is also the topic.
    replace(b"var sayAbout = /\\bsay(s|d)?\\s+about\\b/.test(norm(q));",
            b"var sayAbout = !parsed && /\\bsay(s|d)?\\s+about\\b/.test(norm(q));")
    replace(b"    var pw = phraseWords(q);",b"    var pw = phraseWords(subject);")
    replace(b"    if (mode === 'he' && requestedSpeaker && !a.tokens.length) {",
            b"    if (mode === 'he' && requestedSpeaker && !a.tokens.length && (!parsed || !parsed.subject)) {")
    # Keep both sides of a true inflection but prohibit unrelated common prefixes.
    old=b"if (w.length >= 4 && (w.startsWith(needle) || needle.startsWith(w))) return true;"
    replace(old,b"""if(w.length>=4){
        var short=w.length<needle.length?w:needle,long=w.length<needle.length?needle:w;
        if(long.startsWith(short)&&/^(?:s|es|ed|ing|eth|est|er|ers|ly|ness|ful|fully|ment|ments|less|ous|d|r)$/.test(long.slice(short.length)))return true;
      }""")
    # The arbitrary five-letter stem test was responsible for false names and unrelated concepts.
    replace(b"        if (m >= 5) return true;",b"        /* Shared letters alone do not establish a word family. */")
    anchor=b"   if(g.atbType==='reference'){"
    # The production render function uses this block; the corpus-only test harness does not.
    if anchor in raw:
        replace(anchor,b"""   if(g.atbType==='phrase')return g.known?'Exact phrase found in Scripture. Read the surrounding passage for context.':'That exact phrase was not found. Try fewer words or remove the quotation marks for a related Scripture search.';
"""+anchor)
    return raw
