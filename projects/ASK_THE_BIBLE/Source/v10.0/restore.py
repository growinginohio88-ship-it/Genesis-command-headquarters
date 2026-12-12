#!/usr/bin/env python3
"""Restore the exact imported HTML, or assemble an edited template."""
from pathlib import Path
import gzip, hashlib, json, argparse
p = Path(__file__).resolve().parent
m = json.loads((p / 'manifest.json').read_text())
parser = argparse.ArgumentParser()
parser.add_argument('--allow-edits', action='store_true', help='allow changed assembled HTML; embedded data is still verified')
parser.add_argument('--output', type=Path, default=p / 'index.html')
a = parser.parse_args()
html = (p / 'index.template.html').read_bytes()
for block in m['blocks']:
    raw = gzip.decompress(b''.join((p / part).read_bytes() for part in block['paths']))
    assert hashlib.sha256(raw).hexdigest() == block['sha256'], block['label']
    marker = block['marker'].encode()
    assert html.count(marker) == 1, block['label']
    html = html.replace(marker, raw, 1)
sha = hashlib.sha256(html).hexdigest()
if not a.allow_edits and sha != m['sha256']:
    raise SystemExit('Baseline SHA-256 mismatch; use --allow-edits only for intentional changes.')
a.output.write_bytes(html)
print(f'{a.output}: {len(html)} bytes; SHA-256 {sha}')
