#!/usr/bin/env python3
"""Trace each source figure without moving vertices, labels or connections.

Line art is vectorized from the actual source crop, not regenerated from the
mathematical conditions. Source crops stay available for direct comparison.
"""
import json, sys, tempfile, hashlib, re
from pathlib import Path
import cv2
import numpy as np
from PIL import Image, ImageOps
from typeset_book import ROOT, atomic
sys.path.insert(0,str(ROOT/'tmp/typeset/python-deps'))
import vtracer

def trace(figure, threshold_constant=None, preserve_gray=None):
    if figure.get('kind')=='source-photo':return figure
    source=ROOT/figure.get('sourceDetail',figure['src'])
    if source.suffix=='.svg':return figure
    target=source.with_suffix('.svg')
    digest=hashlib.sha256(source.read_bytes()).hexdigest()
    constant=figure.get('traceThresholdConstant',12) if threshold_constant is None else threshold_constant
    gray_mode=figure.get('tracePreserveGray',False) if preserve_gray is None else preserve_gray
    if not target.exists() or figure.get('traceSourceSha256')!=digest or figure.get('traceVersion')!=2 or figure.get('traceThresholdConstant',12)!=constant or figure.get('tracePreserveGray',False)!=gray_mode or (gray_mode and figure.get('traceGrayVersion')!=2):
        with Image.open(source) as image:
            image=image.convert('L')
            image=image.resize((image.width*3,image.height*3),Image.Resampling.LANCZOS)
            gray=np.asarray(image)
        # A page-wide Otsu threshold drops pale solid edges next to dark labels.
        # Local contrast at 3x retains those source strokes without joining gaps
        # or inferring missing geometry. Every output still needs visual review.
        with tempfile.TemporaryDirectory() as temp:
            bitmap=Path(temp)/'source.png'
            if gray_mode:
                # Trace nested source-intensity masks, light to dark. Unlike
                # color clustering, these cannot reorder or erase gray fills.
                normalized=np.asarray(ImageOps.autocontrast(image,cutoff=0.5))
                layers=[]
                for level,shade in [(248,'#eeeeee'),(240,'#e3e3e3'),(232,'#dddddd'),(200,'#bbbbbb'),(168,'#999999'),
                                    (136,'#777777'),(104,'#555555'),(72,'#222222')]:
                    Image.fromarray(np.where(normalized<level,0,255).astype('uint8')).save(bitmap)
                    layer=Path(temp)/f'layer-{level}.svg'
                    vtracer.convert_image_to_svg_py(str(bitmap),str(layer),colormode='binary',mode='spline',filter_speckle=0,corner_threshold=70,length_threshold=3.5,max_iterations=10,splice_threshold=45,path_precision=2)
                    body=re.search(r'<svg[^>]*>(.*)</svg>',layer.read_text(),re.S).group(1)
                    layers.append(re.sub(r'fill="[^"]+"',f'fill="{shade}"',body))
                target.write_text(f'<svg xmlns="http://www.w3.org/2000/svg" width="{image.width}" height="{image.height}">'+''.join(layers)+'</svg>')
            else:
                binary=cv2.adaptiveThreshold(gray,255,cv2.ADAPTIVE_THRESH_GAUSSIAN_C,
                                             cv2.THRESH_BINARY,101,constant)
                if np.count_nonzero(binary==0)/binary.size<0.002:
                    raise ValueError('Figure contains too little ink: '+str(source))
                Image.fromarray(binary).save(bitmap)
                vtracer.convert_image_to_svg_py(str(bitmap),str(target),colormode='binary',mode='spline',filter_speckle=0,corner_threshold=70,length_threshold=3.5,max_iterations=10,splice_threshold=45,path_precision=2)
        svg=target.read_text().replace('<?xml version="1.0" encoding="UTF-8"?>','')
        svg=re.sub(r'width="\d+"',f'width="{figure["width"]}"',svg,count=1)
        svg=re.sub(r'height="\d+"',f'height="{figure["height"]}"',svg,count=1)
        svg=svg.replace('<svg ',f'<svg role="img" viewBox="0 0 {image.width} {image.height}" ',1)
        target.write_text(svg)
    return {**figure,'sourceDetail':str(source.relative_to(ROOT)),'src':str(target.relative_to(ROOT)),
            'kind':'source-trace','traceSourceSha256':digest,'traceVersion':2,
            'traceThresholdConstant':constant,'tracePreserveGray':gray_mode,
            **({'traceGrayVersion':2} if gray_mode else {})}

def main():
    count=0;skipped=0;issues=[]
    for path in sorted((ROOT/'book/typeset').glob('*/*.json')):
        document=json.loads(path.read_text())
        figures=[]
        for figure in document.get('figures',[]):
            if not figure.get('sourceRegionReviewed'):
                figures.append(figure);skipped+=1;continue
            try:figures.append(trace(figure));count+=1
            except Exception as e:figures.append(figure);issues.append(str(e))
        if figures!=document.get('figures',[]):document['figures']=figures;atomic(path,document)
    atomic(ROOT/'tmp/typeset/figure-audit.json',{'figures':count,'skippedUnreviewed':skipped,'issues':issues})
    print(json.dumps({'figures':count,'skippedUnreviewed':skipped,'issues':issues},ensure_ascii=False))
if __name__=='__main__':main()
