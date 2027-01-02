// Original Genesis Entertainment victory cue, RC-09. Deterministic additive synthesis.
// Brass-like lead, sustained warm chord and restrained low percussion. No borrowed recording.
export function victoryPCM(rate=24000){
 const duration=2.85,n=Math.round(rate*duration),out=new Float64Array(n),tau=2*Math.PI;
 const hz=m=>440*Math.pow(2,(m-69)/12);
 function note(m,start,len,vol,type){
  const f=hz(m),s=Math.round(start*rate),end=Math.min(n,s+Math.round(len*rate));
  for(let i=s;i<end;i++){
   const t=(i-s)/rate,env=Math.min(1,t/.035)*Math.min(1,(len-t)/.16)*Math.exp(-.58*t),p=tau*f*t;
   let v=type==='brass'?(Math.sin(p+.08*Math.sin(tau*5*t))+.37*Math.sin(2*p)+.17*Math.sin(3*p)+.07*Math.sin(4*p))/1.61:type==='warm'?(Math.sin(p)+.22*Math.sin(2*p)+.08*Math.sin(3*p))/1.3:Math.sin(p);
   out[i]+=v*env*vol;
  }
 }
 const melody=[[60,.03,.24],[67,.28,.24],[64,.53,.22],[69,.76,.32],[67,1.10,.25],[72,1.40,1.15]];
 for(const [m,t,d] of melody){note(m,t,d,.31,'brass');note(m-12,t+.012,d,.08,'warm');}
 for(const [t,d,notes] of [[.03,.68,[36,48,55,60]],[.76,.61,[41,48,53,57]],[1.4,1.28,[36,48,55,64,72]]])for(const m of notes)note(m,t,d,.075,'warm');
 for(const t0 of [.03,.76,1.40]){
  for(let i=Math.floor(t0*rate);i<Math.min(n,Math.floor((t0+.45)*rate));i++){const t=i/rate-t0;out[i]+=.10*Math.sin(tau*(104*t-55*t*t))*Math.min(1,t/.009)*Math.exp(-15*t);}
 }
 // A very quiet room reflection and full fade prevent abrupt endings.
 for(let i=n-1;i>=Math.round(rate*.075);i--)out[i]+=out[i-Math.round(rate*.075)]*.12;
 let peak=0;for(let i=0;i<n;i++){out[i]*=Math.min(1,(n-i)/(.20*rate));peak=Math.max(peak,Math.abs(out[i]));}
 const scale=.74/(peak||1);return Float32Array.from(out,v=>v*scale);
}
export function victoryWav(rate=24000){
 const pcm=victoryPCM(rate),bytes=new Uint8Array(44+pcm.length*2),v=new DataView(bytes.buffer);
 const tag=(i,s)=>{for(let j=0;j<s.length;j++)bytes[i+j]=s.charCodeAt(j);};
 tag(0,'RIFF');v.setUint32(4,bytes.length-8,true);tag(8,'WAVE');tag(12,'fmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,rate,true);v.setUint32(28,rate*2,true);v.setUint16(32,2,true);v.setUint16(34,16,true);tag(36,'data');v.setUint32(40,pcm.length*2,true);
 for(let i=0;i<pcm.length;i++)v.setInt16(44+i*2,Math.round(pcm[i]*32767),true);
 return bytes;
}
