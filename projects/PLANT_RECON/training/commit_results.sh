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
  for f in "${files[@]}"; do cp "$B/$f" "$A/"; done
else
  for f in labels.tsv model.properties; do cp "$B/$f" "$R/"; done
fi
cp "$B/eval_report.json" "$B/classes.csv" "$B/device_test.csv" "$M/stats.json" "$R/"
[ -f "$M/geo_counts.csv" ] && gzip -9 -c "$M/geo_counts.csv" > "$R/geo_counts.csv.gz"
gzip -9 -c "$M/attribution.csv" > "$R/attribution.csv.gz"
echo "staged: $A $R"
