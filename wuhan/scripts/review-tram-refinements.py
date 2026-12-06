"""Check Wuhan's two tram repairs against saved route paths and render overlays."""
import argparse
import json
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT.parent / "hangzhou/scripts"))
sys.path.insert(0, str(ROOT.parent / "shenzhen/.ocr-deps"))

import numpy as np
from PIL import Image, ImageDraw
from tram_refinements import join_indices, parse_curve, sample_cubics

TRAMS = {"l1": "#e60045", "l3": "#0070de"}
WORK = ROOT.parent / "output/playwright/wuhan"


def read(path):
    return json.loads(path.read_text(encoding="utf-8"))


def index_routes(path):
    return {route["id"]: route for route in read(path)}


def check_join_angles(cubics, start, stop):
    incoming = cubics[start - 1:stop, 3] - cubics[start - 1:stop, 2]
    outgoing = cubics[start:stop + 1, 1] - cubics[start:stop + 1, 0]
    cross = incoming[:, 0] * outgoing[:, 1] - incoming[:, 1] * outgoing[:, 0]
    dot = (incoming * outgoing).sum(axis=1)
    angles = np.degrees(np.arctan2(np.abs(cross), dot))
    assert np.all(dot > 0) and max(angles) < .5, angles


def check_line(before, after, entries):
    assert {**before, "paths": after["paths"]} == after
    old_commands, old_knots, old_cubics = parse_curve(before["paths"][0])
    new_commands, new_knots, new_cubics = parse_curve(after["paths"][0])
    old_cursor = new_cursor = 0
    centers, plots = [], []
    for entry in entries:
        start, end = join_indices(old_knots, entry)
        patch_start = new_cursor + start - old_cursor
        guide = np.asarray(entry["guide"])
        patch_end = patch_start + len(guide) + 1
        assert old_commands[old_cursor: start + 1] == new_commands[new_cursor: patch_start + 1]
        np.testing.assert_array_equal(new_knots[patch_start], old_knots[start])
        np.testing.assert_array_equal(new_knots[patch_start + 1:patch_end], guide)
        np.testing.assert_array_equal(new_knots[patch_end], old_knots[end])
        check_join_angles(new_cubics, patch_start, patch_end)
        shared = new_cubics[patch_start + 1:patch_end - 1]
        if entry["hotspot"] == 6:
            step = np.diff(shared, axis=1)
            assert np.all(step[:, :, 0] <= 0) and np.all(step[:, :, 1] > 0), "Hotspot #6 doubles back"
        centers.append(shared)
        plots.append([sample_cubics(old_cubics[start:end]), sample_cubics(new_cubics[patch_start:patch_end])])
        old_cursor, new_cursor = end + 1, patch_end + 1
    assert old_commands[old_cursor:] == new_commands[new_cursor:]
    return centers, plots


def overlay(reference, entry, plots, destination):
    points = np.asarray(entry["joins"] + entry["guide"])
    left, top = np.floor(points.min(axis=0)).astype(int) - 12
    right, bottom = np.ceil(points.max(axis=0)).astype(int) + 12
    scale = 5
    size = ((right - left) * scale, (bottom - top) * scale)
    crop = reference.crop((left, top, right, bottom)).resize(size, Image.Resampling.NEAREST)
    result = Image.new("RGB", (2 * size[0] + 8, size[1] + 20), "white")
    for panel, label in enumerate(("Before", "After")):
        view = crop.copy()
        draw = ImageDraw.Draw(view)
        # A slightly wider L1 stroke lets both lines remain visible when identical.
        for line, color in TRAMS.items():
            path = (plots[line][panel] - [left, top]) * scale
            draw.line([tuple(point) for point in path], fill=color, width=3 if line == "l1" else 1)
        x = panel * (size[0] + 8)
        result.paste(view, (x, 20))
        ImageDraw.Draw(result).text((x + 4, 3), label, fill="black")
    result.save(destination / f"hotspot-{entry['hotspot']}.png")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("before", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    before, after = index_routes(args.before), index_routes(ROOT / "data/route-paths.json")
    assert {k: v for k, v in before.items() if k not in TRAMS} == {k: v for k, v in after.items() if k not in TRAMS}
    entries = read(Path(__file__).with_name("route-refinements.json"))
    centers, plots = {}, {}
    for line in TRAMS:
        centers[line], plots[line] = check_line(before[line], after[line], entries)
    args.output.mkdir(parents=True, exist_ok=True)
    with Image.open(WORK / "reference.png") as reference:
        for i, entry in enumerate(entries):
            np.testing.assert_array_equal(centers["l1"][i], centers["l3"][i])
            overlay(reference, entry, {line: plots[line][i] for line in TRAMS}, args.output)
    print("Wuhan tram hotspots #6 and #7 passed. All other curve spans and paths match the baseline.")


if __name__ == "__main__":
    main()
