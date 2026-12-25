#!/usr/bin/env bash
# Stage a trained bundle into the repo. Usage: commit_results.sh VERSION COMMIT_MODE BUNDLE_DIR MANIFEST_DIR
# COMMIT_MODE=all installs the model into the app; anything else records results only.
set -euo pipefail
V="$1"; MODE="$2"; B="$3"; M="$4"
A=projects/PLANT_RECON/android/app/src/main/assets/models
R=projects/PLANT_RECON/training/results/$V
mkdir -p "$A" "$R"
files=(species.tflite gate.tflite labels.tsv model.properties)
[ -f "$B/geo_prior.bin" ] && files+=(geo_prior.bin)
# Every file the manifest references must exist, or the app would refuse the model.
geo=$(grep -E '^geo\.file=' "$B/model.properties" | cut -d= -f2- || true)
if [ -n "$geo" ]; then test -f "$B/$geo" || { echo "model.properties references missing $geo"; exit 1; }; fi
if [ "$MODE" = "all" ]; then
  license_reviewed=$(grep -E '^production\.license_reviewed=' "$B/model.properties" | cut -d= -f2- || true)
  if [ "$license_reviewed" != "true" ]; then
    echo "Refusing production install: commercial rights review has not been explicitly cleared."
    grep -E '^production\.(license_reviewed|reasons)=' "$B/model.properties" || true
    exit 1
  fi
  eligible=$(grep -E '^production\.eligible=' "$B/model.properties" | cut -d= -f2- || true)
  if [ "$eligible" != "true" ]; then
    echo "Refusing production install: model failed the validation/holdout/dangerous-taxa release gate."
    grep -E '^production\.' "$B/model.properties" || true
    exit 1
  fi
  # Build the matching database before touching the shipping assets. If validation or
  # database generation fails, the app bundle remains unchanged.
  test -f "$B/classes.csv" || { echo "Model bundle is missing classes.csv"; exit 1; }
  DB_OUT=$(mktemp -d)
  trap 'rm -rf "$DB_OUT"' EXIT
  python3 -I projects/PLANT_RECON/data/build_content_db.py --classes "$B/classes.csv" --out "$DB_OUT"
  DB=projects/PLANT_RECON/android/app/src/main/assets/db
  mkdir -p "$DB"
  for f in "${files[@]}"; do cp "$B/$f" "$A/"; done
  cp "$DB_OUT/plant_recon_content.db" "$DB/"
  cp "$DB_OUT/db.properties" "$DB/"
else
  for f in labels.tsv model.properties; do cp "$B/$f" "$R/"; done
fi
cp "$B/eval_report.json" "$B/classes.csv" "$B/device_test.csv" "$M/stats.json" "$R/"
[ -f "$M/geo_counts.csv" ] && gzip -9 -c "$M/geo_counts.csv" > "$R/geo_counts.csv.gz"
gzip -9 -c "$M/attribution.csv" > "$R/attribution.csv.gz"
echo "staged: $A $R"
