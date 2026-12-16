"""Opt-in ranking experiment, not a change to the production or QA search."""
def patch_rank(raw):
    def replace(old,new):
        nonlocal raw
        if raw.count(old)!=1:raise ValueError("Ranking experiment anchor "+repr(old))
        raw=raw.replace(old,new,1)
    replace(b"    var anchorsByIntent = a.intents.map",b"""    // Restrict this experiment to natural-language personal questions.
    // Exact references, phrases and reviewed routes have already returned.
    var rankTrial=window.ATB_RANK_TRIAL===true && !guidance && !requestedSpeaker &&
      /\\b(?:i|my|me|we|our)\\b/.test(norm(q)) && a.tokens.length>=2;
    var incidental=new Set(['can','cannot','could','would','need','needs','needed','keep','keeps','kept','still','always','really','much','more','very','every','day','things','thing','something','someone','somebody','people','person','going','come','back','again','everything','anything','even','often','long','time','times','way','ways','well','good','better','hard','difficult','want','trying']);
    var coreTokens=a.tokens.filter(t=>!incidental.has(t));
    if(!coreTokens.length)rankTrial=false;
    var anchorsByIntent = a.intents.map""")
    replace(b"      var score = directW * 20 + generic;",b"""      var score = directW * 20 + generic;
      if(rankTrial){
        // Count evidence by distinct query concept rather than raw keyword rarity.
        // Incidental terms cannot dominate a substantive topic match.
        var evidence=0,matched=0,exactCore=0;
        for(var token of coreTokens){
          var exact=words.has(token),family=ATB_FAMILY_MAP.get(token);
          var direct=exact||(family&&family.some(x=>words.has(x)));
          var synonyms=(QUESTION_SYNONYMS[token]||EXTRA_SYNONYMS[token]||[]).map(norm);
          if(direct){matched++;exactCore+=exact?1:0;evidence+=Math.min(5,w.get(token)||1)*2;}
          else if(synonyms.some(x=>x.indexOf(' ')<0&&words.has(x))){matched++;evidence+=2;}
        }
        var coverage=matched/coreTokens.length;
        score=score*.12+evidence*12+coverage*65+exactCore*8+
          Math.min(anchorN,2)*8+Math.min(relatedN+synonymN,3)*2;
      }""")
    return raw
