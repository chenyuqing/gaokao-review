"""Copy only shipped courseware into the Android assets directory."""
from pathlib import Path
import shutil

ROOT = Path(__file__).resolve().parent
COURSE = ROOT.parent.parent
OUTPUT = ROOT / "build/generated/web"
FILES = "index.html style.css visual.css visual-model.js visual-ui.js content.js textbook-data.js textbook-guide.js textbook-guide.css learning-content.js learning-model.js learning-ui.js mock-content.js mock-model.js mock-ui.js book.js book-text-index.js book-render.js book-text.js book-ui.js book-offline.js progress.js app.js ios.js tutor.js tutor-personas.js tutor-model.js tutor-render.js tutor-transport.js tutor-settings.js tutor-images.js tutor-images.css manifest.webmanifest".split()
ICONS = "gaokao-math-1024.png tutor-avatar.png tutor-avatar-female.png".split()

if OUTPUT.exists():
    shutil.rmtree(OUTPUT)
(OUTPUT / "assets/icons").mkdir(parents=True)
for name in FILES:
    shutil.copy2(COURSE / name, OUTPUT / name)
for name in ICONS:
    shutil.copy2(COURSE / "assets/icons" / name, OUTPUT / "assets/icons" / name)
for name in ("vendor", "book"):
    shutil.copytree(COURSE / name, OUTPUT / name, ignore=shutil.ignore_patterns(".DS_Store", "._*"))
print("Staged", sum(p.is_file() for p in OUTPUT.rglob("*")), "courseware assets")
