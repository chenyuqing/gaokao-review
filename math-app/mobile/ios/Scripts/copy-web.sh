#!/bin/sh
set -eu
python3 "$SRCROOT/../../../chemistry-app/mobile/ios/Scripts/verify_runtime.py" --platform "$PLATFORM_NAME"
course_root="$SRCROOT/../.."
course_output="$TARGET_BUILD_DIR/$UNLOCALIZED_RESOURCES_FOLDER_PATH/Web"
rm -rf "$course_output"
mkdir -p "$course_output/assets/icons" "$course_output/vendor"
lite="${MATH_LITE:-0}"
if [ "$lite" = "1" ]; then
  python3 "$SRCROOT/../lite_index.py" --source "$course_root/index.html" --output "$course_output/index.html"
  assets="style.css visual.css visual-model.js visual-ui.js content.js learning-content.js knowledge-content.js knowledge-ui.js knowledge.css learning-map-data.js learning-map-model.js learning-map-ui.js learning-map.css learning-model.js learning-ui.js mock-content.js mock-model.js mock-ui.js progress.js app.js ios.js tutor.js tutor-personas.js tutor-model.js tutor-render.js tutor-transport.js tutor-settings.js tutor-images.js tutor-images.css manifest.webmanifest math-lite.js"
else
  cp "$course_root/index.html" "$course_output/index.html"
  assets="style.css visual.css visual-model.js visual-ui.js content.js textbook-data.js textbook-guide.js textbook-guide.css learning-content.js knowledge-content.js knowledge-ui.js knowledge.css learning-map-data.js learning-map-model.js learning-map-ui.js learning-map.css learning-model.js learning-ui.js mock-content.js mock-model.js mock-ui.js book.js book-text-index.js book-render.js book-text.js book-ui.js book-offline.js progress.js app.js ios.js tutor.js tutor-personas.js tutor-model.js tutor-render.js tutor-transport.js tutor-settings.js tutor-images.js tutor-images.css manifest.webmanifest"
fi
for asset in $assets; do
  cp "$course_root/$asset" "$course_output/$asset"
done
for icon in gaokao-math-1024.png tutor-avatar.png tutor-avatar-female.png; do
  cp "$course_root/assets/icons/$icon" "$course_output/assets/icons/$icon"
done
rsync -a --delete "$course_root/assets/learning-maps/" "$course_output/assets/learning-maps/"
rsync -a --delete "$course_root/vendor/" "$course_output/vendor/"


if [ "$lite" != "1" ]; then
  rsync -a --delete "$course_root/book/" "$course_output/book/"
fi
