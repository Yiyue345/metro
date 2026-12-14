"""Trace only passenger bands from the 2026.12 white-background JPEG."""
import hashlib
import json
import sys
from pathlib import Path

import cv2
import numpy as np
from PIL import Image
from scipy.interpolate import make_smoothing_spline
from scipy.ndimage import gaussian_filter1d
from scipy.spatial import cKDTree

here = Path(__file__).resolve().parent
sys.path.insert(0, str(here.parents[1] / 'shenyang/scripts'))
from trace_band import interval, unit

meta = json.loads((here/'source-meta.json').read_text(encoding='utf8'))
folder = Path(sys.argv[1])
for layer, spec in meta['references'].items():
    p = folder/spec['file']
    if not p.exists():
        p = folder/('1.jpg' if layer == 'white' else '0.jpg')
    assert hashlib.sha256(p.read_bytes()).hexdigest() == spec['sha256'], p
    assert Image.open(p).size == (2048,1462)
    if layer == 'white':
        image = np.array(Image.open(p).convert('RGB'))
scale = meta['scale']
palette = {'1': (109,182,80), '2': (2,34,100), '3': (249,40,50), 'S1': (143,59,137)}
# Centres measured from the outer black capsule, not the inner gradient.
# Keep a common contact where the two centre lines actually cross.
interchanges = {
    (901,368): [901.0,367.65], (1216,574): [1216,573],
    (1230,612): [1230.35,610.65], (1186,616): [1186,616],
    (1112,929): [1111.15,928.6], (1237,795): [1236.5,794.55],
}

def center(x, y):
    if (x,y) in interchanges:
        return interchanges[x,y]
    # Dark coloured station core surrounded by a white annulus. Interchange
    # exceptions above and nearby national rail circles are checked manually.
    tile = image[y-8:y+9,x-8:x+9].astype(float)
    ink = np.clip((255 - tile.mean(axis=2))/120,0,1)
    yy,xx = np.mgrid[-8:9,-8:9]
    def score(pos):
        u,v=pos
        r = np.hypot(xx-u, yy-v)
        core = np.clip((1.75-r)*1.8,0,1)
        ring = np.clip(1.2-abs(r-2.35)*1.75,0,1)
        return (ink*core).sum()/core.sum() - (ink*ring).sum()/ring.sum() - .006*(u*u+v*v)
    a,b = max(((i-4,j-4) for i,j in np.ndindex(9,9)), key=score)
    u,v = max(((a+i/8,b+j/8) for i in range(-6,7) for j in range(-6,7)),key=score)
    if score((u,v))<.24:
        print('manual review', x,y,u,v,score((u,v)))
    return [x+u, y+v]

def trace(key, anchors):
    color = palette[key]
    # Binary seed for Dijkstra, then estimate subpixel coverage from JPEG ink.
    mask = cv2.inRange(image,tuple(max(0,c-82) for c in color),
                       tuple(min(255,c+82) for c in color))//255
    pixel = np.rint(anchors).astype(int)
    tracks = [interval(a,b,mask)[:-1] for a,b in zip(pixel,pixel[1:])]
    raw = np.vstack(tracks+[pixel[-1:]]).astype(float)
    idx = np.cumsum([0]+list(map(len,tracks)))
    path = gaussian_filter1d(raw,2.25,axis=0,mode='nearest')
    profile = np.arange(-5,5.01,.125)
    # Do not use interiors of station symbols to infer track positions.
    clear = cKDTree(anchors).query(raw)[0]>4.5
    for iteration in range(3):
        norm = unit(np.gradient(path,axis=0))[:,::-1]*[-1,1]
        grid = path[:,None,:]+norm[:,None,:]*profile[None,:,None]
        rgb = cv2.remap(image,grid.astype('float32'),None,cv2.INTER_LINEAR).astype(float)
        ink = np.clip(1-np.linalg.norm(rgb-color,axis=2)/190,0,1)
        width = ink.sum(axis=1)/8
        visible = clear & (width>2) & (width<5.2) & (ink[:,0]<.12) & (ink[:,-1]<.12)
        shift = (ink@profile)/np.maximum(ink.sum(axis=1),1)
        target = path + norm*shift[:,None]
        target[idx] = anchors
        weight = np.where(visible,1,.002)
        weight[idx] = 80
        dist = np.r_[0,np.cumsum(np.linalg.norm(np.diff(path,axis=0),axis=1))]
        # A single arc-length spline avoids tangent breaks at stations.
        curve = make_smoothing_spline(dist,target,w=weight,lam=18)
        path = curve(dist)
    # Uniform cubic Hermite segments with station positions as mandatory knots.
    knots = np.concatenate([np.linspace(a,b,round((b-a)/4),endpoint=False)
                            for a,b in zip(dist[idx],dist[idx][1:])] + [dist[-1:]])
    pts = curve(knots)*scale
    tangents = curve.derivative()(knots)*scale
    def fmt(p):
        return '%.4f,%.4f' % tuple(p)
    d = 'M '+fmt(pts[0])
    for i,third in enumerate(np.diff(knots)/3):
        handles = [pts[i]+tangents[i]*third, pts[i+1]-tangents[i+1]*third,pts[i+1]]
        d += ' C '+' '.join(map(fmt,handles))
    return dict(anchors=(curve(dist[idx])*scale).round(4).tolist(), color='#%02x%02x%02x'%color, path=d)

geometry = {}
for row in (here/'centers.txt').read_text(encoding='utf8').splitlines():
    key,*points = row.split()
    anchors = [center(*map(int,p.split(','))) for p in points]
    geometry[key] = trace(key,np.array(anchors))
(here/'geometry.json').write_text(json.dumps(geometry,indent=2)+'\n',encoding='utf8')

