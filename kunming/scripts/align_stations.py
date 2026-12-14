"""Align Kunming's display symbols after tracing, not the source trace anchors."""

import json
import sys
from pathlib import Path

import numpy as np

SCRIPTS = Path(__file__).resolve().parent
DATA = SCRIPTS.parent / 'data'
sys.path.insert(0, str(SCRIPTS.parents[1] / 'shenzhen/scripts'))
from station_part_geometry import balanced, curves, nearest


def read(path):
    return json.loads(path.read_text(encoding='utf8'))


def write(path, obj):
    path.write_text(json.dumps(obj, ensure_ascii=False, indent=2) + '\n', encoding='utf8')


def restore_centers(symbols):
    """Prevent a second pass from feeding corrected centers back into tracing."""
    source = read(SCRIPTS / 'transfer-source-centers.json')
    for station in read(SCRIPTS / 'hotspots-draft.json'):
        name = station['id']
        parts = symbols[name]['parts']
        centers = source.get(name, [[station['x'], station['y']]])
        for p, (x, y) in zip(parts, centers, strict=True):
            p.update(x=x, y=y)


def align():
    symbols = read(DATA / 'station-symbols.json')
    restore_centers(symbols)
    routes = {r['id']: r['paths'] for r in read(DATA / 'route-paths.json')}
    paths = {name: [] for name in symbols}
    for line in read(DATA / 'official-roster.json')['lines']:
        key = line['id']
        for names, d in zip(line['paths'], routes[key], strict=True):
            segments = curves(d)
            last = -1
            for name in names:
                p, = [p for p in symbols[name]['parts'] if key in p['lines']]
                error, _, t, _ = nearest([p['x'], p['y']], segments)
                if error >= 4.5 or t <= last:
                    raise ValueError(f'Check route coverage/order: {key} / {name}')
                last = t
                paths[name].append((key, segments))

    module = DATA / 'stations.ts'
    prefix, marker, body = module.read_text(encoding='utf8').partition('export const stations: Station[] = ')
    stations = json.loads(body.rstrip(';\n'))
    for station in stations:
        name = station['id']
        group = symbols[name]
        centers = []
        for part in group['parts']:
            origin = [part['x'], part['y']]
            tracks = [path for key, path in paths[name] if key in part['lines']]
            # Count both branches on Line 1's common trunk. At 春融街 the
            # two fitted paths have begun to diverge inside the same ring.
            x, y = balanced(origin, tracks, limit=3).round(4).tolist()
            if len(part['lines']) == 1:
                tolerance = .57 if name == '春融街' else .02
                if max(nearest([x, y], path)[0] for path in tracks) > tolerance:
                    raise ValueError(f'Check shared station center: {name}')
            part.update(x=x, y=y)
            centers.append([x, y])
        center = np.mean(centers, axis=0)
        station['x'], station['y'] = center.round(4).tolist()
        if group.get('joined'):
            # Keep the reviewed gradient span, rotate it along the two lobes.
            g = group['gradient']
            radius = np.hypot(g['x2'] - g['x1'], g['y2'] - g['y1']) / 2
            axis = np.subtract(centers[-1], centers[0])
            offset = axis * radius / np.linalg.norm(axis)
            g['x1'], g['y1'] = (center - offset).round(4).tolist()
            g['x2'], g['y2'] = (center + offset).round(4).tolist()

    write(DATA / 'station-symbols.json', symbols)
    write(SCRIPTS / 'transfer-topology-overrides.json', {n: g for n, g in symbols.items() if g.get('joined')})
    module.write_text(prefix + marker + json.dumps(stations, ensure_ascii=False, indent=2) + ';\n', encoding='utf8')


if __name__ == '__main__':
    align()
