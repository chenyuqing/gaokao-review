#!/usr/bin/env python3
"""Render every supplied PDF page faithfully; no OCR math is used as an answer key."""
import argparse, concurrent.futures, hashlib, io, json, subprocess, tempfile
from pathlib import Path
from PIL import Image

def render(task):
    pdf, page, out = task
    target=out/f'{page:03d}.webp'
    if target.exists():
        with Image.open(target) as im:
            im.verify()
        return page, target.stat().st_size
    result=subprocess.run(['pdftoppm','-f',str(page),'-l',str(page),'-r','210','-singlefile','-png',str(pdf)],check=True,stdout=subprocess.PIPE,stderr=subprocess.PIPE)
    with Image.open(io.BytesIO(result.stdout)) as image:
        # Preserve color for figures and callouts; original scan is about 217 dpi.
        image.convert('RGB').save(target,format='WEBP',quality=87,method=6)
    return page,target.stat().st_size

def main():
    parser=argparse.ArgumentParser();parser.add_argument('pdf',type=Path);parser.add_argument('--output',type=Path,default=Path('math-app/book/pages'));parser.add_argument('--workers',type=int,default=4);args=parser.parse_args()
    pdf=args.pdf.resolve();args.output.mkdir(parents=True,exist_ok=True)
    info=subprocess.check_output(['pdfinfo',str(pdf)],text=True)
    count=int(next(line.split(':')[1] for line in info.splitlines() if line.startswith('Pages:')))
    sizes={}
    with concurrent.futures.ThreadPoolExecutor(max_workers=args.workers) as pool:
        for page,size in pool.map(render,[(pdf,n,args.output) for n in range(1,count+1)]):
            sizes[str(page)]=size
            if page%20==0 or page==count:print(f'{page}/{count} pages ready',flush=True)
    manifest={'source':pdf.name,'sourceSha256':hashlib.sha256(pdf.read_bytes()).hexdigest(),'pageCount':count,'dpi':210,'format':'webp','quality':87,'bytes':sum(sizes.values()),'pageBytes':sizes}
    (args.output.parent/'manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n')
    print(f'Total: {manifest["bytes"]/1024/1024:.1f} MiB',flush=True)
if __name__=='__main__':main()
