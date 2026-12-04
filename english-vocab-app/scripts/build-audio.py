#!/usr/bin/env python3
"""Generate local British pronunciation, resumable, without third-party audio services."""
import concurrent.futures,json,subprocess,tempfile,time
from pathlib import Path
root=Path(__file__).resolve().parents[1]
words=json.loads((root/'data/words.json').read_text());start=time.time()
def job(w):
 target=root/'assets/audio'/f"{w['id']}.m4a"
 if target.exists() and target.stat().st_size>1500:return
 with tempfile.TemporaryDirectory() as d:
  d=Path(d);(d/'word.txt').write_text(w['word']+'.')
  subprocess.run(['say','-v','Daniel','-r','145','-f',str(d/'word.txt'),'-o',str(d/'word.aiff')],check=True,stdout=subprocess.DEVNULL,stderr=subprocess.PIPE)
  subprocess.run(['ffmpeg','-y','-loglevel','error','-i',str(d/'word.aiff'),'-ac','1','-ar','24000','-c:a','aac','-b:a','40k',str(d/'word.m4a')],check=True,stdout=subprocess.DEVNULL,stderr=subprocess.PIPE)
  target.write_bytes((d/'word.m4a').read_bytes())
with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
 for i,_ in enumerate(pool.map(job,words),1):
  if i%100==0:print(i,'/',len(words),'elapsed',round(time.time()-start),flush=True)
print('DONE',len(words),'audio',sum(p.stat().st_size for p in (root/'assets/audio').glob('*.m4a')),flush=True)
