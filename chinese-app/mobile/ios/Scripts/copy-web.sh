#!/bin/sh
set -eu
python3 "$SRCROOT/../../../chemistry-app/mobile/ios/Scripts/verify_runtime.py" --platform "$PLATFORM_NAME"
python3 "$SRCROOT/../../scripts/stage-web.py" "$TARGET_BUILD_DIR/$UNLOCALIZED_RESOURCES_FOLDER_PATH/Web"
