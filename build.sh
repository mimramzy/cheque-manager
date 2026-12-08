#!/usr/bin/env bash
# Builds cheque-manager.apk without Gradle, using a portable JDK + Android build-tools.
# Toolchain location can be overridden with CHEQUE_TOOLCHAIN.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")" && pwd)"
TC="${CHEQUE_TOOLCHAIN:-/tmp/cheque-tc}"
JDK_DIR="$(ls -d "$TC"/jdk-* 2>/dev/null | head -1)"
SDK="$TC/sdk"
BUILD_TOOLS="$SDK/build-tools/34.0.0"
ANDROID_JAR="$SDK/platforms/android-34/android.jar"
OUT="$ROOT/build"
SRC="$ROOT/app/src/main"

if [ -z "$JDK_DIR" ] || [ ! -d "$JDK_DIR" ]; then
  echo "ERROR: no JDK found in $TC" >&2; exit 1
fi
if [ ! -f "$ANDROID_JAR" ]; then
  echo "ERROR: android-34 platform missing in $SDK" >&2; exit 1
fi

# .bat helpers (d8, apksigner, sdkmanager) read JAVA_HOME, which may point at a stale install
export JAVA_HOME="$(cygpath -w "$JDK_DIR")"

JAVA="$JDK_DIR/bin/java"
JAR="$JDK_DIR/bin/jar"
JAVAC="$JDK_DIR/bin/javac"
KEYTOOL="$JDK_DIR/bin/keytool"

rm -rf "$OUT"
mkdir -p "$OUT/compiled" "$OUT/gen" "$OUT/classes" "$OUT/dex" "$ROOT/signing"

echo "==> compiling resources"
"$BUILD_TOOLS/aapt2.exe" compile --dir "$SRC/res" -o "$OUT/compiled/res.zip"

echo "==> linking resources + manifest + assets"
"$BUILD_TOOLS/aapt2.exe" link \
  -o "$OUT/base.apk" \
  -I "$ANDROID_JAR" \
  --manifest "$SRC/AndroidManifest.xml" \
  -R "$OUT/compiled/res.zip" \
  -A "$SRC/assets" \
  --java "$OUT/gen" \
  --min-sdk-version 24 \
  --target-sdk-version 34 \
  --version-code 10 \
  --version-name 1.9 \
  --auto-add-overlay

echo "==> compiling java"
mapfile -t JAVA_FILES < <(find "$SRC/java" "$OUT/gen" -name '*.java')
"$JAVAC" -encoding UTF-8 --release 11 -cp "$ANDROID_JAR" -d "$OUT/classes" "${JAVA_FILES[@]}"

echo "==> dexing"
mapfile -t CLASS_FILES < <(find "$OUT/classes" -name '*.class')
"$BUILD_TOOLS/d8.bat" --lib "$ANDROID_JAR" --min-api 24 --output "$OUT/dex" "${CLASS_FILES[@]}"

echo "==> packaging dex"
( cd "$OUT/dex" && "$JAR" -uf "$OUT/base.apk" classes.dex )

echo "==> aligning"
"$BUILD_TOOLS/zipalign.exe" -f -p 4 "$OUT/base.apk" "$OUT/aligned.apk"

KEYSTORE="$ROOT/signing/cheque-release.jks"
if [ ! -f "$KEYSTORE" ]; then
  echo "==> creating signing key"
  "$KEYTOOL" -genkeypair -keystore "$KEYSTORE" -alias cheque \
    -keyalg RSA -keysize 2048 -validity 10000 \
    -storepass chequemanager -keypass chequemanager \
    -dname "CN=Cheque Manager, OU=Mobile, O=Cheque Manager, L=Cairo, C=EG" >/dev/null 2>&1
fi

echo "==> signing"
"$BUILD_TOOLS/apksigner.bat" sign \
  --ks "$KEYSTORE" --ks-key-alias cheque \
  --ks-pass pass:chequemanager --key-pass pass:chequemanager \
  --out "$ROOT/cheque-manager.apk" \
  "$OUT/aligned.apk"

"$BUILD_TOOLS/apksigner.bat" verify --print-certs "$ROOT/cheque-manager.apk" | head -6
echo "==> built $ROOT/cheque-manager.apk ($(du -h "$ROOT/cheque-manager.apk" | cut -f1))"
