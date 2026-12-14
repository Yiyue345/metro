"""Offline station-to-route geometry in native SVG pixels. Requires NumPy only."""

import re

import numpy as np


def curves(path):
    """Parse a single M C ... C ... subpath as an (n, 4, 2) control array."""
    commands = re.findall(r'[a-zA-Z]', path)
    if commands[:2] != ['M', 'C'] or set(commands[1:]) != {'C'}:
        raise ValueError("Expected one absolute cubic path")
    points = np.array(re.findall(r'-?(?:\d+\.?\d*|\.\d+)', path), float).reshape(-1, 2)
    if len(points) != 1 + 3 * (len(commands) - 1) or not np.isfinite(points).all():
        raise ValueError("Invalid control points")
    return points[np.arange(0, len(points) - 1, 3)[:, None] + np.arange(4)]


def nearest(point, segments):
    """Return distance, foot, segment index + t, tangent on a supplied route/interval."""
    p = np.asarray(point, float)
    # An endpoint is an upper bound; a control box is a rigorous lower bound.
    upper = np.linalg.norm(segments[:, [0, -1]] - p, axis=2).min()
    outside = np.maximum(np.maximum(segments.min(1) - p, p - segments.max(1)), 0)
    eligible = np.flatnonzero(np.linalg.norm(outside, axis=1) <= upper + 1e-8)
    best = (float('inf'),)
    for i in eligible:
        a, b, c, d = segments[i]
        # In ascending powers of t: B(t)-p. Include both ends and every
        # stationary point of |B(t)-p|², not just sampled polyline vertices.
        coeff = np.array([a-p, 3*(b-a), 3*(c-2*b+a), d-3*c+3*b-a]).T
        derivative = sum(np.convolve(v, v[1:] * [1, 2, 3]) for v in coeff)
        roots = np.polynomial.polynomial.polyroots(derivative)
        candidates = [0., 1.] + [r.real for r in roots if abs(r.imag) < 1e-7 and 0 < r.real < 1]
        for t in candidates:
            v = coeff @ [1, t, t*t, t*t*t]
            dist = float(np.linalg.norm(v))
            if dist < best[0]:
                best = dist, p+v, float(i+t), coeff[:, 1:] @ [1, 2*t, 3*t*t]
    return best


def balanced(point, paths, limit=3):
    """Center a circular part. Caller supplies only paths serving this part.

    Intersect nearby non-parallel tangents iteratively. At forks, endpoints or
    nearly coincident/parallel services, do not chase a distant intersection;
    take the mean of the local feet and check the remaining error separately.
    Not for elongated symbols with intentionally distinct contacts.
    """
    origin = np.asarray(point, float)
    hits = [nearest(origin, path) for path in paths]
    middle = np.mean([hit[1] for hit in hits], axis=0)
    if np.linalg.norm(middle-origin) > limit:
        raise ValueError(f"Inspect large station shift at {point}")
    if len(paths) == 1:
        return middle
    for _ in range(6):
        normals = np.array([[-v[1], v[0]] for _, _, _, v in hits])
        lengths = np.linalg.norm(normals, axis=1)
        if min(lengths) < 1e-9:
            break
        normals /= lengths[:, None]
        target = np.sum(normals * [hit[1] for hit in hits], axis=1)
        pos, _, _, scales = np.linalg.lstsq(normals, target, rcond=None)
        if scales[-1] < .15 * scales[0] or np.linalg.norm(pos-origin) > limit:
            break
        hits = [nearest(pos, path) for path in paths]
        if max(hit[0] for hit in hits) < 1e-7:
            return pos
    return middle
