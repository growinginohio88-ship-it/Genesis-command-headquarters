"""Audit only repository-provided music. Decode without changing source tracks."""
import json
import math
import pathlib
import re
import subprocess

root = pathlib.Path("honor-of-empires/web/src/audio")
tracks = sorted(p for p in root.rglob("*") if p.suffix.lower() in {".ogg", ".webm", ".mp3", ".wav", ".m4a", ".flac"})
rows = []
failed = []
for path in tracks:
    command = ["ffmpeg", "-hide_banner", "-nostdin", "-i", str(path), "-vn", "-af",
               "astats=metadata=0:reset=0", "-f", "null", "-"]
    result = subprocess.run(command, capture_output=True, text=True, timeout=120)
    values = re.findall(r"Peak level dB:\s*(-?\d+(?:\.\d+)?|-inf|inf)", result.stderr)
    peaks = [float(v) for v in values]
    peak = max(peaks, default=float("-inf"))
    error = result.returncode != 0 or not values
    row = {"path": str(path), "bytes": path.stat().st_size,
           "peak_dbfs": round(peak, 4) if math.isfinite(peak) else None,
           "near_full_scale": math.isfinite(peak) and peak >= -0.1,
           "at_or_above_full_scale": math.isfinite(peak) and peak >= 0,
           "decoded": not error}
    rows.append(row)
    if error:
        failed.append({"path": str(path), "stderr": result.stderr[-2000:]})
out = pathlib.Path("rc-evidence")
out.mkdir(exist_ok=True)
report = {"source": "checked-out repository audio only", "near_full_scale_threshold_dbfs": -0.1,
          "method": "FFmpeg astats decoded sample peaks; this is not an intersample true-peak or listening assessment",
          "tracks": rows, "decode_failures": failed}
(out / "rc02-music-audit.json").write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
print(json.dumps({"tracks": len(rows), "near_full_scale": [r for r in rows if r["near_full_scale"]],
                  "decode_failures": failed}, indent=2))
if not tracks or failed:
    raise SystemExit(1)
