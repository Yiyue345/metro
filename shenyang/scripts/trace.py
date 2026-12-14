"""Trace the six metro bands from the full-resolution 2026.12 white JPG."""
import hashlib
import json
import sys
from pathlib import Path

import cv2
import numpy as np
from PIL import Image
from trace_band import trace_band

here = Path(__file__).parent
palette = {"1": (198,53,22), "2": (243,118,51), "3": (231,103,160),
           "4": (109,61,146), "9": (10,138,201), "10": (129,183,46)}
files = sorted(Path(sys.argv[1]).glob("01*.jpg"))
assert len(files) == 2 and all(Image.open(f).size == (3500,2500) for f in files)
image = np.array(Image.open(next(f for f in files if '纯白底' in f.name)))
sources = {f.name: hashlib.sha256(f.read_bytes()).hexdigest() for f in files}
seeds = {}
for row in (here/'centers.txt').read_text().splitlines():
    line, *points = row.split()
    seeds[line] = [tuple(map(int, p.split(','))) for p in points]
all_points = sum(seeds.values(), [])


def measure(point, color):
    x, y = point
    tile = image[y-11:y+12, x-11:x+12]
    if all_points.count(point) > 1:
        contours, _ = cv2.findContours((tile.max(2)<115).astype('uint8'),
                                       cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
        ring = max(contours, key=cv2.contourArea)
        (u,v), (h,w), a = cv2.fitEllipse(ring)
        assert 9 < h < w < 16 and np.hypot(u-11,v-11)<2
        return [round(x+u-11,2), round(y+v-11,2), round(a-90,1)]
    # Locate the coloured disk enclosed by a white annulus, including elevated stops.
    score = np.clip(1-np.linalg.norm(tile-color,axis=2)/145,0,1)
    yy,xx = np.mgrid[:23,:23]
    def quality(offset):
        u,v = offset
        radius = np.hypot(xx-11-u,yy-11-v)
        return score[radius<2.55].mean()-score[(radius>3.1)&(radius<4.5)].mean()
    u,v = max(np.ndindex(11,11),key=lambda p:quality(np.subtract(p,5)))
    u,v = max(((u-5+i/4,v-5+j/4) for i in range(-3,4) for j in range(-3,4)),key=quality)
    if quality((u,v)) < .45:
        raise ValueError((point,u,v))
    return [x+u,y+v]


result = {line: trace_band(image, palette[line], [measure(p,palette[line]) for p in points]) for line,points in seeds.items()}
(here/'geometry.json').write_text(json.dumps(dict(sources=sources,lines=result),ensure_ascii=False,indent=2)+'\n',encoding='utf8')

