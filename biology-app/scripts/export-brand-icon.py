"""Export the reference-conditioned Illo icon to web, iOS and Android assets."""
from pathlib import Path
import subprocess
import sys
from PIL import Image

root = Path(__file__).resolve().parents[1]
source = root.parent / 'branding/watermelon/assets/biology-icon-yellow-title-2026-12-05.png'
image = Image.open(source).convert('RGB')
if image.width != image.height:
    raise ValueError('The generated icon must be square; do not stretch it.')
image = image.resize((1024, 1024), Image.Resampling.LANCZOS)
for size in (192, 512, 1024):
    image.resize((size, size), Image.Resampling.LANCZOS).save(
        root / f'assets/icons/biology-{size}.png', optimize=True)
image.save(root / 'mobile/ios/BiologyReview/Assets.xcassets/AppIcon.appiconset/AppIcon.png', optimize=True)
subprocess.run([sys.executable, str(root / 'mobile/android/export-icons.py')], check=True)
print('Exported biology icon: web, iOS, Android legacy and adaptive densities')
