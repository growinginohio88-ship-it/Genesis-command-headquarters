#!/usr/bin/env python3
"""Package a trained Genesis research model, its organism gate and the encyclopedia into the Android app.

Writes:
  app/src/debug/assets/db/                     full encyclopedia DB + db.properties (debug builds; release keeps the sample DB)
  app/src/debug/assets/research-genesis/       species model, gate, label map, manifest, photo credits
                                               (debug builds only; release builds never contain them)

The label map is re-pointed at the encyclopedia's accepted taxon ids. Name differences come only
from an explicit synonym table (SYNONYMS below), each a published synonym; labels with no
encyclopedia taxon become `unsupported` (the app then says it does not support that plant yet).
Nothing here changes model weights or thresholds.
"""
import argparse, csv, hashlib, shutil, sqlite3, sys
from pathlib import Path

# model label (GBIF backbone name) -> encyclopedia accepted name. Published synonyms only.
SYNONYMS = {
    "Chamaenerion angustifolium": "Epilobium angustifolium",   # fireweed
    "Ficaria verna": "Ranunculus ficaria",                     # lesser celandine
    "Mahonia aquifolium": "Berberis aquifolium",               # Oregon grape
    "Mycelis muralis": "Lactuca muralis",                      # wall lettuce
}

def sha(p): return hashlib.sha256(Path(p).read_bytes()).hexdigest()

def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--model", type=Path, required=True, help="folder with model.tflite, labels.txt, model.properties, report.json")
    ap.add_argument("--gate", type=Path, required=True, help="folder with gate.tflite, gate.properties")
    ap.add_argument("--db", type=Path, required=True, help="folder with plant_recon_content.db, db.properties")
    ap.add_argument("--store", type=Path, required=True, help="photo store (for training photo credits)")
    ap.add_argument("--app", type=Path, required=True, help="android/app folder")
    ap.add_argument("--herbarium-per-species", type=int, default=0,
                    help="the value the model(s) were trained with; their herbarium photos are credited too")
    a = ap.parse_args()

    # encyclopedia
    dbdir = a.app / "src/debug/assets/db"; dbdir.mkdir(parents=True, exist_ok=True)
    props = dict(l.split("=", 1) for l in (a.db / "db.properties").read_text(encoding="utf-8").split("\n") if "=" in l)
    if sha(a.db / props["db.file"]) != props["db.sha256"].strip(): raise SystemExit("encyclopedia checksum mismatch")
    for f in dbdir.iterdir(): f.unlink()
    shutil.copy2(a.db / props["db.file"], dbdir / props["db.file"]); shutil.copy2(a.db / "db.properties", dbdir / "db.properties")

    # label map re-pointed at encyclopedia taxa
    con = sqlite3.connect(a.db / props["db.file"])
    by_name = {n: t for t, n in con.execute("SELECT taxon_id, scientific_name FROM taxon WHERE rank='species'")}
    lines = (a.model / "labels.txt").read_text(encoding="utf-8").splitlines()
    head, rows = lines[0], [l.split("\t") for l in lines[1:] if l and not l.startswith("#")]
    version = head.split("version=")[1].strip() + "-" + props["db.dataVersion"].strip().replace(".", "")
    out, remapped, unsupported = [f"#plant-recon-labelmap format=1 version={version}"], [], []
    for i, name, _ in rows:
        target = by_name.get(SYNONYMS.get(name, name))
        if target: out.append(f"{i}\t{name}\ttaxon:{target}")
        else: out.append(f"{i}\t{name}\tunsupported"); unsupported.append(name)
        if target and name in SYNONYMS: remapped.append(f"{name} -> {SYNONYMS[name]}")
    dst = a.app / "src/debug/assets/research-genesis"
    if dst.exists(): shutil.rmtree(dst)
    dst.mkdir(parents=True)
    (dst / "labels.txt").write_text("\n".join(out) + "\n", encoding="utf-8", newline="\n")

    # model + gate, manifest = species manifest with new label map + gate.* keys
    shutil.copy2(a.model / "model.tflite", dst / "model.tflite"); shutil.copy2(a.gate / "gate.tflite", dst / "gate.tflite")
    man = []
    for l in (a.model / "model.properties").read_text(encoding="utf-8").splitlines():
        if l.startswith("#"): continue
        if l.startswith("labels.version="): l = f"labels.version={version}"
        if l.startswith("labels.sha256="): l = f"labels.sha256={sha(dst / 'labels.txt')}"
        man.append(l)
    man += [l for l in (a.gate / "gate.properties").read_text(encoding="utf-8").splitlines() if l.startswith("gate.")]
    # optional close-up support model (same label map, same order; checked by eng02_support.py before packaging).
    # The label map was just re-pointed, so the support model is bound to the packaged label map's checksum.
    if any(l.startswith("support.") for l in man):
        sfile = next(l for l in man if l.startswith("support.file=")).split("=", 1)[1]
        shutil.copy2(a.model / sfile, dst / sfile)
        if sha(dst / sfile) != next(l for l in man if l.startswith("support.sha256=")).split("=", 1)[1]: raise SystemExit("support checksum mismatch")
        man = [f"support.labelsSha256={sha(dst / 'labels.txt')}" if l.startswith("support.labelsSha256=") else l for l in man]
    if sha(dst / "model.tflite") != next(l for l in man if l.startswith("model.sha256=")).split("=")[1]: raise SystemExit("model checksum mismatch")
    if sha(dst / "gate.tflite") != next(l for l in man if l.startswith("gate.sha256=")).split("=")[1]: raise SystemExit("gate checksum mismatch")
    (dst / "model.properties").write_text("# Research preview: unreviewed training photos. Debug builds only.\n" + "\n".join(man) + "\n", encoding="utf-8", newline="\n")
    shutil.copy2(a.model / "report.json", dst / "report.json")

    (dst / "NOTICE.txt").write_text(
        "Plant Recon - Genesis Botanical Engine research preview (debug builds only)\n\n"
        "NOT VALIDATED. Training photos have not had human review; some labels are known to be wrong.\n"
        "The app shows every result from this model as an unconfirmed comparison, never as an identification.\n"
        "Never eat, touch or treat anything based on these results.\n\n"
        "Models: Genesis Entertainment. Backbones: Keras Applications EfficientNetV2B0 and MobileNetV3Large\n"
        "ImageNet weights, Apache License 2.0.\n"
        "Training photos: CC0, public domain (incl. US federal works), CC BY 2.0 and CC BY 4.0, including herbarium\n"
        "specimen photos from museum and university collections (CC0 / CC BY 4.0). No iNaturalist material,\n"
        "nothing NC or SA. Every photographer and source is listed in photo_credits.tsv (one row per photo).\n"
        "Encyclopedia: see the source table inside plant_recon_content.db for each data source and license.\n",
        encoding="utf-8", newline="\n")

    # credits for every photo used to train, calibrate or test this model (CC BY needs attribution)
    sys.path.insert(0, str(Path(__file__).parent)); import train_genesis_engine as tg
    names = {r[1] for r in rows}; photos, _ = tg.collect(a.store, "research")
    with (dst / "photo_credits.tsv").open("w", encoding="utf-8", newline="") as f:
        w = csv.writer(f, delimiter="\t", lineterminator="\n"); w.writerow(["species", "photo_id", "license", "credit", "source"]); n = 0
        for r in sorted(photos, key=lambda r: (r["scientific_name"], str(r["photo_id"]))):
            if r["scientific_name"] in names:
                w.writerow([r["scientific_name"], r["photo_id"], r.get("license", ""), " ".join(str(r.get("attribution", "")).split()), r.get("source", "")]); n += 1
        h = 0
        if a.herbarium_per_species:   # same deterministic pick as the trainer, so exactly the photos trained on
            from finetune_genesis_engine import herbarium_rows
            for r in sorted(herbarium_rows(a.store, a.herbarium_per_species, {p["sha256"] for p in photos}),
                            key=lambda r: (r["scientific_name"], str(r["photo_id"]))):
                if r["scientific_name"] in names:
                    w.writerow([r["scientific_name"], r["photo_id"], r.get("license", ""), " ".join(str(r.get("attribution", "")).split()), r.get("source", "")]); h += 1
        n += h; print(f"herbarium credits {h} photos")
    print(f"labels {len(rows)}; remapped {remapped}; unsupported {unsupported}; credits {n} photos")
    print("db", props["db.dataVersion"].strip(), (dbdir / props["db.file"]).stat().st_size, "bytes")

if __name__ == "__main__": main()
