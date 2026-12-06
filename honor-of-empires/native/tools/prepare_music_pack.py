#!/usr/bin/env python3
"""Prepare optional fast-follow music module without changing repository masters."""
from pathlib import Path
import re,json,shutil,sys
native=Path(sys.argv[1]); android=native/'android'; www=native/'www'
music=www/'src/audio/music'
source=(www/'src/ui/music.js').read_text()
# Keep one distinct signature track per era and mood, selected as the smallest
# among that mood's curated list. Menu and non-music effects remain in base.
playlists=source.split('export const PLAYLISTS = {',1)[1].split('\n};',1)[0]
groups=re.findall(r'\b(?:peace|war):\s*\[([^\]]+)\]',playlists)
assert len(groups)==16,'Expected sixteen era/mood groups'
keep=set()
for g in groups:
    names=re.findall(r"\bT\('([^']+)'",g)
    assert names and all((music/(n+'.webm')).is_file() for n in names)
    keep.add(min(names,key=lambda n:(music/(n+'.webm')).stat().st_size)+'.webm')
pack=android/'hoe_music'; dest=pack/'src/main/assets/music'; dest.mkdir(parents=True,exist_ok=True)
packed=[]
for p in sorted(music.glob('*.webm')):
    if p.name not in keep:
        packed.append('music/'+p.name); shutil.move(p,dest/p.name)
for g in groups:
    assert any(n+'.webm' in keep for n in re.findall(r"\bT\('([^']+)'",g))
(www/'src/ui/music_delivery.js').write_text('export const PACKED_MUSIC = Object.freeze('+json.dumps(packed)+');\n')
(pack/'build.gradle').write_text("plugins { id 'com.android.asset-pack' }\nassetPack { packName = 'hoe_music'; dynamicDelivery { deliveryType = 'fast-follow' } }\n")
settings=android/'settings.gradle'; settings.write_text(settings.read_text()+"\ninclude ':hoe_music'\n")
app=android/'app/build.gradle'; content=app.read_text()
assert 'android {' in content and 'dependencies {' in content
app.write_text(content.replace('android {',"android {\n    assetPacks = [':hoe_music']",1).replace('dependencies {','dependencies {\n    implementation "com.google.android.play:asset-delivery:2.3.0"',1))
target=android/'app/src/main/java/com/honorofempires/game'
shutil.copy(native/'android-templates/HoeMusicPlugin.java',target/'HoeMusicPlugin.java')
activity=target/'MainActivity.java'; activity.write_text(activity.read_text().replace('registerPlugin(HoeExportPlugin.class);','registerPlugin(HoeExportPlugin.class);\n        registerPlugin(HoeMusicPlugin.class);'))
report={'base_tracks':sorted(keep),'pack_tracks':packed,'base_music_bytes':sum(p.stat().st_size for p in music.glob('*.webm')),'fast_follow_music_bytes':sum(p.stat().st_size for p in dest.glob('*.webm'))}
(native/'music-delivery-report.json').write_text(json.dumps(report,indent=2)+'\n')
print('Music split:',len(keep),'offline tracks,',len(packed),'fast-follow tracks',report['fast_follow_music_bytes'],'bytes deferred')
