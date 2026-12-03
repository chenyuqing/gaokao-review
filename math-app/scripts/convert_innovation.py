#!/usr/bin/env python3
"""Typeset only the complete replacement lectures used by the course."""
import argparse, concurrent.futures, json
from typeset_book import ROOT, process, atomic

p=argparse.ArgumentParser()
p.add_argument('--model',default='group/steady-1')
p.add_argument('--workers',type=int,default=2)
args=p.parse_args()
replacement=json.loads((ROOT/'book/replacements.json').read_text())
pages=sorted({n for a,b in replacement['ranges'].values() for n in range(a+6,b+7)})
tasks=[('innovation',n,ROOT/'book/innovation/pages'/f'{n:03d}.webp',ROOT/'book/typeset/innovation'/f'{n:03d}.json') for n in pages]
status={'total':len(tasks),'done':0,'cached':0,'errors':[]}
with concurrent.futures.ThreadPoolExecutor(max_workers=args.workers) as pool:
    jobs=[pool.submit(process,t,args.model) for t in tasks]
    for job in concurrent.futures.as_completed(jobs):
        try:
            state,name=job.result();status[state]+=1;print(name,flush=True)
        except Exception as e:status['errors'].append(str(e));print(str(e),flush=True)
        atomic(ROOT/'tmp/typeset/innovation-progress.json',status)
print(json.dumps(status,ensure_ascii=False),flush=True)
