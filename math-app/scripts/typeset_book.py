#!/usr/bin/env python3
"""Resumable, source-addressed transcription of the user's mathematics books.

Uses the configured local vision gateway. Missing source bytes are never OCR'd.
Model output remains labelled as a transcription, not a verified answer key.
"""
import argparse, base64, concurrent.futures, hashlib, io, json, os, re
import subprocess, threading, time, urllib.request, urllib.error
from pathlib import Path
from PIL import Image, ImageOps, ImageEnhance

ROOT = Path(__file__).resolve().parents[1]
LOCK = threading.Lock()
PROMPT = r'''你是数学教材排版员。逐字完整转录当前扫描页，不总结、不解题、不补写看不见的内容。阅读顺序先左栏再右栏（答案页三栏则左、中、右）。保留全部标题、题号、选项、数值、推导、填空和表格；去掉重复页眉、页脚页码和装饰标识。题目跨页时保留本页部分，不自造前提。
所有数学符号用 LaTeX，行内 $...$，独立 $$...$$；不要把中文段落放在数学环境。表格用 Markdown；数学绝对值使用 \lvert 与 \rvert、集合分隔使用 \mid，避免竖线破坏表格。表格内换行只用 <br>。图形必须另行标注，不把整页当图片：只框真实函数图、几何图、统计图或示意图（图内标签完整保留，图外题干不可框入）。bbox为原始整页的0至1000归一化坐标[x0,y0,x1,y1]。正文放 ![图形说明](figure:fig1)。表格必须转文字，不能作为图片。
仅输出JSON对象，无代码围栏：{"markdown":"本页全部正文","figures":[{"id":"fig1","bbox":[0,0,1000,1000],"caption":"简短图形说明"}],"uncertain":["仅记录确实模糊无法识别的字词公式及位置"]}。不要省略末尾内容，不确定处正文标注【待核对】，不能猜测。'''

def atomic(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    temp = path.with_suffix(path.suffix + '.tmp')
    temp.write_text(json.dumps(data, ensure_ascii=False, indent=2) + '\n')
    temp.replace(path)

def parse_json(content):
    s = str(content).strip()
    if s.startswith('```'):
        s = re.sub(r'^```(?:json)?\s*|\s*```$', '', s)
    # Repair only single TeX escapes. A regex over every backslash would also
    # double the second slash of valid JSON, producing an invalid triple slash.
    fragment = s[s.index('{'):s.rindex('}') + 1]
    chunks, i, quoted = [], 0, False
    while i < len(fragment):
        ch = fragment[i]
        if ch == '"':
            quoted = not quoted
        if quoted and ch == '\\' and i + 1 < len(fragment):
            tail = fragment[i+1:]
            if tail[0] in ('\\', '"', '/'):
                chunks.append(fragment[i:i+2]); i += 2; continue
            command = re.match(r'[A-Za-z]+', tail)
            is_tex = command and command.group() in {
                'frac','begin','beta','bar','boxed','boldsymbol','binom','big','bigl','bigr',
                'text','textit','textbf','mathrm','mathbf','mathbb','mathcal','theta','times',
                'triangle','triangleq','tan','tfrac','to','tilde','top','tau',
                'right','rvert','rangle','rm','rho','rightarrow','rbrace',
                'neq','ne','not','neg','nabla','nu','forall',
            }
            valid = tail[0] in 'bfnrt' or re.match(r'u[0-9a-fA-F]{4}', tail)
            if is_tex or not valid:
                chunks.append('\\\\'); i += 1; continue
            chunks.append(fragment[i:i+2]); i += 2; continue
        if quoted and ord(ch) < 32:
            chunks.append(json.dumps(ch)[1:-1])
        else:
            chunks.append(ch)
        i += 1
    return json.loads(''.join(chunks))

def call_model(prompt, images=(), model='group/steady-1', tokens=20000, timeout=240, effort="low"):
    content = [{'type': 'text', 'text': prompt}]
    for p in images:
        p = Path(p)
        mime = 'image/png' if p.suffix == '.png' else 'image/jpeg' if p.suffix in ('.jpg', '.jpeg') else 'image/webp'
        content.append({'type': 'image_url', 'image_url': {'url': 'data:' + mime + ';base64,' + base64.b64encode(p.read_bytes()).decode()}})
    body = {'model': model, 'messages': [{'role': 'user', 'content': content}], 'max_tokens': tokens, 'temperature': 0.1, 'stream': False, 'response_format': {'type':'json_object'}, 'reasoning_effort': effort}
    req = urllib.request.Request(os.environ.get('MATH_GATEWAY', 'http://127.0.0.1:3425/v1').rstrip('/') + '/chat/completions', data=json.dumps(body).encode(), headers={'Content-Type': 'application/json'})
    try:
        with urllib.request.urlopen(req, timeout=timeout) as response:
            raw = json.load(response)
    except urllib.error.HTTPError as exc:
        try:
            payload=json.loads(exc.read(10000));detail=payload.get('error',payload)
            message=detail.get('message','') if isinstance(detail,dict) else str(detail)
            # HTTPError.reason is read-only; msg also preserves the HTTP status
            # used by the caller's rate-limit backoff.
            exc.msg=re.sub(r'sk-[A-Za-z0-9_-]+','[redacted]',message)[:600] or exc.msg
        except (ValueError,TypeError):pass
        raise
    choice = raw.get('choices', [{}])[0]
    if choice.get('finish_reason') not in ('stop', 'end_turn'):
        raise ValueError('Incomplete model response: ' + str(choice.get('finish_reason')))
    content = choice.get('message', {}).get('content', '')
    try:
        result = parse_json(content)
    except Exception:
        fingerprint = hashlib.sha256(str(content).encode()).hexdigest()[:20]
        dest = ROOT/'tmp/typeset/failed-responses'/f'{fingerprint}.txt'
        dest.parent.mkdir(parents=True, exist_ok=True)
        dest.write_text(str(content))
        raise
    return result, {'requestedModel': model, 'model': raw.get('model', model), 'usage': raw.get('usage', {})}

def process(task, model):
    volume, page, source, output = task
    digest = hashlib.sha256(source.read_bytes()).hexdigest()
    if output.exists():
        prior = json.loads(output.read_text())
        if prior.get('source', {}).get('sha256') == digest and prior.get('markdown'):
            return 'cached', str(output.relative_to(ROOT))
    error = None
    for attempt in range(6):
        try:
            result, meta = call_model(PROMPT, [source], model)
            if not isinstance(result.get('markdown'), str) or len(result['markdown'].strip()) < 40:
                raise ValueError('Missing or implausibly short transcription')
            if not isinstance(result.get('figures'), list) or not isinstance(result.get('uncertain'), list):
                raise ValueError('Missing transcription metadata')
            if re.search(r'[\x00-\x08\x0b\x0c\x0e-\x1f]', result['markdown']):
                raise ValueError('Control character in mathematical transcription')
            figures = []
            with Image.open(source) as image:
                image = image.convert('RGB')
                for i, figure in enumerate(result['figures']):
                    fid = str(figure.get('id', ''))
                    box = figure.get('bbox')
                    if not re.fullmatch(r'[a-zA-Z][a-zA-Z0-9_-]{0,30}', fid) or not isinstance(box, list) or len(box) != 4:
                        raise ValueError('Invalid figure identifier or bounding box')
                    x0, y0, x1, y1 = [float(x) for x in box]
                    if not (0 <= x0 < x1 <= 1000 and 0 <= y0 < y1 <= 1000) or (x1-x0)*(y1-y0) > 450000:
                        raise ValueError('Invalid or whole-page figure crop')
                    crop = image.crop((round(x0*image.width/1000), round(y0*image.height/1000), round(x1*image.width/1000), round(y1*image.height/1000)))
                    # Preserve geometry and labels. Contrast only, no generative alteration.
                    crop = ImageEnhance.Contrast(ImageOps.autocontrast(crop, cutoff=0.2)).enhance(1.15)
                    target = output.parent / 'figures' / f'{page:03d}-{fid}.webp'
                    target.parent.mkdir(parents=True, exist_ok=True)
                    crop.save(target, 'WEBP', quality=95, method=5)
                    figures.append({'id': fid, 'bbox': box, 'caption': str(figure.get('caption', '图形')), 'src': str(target.relative_to(ROOT)), 'kind': 'source-detail', 'width': crop.width, 'height': crop.height})
            references = re.findall(r'\]\(figure:([\w-]+)\)', result['markdown'])
            if set(references) - {f['id'] for f in figures}:
                raise ValueError('Unresolved figure reference')
            document = {'schema': 1, 'volume': volume, 'page': page, 'kind': 'transcription', 'markdown': result['markdown'].strip(), 'figures': figures, 'uncertain': result['uncertain'], 'source': {'asset': str(source.relative_to(ROOT)), 'sha256': digest}, 'provenance': {'method': 'vision-transcription', **meta}, 'review': {'status': 'machine-transcribed'}}
            atomic(output, document)
            return 'done', str(output.relative_to(ROOT))
        except Exception as exc:
            error = f'{type(exc).__name__}: {str(exc)[:220]}'
            if attempt < 5:
                time.sleep(min(60, 10 * (attempt+1)) if isinstance(exc, urllib.error.HTTPError) and exc.code == 429 else 3 * (attempt+1))
    raise RuntimeError(f'{volume}:{page}: {error}')

def main():
    p = argparse.ArgumentParser()
    p.add_argument('--workers', type=int, default=10)
    p.add_argument('--model', default='group/steady-1')
    p.add_argument('--volumes', default='main,practice-a,practice-b,extension,answers')
    p.add_argument('--limit', type=int)
    args = p.parse_args()
    catalog = json.loads((ROOT/'tmp/typeset/catalog.json').read_text())
    audit = json.loads((ROOT/'book/source-audit.json').read_text())
    damaged = {x['page'] for x in audit['main']['damaged']}
    tasks = []
    # First each lecture's opening, then missing-answer exercises, then all remaining pages.
    priorities = {}
    for unit in catalog['units']:
        if unit['kind'] == 'lecture':
            priorities[(unit['volumeId'], unit['start'])] = 0
        if unit.get('answerMissing'):
            for n in range(unit['start'],unit['end']+1): priorities[(unit['volumeId'], n)] = 1
    for volume in catalog['volumes']:
        if volume['id'] not in args.volumes.split(','): continue
        for n in range(1, volume['pageCount']+1):
            if volume['id'] == 'main' and n in damaged: continue
            source = ROOT / volume['path'] / f'{n:03d}.webp'
            tasks.append((volume['id'], n, source, ROOT/'book/typeset'/volume['id']/f'{n:03d}.json'))
    tasks.sort(key=lambda t:(priorities.get((t[0],t[1]), 2 if t[0]=='main' else 3),t[0],t[1]))
    if args.limit: tasks=tasks[:args.limit]
    status = {'total':len(tasks),'done':0,'cached':0,'errors':[],'startedAt':time.strftime('%Y-%m-%dT%H:%M:%S%z')}
    report = ROOT/'tmp/typeset/progress.json'
    atomic(report,status)
    with concurrent.futures.ThreadPoolExecutor(max_workers=args.workers) as pool:
        jobs = {pool.submit(process,t,args.model):t for t in tasks}
        for future in concurrent.futures.as_completed(jobs):
            try:
                state,name = future.result();status[state]+=1
                print(f'{status["done"]+status["cached"]}/{status["total"]} {state} {name}',flush=True)
            except Exception as exc:
                status['errors'].append(str(exc));print(str(exc),flush=True)
            atomic(report,status)
    status['finishedAt']=time.strftime('%Y-%m-%dT%H:%M:%S%z');atomic(report,status)
    print(json.dumps(status,ensure_ascii=False),flush=True)
    return 1 if status['errors'] else 0

if __name__ == '__main__':
    raise SystemExit(main())
