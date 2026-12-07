"""Copy shipped courseware into the Android assets directory."""
from pathlib import Path
import shutil
import os
import runpy

ROOT = Path(__file__).resolve().parent
COURSE = ROOT.parent.parent
OUTPUT = ROOT / "build/generated/web"
STANDARD_FILES = "index.html style.css visual.css visual-model.js visual-ui.js content.js textbook-data.js textbook-guide.js textbook-guide.css learning-content.js knowledge-content.js knowledge-ui.js knowledge.css learning-map-data.js learning-map-model.js learning-map-ui.js learning-map.css learning-model.js learning-ui.js mock-content.js mock-model.js mock-ui.js book.js book-text-index.js book-render.js book-text.js book-ui.js book-offline.js progress.js app.js ios.js tutor.js tutor-personas.js tutor-model.js tutor-render.js tutor-transport.js tutor-settings.js tutor-images.js tutor-images.css manifest.webmanifest".split()
LITE_FILES = "index.html style.css visual.css visual-model.js visual-ui.js content.js learning-content.js knowledge-content.js knowledge-ui.js knowledge.css learning-map-data.js learning-map-model.js learning-map-ui.js learning-map.css learning-model.js learning-ui.js mock-content.js mock-model.js mock-ui.js progress.js app.js ios.js tutor.js tutor-personas.js tutor-model.js tutor-render.js tutor-transport.js tutor-settings.js tutor-images.js tutor-images.css manifest.webmanifest math-lite.js".split()
ICONS = "gaokao-math-1024.png tutor-avatar.png tutor-avatar-female.png".split()
LITE = os.environ.get("MATH_LITE") == "1"
lite_index = runpy.run_path(str(ROOT.parent / "lite_index.py"))["render"]

if OUTPUT.exists():
    shutil.rmtree(OUTPUT)
(OUTPUT / "assets/icons").mkdir(parents=True)
for name in (LITE_FILES if LITE else STANDARD_FILES):
    if name == "math-lite.js":
        shutil.copy2(COURSE / name, OUTPUT / name)
    elif name == "index.html" and LITE:
        (OUTPUT / name).write_text(lite_index((COURSE / name).read_text()), encoding="utf-8")
    else:
        shutil.copy2(COURSE / name, OUTPUT / name)
for name in ICONS:
    shutil.copy2(COURSE / "assets/icons" / name, OUTPUT / "assets/icons" / name)
shutil.copytree(COURSE / "assets/learning-maps", OUTPUT / "assets/learning-maps", ignore=shutil.ignore_patterns(".DS_Store", "._*"))
shutil.copytree(COURSE / "vendor", OUTPUT / "vendor", ignore=shutil.ignore_patterns(".DS_Store", "._*"))
if not LITE:
    shutil.copytree(COURSE / "book", OUTPUT / "book", ignore=shutil.ignore_patterns(".DS_Store", "._*"))
print("Staged", sum(p.is_file() for p in OUTPUT.rglob("*")), "courseware assets", "(lite)" if LITE else "(standard)")
