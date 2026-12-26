#!/usr/bin/env bash
# Builds the separate Owner app. Runs on GitHub after the main APK. Changes only the build copy.
set -euo pipefail
V="$(node -p "require('./package.json').version")"
export VITE_APP_MODE=owner
npm run build
cp -r owner/res/* android/app/src/main/res/
sed -i 's/applicationId "ng.com.yalerima.yaksflow"/applicationId "ng.com.yalerima.yaksowner"/' android/app/build.gradle
sed -i 's#<string name="app_name">.*</string>#<string name="app_name">Yaks Owner</string>#; s#<string name="title_activity_main">.*</string>#<string name="title_activity_main">Yaks Owner</string>#' android/app/src/main/res/values/strings.xml
sed -i 's/"appId": "ng.com.yalerima.yaksflow"/"appId": "ng.com.yalerima.yaksowner"/; s/"appName": "Yaks Trading Flow"/"appName": "Yaks Owner"/' capacitor.config.json
sed -i 's#<color name="ic_launcher_background">.*</color>#<color name="ic_launcher_background">\#08080C</color>#' android/app/src/main/res/values/ic_launcher_background.xml
sed -i 's#<item name="android:statusBarColor">.*</item>#<item name="android:statusBarColor">\#08080C</item>#; s#<item name="android:navigationBarColor">.*</item>#<item name="android:navigationBarColor">\#08080C</item>#' android/app/src/main/res/values/styles.xml
npx cap sync android
cd android && ./gradlew assembleDebug --no-daemon
cd ..
cp android/app/build/outputs/apk/debug/app-debug.apk "yaks-owner-v$V-debug.apk"
