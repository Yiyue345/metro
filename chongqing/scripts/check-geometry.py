"""Measure emitted Bézier paths against the reference independently of knot choice."""
from pathlib import Path
import json
import sys

import cv2
import numpy as np
from PIL import Image
from scipy.spatial import cKDTree
from scipy.interpolate import CubicSpline
from trace import corridors, source, scale, read, here, orders, weights

image = source(Path(sys.argv[1]))
geometry = read('geometry.json')
review = {}
samples_by_line = {}
preview = cv2.resize(image, None, fx=3, fy=3)
for key, route in geometry.items():
    anchors = np.array(route['anchors']) / scale
    controls = np.array([list(map(float, p.split(','))) for p in route['path'].split() if ',' in p]) / scale
    assert np.isfinite(controls).all() and (controls >= 0).all() and (controls < image.shape[1::-1]).all()
    assert np.array_equal(anchors, controls[::3][route['knots']])
    before = controls[3:-1:3] - controls[2:-2:3]
    after = controls[4::3] - controls[3:-1:3]
    cosine = (before * after).sum(axis=1) / (np.linalg.norm(before, axis=1) * np.linalg.norm(after, axis=1))
    assert min(cosine) > .9999
    # A direction-only test misses changes of curvature at the splices.
    # Compare signed endpoint curvature on both sides of each cubic knot.
    # Include rail approaches ~18 original pixels beyond the paired guide.
    def curvature(v, w):
        return (2/3)*(v[:,0]*w[:,1]-v[:,1]*w[:,0])/np.linalg.norm(v,axis=1)**3
    locations = [p for a,b,guide,names in corridors
                 if key in (a,b) or (key=='JT' and '跳磴' in names) for p in guide]
    if key in ('Loop','2'):
        locations.append(anchors[orders[key].index('谢家湾')])
    if locations:
        distance = cKDTree(locations).query(controls[3:-1:3])[0]
        incoming = -curvature(before, controls[2:-2:3]-controls[1:-3:3])
        outgoing = curvature(after, controls[5::3]-controls[4::3])
        jump = np.abs(incoming-outgoing)[distance<18].max()
        assert jump < .001, (key,'abrupt approach curvature',jump)
    t = np.arange(20)[:, None] / 20
    b = np.hstack([(1-t)**3, 3*(1-t)**2*t, 3*(1-t)*t**2, t**3])
    path = np.vstack([b @ controls[i:i+4] for i in range(0,len(controls)-1,3)])
    samples_by_line[key] = np.vstack([path,controls[-1]])
    lengths = np.r_[0,np.cumsum(np.linalg.norm(np.diff(path,axis=0),axis=1))]
    s = np.arange(0,lengths[-1],.2)
    samples = np.column_stack([np.interp(s,lengths,axis) for axis in path.T])
    chords = samples[6:] - samples[:-6]
    heading = np.unwrap(np.arctan2(chords[:,1],chords[:,0]))
    bends = np.abs(np.degrees(heading[6:] - heading[:-6]))
    normal = np.gradient(samples,axis=0)[:,::-1]*[-1,1]
    normal /= np.linalg.norm(normal,axis=1)[:,None]
    origin = np.maximum(0,np.floor(samples.min(axis=0)).astype(int)-8)
    x,y = origin
    u,v = np.ceil(samples.max(axis=0)).astype(int)+8
    ink = weights(image[y:v,x:u], key)
    outside = cKDTree(anchors).query(samples)[0] > (2.4 if key == 'YG' else 3.5)
    distances = cKDTree(np.argwhere(ink>.25)[:,::-1]+origin).query(samples[outside])[0]
    offsets = np.arange(-4.5,4.501,.125)
    grid = samples[:,None,:] + normal[:,None,:] * offsets[None,:,None] - origin
    band = cv2.remap(ink,grid.astype('float32'),None,cv2.INTER_LINEAR)
    width = band.sum(axis=1)/8
    clean = (width > (.6 if key=='YG' else 1.65)) & (width<4.2) & outside & (band[:,0]<.08) & (band[:,-1]<.08)
    drift = np.abs(band[clean]@offsets / band[clean].sum(axis=1))
    centroid = []
    for i,(point,seq) in enumerate(zip(anchors,route['knots'])):
        if i==len(anchors)-1 or i==0: continue
        dist = lengths[seq*20]
        j = np.abs(dist-s).argmin()
        if j<24 or j+24>=len(samples):continue
        vec = samples[j+20]-samples[j-20]
        vec /= np.linalg.norm(vec)
        delta = abs((samples[j-20]-point)@(vec[::-1]*[-1,1]))
        if delta>.65: centroid.append((orders[key][i],round(float(delta),2)))
    summary = dict(intervals=len(anchors)-1, samples=int(sum(outside)), midsections=len(drift),
        driftP95=round(float(np.percentile(drift,95)),3),
        maxDrift=round(float(max(drift)),3), maxDriftAt=samples[clean][drift.argmax()].round(1).tolist(),
        distanceMax=round(float(max(distances)),3), distanceMaxAt=samples[outside][distances.argmax()].round(1).tolist(),
        peak12=round(float(max(bends)),3), peak12At=samples[6:][bends.argmax()].round(1).tolist())
    print(key,summary['driftP95'],summary['maxDrift'],summary['maxDriftAt'],summary['distanceMax'],summary['distanceMaxAt'],summary['peak12'],summary['peak12At'],centroid)
    assert summary['driftP95'] < .5, (key,'band centre')
    assert summary['peak12'] < 28, (key,'abrupt bend')
    if locations:
        summary['approachCurvatureJump'] = round(float(jump),6)
    review[key] = summary
    cv2.polylines(preview,[np.rint(samples*3+1).astype('int32')],False,(0,0,0),1,cv2.LINE_AA)
    for x,y in np.rint(anchors*3+1).astype(int):
        cv2.circle(preview,(x,y),5,(255,0,220),1)

# A small colour-centre residual alone cannot rule out a hairline gap
# between tracks. Measure both sides of every reviewed seam on final curves.
# Evaluate by arc length rather than comparing indices (opposite directions,
# distinct stations, and therefore distinct knot samples on each side).
for first, second, guide, stations in corridors:
    points = np.array(guide, dtype=float)
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(points,axis=0),axis=1))]
    curve = CubicSpline(s,points,bc_type='natural')
    t = np.linspace(0, s[-1], 1+int(np.ceil(s[-1]/.2)))
    axis = curve(t)
    normal = curve(t,1)[:,::-1] * [-1,1]
    normal /= np.linalg.norm(normal,axis=1)[:,None]
    # The western track at 跳磴 continues from line 5 onto 江跳线.
    rails = [samples_by_line[first],samples_by_line[second]]
    if '跳磴' in stations:
        rails[0] = np.vstack([rails[0],samples_by_line['JT']])
    deviations = []
    for side,rail in zip((1,-1),rails):
        _, indices = cKDTree(rail).query(axis)
        offsets = side*np.sum((rail[indices]-axis)*normal,axis=1)
        assert np.min(offsets)>.98 and np.max(offsets)<1.16, (first, second,'side')
        deviations.append(offsets)
    separation = sum(deviations)
    print(first,second,'paired centres',round(float(min(separation)),3),round(float(max(separation)),3))
    assert np.max(separation)<2.3, (first,second,'white seam')

out = here / '../../output/playwright/chongqing'
out.mkdir(parents=True,exist_ok=True)
Image.fromarray(preview).save(out/'source-overlay.png')
(here/'route-review.json').write_text(json.dumps(review,indent=2)+'\n',encoding='utf8')

