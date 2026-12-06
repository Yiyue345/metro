"""Fit the reviewed centerline spans shared by Wuhan's L1 and L3 trams."""
import cv2
import numpy as np

from route_curves import resample
from station_routes import unit


def parse_curve(path):
    commands = path.split(" C ")
    points = np.array([list(map(float, point.split(",")))
                       for command in commands for point in command.removeprefix("M ").split()])
    knots = points[::3]
    cubics = np.stack((knots[:-1], points[1::3], points[2::3], knots[1:]), axis=1)
    return commands, knots, cubics


def sample_cubics(cubics):
    t = np.linspace(0, 1, 9)[:-1]
    m = 1 - t
    basis = np.column_stack((m ** 3, 3 * m ** 2 * t, 3 * m * t ** 2, t ** 3))
    return np.vstack(((basis @ cubics).reshape(-1, 2), cubics[-1, -1]))


def cubic_controls(start, end, departure, arrival):
    handle = np.linalg.norm(end - start) / 3
    return np.array([start, start + handle * departure, end - handle * arrival, end])


def format_cubic(cubic):
    # Extra precision keeps the directions of the short tight-bend handles.
    return " ".join(f"{x:.4f},{y:.4f}" for x, y in cubic[1:])


def fit_refinements(entries):
    refinements = []
    for entry in entries:
        guide = np.asarray(entry["guide"], dtype=float)
        directions = [unit(b - a) for a, b in zip(guide, guide[1:])]
        tangents = [directions[0], *(unit(a + b) for a, b in zip(directions, directions[1:])), directions[-1]]
        shared = [format_cubic(cubic_controls(a, b, u, v))
                  for a, b, u, v in zip(guide, guide[1:], tangents, tangents[1:])]
        refinements.append((entry, guide, tangents, shared))
    return refinements


def join_indices(knots, entry):
    gaps = np.linalg.norm(knots[:, None] - entry["joins"], axis=2)
    start, end = np.argmin(gaps, axis=0)
    if not 0 < start < end < len(knots) - 1 or max(gaps[start, 0], gaps[end, 1]) >= 3:
        raise ValueError(f"Tram hotspot #{entry['hotspot']}: review the joins against the traced route")
    return start, end


def refine_curve(path, rawpoints, shape, stats, refinements):
    commands, knots, cubics = parse_curve(path)
    parts = [commands[0]]
    cursor = 0
    for entry, guide, tangents, shared in refinements:
        start, end = join_indices(knots, entry)
        if start < cursor:
            raise ValueError("Tram refinements must follow the route in travel order")
        incoming = unit(knots[start] - cubics[start - 1, 2])
        outgoing = unit(cubics[end, 1] - knots[end])
        parts.extend(commands[cursor + 1:start + 1])
        parts.append(format_cubic(cubic_controls(knots[start], guide[0], incoming, tangents[0])))
        parts.extend(shared)
        parts.append(format_cubic(cubic_controls(guide[-1], knots[end], tangents[-1], outgoing)))
        cursor = end
    parts.extend(commands[cursor + 1:])
    path = " C ".join(parts)
    _, _, final_cubics = parse_curve(path)
    points = sample_cubics(final_cubics)

    # Recheck the serialized curve against the same traced corridor as the
    # baseline fit, including the two refitted spans and their joins.
    raster = np.ones(shape, dtype=np.uint8)
    raw = resample(rawpoints, 2)
    cv2.polylines(raster, [np.rint(raw).astype(np.int32)], False, 0, 1)
    distance = cv2.distanceTransform(raster, cv2.DIST_L2, 5)
    xs, ys = points.astype(np.float32).T
    values = cv2.remap(distance, xs, ys, cv2.INTER_LINEAR).ravel()
    stats = {**stats, "cubicCount": len(final_cubics),
             "maxTracedCorridorDeviation": round(float(values.max()), 2),
             "p95TracedCorridorDeviation": round(float(np.percentile(values, 95)), 2)}
    assert values.max() < 4.5, stats
    return path, points, stats
