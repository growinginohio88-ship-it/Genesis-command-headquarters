#!/usr/bin/env python3
"""Install the exact approved WO-026 runtime package, without trusting ZIP paths."""
import argparse
import hashlib
import json
from pathlib import Path
import zipfile

EXPECTED_SHA = '7c697c8d08ab4adf231c04615c5899badcdf4a7f9265c059c9999d269aeefea8'
MEDIA = 'honor-of-empires/web/src/assets/cinematics/wo026/'
REGISTRY = 'honor-of-empires/web/src/ui/wo026_media_manifest.js'

def digest(data):
    return hashlib.sha256(data).hexdigest()

def install(archive, root):
    raw = archive.read_bytes()
    if digest(raw) != EXPECTED_SHA:
        raise ValueError('Archive does not match the approved WO-026 runtime SHA-256')
    with zipfile.ZipFile(archive) as z:
        names = z.namelist()
        if len(names) != 63 or len(set(names)) != 63 or z.testzip() is not None:
            raise ValueError('Unexpected archive contents or integrity failure')
        manifest = json.loads(z.read(MEDIA + 'manifest.json'))
        clips = manifest['clips']
        if len(clips) != 30 or {c['id'] for c in clips} != {f'CIN-{i:03}' for i in range(1, 31)}:
            raise ValueError('Expected exactly 30 unique clips')
        payload = {MEDIA + 'README.md': z.read(MEDIA + 'README.md'), MEDIA + 'manifest.json': z.read(MEDIA + 'manifest.json'), REGISTRY: z.read(REGISTRY)}
        for c in clips:
            if (c['duration'], c['width'], c['height']) != (5.0, 800, 450):
                raise ValueError(f'Wrong runtime profile: {c["id"]}')
            for field, suffix in [('clip', '.mp4'), ('poster', '.webp')]:
                name = c[field]
                if Path(name).name != name or not name.endswith(suffix) or not name.startswith(c['id'].lower() + '-'):
                    raise ValueError(f'Invalid filename: {name}')
                path = MEDIA + name
                data = z.read(path)
                if digest(data) != c[field + '_sha256'] or path in payload:
                    raise ValueError(f'Invalid media hash or duplicate path: {path}')
                payload[path] = data
        if set(payload) != set(names):
            raise ValueError('ZIP contains unexpected files')
    for name, data in payload.items():
        path = root / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(data)
    print(f'Installed {len(clips)} videos and {len(clips)} posters with verified registry and manifest.')

if __name__ == '__main__':
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('archive', type=Path)
    p.add_argument('--root', type=Path, default=Path(__file__).resolve().parents[3])
    args = p.parse_args()
    install(args.archive, args.root)
