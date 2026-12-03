#!/usr/bin/env python3
"""Independent source OCR catches likely omitted paragraphs without editing text."""
import concurrent.futures, json, re, subprocess, collections
from pathlib import Path
from typeset_book import ROOT,atomic

def audit(path):
    doc=json.loads(path.read_text());v=doc['volume'];n=doc['page']
    out=ROOT/'tmp/typeset/source-text'/v/f'{n:03d}.json';out.parent.mkdir(parents=True,exist_ok=True)
    if not out.exists():subprocess.run([str(ROOT/'tmp/typeset/audit-source-text'),str(ROOT/doc['source']['asset']),str(out)],check=True,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    rows=json.loads(out.read_text());source=''.join(x['text'] for x in rows if x['confidence']>=.35 and x['bbox'][1]>.04 and x['bbox'][3]<.96)
    chars=lambda s:collections.Counter(re.findall(r'[\u4e00-\u9fff]',s))
    original=chars(source);typed=chars(doc['markdown']);matched=sum((original&typed).values());total=sum(original.values())
    ratio=matched/max(total,1)
    # A character-bag comparison is only a coverage alarm, not a correctness proof.
    return {'volume':v,'page':n,'sourceCJK':total,'matchedCJK':matched,'ratio':round(ratio,3),'reviewNeeded':total>100 and ratio<.78,'uncertain':doc.get('uncertain',[])}

if __name__=='__main__':
    paths=sorted((ROOT/'book/typeset').glob('*/*.json'));rows=[];errors=[]
    with concurrent.futures.ThreadPoolExecutor(max_workers=3)as pool:
        jobs={pool.submit(audit,p):p for p in paths}
        for job in concurrent.futures.as_completed(jobs):
            try:rows.append(job.result())
            except Exception as e:errors.append({'file':str(jobs[job].relative_to(ROOT)),'error':str(e)})
            atomic(ROOT/'tmp/typeset/source-audit-progress.json',{'total':len(paths),'done':len(rows),'errors':errors})
    rows.sort(key=lambda r:(r['volume'],r['page']))
    atomic(ROOT/'tmp/typeset/coverage-audit.json',{'pages':len(rows),'flagged':[r for r in rows if r['reviewNeeded']],'rows':rows,'errors':errors})
    print(json.dumps({'pages':len(rows),'flagged':[r for r in rows if r['reviewNeeded']],'errors':errors},ensure_ascii=False))
