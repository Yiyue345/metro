"""Place labels near their stations while clearing station rings and route strokes."""
import math
from pathlib import Path
from functools import lru_cache

from importlib import import_module

build = import_module("build-map")
import cv2
import numpy as np
from PIL import ImageFont

FONT_DIR = Path("C:/Windows/Fonts")
font = {size: ImageFont.truetype(str(FONT_DIR / "msyh.ttc"), size) for size in [10, 11, 12, 13, 14]}
english_font = ImageFont.truetype(str(FONT_DIR / "arial.ttf"), 8)


@lru_cache(maxsize=None)
def chinese_width(size, text):
    return font[size].getlength(text)

records, _, _ = build.load_stations()
for key, point in build.read(build.SCRIPTS / "anchor-overrides.json").items():
    records[key]["point"] = point
symbols = build.read(build.DATA / "station-symbols.json")
transport = build.read(build.DATA / "transport-transfers.json")
review = build.read(build.SCRIPTS / "label-overrides.json")
image = build.read(build.DATA / "source-meta.json")


def boxes_overlap(a, b):
    return a[0] < b[2] and b[0] < a[2] and a[1] < b[3] and b[1] < a[3]


def distance_to_box(box, x, y):
    return math.hypot(max(box[0] - x, 0, x - box[2]), max(box[1] - y, 0, y - box[3]))


def station_box(part):
    x, y, w, h = [part[key] for key in ["x", "y", "width", "height"]]
    angle = math.radians(part["angle"])
    dx = 2.5 + h / 2 + (w - h) / 2 * abs(math.cos(angle))
    dy = 2.5 + h / 2 + (w - h) / 2 * abs(math.sin(angle))
    return (x - dx, y - dy, x + dx, y + dy)


def english_lines(text, maximum):
    lines = []
    for word in text.split():
        if lines and len(lines[-1]) + len(word) < maximum:
            lines[-1] += " " + word
        else:
            lines.append(word)
    return lines


def label_boxes(label, name, en, badges):
    x, y, anchor, size = [label[key] for key in ["x", "y", "anchor", "fontSize"]]
    def text_box(width, top, bottom):
        left = x - (width if anchor == "end" else width / 2 if anchor == "middle" else 0)
        return (left - 2, top - 1.5, left + width + 2, bottom + 1.5)
    width = chinese_width(size, name)
    result = [text_box(width, y - size, y + 2)]
    for i, line in enumerate(english_lines(en, label["englishLineLength"])):
        result.append(text_box(english_font.getlength(line) * 1.06, y + 2 + 9 * i, y + 11 + 9 * i))
    # Match the public component's badge positioning calculation.
    intrinsic = sum(size * (.6 if ord(ch) < 128 else 1) for ch in name)
    end = x + (intrinsic if anchor == "start" else intrinsic / 2 if anchor == "middle" else 0)
    for i in range(badges):
        left = end + 5 + label.get("badgeOffsetX", 0) + i * (size + 6)
        top = y - size - 3 + label.get("badgeOffsetY", 0)
        result.append((left - 1, top - 1, left + size + 3, top + size + 3))
    return result


def route_coverage(routes, width, height):
    mask = np.zeros((height, width), dtype=np.uint8)
    t = np.arange(9)[:, None] / 9
    weights = np.column_stack(((1 - t) ** 3, 3 * t * (1 - t) ** 2, 3 * t ** 2 * (1 - t), t ** 3))
    for route in routes:
        for path in route["paths"] + route.get("branchPaths", []):
            coordinates = np.array([token.split(",") for token in path.split() if token not in {"M", "C"}], dtype=float)
            controls = coordinates[1:].reshape(-1, 3, 2)
            segments = np.concatenate((coordinates[:-1:3, None, :], controls), axis=1)
            points = np.vstack(((weights @ segments).reshape(-1, 2), coordinates[-1]))
            # Keep subpixel path positions when drawing the SVG stroke into the mask.
            cv2.polylines(mask, [np.rint(points * 8).astype(np.int32)], False, 1, round(route["width"]), shift=3)
    return cv2.integral(mask)


def route_overlap(boxes, coverage):
    area = 0
    for box in boxes:
        x0, y0, x1, y1 = map(round, box)
        area += int(coverage[y1, x1] - coverage[y0, x1] - coverage[y1, x0] + coverage[y0, x0])
    return area


station_obstacles = [station_box(part) for symbol in symbols.values() for part in symbol["parts"]]
route_obstacles = route_coverage(build.read(build.DATA / "route-paths.json"), image["width"], image["height"])
label_results = {}
label_obstacles = []
scores = {}
route_overlaps = {}
xy = {key: record["point"][:2] for key, record in records.items()}
order = sorted(xy, key=lambda key: (
    key not in review,
    -sum(math.dist(xy[key], point) < 112 for point in xy.values()),
    -len(transport.get(key, [])), -len(records[key]["name"]),
))

for key in order:
    record = records[key]
    x, y = xy[key]
    name, en = record["name"], record["english"]
    count = len(transport.get(key, []))
    size = 11 if not any(line.isdigit() for line in record["lines"]) else 14
    near = [box for box in station_obstacles + label_obstacles
            if box[2] > x - 285 and box[0] < x + 285 and box[3] > y - 180 and box[1] < y + 180]
    peers = [point for other, point in xy.items() if other != key and math.dist(point, (x, y)) < 155]
    wrapping = {}
    for limit in (26, 18, 34):
        wrapping.setdefault(tuple(english_lines(en, limit)), limit)
    alternatives = []
    for gap in (10, 13, 17, 23, 29, 37, 47, 60, 76, 95, 120):
        for s in (size, size - 1):
            for lines, limit in wrapping.items():
                base_positions = [
                    (x + gap, y + 2, "start", 0),
                    (x - gap, y + 2, "end", 2),
                    (x, y + gap + s, "middle", 3),
                    (x, y - gap - 9 * len(lines) - 2, "middle", 4),
                    (x + gap, y - gap - 9 * len(lines) / 2, "start", 3),
                    (x - gap, y - gap - 9 * len(lines) / 2, "end", 4),
                    (x + gap, y + gap + s / 2, "start", 5),
                    (x - gap, y + gap + s / 2, "end", 6),
                ]
                for label_x, label_y, anchor, penalty in base_positions:
                    for shift in (0, -5, 5, -11, 11, -18, 18, -26, 26):
                        dx = shift if anchor == "middle" else 0
                        dy = shift if anchor != "middle" else 0
                        label = {"x": round(label_x + dx, 2), "y": round(label_y + dy, 2), "anchor": anchor,
                                 "fontSize": s, "englishLineLength": limit}
                        name_box = label_boxes(label, name, "", 0)[0]
                        distance = distance_to_box(name_box, x, y)
                        score = distance + max(0, distance - 22) + penalty + abs(shift) * .24 + 5 * (size - s) + len(lines) * 4
                        alternatives.append((score, label))
    candidates = [(-1, review[key])] if key in review else sorted(alternatives, key=lambda candidate: candidate[0])
    best = None
    best_score = math.inf
    for cost, label in candidates:
        if cost >= best_score:
            break
        boxes = label_boxes(label, name, en, count)
        if any(box[0] < 0 or box[1] < 0 or box[2] > image["width"] or box[3] > image["height"] for box in boxes):
            continue
        if any(boxes_overlap(box, obstacle) for box in boxes for obstacle in near):
            continue
        overlap = route_overlap(boxes, route_obstacles)
        distance = distance_to_box(boxes[0], x, y)
        nearest_peer = min((distance_to_box(boxes[0], *point) for point in peers), default=math.inf)
        ambiguity = max(0, distance - nearest_peer - 3)
        # Cap the preference for clearing tracks so labels stay near the station.
        score = cost + 1.5 * ambiguity + (2 + 19 * overlap / (overlap + 32) if overlap else 0)
        if score < best_score:
            best_score = score
            best = label, boxes, overlap
    if best is None:
        raise ValueError(f"No clear label placement for {key}")
    label, boxes, overlap = best
    label_results[key] = label
    label_obstacles.extend(boxes)
    scores[key] = round(math.hypot(label["x"] - x, label["y"] - y), 1)
    if overlap:
        route_overlaps[key] = overlap

build.write(build.DATA / "station-labels.json", label_results)
build.write(build.SCRIPTS / "label-layout-review.json", {
    "stationCount": len(label_results), "estimatedSymbolOrLabelIntersections": 0,
    "routeOverlapPixelsByStation": route_overlaps,
    "anchorDistancePixels": scores,
})
print(f"Placed {len(label_results)} complete labels")
