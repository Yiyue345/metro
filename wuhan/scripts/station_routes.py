"""Reconstruct the short sections hidden by Wuhan's station symbols."""
from collections import defaultdict
from dataclasses import dataclass
import math

import cv2
import numpy as np

from route_curves import resample


def major_axis(part):
    angle = math.radians(part["angle"])
    return np.array([math.cos(angle), math.sin(angle)])


def normal(vector):
    return np.array([-vector[1], vector[0]])


def unit(vector):
    return vector / max(np.linalg.norm(vector), 1e-8)


def clearance(points, part):
    """Signed distance from the black outer edge of a circle or capsule."""
    axis = major_axis(part)
    local = points - [part["x"], part["y"]]
    half_spine = (part["width"] - part["height"]) / 2
    along = np.maximum(np.abs(local @ axis) - half_spine, 0)
    return np.hypot(along, local @ normal(axis)) - part["height"] / 2


def centering_weight(points, parts):
    gap = np.min([clearance(points, part) for part in parts], axis=0)
    weight = np.clip((gap - 1) / 7, 0, 1)
    return weight ** 2 * (3 - 2 * weight)


@dataclass
class Stem:
    index: int
    point: np.ndarray
    direction: np.ndarray
    samples: list


def visible_stem(guide, part, image, palette, threshold, saturation, outlined):
    """Read complete color cross-sections outside the ring, in guide order."""
    edge = clearance(guide, part)
    span = np.linalg.norm(np.diff(guide, axis=0), axis=1)
    arc = np.r_[0, np.cumsum(span)]
    scan = np.flatnonzero((edge >= 2.5) & (edge <= 14) & (arc <= part["width"] / 2 + 20)
                          & (np.arange(len(guide)) < len(guide) - 3))
    if not len(scan):
        return None

    tangents = guide[np.minimum(len(guide) - 1, scan + 4)] - guide[np.maximum(0, scan - 4)]
    tangents /= np.maximum(np.linalg.norm(tangents, axis=1), 1e-8)[:, None]
    normals = np.column_stack([-tangents[:, 1], tangents[:, 0]])
    offsets = np.arange(-8, 8.1, .5)
    locations = guide[scan, None, :] + normals[:, None, :] * offsets[None, :, None]
    xs, ys = np.moveaxis(locations.astype(np.float32), -1, 0)
    pixels = cv2.remap(image, xs, ys, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
    delta = np.linalg.norm(pixels[:, :, None, :] - palette, axis=3).min(axis=2)
    color = (delta < threshold) & (np.ptp(pixels, axis=2) > saturation)
    if outlined:
        color = cv2.morphologyEx(color.astype("uint8"), cv2.MORPH_CLOSE,
                                 np.ones((1, 7), dtype="uint8")).astype(bool)

    samples = []
    for index, row, axis in zip(scan, color, normals):
        edges = np.flatnonzero(np.diff(np.r_[False, row, False]))
        runs = [(a, b) for a, b in edges.reshape(-1, 2) if a > 0 and b < len(row) and b - a >= 5]
        if not runs:
            if len(samples) >= 4:
                break
            continue
        a, b = min(runs, key=lambda run: abs(offsets[run[0]] + offsets[run[1] - 1]))
        center = guide[index] + axis * ((offsets[a] + offsets[b - 1]) / 2)
        if clearance(center, part) < 1.5:
            continue
        if samples and index - samples[-1][0] > 3:
            if len(samples) >= 4:
                break
            samples.clear()
        samples.append((int(index), center))
        if len(samples) == 8:
            break
    if len(samples) < 4:
        return None
    index, point = samples[0]
    centers = np.array([center for _, center in samples])
    direction = unit(centers[-2:].mean(axis=0) - centers[:2].mean(axis=0))
    if not np.any(direction) or direction @ tangents[np.searchsorted(scan, index)] < .5:
        return None
    return Stem(index, point, direction, samples)


def fallback_stem(guide, part):
    # Close stations and explicit waypoints can leave no complete cross-section.
    # In that case join the first point beyond the ring, or the end of this leg.
    outside = np.flatnonzero(clearance(guide, part) >= 2.5)
    index = max(1, int(outside[0])) if len(outside) else len(guide) - 1
    direction = unit(guide[min(index + 4, len(guide) - 1)] - guide[index])
    return Stem(index, guide[index], direction, [])


def cubic(a, b, start_direction, end_direction, t):
    span = np.linalg.norm(b - a)
    m = 1 - t
    p, q = a + start_direction * (span / 3), b - end_direction * (span / 3)
    return m ** 3 * a + 3 * m ** 2 * t * p + 3 * m * t ** 2 * q + t ** 3 * b


def visible_bridge(stems, part):
    """Extend the measured limbs across the occlusion in travel order."""
    if len(stems) == 2:
        first, last = stems
        return cubic(first.point, last.point, -first.direction, last.direction,
                     np.linspace(0, 1, 97)[:, None])
    stem = stems[0]
    return stem.point - np.linspace(0, part["width"] + 14, 97)[:, None] * stem.direction


def capsule_contact(bridge, part):
    center = np.array([part["x"], part["y"]])
    axis = major_axis(part)
    if bridge is None:
        raise ValueError("no visible color cross-section")
    inside = clearance(bridge, part) <= -.65
    across = (bridge - center) @ normal(axis)
    # When the band crosses the major axis, solve the crossing directly.
    cuts = np.flatnonzero(across[:-1] * across[1:] < 0)
    if len(cuts):
        fractions = (across[cuts] / (across[cuts] - across[cuts + 1]))[:, None]
        crossings = bridge[cuts] + fractions * (bridge[cuts + 1] - bridge[cuts])
        crossings = crossings[clearance(crossings, part) <= -.65]
        if len(crossings):
            return crossings[np.argmin(np.linalg.norm(crossings - center, axis=1))]
    # For a band nearly along the axis, choose the closest continuation with a
    # weak preference for the middle of the symbol over its tips.
    if inside.any():
        along = (bridge[inside] - center) @ axis
        return bridge[inside][np.argmin(across[inside] ** 2 + .018 * along ** 2)]
    # A raster fit can graze the outer edge. Allow a subpixel inset into the
    # capsule while still requiring visible evidence through the station.
    gaps = clearance(bridge, part)
    best = np.argmin(gaps)
    if gaps[best] <= .35:
        point = bridge[best]
        half_spine = (part["width"] - part["height"]) / 2
        spine = center + np.clip((point - center) @ axis, -half_spine, half_spine) * axis
        return spine + unit(point - spine) * (part["height"] / 2 - .65)
    raise ValueError("color-band continuation does not enter the capsule")


def bridge_leg(guide, stem, contact, tangent):
    chord = unit(stem.point - contact)
    start = tangent if tangent is not None and tangent @ chord > .25 else chord
    end = stem.direction if stem.direction @ chord > .25 else chord
    hidden = cubic(contact, stem.point, start, end,
                   np.linspace(0, 1, max(2, math.ceil(np.linalg.norm(stem.point - contact)) + 1))[:, None])
    # Continue from the measured centerline to the traced corridor without
    # introducing an offset step when the measurements end.
    visible = guide[stem.index:].copy()
    if stem.samples:
        indices, centers = zip(*stem.samples)
        end_index = indices[-1]
        last = min(len(guide) - 1, end_index + 6)
        indices = np.array(indices)
        shifts = np.asarray(centers) - guide[indices]
        for component in range(2):
            x = np.arange(stem.index, end_index + 1)
            visible[:len(x), component] += np.interp(x, indices, shifts[:, component])
        if last > end_index:
            t = np.linspace(0, 1, last - end_index + 1)[1:, None]
            visible[end_index - stem.index + 1:last - stem.index + 1] += shifts[-1] * (1 - t) ** 2 * (1 + 2 * t)
    return np.vstack((hidden[:-1], visible))


def repair_stations(intervals, sequence, parts, anchors, manual_contacts, image, palette,
                    threshold, saturation, outlined, line):
    """Discard the A* points hidden by stations and join the visible limbs."""
    legs_by_station = defaultdict(list)
    for a, b, legs in zip(sequence, sequence[1:], intervals):
        # Resample each endpoint leg separately so manual waypoints remain
        # exact. Two stations on one leg can each use at most half of it.
        if len(legs) == 1:
            guide = resample(legs[0], 1)
            middle = len(guide) // 2
            if len(guide) == 2:
                guide = np.vstack((guide[0], guide.mean(axis=0), guide[1]))
                middle = 1
            start = guide[:middle + 1]
            end = guide[middle:][::-1]
        else:
            start = resample(legs[0], 1)
            end = resample(legs[-1], 1)[::-1]
        legs_by_station[a].append((start, 1))
        legs_by_station[b].append((end, -1))

    repairs, contacts = {}, {}
    for key, legs in legs_by_station.items():
        part = parts[key]
        observed = [visible_stem(guide, part, image, palette, threshold, saturation, outlined)
                    for guide, _ in legs]
        stems = [stem for stem in observed if stem is not None]
        bridge = visible_bridge(stems, part) if stems else None
        contact = np.asarray(anchors[key], dtype=float)
        if part["transfer"] and part["width"] > part["height"]:
            if key not in manual_contacts:
                try:
                    contact = np.round(capsule_contact(bridge, part), 3)
                except ValueError as error:
                    raise ValueError(f"{line}: {key}: {error}. Review route-anchors.json") from error
            contacts[key] = contact.tolist()
        # The two limbs share a tangent through the station whenever both
        # support it. Real turns beside explicit waypoints keep their guides.
        direction = None
        if len(stems) == 2:
            index = np.argmin(np.linalg.norm(bridge - contact, axis=1))
            direction = unit(bridge[min(index + 1, len(bridge) - 1)] - bridge[max(0, index - 1)])
        for i, ((guide, sign), stem) in enumerate(zip(legs, observed)):
            aim = None if direction is None else direction * (-1 if i == 0 else 1)
            stem = stem if stem is not None else fallback_stem(guide, part)
            repairs[key, sign] = bridge_leg(guide, stem, contact, aim)

    polyline = []
    for a, b, legs in zip(sequence, sequence[1:], intervals):
        pieces = [repairs[a, 1], *legs[1:-1], repairs[b, -1][::-1]]
        for piece in pieces:
            if polyline and np.linalg.norm(np.asarray(piece[0]) - polyline[-1]) < 1e-6:
                piece = piece[1:]
            polyline.extend(piece)
    return polyline, contacts
