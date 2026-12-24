#!/bin/bash
# ساخت هر دو APK. نیاز (اوبونتو): aapt apksigner zipalign dalvik-exchange libandroid-23-java zip و JDK
# KEYSTORE=/path/key.p12 KEYPASS_FILE=/path/pass.txt OUT=/path/out ./build.sh
# فایل‌های میانی در پوشه‌ی موقت سیستم می‌مانند.
set -euo pipefail
cd "$(dirname "$0")"
: "${KEYSTORE:?}" "${KEYPASS_FILE:?}" "${OUT:?}"
VER=2.1; CODE=21
JAR=${ANDROID_JAR:-/usr/share/java/com.android.android-23.jar}
W=$(mktemp -d); mkdir -p "$OUT" "$W/cls"
javac -nowarn -source 8 -target 8 -encoding UTF-8 -bootclasspath "$JAR" -d "$W/cls" src/ir/hamrahmadar/app2/*.java
dalvik-exchange --dex --min-sdk-version=23 --output="$W/classes.dex" "$W/cls"
one(){ # page package file
 local d="$W/$1" mic=''; mkdir -p "$d/assets/app/fonts" "$d/assets/app/icons"
 cp "../app/$1.html" "../app/$1.webmanifest.json" "$d/assets/app/"; cp ../app/fonts/* "$d/assets/app/fonts/"
 cp "../app/icons/$1-192.png" "../app/icons/$1-180.png" "$d/assets/app/icons/"
 if [ "$1" = mother ]; then mic='<uses-permission android:name="android.permission.RECORD_AUDIO"/><uses-permission android:name="android.permission.MODIFY_AUDIO_SETTINGS"/><uses-feature android:name="android.hardware.microphone" android:required="false"/>'; fi
 sed -e "s#<!--MIC-->#$mic#" -e "s#@PAGE@#$1#" AndroidManifest.xml > "$d/AndroidManifest.xml"
 aapt package -f -0 arsc -M "$d/AndroidManifest.xml" -S res -S "res-$1" --auto-add-overlay -A "$d/assets" -I "$JAR" \
  --rename-manifest-package "$2" --min-sdk-version 23 --target-sdk-version 34 --version-code "$CODE" --version-name "$VER" -F "$d/u.apk"
 (cd "$W" && zip -q "$d/u.apk" classes.dex)
 zipalign -f -p 4 "$d/u.apk" "$d/a.apk"
 apksigner sign --ks "$KEYSTORE" --ks-type PKCS12 --ks-pass "file:$KEYPASS_FILE" --min-sdk-version 23 --v4-signing-enabled false --out "$OUT/$3-$VER.apk" "$d/a.apk"
}
one mother ir.hamrahmadar.app2 HamrahMadar
one midwife ir.hamrahmadar.midwife2 HamrahMama
