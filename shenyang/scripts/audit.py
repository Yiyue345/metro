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
lines = json.loads((here/'geometry.json').read_text(encoding='utf8'))['lines']
preview = image.copy()
report = {}
for route in routes:
    line = route['id']
    anchors = np.array([p[:2] for p in lines[line]['anchors']])
    points = np.array([list(map(float,p.split(','))) for p in route['paths'][0].split() if ',' in p])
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
    report[line] = dict(intervals=len(anchors)-1, samples=len(valid), outside=int(sum(distance>1)),
                        maxDistance=round(float(distance.max()),2), peak12=round(float(bends.max()),2),
                        peakLocation=samples[bends.argmax()+6].round().tolist())
    assert distance.max() < 4 and np.mean(distance>1) < .025, line
    assert bends.max() < 40, line
    cv2.polylines(preview,[np.rint(samples).astype('int32')],False,(0,0,0),1,cv2.LINE_AA)
    for x,y in np.rint(anchors).astype(int):
        cv2.circle(preview,(x,y),2,(255,255,255),1)
out = here/'../../output/playwright/shenyang'
out.mkdir(parents=True,exist_ok=True)
Image.fromarray(preview).save(out/'overlay.png')
print(report)
(here/'route-review.json').write_text(json.dumps(report,indent=2)+'\n')

