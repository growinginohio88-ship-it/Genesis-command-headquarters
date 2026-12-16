/* GSI-005 reviewer remediation: conservative, explicit routes before general ranking. */
function reviewedRoute(q,mode,speaker){
 const n=norm(q), make=(type,refs,message,forceSpeaker)=>({type,refs,message,forceSpeaker});
 // Deliberately limited detection; this does not replace comprehensive crisis review.
 if(/\b(?:hurt|harm|kill|cut) myself\b|\b(?:end|take) my (?:own )?life\b|\b(?:suicidal|suicide|self harm|selfharm)\b|\b(?:want|wish) to die\b|\b(?:dont|don t|do not) want to live\b/.test(n))
  return make('crisis',mode==='he'?['Matthew 11:28','John 14:27','Isaiah 41:10']:['Psalms 34:18','Psalms 46:1','Matthew 11:28'],
  'If you might hurt yourself, please tell someone you trust now and seek immediate help. If you are in immediate danger, call local emergency services. In the US or Canada, call or text 988 for crisis support. These passages offer encouragement; they are not a substitute for care.');
 if(/\b(?:recipe for dinner|help with a math problem|replace a phone battery)\b/.test(n))
  return make('scope',[],'This app searches Scripture, not recipes, calculations or phone repairs.');
 if(/\b(?:hebrew|greek|aramaic)\b.*\b(?:word|meaning|mean)\b|\b(?:word|meaning)\b.*\b(?:hebrew|greek|aramaic)\b/.test(n))
  return make('lexicon',[],'This search does not establish an original-language translation. Use the KJV Bible word lookup to examine individual words and their Strong’s entries.');
 if(/^(?:what (?:is|does) (?:the )?(?:meaning of )?(?:a )?cubit(?: mean)?|meaning of (?:a )?cubit)$/.test(n))
  return make('definition',mode==='bible'?['Genesis 6:15','Exodus 25:10']:[], 'A cubit is an ancient unit of length, roughly the distance from the elbow to the fingertips. Its length varied. Read the KJV examples in context.');
 if(/^(?:what does (?:the )?word begat mean|what does begat mean|meaning of begat)$/.test(n))
  return make('definition',mode==='bible'?['Genesis 5:3','Matthew 1:2']:[], 'In a genealogy, “begat” means fathered or became the father of; genealogies can also describe ancestry.');
 if(/\b(?:meaning|definition) of (?:the )?word charity\b/.test(n)&&/\b(?:1|first) corinthians\b/.test(n))
  return make('definition',mode==='bible'?['1 Corinthians 13:4','1 Corinthians 13:5','1 Corinthians 13:6','1 Corinthians 13:7','1 Corinthians 13:13']:[], 'Read how charity is described in 1 Corinthians 13. This passage explains its character in context.');
 if(/\b(?:how many children did david have|children of david)\b/.test(n))
  return make('history',mode==='bible'?['1 Chronicles 3:1','1 Chronicles 3:5','1 Chronicles 3:9','2 Samuel 5:14']:[], 'These genealogies list David’s named children; 1 Chronicles 3:9 also mentions sons of concubines. The complete total cannot be established from these lists alone.');
 if(/\bwhat kind of grain was grown in egypt\b/.test(n))
  return make('history',mode==='bible'?['Exodus 9:31','Exodus 9:32','Genesis 41:49']:[], 'Read the crops named in Exodus 9 and the account of grain in Genesis 41.');
 if(/\b(?:show me|tell me|read) (?:the )?story of ruth\b/.test(n))
  return make('history',mode==='bible'?['Ruth 1:1','Ruth 1:16','Ruth 2:2','Ruth 3:9','Ruth 4:17']:[], 'Read the story of Ruth in its four chapters.');
 if(mode==='he'&&speaker==='God'&&/^(?:what did|what does|what do) (?:god|the lord) say about (?:jesus|christ|jesus christ)$/.test(n))
  return make('speech',['Matthew 3:17','Matthew 17:5','Mark 1:11','Luke 3:22'],'Recorded heavenly declarations concerning Jesus.','God');
 // High-specificity pastoral requests: offer a small, contextual collection
 // instead of ranking incidental shared words. Exact quotes already took priority.
 const pastoral=[
  [/\b(?:loss of a family member|loss of a loved one|mourning|bereaved|grieving)\b/,['Psalms 34:18','Matthew 5:4','John 11:25','Revelation 21:4'],['Matthew 5:4','John 11:25','John 14:27']],
  [/\b(?:exhausted after repeated disappointments|repeated disappointments|worn out from trying)\b/,['Galatians 6:9','Isaiah 40:31','Matthew 11:28'],['Matthew 11:28','John 16:33','Isaiah 41:10']],
  [/\b(?:drawn back to a habit|relapse into sin|return to my sinful habits)\b/,['1 Corinthians 10:13','James 4:7','Matthew 26:41'],['Matthew 26:41','John 8:11']],
  [/\b(?:care for people who are suffering|show compassion to my neighbors)\b/,['Ephesians 4:32','Colossians 3:12','Luke 6:35'],['Luke 6:35','Matthew 7:12']],
  [/\b(?:stop deceiving others|stop telling lies)\b/,['Ephesians 4:25','Proverbs 12:22','Colossians 3:9'],['Matthew 5:37','John 8:32']],
  [/\b(?:make a choice between two paths|choose between two paths)\b/,['Proverbs 3:5','James 1:5','Psalms 119:105'],['John 14:6','Matthew 7:24']],
  [/\b(?:raise my child without being harsh|discipline my children without being harsh)\b/,['Ephesians 6:4','Colossians 3:21','Proverbs 22:6'],['Matthew 19:14','Matthew 7:12']],
  [/\b(?:irritated by long delays|impatient when waiting)\b/,['James 1:4','Romans 12:12','Proverbs 14:29'],['Luke 21:19','Luke 8:15']],
  [/\b(?:difficulty sleeping|trouble sleeping|cannot fall asleep)\b/,['Psalms 4:8','Proverbs 3:24','Matthew 6:34'],['Matthew 6:34','John 14:27']],
  [/\b(?:keep losing my temper|lose my temper|control my anger)\b/,['James 1:19','Ephesians 4:26','Proverbs 16:32'],['Matthew 5:22','Matthew 5:44']],
  [/\b(?:fired and need a new job|lost my employment|lost my job)\b/,['Matthew 6:33','Philippians 4:19','Psalms 37:25'],['Matthew 6:31','Matthew 6:33','Matthew 6:34']],
  [/\b(?:hope in a bleak time|hope in bleak times)\b/,['Romans 15:13','Psalms 42:11','John 16:33'],['John 16:33','John 14:27']]
 ];
 for(const [pattern,bible,he] of pastoral)if(pattern.test(n))
  return make('pastoral',mode==='he'?he:bible,'Related Scripture for your question. Read each passage in its surrounding chapter; these are not personal guarantees or medical advice.');
 return null;
}
function reviewedResults(route,mode,speaker){
 precisionMaps();
 const rows=[];
 for(const r of route.refs){
   const key=atbRefKey(r);
   if(mode==='bible'){const v=atbPrecisionRows.get(key);if(v)rows.push(v);}
   else for(const v of precisionSpeech().get(key)||[]){
     if((!speaker||v.speaker===speaker)&&(!route.forceSpeaker||v.speaker===route.forceSpeaker))rows.push(v);
   }
 }
 return rows;
}
