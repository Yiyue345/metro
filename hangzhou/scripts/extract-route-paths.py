"""Trace colored rail bands between ordered station parts, then emit SVG paths.

The reference JPG is sampled at half size. A* costs favor the actual line-color
pixels and penalize distance away from them; this preserves bends between
stations and crosses small occlusions at station rings/interchanges. Ground
and underground track decorations are reduced to one colored center stroke.
"""
from pathlib import Path
import sys,json,math,time
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT.parent/'shenzhen/.ocr-deps'))
import cv2
import numpy as np
from PIL import Image,ImageDraw,ImageFont
from route_curves import make_curve, trace

sys.path.insert(0, str(ROOT.parent/'shenzhen/scripts'))
from align_station_parts import restore_sources, run as align_parts

source=Image.open(ROOT/'public/maps/hangzhou-reference.jpg').convert('RGB')
pure=ROOT/'public/maps/hangzhou-reference-pure.jpg'
trace_source=Image.open(pure).convert('RGB')
assert trace_source.size==source.size==(5910,3200)
image=np.asarray(trace_source.resize((2955,1600),Image.Resampling.BILINEAR)).astype(float)
full_image=np.asarray(trace_source).astype(np.float32)
roster=json.loads((ROOT/'data/official-roster.json').read_text(encoding='utf-8'))
colors=json.loads((ROOT/'data/line-colors.json').read_text(encoding='utf-8'))
symbols=json.loads((ROOT/'data/station-symbols.json').read_text(encoding='utf-8'))
# The displayed projection is not an input to a subsequent trace.
restore_sources(ROOT, symbols)
text=(ROOT/'data/stations.ts').read_text(encoding='utf-8')
stations=json.loads(text.split('export const stations: Station[] = ')[1].rstrip(';\n'))
byname={s['id']:s for s in stations}

def position(name,line_id):
    parts=[p for p in symbols[name]['parts'] if line_id in p['lines']]
    if not parts:
        s=byname[name];return (s['x'],s['y'])
    anchors=[]
    color=colors[line_id];target=np.array([int(color[i:i+2],16) for i in [1,3,5]])
    for p in parts:
        if p['transfer'] and len(p['lines'])>1:
            # Each colored stripe has its own anchor inside a long interchange
            # capsule. Forcing parallel tracks to its common center makes a V.
            cx,cy=p['x'],p['y'];radius=math.ceil(p['width']/2+3)
            x0=round(cx)-radius;y0=round(cy)-radius
            cut=full_image[y0:y0+radius*2+1,x0:x0+radius*2+1]
            yy,xx=np.mgrid[:cut.shape[0],:cut.shape[1]];xx=xx+x0;yy=yy+y0
            angle=math.radians(p['angle'])
            u=(xx-cx)*math.cos(angle)+(yy-cy)*math.sin(angle)
            v=-(xx-cx)*math.sin(angle)+(yy-cy)*math.cos(angle)
            r=max(1,(p['height']-6)/2);half=max(r,(p['width']-6)/2)
            interior=np.maximum(np.abs(u)-(half-r),0)**2+v*v<=r*r
            delta=np.linalg.norm(cut-target,axis=2)
            minimum=float(delta[interior].min())
            selected=interior&(delta<minimum+10)
            anchors.append((float(np.median(xx[selected])),float(np.median(yy[selected]))))
        else:anchors.append((p['x'],p['y']))
    return (sum(p[0] for p in anchors)/len(anchors),sum(p[1] for p in anchors)/len(anchors))

def refine_huanglong_bend(controls, rgb):
    # Audit #1 uses cropped-image pixels from the 2026.05 pure reference.
    # The two column windows retain enough yellow to measure each visible limb.
    left = np.arange(2546, 2556)
    right = np.arange(2570, 2589)
    rows = np.arange(1633, 1668)
    columns = np.r_[left, right]
    pixels = full_image[rows[:, None], columns]
    delta = np.linalg.norm(pixels - rgb, axis=2)
    weights = np.maximum(0, 1 - delta / 40)**2
    confidence = weights.sum(axis=0)
    assert np.all(confidence > 1.5), 'Review the visible Line 3 bands at audit #1'
    left_y, right_y = np.split(rows @ weights / confidence, [len(left)])

    # Estimate the position and slope of each limb from five visible columns.
    # A Hermite bridge carries both slopes through the text-covered interval.
    start, end = left[-1], right[0]
    start_slope, start_y = np.polyfit(left[-5:] - start, left_y[-5:], 1)
    end_slope, end_y = np.polyfit(right[:5] - end, right_y[:5], 1)
    span = end - start
    t = np.linspace(0, 1, span + 1)
    bridge = (
        (1 - t)**2 * ((1 + 2*t)*start_y + t*span*start_slope)
        + t**2 * ((3 - 2*t)*end_y + (t - 1)*span*end_slope)
    )
    guide_x = np.arange(left[0], right[-1] + 1)
    guide_y = np.r_[left_y[:-1], bridge, right_y[1:]]

    affected = [
        i for i, (a, _, _, b) in enumerate(controls)
        if min(a[0], b[0]) < guide_x[-1] and max(a[0], b[0]) > guide_x[0]
        and rows[0] <= min(a[1], b[1]) <= max(a[1], b[1]) <= rows[-1]
    ]
    assert len(affected) > 1, 'Missing Line 3 curve span at audit #1'
    assert affected == list(range(affected[0], affected[-1] + 1)), 'Disjoint Line 3 curve span at audit #1'
    first, stop = affected[0], affected[-1] + 1
    local = np.array(controls[first:stop])
    reverse = local[0, 0, 0] > local[-1, -1, 0]
    if reverse:
        local = local[::-1, ::-1]
    assert local[0, 0, 0] <= guide_x[0] < guide_x[-1] <= local[-1, -1, 0]

    # Each interior joint gets one vertical shift and one handle adjustment.
    # Adjacent handles move by opposite amounts relative to their joint, so
    # their derivatives stay equal. The outer endpoints and handles are fixed.
    influence = np.zeros((len(local), 4, 2*(len(local) - 1)))
    for joint in range(len(local) - 1):
        shift = 2*joint
        influence[joint, 2:, shift] = influence[joint + 1, :2, shift] = 1
        influence[joint, 2, shift + 1] = -1
        influence[joint + 1, 1, shift + 1] = 1
    t = np.linspace(0, 1, 33)
    basis = np.column_stack([(1 - t)**3, 3*t*(1 - t)**2, 3*t**2*(1 - t), t**3])
    sample_x, sample_y = np.moveaxis(basis @ local, -1, 0)
    in_guide = (sample_x >= guide_x[0]) & (sample_x <= guide_x[-1])
    design = (basis @ influence)[in_guide]
    residual = np.interp(sample_x[in_guide], guide_x, guide_y) - sample_y[in_guide]
    adjustment, _, rank, _ = np.linalg.lstsq(design, residual, rcond=None)
    assert rank == design.shape[1], 'Insufficient samples for Line 3 at audit #1'
    assert np.max(np.abs(design @ adjustment - residual)) < 1, 'Review the Line 3 centerline fit at audit #1'
    local[:, :, 1] += influence @ adjustment
    if reverse:
        local = local[::-1, ::-1]
    return [*controls[:first], *local, *controls[stop:]]

routes=[];report=[];polylines={};starttime=time.time()
sequences=[{**line,'stations':path} for line in roster['lines'] for path in line.get('paths',[line['stations']])]
for sequence_index,line in enumerate(sequences):
    line_id=line['id'];color=colors[line_id]
    rgb=np.array([int(color[i:i+2],16) for i in [1,3,5]])
    delta=np.linalg.norm(image-rgb,axis=2)
    # Half-size sampling mixes narrow parallel rail bands with white pixels.
    # Retain those pale, still-saturated pixels instead of treating real track as a gap.
    mask=((delta<65)&(image.max(2)-image.min(2)>20)).astype(np.uint8)
    outside=cv2.distanceTransform(1-mask,cv2.DIST_L2,5)
    inside=cv2.distanceTransform(mask,cv2.DIST_L2,5)
    names=line['stations'].copy()
    ordered=[position(name,line_id) for name in names]
    points=[];segments=[]
    for index,(a,b) in enumerate(zip(ordered,ordered[1:])):
        path,info=trace(a,b,outside,inside)
        points+=path if not points else path[1:]
        info.update({'from':names[index],'to':names[index+1]})
        info['suspicious']=info['offBandFraction']>.15 or info['maxColorDistance']>22 or info['length']>info['directLength']*2.2
        segments.append(info)
    refine_controls = None
    if line_id == '3' and any({a, b} == {'黄龙体育中心', '黄龙洞'} for a, b in zip(names, names[1:])):
        refine_controls = lambda controls: refine_huanglong_bend(controls, rgb)
    curve,drawpoints,curve_stats=make_curve(points,full_image,color,ordered,refine_controls=refine_controls)
    route=next((r for r in routes if r['id']==line_id),None)
    if route:route['paths'].append(curve)
    else:routes.append({'id':line_id,'color':color,'width':8,'paths':[curve]})
    polylines[f'{line_id}-{sequence_index}']=drawpoints
    coverage=[]
    for name,point in zip(names,ordered):
        error=min(math.dist(point,p) for p in drawpoints)
        if error>=4.5:print('Review station coverage',line_id,name,round(error,3),flush=True)
        assert error<4.5 or '--review' in sys.argv,(line_id,name,error)
        coverage.append({'name':name,'x':point[0],'y':point[1],'curveDistance':round(error,4)})
    report.append({'id':line_id,'curveStats':curve_stats,'traceSource':'user supplied white-background 2026.05 operating reference','stationCount':len(names),'segmentCount':len(segments),'stationCoverage':coverage,'suspiciousSegments':[s for s in segments if s['suspicious']],'segments':segments})
    print(f'Line {line_id}: {len(names)} stops, {sum(s["suspicious"] for s in segments)} review segments; elapsed {time.time()-starttime:.1f}s',flush=True)

(ROOT/'data/route-paths.json').write_text(json.dumps(routes,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
(ROOT/'scripts/route-tracing-report.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
(ROOT/'scripts/route-polylines.json').write_text(json.dumps(polylines,ensure_ascii=False)+'\n',encoding='utf-8')


align_parts('hangzhou', write=True)
print(f'Exported {len(routes)} lines and {sum(r["segmentCount"] for r in report)} ordered segments.',flush=True)




