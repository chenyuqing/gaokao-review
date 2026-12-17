#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
export DEVELOPER_DIR="${DEVELOPER_DIR:-/Applications/Xcode.app/Contents/Developer}"
configuration="${1:-release}"
swift build -c "$configuration" --product MoveQuest
binary_dir="$(swift build -c "$configuration" --show-bin-path)"
app_dir="${2:-$PWD/dist/跃境.app}"
mkdir -p "$app_dir/Contents/MacOS" "$app_dir/Contents/Resources"
cp "$binary_dir/MoveQuest" "$app_dir/Contents/MacOS/MoveQuest"
cp App/Info.plist "$app_dir/Contents/Info.plist"
cp App/AppIcon.icns "$app_dir/Contents/Resources/AppIcon.icns"
for bundle in "$binary_dir"/*.bundle; do
    if [ -d "$bundle" ]; then
        ditto "$bundle" "$app_dir/Contents/Resources/$(basename "$bundle")"
    fi
done
codesign --force --deep --sign - "$app_dir"
codesign --verify --deep --strict "$app_dir"
printf 'Built %s\n' "$app_dir"
