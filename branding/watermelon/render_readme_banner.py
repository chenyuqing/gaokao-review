"""Compose the repository banner from the five approved application icons."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
ROOT = Path(__file__).resolve().parents[2]
OUT = Path(__file__).resolve().parent / 'assets'
OUT.mkdir(exist_ok=True)
SCALE = 2
canvas = Image.new('RGB', (1600*SCALE, 640*SCALE), '#F6F7ED')
draw = ImageDraw.Draw(canvas)
def font(size, latin=False):
    name = '/System/Library/Fonts/Avenir Next.ttc' if latin else '/System/Library/Fonts/STHeiti Medium.ttc'
    return ImageFont.truetype(name, round(size*SCALE))
def text(x,y,value,size,color='#174B38',latin=False):
    draw.text((x*SCALE,y*SCALE),value,font=font(size,latin),fill=color)
def box(rect,fill,radius=0,outline=None,width=1):
    draw.rounded_rectangle(tuple(v*SCALE for v in rect),radius=radius*SCALE,fill=fill,outline=outline,width=width*SCALE)
box((0,0,16,640),'#2E7052')
text(78,60,'XIGUA / GAOKAO',24,latin=True)
box((78,124,135,130),'#E56E60',3)
text(72,166,'西瓜高考',116)
text(78,320,'把难题拆开，把知识学透。',40)
for x,label in [(78,'先理解'),(272,'再练习'),(466,'隔天再想起')]:
    w=158 if x<400 else 236
    box((x,412,x+w,470),'#E4EDDA',29)
    text(x+25,425,label,25)
text(78,549,'五个独立应用，同一个随身助教。',27,'#526A5C')
icons=[('math-app/assets/icons/gaokao-math-1024.png',860,50),
       ('chemistry-app/assets/icons/gaokao-chemistry-1024.png',1100,50),
       ('physics-app/assets/icons/physics-1024.png',1340,50),
       ('english-app/assets/icons/english-1024.png',980,354),
       ('english-vocab-app/assets/icons/icon-1024.png',1220,354)]
for path,x,y in icons:
    size=210*SCALE
    image=Image.open(ROOT/path).convert('RGB').resize((size,size),Image.Resampling.LANCZOS)
    mask=Image.new('L',(size,size),0);ImageDraw.Draw(mask).rounded_rectangle((0,0,size-1,size-1),radius=36*SCALE,fill=255)
    canvas.paste(image,(x*SCALE,y*SCALE),mask)
canvas=canvas.resize((1600,640),Image.Resampling.LANCZOS)
canvas.save(OUT/'xigua-gaokao-banner.png',optimize=True)
print(OUT/'xigua-gaokao-banner.png')
