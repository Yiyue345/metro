"""Read the two November reference sheets and extract candidate text boxes."""
import argparse
import hashlib
import json
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT.parent / "shenzhen/.ocr-deps"))
from PIL import Image
import numpy as np

DEFAULT = Path("E:/BaiduNetdiskDownload/【简办】中国高铁地铁线路图公开免费版（更新中）/09.武汉地铁3.0 公开免费版（更新至2026.11）")
CROP = (980, 45, 4860, 4050)


def write(path, data):
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("directory", nargs="?", type=Path, default=DEFAULT)
    parser.add_argument("--ocr", action="store_true")
    args = parser.parse_args()
    images = sorted(args.directory.glob("01*2026年11月*.jpg"))
    plain = next(path for path in images if "纯色底" in path.name)
    map_sheet = next(path for path in images if path != plain)
    with Image.open(plain) as image, Image.open(map_sheet) as geographic:
        assert image.size == geographic.size == (5740, 4100)
        cut = image.convert("RGB").crop(CROP)

    work = ROOT.parent / "output/playwright/wuhan"
    work.mkdir(parents=True, exist_ok=True)
    cut.save(work / "reference.png")
    write(ROOT / "data/source-meta.json", {
        "edition": "2026.11", "sourceDimensions": [5740, 4100], "crop": CROP,
        "width": cut.width, "height": cut.height,
        "reference": map_sheet.name, "geometryReference": plain.name,
        "sourceSHA256": {key: hashlib.sha256(path.read_bytes()).hexdigest()
                         for key, path in [("reference", map_sheet), ("geometry", plain)]},
    })
    if not args.ocr:
        return

    from rapidocr_onnxruntime import RapidOCR
    engine = RapidOCR(det_limit_side_len=1900, det_limit_type="max", max_side_len=2100,
                      intra_op_num_threads=4, inter_op_num_threads=1, use_cls=False)
    records = []
    for y in range(0, cut.height, 560):
        for x in range(0, cut.width, 720):
            tile = cut.crop((x, y, min(x + 860, cut.width), min(y + 700, cut.height)))
            tile = tile.resize((tile.width * 2, tile.height * 2), Image.Resampling.LANCZOS)
            result, _ = engine(np.asarray(tile), use_cls=False)
            for box, value, confidence in result or []:
                left, top = np.min(box, axis=0) / 2
                right, bottom = np.max(box, axis=0) / 2
                records.append([value, round(confidence, 3), round(left + x, 1), round(top + y, 1),
                                round(right + x, 1), round(bottom + y, 1)])
        print(f"{y}: {len(records)} candidates", flush=True)
    write(work / "ocr.json", records)


if __name__ == "__main__":
    main()
