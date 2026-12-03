#!/usr/bin/env python3
"""Recover a dense page using explicitly reviewed, ordered source regions."""
import argparse
import concurrent.futures
import hashlib
import json
import re
import time
from PIL import Image, ImageEnhance, ImageOps
from typeset_book import ROOT, PROMPT, atomic, call_model


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--volume', required=True)
    parser.add_argument('--page', type=int, required=True)
    parser.add_argument('--region', action='append', required=True,
                        help='Ordered x0,y0,x1,y1 in source coordinates 0..1000')
    parser.add_argument('--model', default='group/steady-1')
    args = parser.parse_args()
    catalog = json.loads((ROOT/'tmp/typeset/catalog.json').read_text())
    volume = next(v for v in catalog['volumes'] if v['id'] == args.volume)
    source = ROOT/volume['path']/f'{args.page:03d}.webp'
    target = ROOT/'book/typeset'/args.volume/f'{args.page:03d}.json'
    if target.exists():
        raise SystemExit('Destination already exists; inspect it before replacement.')
    digest = hashlib.sha256(source.read_bytes()).hexdigest()
    work = ROOT/'tmp/typeset/region-transcriptions'/args.volume/f'{args.page:03d}'
    work.mkdir(parents=True, exist_ok=True)
    image = Image.open(source).convert('RGB')
    boxes = [list(map(float, value.split(','))) for value in args.region]
    for box in boxes:
        if len(box) != 4 or not (0 <= box[0] < box[2] <= 1000 and 0 <= box[1] < box[3] <= 1000):
            raise ValueError('Invalid region')
    prompt = PROMPT + '\n当前图片是经人工确定边界的一栏，请只按这一栏从上到下完整转录，包括栏首、栏尾跨栏句子。不要推测相邻栏内容。图形 bbox 相对此裁剪图片。'

    def transcribe(item):
        i, box = item
        pixels = [round(x*size/1000) for x, size in zip(box, image.size*2)]
        crop = image.crop(pixels)
        crop_path = work/f'column-{i}.png'
        crop.save(crop_path)
        checkpoint = work/f'column-{i}.json'
        key = {'source': digest, 'pixels': pixels, 'model': args.model,
               'prompt': hashlib.sha256(prompt.encode()).hexdigest()}
        if checkpoint.exists():
            saved = json.loads(checkpoint.read_text())
            if saved.get('key') == key:
                return saved
        for attempt in range(3):
            try:
                result, meta = call_model(prompt, [crop_path], args.model, tokens=20000, timeout=360)
                if not isinstance(result.get('markdown'), str) or len(result['markdown']) < 40:
                    raise ValueError('Missing transcription')
                if not isinstance(result.get('figures'), list) or not isinstance(result.get('uncertain'), list):
                    raise ValueError('Missing metadata')
                if re.search(r'[\x00-\x08\x0b\x0c\x0e-\x1f]', result['markdown']):
                    raise ValueError('Invalid control character')
                saved = {'key': key, 'result': result, 'meta': meta}
                atomic(checkpoint, saved)
                print(f'column {i} ready ({len(result["markdown"])} characters)', flush=True)
                return saved
            except Exception:
                if attempt == 2:
                    raise
                time.sleep(3*(attempt+1))

    with concurrent.futures.ThreadPoolExecutor(max_workers=min(3, len(boxes))) as pool:
        parts = list(pool.map(transcribe, enumerate(boxes, 1)))
    markdown, figures, uncertain = [], [], []
    for i, part in enumerate(parts, 1):
        result = part['result']
        text = result['markdown'].strip()
        a, b, c, d = part['key']['pixels']
        for figure in result['figures']:
            old_id = str(figure['id'])
            if not re.fullmatch(r'[A-Za-z][A-Za-z0-9_-]{0,30}', old_id):
                raise ValueError('Invalid figure ID')
            x0, y0, x1, y1 = map(float, figure['bbox'])
            if not (0 <= x0 < x1 <= 1000 and 0 <= y0 < y1 <= 1000):
                raise ValueError('Invalid figure bbox')
            pixels = [round(a+x0*(c-a)/1000), round(b+y0*(d-b)/1000),
                      round(a+x1*(c-a)/1000), round(b+y1*(d-b)/1000)]
            fid = f'col{i}-{old_id}'
            dest = target.parent/'figures'/f'{args.page:03d}-{fid}.webp'
            dest.parent.mkdir(parents=True, exist_ok=True)
            crop = ImageEnhance.Contrast(ImageOps.autocontrast(image.crop(pixels), cutoff=.2)).enhance(1.15)
            crop.save(dest, 'WEBP', quality=95, method=5)
            text = text.replace(f'(figure:{old_id})', f'(figure:{fid})')
            figures.append({'id': fid, 'src': str(dest.relative_to(ROOT)),
                            'bbox': [x*1000/size for x, size in zip(pixels, image.size*2)],
                            'caption': figure.get('caption', '原题配图'), 'kind': 'source-detail',
                            'width': crop.width, 'height': crop.height})
        markdown.append(text)
        uncertain.extend(f'第{i}栏：{value}' for value in result['uncertain'])
    text = '\n\n'.join(markdown)
    if set(re.findall(r'\]\(figure:([\w-]+)\)', text)) - {f['id'] for f in figures}:
        raise ValueError('Unresolved figure reference')
    if target.exists():
        raise SystemExit('Destination was created concurrently; leaving it untouched.')
    atomic(target, {'schema': 1, 'volume': args.volume, 'page': args.page,
                   'kind': 'transcription', 'markdown': text, 'figures': figures,
                   'uncertain': uncertain, 'source': {'asset': str(source.relative_to(ROOT)), 'sha256': digest},
                   'provenance': {'method': 'vision-transcription-regions', 'requestedModel': args.model,
                                  'regions': [{'pixels': p['key']['pixels'], **p['meta']} for p in parts]},
                   'review': {'status': 'machine-transcribed'}})
    print(target, flush=True)


if __name__ == '__main__':
    main()
