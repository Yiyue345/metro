"""Align station markers to the final cubic SVG without changing source tracing anchors."""
import argparse
import csv
import json
import re
from collections import Counter, defaultdict
from io import StringIO
from pathlib import Path

import numpy as np

from station_part_geometry import curves, nearest

CITIES = ('shenzhen', 'dongguan', 'nanning', 'shaoxing')
ROOT = Path(__file__).resolve().parents[2]
PRECISION = 4  # same coordinate precision as the 2026.09 Shenzhen SVG


def read(path):
    return json.loads(path.read_text(encoding='utf-8-sig'))


def xy(row):
    return np.array([row['x'], row['y']], dtype=float)


def dataset(city):
    base = ROOT / city
    data = base / ('src/data' if city == 'shenzhen' else 'data')
    source = (data / 'stations.ts').read_text(encoding='utf-8')
    roster = json.loads(re.search(r'export const stations: Station\[\] = (.*?);', source, re.S)[1])
    planned = read(data / 'planned-stations.json')
    symbols = read(data / 'station-symbols.json')
    for st in planned:
        if 'symbol' in st:
            symbols[st['id']] = st['symbol']
    stations = {st['id']: st for st in roster + planned}
    if set(stations) != set(symbols):
        raise ValueError(f'{city}: missing or extra symbols')
    lookup = {name: st['id'] for st in stations.values() for name in [st['id'], *st['aliases']]}
    traces = read(base / 'scripts/route-tracing-report.json')
    paths = [(r['id'], i, curves(path)) for r in read(data / 'route-paths.json')
             for i, path in enumerate(r['paths'])]
    contacts = defaultdict(list)
    for (line, branch, curve), trace in zip(paths, traces, strict=True):
        if trace['id'] != line:
            raise ValueError(f'{city}: wrong trace order for {line}')
        anchors = [(lookup[st['name']], nearest(xy(st), curve)[2]) for st in trace['stationCoverage']]
        # Deferred stations are bypassed by the tracing roster. Insert on their own line.
        for st in planned:
            if line in st['lines'] and (city != 'shaoxing' or branch == 0):
                if st['id'] not in dict(anchors):
                    t = nearest(xy(st), curve)[2]
                    anchors.insert(sum(t > u for _, u in anchors), (st['id'], t))
        ts = np.array([t for _, t in anchors])
        if not np.all(np.diff(ts) > 0):
            raise ValueError(f'{city}/{line}/{branch}: trace order mismatch')
        ends = [0, *((ts[1:] + ts[:-1]) / 2), len(curve)]
        for k, (name, _) in enumerate(anchors):
            indices = [i for i, p in enumerate(symbols[name]['parts']) if line in p['lines']]
            if city == 'shenzhen' and name == '莲塘' and line == '8':
                indices = [0]  # same through-service joint as line 2
            [index] = indices
            contacts[name, index].append((line, branch, curve, ends[k], ends[k+1]))
    return data, stations, symbols, contacts


def project(point, contact):
    line, branch, curve, lo, hi = contact
    start = int(lo)
    dist, foot, param, _ = nearest(point, curve[start:int(np.ceil(hi))])
    if not lo <= start + param <= hi:
        raise ValueError(f'Uncertain order on {line}/{branch}: {point}')
    return dist, foot


def margin(part, center, foot):
    """Conservative clearance to the outer edge of the rotated rounded rectangle."""
    theta = np.radians(part['angle'])
    c, s = np.cos(theta), np.sin(theta)
    local = np.array([[c, s], [-s, c]]) @ (foot - center)
    half = np.array([part['width'], part['height']]) / 2
    radius = part.get('cornerRadius', min(half))
    outer = radius + (.8 if part['transfer'] else 0)
    return outer - np.linalg.norm(np.maximum(0, np.abs(local) - half + radius))


def replace_centers(path, moves):
    """Only patch matching x,y pairs. Retain formatting, including mixed EOL in stations.ts."""
    source = path.read_bytes().decode('utf-8')

    matches = Counter()

    def replace(m):
        pair = float(m[1]), float(m[3])
        if pair not in moves:
            return m[0]
        matches[pair] += 1
        x, y = moves[pair]
        return f'{x}{m[2]}{y}'

    result = re.sub(r'(?<="x": )([\d.]+)(,\s*"y":\s*)([\d.]+)', replace, source)
    # Only the Shenzhen and Nanning planned entries store the symbol inline.
    copies = 2 if path.name == 'planned-stations.json' and '"symbol"' in source else 1
    if matches != Counter({pair: copies for pair in moves}):
        raise ValueError(f'{path}: unexpected coordinate reuse or format')
    return result.encode('utf-8')


def align(city, write, audit=None):
    data, stations, symbols, contacts = dataset(city)
    part_moves, station_moves, planned_moves = {}, {}, {}
    report = StringIO()
    csvout = csv.writer(report, lineterminator='\n')
    csvout.writerow(('station', 'part', 'line', 'branch', 'policy', 'x0', 'y0', 'x1', 'y1',
                     'beforePx', 'afterPx', 'contactX', 'contactY', 'minClearancePx'))
    errors = []
    rounding_error = .5 * np.sqrt(2) * 10**-PRECISION
    changed = set()
    count = shifts = 0
    for name, symbol in symbols.items():
        station = stations[name]
        for index, part in enumerate(symbol['parts']):
            served = contacts[name, index]
            if not served or not set(part['lines']).issubset(path[0] for path in served):
                raise ValueError(f'{name}: missing line association')
            before = xy(part)
            hits = [project(before, path) for path in served]
            after = before
            if symbol.get('joined'):
                policy = 'reviewed-union'
            elif part['width'] != part['height'] or part.get('cornerRadius'):
                policy = 'shared-outline'
            elif len(served) > 1:
                # Shenzhen 2/8 through service: both paths end at exactly the same point.
                policy = 'through'
                if any(hit[0] > 1e-7 for hit in hits):
                    raise ValueError(f'{name}: check shared contact')
            else:
                policy = 'circle'
                count += 1
                distance, target = hits[0]
                # Review outliers rather than moving outside the original coloured core.
                if distance > part['width'] / 2 - 1.8:
                    raise ValueError(f'{name}: route misses original fill')
                if distance > rounding_error:
                    after = np.round(target, PRECISION)
                if len(symbol['parts']) == 1 and not np.array_equal(xy(station), before):
                    raise ValueError(f'{name}: marker and interaction position differ')
            if not np.array_equal(before, after):
                shifts += 1
                move = {tuple(before): tuple(after)}
                if 'symbol' not in station:
                    part_moves.update(move)
                if len(symbol['parts']) == 1 and 'symbol' not in station:
                    station_moves.update(move)
                if station.get('status') == 'planned':
                    planned_moves.update(move)
                changed.add(name)
            for path, (distance, _) in zip(served, hits):
                error, foot = project(after, path)
                clearance = margin(part, after, foot)
                # Joined outlines have a 3.6px white stroke clipped to the shape.
                if clearance < 1.8:
                    raise ValueError(f'{name}: recheck route at the station edge')
                if policy == 'circle':
                    errors.append(error)
                csvout.writerow((name, index, path[0], path[1], policy, *before, *after,
                                 round(distance, 7), round(error, 7), *foot.round(5), round(clearance, 5)))
    print(f'{city}: {len(stations)} stations, {len(contacts)} parts; {count} independent circles, '
          f'{shifts} shifts '
          f'({len(changed)} stations), maximum residual {max(errors):.7f}px')
    if max(errors) > rounding_error:
        raise ValueError(f'{city}: rounding failed')
    if audit is not None:
        with audit.open('x', encoding='utf-8', newline='') as handle:
            handle.write(report.getvalue())
    if changed and not write:
        raise ValueError(f'{city}: rerun with --write after reviewing the paths')
    if changed:
        outputs = {data / 'station-symbols.json': part_moves, data / 'stations.ts': station_moves,
                   data / 'planned-stations.json': planned_moves}
        staged = {path: replace_centers(path, moves) for path, moves in outputs.items() if moves}
        # Audit output is opt-in and kept outside normal generated map data.
        for path, content in staged.items():
            path.write_bytes(content)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('city', choices=CITIES)
    parser.add_argument('--write', action='store_true', help='apply the reviewed projection')
    parser.add_argument('--audit', type=Path, help='save a CSV to this new file')
    args = parser.parse_args()
    align(args.city, args.write, args.audit)
