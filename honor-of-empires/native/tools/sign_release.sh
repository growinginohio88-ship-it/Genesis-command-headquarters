#!/usr/bin/env bash
# Signs the Play bundle and the release APK with the upload key, and proves the result. Used by build-honor-apk.yml.
#   sign_release.sh <folder with the unsigned files> <output folder>
# The key and its passwords come only from the environment (GitHub Actions secrets); nothing here prints them.
set -euo pipefail
in=$1; out=$2
: "${HOE_KEYSTORE_BASE64:?}" "${HOE_KEYSTORE_PASSWORD:?}" "${HOE_KEY_PASSWORD:?}" "${HOE_KEY_ALIAS:?}"
# The upload certificate Google Play knows. Public; a different key must never sign a release.
want=${HOE_EXPECTED_CERT:-14:AD:9F:FE:6F:46:F4:66:B7:14:1B:91:BC:E3:63:F4:94:67:14:5E:6C:43:35:C4:BC:3D:67:C0:06:4F:40:B3}
tools="$ANDROID_HOME/build-tools/36.0.0"

umask 077
key=$(mktemp); trap 'rm -f "$key"' EXIT
printf %s "$HOE_KEYSTORE_BASE64" | tr -d '[:space:]' | base64 -d > "$key" || { echo "::error::HOE_KEYSTORE_BASE64 is not valid base64"; exit 1; }
have=$(keytool -list -v -keystore "$key" -storepass:env HOE_KEYSTORE_PASSWORD -alias "$HOE_KEY_ALIAS" 2>/dev/null | sed -n 's/.*SHA256: //p' | head -1) || true
[ -n "$have" ] || { echo "::error::The keystore did not open: check HOE_KEYSTORE_BASE64, HOE_KEYSTORE_PASSWORD and HOE_KEY_ALIAS"; exit 1; }
[ "$have" = "$want" ] || { echo "::error::This is not the Honor of Empires upload key (certificate $have)"; exit 1; }

mkdir -p "$out"
for f in "$in"/HonorOfEmpires-*-UNSIGNED.aab; do
  done_file="$out/$(basename "${f%-UNSIGNED.aab}")-signed.aab"
  jarsigner -keystore "$key" -storepass:env HOE_KEYSTORE_PASSWORD -keypass:env HOE_KEY_PASSWORD \
    -sigalg SHA256withRSA -digestalg SHA-256 -signedjar "$done_file" "$f" "$HOE_KEY_ALIAS" > /dev/null
  jarsigner -verify "$done_file" | grep -q '^jar verified' || { echo "::error::The signed bundle does not verify"; exit 1; }
  keytool -printcert -jarfile "$done_file" | grep -qF "$want" || { echo "::error::Wrong certificate on the bundle"; exit 1; }
done
for f in "$in"/HonorOfEmpires-*-UNSIGNED.apk; do
  done_file="$out/$(basename "${f%-UNSIGNED.apk}")-signed.apk"
  "$tools/zipalign" -f -P 16 4 "$f" "$done_file"
  "$tools/apksigner" sign --ks "$key" --ks-key-alias "$HOE_KEY_ALIAS" --ks-pass env:HOE_KEYSTORE_PASSWORD --key-pass env:HOE_KEY_PASSWORD --v4-signing-enabled false "$done_file"
  certs=$("$tools/apksigner" verify --print-certs "$done_file")
  grep -qiF "$(tr -d : <<< "$want")" <<< "$certs" || { echo "::error::Wrong certificate on the APK"; exit 1; }
done
for f in "$out"/HonorOfEmpires-*-signed.*; do
  bytes=$(stat -c %s "$f")
  [ "$bytes" -lt 150000000 ] || { echo "::error::$(basename "$f") exceeds the strict 150 MB package limit"; exit 1; }
done
{
  echo "Commit: ${GITHUB_SHA:-local}"
  echo "Version: ${VERSION_NAME:-?} (code ${VERSION_CODE:-?})"
  echo "Upload certificate SHA256: $want"
  (cd "$out" && sha256sum HonorOfEmpires-*-signed.*)
} > "$out/HonorOfEmpires-signed-manifest.txt"
chmod 644 "$out"/HonorOfEmpires-*
cat "$out/HonorOfEmpires-signed-manifest.txt"
