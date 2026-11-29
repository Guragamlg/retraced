from shapely.geometry import Polygon, LineString
from shapely.ops import unary_union
from shapely import affinity
W,H=400,580
parts=[]; colors=[]
fingers=[(130,148,26,-6),(188,116,27,-2),(246,138,26,3),(300,182,24,9)]
for cx,top,r,tilt in fingers:
    d=LineString([(0,top+r),(0,300)]).buffer(r,cap_style=1,resolution=48)
    d=affinity.rotate(d,tilt,origin=(0,300))
    parts.append(affinity.translate(d,cx,0)); colors.append("#ff5c8a")
raw=Polygon([(116,262),(318,258),(330,372),(318,452),(296,486),(212,496),(166,480),(140,440),(110,330)])
palm=raw.buffer(-14,join_style=1).buffer(14,join_style=1)
parts.append(palm); colors.append("#ffd166")
thumb=LineString([(150,332),(118,300),(94,270),(82,238)]).buffer(25,cap_style=1,resolution=48)
parts.append(thumb); colors.append("#7dd3fc")
solid=unary_union(parts).buffer(0)
def to_path(ring):
    pts=list(ring.coords)
    s=f"M{pts[0][0]:.1f} {pts[0][1]:.1f}"
    for x,y in pts[1:]: s+=f" L{x:.1f} {y:.1f}"
    return s+" Z"
overlays="".join(f'<path d="{to_path(p.exterior)}" fill="none" stroke="{c}" stroke-width="1"/>' for p,c in zip(parts,colors))
svg=f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}">
<rect width="{W}" height="{H}" fill="#0a1018"/>{overlays}
<path d="{to_path(solid.exterior)}" fill="none" stroke="#fff" stroke-width="2.6" stroke-linejoin="round"/>
</svg>'''
open('.tmp-perf/hand.svg','w').write(svg)
open('.tmp-perf/hand-path.txt','w').write(to_path(solid.exterior))
print("rings",len([solid.exterior]+list(solid.interiors)))
