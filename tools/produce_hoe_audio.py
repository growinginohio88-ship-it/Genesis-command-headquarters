#!/usr/bin/env python3
"""Create a new original orchestral menu score and compact licensed sample candidates.
No existing composition is sampled or copied. Build uses FluidR3 GM instruments,
not distributed in the game. Kenney RPG Audio is CC0; preserve provenance.
"""
import base64, hashlib, json, re, struct, subprocess, tempfile, zipfile, sys
from pathlib import Path
OUT=Path(sys.argv[1]); OUT.mkdir(parents=True,exist_ok=True)
def run(*args): subprocess.run(args,check=True)
def vlq(n):
    v=[n&127]; n >>=7
    while n:v.insert(0,(n&127)|128); n>>=7
    return bytes(v)
def render_score(folder):
    # Original D-minor theme, 16 measures in 4/4, 104 BPM. Horn and strings,
    # restrained harp ostinato, cello pedal, a final open D cadence.
    ev=[]
    def add(t,data):ev.append((int(t*480),bytes(data)))
    def note(ch,n,t,d,v):add(t,[144+ch,n,v]);add(t+d,[128+ch,n,0])
    for ch,program in enumerate([60,48,42,46,47]):
        add(0,[192+ch,program]);add(0,[176+ch,7,[94,74,82,60,70][ch]])
    chords=[(50,57,62,65),(46,53,58,62),(53,60,65,69),(48,55,60,64),
            (50,57,62,65),(43,50,55,58),(46,53,58,62),(45,52,57,61),
            (50,57,62,65),(46,53,58,62),(53,60,65,69),(48,55,60,64),
            (43,50,55,58),(46,53,58,62),(45,52,57,61),(50,57,62,65)]
    melody=[[(62,1),(65,.5),(69,1.5),(67,1)],[(65,1),(62,1),(65,2)],[(69,1.5),(72,.5),(74,2)],[(72,1),(69,1),(67,2)],
            [(62,1),(65,.5),(69,1.5),(74,1)],[(70,1),(67,1),(65,2)],[(65,1),(70,1),(69,1),(65,1)],[(64,1),(61,1),(57,2)],
            [(74,1),(77,.5),(81,1.5),(79,1)],[(77,1),(74,1),(77,2)],[(81,1.5),(84,.5),(86,2)],[(84,1),(81,1),(79,2)],
            [(79,1),(77,1),(74,2)],[(77,1),(74,1),(70,2)],[(69,1),(73,1),(76,2)],[(74,3.75)]]
    for i,c in enumerate(chords):
        t=i*4
        for n in c[1:]:note(1,n,t,3.9,46+i%4*3)
        note(2,c[0]-12,t,3.85,61);note(2,c[0],t+2,1.8,42)
        for j in range(8):note(3,c[(j if j<4 else 7-j)]+12,t+j*.5,.36,45+(j%2)*9)
        if i in [0,4,8,12,15]:note(4,c[0]-12,t,.5,66)
        off=0
        for n,d in melody[i]:
            note(0,n,t+off,max(.12,d-.055),76 if i<8 else 88);off+=d
    ev.sort(key=lambda x:(x[0],x[1][0]&0xf0!=128))
    tempo=int(60000000/104).to_bytes(3,'big'); track=bytearray(b'\x00\xff\x51\x03'+tempo); prev=0
    for t,data in ev:track+=vlq(t-prev)+data;prev=t
    track+=vlq(max(0,64*480-prev))+b'\xff\x2f\x00'
    mid=folder/'honor_theme.mid';mid.write_bytes(b'MThd'+struct.pack('>IHHH',6,0,1,480)+b'MTrk'+struct.pack('>I',len(track))+track)
    wav=folder/'theme.wav'
    run('fluidsynth','-ni','-F',str(wav),'-r','44100','/usr/share/sounds/sf2/FluidR3_GM.sf2',str(mid))
    out=OUT/'honor_theme.webm'
    run('ffmpeg','-v','error','-y','-i',str(wav),'-t','38.5','-af','loudnorm=I=-20:TP=-2:LRA=8,afade=t=out:st=36.5:d=2','-c:a','libopus','-b:a','40k',str(out))
    (OUT/'honor_theme.mid').write_bytes(mid.read_bytes())
def samples(folder,archive):
    with zipfile.ZipFile(archive) as z:
        names=sorted(n for n in z.namelist() if n.lower().endswith(('.ogg','.wav')) and '__MACOSX' not in n)
        print('SOURCE_AUDIO_FILES',json.dumps(names),flush=True)
        rules={'footstep':r'footstep','metal':r'metal.*(clang|hit|impact)|clang','coin':r'coin','wood':r'(chop|wood|hammer)','cloth':r'(cloth|leather|handle)'}
        chosen={}
        for key,pat in rules.items():
            matches=[n for n in names if re.search(pat,Path(n).stem,re.I)]
            if not matches:continue
            n=matches[0];src=folder/(key+Path(n).suffix);src.write_bytes(z.read(n))
            dst=OUT/(key+'.webm')
            run('ffmpeg','-v','error','-y','-i',str(src),'-t','1.4','-ac','1','-af','loudnorm=I=-22:TP=-3:LRA=7','-c:a','libopus','-b:a','28k',str(dst))
            chosen[key]=n
        return chosen
with tempfile.TemporaryDirectory() as td:
    root=Path(td);render_score(root)
    archive=Path(sys.argv[2]) if len(sys.argv)>2 else None
    chosen=samples(root,archive) if archive and archive.exists() else {}
    meta={'theme':{'title':'Honor of Empires — Oath of Ages','composition':'Original score for Genesis Entertainment, December 2026','render':'FluidR3 GM, sample-based instrument rendering','source':'honor_theme.mid'},'foley':{'source':'Kenney RPG Audio','license':'CC0 1.0','url':'https://kenney.nl/assets/rpg-audio','archive_sha256':hashlib.sha256(archive.read_bytes()).hexdigest() if chosen else None,'files':chosen}}
    (OUT/'audio_provenance.json').write_text(json.dumps(meta,indent=2)+'\n')
for p in sorted(OUT.iterdir()):
    raw=p.read_bytes();b64=base64.b64encode(raw).decode()
    print('HOE_AUDIO_FILE',p.name,len(raw),hashlib.sha256(raw).hexdigest(),flush=True)
    for i in range(0,len(b64),6000):print('HOE_AUDIO',p.name,i//6000,b64[i:i+6000],flush=True)
