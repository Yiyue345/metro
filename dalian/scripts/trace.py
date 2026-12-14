"""Measure station disks and follow the seven Dalian paths at source resolution."""
import hashlib
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image

here = Path(__file__).resolve().parent
sys.path.insert(0, str(here.parents[1]/'shenyang/scripts'))
from trace_band import trace_band

files = sorted(Path(sys.argv[1]).glob('01*.jpg'))
assert len(files)==2 and all(Image.open(p).size==(5250,3750) for p in files)
image = np.asarray(Image.open(next(p for p in files if '纯白底' in p.name)))
palette = {'1':(34,172,56),'2':(0,151,224),'3':(229,0,127),'5':(238,24,24),
           '12':(77,67,153),'13':(253,209,0)}
# Contacts measured at the approaches to shared outer rings. Xi'an Road
# has two parallel vertical tracks, not a crossing at the capsule centre.
contacts = {
    (2690,2477): {'1':[2691,2479.4], '2':[2688,2475.5]},
    (2601,3063): {'1':[2597,3062.5], '2':[2605,3062.5]},
    (2284,3427): {'1':[2283.5,3426.5], '12':[2283.5,3426.5]},
    (2794,3026): {'2':[2793.5,3025], '5':[2793.5,3025]},
    (2816,2445): {'3':[2816,2444]}, (2822,2439): {'5':[2821.5,2438.5]},
    (2787,2986): {'3':[2786,2986.75]}, (2780,2992): {'5':[2780,2991.75]},
    (3409,2259): {'3':[3408.75,2259.25]},
    (3269,1741): {'3':[3268.5,1741.25],'13':[3268.5,1741.25]},
}


def measure(x,y,line):
    if (x,y) in contacts:
        return contacts[x,y][line]
    tile = image[y-11:y+12,x-11:x+12]
    inside = np.clip(1-np.linalg.norm(tile-palette[line],axis=2)/165,0,1)
    yy,xx = np.mgrid[:23,:23]
    def score(du,dv):
        r = np.hypot(xx-11-du, yy-11-dv)
        return inside[r<2.7].mean()-inside[(r>3.3)&(r<4.75)].mean()
    u,v = max(((i-5,j-5) for i,j in np.ndindex(11,11)), key=lambda p:score(*p))
    u,v = max(((u+i/4,v+j/4) for i in range(-3,4) for j in range(-3,4)),key=lambda p:score(*p))
    if score(u,v)<.42:
        raise ValueError((line,x,y,u,v,score(u,v)))
    return [x+u,y+v]


routes = {}
for row in (here/'centers.txt').read_text().splitlines():
    key,*points = row.split()
    line = key.rstrip('b')
    anchors = [measure(*map(int,p.split(',')),line) for p in points]
    routes[key] = trace_band(image,palette[line],anchors)

meta = dict(edition='2026.05',crop=[0,0,5250,3750],
            hashes={p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in files+[here/'amap.json']})
for name,data in [('source-meta',meta),('geometry',routes)]:
    (here/(name+'.json')).write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
