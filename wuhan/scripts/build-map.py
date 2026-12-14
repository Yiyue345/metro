"""Generate the Wuhan map from the reviewed station anchors and local reference."""
import argparse
from collections import defaultdict
import csv
import heapq
import math
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[1]
WORK = ROOT.parent / "output/playwright/wuhan"
DATA = ROOT / "data"
SCRIPTS = ROOT / "scripts"
sys.path.insert(0, str(ROOT.parent / "hangzhou/scripts"))
sys.path.insert(0, str(ROOT.parent / "shenzhen/.ocr-deps"))
sys.path.insert(0, str(ROOT.parent / "chengdu/scripts"))
from importlib import import_module
import cv2
import numpy as np
from PIL import Image
sys.path.insert(0, str(ROOT.parent / "shenzhen/scripts"))
from align_station_parts import run as align_parts
from route_curves import make_curve
from station_routes import centering_weight, repair_stations
from tram_refinements import fit_refinements, refine_curve
import json

inverse = import_module("fetch-roster-coordinates").inverse
write = import_module("read-reference").write


def read(path):
    return json.loads(path.read_text("utf-8"))


NAME_OVERRIDES = {
    "青仔村(轨道产业基地)": "青仔村（轨道产业基地）",
    "黄家湖(武科大)": "黄家湖（武科大）",
    "葛店南站": "葛店南站",
}
COLORS = {
    "1": "#0067a1", "2": "#ec9cbb", "3": "#d3b466", "4": "#a7d30b",
    "5": "#a43034", "6": "#007128", "7": "#eb7c16", "8": "#9eabab",
    "11": "#f6d300", "12": "#00a5ea", "16": "#c24c6e", "19": "#01a37c",
    "21": "#b2007a", "chedu": "#e97a31", "l1": "#8e6ba5", "l2": "#61ab94",
    "l3": "#438fc4", "skyrail": "#03b9df",
}
AUXILIARY_NAMES = {
    "chedu": "车都 T1", "l1": "光谷 L1", "l2": "光谷 L2", "l3": "光谷 L3", "skyrail": "光谷空轨",
}
VIRTUAL = [
    ("丹水池:1", "丹水池:12"), ("兴业路:3", "兴业路:12"),
    ("汉口火车站", "汉口站北广场"), ("武昌火车站", "武昌站东广场"),
    ("复兴路", "紫阳湖"), ("武汉火车站", "武汉站东广场"),
    ("武汉火车站", "武汉站西广场"), ("武汉站东广场", "武汉站西广场"),
]
WALK = [
    ("光谷:华中大", "华中科技大学"),
    ("光谷:步行街省中医院", "珞雄路"), ("光谷:雄楚大道", "关山大道"),
    ("光谷:佛祖岭", "佛祖岭"), ("光谷:光谷大道", "金融港北"),
    ("光谷:光谷七路", "光谷七路"), ("光谷:光谷五路", "新月溪公园"),
    ("空轨:高新大道", "光谷四路"), ("空轨:高新二路", "光谷:光谷四路"),
]
SEPARATE = {"丹水池", "兴业路"}


def route_key(name, line):
    return f"{name}:{line}" if name in SEPARATE else name


def load_stations():
    nodes = read(SCRIPTS / "metro-anchors.json")
    records = {}
    coordinates = {}
    paths = {}
    for route in read(SCRIPTS / "amap-wuhan-source.json")["l"]:
        line = "21" if route["ln"] == "阳逻线" else route["ln"].removesuffix("号线")
        sequence = []
        for entry in route["st"]:
            name = entry["n"]
            key = route_key(name, line)
            lon, lat = map(float, entry["sl"].split(","))
            wgs_lat, wgs_lon = inverse(lat, lon)
            coordinates.setdefault(key, {"lat": wgs_lat, "lon": wgs_lon})
            english = entry.get("multilang", {}).get("n", {}).get("en", "") or entry["sp"].title()
            records.setdefault(key, {"name": NAME_OVERRIDES.get(name, name), "english": english,
                                     "point": nodes[key], "lines": [], "aliases": [name]})
            records[key]["lines"].append(line)
            sequence.append(key)
        if line == "12":
            sequence.append(sequence[0])
        paths[line] = [sequence]

    by_system = defaultdict(list)
    with (SCRIPTS / "auxiliary-stops.tsv").open(encoding="utf-8", newline="") as stream:
        for item in csv.DictReader(stream, delimiter="\t"):
            system, name = item["system"], item["name"]
            prefix = {"optics": "光谷:", "skyrail": "空轨:"}.get(system, "")
            key = prefix + name
            records[key] = {"name": name, "english": item["english"],
                            "point": [int(item["x"]), int(item["y"])], "lines": [], "aliases": []}
            by_system[system].append(key)
    chedu, optics, skyrail = (by_system[system] for system in ["chedu", "optics", "skyrail"])
    paths.update({
        "chedu": [chedu],
        "l1": [optics[:10] + optics[15:22]],
        "l2": [optics[10:15][::-1] + optics[15:18] + optics[22:]],
        "l3": [optics[:15]],
        "skyrail": [skyrail],
    })
    for line in AUXILIARY_NAMES:
        for key in paths[line][0]:
            records[key]["lines"].append(line)
    auxiliary_coordinates = SCRIPTS / "auxiliary-coordinates.json"
    if auxiliary_coordinates.exists():
        coordinates.update({key: item["coordinate"] for key, item in read(auxiliary_coordinates).items()})
    return records, paths, coordinates


def connector(a, b, points, kind="out-of-station"):
    x1, y1 = points[a][:2]
    x2, y2 = points[b][:2]
    return {"x1": x1, "y1": y1, "x2": x2, "y2": y2, "kind": kind}


def station_symbols(records, route_anchors):
    result = {}
    external = {station for pair in VIRTUAL + WALK for station in pair}
    for key, station in records.items():
        point, lines = station["point"], station["lines"]
        x, y = point[:2]
        transfer = len(lines) > 1 or key in external
        auxiliary = all(line in AUXILIARY_NAMES for line in lines)
        width, height, angle = point[2:] if len(point) == 5 else (9, 9, 0) if auxiliary else (11, 11, 0)
        if key in route_anchors:
            # Gradient colors follow each line's position along the capsule.
            direction = (math.cos(math.radians(angle)), math.sin(math.radians(angle)))
            contacts = route_anchors[key]
            lines = sorted(lines, key=lambda line: math.sumprod(contacts[line], direction))
        part = {"x": x, "y": y, "width": width, "height": height, "angle": angle,
                "lines": lines, "transfer": transfer}
        result[key] = {"parts": [part]}
    for a, b in VIRTUAL + WALK:
        result[a].setdefault("connections", []).append(connector(a, b, {k: s["point"] for k, s in records.items()}))
    result["车轮广场"]["connections"] = [connector("车轮广场", "沌阳大道", {k: s["point"] for k, s in records.items()}, "passage")]
    for key, left, right in [
        ("新荣", (1978.5, 1513, "21"), (1984.5, 1518, "1")),
        ("光霞", (1751.8, 2650, "12"), (1757.5, 2645.9, "5")),
    ]:
        x1, y1, line1 = left
        x2, y2, line2 = right
        result[key] = {"joined": True, "parts": [
            {"x": x, "y": y, "width": 11, "height": 11, "angle": 0, "lines": [line], "transfer": True}
            for x, y, line in (left, right)
        ], "gradient": {"x1": x1, "y1": y1, "x2": x2, "y2": y2, "lines": [line1, line2]}}
    return result


NEIGHBORS = [(x, y, math.hypot(x, y)) for x in (-1, 0, 1) for y in (-1, 0, 1) if x or y]


def trace(a, b, outside, inside):
    start = tuple(round(v / 2) for v in a)
    end = tuple(round(v / 2) for v in b)
    margin = min(130, max(23, round(math.dist(start, end) * .37)))
    x0, y0 = [max(0, min(p, q) - margin) for p, q in zip(start, end)]
    x1, y1 = [max(p, q) + margin + 1 for p, q in zip(start, end)]
    distance = outside[y0:y1, x0:x1]
    depth = inside[y0:y1, x0:x1]
    cost = (1 + .84 * np.minimum(distance, 55) ** 1.7 + .9 / (depth + 1)).tolist()
    height, width = distance.shape
    sx, sy = start[0] - x0, start[1] - y0
    ex, ey = end[0] - x0, end[1] - y0
    first, last = (sx, sy), (ex, ey)
    previous = {}
    best = {first: 0}
    queue = [(math.dist(first, last), 0, first)]
    while queue:
        _, weight, current = heapq.heappop(queue)
        if weight > best[current]:
            continue
        if current == last:
            break
        x, y = current
        for dx, dy, step in NEIGHBORS:
            nx, ny = x + dx, y + dy
            if not 0 <= nx < width or not 0 <= ny < height:
                continue
            next_point = (nx, ny)
            tentative = weight + step * (cost[y][x] + cost[ny][nx]) / 2
            if tentative < best.get(next_point, math.inf):
                best[next_point] = tentative
                previous[next_point] = current
                heapq.heappush(queue, (tentative + math.hypot(ex - nx, ey - ny), tentative, next_point))
    points = [last]
    while points[-1] != first:
        points.append(previous[points[-1]])
    points.reverse()
    raw = [(2 * (x + x0), 2 * (y + y0)) for x, y in points]
    off_band = sum(distance[y, x] > 3.5 for x, y in points) / len(points)
    length = sum(math.dist(p, q) for p, q in zip(raw, raw[1:]))
    return [a, *raw[1:-1], b], round(off_band, 3), round(length, 1)


def build_routes(paths, symbols, image, route_anchors, *, save_preview=True):
    half = cv2.resize(image, None, fx=.5, fy=.5, interpolation=cv2.INTER_AREA)
    saturation = half.max(2) - half.min(2)
    mask_options = {
        "chedu": ["#f47122", "#ff873d"],
        "l1": ["#b477fb", "#9e62f4", "#a70dff"],
        "l2": ["#b477fb", "#9e62f4", "#72c8a9"],
        "l3": ["#b477fb", "#298ec0", "#528bc1"],
        "skyrail": ["#04bce4", "#00aeda"],
    }
    routes, report = [], {}
    route_image = Image.new("RGB", (image.shape[1], image.shape[0]), "white")
    from PIL import ImageDraw
    draw = ImageDraw.Draw(route_image)
    manuals = read(SCRIPTS / "route-waypoints.json")
    tram_refinements = fit_refinements(read(SCRIPTS / "route-refinements.json"))
    shared_tram_intervals = {}
    for line, sequences in paths.items():
        colors = mask_options.get(line, [COLORS[line]])
        palette = np.array([list(bytes.fromhex(color[1:])) for color in colors])
        threshold = 42 if line == "8" else 92 if line in AUXILIARY_NAMES else 62
        min_saturation = 6 if line == "8" else 24
        outlined = line in {"chedu", "skyrail"}
        mask = np.zeros(half.shape[:2], dtype=bool)
        for rgb in palette:
            delta = np.linalg.norm(half - rgb, axis=2)
            mask |= (delta < threshold) & (saturation > min_saturation)
        if outlined:
            # Join the parallel colored edges around the narrow white interior.
            mask = cv2.morphologyEx(mask.astype("uint8"), cv2.MORPH_CLOSE,
                                    np.ones((3, 3), dtype="uint8")).astype(bool)
        outside = cv2.distanceTransform((~mask).astype("uint8"), cv2.DIST_L2, 5)
        inside = cv2.distanceTransform(mask.astype("uint8"), cv2.DIST_L2, 5)
        keys = {key for sequence in sequences for key in sequence}
        parts = {key: next(p for p in symbols[key]["parts"] if line in p["lines"]) for key in keys}
        manual_contacts = {key: values[line] for key, values in route_anchors.items() if line in values}
        anchors = {key: tuple(manual_contacts.get(key, (part["x"], part["y"]))) for key, part in parts.items()}

        def repair(intervals, sequence):
            return repair_stations(intervals, sequence, parts, anchors, manual_contacts, image,
                                   palette, threshold, min_saturation, outlined, line)

        def center_weights(points):
            return centering_weight(points, parts.values())

        width = {"chedu": 3.8, "l1": 6, "l2": 5.5, "l3": 3.4, "skyrail": 4}.get(line, 8)
        route = {"id": line, "color": COLORS[line], "width": width, "paths": []}
        report[line] = []
        for sequence in sequences:
            intervals, segments = [], []
            for a, b in zip(sequence, sequence[1:]):
                start, end = anchors[a], anchors[b]
                via = manuals.get(line, {}).get(a + "→" + b, [])
                ordered = [start, *map(tuple, via), end]
                if line in {"l1", "l2", "l3"} and (a, b) in shared_tram_intervals:
                    legs, off_band, length = shared_tram_intervals[a, b]
                else:
                    legs, off_band, length = [], [], 0
                    for p, q in zip(ordered, ordered[1:]):
                        points, fraction, traveled = trace(p, q, outside, inside)
                        legs.append(points)
                        off_band.append(fraction)
                        length += traveled
                    if line in {"l1", "l2", "l3"}:
                        shared_tram_intervals[a, b] = (legs, off_band, length)
                        shared_tram_intervals[b, a] = ([leg[::-1] for leg in reversed(legs)], off_band, length)
                intervals.append(legs)
                segments.append({"from": a, "to": b, "length": round(length, 1),
                                 "directLength": round(math.dist(start, end), 1), "maxOffBandFraction": max(off_band)})
            polyline, contacts = repair(intervals, sequence)
            stations = [contacts.get(key, anchors[key]) for key in sequence]
            auxiliary = line in AUXILIARY_NAMES
            curve, curve_points, stats = make_curve(polyline, image, colors[0], stations,
                                                     smoothing=3.2 if auxiliary else 4,
                                                     knot_spacing=6 if auxiliary else 9,
                                                     centering_weight=center_weights)
            if line in {"l1", "l3"}:
                curve, curve_points, stats = refine_curve(curve, polyline, image.shape[:2], stats, tram_refinements)
            draw.line([tuple(p) for p in curve_points], fill=COLORS[line], width=round(width))
            coverage = [round(float(np.linalg.norm(np.asarray(curve_points) - station, axis=1).min()), 2)
                        for station in stations]
            route["paths"].append(curve)
            report[line].append({"stations": sequence, "maxStationDistance": max(coverage),
                                 "stationDistances": dict(zip(sequence, coverage)),
                                 "capsuleContacts": contacts, "segments": segments, "curve": stats})
        if line in {"l1", "l3"}:
            # Return trips take the eastern side of the terminal loop. The
            # two west-side stops are served in the outbound direction only.
            a, b = "光谷:创业街", "光谷:华中大"
            waypoints = [anchors[a], *manuals["l1"][a + "→" + b], anchors[b]]
            legs = [trace(p, q, outside, inside)[0] for p, q in zip(waypoints, waypoints[1:])]
            trail, _ = repair([legs], [a, b])
            curve, points, _ = make_curve(trail, image, colors[0], [anchors[a], anchors[b]],
                                          smoothing=1.4, knot_spacing=4, centering_weight=center_weights)
            route["branchPaths"] = [curve]
            draw.line([tuple(p) for p in points], fill=COLORS[line], width=round(width))
        routes.append(route)
        print(line, max(path["maxStationDistance"] for path in report[line]), flush=True)
    if save_preview:
        route_image.save(WORK / "traced-routes.png")
    write(SCRIPTS / "route-review.json", report)
    return routes


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--routes-only", action="store_true",
                        help="Rebuild route paths and the route review from the current reference and anchors")
    args = parser.parse_args()
    records, paths, coordinates = load_stations()
    source = read(DATA / "source-meta.json")
    geometry = read(SCRIPTS / "anchor-overrides.json")
    route_anchors = read(SCRIPTS / "route-anchors.json")
    for key, value in geometry.items():
        records[key]["point"] = value
    stations = [{"id": key, "name": r["name"], "x": r["point"][0], "y": r["point"][1],
                 "lines": r["lines"], "aliases": list(dict.fromkeys(r["aliases"] + ([r["name"] + "站"] if not r["name"].endswith("站") else [])))}
                for key, r in records.items()]
    symbols = station_symbols(records, route_anchors)
    lines = [{"id": line, "name": AUXILIARY_NAMES.get(line, "阳逻线" if line == "21" else line + "号线"),
              "color": COLORS[line]} for line in paths]
    header = """export interface Station { id: string; name: string; x: number; y: number; lines: string[]; aliases?: string[] }
import planned from './planned-stations.json';
export const plannedStations: Station[] = planned;
"""
    title = {"width": source["width"], "height": source["height"], "edition": source["edition"]}
    ts = header + "export const mapMeta = " + json.dumps(title) + ";\n"
    ts += "export const lines = " + json.dumps(lines, ensure_ascii=False, indent=2) + ";\n"
    ts += "export const stations: Station[] = " + json.dumps(stations, ensure_ascii=False, indent=2) + ";\n"
    image = np.asarray(Image.open(WORK / "reference.png").convert("RGB")).astype(np.float32)
    assert image.shape[:2] == (source["height"], source["width"])
    routes = build_routes(paths, symbols, image, route_anchors, save_preview=not args.routes_only)
    if args.routes_only:
        write(DATA / "route-paths.json", routes)
        return

    (DATA / "stations.ts").write_text(ts, encoding="utf-8")
    write(DATA / "station-symbols.json", symbols)
    write(DATA / "station-coordinates.json", coordinates)
    write(DATA / "station-english.json", {key: r["english"] for key, r in records.items()})
    write(DATA / "transfer-links.json", {
        "virtual": VIRTUAL, "walk": WALK, "passage": [("车轮广场", "沌阳大道")],
    })
    write(DATA / "line-colors.json", COLORS)
    write(SCRIPTS / "line-paths.json", paths)
    for name, defaults in {
        "station-notes": {}, "visited-stations": [], "planned-stations": [],
        "basemap": read(ROOT.parent / "chengdu/data/basemap.json"),
    }.items():
        target = DATA / f"{name}.json"
        if not target.exists():
            write(target, defaults)
    write(DATA / "route-paths.json", routes)
    align_parts("wuhan", write=True)


if __name__ == "__main__":
    main()
