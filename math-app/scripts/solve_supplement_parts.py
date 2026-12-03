#!/usr/bin/env python3
"""Generate and separately review explicitly enumerated question groups."""
import argparse
import concurrent.futures
import hashlib
import json
import re
import time
from pathlib import Path
from solve_supplements import catalog, sources
from typeset_book import ROOT, atomic, call_model

VERSION = 1
INSTRUCTION = r'''你是高中数学教师。只解答指定题号，依据所附原页及文字核对条件。
每题保留必要题干、正确选项或最终结论、完整推导、取值限制和边界；解答题覆盖所有小问。
图形只按原图点位和标注理解，不补造条件。不输出图片。无法判断的条件或结论写入unresolved。
这是独立补充解答，不是原书答案。每个questionId必须逐字使用指定值，不能新增、合并或遗漏。
数学用$...$和$$...$$的KaTeX兼容LaTeX，绝对值用\lvert\rvert，JSON反斜线正确转义。
只输出JSON：{"answers":[{"questionId":"页码:题号","markdown":"此题完整解答","checks":["具体数值、代回或另一方法验证"],"unresolved":[]}]}。
'''
REVIEW = r'''你是独立数学审校。重新计算指定题目，不能仅认可候选。
逐题检查原页条件、选项、所有小问、推理、边界和最后结论，直接修正错误并输出每题完整最终解答。
保留指定questionId。若题面确实矛盾或无法独立确定答案，明确列入unresolved，不强行凑选项。
checks必须是该题具体复算结果。另可给每题corrections数组记录修改。输出与候选相同的answers JSON结构。
'''


def validate(result, expected):
    answers = result.get('answers')
    if not isinstance(answers, list):
        raise ValueError('Missing answers array')
    ids = [a.get('questionId') for a in answers if isinstance(a, dict)]
    if len(ids) != len(answers) or len(ids) != len(set(ids)) or set(ids) != set(expected):
        raise ValueError('Question coverage mismatch: ' + repr(ids))
    for answer in answers:
        if not isinstance(answer.get('markdown'), str) or len(answer['markdown'].strip()) < 30:
            raise ValueError('Missing full answer: ' + answer['questionId'])
        if re.search(r'[\x00-\x08\x0b\x0c\x0e-\x1f]', answer['markdown']):
            raise ValueError('Control character in answer')
        if not isinstance(answer.get('unresolved'), list) or not isinstance(answer.get('checks'), list):
            raise ValueError('Missing review evidence')
        if not answer['checks'] and not answer['unresolved']:
            raise ValueError('Unchecked answer: ' + answer['questionId'])
    return {a['questionId']: a for a in answers}


def validate_plan(unit, groups):
    ids = [qid for group in groups for qid in group]
    if not ids or len(ids) != len(set(ids)) or any(not group for group in groups):
        raise ValueError('Empty or duplicate questions in plan')
    for qid in ids:
        if not re.fullmatch(r'\d+:\d+', qid):
            raise ValueError('Expected PDF page:question number')
        page = int(qid.split(':')[0])
        if not unit['reading']['start'] <= page <= unit['reading']['end']:
            raise ValueError('Question outside unit source pages')
    return ids


def solve_part(unit, prepared, group, number, model):
    docs, digest = prepared
    key = {'version': VERSION, 'digest': digest, 'model': model, 'questions': group}
    folder = ROOT/'tmp/typeset/solution-parts'/unit['id']
    checkpoint = folder/f'{number:02d}.json'
    saved = json.loads(checkpoint.read_text()) if checkpoint.exists() else {}
    if saved.get('key') != key:
        saved = {'key': key}
    if saved.get('review'):
        validate(saved['review'], group)
        return saved
    pages = {int(q.split(':')[0]) for q in group}
    selected = [d for d in docs if d['page'] in pages]
    source = '\n\n'.join(f'【PDF第{d["page"]}页】\n{d["markdown"]}' for d in selected)
    images = [ROOT/d['source']['asset'] for d in selected]
    context = '\n讲次：' + unit['title'] + '\n只解这些题：' + json.dumps(group) + '\n原文：\n' + source
    for stage in ['candidate', 'review']:
        if saved.get(stage):
            validate(saved[stage], group)
            continue
        prompt = INSTRUCTION + context
        if stage == 'review':
            prompt += '\n' + REVIEW + '\n候选：\n' + json.dumps(saved['candidate'], ensure_ascii=False)
        for attempt in range(3):
            try:
                result, meta = call_model(prompt, images, model=model, tokens=16000, timeout=300, effort='low')
                validate(result, group)
                saved[stage], saved[stage+'Meta'] = result, meta
                atomic(checkpoint, saved)
                print(unit['id'], number, stage, ','.join(group), flush=True)
                break
            except Exception as error:
                print(unit['id'], number, stage, f'attempt {attempt+1}', str(error), flush=True)
                if attempt == 2:
                    raise
                time.sleep(3*(attempt+1))
    return saved


def merge(unit, prepared, groups, parts):
    docs, digest = prepared
    expected = sorted(validate_plan(unit, groups), key=lambda q: tuple(map(int, q.split(':'))))
    if sources(unit)[1] != digest:
        raise ValueError('Sources changed during generation; rerun to review updated text')
    answers, evidence = {}, []
    for group, part in zip(groups, parts):
        answers.update(validate(part['review'], group))
        evidence.append({'questionIds': group, 'solver': part['candidateMeta'], 'reviewer': part['reviewMeta']})
    unresolved = [qid + '：' + text for qid in expected for text in answers[qid]['unresolved']]
    markdown = '\n\n'.join(f'### PDF第{qid.split(":")[0]}页 · 第{qid.split(":")[1]}题\n\n'+answers[qid]['markdown'].strip() for qid in expected)
    document = {
        'schema': 1, 'kind': 'solution', 'unitId': unit['id'], 'markdown': markdown,
        'figures': [], 'uncertain': unresolved, 'questionIds': expected,
        'checks': [qid+'：'+s for qid in expected for s in answers[qid]['checks']],
        'source': {'digest': digest, 'pages': [{'volume': d['volume'], 'page': d['page'], 'sha256': d['source']['sha256']} for d in docs]},
        'provenance': {'method': 'independent-supplement-parts', 'originalAnswer': False, 'parts': evidence},
        'review': {'status': 'draft' if unresolved else 'model-cross-checked', 'unresolved': unresolved,
                   'corrections': [qid+'：'+s for qid in expected for s in answers[qid].get('corrections', [])]}}
    target = ROOT/'book/supplements'/(unit['id']+'.json')
    if target.exists():
        prior = json.loads(target.read_text())
        if prior.get('provenance', {}).get('method') != 'independent-supplement-parts':
            raise ValueError('Existing solution requires explicit review before replacement')
    atomic(target, document)
    print('merged', unit['id'], len(expected), document['review']['status'], flush=True)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--plan', type=Path, required=True)
    parser.add_argument('--workers', type=int, default=4)
    parser.add_argument('--model', default='group/steady-1')
    args = parser.parse_args()
    plan = json.loads(args.plan.read_text())
    units = {u['id']: u for u in catalog()}
    prepared = {}
    for uid, groups in plan.items():
        validate_plan(units[uid], groups)
        prepared[uid] = sources(units[uid])
        if not prepared[uid]:
            raise ValueError('Missing source: ' + uid)
    results, errors = {}, []
    with concurrent.futures.ThreadPoolExecutor(max_workers=args.workers) as pool:
        futures = {pool.submit(solve_part, units[uid], prepared[uid], group, i, args.model): (uid, i)
                   for uid, groups in plan.items() for i, group in enumerate(groups, 1)}
        for future in concurrent.futures.as_completed(futures):
            uid, i = futures[future]
            try:
                results[uid, i] = future.result()
            except Exception as error:
                errors.append({'unit': uid, 'part': i, 'error': str(error)})
            atomic(ROOT/'tmp/typeset/solution-parts-progress.json', {'totalParts': len(futures), 'completedParts': len(results), 'errors': errors})
    for uid, groups in plan.items():
        if all((uid, i) in results for i in range(1, len(groups)+1)):
            merge(units[uid], prepared[uid], groups, [results[uid, i] for i in range(1, len(groups)+1)])
    if errors:
        raise SystemExit('Some question groups failed; saved groups can be resumed')


if __name__ == '__main__':
    main()
