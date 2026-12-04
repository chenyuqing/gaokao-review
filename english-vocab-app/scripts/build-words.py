#!/usr/bin/env python3
# coding: utf-8
"""Build a pinned, attributed ECDICT gk subset. Source CSV is a build input, not shipped."""
import csv,hashlib,json,re,sys
from pathlib import Path
root=Path(__file__).resolve().parents[1]
source=Path(sys.argv[1]) if len(sys.argv)>1 else root.parent/'.mobile-tools/vocab-source'
meta=json.loads((source/'source.json').read_text())
# Original concise meanings for common function words; ECDICT sometimes lists homographs first.
overrides={'a':'art. 一；一个（用于辅音音素前）',
'an':'art. 一；一个（用于元音音素前）',
'the':'art. 这（那）个；这（那）些（定冠词）',
'will':'aux. 将；愿意；n. 意愿；意志',
'can':'modal v. 能；可以；n. 罐头',
'may':'modal v. 可能；可以',
'be':'v. 是；存在；成为',
'do':'v. 做；aux. 用于疑问、否定或强调',
'have':'v. 有；经历；aux. 构成完成时',
'to':'prep. 到；向；（不定式符号）',
'of':'prep. ……的；属于',
'as':'prep./conj. 作为；如同；当……时',
'that':'pron./det. 那；那个；conj. 引导从句',
'it':'pron. 它；用于指代时间、天气或作形式主语',
'at':'prep. 在（地点、时间）；以',
'in':'prep. 在……里；在……期间',
'on':'prep. 在……上；在（某一天）',
'for':'prep. 为了；给；达；conj. 因为',
'by':'prep. 通过；在……旁；不迟于',
'not':'adv. 不；没有',
'and':'conj. 和；并且',
'or':'conj. 或者；否则',
'but':'conj. 但是；prep. 除……以外',
'no':'det./adv. 没有；不',
'so':'adv. 如此；conj. 因此',
'up':'adv./prep. 向上；在高处',
'if':'conj. 如果；是否'}
priority='actually ability achieve adapt advantage affect afford allow approach attitude available avoid aware balance benefit challenge change choice compare concentrate confident consider contribute create curious decide develop difference discover effort encourage energy environment essential evidence experience explain express familiar focus goal improve include increase influence information knowledge method opportunity patient perform possible practice prefer prepare prevent process progress protect purpose realize reason recognize reduce reflect relationship remind require research respect responsible result review share significant solution strategy succeed support survive variety volunteer'.split()
order={w:i for i,w in enumerate(priority)}
rows=[]
with (source/'ecdict.csv').open() as f:
 for r in csv.DictReader(f):
  if 'gk' not in r['tag'].split():continue
  word=r['word'].strip();translation=r['translation'].replace('\\r',
'').replace('\\n',
'\n').strip()
  if word in overrides:translation=overrides[word]
  parts=[x.strip() for x in translation.splitlines() if x.strip()]
  primary=next((x for x in parts if not x.startswith('[')),parts[0] if parts else '')
  short=re.split(r'\s*\[',primary)[0].strip() or primary
  rows.append({'id':'w'+hashlib.sha256(word.encode()).hexdigest()[:12],'word':word,'phonetic':r['phonetic'].replace('ә',
'ə'),'meaning':short,'translation':'\n'.join(parts),'forms':r['exchange'],'level':'基础巩固' if 'zk' in r['tag'].split() else '高中进阶',
'rank':int(r['bnc']) if r['bnc'].isdigit() and int(r['bnc'])>0 else 999999})
rows.sort(key=lambda r:(order.get(r['word'],len(order)),r['rank'],r['word']))
assert len({r['id'] for r in rows})==len(rows)
assert all(r['meaning'] and r['word'] for r in rows)
for i,r in enumerate(rows):r['unit']=i//50+1
meta.update({'label':'ECDICT gk 标签词库',
'count':len(rows),'sourceSHA256':hashlib.sha256((source/'ecdict.csv').read_bytes()).hexdigest(),'selection':'Exact space-delimited gk tag; no coverage guarantee against an official Guangdong list.',
'license':'MIT',
'commonWordOverrides':list(overrides),'ordering':'Original starter selection, then BNC rank from source; not exam frequency.'})
(root/'data/words.json').write_text(json.dumps(rows,ensure_ascii=False,separators=(',',':')))
(root/'data/words.js').write_text('window.VOCAB_WORDS='+json.dumps(rows,ensure_ascii=False,separators=(',',':'))+';\n')
(root/'data/source.json').write_text(json.dumps(meta,ensure_ascii=False,indent=2)+'\n')
(root/'licenses/ECDICT-MIT.txt').write_bytes((source/'LICENSE').read_bytes())
print('words',len(rows),'units',max(r['unit'] for r in rows),'bytes',(root/'data/words.json').stat().st_size)
