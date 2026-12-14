"""Check the exported SVG against source colour bands in original pixels."""
import json
import sys
from pathlib import Path
import cv2
import numpy as np
from PIL import Image
from scipy.spatial import cKDTree

here = Path(__file__).parent
image = np.array(Image.open(next(Path(sys.argv[1]).glob('01*纯白底.jpg'))))
routes = json.loads((here/'../data/route-paths.json').read_text(encoding='utf8'))
lines = json.loads((here/'geometry.json').read_text(encoding='utf8'))
preview = image.copy()
report = {}
for line, data in lines.items():
    route = next(r for r in routes if r['id']==line.rstrip('b'))
    anchors = np.array([p[:2] for p in data['anchors']])
    points = np.array([list(map(float,p.split(','))) for p in route['paths'][-1 if line=='3b' else 0].split() if ',' in p])
    assert cKDTree(points[::3]).query(anchors)[0].max() < .01
    t = np.linspace(0,1,20,endpoint=False)[:,None]
    weights = np.hstack([(1-t)**3,3*(1-t)**2*t,3*(1-t)*t*t,t**3])
    curve = np.vstack([weights@points[i:i+4] for i in range(0,len(points)-1,3)])
    length = np.r_[0,np.cumsum(np.linalg.norm(np.diff(curve,axis=0),axis=1))]
    samples = np.column_stack([np.interp(np.arange(length[-1]),length,axis) for axis in curve.T])
    chords = samples[6:]-samples[:-6]
    angle = np.degrees(np.unwrap(np.arctan2(chords[:,1],chords[:,0])))
    bends = np.abs(angle[6:]-angle[:-6])
    color = list(bytes.fromhex(route['color'][1:]))
    mask = cv2.inRange(image,tuple(max(c-65,0) for c in color),tuple(min(c+65,255) for c in color))
    valid = samples[cKDTree(anchors).query(samples)[0]>9]
    distance = cKDTree(np.argwhere(mask)[:,::-1]).query(valid)[0]
    # Independently quantify centreline drift using complete cross-sections.
    tangent = np.gradient(samples,axis=0)
    normals = tangent[:,::-1]*[-1,1]/np.linalg.norm(tangent,axis=1)[:,None]
    offsets = np.arange(-8,8.01,.25)
    grid = samples[:,None,:]+normals[:,None,:]*offsets[None,:,None]
    ink = cv2.remap(mask,grid.astype('float32'),None,cv2.INTER_LINEAR)/255
    width = ink.sum(axis=1)/4
    clean = ((width>5.5)&(width<10)&(ink[:,0]==0)&(ink[:,-1]==0)
             &(cKDTree(anchors).query(samples)[0]>9))
    drift = np.abs(ink[clean]@offsets / ink[clean].sum(axis=1))
    assert np.percentile(drift,95)<1.2, line
    report[line] = dict(cleanSections=len(drift), driftP95=round(float(np.percentile(drift,95)),3),
                        intervals=len(anchors)-1, samples=len(valid), outside=int(sum(distance>1)),
                        maxDistance=round(float(distance.max()),2), peak12=round(float(bends.max()),2),
                        peakLocation=samples[bends.argmax()+6].round().tolist())
    # Only the occluded crossings near Xi'an Road and the two joined
    # interchanges, plus the Xiuyue Street text, may be further than 2 px from matching ink.
    occluded = {'2': [(2597,3079)], '5': [(2821,2443),(2774,2978),(2929,3212)]}
    missing = valid[distance>2]
    if len(missing):
        assert line in occluded and cKDTree(occluded[line]).query(missing)[0].max()<13, line
    assert distance.max()<6 and np.mean(distance>1)<.025, line
    assert bends.max()<42, line
    assert np.isfinite(points).all() and (points>=0).all() and (points<[5250,3750]).all()
    before = points[3:-1:3] - points[2:-2:3]
    after = points[4::3] - points[3:-1:3]
    assert (np.sum(before*after,axis=1) /
            (np.linalg.norm(before,axis=1)*np.linalg.norm(after,axis=1))).min()>.9999
    cv2.polylines(preview,[np.rint(samples).astype('int32')],False,(0,0,0),1,cv2.LINE_AA)
    for x,y in np.rint(anchors).astype(int):
        cv2.circle(preview,(x,y),2,(255,255,255),1)
out = here/'../../output/playwright/dalian'
out.mkdir(parents=True,exist_ok=True)
Image.fromarray(preview).save(out/'overlay.png')
print(report)
(here/'route-review.json').write_text(json.dumps(report,indent=2)+'\n')
