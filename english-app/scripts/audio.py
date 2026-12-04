#!/usr/bin/env python3
"""Generate bundled original training audio with an installed macOS English voice."""
from pathlib import Path
import concurrent.futures,json,subprocess,tempfile
root=Path(__file__).resolve().parents[1]
data=json.loads(subprocess.check_output(['node','-e','console.log(JSON.stringify(require('+json.dumps(str(root/'content.js'))+')))'],text=True))
jobs=[(w['audio'],w['word']+'.') for w in data['vocabulary']]
for l in data['listening']:
 text=l['script'].replace('Lucy: ','').replace('Daniel: ','')
 jobs.append((l['audio'],text))
def generate(job):
 name,text=job;target=root/name
 with tempfile.TemporaryDirectory() as d:
  source=Path(d)/'speech.txt';source.write_text(text);aiff=Path(d)/'speech.aiff'
  subprocess.run(['say','-v','Daniel','-r','145','-f',str(source),'-o',str(aiff)],check=True)
  subprocess.run(['ffmpeg','-y','-hide_banner','-loglevel','error','-i',str(aiff),'-c:a','aac','-b:a','64k',str(target)],check=True)
 return name
with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
 for name in pool.map(generate,jobs):print(name,flush=True)
