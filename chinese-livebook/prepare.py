from pathlib import Path
from subprocess import run
from PIL import Image
import argparse

parser = argparse.ArgumentParser(description='从统编版一年级语文上册提取本地课堂素材')
parser.add_argument('pdf', nargs='?', type=Path,
                    default=Path(__file__).resolve().parents[2]/'广东教材2026/小学/一年级/语文_一年级上册_统编版.pdf')
parser.add_argument('--reuse', action='store_true', help='使用已提取的本地原页和插图')
args = parser.parse_args()
source = args.pdf.expanduser().resolve()
if not args.reuse and not source.is_file():
    parser.error('请指定教材 PDF 路径，例如 npm run pages -- "/path/to/语文_一年级上册_统编版.pdf"')
for folder in ('tmp/pdfs','assets/pages','assets/art'):
    Path(folder).mkdir(parents=True,exist_ok=True)
if not args.reuse:
    for start,end in [(1,77),(89,118)]:
        run(['pdftoppm','-f',str(start),'-l',str(end),'-scale-to','1680','-jpeg','-jpegopt','quality=88',source,'assets/pages/page'],check=True)
    run(['pdftoppm','-f','78','-l','88','-scale-to','1900','-jpeg','-jpegopt','quality=93',source,'assets/pages/page'],check=True)
    run(['pdftoppm','-singlefile','-f','1','-scale-to','900','-jpeg',source,'assets/cover'],check=True)
    run(['pdfimages','-f','78','-l','88','-png',source,'tmp/pdfs/im'],check=True)

def pic(n):
    return Image.open(f'tmp/pdfs/im-{n:03}.png').convert('RGB')

def save(img,name):
    img.save('assets/art/'+name+'.jpg',quality=96,subsampling=0)

for n,key in [(0,'mountains'),(5,'plant'),(34,'sky'),(62,'meadow'),(67,'moon'),(70,'nut'),(27,'tidy'),(28,'desk')]:
    save(pic(n),key)
for n in range(57,61):
    save(pic(n),f'sign{n-57}')
scene=pic(36)
flag=scene.crop((80,52,245,185))
flag.putalpha(pic(37).convert('L').crop((80,52,245,185)))
flag.save('assets/art/flag.png')
scene.paste('white',(80,52,245,185))
save(scene,'children')
save(pic(25).crop((12,625,243,865)),'bag')
# Grid locations measured in the 760px page previews, including the printed red stroke sequence.
for n,chars,x,y,gap in [(78,'云雨虫山水',[102,289],452,70.5),(80,'力男土木心',[104,292],157,69.5),
                         (82,'尺本刀不少',[104,292],156,71.5),(84,'中五风立正',[104,292],425,70),
                         (85,'工厂门卫',[82,270],388,69)]:
    page=Image.open(f'assets/pages/page-{n:03}.jpg')
    for j,c in enumerate(chars):
        l=x[j%2]
        t=y+j//2*gap
        save(page.crop(tuple(round(v*2.5) for v in (l-2,t-21,l+166,t+43))),'grid-'+c)
