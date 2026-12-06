#!/usr/bin/env python3
"""Build-only image/video derivatives. Preserve original sources and exact routing."""
import hashlib, json, math, subprocess, sys, tempfile
from pathlib import Path
from PIL import Image, ImageChops, ImageStat

root=Path(sys.argv[1])
assets=root/'src/assets'
report=[]
def sha(p): return hashlib.sha256(p.read_bytes()).hexdigest()
def save_image(p,limit,quality):
    with Image.open(p) as raw:
        im=raw.convert('RGBA') if 'A' in raw.getbands() or 'transparency' in raw.info else raw.convert('RGB')
        target=im.copy(); target.thumbnail((limit,limit),Image.Resampling.LANCZOS)
        tmp=p.with_name(p.stem+'.candidate'+p.suffix)
        try:
            if p.suffix.lower()=='.webp': target.save(tmp,'WEBP',quality=quality,method=4,alpha_quality=100)
            else: target.save(tmp,'PNG',optimize=True)
            with Image.open(tmp) as decoded:
                dec=decoded.convert(target.mode)
                if dec.size!=target.size: raise ValueError('dimension mismatch')
                # Bound compression deviation from the resized reference; no palette substitutions.
                # Compare visible colors on dark and pale backgrounds, never meaningless RGB
                # behind zero alpha. Preserve the resized silhouette pixel-for-pixel.
                if target.mode=='RGBA':
                    if ImageChops.difference(dec.getchannel('A'),target.getchannel('A')).getbbox(): return
                    comparisons=[]
                    for bg in [(17,25,34,255),(226,214,186,255)]:
                        backdrop=Image.new('RGBA',target.size,bg)
                        a=Image.alpha_composite(backdrop,target).convert('RGB')
                        b=Image.alpha_composite(backdrop,dec).convert('RGB')
                        comparisons.append(math.sqrt(sum(x*x for x in ImageStat.Stat(ImageChops.difference(a,b)).rms)/3))
                    rms=max(comparisons)
                else:
                    rms=math.sqrt(sum(x*x for x in ImageStat.Stat(ImageChops.difference(dec,target)).rms)/3)
                if rms>9: return
            before=p.stat().st_size; after=tmp.stat().st_size
            if after<before:
                report.append({'path':str(p.relative_to(root)),'before':before,'after':after,'source_sha256':sha(p),'runtime_sha256':sha(tmp),'dimensions':target.size,'visible_rms':round(rms,3)})
                tmp.replace(p)
        finally: tmp.unlink(missing_ok=True)
# Atlas roots are deliberately excluded: pixel rectangles must remain exact.
# Town crop metadata assumes 256x256, so town dimensions stay at 256.
# Card images have larger viewing surfaces; maintain at least a 512px cap.
for directory,limit,q in [('map_sprites/cultures',256,83),('map_sprites/towns',256,84),('map_armies',256,90),('flags',256,90),('emblems',256,90),('tech/icons',192,85),('cards',512,87),('events',768,88)]:
    for p in sorted((assets/directory).rglob('*')):
        if p.is_file() and p.suffix.lower() in ('.png','.webp'): save_image(p,limit,q)
def probe(p):
    d=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_streams','-show_format','-of','json',str(p)]))
    v=next(x for x in d['streams'] if x['codec_type']=='video')
    return (v['width'],v['height'],float(d['format']['duration']),[x['codec_type'] for x in d['streams']])
def video(p):
    before=p.stat().st_size; old=probe(p); tmp=p.with_name(p.stem+'.candidate.mp4')
    try:
        # Keep the exact framing, resolution, timing and audio presence; only lower encoding bitrate.
        subprocess.run(['ffmpeg','-nostdin','-v','error','-y','-i',str(p),'-map','0:v:0','-map','0:a?','-c:v','libx264','-preset','medium','-crf','27','-pix_fmt','yuv420p','-c:a','copy','-movflags','+faststart',str(tmp)],check=True)
        new=probe(tmp)
        if old[:2]!=new[:2] or abs(old[2]-new[2])>.05 or old[3]!=new[3]: return
        if tmp.stat().st_size>=before:return
        # Reject an encode with visibly excessive distortion (SSIM compared frame-for-frame).
        check=subprocess.run(['ffmpeg','-nostdin','-i',str(p),'-i',str(tmp),'-lavfi','[0:v][1:v]ssim','-f','null','-'],capture_output=True,text=True,check=True)
        import re
        values=re.findall(r'All:([0-9.]+)',check.stderr)
        if not values or float(values[-1])<.94:return
        report.append({'path':str(p.relative_to(root)),'before':before,'after':tmp.stat().st_size,'source_sha256':sha(p),'runtime_sha256':sha(tmp),'ssim':float(values[-1])})
        tmp.replace(p)
    finally:tmp.unlink(missing_ok=True)
wo=assets/'cinematics/wo026'
manifest=wo/'manifest.json'
data=json.loads(manifest.read_text()) if manifest.exists() else None
if data:
    for c in data['clips']:
        for key in ('clip','poster'):
            if sha(wo/c[key])!=c[key+'_sha256']:raise ValueError('Canonical checksum mismatch: '+c[key])
    for c in data['clips']:
        p=wo/c['clip']; video(p)
        c['source_runtime_clip_sha256']=c['clip_sha256'];c['clip_sha256']=sha(p)
        c['clip_bytes']=p.stat().st_size
    data['build_derivative']='CRF27 candidate; original Git checkout retained; SSIM >= 0.94'
    manifest.write_text(json.dumps(data,indent=2)+'\n')
# Other existing cinematics retain their full duration and source audio.
for p in sorted((assets/'cinematics').rglob('*.mp4')):
    if wo not in p.parents:video(p)
out=Path(sys.argv[2]);out.write_text(json.dumps({'profile':'compact visual derivatives','saved_bytes':sum(x['before']-x['after'] for x in report),'files':report},indent=2)+'\n')
print('Compact visual savings:',sum(x['before']-x['after'] for x in report),'bytes;',len(report),'derivatives')
by_kind={}
for entry in report:
    group='/'.join(entry['path'].split('/')[:3]); by_kind[group]=by_kind.get(group,0)+entry['before']-entry['after']
print('Visual savings by category:',json.dumps(by_kind,sort_keys=True))
