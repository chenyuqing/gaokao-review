"""Build local learning assets from the 2024 FLTRP Grade 7 volume 1."""
import hashlib
import json
import re
import subprocess
import sys
import tempfile
from pathlib import Path
import xml.etree.ElementTree as ET
from PIL import Image, ImageOps

root = Path(__file__).resolve().parent
assets = root/'assets'
pages = assets/'pages'
audio = assets/'audio'
for directory in (pages,audio,root/'tmp/pdfs'):
    directory.mkdir(parents=True,exist_ok=True)

def run(*args, **opts):
    return subprocess.run([str(s) for s in args],check=True,**opts)

def book(source):
    with tempfile.TemporaryDirectory(dir=root/'tmp/pdfs') as td:
        temp=Path(td)
        run('pdftotext','-bbox-layout',source,temp/'book.xhtml',stderr=subprocess.PIPE)
        xml=(temp/'book.xhtml').read_bytes()
        tree=ET.fromstring(re.sub(rb'[\x00-\x08\x0b\x0c\x0e-\x1f]',b'',xml))
        sheets=tree.findall('.//{*}page')
        if len(sheets)!=178 or 'playground' not in ''.join(sheets[10].itertext()).lower():
            raise ValueError('Expected 2024 外研版七上 with Know your school on PDF page 11')
        # Positions are normalized to the full PDF page, not to the text block.
        data=[]
        for page in sheets:
            w,h=(float(page.get(k)) for k in ('width','height'))
            lines=[]
            for ln in page.findall('.//{*}line'):
                words=[]
                for item in ln.findall('{*}word'):
                    word=''.join(item.itertext()).strip()
                    if not word: continue
                    x,y,u,v=[float(item.get(k)) for k in ('xMin','yMin','xMax','yMax')]
                    words.append([word,*[round(n,5) for n in (x/w,y/h,(u-x)/w,(v-y)/h)]])
                if words: lines.append(words)
            data.append({'ratio':round(w/h,5),'lines':lines})
        digest=hashlib.sha256(source.read_bytes()).hexdigest()
        (assets/'book.js').write_text('window.BOOK='+json.dumps({'sha':digest,'pages':data},ensure_ascii=False,separators=(',',':'))+';\n')
        print('Text',len(data),'pages,',sum(len(l) for p in data for l in p['lines']),'tokens',flush=True)
        run('pdfimages','-f','11','-l','12','-png',source,temp/'pic')
        def pic(n): return Image.open(temp/f'pic-{n:03d}.png')
        school=Image.new('RGBA',(2650,1560))
        for i,n in enumerate([0,6]):
            leaf=pic(n).convert('RGBA')
            leaf.putalpha(pic(n+1).convert('L'))
            school.paste(leaf.resize((1325,1560),Image.Resampling.LANCZOS),(1325*i,0))
        school.save(assets/'campus.webp',quality=94,method=5)
        for i,n in enumerate([3,10,13,16]):
            avatar=ImageOps.fit(pic(n).convert('RGB'),(176,176))
            avatar.save(assets/f'face{i+1}.jpg',quality=95)
        run('pdftoppm','-scale-to','1800','-jpeg','-jpegopt','quality=87,optimize=y',source,pages/'p',stderr=subprocess.PIPE)
        for i in range(1,179):
            with Image.open(pages/f'p-{i:03d}.jpg') as im: im.verify()
        with Image.open(pages/'p-001.jpg') as cover:
            cover.thumbnail((1400,1400),Image.Resampling.LANCZOS)
            cover.save(assets/'cover.jpg', quality=93)
        print('Verified 178 pages')

def voices():
    lessons=json.loads((root/'campus.json').read_text())
    with tempfile.TemporaryDirectory(dir=root/'tmp/pdfs') as td:
        for i,part in enumerate(lessons['stops']):
            for j,(line,_) in enumerate(part['lines']):
                voice=['Daniel','Samantha','Daniel','Daniel','Samantha'][i]
                clip=Path(td)/'clip.aiff'
                run('say','-v',voice,'-r','143','-o',clip,line.replace('Building 2','Building Two'))
                run('ffmpeg','-loglevel','error','-y','-i',clip,'-ac','1','-b:a','80k',audio/f'{i}-{j}.mp3')
        for i,(word,*_) in enumerate(lessons['words']):
            clip=Path(td)/'word.aiff'
            run('say','-v','Daniel','-r','138','-o',clip,word)
            run('ffmpeg','-loglevel','error','-y','-i',clip,'-ac','1','-b:a','80k',audio/f'w{i}.mp3')
    print('Built',len(list(audio.glob('*.mp3'))),'clips')

if __name__=='__main__':
    if sys.argv[1]=='voice': voices()
    else: book(Path(sys.argv[1]).resolve())
