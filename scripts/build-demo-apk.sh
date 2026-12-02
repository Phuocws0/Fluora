#!/usr/bin/env bash
set -euo pipefail

: "${EXPO_PUBLIC_API_URL:?Set the backend URL reachable from the test device before building.}"
: "${ANDROID_HOME:?Set ANDROID_HOME to the installed Android SDK.}"
repo_root=$(cd "$(dirname "$0")/.." && pwd)
node -e 'const u = new URL(process.env.EXPO_PUBLIC_API_URL); if (!["http:", "https:"].includes(u.protocol)) process.exit(1);'
cd "$repo_root/mobile"
npx expo prebuild --platform android --no-install
cd android
./gradlew assembleRelease --no-daemon --max-workers=2 "-PreactNativeArchitectures=${ANDROID_ABIS:-arm64-v8a}" -Porg.gradle.jvmargs=-Xmx3g
mkdir -p "$repo_root/artifacts/demo"
cp app/build/outputs/apk/release/app-release.apk "$repo_root/artifacts/demo/fluora-demo.apk"
cd "$repo_root"
sha256sum artifacts/demo/fluora-demo.apk > artifacts/demo/fluora-demo.apk.sha256
git rev-parse HEAD > artifacts/demo/source-commit.txt
printf '%s\n' "$EXPO_PUBLIC_API_URL" > artifacts/demo/backend-url.txt
printf 'Bundled demo APK: %s/artifacts/demo/fluora-demo.apk\n' "$repo_root"
