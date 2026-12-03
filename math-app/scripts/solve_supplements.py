#!/usr/bin/env python3
"""Resume missing-answer supplements with a separate source-aware review pass."""
import argparse, concurrent.futures, hashlib, json, subprocess, time
from pathlib import Path
from typeset_book import ROOT, atomic, call_model

def catalog():
    js="const fs=require('fs'),vm=require('vm');const c={};vm.runInNewContext(fs.readFileSync('book.js','utf8')+';globalThis.B=MathBook',c);console.log(JSON.stringify(c.B.units.filter(u=>u.answerMissing||u.volumeId===\"extension\"||u.reading).map(u=>({...u,reading:c.B.reading(u)}))));"
    return json.loads(subprocess.check_output(['node','-e',js],cwd=ROOT))

def sources(u):
    r=u['reading'];paths=[ROOT/'book/typeset'/r['volumeId']/f'{n:03d}.json' for n in range(r['start'],r['end']+1)]
    if not all(p.exists() for p in paths):return None
    docs=[json.loads(p.read_text()) for p in paths]
    # Crop paths and vector-render metadata change without changing the problem.
    # Source bytes and transcribed conditions determine solution validity.
    return docs,hashlib.sha256(''.join(d['markdown']+d['source']['sha256'] for d in docs).encode()).hexdigest()

def solve(u,prepared,model='group/steady-1',review_model=None):
    docs,digest=prepared;target=ROOT/'book/supplements'/(u['id']+'.json')
    if target.exists():
        d=json.loads(target.read_text())
        if d.get('source',{}).get('digest')==digest and d.get('review',{}).get('status')=='model-cross-checked':return 'cached',u['id']
    source='\n\n'.join(f'【{d["volume"]} PDF 第{d["page"]}页】\n'+d['markdown'] for d in docs)
    images=[ROOT/d['source']['asset'] for d in docs if d.get('figures') or d.get('uncertain')]
    instruction=r'''你是高中数学解题教师。为当前讲次完整编写独立补充解答，不可假称原书答案。
逐题检查下列实际页面：知识梳理的填空、自我诊断、例题、训练、选择、填空、解答题均需覆盖，按原题号和PDF页码分组。只解当前讲次的题目，页首和页尾属于其他讲次的内容不纳入本节，不要将相邻讲次的残题列为本节无法解答。跨页缺前提或无法看清的题只能列入unresolved，不得编造条件。图形按原图相对位置、实虚线和标注理解。不要重画图。
每题给结论和推导，选择题解释关键排除原因，解答题完整写步骤与取值限制。标明原题标签并保留必要题干便于定位。数学只用$...$及$$...$$的KaTeX兼容LaTeX，绝对值用\lvert\rvert。不要用外部图片。所有数值算清楚，二次根号符号、参数范围、退化边界必须校验。
只输出JSON: {"markdown":"完整独立解答","questionIds":["PDF页:原题号"],"unresolved":["无法确定的题目及原因"],"checks":["独立验证或代回计算的具体数值结果"]}。
'''
    prompt=instruction+'\n讲次：'+u['title']+'\n'+source
    checkpoint=ROOT/'tmp/typeset/solution-drafts'/(u['id']+'-candidate.json')
    saved=json.loads(checkpoint.read_text()) if checkpoint.exists() else {}
    if saved.get('digest')==digest:
        candidate,meta=saved['candidate'],saved['meta']
    else:
        candidate,meta=call_model(prompt,images,model=model,tokens=28000,timeout=420,effort='low')
        atomic(checkpoint,{'digest':digest,'candidate':candidate,'meta':meta})
    if not isinstance(candidate.get('markdown'),str) or not candidate.get('questionIds'):raise ValueError('Missing solution structure '+u['id'])
    reviewprompt=r'''你是独立数学审校。必须重新计算而非仅赞同候选答案，逐题核验题目覆盖、转录条件、每一步推理与最终答案。依据源页面核对图形及OCR。特别检查漏题、选项字母、反三角解、边界、概率与面积符号。发现错误直接修正并输出完整最终解答；不可省略正确部分。保留候选的questionIds格式，仅当原题确实对应错误才修改。对无法独立确定的本节题目标为unresolved，不纳入其他讲次的残题。只输出JSON {"markdown":"完整修订后的解答，含无误题目", "questionIds":["PDF页:原题号"], "unresolved":[], "checks":["逐题独立计算结论"], "corrections":["修正原因"]}。数学用$...$和$$...$$，不外链图片。
'''
    reviewed,reviewmeta=call_model(reviewprompt+'\n讲次：'+u['title']+'\n原文：\n'+source+'\n候选解答：\n'+json.dumps(candidate,ensure_ascii=False),images,model=review_model or model,tokens=30000,timeout=420,effort='low')
    if not isinstance(reviewed.get('markdown'),str) or not reviewed.get('questionIds'):raise ValueError('Missing review '+u['id'])
    draft=ROOT/'tmp/typeset/solution-drafts'/(u['id']+'.json');atomic(draft,{'candidate':candidate,'review':reviewed,'models':[meta,reviewmeta]})
    missing=set(candidate['questionIds'])-set(reviewed['questionIds'])
    unresolved=reviewed.get('unresolved',[])
    if missing:unresolved+=['复核可能遗漏：'+x for x in sorted(missing)]
    document={'schema':1,'kind':'solution','unitId':u['id'],'markdown':reviewed['markdown'],'figures':[],'uncertain':unresolved,'questionIds':reviewed['questionIds'],'checks':reviewed.get('checks',[]),'source':{'digest':digest,'pages':[{'volume':d['volume'],'page':d['page'],'sha256':d['source']['sha256']} for d in docs]},'provenance':{'method':'independent-supplement','originalAnswer':False,'solver':meta,'reviewer':reviewmeta},'review':{'status':'draft' if unresolved else 'model-cross-checked','corrections':reviewed.get('corrections',[]),'unresolved':unresolved}}
    atomic(target,document)
    return 'draft' if unresolved else 'done',u['id']

def main():
    p=argparse.ArgumentParser();p.add_argument('--workers',type=int,default=2);p.add_argument('--watch',action='store_true')
    p.add_argument('--model',default='group/steady-1');p.add_argument('--review-model');p.add_argument('--idle-timeout',type=int,default=900)
    args=p.parse_args()
    units=catalog();done=set();errors={};active={};attempts={};report=ROOT/'tmp/typeset/solutions-progress.json'
    last_progress=time.monotonic();last_ready=-1
    with concurrent.futures.ThreadPoolExecutor(max_workers=args.workers)as pool:
        while True:
            for future,u in list(active.items()):
                if not future.done():continue
                del active[future]
                last_progress=time.monotonic()
                try:
                    state,id=future.result();done.add(id);errors.pop(id,None);print(state,id,flush=True)
                except Exception as e:errors[u['id']]=str(e);print(u['id'],str(e),flush=True)
            available=[];waiting=[];exhausted=[]
            for u in units:
                if u['id'] in done or any(x['id']==u['id'] for x in active.values()):continue
                if attempts.get(u['id'],0)>=3:exhausted.append(u['id']);continue
                prepared=sources(u)
                if prepared:available.append((u,prepared))
                else:waiting.append(u['id'])
            ready=len(units)-len(waiting)
            if ready!=last_ready:last_ready=ready;last_progress=time.monotonic()
            while available and len(active)<args.workers:
                u,prepared=available.pop(0);attempts[u['id']]=attempts.get(u['id'],0)+1;active[pool.submit(solve,u,prepared,args.model,args.review_model)]=u
            atomic(report,{'total':len(units),'completed':len(done),'active':[u['id']for u in active.values()],'waitingForSource':waiting,'exhausted':exhausted,'errors':errors})
            if len(done)==len(units):break
            if not args.watch and not active and not available:break
            if not active and not available and (not waiting or time.monotonic()-last_progress>=args.idle_timeout):
                print('Stopped: unresolved source or exhausted retries; see solutions-progress.json',flush=True);break
            time.sleep(5)
if __name__=='__main__':main()
