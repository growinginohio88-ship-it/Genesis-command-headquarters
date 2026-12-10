#!/usr/bin/env python3
"""Stage reviewed Phase 8 reference-sheet structure derivatives. Run from repository root.
Usage: python scripts/import_phase8_recovered_structures.py <recovered ZIP>
Requires Pillow. No files are replaced unless the manifest is still empty.
These are provisional reference-sheet derivatives, not original 512px masters.
"""
import argparse, json, re, zipfile, io
from pathlib import Path
from PIL import Image
ERAS = "ancient bronze iron medieval renaissance industrial modern future".split()
CULTURES = "woodland mountain plains coastal desert arctic".split()
ROOT = Path(__file__).resolve().parents[1] / "honor-of-empires/web/src"
DEST = ROOT / "assets/map_sprites/phase8"
REGISTRY = ROOT / "ui/phase8_sprite_manifest.js"
def routes(e):
    late=e>=5
    return {
      "mine": "mining_primitive_mine" if e<2 else "mining_underground_mine" if not late else "mining_industrial_mine" if e<7 else "future_advanced_extractor",
      "quarry_early":"mining_quarry","quarry_late":"mining_quarry",
      "farm_early":"agriculture_farm","farm_late":"agriculture_agricultural_complex",
      "lumber_early":"forestry_lumber_camp","lumber_late":"forestry_sawmill",
      "port_early":"maritime_fishing_dock","port_late":"maritime_harbor" if e<6 else "maritime_naval_base" if e<7 else "maritime_offshore_port",
      "border_fort":"military_fort" if e<3 else "military_fortress" if not late else "military_military_base",
      "heavy_defense":"military_fortress" if not late else "military_military_base",
      "airfield_starport":"military_airfield" if e<7 else "future_orbital_fabrication_complex",
      "rail_logistics":"infrastructure_railway_station" if e<6 else "infrastructure_transport_hub" if e<7 else "infrastructure_maglev_station",
      "transport_hub":"infrastructure_railway_station" if e<6 else "infrastructure_transport_hub" if e<7 else "future_quantum_logistics_matrix",
      "factory_industrial":"industry_factory",
      "trade_post":"infrastructure_trading_post",
    }
def main():
    ap=argparse.ArgumentParser();ap.add_argument("archive",type=Path); args=ap.parse_args()
    old=REGISTRY.read_text(); marker="export const PHASE8_SPRITES = Object.freeze({});"
    if old.count(marker)!=1: raise SystemExit("Registry already contains entries; refusing to overwrite.")
    with zipfile.ZipFile(args.archive) as z:
        meta=json.loads(z.read("recovery_manifest.json"))
        if meta.get("status")!="provisional_reference_sheet_derivatives_not_original_masters": raise SystemExit("Unexpected manifest")
        names=[x["filename"] for x in meta["sprites"]]
        if len(names)!=31 or len(set(names))!=31: raise SystemExit("Expected 31 distinct structures")
        files={}
        for n in names:
            if not re.fullmatch(r"hoe_imp_[a-z0-9_]+\.webp",n): raise SystemExit("Invalid filename")
            data=z.read(n)
            im=Image.open(io.BytesIO(data))
            if im.format!="WEBP" or im.size!=(128,128) or im.mode!="RGBA" or im.getchannel("A").getextrema()!=(0,255) or len(data)>14000:
                raise SystemExit("Invalid runtime sprite "+n)
            files[n]=data
    entries={}
    for i,e in enumerate(ERAS):
        for c in CULTURES:
            for typ,asset in routes(i).items():
                n="hoe_imp_"+asset+".webp"
                if n not in files: raise SystemExit("Missing "+n)
                entries["improvement/"+e+"/"+c+"/"+typ]=n
    DEST.mkdir(parents=True,exist_ok=True)
    if any((DEST/n).exists() for n in files): raise SystemExit("Existing file conflict")
    for n,data in files.items(): (DEST/n).write_bytes(data)
    REGISTRY.write_text(old.replace(marker,"export const PHASE8_SPRITES = Object.freeze("+json.dumps(entries,indent=2)+");"))
    print("Staged",len(files),"provisional images and",len(entries),"routes; browser and APK validation required.")
if __name__=="__main__": main()
