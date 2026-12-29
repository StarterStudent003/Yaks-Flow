#!/usr/bin/env bash
# Builds the separate Client app. Runs on GitHub after the main (administrator) APK. Changes only the build copy.
set -euo pipefail
V="$(node -p "require('./package.json').version")"
export VITE_APP_MODE=client
npm run build
sed -i 's/applicationId "ng.com.yalerima.yaksflow"/applicationId "ng.com.yalerima.yaksclient"/' android/app/build.gradle
sed -i 's#<string name="app_name">.*</string>#<string name="app_name">Yaks Client</string>#; s#<string name="title_activity_main">.*</string>#<string name="title_activity_main">Yaks Client</string>#' android/app/src/main/res/values/strings.xml
sed -i 's/"appId": "ng.com.yalerima.yaksflow"/"appId": "ng.com.yalerima.yaksclient"/; s/"appName": "Yaks Trading Flow"/"appName": "Yaks Client"/' capacitor.config.json
sed -i 's#<color name="ic_launcher_background">.*</color>#<color name="ic_launcher_background">\#1A0F08</color>#' android/app/src/main/res/values/ic_launcher_background.xml
sed -i 's#<item name="android:statusBarColor">.*</item>#<item name="android:statusBarColor">\#1A0F08</item>#; s#<item name="android:navigationBarColor">.*</item>#<item name="android:navigationBarColor">\#1A0F08</item>#' android/app/src/main/res/values/styles.xml
npx cap sync android
cd android && ./gradlew assembleDebug --no-daemon
cd ..
cp android/app/build/outputs/apk/debug/app-debug.apk "yaks-client-v$V-debug.apk"
