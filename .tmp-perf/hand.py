from shapely.geometry import Polygon, LineString
from shapely.ops import unary_union
from shapely import affinity
import sys
W,H=400,580
parts=[]; colors=[]
# fingers stop inside the palm; the palm top sits above the finger ends so the
# union has no crossing outline
fingers=[(132,146,23),(198,112,24),(262,140,23),(320,184,22)]
for cx,top,r in fingers:
    d=LineString([(0,top+r),(0,330)]).buffer(r,cap_style=1,resolution=56)
    parts.append(affinity.translate(d,cx,0)); colors.append("#ff5c8a")
raw=Polygon([(116,300),(340,300),(346,362),(334,406),(306,420),(176,420),(148,406),(122,364)])
palm=raw.buffer(-18,join_style=1).buffer(18,join_style=1)
parts.append(palm); colors.append("#ffd166")
thumb=LineString([(158,338),(122,314),(96,284),(82,252)]).buffer(23,cap_style=1,resolution=56)
parts.append(thumb); colors.append("#7dd3fc")
solid=unary_union(parts).buffer(0).simplify(0.3)
def to_path(ring):
    pts=list(ring.coords)
    s=f"M{pts[0][0]:.1f} {pts[0][1]:.1f}"
    for x,y in pts[1:]: s+=f" L{x:.1f} {y:.1f}"
    return s+" Z"
rings=[solid.exterior]+list(solid.interiors)
path=" ".join(to_path(r) for r in rings)
open('.tmp-perf/hand-path.txt','w').write(path)
print("bounds",[round(v,1) for v in solid.bounds],"rings",len(rings),"chars",len(path))
overlays="".join(f'<path d="{to_path(p.exterior)}" fill="none" stroke="{c}" stroke-width="1" opacity="0.55"/>' for p,c in zip(parts,colors)) if "-d" in sys.argv else ""
svg=f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}">
<rect width="{W}" height="{H}" fill="#0a1018"/>{overlays}
<path d="{path}" fill="none" stroke="#9fd8dc" stroke-width="2.4" stroke-linejoin="round"/>
</svg>'''
open('.tmp-perf/hand.svg','w').write(svg)
