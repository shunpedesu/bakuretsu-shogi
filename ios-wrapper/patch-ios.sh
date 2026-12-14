#!/bin/sh
# `npx cap add ios` の直後に実行する。Info.plist に必須キーを追加する。
set -e
P="ios/App/App/Info.plist"
B=/usr/libexec/PlistBuddy
add() { $B -c "Add :$1 $2 $3" "$P" 2>/dev/null || $B -c "Set :$1 $3" "$P"; }
# 表示バージョンは www/js/release.js の version に合わせる
VER=$(sed -n "s/.*version: '\([0-9.]*\)'.*/\1/p" ../www/js/release.js | head -1)
add CFBundleShortVersionString string "${VER:-0.1.0}"
add CFBundleDevelopmentRegion string "ja"
$B -c "Print :CFBundleLocalizations" "$P" >/dev/null 2>&1 || $B -c "Add :CFBundleLocalizations array" "$P"
$B -c "Print :CFBundleLocalizations:0" "$P" >/dev/null 2>&1 || $B -c "Add :CFBundleLocalizations:0 string ja" "$P"
add ITSAppUsesNonExemptEncryption bool false
add UIRequiresFullScreen bool true
# 縦向きのみ
$B -c "Delete :UISupportedInterfaceOrientations" "$P" 2>/dev/null || true
$B -c "Add :UISupportedInterfaceOrientations array" "$P"
$B -c "Add :UISupportedInterfaceOrientations:0 string UIInterfaceOrientationPortrait" "$P"
sed -i '' -E "s/platform :ios, '[0-9.]+'/platform :ios, '15.0'/" ios/App/Podfile
sed -i '' -E 's/IPHONEOS_DEPLOYMENT_TARGET = [0-9.]+;/IPHONEOS_DEPLOYMENT_TARGET = 15.0;/g' ios/App/App.xcodeproj/project.pbxproj
# iPhone と iPad の両方（iPad でも拡大表示でなく全画面で動かす）
sed -i '' -E 's/TARGETED_DEVICE_FAMILY = "?[0-9,]+"?;/TARGETED_DEVICE_FAMILY = "1,2";/g' ios/App/App.xcodeproj/project.pbxproj
$B -c "Delete :UISupportedInterfaceOrientations~ipad" "$P" 2>/dev/null || true
$B -c "Add :UISupportedInterfaceOrientations~ipad array" "$P"
$B -c "Add :UISupportedInterfaceOrientations~ipad:0 string UIInterfaceOrientationPortrait" "$P"
$B -c "Add :UISupportedInterfaceOrientations~ipad:1 string UIInterfaceOrientationPortraitUpsideDown" "$P"
echo "patched (version ${VER})"
