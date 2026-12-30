"""Inventory a private delivery against WO-BATCH8-ASSET-LIST. Never copy masters."""
import argparse
import csv
import hashlib
import json
import re
import subprocess
from pathlib import Path

PROJECT = Path(__file__).resolve().parents[1]


def expected_files():
    spec = (PROJECT / "docs/WO-BATCH8-ASSET-LIST.md").read_text().replace(r"\_", "_")
    for line in spec.splitlines():
        cells = [cell.strip() for cell in line.strip("|").split("|")]
        if len(cells) == 5 and cells[2].isdigit():
            for version in range(1, int(cells[2]) + 1):
                yield f"{cells[0]}_{version}.wav"
        if len(cells) == 3 and cells[2].isdigit():
            prefix = cells[0].split()[0]
            for unit in cells[1].split(", "):
                for pose in range(1, 5):
                    yield f"{prefix}{unit}_{pose}.png"
    for era in re.search(r"\*\*Eras:\*\* (.+)", spec)[1].split(", "):
        for people in re.search(r"\*\*Peoples:\*\* (.+)", spec)[1].split(", "):
            yield f"map_army_{era}_{people}.png"


def inspect(path):
    result = subprocess.run(["ffprobe", "-v", "error", "-show_streams", "-of", "json",
                             str(path)], capture_output=True, text=True)
    if result.returncode:
        return "", "unreadable media"
    streams = json.loads(result.stdout)["streams"]
    if path.suffix.lower() == ".png":
        from PIL import Image
        with Image.open(path) as picture:
            alpha = picture.convert("RGBA").getchannel("A").getextrema()
            size = f"{picture.width}x{picture.height}"
            if min(picture.size) < 512 or alpha != (0, 255):
                return size, "undersized or missing visible figure and transparent background"
            return size, ""
    audio = next((s for s in streams if s["codec_type"] == "audio"), {})
    return audio.get("duration", ""), "" if audio else "missing audio stream"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("delivery", type=Path)
    parser.add_argument("report", type=Path)
    args = parser.parse_args()
    if not args.delivery.is_dir():
        parser.error("delivery must be an existing directory")
    expected = set(expected_files())
    entries = {}
    for path in sorted(args.delivery.rglob("*")):
        if path.is_file() and "licenses" not in path.relative_to(args.delivery).parts:
            key = path.with_suffix(".wav").name if path.suffix.lower() in {".mp3", ".ogg"} else path.name
            entries.setdefault(key, []).append(path)
    with args.report.open("w", newline="") as out:
        writer = csv.writer(out, lineterminator="\n")
        writer.writerow(["file_name", "bytes", "seconds_or_dimensions", "sha256", "source", "licence", "status", "reason"])
        for name in sorted(expected | entries.keys()):
            if name not in entries:
                writer.writerow([name, "", "", "", "", "", "missing", "no master supplied"])
                continue
            for path in entries[name]:
                reason = "unexpected name" if name not in expected else ""
                if len(entries[name]) > 1:
                    reason = "duplicate delivery name"
                info = ""
                if not reason:
                    info, reason = inspect(path)
                writer.writerow([path.name, path.stat().st_size, info, hashlib.sha256(path.read_bytes()).hexdigest(),
                                 "", "", "rejected" if reason else "pending review",
                                 reason or "verify source, licence and visual or listening checks"])


if __name__ == "__main__":
    main()
