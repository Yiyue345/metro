"""Render before/after route centerlines over identical source-pixel crops."""
import argparse
import json
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT.parent / 'shenzhen/.ocr-deps'))
from PIL import Image, ImageDraw


def load(path):
    return json.loads(path.read_text(encoding='utf-8-sig'))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('before', type=Path, help='Copy of route-polylines.json from before extraction')
    args = parser.parse_args()
    before = load(args.before)
    after = load(ROOT / 'scripts/route-polylines.json')
    review = load(ROOT / 'scripts/route-corridor-review.json')
    source = Image.open(ROOT / 'public/maps/chengdu-reference-pure.jpg').convert('RGB')
    output = ROOT / 'scripts/review/route-audit'
    output.mkdir(parents=True, exist_ok=True)

    roster = load(ROOT / 'data/official-roster.json')
    sequences = [(line['id'], stops) for line in roster['lines'] for stops in line['paths']]
    scale = 4

    def render(name, bounds, keys, mark_endpoint=False):
        left, top, right, bottom = bounds
        width, height = (right - left) * scale, (bottom - top) * scale
        crop = source.crop(bounds).resize((width, height), Image.Resampling.NEAREST)
        result = Image.new('RGB', (width * 2 + 8, height + 18), '#151515')
        captions = ImageDraw.Draw(result)
        palette = ['#dd0056', '#125dff'] if len(keys) > 1 else ['#d9004b']
        for x, caption, routes in [(0, 'Before', before), (width + 8, 'After', after)]:
            panel = crop.copy()
            ink = ImageDraw.Draw(panel)
            for key, color in zip(keys, palette):
                points = [((px - left) * scale, (py - top) * scale) for px, py in routes[key]]
                ink.line(points, fill=color, width=2)
                if mark_endpoint:
                    px, py = points[-1]
                    radius = 5 * scale
                    ink.ellipse((px - radius, py - radius, px + radius, py + radius), outline=color, width=2)
            result.paste(panel, (x, 18))
            captions.text((x + 5, 2), caption, fill='white')
        result.save(output / f'{name}.png')

    for line, corridors in review['corridors'].items():
        for corridor in corridors:
            index = next(i for i, (id_, stops) in enumerate(sequences)
                         if id_ == line and all(stop in stops for stop in corridor['stations']))
            control = corridor['points'].copy()
            terminal = next((data for data in review['terminals'].values() if data['line'] == line), None)
            if terminal:
                control.append(terminal['previousCenter'])
            xs, ys = zip(*control)
            bounds = (int(min(xs)) - 26, int(min(ys)) - 26, int(max(xs)) + 27, int(max(ys)) + 27)
            name = f'{line}-{corridor["hotspot"]:02d}' if 'hotspot' in corridor else f'{line}-terminal'
            render(name, bounds, [f'{line}-{index}'], mark_endpoint=terminal is not None)

    airport_keys = [f'{line}-{index}' for index, (line, _) in enumerate(sequences) if line in ['18', '19']]
    render('18-19-tianfu', (2365, 3088, 2443, 3150), airport_keys)
    print(f'Wrote 11 before/after overlays to {output}')


if __name__ == '__main__':
    main()
