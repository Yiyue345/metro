"""Measure the visible centerline along the network and at reviewed interchanges."""

import argparse
import json
import math
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[1]
sys.path.append(str(ROOT / ".ocr-deps"))
import numpy as np
from PIL import Image, ImageDraw

# Source-image rows relative to each line's own capsule contact. The wider
# bounds are where the correction tapers out. Sample only the exposed stripe.
WINDOWS = {
    "10": ((-76, 64), ((-51, -10), (23, 39))),
    "13": ((-63, 16), ((-48, -16),)),
    "2": ((-46, 46), ((-30, -11), (12, 34))),
}
COLOR_DISTANCE = 42  # Same RGB distance as the original trace's band mask.


def subdivide(segment, t):
    a, b, c, d = segment
    ab, bc, cd = (1 - t) * segment[:-1] + t * segment[1:]
    abc = (1 - t) * ab + t * bc
    bcd = (1 - t) * bc + t * cd
    point = (1 - t) * abc + t * bcd
    return np.array([a, ab, abc, point]), np.array([point, bcd, cd, d])


def parameter_at_row(segment, row):
    if row == segment[0, 1]:
        return 0.0
    if row == segment[-1, 1]:
        return 1.0
    ascending = segment[-1, 1] > segment[0, 1]
    lo, hi = 0.0, 1.0
    for _ in range(32):
        mid = (lo + hi) / 2
        _, right = subdivide(segment, mid)
        if (right[0, 1] < row) == ascending:
            lo = mid
        else:
            hi = mid
    return (lo + hi) / 2


def curve_x(segments, row):
    for segment in segments:
        if min(segment[0, 1], segment[-1, 1]) <= row <= max(segment[0, 1], segment[-1, 1]):
            _, right = subdivide(segment, parameter_at_row(segment, row))
            return right[0, 0]
    raise ValueError(f"No route near the interchange at row {row}")


def band_centers(image, trace, anchor, target, row_bounds):
    # The guide chooses the correct band when other colors cross or run nearby.
    lower, upper = row_bounds
    x0, x1 = round(anchor[0]) - 48, round(anchor[0]) + 49
    first, last = math.ceil(lower), math.floor(upper)
    crop = np.asarray(image.crop((x0, first, x1, last + 1)), dtype=float)
    distances = np.linalg.norm(crop - target, axis=2)
    near = np.abs(trace[:, 0] - anchor[0]) < 40
    for row, delta in enumerate(distances, first):
        above = trace[:, 1] > row
        starts = np.flatnonzero((above[:-1] != above[1:]) & near[:-1] & near[1:])
        if len(starts) != 1:
            continue
        a, b = trace[starts[0]:starts[0] + 2]
        guide_x = a[0] + (b[0] - a[0]) * (row - a[1]) / (b[1] - a[1])
        edges = np.flatnonzero(np.diff(np.r_[False, delta < COLOR_DISTANCE, False]))
        candidates = []
        for start, end in edges.reshape(-1, 2):
            if start == 0 or end == len(delta):
                continue  # Both edges must be visible.
            left = start - 1 + (delta[start - 1] - COLOR_DISTANCE) / (delta[start - 1] - delta[start])
            right = end - 1 + (COLOR_DISTANCE - delta[end - 1]) / (delta[end] - delta[end - 1])
            center = x0 + (left + right) / 2
            if 4 <= right - left <= 14 and abs(center - guide_x) <= 5:
                candidates.append(center)
        if len(candidates) == 1:
            yield row, candidates[0]


def apply_profile(segment, lower, upper, profile):
    # Split only where a correction starts/stops, or to keep a corrected
    # subsegment short. De Casteljau preserves the original outside pieces.
    a, b = segment[[0, -1], 1]
    start, stop = sorted(np.clip([lower, upper], min(a, b), max(a, b)))
    steps = max(1, math.ceil((stop - start) / 8))
    rows = np.linspace(start, stop, steps + 1)[1:-1].tolist()
    rows.extend(row for row in (lower, upper) if min(a, b) < row < max(a, b))
    parameters = sorted(parameter_at_row(segment, row) for row in rows)
    pieces = []
    previous = 0.0
    for end in [*parameters, 1.0]:
        piece, segment = subdivide(segment, (end - previous) / (1 - previous))
        previous = end
        if lower < (piece[0, 1] + piece[-1, 1]) / 2 < upper:
            # Map endpoint positions and tangent vectors through x += f(y).
            offsets, slopes = profile(piece[[0, -1], 1])
            piece[:, 0] += [
                offsets[0],
                offsets[0] + slopes[0] * (piece[1, 1] - piece[0, 1]),
                offsets[1] + slopes[1] * (piece[2, 1] - piece[3, 1]),
                offsets[1],
            ]
        pieces.append(piece)
    return pieces


def refine(image, route):
    line_id, anchor = route["id"], route["anchor"]
    limits, ranges = WINDOWS[line_id]
    lower, upper = (anchor[1] + y for y in limits)
    segments = np.array(route["segments"])
    nearby = np.flatnonzero(
        (segments[:, :, 0].min(axis=1) < anchor[0] + 45)
        & (segments[:, :, 0].max(axis=1) > anchor[0] - 45)
        & (segments[:, :, 1].min(axis=1) < upper)
        & (segments[:, :, 1].max(axis=1) > lower)
    )
    if not len(nearby) or len(nearby) != nearby[-1] - nearby[0] + 1:
        raise ValueError(f"L{line_id}: expected one continuous route through the review window")
    first, last = nearby[0], nearby[-1] + 1
    before = segments[first:last]
    deltas = np.diff(before[:, :, 1], axis=1)
    if not ((deltas > 0).all() or (deltas < 0).all()):
        raise ValueError(f"L{line_id}: expected a near-vertical approach with ordered rows")

    trace = np.array(route["samples"])
    rgb = np.array([int(route["color"][i:i + 2], 16) for i in (1, 3, 5)])
    measurements = [
        list(band_centers(image, trace, anchor, rgb, (anchor[1] + a, anchor[1] + b)))
        for a, b in ranges
    ]
    if any(len(reach) < 8 for reach in measurements):
        raise ValueError(f"L{line_id}: insufficient visible edges for the color band")
    fit = np.array([point for reach in measurements for point in reach[::2]])
    half_span = (upper - lower) / 2
    middle = (lower + upper) / 2
    z = (fit[:, 0] - middle) / half_span
    envelope = np.polynomial.Polynomial([1, 0, -2, 0, 1])
    basis = envelope(z)[:, None] * np.polynomial.polynomial.polyvander(z, 3)
    residual = fit[:, 1] - [curve_x(before, row) for row in fit[:, 0]]
    # Penalize higher orders so an occluded part of a capsule can't drive a wiggle.
    coefficients = np.linalg.lstsq(
        np.vstack([basis, np.diag([0, 0.2, 0.6, 0.8])]), np.r_[residual, np.zeros(4)], rcond=None
    )[0]
    displacement = envelope * np.polynomial.Polynomial(coefficients)
    derivative = displacement.deriv()

    def profile(rows):
        z = np.clip((rows - middle) / half_span, -1, 1)
        return displacement(z), derivative(z) / half_span

    if np.max(np.abs(displacement(np.linspace(-1, 1, 100)))) > 4.5:
        raise ValueError(f"L{line_id}: unexpected movement outside the traced corridor")
    after = [piece for segment in before for piece in apply_profile(segment, lower, upper, profile)]
    stats = []
    for reach in measurements:
        # Use the rows between fitting samples for the before/after comparison.
        held_out = reach[1::2]
        errors = [
            float(np.percentile([abs(curve_x(curve, row) - x) for row, x in held_out], 90))
            for curve in (before, after)
        ]
        rows = [held_out[0][0], held_out[-1][0]]
        if errors[1] > 1.5:
            raise ValueError(f"L{line_id} at rows {rows}: visible-band p90 did not meet 1.5 px: {errors}")
        stats.append({"rows": rows, "p90": [round(v, 2) for v in errors]})

    updated = np.concatenate([segments[:first], np.array(after), segments[last:]])
    return updated.tolist(), stats, (before, after)


def review_image(image, route, curves, directory):
    x, y = map(round, route["anchor"])
    x0, y0 = x - 38, y - 76
    scale = 4
    source = image.crop((x0, y0, x + 39, y + 77)).resize((77 * scale, 153 * scale), Image.Resampling.NEAREST)
    sheet = Image.new("RGB", (source.width * 3, source.height + 22), "white")
    for index, label in enumerate(("Reference", "Before", "After")):
        layer = source.copy()
        if index:
            draw = ImageDraw.Draw(layer)
            for segment in curves[index - 1]:
                points = [subdivide(segment, t)[0][-1] for t in np.linspace(0, 1, 300)]
                draw.line([tuple((p - [x0, y0]) * scale) for p in points], fill="#0066ff", width=2)
        sheet.paste(layer, (source.width * index, 22))
        ImageDraw.Draw(sheet).text((source.width * index + 8, 4), label, fill="black")
    sheet.save(directory / f'line-{route["id"]}.png')


def center_samples(image, points, color, stations):
    """Measure normal cuts on the original raster before simplifying the trace."""
    points = np.asarray(points)
    arcs = np.r_[0, np.cumsum(np.linalg.norm(np.diff(points, axis=0), axis=1))]
    tangent = np.roll(points, -6, axis=0) - np.roll(points, 6, axis=0)
    tangent[:6] = points[6] - points[0]
    tangent[-6:] = points[-1] - points[-7]
    normal = tangent[:, ::-1] * [-1, 1]
    normal /= np.linalg.norm(normal, axis=1)[:, None]
    offsets = np.arange(-11, 11.1, .5)
    cuts = points[:, None] + normal[:, None] * offsets[None, :, None]
    indices = np.rint(cuts).astype(int)
    x, y = indices[:, :, 0], indices[:, :, 1]
    rgb = np.array(list(bytes.fromhex(color[1:])))
    inside = np.linalg.norm(image[y, x] - rgb, axis=2) < COLOR_DISTANCE
    left = np.argmax(inside, axis=1)
    right = len(offsets) - 1 - np.argmax(inside[:, ::-1], axis=1)
    width = (right - left + 1) * .5
    middle = (offsets[left] + offsets[right]) / 2
    # Two complete rims also identify the centre of an outlined ground section.
    visible = (left > 0) & (right < len(offsets)-1) & (width >= 5) & (width <= 10)
    visible &= (inside.sum(axis=1) >= 5) & (abs(middle) <= 6)
    for station in stations:
        visible &= np.linalg.norm(points - [station["x"], station["y"]], axis=1) > 9
    if visible.sum() < 10:
        raise ValueError("Insufficient reference cuts")
    centers = points + normal * middle[:, None]
    # Interpolate across rings only when there is evidence on both sides.
    # Keep the traced course through long gaps and at line terminals.
    measured = np.flatnonzero(visible)
    gaps = np.diff(arcs[measured])
    for i in np.flatnonzero(gaps > 41):
        a, b = measured[i:i+2]
        centers[a+1:b] = points[a+1:b]
        visible[a+1:b] = True
    visible[[0, -1]] = True
    centers[[0, -1]] = points[[0, -1]]
    filled = np.column_stack([np.interp(arcs, arcs[visible], axis[visible]) for axis in centers.T])
    # Suppress stair steps in the sampled JPG edges without moving endpoints.
    weights = np.exp(-.5 * (np.arange(-6, 7) / 2.6) ** 2)
    smooth = np.column_stack([np.convolve(axis, weights / weights.sum(), "valid") for axis in filled.T])
    filled[6:-6] = smooth
    return filled.tolist()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--review-dir", type=Path)
    args = parser.parse_args()
    with Image.open(ROOT / "public/maps/shenzhen-reference.jpg") as source:
        image = source.convert("RGB")
    if image.size != (5950, 4250):
        raise ValueError(f"Unexpected reference dimensions: {image.size}")
    inputs = json.load(sys.stdin)
    if "traces" in inputs:
        pixels = np.asarray(image)
        result = {line["id"]: center_samples(pixels, inputs["traces"][line["id"]],
                                            line["color"], line["stationCoverage"])
                  for line in inputs["lines"]}
        json.dump(result, sys.stdout, allow_nan=False)
        return
    if set(inputs) != set(WINDOWS):
        raise ValueError("Expected the three reviewed lines")
    result = {}
    for line_id, route in inputs.items():
        segments, stats, curves = refine(image, route)
        result[line_id] = {"segments": segments, "stats": stats}
        if args.review_dir:
            args.review_dir.mkdir(parents=True, exist_ok=True)
            review_image(image, route, curves, args.review_dir)
    json.dump(result, sys.stdout, allow_nan=False)


if __name__ == "__main__":
    main()
