#!/usr/bin/env python3
"""Generate AppIcon.icns matching the watermelon-book identity."""
from pathlib import Path
import subprocess
import tempfile
from PIL import Image, ImageDraw

root = Path(__file__).resolve().parent.parent
out_icns = root / 'App' / 'AppIcon.icns'

def draw_master(size=1024):
    img = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    pad = int(size * 0.07)
    r = int(size * 0.22)
    # Rounded squircle background
    d.rounded_rectangle([pad, pad, size - pad, size - pad], radius=r, fill=(244, 252, 248, 255), outline=(14, 142, 100, 35), width=max(2, size // 128))
    # Subtle warm highlight band
    cx, cy = size * 0.5, size * 0.52
    s = size * 0.0152
    def pt(x, y):
        return (cx + (x - 24) * s, cy + (y - 21) * s)
    # Outer green rind (book cover)
    d.polygon([pt(1, 5), pt(13, 3), pt(24, 11), pt(35, 3), pt(47, 5), pt(45, 32), pt(33, 32), pt(24, 40), pt(15, 32), pt(3, 32)], fill=(14, 142, 100, 255))
    # Crisp cream/mint inner rind pages
    d.polygon([pt(3, 2), pt(14, 1), pt(24, 9), pt(34, 1), pt(45, 2), pt(43, 27), pt(33, 28), pt(24, 36), pt(15, 28), pt(5, 27)], fill=(224, 247, 191, 255))
    # Coral red open book pages
    d.polygon([pt(6, 1), pt(15, 1), pt(23, 8), pt(23, 30), pt(15, 24), pt(8, 23)], fill=(255, 87, 94, 255))
    d.polygon([pt(42, 1), pt(33, 1), pt(25, 8), pt(25, 30), pt(33, 24), pt(40, 23)], fill=(255, 87, 94, 255))
    # Watermelon seeds
    for sx, sy in [(12, 10), (18, 18), (30, 12), (36, 18)]:
        px, py = pt(sx, sy)
        rx, ry = 1.6 * s, 2.5 * s
        d.ellipse([px - rx, py - ry, px + rx, py + ry], fill=(38, 52, 56, 255))
    return img

master = draw_master(1024)
with tempfile.TemporaryDirectory() as tmp:
    iconset = Path(tmp) / 'AppIcon.iconset'
    iconset.mkdir()
    specs = [
        ('icon_16x16.png', 16), ('icon_16x16@2x.png', 32),
        ('icon_32x32.png', 32), ('icon_32x32@2x.png', 64),
        ('icon_128x128.png', 128), ('icon_128x128@2x.png', 256),
        ('icon_256x256.png', 256), ('icon_256x256@2x.png', 512),
        ('icon_512x512.png', 512), ('icon_512x512@2x.png', 1024),
    ]
    for name, px in specs:
        master.resize((px, px), Image.Resampling.LANCZOS).save(iconset / name)
    subprocess.run(['iconutil', '-c', 'icns', str(iconset), '-o', str(out_icns)], check=True)
print('Generated', out_icns)
