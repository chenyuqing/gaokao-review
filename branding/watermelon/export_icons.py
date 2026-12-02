"""Export the approved Illo artwork to mobile icon assets (requires Pillow)."""
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
RES = ROOT / "chemistry-app/mobile/android/app/src/main/res"
SCALES = {"mdpi": 1, "hdpi": 1.5, "xhdpi": 2, "xxhdpi": 3, "xxxhdpi": 4}


def export(subject):
    folder = ROOT / f"{subject}-app/assets/icons"
    image = Image.open(folder / f"gaokao-{subject}-generated.png").convert("RGB")
    if image.width != image.height:
        raise ValueError("The generated icon must be square; do not stretch it")
    image = image.resize((1024, 1024), Image.Resampling.LANCZOS)
    image.save(folder / f"gaokao-{subject}-1024.png", optimize=True)
    if subject != "chemistry":
        return
    image.save(ROOT / "chemistry-app/mobile/ios/Chemistry/Assets.xcassets/AppIcon.appiconset/AppIcon.png", optimize=True)
    # Android's adaptive foreground is 108dp; keep both title and vine inside
    # the central circular mask. Extend the cream ground behind the artwork.
    adaptive = Image.new("RGB", (432, 432), image.getpixel((0, 0)))
    artwork = image.resize((232, 232), Image.Resampling.LANCZOS)
    adaptive.paste(artwork, (100, 100))
    for density, scale in SCALES.items():
        legacy = RES / f"mipmap-{density}/ic_launcher.png"
        foreground = RES / f"drawable-{density}/watermelon_foreground.png"
        legacy.parent.mkdir(parents=True, exist_ok=True)
        foreground.parent.mkdir(parents=True, exist_ok=True)
        size = round(48 * scale)
        image.resize((size, size), Image.Resampling.LANCZOS).save(legacy)
        size = round(108 * scale)
        adaptive.resize((size, size), Image.Resampling.LANCZOS).save(foreground)


if __name__ == "__main__":
    for subject in ("chemistry", "math"):
        export(subject)
