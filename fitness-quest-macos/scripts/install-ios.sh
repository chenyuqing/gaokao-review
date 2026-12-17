#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
export DEVELOPER_DIR="${DEVELOPER_DIR:-/Applications/Xcode.app/Contents/Developer}"
device="${1:?Pass the paired iPhone device ID from xcrun devicectl list devices}"
configuration="${2:-Release}"
scripts/build-ios.sh "$configuration" "$device"
app_path=".build/ios/Build/Products/$configuration-iphoneos/MoveQuestIOS.app"
bundle_id=$(/usr/libexec/PlistBuddy -c 'Print CFBundleIdentifier' "$app_path/Info.plist")
xcrun devicectl device install app --device "$device" "$app_path"
xcrun devicectl device process launch --device "$device" --terminate-existing "$bundle_id"
