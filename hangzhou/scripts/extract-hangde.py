"""Trace only the northern extension on the November planning sheet."""
from pathlib import Path
import hashlib
import json
import re
import sys

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT.parent / 'shenzhen/.ocr-deps'))
import numpy as np
import cv2
from PIL import Image
from route_curves import make_curve, trace

review = ROOT.parent / 'output/playwright/hz10'
source = json.loads((ROOT / 'scripts/hangde-source.json').read_text(encoding='utf-8'))
base = json.loads((ROOT / 'data/source-meta.json').read_text(encoding='utf-8'))
for kind in ('map', 'plain'):
    file = review / f'plan-{kind}.jpg'
    assert hashlib.sha256(file.read_bytes()).hexdigest() == source[kind]
    assert list(Image.open(file).size) == base['sourceDimensions']
sheet = Image.open(review / 'plan-plain.jpg').convert('RGB').crop(source['crop'])
image = np.asarray(sheet.resize((sheet.width//2, sheet.height//2), Image.Resampling.BILINEAR), float)
routes = json.loads((ROOT / 'data/route-paths.json').read_text(encoding='utf-8'))
ten = next(r for r in routes if r['id'] == '10')
rgb = [int(ten['color'][i:i+2], 16) for i in (1, 3, 5)]
mask = ((np.linalg.norm(image-rgb, axis=2)<65) & (np.ptp(image, axis=2)>20)).astype('uint8')
outside = cv2.distanceTransform(1-mask, cv2.DIST_L2, 5)
inside = cv2.distanceTransform(mask, cv2.DIST_L2, 5)

# Both full sheets share the same pixel grid. Keep an extra 200 px north.
offset = np.array(source['crop'][:2]) - base['crop'][:2]
start, handle = np.array([p.split(',') for p in ten['paths'][0].split()[1:4:2]], float)
join = start-offset
assert np.linalg.norm(join-[865,1131]) < 2
stops = source['stations']
rings = [tuple(s['ring']) for s in reversed(stops)] + [tuple(join)]
points, intervals = [], []
for a,b in zip(rings,rings[1:]):
    segment, stats = trace(a,b,outside,inside)
    points.extend(segment[bool(points):])
    intervals.append(stats)
    assert stats['maxColorDistance'] < 8, (a,b,stats)

def join_tangent(curves):
    a,b,c,d = curves[-1]
    curves[-1] = (a,b,d-(handle-start),d)
    return curves

path, _, quality = make_curve(points, np.asarray(sheet, np.float32), ten['color'], rings,
                              smoothing=3, refine_controls=join_tangent)
# Project onto the rounded cubic path, using stationary points of squared distance.
vertices = np.array([p.split(',') for p in path.split() if ',' in p], float)
def contact(ring):
    candidates = []
    for i in range(0,len(vertices)-1,3):
        a,b,c,d = vertices[i:i+4]
        if np.linalg.norm(a-ring)>20:
            continue
        poly = np.array([a-ring,3*(b-a),3*(a-2*b+c),d-3*c+3*b-a])
        x,y = (np.polynomial.Polynomial(p) for p in poly.T)
        roots = (x*x.deriv()+y*y.deriv()).roots()
        for t in [0,1]+[r.real for r in roots if abs(r.imag)<1e-8 and 0<r.real<1]:
            candidates.append(np.array([x(t),y(t)]))
    shift = min(candidates, key=np.linalg.norm)
    assert np.linalg.norm(shift)<2, (ring,shift)
    return ring+shift

stations = []
for s in stops:
    x,y = np.round(contact(s['ring'])+offset,5)
    stations.append(dict(id=s['name'],name=s['name'],englishName=s['english'],
                         x=x,y=y,lines=['10'],reserved=s.get('reserved',False),lon=s['lon'],lat=s['lat']))
def translate(m):
    x,y = np.array(m[0].split(','),float)+offset
    return f'{x:.2f},{y:.2f}'
output = dict(minY=int(offset[1]), path=re.sub(r'[\d.]+,[\d.]+',translate,path),stations=stations)
(ROOT/'data/hangde.json').write_text(json.dumps(output,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
report = dict(quality=quality,intervals=intervals)
(ROOT/'scripts/hangde-review.json').write_text(json.dumps(report,indent=2)+'\n',encoding='utf-8')
print(quality)
