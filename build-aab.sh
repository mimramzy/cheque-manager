#!/usr/bin/env bash
# Builds cheque-manager.aab (Android App Bundle) for Google Play.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")" && pwd)"
TC="${CHEQUE_TOOLCHAIN:-/tmp/cheque-tc}"
JDK_DIR="$(ls -d "$TC"/jdk-* 2>/dev/null | head -1)"
SDK="$TC/sdk"
BUILD_TOOLS="$SDK/build-tools/34.0.0"
ANDROID_JAR="$SDK/platforms/android-35/android.jar"
BUNDLETOOL="${CHEQUE_BUNDLETOOL:-/tmp/bundletool.jar}"
OUT="$ROOT/build-aab"
export OUT
SRC="$ROOT/app/src/main"

if [ ! -f "$BUNDLETOOL" ]; then
  echo "ERROR: bundletool.jar not found at $BUNDLETOOL" >&2; exit 1
fi
if [ -z "$JDK_DIR" ] || [ ! -d "$JDK_DIR" ]; then
  echo "ERROR: no JDK found in $TC" >&2; exit 1
fi

export JAVA_HOME="$(cygpath -w "$JDK_DIR")"
JAVA="$JDK_DIR/bin/java"
JAVAC="$JDK_DIR/bin/javac"
JAR="$JDK_DIR/bin/jar"

rm -rf "$OUT"
mkdir -p "$OUT/compiled" "$OUT/gen" "$OUT/classes" "$OUT/dex" "$OUT/module"

echo "==> compiling resources (proto)"
"$BUILD_TOOLS/aapt2.exe" compile --dir "$SRC/res" -o "$OUT/compiled/res.zip"

echo "==> linking resources (proto format) + manifest + assets"
"$BUILD_TOOLS/aapt2.exe" link \
  --proto-format \
  -o "$OUT/module/base.zip" \
  -I "$ANDROID_JAR" \
  --manifest "$SRC/AndroidManifest.xml" \
  -R "$OUT/compiled/res.zip" \
  -A "$SRC/assets" \
  --java "$OUT/gen" \
  --min-sdk-version 24 \
  --target-sdk-version 35 \
  --version-code 11 \
  --version-name 2.0 \
  --auto-add-overlay

echo "==> compiling java"
mapfile -t JAVA_FILES < <(find "$SRC/java" "$OUT/gen" -name '*.java')
"$JAVAC" -encoding UTF-8 --release 11 -cp "$ANDROID_JAR" -d "$OUT/classes" "${JAVA_FILES[@]}"

echo "==> dexing"
mapfile -t CLASS_FILES < <(find "$OUT/classes" -name '*.class')
"$BUILD_TOOLS/d8.bat" --lib "$ANDROID_JAR" --min-api 24 --output "$OUT/dex" "${CLASS_FILES[@]}"

echo "==> adding dex to module under dex/"
mkdir -p "$OUT/stage/dex"
cp "$OUT/dex/classes.dex" "$OUT/stage/dex/classes.dex"
( cd "$OUT/stage" && "$JAR" -uf "$OUT/module/base.zip" dex/classes.dex )

echo "==> repackaging with manifest/ path for bundletool"
rm -rf "$OUT/module/extract"
mkdir -p "$OUT/module/extract"
( cd "$OUT/module/extract" && "$JAR" -xf "$OUT/module/base.zip" )
mkdir -p "$OUT/module/extract/manifest"
mv "$OUT/module/extract/AndroidManifest.xml" "$OUT/module/extract/manifest/AndroidManifest.xml"
rm -f "$OUT/module/base.zip"
( cd "$OUT/module/extract" && "$JAR" -cMf "$OUT/module/base.zip" manifest resources.pb res assets dex )

echo "==> building bundle"
"$JAVA" -jar "$BUNDLETOOL" build-bundle \
  --modules="$OUT/module/base.zip" \
  --output="$ROOT/cheque-manager.aab" \
  --overwrite

echo "==> built $ROOT/cheque-manager.aab"