"""Check station contacts, tangent continuity and reference-band drift."""
from pathlib import Path
import json
import sys

import cv2
import numpy as np
from PIL import Image
from scipy.spatial import cKDTree

here = Path(__file__).resolve().parent
def read(path):
    return json.loads((here/path).read_text(encoding='utf8'))

meta = read('source-meta.json')
source = Path(sys.argv[1])/meta['references']['white']['file']
if not source.exists():
    source = Path(sys.argv[1])/'1.jpg'
img = np.asarray(Image.open(source))
preview = cv2.resize(img, None, fx=2, fy=2)
report = {}
for route in read('../data/route-paths.json'):
    key=route['id']
    color=list(bytes.fromhex(route['color'][1:]))
    anchors = np.array(read('geometry.json')[key]['anchors']) / meta['scale']
    controls = np.array([list(map(float,p.split(','))) for p in route['paths'][0].split() if ',' in p]) / meta['scale']
    assert np.isfinite(controls).all() and (controls>=0).all() and (controls < img.shape[1::-1]).all()
    assert cKDTree(controls[::3]).query(anchors)[0].max()<.01
    before = controls[3:-1:3] - controls[2:-2:3]
    after = controls[4::3] - controls[3:-1:3]
    cosine = (before*after).sum(axis=1) / (np.linalg.norm(before,axis=1)*np.linalg.norm(after,axis=1))
    assert min(cosine)>.9999
    t=np.arange(20)[:,None]/20
    weights=np.hstack([(1-t)**3,3*(1-t)**2*t,3*(1-t)*t**2,t**3])
    path=np.vstack([weights@controls[i:i+4] for i in range(0,len(controls)-1,3)])
    lengths=np.r_[0,np.cumsum(np.linalg.norm(np.diff(path,axis=0),axis=1))]
    samples=np.column_stack([np.interp(np.arange(0,lengths[-1],.4),lengths,axis) for axis in path.T])
    chords=samples[6:] - samples[:-6]
    heading=np.unwrap(np.arctan2(chords[:,1],chords[:,0]))
    bends=np.abs(np.degrees(heading[6:]-heading[:-6]))
    normals=np.gradient(samples,axis=0)[:,::-1]*[-1,1]
    normals/=np.linalg.norm(normals,axis=1)[:,None]
    mask=cv2.inRange(img,tuple(max(0,c-75) for c in color),tuple(min(255,c+75) for c in color))
    outside=cKDTree(anchors).query(samples)[0]>4.5
    distance=cKDTree(np.argwhere(mask)[:,::-1]).query(samples[outside])[0]
    offsets=np.arange(-5,5.01,.125)
    grid=samples[:,None,:]+normals[:,None,:]*offsets[None,:,None]
    ink=cv2.remap(mask,grid.astype('float32'),None,cv2.INTER_LINEAR)/255
    width=ink.sum(axis=1)/8
    clean=(width>2.6)&(width<5.4)&outside&(ink[:,0]==0)&(ink[:,-1]==0)
    drift=np.abs(ink[clean]@offsets/ink[clean].sum(axis=1))
    report[key] = dict(intervals=len(anchors)-1, samples=int(sum(outside)), midsections=len(drift),
        driftP95=round(float(np.percentile(drift,95)),3),
        maxDrift=round(float(max(drift)),3), maxDriftAt=samples[clean][drift.argmax()].round(1).tolist(),
        distanceMax=round(float(max(distance)),3), distanceMaxAt=samples[outside][distance.argmax()].round(1).tolist(),
        peak12=round(float(max(bends)),3), peak12At=samples[6:][bends.argmax()].round(1).tolist())
    assert report[key]['driftP95'] < .65, (key, 'band centre')
    assert report[key]['distanceMax'] < 3.5, (key, 'outside band')
    assert report[key]['peak12'] < 28, (key, 'abrupt bend')
    print(key,report[key])
    cv2.polylines(preview,[np.rint(samples*2+.5).astype('int32')],False,(0,0,0),1,cv2.LINE_AA)
    for x,y in np.rint(anchors*2+.5).astype(int):
        cv2.circle(preview,(x,y),4,(255,255,255),1)
out = here/'../../output/playwright/guiyang'
out.mkdir(parents=True,exist_ok=True)
Image.fromarray(preview).save(out/'source-overlay.png')
(here/'route-review.json').write_text(json.dumps(report,indent=2)+'\n',encoding='utf8')

