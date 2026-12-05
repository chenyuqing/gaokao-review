"""Resize the Biology artwork; does not call an image service."""
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent
image = Image.open(ROOT.parent.parent / "assets/icons/biology-1024.png").convert("RGB")
background = image.getpixel((0, 0))
adaptive = Image.new("RGB", (432, 432), background)
adaptive.paste(image.resize((232, 232), Image.Resampling.LANCZOS), (100, 100))
# Match the system mask's background to the image padding.
color = '#%02x%02x%02x' % background
(ROOT / 'app/src/main/res/values/colors.xml').write_text(
    f'<resources><color name="icon_background">{color}</color></resources>\n')
for density, scale in {"mdpi": 1, "hdpi": 1.5, "xhdpi": 2, "xxhdpi": 3, "xxxhdpi": 4}.items():
    for kind, source, size in (("mipmap", image, 48), ("drawable", adaptive, 108)):
        folder = ROOT / f"app/src/main/res/{kind}-{density}"
        folder.mkdir(parents=True, exist_ok=True)
        name = "ic_launcher.png" if kind == "mipmap" else "watermelon_foreground.png"
        source.resize((round(size * scale),) * 2, Image.Resampling.LANCZOS).save(folder / name)
