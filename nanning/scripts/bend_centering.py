"""Fit the five audited Nanning bends to their full-resolution color bands."""
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageDraw


# Each pair locates the unchanged splice points in cropped 2026.01 pixels.
# The image determines the correction. These are not replacement path points.
BENDS = {
    '1': (
        ('白苍岭', '火车站', (943, 476), (983, 498)),
        ('朝阳广场', '新民路', (1030, 585), (1058, 609)),
        ('埌东客运站', '百花岭', (1703, 610), (1738, 574)),
    ),
    '3': (
        ('滨湖路', '金湖广场', (1350, 518), (1358, 592)),
        ('埌西', '青竹立交', (1330, 652), (1311, 701)),
    ),
}

SAMPLES_PER_CUBIC = 12
T = np.arange(SAMPLES_PER_CUBIC) / SAMPLES_PER_CUBIC
U = 1 - T
BERNSTEIN = np.column_stack((U**3, 3 * U**2 * T, 3 * U * T**2, T**3))
DERIVATIVE = 3 * np.column_stack((-U**2, U**2 - 2 * U * T, 2 * U * T - T**2, T**2))
OFFSETS = np.linspace(-12, 12, 97)
COLOR_DISTANCE = 86


def cross_sections(controls, image, color, anchors):
    points = (BERNSTEIN @ controls).reshape(-1, 2)
    tangents = (DERIVATIVE @ controls).reshape(-1, 2)
    speed = np.linalg.norm(tangents, axis=1)
    normals = tangents[:, [1, 0]] * [-1, 1]
    normals /= np.maximum(speed, 1e-8)[:, None]
    probes = (points[:, None] + normals[:, None] * OFFSETS[None, :, None]).astype(np.float32)
    pixels = cv2.remap(image, probes[:, :, 0], probes[:, :, 1], cv2.INTER_LINEAR)
    distance = np.linalg.norm(pixels - color, axis=2)
    nearest_anchor = np.min(np.linalg.norm(points[:, None] - anchors[None, :], axis=2), axis=1)
    midpoints = np.full(len(points), np.nan)
    for i in np.flatnonzero((nearest_anchor >= 7) & (speed > 1e-8)):
        # Use both edges of a single, complete run near the traced stripe.
        # Reject clipped runs, stray pixels and bands merged with other marks.
        row = distance[i]
        if row[0] < COLOR_DISTANCE:
            continue
        edges = np.flatnonzero(np.diff((row < COLOR_DISTANCE).astype(np.int8)))
        for left, right in zip(edges[::2], edges[1::2]):
            if OFFSETS[left] > 2 or OFFSETS[right + 1] < -2:
                continue
            fraction = (COLOR_DISTANCE - row[[left, right]]) / (
                row[[left + 1, right + 1]] - row[[left, right]]
            )
            low, high = OFFSETS[[left, right]] + fraction * (OFFSETS[1] - OFFSETS[0])
            if 4.5 <= high - low <= 13:
                midpoints[i] = (low + high) / 2
                break
    return normals, midpoints


def displacement_basis(spans):
    """Cubic spline basis with zero displacement and derivative at both ends."""
    values = np.pad(np.eye(spans - 1), ((1, 1), (0, 0)))
    slopes = np.zeros_like(values)
    system = 4 * np.eye(spans - 1) + np.eye(spans - 1, k=1) + np.eye(spans - 1, k=-1)
    slopes[1:-1] = np.linalg.solve(system, 3 * (values[2:] - values[:-2]))
    return np.stack((values[:-1], values[:-1] + slopes[:-1] / 3,
                     values[1:] - slopes[1:] / 3, values[1:]), axis=1)


def svg_coordinates(controls):
    # Match the two-decimal SVG output, including rounding at splice points.
    return np.array([float(f'{value:.2f}') for value in controls.flat]).reshape(controls.shape)


def max_join_angle(controls):
    incoming = controls[:-1, 3] - controls[:-1, 2]
    outgoing = controls[1:, 1] - controls[1:, 0]
    cross = incoming[:, 0] * outgoing[:, 1] - incoming[:, 1] * outgoing[:, 0]
    dot = np.sum(incoming * outgoing, axis=1)
    return float(np.rad2deg(np.arctan2(np.abs(cross), dot)).max())


def center_bends(controls, image, color, anchors, bends, audit_dir, line_id):
    baseline = np.asarray(controls)
    corrected = baseline.copy()
    serialized_before = svg_coordinates(baseline)
    knots = baseline[:, 0]
    measurements = []
    for start_name, end_name, start, end in bends:
        name = f'{line_id}-{start_name}-{end_name}'
        first = int(np.argmin(np.linalg.norm(knots - start, axis=1)))
        last = int(np.argmin(np.linalg.norm(knots - end, axis=1)))
        if last - first < 3 or max(np.linalg.norm(knots[first] - start),
                                   np.linalg.norm(knots[last] - end)) > 5:
            raise ValueError(f'{name}: audited bend no longer matches the baseline route')
        window = slice(first, last)
        normals, midpoint = cross_sections(baseline[window], image, color, anchors)
        valid = np.isfinite(midpoint)
        if valid.mean() < 0.65:
            raise ValueError(f'{name}: insufficient complete color-band cross sections')

        basis = displacement_basis(last - first)
        design = (BERNSTEIN @ basis).reshape(len(midpoint), -1)
        # Penalize curvature of the correction to suppress pixel-level noise.
        curvature = np.diff(design, n=2, axis=0) * SAMPLES_PER_CUBIC**2
        system = np.vstack((design[valid], 0.06 * curvature))
        offsets = normals[valid] * midpoint[valid, None]
        targets = np.vstack((offsets, np.zeros((len(curvature), 2))))
        shifts = np.linalg.lstsq(system, targets, rcond=None)[0]
        corrected[window] += basis @ shifts

        after_controls = svg_coordinates(corrected[window])
        _, before = cross_sections(serialized_before[window], image, color, anchors)
        _, after = cross_sections(after_controls, image, color, anchors)
        pair = np.isfinite(before) & np.isfinite(after)
        if pair.sum() < 0.9 * np.isfinite(before).sum() or pair.mean() < 0.6:
            raise ValueError(f'{name}: insufficient paired SVG cross sections')
        before_error, after_error = np.abs(before[pair]), np.abs(after[pair])
        before_p95, after_p95 = np.percentile(before_error, 95), np.percentile(after_error, 95)
        if after_p95 > min(1.5, before_p95) or after_error.max() > 2:
            raise ValueError(f'{name}: residual band offset {after_p95:.2f}px p95, '
                             f'{after_error.max():.2f}px max (before p95 {before_p95:.2f}px)')
        measurements.append({
            'from': start_name, 'to': end_name, 'crossSections': int(pair.sum()),
            'beforeP95Px': round(float(before_p95), 2), 'afterP95Px': round(float(after_p95), 2),
            'beforeMaxPx': round(float(before_error.max()), 2),
            'afterMaxPx': round(float(after_error.max()), 2),
        })
        if audit_dir is not None:
            save_overlay(audit_dir / f'{name}.png', image, serialized_before[window], after_controls)

    kink = max_join_angle(svg_coordinates(corrected))
    if kink > max(0.35, max_join_angle(serialized_before)):
        raise ValueError(f'Line {line_id}: a join gained a {kink:.3f} degree tangent discontinuity')
    return corrected, {'bendCentering': measurements, 'maxSvgJoinAngleDeg': round(kink, 3)}


def save_overlay(destination: Path, image, before, after):
    points = before.reshape(-1, 2)
    x0, y0 = np.maximum(0, np.floor(points.min(axis=0)).astype(int) - 20)
    x1, y1 = np.minimum(image.shape[1::-1], np.ceil(points.max(axis=0)).astype(int) + 20)
    scale = 5
    crop = Image.fromarray(image[y0:y1, x0:x1].astype(np.uint8))
    panel = crop.resize((crop.width * scale, crop.height * scale), Image.Resampling.NEAREST)
    sheet = Image.new('RGB', (panel.width * 3, panel.height))
    sheet.paste(panel, (0, 0))
    for i, (controls, stroke) in enumerate(((before, '#ef176b'), (after, '#00dfff')), 1):
        overlay = panel.copy()
        samples = np.vstack(((BERNSTEIN @ controls).reshape(-1, 2), controls[-1, 3]))
        pixels = np.rint((samples - [x0, y0]) * scale).astype(int)
        ImageDraw.Draw(overlay).line([tuple(point) for point in pixels], fill=stroke, width=4)
        sheet.paste(overlay, (i * panel.width, 0))
    sheet.save(destination)
