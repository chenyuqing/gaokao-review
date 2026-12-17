"""Generate distant scenery behind the textbook's transparent campus photograph."""
import numpy as np
from PIL import Image
from pathlib import Path

width,height=2100,1630
rng=np.random.default_rng(79)
y,x=np.mgrid[0:height,0:width].astype('float32')
y/=height
x/=width

def texture(w,h):
    layer=Image.fromarray(rng.standard_normal((h,w)).astype('float32'))
    return np.asarray(layer.resize((width,height),Image.Resampling.BICUBIC))

def clamp(v): return np.clip(v,0,1)[...,None]
sky=np.array([117,196,246])+clamp(y*1.88+(.6-x)*.18)*[112,51,8]
density=sum(texture(7*2**i,13*2**i)*.58**i for i in range(7))
mask=np.zeros_like(x)
for cx,cy,w,h in [(0,.33,.28,.068),(.18,.34,.16,.055),(.72,.22,.17,.026),(.93,.16,.16,.058),(.99,.16,.11,.11),(.46,.415,.3,.03),(.51,.09,.09,.009)]:
    mask=np.maximum(mask,1-((x-cx)/w)**2-((y-cy)/h)**2)
cloud=clamp(mask*1.16+density*.22-.18)*clamp(mask*7)*.94
sky=sky*(1-cloud)+cloud*(np.array([255,255,255])-clamp(density*(-.3)+.12)*[29,16,6])
for i,color in enumerate([[163,202,216],[129,185,192],[105,169,162],[81,155,119],[64,141,93]]):
    ridge=.53+.041*i-.12*x
    for n in range(9):
        ridge=ridge+texture(8*2**n,1)*.018*(.7**n)
    alpha=clamp((y-ridge)*800)
    sky=sky*(1-alpha)+alpha*(np.array(color)+density[...,None]*(2+i*1.7))
sky+=rng.normal(0,1,(height,width,1))
out=Path(__file__).parent/'assets/sky.jpg'
out.parent.mkdir(parents=True,exist_ok=True)
Image.fromarray(np.uint8(np.clip(sky,0,255))).save(out,quality=94)
