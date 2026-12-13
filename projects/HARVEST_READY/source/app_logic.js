// Harvest Ready — app logic (mirrors the script in assets/index.html)
(function(){
"use strict";
var $=function(id){return document.getElementById(id)};
function clamp(x,lo,hi){return Math.max(lo,Math.min(hi,x))}
function esc(s){return String(s==null?"":s).replace(/[&<>"']/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]})}
function announce(msg){$("liveRegion").textContent=msg}
var toastTimer=null;
function toast(msg){
  var t=$("toast");t.textContent=msg;t.classList.add("show");announce(msg);
  clearTimeout(toastTimer);toastTimer=setTimeout(function(){t.classList.remove("show")},2600);
}

var LOUPE_LABEL={unknown:"not checked",clear:"mostly clear",cloudy:"mostly cloudy",mix:"cloudy + some amber",amber:"mostly amber"};
var PHOTO_STEPS=[
 {key:"bud",title:"Bud close-up",guide:"Fill the frame with one bud",
  instruction:"One bud, filling the frame. Tap to focus.",
  example:"samples/sample_4.jpg",exampleText:"Aim for this: one bud, sharp, filling the frame. Pistils are the most phone-friendly ripeness signal.",
  previewAlt:"Your bud close-up photo"},
 {key:"plant",title:"Whole plant",guide:"Whole plant in frame",
  instruction:"Whole plant, leaves included.",
  example:"samples/sample_3.jpg",exampleText:"Show the canopy and fan leaves — yellowing/fade near the end is a supporting signal, never the decider.",
  previewAlt:"Your whole plant photo"},
 {key:"trich",title:"Trichomes (close-up)",guide:"Fill the circle with frost",round:true,
  instruction:"Closest you can get to the frost.",
  example:"samples/sample_1.webp",exampleText:"Reference macro. Your phone won't resolve heads like this — that's normal, and why we cap photo-only verdicts.",
  previewAlt:"Your trichome close-up photo"}
];

function freshState(){return{photos:{bud:null,plant:null,trich:null},skipped:{bud:false,plant:false,trich:false},photoIndex:0,week:null,pistilVal:null,pistilLabel:null,loupe:null,lastResult:null,saved:false}}
var state=freshState();
var journal=[],journalReturn="screen-home";
var AGE_KEY="hr_age_confirmed_v1",JOURNAL_KEY="hr_journal_v2",OLD_JOURNAL_KEY="hr_journal_v1",DRAFT_KEY="hr_draft_v2";
var JOURNAL_CAP=30;

/* ---------- storage ---------- */
function storeGet(k){try{return localStorage.getItem(k)}catch(e){return null}}
function storeSet(k,v){try{localStorage.setItem(k,v);return true}catch(e){return false}}
function storeDel(k){try{localStorage.removeItem(k)}catch(e){}}

function loadJournal(){
  var raw=storeGet(JOURNAL_KEY)||storeGet(OLD_JOURNAL_KEY);
  if(!raw)return;
  try{
    var arr=JSON.parse(raw);if(!Array.isArray(arr))return;
    journal=arr.filter(function(e){return e&&e.verdict&&e.when}).map(function(e){
      return{verdict:String(e.verdict),verdictKey:e.verdictKey||"",name:e.name||"",week:e.week,pistilLabel:e.pistilLabel||"—",loupe:e.loupe||"unknown",
        photoCount:e.photoCount||0,thumbs:Array.isArray(e.thumbs)?e.thumbs.filter(function(t){return typeof t==="string"&&t.indexOf("data:")===0}):[],
        when:new Date(e.when)};
    }).filter(function(e){return !isNaN(e.when)});
  }catch(err){journal=[]}
}
function saveJournal(){
  var entries=journal.slice(0,JOURNAL_CAP);
  if(storeSet(JOURNAL_KEY,JSON.stringify(entries)))return true;
  entries.forEach(function(en){en.thumbs=[]});
  return storeSet(JOURNAL_KEY,JSON.stringify(entries));
}
loadJournal();

/* ---------- draft ---------- */
var draftTimer=null;
function saveDraft(){
  clearTimeout(draftTimer);
  draftTimer=setTimeout(function(){
    var has=state.week!==null||state.pistilVal!==null||state.loupe!==null||
      PHOTO_STEPS.some(function(s){return state.photos[s.key]||state.skipped[s.key]});
    if(!has||state.saved){storeDel(DRAFT_KEY);return}
    storeSet(DRAFT_KEY,JSON.stringify({photoIndex:state.photoIndex,week:state.week,pistilVal:state.pistilVal,
      pistilLabel:state.pistilLabel,loupe:state.loupe,skipped:state.skipped,photos:state.photos,savedAt:Date.now()}));
  },250);
}
function loadDraft(){
  var raw=storeGet(DRAFT_KEY);if(!raw)return null;
  try{var d=JSON.parse(raw);return d&&typeof d==="object"?d:null}catch(e){return null}
}
function refreshLastCheck(){
  var el=$("lastCheck");
  if(!journal.length){el.classList.remove("show");el.innerHTML="";return}
  var e=journal[0];
  var img=e.thumbs&&e.thumbs.length?'<img src="'+e.thumbs[0]+'" alt="" />':'<span class="lc-noimg" aria-hidden="true">◆</span>';
  el.innerHTML=img+"<span><b>Last check: "+esc(e.verdict)+"</b><span>"+
    (e.name?esc(e.name)+" · ":"")+"Week "+esc(e.week)+" · "+esc(fmtDate(e.when))+" — tap for My checks</span></span>";
  el.classList.add("show");
}
function refreshResume(){
  refreshLastCheck();
  var d=loadDraft();
  $("resumeBox").classList.toggle("show",!!d);
  if(d){
    var n=PHOTO_STEPS.filter(function(s){return d.photos&&d.photos[s.key]}).length;
    $("resumeText").textContent="You have a check in progress ("+n+" of 3 photos). Pick up where you left off?";
  }
}

/* ---------- navigation ---------- */
var SCREENS=["screen-age","screen-exit","screen-home","screen-photo","screen-camera","screen-q1","screen-q2","screen-q3","screen-results","screen-journal","screen-ref"];
var HEADINGS={"screen-age":"ageTitle","screen-exit":"exitTitle","screen-home":"homeTitle","screen-photo":"photoTitle","screen-camera":"cameraTitle","screen-q1":"q1Title","screen-q2":"q2Title","screen-q3":"q3Title","screen-results":"verdictBadge","screen-journal":"journalTitle","screen-ref":"refTitle"};
function show(id,focus){
  SCREENS.forEach(function(s){$(s).classList.toggle("active",s===id)});
  window.scrollTo(0,0);
  if(focus!==false){var h=$(HEADINGS[id]);if(h)h.focus({preventScroll:true})}
  if(id==="screen-home")refreshResume();
}

/* ---------- age gate ---------- */
if(storeGet(AGE_KEY)==="yes")show("screen-home",false);
$("btnAgeYes").addEventListener("click",function(){storeSet(AGE_KEY,"yes");show("screen-home")});
$("btnAgeNo").addEventListener("click",function(){show("screen-exit")});
$("btnAgeMistake").addEventListener("click",function(){show("screen-age")});

/* ---------- modals ---------- */
var lastFocus=null;
function openModal(id){
  lastFocus=document.activeElement;
  $(id).classList.add("show");
  var btn=$(id).querySelector("button");if(btn)btn.focus();
}
function closeModal(id){
  $(id).classList.remove("show");
  if(lastFocus&&lastFocus.focus)lastFocus.focus();
}
["btnDisclaimerAge","btnDisclaimerHome","btnDisclaimerResults"].forEach(function(id){
  $(id).addEventListener("click",function(){openModal("disclaimerModal")});
});
$("btnDisclaimerClose").addEventListener("click",function(){closeModal("disclaimerModal")});
$("btnConfirmNo").addEventListener("click",function(){closeModal("confirmModal")});
document.addEventListener("keydown",function(e){
  ["disclaimerModal","confirmModal"].forEach(function(id){
    var m=$(id);if(!m.classList.contains("show"))return;
    if(e.key==="Escape")closeModal(id);
    if(e.key==="Tab"){
      var f=m.querySelectorAll("button");
      var first=f[0],last=f[f.length-1];
      if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}
      else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}
    }
  });
});
["disclaimerModal","confirmModal"].forEach(function(id){
  $(id).addEventListener("click",function(e){if(e.target===this)closeModal(id)});
});

/* ---------- home ---------- */
function startCheck(){
  state=freshState();storeDel(DRAFT_KEY);
  syncPills();updateResultsBtn();showPhotoStep(0);
}
$("btnStart").addEventListener("click",startCheck);
$("btnJournalStart").addEventListener("click",startCheck);
$("btnMyChecks").addEventListener("click",function(){journalReturn="screen-home";renderJournal();show("screen-journal")});
$("lastCheck").addEventListener("click",function(){journalReturn="screen-home";renderJournal();show("screen-journal")});
$("btnMyChecks2").addEventListener("click",function(){journalReturn="screen-results";renderJournal();show("screen-journal")});
$("btnJournalBack").addEventListener("click",function(){show(journalReturn)});
$("btnRefOpen").addEventListener("click",function(){show("screen-ref")});
$("btnRefBack").addEventListener("click",function(){show("screen-home")});
$("btnRefStart").addEventListener("click",function(){resetState();showPhotoStep(0)});
$("btnDiscardDraft").addEventListener("click",function(){storeDel(DRAFT_KEY);refreshResume();toast("Draft discarded")});
$("btnResume").addEventListener("click",function(){
  var d=loadDraft();if(!d){refreshResume();return}
  state=freshState();
  state.photoIndex=clamp(d.photoIndex||0,0,2);state.week=d.week;state.pistilVal=d.pistilVal;
  state.pistilLabel=d.pistilLabel;state.loupe=d.loupe;state.skipped=d.skipped||state.skipped;
  state.photos=d.photos||state.photos;
  syncPills();updateResultsBtn();
  if(state.week!==null&&state.pistilVal!==null&&state.loupe!==null)show("screen-q3");
  else showPhotoStep(state.photoIndex);
});

/* ---------- photo steps ---------- */
function currentStep(){return PHOTO_STEPS[state.photoIndex]}
function photoCount(){return PHOTO_STEPS.filter(function(s){return !!state.photos[s.key]}).length}
function showPhotoStep(i){
  state.photoIndex=i;
  var step=currentStep();
  $("photoProgress").textContent="Photo "+(i+1)+" of 3"+(state.skipped[step.key]&&!state.photos[step.key]?" · skipped":"");
  for(var s=1;s<=3;s++)$("pseg"+s).className=s<=i+1?"on":"";
  $("photoTitle").textContent=step.title;
  $("photoHeroTitle").textContent=step.title;
  $("photoNum").textContent=(i+1)+" / 3";
  $("photoInstruction").textContent=step.instruction;
  $("photoPreview").alt=step.previewAlt;
  $("exampleImg").src=step.example;$("exampleImg").alt="";
  $("exampleText").textContent=step.exampleText;
  $("photoAlert").classList.remove("show");
  var rec=state.photos[step.key];
  if(rec){
    $("photoPreview").src=rec.thumb;
    $("photoPreviewWrap").classList.add("show");
    var dots=rec.quality==="good"?"●●●":rec.quality==="fair"?"●●○":"●○○";
    $("photoRead").innerHTML='<span class="quality-dots" aria-hidden="true">'+dots+'</span> <strong>Photo estimate:</strong> '+esc(rec.identified)+qualityNote(rec);
    $("photoRead").classList.add("show");
    $("exampleRow").style.display="none";
    $("photoActions").hidden=true;$("photoNext").hidden=false;
  }else{
    $("photoPreviewWrap").classList.remove("show");
    $("photoPreview").removeAttribute("src");
    $("photoRead").classList.remove("show");$("photoRead").textContent="";
    $("exampleRow").style.display="block";
    $("photoActions").hidden=false;$("photoNext").hidden=true;
  }
  show("screen-photo");saveDraft();
}
function qualityNote(rec){
  if(rec.identified.indexOf("couldn't")===0)return " It won't move your verdict.";
  var why=rec.qReasons&&rec.qReasons.length?" ("+esc(rec.qReasons.join(", "))+")":"";
  if(rec.quality==="poor")return " <strong>Weak read</strong>"+why+" — it counts for very little. Retake closer, sharper, in white light.";
  if(rec.quality==="fair")return " Fair quality"+why+" — a closer, sharper white-light shot would read better.";
  if(rec.cast)return " Warm colour cast detected (grow light?) — treat this read with caution.";
  return "";
}
function advancePhoto(){
  if(state.photoIndex<2)showPhotoStep(state.photoIndex+1);
  else{show("screen-q1");saveDraft()}
}
$("btnPhotoNext").addEventListener("click",advancePhoto);
$("btnSkipPhoto").addEventListener("click",function(){
  var key=currentStep().key;state.photos[key]=null;state.skipped[key]=true;advancePhoto();
});
$("btnRemovePhoto").addEventListener("click",function(){
  var key=currentStep().key;state.photos[key]=null;state.skipped[key]=true;advancePhoto();
});
$("btnRetake").addEventListener("click",function(){
  /* keep existing photo until a replacement succeeds */
  $("photoActions").hidden=false;$("photoNext").hidden=true;
  announce("Choose a replacement photo, or press Back to keep the current one");
});
$("btnPhotoBack").addEventListener("click",function(){
  if(state.photoIndex>0)showPhotoStep(state.photoIndex-1);else show("screen-home");
});
$("btnQ1Back").addEventListener("click",function(){showPhotoStep(2)});
$("btnQ2Back").addEventListener("click",function(){show("screen-q1")});
$("btnQ3Back").addEventListener("click",function(){show("screen-q2")});

/* ---------- camera (in-app) ---------- */
var camStream=null,camTrack=null,torchOn=false;
function stopCamera(){
  if(camStream){camStream.getTracks().forEach(function(t){t.stop()});camStream=null;camTrack=null}
  $("camVideo").srcObject=null;torchOn=false;
  $("btnTorch").setAttribute("aria-pressed","false");
}
function camError(msg){
  var a=$("camAlert");a.textContent=msg;a.classList.add("show");
  $("btnCapture").disabled=true;
}
function openCamera(){
  var step=currentStep();
  $("camGuide").className="guide"+(step.round?" round":"");
  $("camGuideLabel").textContent=step.guide+" · white light";
  $("camStepTitle").textContent=step.title;
  $("camAlert").classList.remove("show");
  $("btnCapture").disabled=false;
  show("screen-camera");
  if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia){
    camError("In-app camera isn't available here. Use the phone camera app or gallery below.");
    return;
  }
  navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:"environment"},width:{ideal:1920},height:{ideal:1440}}})
  .then(function(stream){
    camStream=stream;camTrack=stream.getVideoTracks()[0];
    $("camVideo").srcObject=stream;
    setupCamControls();
  })
  .catch(function(err){
    camError(err&&err.name==="NotAllowedError"
      ?"Camera permission was denied. Allow camera access, or use the gallery / phone camera app below."
      :"Couldn't open the camera here. Use the gallery or phone camera app below.");
  });
}
function setupCamControls(){
  var caps={};try{caps=camTrack.getCapabilities?camTrack.getCapabilities():{}}catch(e){}
  $("btnTorch").hidden=!caps.torch;
  if(caps.zoom){
    var z=$("zoomRange");
    z.min=caps.zoom.min;z.max=Math.min(caps.zoom.max,8);z.step=caps.zoom.step||0.1;z.value=1;
    $("zoomVal").textContent="1×";$("zoomRow").classList.add("show");
  }else $("zoomRow").classList.remove("show");
}
$("zoomRange").addEventListener("input",function(){
  $("zoomVal").textContent=Number(this.value).toFixed(1).replace(/\.0$/,"")+"×";
  if(camTrack&&camTrack.applyConstraints)camTrack.applyConstraints({advanced:[{zoom:Number(this.value)}]}).catch(function(){});
});
$("btnTorch").addEventListener("click",function(){
  if(!camTrack||!camTrack.applyConstraints)return;
  torchOn=!torchOn;
  var btn=this;
  camTrack.applyConstraints({advanced:[{torch:torchOn}]})
    .then(function(){btn.setAttribute("aria-pressed",String(torchOn))})
    .catch(function(){torchOn=false;btn.hidden=true});
});
document.querySelector(".viewfinder").addEventListener("click",function(e){
  var rect=this.getBoundingClientRect(),ring=$("focusRing");
  ring.style.left=(e.clientX-rect.left)+"px";ring.style.top=(e.clientY-rect.top)+"px";
  ring.classList.add("show");setTimeout(function(){ring.classList.remove("show")},700);
  if(camTrack&&camTrack.applyConstraints){
    var caps={};try{caps=camTrack.getCapabilities?camTrack.getCapabilities():{}}catch(err){}
    if(caps.focusMode&&caps.focusMode.indexOf("single-shot")>=0)
      camTrack.applyConstraints({advanced:[{focusMode:"single-shot"}]}).catch(function(){});
  }
});
$("btnCapture").addEventListener("click",function(){
  if(navigator.vibrate)navigator.vibrate(20);
  var v=$("camVideo");
  if(!camStream||!v.videoWidth){camError("Camera is still starting — give it a second, then tap again.");return}
  $("btnCapture").disabled=true;announce("Reading photo");
  var scale=Math.min(1,1600/Math.max(v.videoWidth,v.videoHeight));
  var c=document.createElement("canvas");
  c.width=Math.round(v.videoWidth*scale);c.height=Math.round(v.videoHeight*scale);
  c.getContext("2d").drawImage(v,0,0,c.width,c.height);
  stopCamera();
  c.toBlob(function(blob){
    if(blob)loadPhotoFile(new File([blob],"harvest-ready.jpg",{type:"image/jpeg"}));
    else{showPhotoStep(state.photoIndex);photoError("That capture didn't save. Try again or choose from gallery.")}
  },"image/jpeg",0.92);
});

$("btnCamX").addEventListener("click",function(){stopCamera();showPhotoStep(state.photoIndex)});
$("btnCamGallery").addEventListener("click",function(){stopCamera();showPhotoStep(state.photoIndex);$("fileGallery").click()});
$("btnCamNative").addEventListener("click",function(){stopCamera();showPhotoStep(state.photoIndex);$("fileCamera").click()});
document.addEventListener("visibilitychange",function(){if(document.hidden)stopCamera()});

$("btnTakePhoto").addEventListener("click",function(){
  if(navigator.mediaDevices&&navigator.mediaDevices.getUserMedia)openCamera();
  else $("fileCamera").click();
});
$("btnGallery").addEventListener("click",function(){$("fileGallery").click()});
$("fileCamera").addEventListener("change",function(){if(this.files[0])loadPhotoFile(this.files[0]);this.value=""});
$("fileGallery").addEventListener("change",function(){if(this.files[0])loadPhotoFile(this.files[0]);this.value=""});

function photoError(msg){
  var a=$("photoAlert");a.textContent=msg;a.classList.add("show");announce(msg);
}
var loadToken=0;
function loadPhotoFile(file){
  var stepKey=currentStep().key,token=++loadToken;
  $("processing").hidden=false;
  if(!file||!file.type||file.type.indexOf("image/")!==0){
    $("processing").hidden=true;
    showPhotoStep(state.photoIndex);photoError("That file isn't a photo. Choose an image from your gallery.");return;
  }
  var url=URL.createObjectURL(file),img=new Image();
  img.onload=function(){
    $("processing").hidden=true;
    URL.revokeObjectURL(url);
    if(token!==loadToken)return;
    try{
      var rec=analyse(img,stepKey);
      state.photos[stepKey]=rec;state.skipped[stepKey]=false;
      state.photoIndex=PHOTO_STEPS.findIndex(function(s){return s.key===stepKey});
      showPhotoStep(state.photoIndex);
      announce("Photo read: "+rec.identified);
    }catch(e){
      showPhotoStep(state.photoIndex);
      photoError("Couldn't read that photo. Try a different one, in white light.");
    }
  };
  img.onerror=function(){
    $("processing").hidden=true;
    URL.revokeObjectURL(url);
    if(token!==loadToken)return;
    showPhotoStep(state.photoIndex);
    photoError("Couldn't open that photo — it may be corrupt or an unsupported format.");
  };
  img.src=url;
}

/* ---------- photo analysis ----------
   Centre-crop square, 2D grid sampling, counted-share + cast + blur gates.
   Colour buckets are a rough estimate only — guardrails in compute() decide
   how much any photo is allowed to move the verdict. */
function rgbToHsv(r,g,b){
  r/=255;g/=255;b/=255;
  var mx=Math.max(r,g,b),mn=Math.min(r,g,b),d=mx-mn,h=0;
  if(d){if(mx===r)h=((g-b)/d)%6;else if(mx===g)h=(b-r)/d+2;else h=(r-g)/d+4;h*=60;if(h<0)h+=360}
  return{h:h,s:mx?d/mx:0,v:mx};
}
function analyse(img,type){
  var S=192,c=$("workCanvas");c.width=S;c.height=S;
  var ctx=c.getContext("2d",{willReadFrequently:true});
  var side=Math.min(img.naturalWidth||img.width,img.naturalHeight||img.height);
  var sx=((img.naturalWidth||img.width)-side)/2,sy=((img.naturalHeight||img.height)-side)/2;
  ctx.drawImage(img,sx,sy,side,side,0,0,S,S);
  var data=ctx.getImageData(0,0,S,S).data;
  var n=0,orange=0,green=0,fade=0,white=0,dark=0,bright=0,sumR=0,sumG=0,sumB=0;
  var gray=new Float32Array(S*S);
  for(var y=0;y<S;y++)for(var x=0;x<S;x++){
    var i=(y*S+x)*4;
    gray[y*S+x]=0.299*data[i]+0.587*data[i+1]+0.114*data[i+2];
  }
  for(var yy=0;yy<S;yy+=3)for(var xx=0;xx<S;xx+=3){
    var j=(yy*S+xx)*4,p=rgbToHsv(data[j],data[j+1],data[j+2]);
    n++;bright+=p.v;sumR+=data[j];sumG+=data[j+1];sumB+=data[j+2];
    if(p.v<0.10&&p.s<0.5){dark++;continue}
    if(p.h>=10&&p.h<=44&&p.s>0.26&&p.v>0.13)orange++;
    else if(p.h>44&&p.h<=62&&p.s>0.28)fade++;
    else if(p.h>62&&p.h<=168&&p.s>0.16)green++;
    else if(p.s<0.24&&p.v>0.58)white++;
  }
  /* blur: Laplacian variance on a coarse grid */
  var lapMean=0,lapN=0,laps=[];
  for(var by=4;by<S-4;by+=4)for(var bx=4;bx<S-4;bx+=4){
    var idx=by*S+bx;
    var lap=gray[idx-1]+gray[idx+1]+gray[idx-S]+gray[idx+S]-4*gray[idx];
    laps.push(lap);lapMean+=lap;lapN++;
  }
  lapMean/=Math.max(1,lapN);
  var lapVar=0;laps.forEach(function(l){lapVar+=(l-lapMean)*(l-lapMean)});
  lapVar/=Math.max(1,lapN);

  var counted=orange+green+fade+white;
  var countedShare=n?counted/n:0;
  var coverage=n?1-dark/n:0,meanBright=n?bright/n:0;
  var meanR=sumR/n,meanB=sumB/n;
  var warmCast=meanB>0&&meanR/meanB>1.45&&meanBright>0.25;
  var quality="good",qReasons=[];
  if(meanBright<0.16||coverage<0.45)qReasons.push("too dark");
  if(lapVar<18)qReasons.push("blurry");
  else if(lapVar<60)qReasons.push("a bit soft");
  if(countedShare<0.35)qReasons.push("mostly background or unrecognised colour");
  else if(countedShare<0.55)qReasons.push("lots of background");
  if(warmCast)qReasons.push("warm colour cast — grow light?");
  if(meanBright>0.92)qReasons.push("overexposed");
  if(countedShare<0.35||coverage<0.45||meanBright<0.16||lapVar<18)quality="poor";
  else if(countedShare<0.55||coverage<0.68||meanBright<0.24||meanBright>0.92||lapVar<60||warmCast)quality="fair";

  /* thumbnail (also the stored preview / journal / draft image) */
  var tc=document.createElement("canvas");
  var ts=Math.min(1,480/Math.max(img.naturalWidth||img.width,img.naturalHeight||img.height));
  tc.width=Math.max(1,Math.round((img.naturalWidth||img.width)*ts));
  tc.height=Math.max(1,Math.round((img.naturalHeight||img.height)*ts));
  tc.getContext("2d").drawImage(img,0,0,tc.width,tc.height);
  var thumb=tc.toDataURL("image/jpeg",0.72);

  var rec={quality:quality,cast:warmCast,thumb:thumb,pistilEst:null,fadeEst:null,trichScore:null,amberRatio:null,identified:"",countedShare:countedShare,darkShare:n?dark/n:0,qReasons:qReasons};
  var readable=quality!=="poor";
  if(type==="bud"){
    var pd=orange+white;
    if(readable&&pd>=n*0.04){
      rec.pistilEst=Math.round(orange/pd*100);
      rec.identified=rec.pistilEst>=70?"pistils look mostly browned — ripe-leaning":
        rec.pistilEst>=40?"pistils look about half turned — ripening":
        "pistils look mostly white — young-leaning";
    }else rec.identified="couldn't read the pistils from this shot — closer, sharper, white light helps";
  }else if(type==="plant"){
    var fd=fade+green+orange;
    if(readable&&fd>=n*0.08){
      rec.fadeEst=Math.round(clamp((fade+orange*0.4)/fd*100,0,100));
      rec.identified=rec.fadeEst>=55?"strong fade across the canopy — finishing-leaning":
        rec.fadeEst>=28?"some yellowing/fade showing — late-flower-leaning":
        "canopy still mostly green — still building-leaning";
    }else rec.identified="couldn't read canopy fade from this shot";
  }else{
    var td=orange+white;
    /* trichome colour is the easiest read to fool (stalks, background, warm
       cast all read "amber"), so it faces the strictest gate in the app */
    var trichReadable=quality==="good"&&countedShare>=0.55&&!warmCast&&(n?dark/n:1)<0.35;
    if(trichReadable&&td>=n*0.04){
      rec.amberRatio=orange/td;
      rec.trichScore=Math.round(clamp(20+rec.amberRatio*75,20,95));
      rec.identified=rec.amberRatio>=0.5?"amber-leaning colour in the frost — late-leaning (photo colour only)":
        rec.amberRatio>=0.18?"some amber-leaning colour — window-leaning (photo colour only)":
        "mostly pale/cloudy colour — not amber-leaning yet (photo colour only)";
    }else rec.identified="couldn't read trichome colour from this shot — magnification and white light help; a loupe decides";
  }
  return rec;
}

/* ---------- questions ---------- */
var WEEK_OPTS=[5,6,7,8,9,10,11,12];
var PISTIL_OPTS=[{v:10,label:"Mostly white",bar:"linear-gradient(90deg,#b45309 10%,#f4f1e6 11%)"},{v:50,label:"About half",bar:"linear-gradient(90deg,#b45309 50%,#f4f1e6 51%)"},{v:75,label:"Mostly brown",bar:"linear-gradient(90deg,#b45309 75%,#f4f1e6 76%)"},{v:95,label:"Almost all brown",bar:"linear-gradient(90deg,#b45309 95%,#f4f1e6 96%)"}];
var LOUPE_OPTS=[{v:"clear",label:"Mostly clear",dot:"#cfe3ea"},{v:"cloudy",label:"Mostly cloudy",dot:"#f4f1e6"},{v:"mix",label:"Cloudy + some amber",dot:"linear-gradient(135deg,#f4f1e6 55%,#e0a32e 56%)"},{v:"amber",label:"Mostly amber",dot:"#c97b1e"},{v:"unknown",label:"Not checked",dot:"transparent"}];
function buildPills(elId,name,opts){
  var el=$(elId);el.innerHTML="";
  opts.forEach(function(o){
    var lab=document.createElement("label");
    var input=document.createElement("input");
    input.type="radio";input.name=name;input.value=o.v;
    var span=document.createElement("span");
    if(o.dot){var d=document.createElement("i");d.className="loupe-dot";d.style.background=o.dot;d.setAttribute("aria-hidden","true");span.appendChild(d)}
    if(o.bar){var b=document.createElement("i");b.className="pistil-bar";b.style.background=o.bar;b.setAttribute("aria-hidden","true");span.appendChild(b)}
    span.appendChild(document.createTextNode(o.label));
    lab.appendChild(input);lab.appendChild(span);el.appendChild(lab);
  });
}
buildPills("weekPills","week",WEEK_OPTS.map(function(w){return{v:w,label:(w===12?"12+":w)+""}}));
buildPills("pistilPills","pistil",PISTIL_OPTS);
buildPills("loupePills","loupe",LOUPE_OPTS);
function syncPills(){
  document.querySelectorAll('input[name="week"]').forEach(function(r){r.checked=Number(r.value)===state.week});
  document.querySelectorAll('input[name="pistil"]').forEach(function(r){r.checked=Number(r.value)===state.pistilVal});
  document.querySelectorAll('input[name="loupe"]').forEach(function(r){r.checked=r.value===state.loupe});
}
document.querySelectorAll('input[name="week"]').forEach(function(r){
  r.addEventListener("change",function(){state.week=Number(r.value);updateResultsBtn();saveDraft();setTimeout(function(){show("screen-q2")},180)});
});
document.querySelectorAll('input[name="pistil"]').forEach(function(r){
  r.addEventListener("change",function(){
    state.pistilVal=Number(r.value);
    state.pistilLabel=PISTIL_OPTS.filter(function(o){return o.v===state.pistilVal})[0].label;
    updateResultsBtn();saveDraft();setTimeout(function(){show("screen-q3")},180);
  });
});
document.querySelectorAll('input[name="loupe"]').forEach(function(r){
  r.addEventListener("change",function(){state.loupe=r.value;updateResultsBtn();saveDraft();
    if(state.week!==null&&state.pistilVal!==null)setTimeout(function(){$("btnResults").click()},220)});
});
function updateResultsBtn(){
  var missing=[];
  if(state.week===null)missing.push("weeks");
  if(state.pistilVal===null)missing.push("pistils");
  if(state.loupe===null)missing.push("loupe");
  $("btnResults").disabled=missing.length>0;
  $("needText").textContent=missing.length?"Still needed: "+missing.join(", ")+".":"Ready — get your result.";
}

/* ---------- scoring with guardrails ----------
   Philosophy enforced in code:
   - Clear loupe = not yet, always.
   - Cloudy+amber / amber loupe = window (or past), unless wildly discordant
     with week+pistils, which surfaces a conflict instead of an average.
   - No trichome evidence (loupe or readable trichome photo) = verdict caps
     at "Check trichomes now". Never "in window", never "past peak".
   - "Past peak" requires a mostly-amber loupe read.
   - Photo colour can support, never overrule, the loupe or the grower. */
function bandOf(score){return score<35?"early":score<58?"turning":score<86?"ripe":"late"}
function computeFrom(inp){
  var week=inp.week,pistilUser=inp.pistilVal,loupe=inp.loupe,photos=inp.photos||{};
  var bud=photos.bud,plant=photos.plant,trich=photos.trich;
  var reasons=[],warnings=[];

  /* pistils: grower answer, bud photo only nudges, disagreement surfaced */
  var pistil=pistilUser,pistilPhotoUsed=false;
  if(bud&&bud.pistilEst!==null&&bud.pistilEst!==undefined){
    if(Math.abs(bud.pistilEst-pistilUser)>40){
      warnings.push("Bud photo reads very differently from your pistil answer — lighting can do that, so we trusted your eyes. A white-light retake would settle it.");
    }else{
      var w=bud.quality==="good"?0.35:0.2;
      pistil=Math.round(pistilUser*(1-w)+bud.pistilEst*w);pistilPhotoUsed=true;
    }
  }
  var weekScore=clamp(((week-5.5)/6)*100,4,100);
  var fadeScore=(plant&&plant.fadeEst!==null&&plant.fadeEst!==undefined)?clamp(Math.round(plant.fadeEst*1.25),5,92):null;
  var trichPhotoScore=(trich&&trich.trichScore!==null&&trich.trichScore!==undefined)?trich.trichScore:null;
  var loupeKnown=loupe&&loupe!=="unknown";
  var hasTrichSignal=loupeKnown||trichPhotoScore!==null;

  /* internal index for the meter only — never shown as a number */
  var parts=[{s:pistil,w:0.34},{s:weekScore,w:0.24}];
  if(loupeKnown)parts.push({s:{clear:15,cloudy:58,mix:84,amber:97}[loupe],w:0.42});
  else if(trichPhotoScore!==null)parts.push({s:trichPhotoScore,w:trich.quality==="good"?0.3:0.18});
  if(fadeScore!==null)parts.push({s:fadeScore,w:0.12});
  var tw=0,sum=0;parts.forEach(function(p){tw+=p.w;sum+=p.s*p.w});
  var index=Math.round(sum/tw);

  var discordantEarly=week<=5&&pistil<=50;
  var key,text,advice;
  if(loupe==="clear"){
    key="not";index=Math.min(index,32);
    text="Mostly clear trichomes. Still building.";
    advice="Wait, then recheck trichomes on the buds in 3–4 days. Cloudy is what you're waiting for.";
  }else if((loupe==="mix"||loupe==="amber")&&discordantEarly){
    key="check";
    text="Your loupe says ripe, but the week count and pistils say early — that conflict matters more than any average. A common cause is sampling sugar leaves, which ripen before the buds.";
    advice="Recheck trichomes on several buds (top and lower), not leaves. If buds really are cloudy+amber, you're in the window.";
  }else if(loupe==="amber"&&(pistil>=70||week>=10)){
    key="past";index=Math.max(index,90);
    text="Mostly amber. Past the classic peak — heavier effect.";
    advice="Harvest soon if that heavier effect isn't what you want. Inspect closely for mold first.";
  }else if(loupe==="mix"||loupe==="amber"){
    key="window";index=clamp(Math.max(index,72),72,88);
    text=loupe==="mix"
      ?"Cloudy + some amber. Classic peak."
      :"Mostly amber under the loupe, with pistils/calendar not yet fully spent — the late end of the window.";
    advice="Harvest when you're ready. Check daily.";
  }else if(loupe==="cloudy"&&pistil>=70&&week>=8){
    key="window";index=clamp(Math.max(index,70),70,84);
    text="Mostly cloudy trichomes with well-turned pistils and the week count in range: the early end of the harvest window. A little amber appearing means peak for most growers.";
    advice="You can harvest now for a brighter effect, or check daily for the first amber.";
  }else if(loupe==="cloudy"){
    key="check";
    text="Mostly cloudy is close — the window opens as the first amber appears and pistils finish turning.";
    advice="Check trichomes daily now. Mostly cloudy + some amber is the classic peak.";
  }else if(!hasTrichSignal){
    /* hard cap: no trichome evidence, no harvest verdict */
    if(index<30){key="not";text="Pistils and calendar both say this plant is still building. There's time on the clock.";advice="Wait and recheck in 4–5 days. Start loupe checks as pistils turn."}
    else if(index<50){key="close";text="The finish line is in sight: pistils turning, plant finishing its swell — but the deciding evidence is trichomes, and we don't have it yet.";advice="Recheck in 2–3 days, and start checking trichomes with a loupe."}
    else{key="check";index=Math.min(index,68);text="Everything a phone can see says the window may be opening — but with no loupe check and no readable trichome photo, Harvest Ready keeps this provisional. Trichomes are the deciding vote.";advice="Check trichomes with a loupe today: mostly cloudy with some amber means you're ready."}
  }else{
    /* trichome photo only — can reach a provisional window, never past peak */
    if(index<30){key="not";text="Photo colour, pistils, and calendar all lean early. Still building.";advice="Wait and recheck in 4–5 days."}
    else if(index<52){key="close";text="Signals are turning but not ripe yet. Photo colour is a rough estimate — a loupe read would sharpen this a lot.";advice="Recheck in 2–3 days; check trichomes with a loupe if you can."}
    else if(index>=70&&pistil>=50&&trich.quality==="good"){
      key="window";index=clamp(index,70,86);
      text="Photos and answers suggest ripeness — provisional, because phone colour can't resolve trichome heads. Confirm with a loupe before you cut.";
      advice="Likely in the window. Loupe-confirm today, then harvest when you're ready.";
    }else{
      key="check";index=Math.min(index,68);
      text="Ripe-leaning signals, but the trichome evidence is a phone-colour estimate, so this stays provisional.";
      advice="Check trichomes with a loupe today: mostly cloudy with some amber means you're ready.";
    }
  }

  /* confidence from readable evidence, not photo count */
  var confPts=0,confBits=[];
  if(loupeKnown){confPts+=3;confBits.push("your loupe check")}
  else if(trichPhotoScore!==null){confPts+=trich.quality==="good"?2:1;confBits.push("trichome photo colour")}
  if(bud&&bud.pistilEst!==null&&bud.pistilEst!==undefined){confPts+=1;confBits.push("bud photo")}
  if(plant&&plant.fadeEst!==null&&plant.fadeEst!==undefined){confPts+=1;confBits.push("whole-plant photo")}
  var conf=confPts>=5?"Strong":confPts>=3?"Moderate":"Limited";
  var confWhy=confBits.length?"Based on "+confBits.join(", ")+".":"Answers only — no loupe, no readable photos.";
  if(!loupeKnown)confWhy+=" A loupe would sharpen this.";

  var signals=[
    {name:"Trichomes",band:loupeKnown?bandOf({clear:15,cloudy:58,mix:84,amber:97}[loupe]):trichPhotoScore!==null?bandOf(trichPhotoScore):"none",
     detail:loupeKnown?"loupe: "+LOUPE_LABEL[loupe]:trichPhotoScore!==null?"photo colour estimate":"not read"},
    {name:"Pistils",band:bandOf(pistil),detail:(inp.pistilLabel||"").toLowerCase()+(pistilPhotoUsed?" + bud photo":"")},
    {name:"Week "+week+(week>=12?"+":"")+" of flower",band:bandOf(weekScore),detail:week>=11?"past the typical 8–10":week>=8?"inside the typical range":"earlier than typical"},
    {name:"Canopy fade",band:fadeScore!==null?bandOf(fadeScore):"none",detail:fadeScore!==null?"whole-plant photo":"not read"}
  ];

  if(trich)reasons.push({t:"<strong>Trichome photo:</strong> "+esc(trich.identified)+".",warn:trich.trichScore===null});
  if(bud)reasons.push({t:"<strong>Bud photo:</strong> "+esc(bud.identified)+".",warn:bud.pistilEst===null});
  if(plant)reasons.push({t:"<strong>Whole plant:</strong> "+esc(plant.identified)+".",warn:plant.fadeEst===null});
  var skipped=["bud","plant","trich"].filter(function(k){return inp.skipped&&inp.skipped[k]&&!photos[k]});
  if(skipped.length)reasons.push({t:"<strong>Skipped:</strong> "+skipped.length+" photo"+(skipped.length>1?"s":"")+" — fewer signals, wider uncertainty.",warn:true});
  warnings.forEach(function(w){reasons.push({t:"<strong>Heads-up:</strong> "+esc(w),warn:true})});

  return{key:key,index:index,text:text,advice:advice,conf:conf,confWhy:confWhy,signals:signals,reasons:reasons,
    week:week,pistilLabel:inp.pistilLabel,loupe:loupe,photoCount:["bud","plant","trich"].filter(function(k){return !!photos[k]}).length,
    thumbs:["bud","plant","trich"].map(function(k){return photos[k]?photos[k].thumb:null}).filter(Boolean),
    hero:bud?bud.thumb:(trich?trich.thumb:(plant?plant.thumb:null))};
}
var VERDICTS={
  not:{label:"Not yet",cls:"v-not",icon:"◐",title:"Not ready yet",sub:"Still building — give it more time"},
  close:{label:"Getting close",cls:"v-close",icon:"◑",title:"Getting close",sub:"Almost there — start loupe checks"},
  check:{label:"Check trichomes now",cls:"v-check",icon:"◎",title:"Check trichomes",sub:"One loupe look settles this"},
  window:{label:"In the harvest window",cls:"v-window",icon:"✂",title:"Ready to harvest",sub:"Peak ripeness"},
  past:{label:"Likely past peak",cls:"v-past",icon:"▲",title:"Past peak — harvest now",sub:"Mostly amber · heavier effect"}
};
function verdictSub(r){
  if(r.key==="window"){
    if(state.loupe==="mix")return "Peak ripeness · cloudy with some amber";
    if(state.loupe==="cloudy")return "Peak ripeness · mostly cloudy trichomes";
    return "Photo read says ripe · loupe-confirm before cutting";
  }
  if(r.key==="not"&&state.loupe==="clear")return "Trichomes mostly clear · still building potency";
  if(r.key==="check")return "Signals look ripe · trichomes not confirmed yet";
  return VERDICTS[r.key].sub;
}
function compute(){return computeFrom(state)}

$("btnResults").addEventListener("click",function(){
  var r=compute();state.lastResult=r;state.saved=false;
  var v=VERDICTS[r.key],badge=$("verdictBadge");
  badge.innerHTML='<span class="v-eyebrow">Ripeness verdict</span>'
    +'<span class="v-title">'+esc(v.title)+"</span>"
    +'<span class="v-sub">'+esc(verdictSub(r))+"</span>"
    +'<span class="v-scale" aria-hidden="true"><span class="v-track"><i class="v-peakzone"></i><i class="v-marker" style="left:'+r.index+'%"></i></span>'
    +'<span class="v-scale-labels"><span>Early</span><span>Peak</span><span>Late</span></span></span>';
  badge.className="verdict-badge "+v.cls;
  $("verdictText").textContent=r.text;
  $("adviceText").textContent=r.advice;
  $("meterFill").style.width="0%";$("meterMarker").style.left="0%";
  requestAnimationFrame(function(){requestAnimationFrame(function(){
    $("meterFill").style.width=r.index+"%";$("meterMarker").style.left=r.index+"%";
  })});
  badge.classList.remove("pop");void badge.offsetWidth;badge.classList.add("pop");
  if(navigator.vibrate)navigator.vibrate(r.key==="window"?[40,60,40]:25);
  $("confText").innerHTML='<span class="conf-pill">Confidence: '+esc(r.conf)+"</span>"+esc(r.confWhy);
  $("signals").innerHTML=r.signals.map(function(s){
    var chip=s.band==="none"?"Not read":s.band;
    var icons={"Trichomes":"🔍","Pistils":"✿","Canopy fade":"🍃"};
    var ic=icons[s.name]||"◷";
    return '<div class="signal"><span><span class="sig-ic" aria-hidden="true">'+ic+'</span> <b>'+esc(s.name)+'</b> · '+esc(s.detail)+'</span><span class="chip chip-'+s.band+'">'+esc(chip)+"</span></div>";
  }).join("");
  $("reasons").innerHTML=r.reasons.map(function(x){return"<li"+(x.warn?' class="warn"':"")+">"+x.t+"</li>"}).join("");
  if(r.hero){$("resultHeroImg").src=r.hero;$("resultHero").classList.add("show")}
  else $("resultHero").classList.remove("show");
  $("btnSave").disabled=false;$("btnSave").textContent="Save to My checks";$("btnSave").style.display="";$("plantName").style.display="";
  $("savedNote").classList.remove("show");
  $("btnMyChecks2").hidden=true;
  show("screen-results");saveDraft();
  announce("Result: "+v.title+". "+verdictSub(r)+". "+r.advice);
});
$("btnShare").addEventListener("click",function(){
  if(!state.lastResult)return;
  var r=state.lastResult;
  var text="Harvest Ready: "+VERDICTS[r.key].label+" — week "+r.week+" of flower, pistils "+
    String(r.pistilLabel).toLowerCase()+", trichomes by loupe "+(LOUPE_LABEL[r.loupe]||r.loupe)+
    ". "+r.advice+" (Estimate — loupe decides.)";
  if(navigator.share){navigator.share({title:"Harvest Ready",text:text}).catch(function(){})}
  else if(navigator.clipboard&&navigator.clipboard.writeText)
    navigator.clipboard.writeText(text).then(function(){announce("Result copied");$("btnShare").textContent="Copied ✓";
      setTimeout(function(){$("btnShare").textContent="Share / copy result"},2500)});
});
$("btnEdit").addEventListener("click",function(){show("screen-q1")});
$("btnAnother").addEventListener("click",function(){startCheck()});
$("btnSave").addEventListener("click",function(){
  if(!state.lastResult||state.saved)return;
  var r=state.lastResult;
  var willTrim=journal.length>=JOURNAL_CAP;
  journal.unshift({verdict:VERDICTS[r.key].label,verdictKey:r.key,name:$("plantName").value.trim(),
    week:r.week,pistilLabel:r.pistilLabel,loupe:r.loupe,photoCount:r.photoCount,thumbs:r.thumbs,when:new Date()});
  journal=journal.slice(0,JOURNAL_CAP);
  if(!saveJournal()){
    journal.shift();
    $("savedNote").textContent="Couldn't save — device storage is full or unavailable.";
    $("savedNote").classList.add("show");return;
  }
  state.saved=true;storeDel(DRAFT_KEY);
  $("btnSave").disabled=true;$("btnSave").textContent="Saved";
  $("savedNote").textContent="Saved to My checks."+(willTrim?" Oldest check removed (keeps latest "+JOURNAL_CAP+").":"");
  $("savedNote").classList.add("show");
  $("btnMyChecks2").hidden=false;
  toast("✓ Check saved");$("plantName").style.display="none";$("btnSave").style.display="none";
});

/* ---------- journal ---------- */
function fmtDate(d){
  return d.toLocaleDateString(undefined,{month:"short",day:"numeric",year:"numeric"})+" · "+
         d.toLocaleTimeString(undefined,{hour:"numeric",minute:"2-digit"});
}
function renderJournal(){
  var list=$("journalList");
  $("journalTitle").textContent=journal.length?"My checks ("+journal.length+")":"My checks";
  $("journalEmpty").style.display=journal.length?"none":"block";
  $("journalActions").style.display=journal.length?"flex":"none";
  $("journalClearWrap").style.display=journal.length?"block":"none";
  list.innerHTML=journal.map(function(e,i){
    var img=e.thumbs&&e.thumbs.length
      ?'<div class="thumbs-row">'+e.thumbs.map(function(t){return'<img src="'+t+'" alt="" />'}).join("")+"</div>"
      :'<div class="j-noimg">NO PHOTO</div>';
    var v=VERDICTS[e.verdictKey];
    var short={window:"In window",past:"Past peak",not:"Not yet",close:"Getting close",check:"Check trichomes"}[e.verdictKey]||e.verdict;
    var chip=v?'<span class="chip '+(e.verdictKey==="window"?"chip-ripe":e.verdictKey==="past"?"chip-late":e.verdictKey==="not"?"chip-early":"chip-turning")+'">'+esc(short)+"</span>"
             :"<strong>"+esc(e.verdict)+"</strong>";
    var order={not:0,close:1,check:2,window:3,past:4},trend="";
    if(e.name&&order[e.verdictKey]!==undefined){
      for(var k=i+1;k<journal.length;k++){
        if(journal[k].name===e.name&&order[journal[k].verdictKey]!==undefined){
          var diff=order[e.verdictKey]-order[journal[k].verdictKey];
          trend=diff>0?' <span class="trend">↑ moving toward harvest</span>':diff<0?' <span class="trend">↓ read earlier than last time</span>':' <span class="trend">→ same stage as last check</span>';
          break;
        }
      }
    }
    return'<div class="j-entry">'+img+"<div>"+chip+trend+
      "<h3>"+(e.name?esc(e.name)+" · ":"")+"Week "+esc(e.week)+" of flower</h3>"+
      "<p>"+e.photoCount+"/3 photos · Pistils: "+esc(String(e.pistilLabel).toLowerCase())+" · Loupe: "+esc(LOUPE_LABEL[e.loupe]||e.loupe)+"</p>"+
      '<p class="j-date">'+esc(fmtDate(e.when))+'</p>'+
      '<button type="button" class="j-del" data-del="'+i+'">Delete this check</button></div></div>';
  }).join("");
  list.querySelectorAll("[data-del]").forEach(function(btn){
    btn.addEventListener("click",function(){
      journal.splice(Number(btn.getAttribute("data-del")),1);
      saveJournal();renderJournal();toast("Check deleted");
    });
  });
}
$("btnCopy").addEventListener("click",function(){
  var lines=journal.map(function(e){
    return fmtDate(e.when)+(e.name?" — "+e.name:"")+" — week "+e.week+": "+e.verdict+
      " (pistils "+String(e.pistilLabel).toLowerCase()+", trichomes by loupe "+(LOUPE_LABEL[e.loupe]||e.loupe)+", "+e.photoCount+"/3 photos)";
  });
  var text="Harvest Ready — my checks (estimates; loupe decides)\n"+lines.join("\n");
  function done(ok){
    var m=$("copiedMsg");
    m.textContent=ok?"Copied.":"Copy failed — long-press to select instead.";
    m.style.display="inline";
    setTimeout(function(){m.style.display="none"},4000);
  }
  if(navigator.clipboard&&navigator.clipboard.writeText)
    navigator.clipboard.writeText(text).then(function(){done(true)}).catch(function(){done(fallbackCopy(text))});
  else done(fallbackCopy(text));
});
function fallbackCopy(text){
  var ta=document.createElement("textarea");
  ta.value=text;ta.style.position="fixed";ta.style.opacity="0";
  document.body.appendChild(ta);ta.select();
  var ok=false;try{ok=document.execCommand("copy")}catch(e){}
  document.body.removeChild(ta);return ok;
}
$("btnClearJournal").addEventListener("click",function(){
  $("confirmText").textContent="Clear all "+journal.length+" saved checks? This can't be undone.";
  openModal("confirmModal");
});
$("btnConfirmYes").addEventListener("click",function(){
  journal=[];saveJournal();closeModal("confirmModal");renderJournal();toast("Journal cleared");
});

/* ---------- init ---------- */
syncPills();updateResultsBtn();refreshResume();
window.__HR_TEST__={computeFrom:computeFrom,VERDICTS:VERDICTS};
})();
