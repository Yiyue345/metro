"""Rebuild the 2026.12 passenger paths from the two uploaded Chongqing JPEGs.

python -B chongqing/scripts/trace.py path/to/images
The source images are not published. Coordinates throughout this file are
pixel centres in the original 2048 × 1462 white-background reference.
"""
import hashlib
import json
from pathlib import Path
import sys

import cv2
import numpy as np
from PIL import Image
from scipy.interpolate import CubicSpline, make_smoothing_spline
from scipy.ndimage import gaussian_filter1d
from scipy.spatial import cKDTree

here = Path(__file__).resolve().parent
sys.path.insert(0, str(here.parents[1] / 'shenyang/scripts'))
from trace_band import interval, unit


def read(name):
    return json.loads((here / name).read_text(encoding='utf-8-sig'))


meta = read('source-meta.json')
scale = meta['scale']
centers, contacts = read('centers.json'), read('contacts.json')
orders = read('station-order.json')
# Solid central inks; monorail and regional blue double rails are traced
# around their common midline. Express is drawn on top of its host paths.
palette = {
    '1': 'd22f31', '2': '148048', '3': '214991', '3A': '214991',
    '4': 'df8c37', '5': '009dd4', '6': 'f47498', '6E': 'f47498',
    '9': '811939', '10': '612986', '15': '1769a6', '18': '32cbbc',
    'GB': 'f47498', 'Loop': 'efa919', 'JT': '2163a2', 'BT': '2163a2',
    'YG': '5a92ba',
}
# Reviewed waypoints only where adjacent bands merge, or a siding can be
# mistaken for the passenger alignment. Never add these to the station list.
via = {
    ('3', '碧津'): [[1268, 344], [1270, 340]],
    ('3A', '碧津'): [[1266.5, 345]],
    ('15', '江北机场T3航站楼'): [[1266, 353], [1255, 355]],
    ('5', '红岩村'): [[982, 751], [986, 760]],
    ('18', '歇台子'): [[978, 761], [978.5, 753], [984, 744]],
    ('4', '民安大道'): [[1034, 609], [1030, 616]],
    ('Loop', '洪湖东路'): [[1034, 608]],
    ('YG', '1号地铁站'): [[402, 595]],
}


def source(folder):
    for i, (layer, spec) in enumerate(meta['references'].items()):
        p = folder / spec['file']
        if not p.exists():
            p = folder / f'ref{i}.jpg'
        assert hashlib.sha256(p.read_bytes()).hexdigest() == spec['sha256'], p
        assert Image.open(p).size == tuple(meta['crop'][2:])
        if layer == 'white':
            image = np.array(Image.open(p).convert('RGB'))
    return image


def weights(image, key):
    # At this JPEG resolution the white hatch and colour sit in the same
    # chroma block. Preserve faint edges by comparing hue as well as RGB.
    rgb = image.astype('float32')
    color = np.array(list(bytes.fromhex(palette[key])), dtype='float32')
    target = color - color.mean()
    c = rgb - rgb.mean(axis=2, keepdims=True)
    strength = np.linalg.norm(c, axis=2)
    hue = (c @ target) / np.maximum(1, np.linalg.norm(target) * strength)
    hue_contrast = np.clip(1 - (1 - hue) * (4 if key == 'YG' else 10), 0, 1)
    sat = np.clip(strength / (33 if key == 'YG' else 76), 0, 1)
    distance = np.linalg.norm(rgb - color, axis=2)
    return (hue_contrast * sat * np.clip(1.3 - distance / (350 if key == 'YG' else 285), 0, 1))


def trace(key, names, image):
    ring = key == 'Loop'
    if ring:
        names = names + names[:1]
    a = np.array([contacts.get(n, {}).get(key, centers[n]) for n in names])
    ink = weights(image, key)
    # The shared interval search uses a 75 px margin. The city extends
    # to within 32 px of the left edge, so pad before the graph search.
    mask = np.pad((ink > (.12 if key == 'YG' else .24)).astype('uint8'), 80)
    tracks = []
    for n, start, finish in zip(names, a, a[1:]):
        points = np.rint([start, *via.get((key, n), []), finish]).astype(int) + 80
        tracks.append(np.vstack([interval(u, v, mask)[:-1] - 80
                                  for u, v in zip(points, points[1:])]))
    raw = np.vstack(tracks + [a[-1:]]).astype(float)
    idx = np.cumsum([0] + list(map(len, tracks)))
    if ring:
        # Extend either end before smoothing so the seam has a measured
        # tangent on both sides. Remove the overlap when emitting the SVG.
        raw = np.vstack([raw[-41:-1], raw, raw[1:41]])
        idx += 40
    raw[idx] = a
    p = gaussian_filter1d(raw, 1.8, axis=0, mode='nearest')
    profile = np.arange(-4.5, 4.501, .125)
    clear = cKDTree(a).query(raw)[0] > (2 if key == 'YG' else 3.2)
    for _ in range(4):
        norm = unit(np.gradient(p, axis=0))[:, ::-1] * [-1, 1]
        xy = p[:, None, :] + norm[:, None, :] * profile[None, :, None]
        band = cv2.remap(ink, xy.astype('float32'), None, cv2.INTER_LINEAR)
        width = band.sum(axis=1) / 8
        clean = clear & (width > (.4 if key == 'YG' else 1.4)) & (width < 4.8)
        clean &= (band[:, 0] < .12) & (band[:, -1] < .12)
        shift = (band @ profile) / np.maximum(band.sum(axis=1), 1)
        target = p + norm * shift[:, None]
        target[idx] = a
        w = np.where(clean, 1, .015)
        w[idx] = 125
        dist = np.r_[0, np.cumsum(np.maximum(.01, np.linalg.norm(np.diff(p, axis=0), axis=1)))]
        curve = make_smoothing_spline(dist, target, w=w, lam=10)
        p = curve(dist)
    # Every contact is an exact Hermite knot. A single smoothing spline
    # spans the entire line; adjacent station intervals share one tangent.
    counts = np.maximum(1, np.rint(np.diff(dist[idx]) / 3.6).astype(int))
    knots = np.concatenate([np.linspace(t0, t1, n, endpoint=False)
                            for t0, t1, n in zip(dist[idx], dist[idx][1:], counts)]
                           + [dist[idx[-1:]]])
    pts = curve(knots) * scale
    tangents = curve.derivative()(knots) * scale
    stations = np.r_[0, np.cumsum(counts)]
    pts[stations] = a * scale
    if ring:
        tangents[-1] = tangents[0] = (tangents[0] + tangents[-1]) / 2
    def fmt(point):
        return '%.4f,%.4f' % tuple(point)
    d = 'M ' + fmt(pts[0])
    for i, dt in enumerate(np.diff(knots) / 3):
        controls = pts[i] + tangents[i] * dt, pts[i+1] - tangents[i+1] * dt, pts[i+1]
        d += ' C ' + ' '.join(map(fmt, controls))
    return dict(anchors=pts[stations].round(4).tolist(), knots=stations.tolist(),
                color='#' + palette[key], path=d)


# A narrow pair of touching colours in a subsampled JPEG has biased
# *individual* centroids (sometimes both tracers even follow the same rail).
# Trace the common seam instead. Choose the direction of each seam so that
# +(−dy, dx) points to the first track, the second uses the opposite normal.
# Stations use indices on the seam so their positions stay exact path knots.
# Only the touching sections are paired, NOT arbitrary neighbouring tracks.
corridors = [
    ('5', '6', [(983.5,609), (983.27,629.9), (982.82,651.4), (982.74,659)],
     {'冉家坝':1,'大龙山':2}),
    ('10', '3', [(1091.72,623.3), (1091.74,622.38), (1092.04,608.5),
                 (1092.48,595.75), (1092.72,585)],
     {'狮子坪':1,'重庆北站南广场':2,'重庆北站北广场':3,'龙头寺':4}),
    ('GB', '10', [(1084,279.6),(1086.2,290),(1087.5,303),(1088,322.3)],
     {'王家庄':0,'悦来':3}),
    ('9', '4', [(1140.65,606.25),(1147.7,601.95),(1151.7,597.2),
                (1155.95,591),(1163.15,584.95)], {'头塘':0,'保税港':4}),
    ('6', '9', [(1137,682.5),(1136.5,676.7),(1134.9,672.4),(1131.6,667.2)],
     {'江北城':0}),
    ('9', '10', [(1197.8,519.4),(1202,513.9),(1206,510.4),
                 (1210.6,508.3),(1216.2,506.95),(1221,505.3)], {'上湾路':4}),
    ('1', '5', [(975.35,785.38),(966,787.37),(955.95,789.35)],
     {'石桥铺':2}),
    ('5', 'Loop', [(859.46,865.6),(860.1,854.2),
                   (860.50,843.5),(861.01,839)], {'重庆西站':0}),
    ('4', 'Loop', [(1034.3,608.55),(1040.2,607.25),(1046.7,605.8),
                   (1052.7,604.55)], {'民安大道':2}),
    ('1', '9', [(919.1,737.8),(914.3,734.95),(909,733.42)], {'小龙坎':0}),
    ('3', '3A', [(1264.9,357.8),(1266.25,351.4),(1267.26,344.5)], {'碧津':0}),
    ('5', '18', [(860.5,1079.3),(857.45,1085.92),(853.65,1093.1)], {'跳磴':1}),
]


def align_pairs(geometry):
    for first, second, guide, stations in corridors:
        q = np.array(guide, dtype=float)
        s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(q,axis=0),axis=1))]
        curve = CubicSpline(s, q, bc_type='natural')
        t = np.unique(np.r_[s, np.arange(2.8, s[-1], 2.8)])
        t = np.array([x for x in t if x in s or min(abs(x-s)) > 1])
        directions = unit(curve(t,1))
        normal = directions[:,::-1] * [-1,1]
        pairs = [(first,1), (second,-1)]
        if '跳磴' in stations: pairs.append(('JT',1))
        for key, sign in pairs:
            route = geometry[key]
            points = np.array([list(map(float,p.split(','))) for p in route['path'].split() if ',' in p])/scale
            knots = np.array(route['knots'])
            names = orders[key] + (orders[key][:1] if key=='Loop' else [])
            # 2.3px passenger bands; lap 0.14px to prevent an AA hairline.
            rail = curve(t) + sign*1.08*normal
            if '跳磴' in stations and key in ('5','JT'):
                j = list(t).index(s[stations['跳磴']])
                section = slice(None,j+1) if key=='5' else slice(j,None)
            else:
                section = slice(None)
            rail = rail[section]
            idx = np.argmin(np.linalg.norm(points[::3,None]-rail[[0,-1]],axis=2),axis=0)
            step = 1 if idx[0]<idx[1] else -1
            p, v = rail[::step], directions[section][::step]*step
            mapping = {names.index(n):list(t[section][::step]).index(s[i]) for n,i in stations.items() if n in names}
            # Keep the original tangent at the two joins. Leave enough
            # length for a smooth transition, never skipping a station.
            a,b = sorted(idx)
            while a>0 and np.linalg.norm(points[3*a]-p[0])<6.6: a-=1
            while b<knots[-1] and np.linalg.norm(points[3*b]-p[-1])<6.6: b+=1
            a = max(a,knots[max(0,min(mapping)-1)])
            b = min(b,knots[min(len(names)-1,max(mapping)+1)])
            if a==0 and 0 not in mapping: a=1
            if b==knots[-1] and len(names)-1 not in mapping: b-=1
            assert all(i in mapping for i in np.flatnonzero((knots>a)&(knots<b))), (key,names,a,b,mapping)
            start = 0 in mapping
            end = len(names)-1 in mapping
            if not start:
                d = points[3*a] - points[3*a-1]
                p = np.vstack([points[3*a],p])
                v = np.vstack([d/np.linalg.norm(d),v])
            if not end:
                d = points[3*b+1]-points[3*b]
                p = np.vstack([p,points[3*b]])
                v = np.vstack([v,d/np.linalg.norm(d)])
            h = np.linalg.norm(np.diff(p,axis=0),axis=1)[:,None]/3
            patch = np.stack([p[:-1],p[:-1]+v[:-1]*h,p[1:]-v[1:]*h],axis=1)
            points = np.vstack([points[:3*a],patch.reshape(-1,2),p[-1],points[3*b+1:]])
            knots[knots>=b] += len(p)-1-(b-a)
            for i,j in mapping.items():
                knots[i] = a+j+(not start)
            assert np.all(np.diff(knots)>0) and knots[-1]*3+1==len(points),key
            route['knots'] = knots.tolist()
            route['anchors'] = (points[knots*3]*scale).round(4).tolist()
            route['path'] = 'M ' + ' '.join(('C ' if i%3==1 else '')+'%.4f,%.4f'%tuple(x*scale) for i,x in enumerate(points))



def fair_approaches(geometry):
    """Refit the paired tracks and their approaches, not just the seam.

    The independent tangent-matched cubic connectors can have severe
    curvature jumps even when their headings agree. Use a C2 spline over
    each continuous window, clamping outside directions and matching
    outside normal acceleration. Fixed guide and station samples prevent
    corner-cutting. Unrelated portions retain their original cubics.
    """
    for key,route in geometry.items():
        points = np.array([list(map(float,p.split(','))) for p in route['path'].split() if ',' in p])/scale
        chosen = np.zeros(len(points[::3]),bool)
        pinned = chosen.copy()
        for first,second,guide,places in corridors:
            if key not in [first,second] and not (key=='JT' and '跳磴' in places):continue
            a,b = sorted(np.argmin(np.linalg.norm(points[::3,None]-np.array(guide)[[0,-1]],axis=2),axis=0))
            if '跳磴' in places and key in ('5','JT'):
                idx=route['knots'][orders[key].index('跳磴')]
                if key=='5':b=idx
                else:a=idx
            chosen[max(0,a-8):b+9]=True
            pinned[a:b+1]=True
        # Xiejiawan: the broad station ink biases the raw centreline.
        # Recheck the local vertical on line 2 and eastbound horizontal
        # on the Loop against both references. Keep both contacts exact.
        if key in ('2','Loop'):
            idx=route['knots'][orders[key].index('谢家湾')]
            chosen[idx-10:idx+11]=True
            if key=='2':
                points[3*(idx-2):3*(idx+4):3,0]=[1023.55,1024.34,1024.30,1024.02,1023.77,1023.42]
            else:
                points[(idx-6)*3:idx*3:3,1]=[818.64,818.69,818.73,818.77,818.81,818.85]
        fixed=pinned.copy()
        fixed[route['knots']]=True
        for a,b in np.flatnonzero(np.diff(np.r_[False,chosen,False])).reshape(-1,2):
            b-=1
            if b-a<3: continue
            q = points[3*a:3*b+1:3].copy()
            start=points[3*a+1]-points[3*a];end=points[3*b]-points[3*b-1]
            start/=np.linalg.norm(start);end/=np.linalg.norm(end)
            s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(q,axis=0),axis=1))]
            # Parametric spline with fixed station and seam points and clamped tangents.
            n = len(q)
            basis=CubicSpline(s,np.eye(n+2)[:n],bc_type=((1,np.eye(n+2)[-2]),(1,np.eye(n+2)[-1])))
            h = np.diff(s)
            f = fixed[a:b+1].copy()
            f[[0,-1]]=True
            D=basis((s[:-1]+s[1:])/2,3)
            H=basis((s[:-1]+s[1:])/2,2)
            X=np.vstack([q,start,end])
            free=np.flatnonzero(~f)
            # Penalise both bending and changes in bending per unit
            # length. h weights the integration along non-uniform spans.
            B=np.vstack([H*np.sqrt(h[:,None]*6),D*np.sqrt(h[:,None]*60)])
            # Constrain d²p/ds² (the normal acceleration) to the existing
            # neighbours at the outside limits of this local fit.
            M=B[:,free].T@B[:,free]+np.eye(len(free))
            rhs=B[:,free].T@B@X
            limits=[]
            for i,direction,offset in ((a,-1,0),(b,1,-1)):
                if i==0 or i==len(chosen)-1: continue
                u=points[3*i+direction]-points[3*i]
                v=points[3*i+2*direction]-points[3*i+direction]
                k=2/3*(v-u*(u@v)/(u@u))/(u@u)
                limits.append((basis(s[offset],2),k))
            if limits:
                E,K=map(np.array,zip(*limits))
                M=np.block([[M,E[:,free].T],[E[:,free],np.zeros((len(E),len(E)))]])
                rhs=np.vstack([rhs,E@X-K])
            X[free]-=np.linalg.solve(M,rhs)[:len(free)]
            vv=basis(s,1)@X
            v=vv[:-1]*h[:,None]/3
            patch=np.stack([X[:n-1],X[:n-1]+v,X[1:n]-vv[1:]*h[:,None]/3],axis=1)
            points[3*a:3*b]=patch.reshape(-1,2)
        assert np.allclose(points[3*np.array(route['knots'])]*scale,route['anchors'],rtol=0,atol=1e-4),key
        route['path'] = 'M ' + ' '.join(('C ' if i%3==1 else '')+'%.4f,%.4f'%tuple(x*scale) for i,x in enumerate(points))


if __name__ == '__main__':
    image = source(Path(sys.argv[1]))
    geometry = {key: trace(key, names, image) for key, names in orders.items()}
    align_pairs(geometry)
    fair_approaches(geometry)
    (here / 'geometry.json').write_text(json.dumps(geometry, indent=2) + '\n', encoding='utf8')

