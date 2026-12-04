"""Local adaptation of the approved Xigua reference; no model generation claimed."""
from pathlib import Path
from PIL import Image,ImageDraw
root=Path(__file__).resolve().parents[1]
ref=Image.open(root.parent/'branding/watermelon/reference.jpg').convert('RGB')
w,h=ref.size
image=ref.crop((0,0,w//2,h//2)).resize((1024,1024),Image.Resampling.LANCZOS)
d=ImageDraw.Draw(image)
d.ellipse((688,688,970,970),fill='#1d5948',outline='#fff5de',width=14)
# A two-leaf seedling marks biology while preserving the original mascot.
d.line((830,886,830,788),fill='#f3e7ad',width=12)
d.ellipse((746,755,836,815),fill='#a8cd74')
d.ellipse((824,727,916,787),fill='#c4df96')
d.line((776,785,830,821),fill='#1d5948',width=5)
d.line((830,802,885,758),fill='#1d5948',width=5)
for size in (192,512,1024):image.resize((size,size),Image.Resampling.LANCZOS).save(root/f'assets/icons/biology-{size}.png')
image.save(root/'mobile/ios/BiologyReview/Assets.xcassets/AppIcon.appiconset/AppIcon.png')
