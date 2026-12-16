"""Rebuild the compact plan-foot surface paths. Optional offline dependency: Shapely 2.2."""
import json
import math
from pathlib import Path

from shapely.affinity import rotate, translate
from shapely import Polygon, Point, LineString, box, get_parts, union_all

DATA = Path(__file__).resolve().parents[1] / 'data'
road = json.loads((DATA/'source/p3_rd_mesh.json').read_text())['E_RD_Pavement']
pads = json.loads((DATA/'source/p5b_pads.json').read_text())
site = json.loads((DATA/'southbound.json').read_text())
FRONT = 12  # ft from the pad center, past the farthest diagonal curb edge
extent = box(-399, -239, 559, 209)
paving = union_all([Polygon([(road['v'][i][0]/.3048, road['v'][i][1]/.3048)
                            for i in f]) for f in road['f']])


def bezier_path(nodes):
    points = [nodes[0]]
    for row in nodes[1:]:
        if len(row) == 2:
            points.append(row)
            continue
        p = points[-1]
        for i in range(1, 17):
            t = i/16
            u = 1-t
            points.append([p[k]*u**3+3*row[k]*u*u*t+3*row[k+2]*u*t*t+
                           row[k+4]*t**3 for k in (0, 1)])
    return Polygon(points)


def edges(poly):
    # Remove sub-foot raster steps before rounding the remaining corners.
    return poly.simplify(.38).buffer(-.7).buffer(.7, quad_segs=5).simplify(.06)


def rings(shape):
    result = []
    for poly in get_parts(shape):
        if poly.area < .08:
            continue
        result.append([[[round(x, 3), round(y, 3)] for x, y in list(ring.coords)[:-1]]
                       for ring in [poly.exterior, *poly.interiors]])
    return result


def rect(pad, start, end, half=2.84):
    angle = math.radians(pad['axis'])
    c, s = math.cos(angle), math.sin(angle)
    return Polygon([(pad['x']+u*c-v*s, pad['y']+u*s+v*c)
                    for u, v in [(-half,start),(half,start),(half,end),(-half,end)]])


islands, banks = [], []
for p in get_parts(extent.difference(paving)):
    if p.area > 9000:
        banks.append(edges(p))
    elif p.area > 500:
        islands.append(edges(p))
banks.append(bezier_path(site['return38Ft']))
raised = union_all(banks + islands)
channel = next(p for p in islands if p.contains(Point(-248, 41)))
walks, cuts, slopes, landings = [], [], [], []
for ids in ((6, 7), (16, 18), (10, 14, 15)):
    plates = [rect(pads[i], -1, 1) for i in ids]
    hull = union_all(plates[-2:]).convex_hull
    if len(ids) == 3:
        link = LineString([plates[0].centroid, hull.centroid]).buffer(2.84, cap_style=2)
        hull = union_all([plates[0], link, hull])
    walks.append(hull)
    # Open both ends through the entire curb band.
    cuts.extend([hull, *(rect(pads[i], -3, 3) for i in ids)])

for i in (0, 2, 3, 8, 9, 11, 12, 13, 17):
    pad = pads[i]
    direction = max((1, -1), key=lambda d: raised.intersection(rect(pad, d, 7*d)).area)
    run = rect(pad, direction, 7*direction)
    landing = rect(pad, 7*direction, 11*direction)
    landings.append(landing)
    # The curb can cross a pad at an angle. Clear the full width out to the
    # pavement so no raised wedge is left in front of the opening.
    cuts.append(rect(pad, -FRONT*direction, 7*direction))
    walks.append(rect(pad, -direction, direction))
    slopes.append(dict(id=i, type=5 if i in (8, 9, 17) else 1,
                       cornersFt=rings(run)[0][0]))
    print('Ramp', i, 'rise toward', tuple(round(c, 1) for c in landing.centroid.coords[0]))

# Center the assumed sidewalk behind the curb. Preserve an open landing at each ramp.
grass = union_all(banks).buffer(-6).simplify(.07)
proposed = union_all([raised.difference(channel), *landings,
                      *(bezier_path(nodes) for nodes in site['island']['raisedFt'])])
walks.append(Polygon(site['island']['walkFt']))
proposed = proposed.difference(union_all(cuts))
lawn = grass.difference(union_all(landings+cuts).buffer(.3)).simplify(.04)
output = dict(units='ft', sheets=[38, 39, 40, 41], existing=rings(raised.difference(lawn)),
              proposed=rings(proposed.difference(lawn)), grass=rings(lawn), walks=rings(union_all(walks)),
              slopes=slopes)
# Check the rounded polygons actually sent to Three.js. Allow sub-millimetre
# edge rounding where the concrete and the ramp share a boundary.
def polygons(key):
    return union_all([Polygon(shell, holes) for shell, *holes in output[key]])


raised_surface = polygons('proposed') | polygons('grass')
paths = polygons('walks')
for pad in pads:
    w, h = pad['len']/2, pad['dep']/2
    plate = translate(rotate(box(-w, -h, w, h), pad['axis']), pad['x'], pad['y'])
    assert (plate & raised_surface).area < .001, pad['id']
    assert (plate - paths).area < .01, pad['id']
for ramp in slopes:
    assert (Polygon(ramp['cornersFt']) & raised_surface).area < .01, ramp['id']
    a, b, c, d = ramp['cornersFt']
    # Project the lower edge across the pad and out to the pavement.
    dx, dy = ((a[i]-d[i])/6*(FRONT+1) for i in (0, 1))
    front = Polygon([a, b, (b[0]+dx, b[1]+dy), (a[0]+dx, a[1]+dy)])
    assert (front & raised_surface).area < .05, ramp['id']

(DATA/'curbs.json').write_text(json.dumps(output, separators=(',', ':'))+'\n')
