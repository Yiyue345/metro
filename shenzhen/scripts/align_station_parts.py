"""Check final station parts against served cubic paths, never against nearby lines.

Run AFTER tracing routes. --write is an explicit, city-scoped offline operation.
The TSV separates original recognition/tracing inputs from displayed centers.
"""
import argparse
import csv
import io
import json
import math
from collections import defaultdict
from pathlib import Path

import numpy as np

from station_part_geometry import curves, nearest, balanced

ROOT = Path(__file__).resolve().parents[2]
CITIES = ('chengdu', 'hangzhou', 'shenyang', 'wuhan')
HEADER = 'station part line path shape sourceX sourceY x y anchorX anchorY contactX contactY beforePx afterPx'.split()
MARKER = 'export const stations: Station[] = '


def load(path):
    return json.loads(path.read_text(encoding='utf-8'))


def xy(record):
    return np.array([record['x'], record['y']], float)


def num(value):
    return round(float(value), 6) or 0


def restore_sources(root, symbols):
    """Undo only this tool's known moves in memory, never an independent edit."""
    audit = root / 'scripts/station-alignment.tsv'
    if audit.exists():
        with audit.open(encoding='utf-8') as stream:
            for row in csv.DictReader(stream, delimiter='\t'):
                parts = symbols.get(row['station'], {}).get('parts', [])
                i = int(row['part'])
                if i >= len(parts):
                    continue
                part = parts[i]
                source = float(row['sourceX']), float(row['sourceY'])
                target = float(row['x']), float(row['y'])
                if (part['x'], part['y']) == target and source != target:
                    part.update(x=source[0], y=source[1])


def services(root):
    """Yield path assignments in traversal order and each measured capsule contact."""
    scripts = root / 'scripts'
    if root.name == 'shenyang':
        raw = load(scripts / 'amap-shenyang-source.json')['l']
        for line, item in load(scripts / 'geometry.json')['lines'].items():
            stops = next(l['st'] for l in raw if l['ln'] == line+'号线')
            if line == '1':
                stops = stops[::-1]
            assert len(stops) == len(item['anchors'])
            yield line, [s['n'] for s in stops], {}
    elif root.name == 'wuhan':
        reports = load(scripts / 'route-review.json')
        for line, (names,) in load(scripts / 'line-paths.json').items():
            yield line, names, reports[line][0]['capsuleContacts']
    else:
        for report in load(scripts / 'route-tracing-report.json'):
            line = report['id']
            contacts = {r['name']: xy(r) for r in report['stationCoverage']}
            names = [r['name'] for r in report['stationCoverage']]
            # Both planned stops are physically on the first interval.
            if line == 's3':
                assert names[:2] == ['福田', '资阳临空']
                names.insert(1, '芦葭')
            if root.name == 'hangzhou' and names[:2] == ['吴山前村', '火车西站']:
                names.insert(1, '汤家村')
            yield line, names, contacts


def route_index(root, symbols):
    raw = load(root / 'data/route-paths.json')
    paths = {r['id']: [curves(path) for path in r['paths']] for r in raw}
    index = defaultdict(list)
    counters = defaultdict(int)
    for line, names, contacts in services(root):
        j = counters[line]
        counters[line] += 1
        chain = paths[line][j]
        previous = -1
        for k, name in enumerate(names):
            if k and name == names[0] and k == len(names)-1:
                assert np.linalg.norm(chain[-1, 3] - chain[0, 0]) < .01
                continue
            matches = [(i, p) for i, p in enumerate(symbols[name]['parts']) if line in p['lines']]
            if len(matches) > 1:
                assert (root.name, name, line) == ('chengdu', '新业路', 'r2')
                matches = [matches[j]]  # lower main-line, upper branch platform
            (i, p), = matches
            contact = contacts.get(name, xy(p)) if p['width'] != p['height'] else xy(p)
            dist, _, where, _ = nearest(contact, chain)
            if k == 0 and names[-1] == name:
                where = 0
            if where <= previous or dist > 4:
                raise ValueError(f'Review {name} on {line}.{j}: {dist=} {where=} {previous=}')
            previous = where
            index[name, i].append((line, j, chain, contact))
    assert dict(counters) == {line: len(items) for line, items in paths.items()}
    # Chengdu 19's tail adds no platform. Both Wuhan tram return branches
    # connect the same two circles as the outbound service, in reverse order.
    for route in raw:
        for branch in route.get('branchPaths', []):
            line = route['id']
            if (root.name, line) == ('chengdu', '19'):
                continue
            assert root.name == 'wuhan' and line in ('l1', 'l3')
            for name in ('光谷:创业街', '光谷:华中大'):
                index[name, 0].append((line, 'return', curves(branch), xy(symbols[name]['parts'][0])))
    return index


def center(city, name, part, paths):
    p = xy(part)
    if (city, name) == ('chengdu', '龙港'):
        # Line 8 ends just short of 19. Center between its end and the 19 foot.
        end = paths[0][-1, 3]
        assert part['lines'] == ['8', '19'] and np.linalg.norm(end-p) < 3
        return (end + nearest(end, paths[1])[1]) / 2
    if (city, name) == ('chengdu', '新业路'):
        # The route fork is between two separate platforms, not one center.
        # Keep their original level along the north/south separation axis.
        chain, = paths
        q = p
        for _ in range(8):
            _, foot, _, tangent = nearest(q, chain)
            q = foot + tangent * ((p[1]-foot[1])/tangent[1])
        assert np.linalg.norm(q-p) < 4.5
        return q
    return balanced(p, paths)


def payload(root):
    city = root.name
    symbol_path = root / 'data/station-symbols.json'
    symbols = load(symbol_path)
    stations_path = root / 'data/stations.ts'
    prefix, text = stations_path.read_text(encoding='utf-8').split(MARKER)
    stations = json.loads(text.rstrip(';\n'))
    planned_path = root / 'data/planned-stations.json'
    planned = load(planned_path) if planned_path.exists() else []
    by_id = {s['id']: s for s in stations + planned}
    assert by_id.keys() == symbols.keys()
    current = {name: [xy(p) for p in s['parts']] for name, s in symbols.items()}
    restore_sources(root, symbols)
    index = route_index(root, symbols)
    audit = io.StringIO()
    writer = csv.writer(audit, delimiter='\t', lineterminator='\n')
    writer.writerow(HEADER)
    moved = {}
    stats = defaultdict(list)
    for name, symbol in symbols.items():
        parts = symbol['parts']
        station = by_id[name]
        assert set(station['lines']) == {line for p in parts for line in p['lines']}
        has_shift = False
        for i, part in enumerate(parts):
            source = xy(part)
            hits = index[name, i]
            assert set(part['lines']) == {hit[0] for hit in hits}, name
            circle = part['width'] == part['height']
            shape = ('circle' if len(hits) == 1 else 'shared') if circle else 'capsule'
            if circle:
                q = center(city, name, part, [hit[2] for hit in hits])
                # Rounded single-line feet and small multi-line balance residuals
                # are already aligned. Avoid repeated drift on shared branches
                # when there is no saved one-time audit to restore old anchors.
                dz = np.linalg.norm(q - source)
                tolerance = 1e-6 if shape == 'circle' else .1
                if dz > tolerance or (shape == 'shared' and
                                      max(nearest(source, route)[0] for _, _, route, _ in hits) > 1.0):
                    part.update(x=num(q[0]), y=num(q[1]))
                    has_shift = True
            # Keep unchanged original numeric representation and user edits.
            target = xy(part)
            moved[tuple(current[name][i])] = target
            for line, j, chain, contact in hits:
                before = nearest(contact, chain)[0]
                after, foot, _, _ = nearest(target if circle else contact, chain)
                if circle:
                    if after > (1e-6 if shape == 'circle' else 1.0):
                        raise ValueError(f'Review {name}/{line}: {after} px')
                else:
                    # A rotated capsule has independent, source-backed line
                    # contacts. Verify each foot inside its rounded outline.
                    angle = math.radians(part['angle'])
                    axis = np.array([math.cos(angle), math.sin(angle)])
                    half = (part['width']-part['height'])/2
                    along = np.clip((foot-source) @ axis, -half, half)
                    assert np.linalg.norm(foot-source-along*axis) < part['height']/2, (name, line)
                writer.writerow([name, i, line, j, shape, *source.tolist(), *target.tolist(),
                                 *map(num, contact), *map(num, foot), num(before), num(after)])
                stats[shape].append((before, after))
        # Preserve the distinction between an associated primary platform and
        # a logical center shared by several equally ranked parts.
        if len(parts) == 1 or (city == 'chengdu' and name in ('天河路', '成都西站', '望丛祠', '新业路')):
            station.update(x=parts[0]['x'], y=parts[0]['y'])
        elif has_shift:
            avg = np.mean([xy(p) for p in parts], axis=0)
            station.update(x=num(avg[0]), y=num(avg[1]))
    for symbol in symbols.values():
        links = symbol.get('connections', [])
        if 'gradient' in symbol:
            links = links + [symbol['gradient']]
        for link in links:
            for suffix in ('1', '2'):
                x, y = 'x'+suffix, 'y'+suffix
                old = link[x], link[y]
                if old in moved and not np.array_equal(old, moved[old]):
                    link[x], link[y] = map(num, moved[old])
    print(city, len(symbols), 'stations,', len(moved), 'parts.')
    for shape, values in stats.items():
        print(shape, len(values), 'contacts, max distances', np.max(values, axis=0))
    yield root / 'scripts/station-alignment.tsv', audit.getvalue()
    if city != 'shenyang':
        def dump(data):
            return json.dumps(data, ensure_ascii=False, indent=2)
        yield symbol_path, dump(symbols)+'\n'
        yield stations_path, prefix+MARKER+dump(stations)+';\n'
        if planned:
            yield planned_path, dump(planned)+'\n'
        if city == 'hangzhou':
            topology = root / 'scripts/transfer-topology-overrides.json'
            yield topology, dump({**load(topology), '御道': symbols['御道']})+'\n'


def run(city, write=False, audit=None):
    updates = list(payload(ROOT / city))
    for path, content in updates:
        if path.name == 'station-alignment.tsv':
            if audit is not None:
                with audit.open('x', encoding='utf-8', newline='') as handle:
                    handle.write(content)
            continue
        old = path.read_bytes() if path.exists() else b''
        if b'\r\n' in old:
            content = content.replace('\n', '\r\n')
        if old == content.encode('utf-8'):
            continue
        if not write:
            raise ValueError(f'{path.name} needs rebuilding; run with --write after reviewing the source')
        path.write_bytes(content.encode('utf-8'))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('city', choices=CITIES)
    parser.add_argument('--write', action='store_true')
    parser.add_argument('--audit', type=Path, help='save a TSV to this new file')
    args = parser.parse_args()
    run(args.city, args.write, args.audit)
