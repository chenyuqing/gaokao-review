"""Export the reference-conditioned Illo icon to web, iOS and Android assets."""
from pathlib import Path
import subprocess
import sys
from PIL import Image

root = Path(__file__).resolve().parents[1]
source = root.parent / 'branding/watermelon/assets/chinese-icon-illo-2026-12-05.png'
image = Image.open(source).convert('RGB')
if image.width != image.height:
    raise ValueError('The generated icon must be square; do not stretch it.')
image = image.resize((1024, 1024), Image.Resampling.LANCZOS)
for size in (192, 512, 1024):
    image.resize((size, size), Image.Resampling.LANCZOS).save(
        root / f'assets/icons/chinese-{size}.png', optimize=True)
image.save(root / 'mobile/ios/ChineseReview/Assets.xcassets/AppIcon.appiconset/AppIcon.png', optimize=True)
subprocess.run([sys.executable, str(root / 'mobile/android/export-icons.py')], check=True)
print('Exported Chinese icon: web, iOS, Android legacy and adaptive densities')
