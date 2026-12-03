#!/usr/bin/env python3
"""Expand imprecise vision boxes to retain the source's complete ink components.

This only changes crop bounds; positions, lines and labels inside stay untouched.
Large page rules/table frames are excluded from expansion, never erased.
"""
import json, hashlib
from pathlib import Path
import cv2
import numpy as np
from PIL import Image, ImageOps, ImageEnhance
from typeset_book import ROOT, atomic

def repair(path):
    doc=json.loads(path.read_text())
    if not doc.get('figures'): return 0
    source=ROOT/doc['source']['asset']
    image=Image.open(source).convert('RGB');w,h=image.size
    gray=cv2.cvtColor(np.asarray(image),cv2.COLOR_RGB2GRAY)
    _,mask=cv2.threshold(gray,170,255,cv2.THRESH_BINARY_INV)
    _,labels,stats,_=cv2.connectedComponentsWithStats(mask,8)
    boxes=[]
    for x,y,cw,ch,area in stats[1:]:
        if area>=3: boxes.append((int(x),int(y),int(x+cw),int(y+ch),int(area)))
    changed=0
    for f in doc['figures']:
        if f.get('kind')=='manual-source-redraw' or f.get('cropVersion')==3:continue
        x0,y0,x1,y1=f['bbox'];base=[round(x0*w/1000),round(y0*h/1000),round(x1*w/1000),round(y1*h/1000)]
        a,b,c,d=base;area=(c-a)*(d-b)
        # Long sparse connected strokes are geometry/axes, unlike paragraph glyphs.
        # Use their complete bounds when a vision box only intersects half a diagram.
        candidates=[]
        for x,y,xx,yy,ink in boxes:
            cw,ch=xx-x,yy-y;ar=cw*ch
            if cw<45 or ch<30 or not .12*area<=ar<=3*area or ar>w*h*.14 or ink/ar>.3:continue
            overlap=max(0,min(c,xx)-max(a,x))*max(0,min(d,yy)-max(b,y))
            if overlap<.08*min(area,ar):continue
            distance=((x+xx-a-c)/(2*max(c-a,1)))**2+((y+yy-b-d)/(2*max(d-b,1)))**2
            if distance<1.2:candidates.append((distance-.05*min(ar/area,1),x,y,xx,yy))
        if candidates:
            _,x,y,xx,yy=min(candidates)
            # Retain adjacent disconnected labels without swallowing nearby prose.
            a=min(a,x-12);b=min(b,y-12);c=max(c,xx+12);d=max(d,yy+12)
        eligible=[(x,y,xx,yy) for x,y,xx,yy,ink in boxes if x<c and xx>a and y<d and yy>b and (xx-x)*(yy-y)<=3*area and x>=a-55 and xx<=c+55 and y>=b-55 and yy<=d+55]
        if eligible:a=min(a,*(p[0] for p in eligible));b=min(b,*(p[1] for p in eligible));c=max(c,*(p[2] for p in eligible));d=max(d,*(p[3] for p in eligible))
        bounds=[max(0,a-5),max(0,b-5),min(w,c+5),min(h,d+5)]
        crop=image.crop(bounds);crop=ImageEnhance.Contrast(ImageOps.autocontrast(crop,cutoff=.2)).enhance(1.15)
        relative=f.get('sourceDetail',f['src']);target=ROOT/relative
        if target.suffix=='.svg':target=target.with_suffix('.webp')
        crop.save(target,'WEBP',quality=95,method=5)
        f.update({'src':str(target.relative_to(ROOT)),'sourceDetail':str(target.relative_to(ROOT)),'kind':'source-detail','width':crop.width,'height':crop.height,'cropPixels':bounds,'cropVersion':3})
        f['caption']='原题配图（保留原图结构）'
        f.pop('traceSourceSha256',None)
        changed+=1
    if changed:atomic(path,doc)
    return changed

if __name__=='__main__':
    total=0;errors=[]
    for path in sorted((ROOT/'book/typeset').glob('*/*.json')):
        try:total+=repair(path)
        except Exception as e:errors.append({'file':str(path.relative_to(ROOT)),'error':str(e)})
    print(json.dumps({'repaired':total,'errors':errors},ensure_ascii=False))
