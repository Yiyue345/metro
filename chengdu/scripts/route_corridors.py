"""Apply Chengdu's native-pixel centerline reviews before the shared cubic fit."""
import math

import numpy as np


def tianfu_bridge(limbs, station_x):
    """Connect the visible west and east color-band fits through the capsule."""
    west = np.asarray(limbs['west'], dtype=float)
    east = np.asarray(limbs['east'], dtype=float)
    left, right = west[-1, 0], east[0, 0]
    assert left < station_x < right
    m_left, y_left = np.polyfit(west[:, 0] - left, west[:, 1], 1)
    m_right, y_right = np.polyfit(east[:, 0] - right, east[:, 1], 1)
    width = right - left
    x = np.sort(np.append(np.arange(left, right), station_x))
    t = (x - left) / width
    y = ((2*t**3 - 3*t**2 + 1)*y_left + (t**3 - 2*t**2 + t)*width*m_left
         + (-2*t**3 + 3*t**2)*y_right + (t**3 - t**2)*width*m_right)
    station_index = int(np.searchsorted(x, station_x))
    slope = ((6*t**2 - 6*t)*(y_left - y_right)/width
             + (3*t**2 - 4*t + 1)*m_left + (3*t**2 - 2*t)*m_right)
    points = [*zip(west[:-1, 0], y_left + (west[:-1, 0] - left)*m_left),
              *zip(x, y), *zip(east[:, 0], y_right + (east[:, 0] - right)*m_right)]
    return {'points': [tuple(map(float, point)) for point in points],
            'anchor': (station_x, float(y[station_index])),
            'dyDx': float(slope[station_index])}


def splice_corridors(raw, names, station_indices, corridors):
    patches = []
    for corridor in corridors:
        start_name, end_name = corridor['stations']
        start = station_indices[names.index(start_name)]
        end = station_indices[names.index(end_name)]
        assert start < end, corridor['stations']
        points = [tuple(point) for point in corridor['points']]
        entry = min(range(start, end + 1), key=lambda i: math.dist(raw[i], points[0]))
        exit_ = min(range(entry, end + 1), key=lambda i: math.dist(raw[i], points[-1]))
        assert entry < exit_, corridor['stations']
        # Join on the visible approach, leaving room for the cubic fit to turn
        # smoothly from the raster path into the independently measured center.
        before = entry
        while before > start and math.dist(raw[before], points[0]) < 8:
            before -= 1
        after = exit_
        while after < end and math.dist(raw[after], points[-1]) < 8:
            after += 1
        patches.append((before, after, points))

    result = []
    cursor = 0
    for before, after, points in sorted(patches):
        assert before >= cursor, 'Reviewed geometry windows overlap'
        result.extend(raw[cursor:before + 1])
        result.extend(points)
        cursor = after
    result.extend(raw[cursor:])
    return [point for index, point in enumerate(result) if index == 0 or point != result[index - 1]]


def reviewed_centering_weight(anchors, guides, resample):
    # The shared fitter's single-color recentering is appropriate for normal
    # spans. Ease it out near reviewed centers, where one outline or a color
    # leaking into a station symbol would move the fit away from the center.
    samples = np.concatenate([resample(guide, 1.5) for guide in guides])
    anchors = np.asarray(anchors)

    def weight(points):
        nearest_guide = np.min(np.linalg.norm(points[:, None, :] - samples[None, :, :], axis=2), axis=1)
        nearest_station = np.min(np.linalg.norm(points[:, None, :] - anchors[None, :, :], axis=2), axis=1)
        return np.clip((nearest_guide - 1) / 9, 0, 1) * (nearest_station >= 19)

    return weight
