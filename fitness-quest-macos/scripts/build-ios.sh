#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
export DEVELOPER_DIR="${DEVELOPER_DIR:-/Applications/Xcode.app/Contents/Developer}"
configuration="${1:-Release}"
device="${2:-}"
args=(-project iOS/MoveQuestIOS.xcodeproj -scheme MoveQuestIOS -configuration "$configuration" -derivedDataPath .build/ios)
if [[ -n "$device" ]]; then
    xcodebuild "${args[@]}" -destination "id=$device" -allowProvisioningUpdates build
else
    xcodebuild "${args[@]}" -destination 'generic/platform=iOS' CODE_SIGNING_ALLOWED=NO build
fi
