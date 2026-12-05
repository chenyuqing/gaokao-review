#!/bin/sh
set -eu
python3 "$SRCROOT/../../../chemistry-app/mobile/ios/Scripts/verify_runtime.py" --platform "$PLATFORM_NAME"
course_root="$SRCROOT/../.."
course_output="$TARGET_BUILD_DIR/$UNLOCALIZED_RESOURCES_FOLDER_PATH/Web"
mkdir -p "$course_output/assets/icons" "$course_output/vendor"
for asset in index.html style.css visual.css visual-model.js visual-ui.js content.js textbook-data.js textbook-guide.js textbook-guide.css learning-content.js learning-model.js learning-ui.js mock-content.js mock-model.js mock-ui.js book.js book-text-index.js book-render.js book-text.js book-ui.js book-offline.js progress.js app.js ios.js tutor.js tutor-personas.js tutor-model.js tutor-render.js tutor-transport.js tutor-settings.js tutor-images.js tutor-images.css manifest.webmanifest; do
  cp "$course_root/$asset" "$course_output/$asset"
done
for icon in gaokao-math-1024.png tutor-avatar.png tutor-avatar-female.png; do
  cp "$course_root/assets/icons/$icon" "$course_output/assets/icons/$icon"
done
rsync -a --delete "$course_root/vendor/" "$course_output/vendor/"


rsync -a --delete "$course_root/book/" "$course_output/book/"
