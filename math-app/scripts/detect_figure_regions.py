#!/usr/bin/env python3
"""Find source-ink diagram regions for review, without changing book files."""
import json
import cv2
import numpy as np
from PIL import Image
from typeset_book import ROOT, atomic


def regions(source, columns):
    image = Image.open(source).convert('RGB')
    w, h = image.size
    gray = cv2.cvtColor(np.asarray(image), cv2.COLOR_RGB2GRAY)
    mask = cv2.adaptiveThreshold(gray, 255, cv2.ADAPTIVE_THRESH_GAUSSIAN_C,
                                cv2.THRESH_BINARY_INV, 51, 12)
    mask = cv2.morphologyEx(mask, cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8))
    _, _, stats, _ = cv2.connectedComponentsWithStats(mask, 8)
    boxes = []
    for x, y, cw, ch, ink in stats[1:]:
        if cw >= 75 and ch >= 55 and cw < w*.48 and ch < h*.42 and ink/(cw*ch) < .32:
            boxes.append([int(x), int(y), int(x+cw), int(y+ch)])
    # Merge disconnected curves lying on the same axes, including protruding
    # labels. Separate nearby drawings are not joined by distance alone.
    merged = True
    while merged:
        merged = False
        for i, a in enumerate(boxes):
            for j in range(i+1, len(boxes)):
                b = boxes[j]
                overlap = max(0, min(a[2], b[2])-max(a[0], b[0])) * max(0, min(a[3], b[3])-max(a[1], b[1]))
                if overlap > .5*min((a[2]-a[0])*(a[3]-a[1]), (b[2]-b[0])*(b[3]-b[1])):
                    boxes[i] = [min(a[0], b[0]), min(a[1], b[1]), max(a[2], b[2]), max(a[3], b[3])]
                    boxes.pop(j)
                    merged = True
                    break
            if merged:
                break
    ordered = []
    for column in range(columns):
        pending = sorted([b for b in boxes if min(columns-1, int((b[0]+b[2])/2/w*columns)) == column], key=lambda b:b[1])
        while pending:
            first = pending.pop(0)
            row = [first]
            for box in pending[:]:
                if min(first[3], box[3])-max(first[1], box[1]) > .4*min(first[3]-first[1], box[3]-box[1]):
                    row.append(box)
                    pending.remove(box)
            ordered.extend(sorted(row, key=lambda b:b[0]))
    return ordered


if __name__ == '__main__':
    report = []
    for path in sorted((ROOT/'book/typeset').glob('*/*.json')):
        doc = json.loads(path.read_text())
        if not doc.get('figures') or any(f.get('kind') == 'manual-source-redraw' for f in doc['figures']):
            continue
        candidates = regions(ROOT/doc['source']['asset'], 3 if doc['volume'] == 'answers' else 2)
        report.append({'file': str(path.relative_to(ROOT)), 'expected': len(doc['figures']),
                       'candidates': candidates, 'countMatches':len(candidates) == len(doc['figures'])})
    atomic(ROOT/'tmp/typeset/detected-figure-regions.json', report)
    print(json.dumps({'pages':len(report), 'matchingCounts':sum(r['countMatches'] for r in report)}))
