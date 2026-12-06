"""Convert verified Wuhan Baidu projected stop coordinates to WGS84."""
import json
import math
from pathlib import Path
from importlib import import_module

build = import_module("build-map")
SOURCE = Path(__file__).with_name("baidu-stop-source.json")

# Baidu's inverse Mercator polynomial for |Y| in [3481989.83, 5591021).
LAT_COEFFICIENTS = (.03278182852591, 40.31678527705744, .65659298677277,
                    -4.44255534477492, .85341911805263, .12923347998204, -.04625736007561)


def to_wgs84(x, y):
    assert x > 0 and 3481989.83 <= y < 5591021
    bd_lon = -1.981981304930552e-8 + 8.983055099779535e-6 * x
    t = y / 4482777.06
    bd_lat = sum(coefficient * t ** index for index, coefficient in enumerate(LAT_COEFFICIENTS))
    px, py = bd_lon - .0065, bd_lat - .006
    angle_scale = math.pi * 3000 / 180
    radius = math.hypot(px, py) - .00002 * math.sin(py * angle_scale)
    angle = math.atan2(py, px) - .000003 * math.cos(px * angle_scale)
    lat, lon = build.inverse(radius * math.sin(angle), radius * math.cos(angle))
    assert 113.9 < lon < 114.8 and 30.2 < lat < 30.9
    return {"lon": lon, "lat": lat}


def main():
    stops = json.loads(SOURCE.read_text("utf-8"))
    build.write(build.SCRIPTS / "auxiliary-coordinates.json", {
        key: {"coordinate": to_wgs84(*record["bd09mc"]), "source": record["source"], "uid": record["uid"]}
        for key, record in stops.items()
    })


if __name__ == "__main__":
    main()
