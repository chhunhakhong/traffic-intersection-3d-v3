"""Rebuild sheet-indexed paint and registered review images (PyMuPDF 2.2, Shapely 2.2)."""
import json
import math
from pathlib import Path

import pymupdf as pdf
from shapely import LineString, Polygon, get_parts
from shapely.ops import substring

root = Path(__file__).resolve().parents[1] / 'data'
doc = pdf.open(root / 'reference/SH249_Select_Sheets.pdf')
# Inclusive drawing ranges reviewed against plan symbols. Keep endpoints on the
# two sides of the match line. Exclude dimension leaders and roadway breaks.
catalog = {
    38: dict(bar='224-292', arrow='1390-1401 1413-1414',
             only='1885-1912 1934-1937', line='105-115 1314-1316 1318 1331-1332 1341-1345 1348 1382 1385-1387 1415-1416',
             hatch='1319-1330 1333-1338', broken='1349-1379'),
    39: dict(bar='181-218', arrow='1810-1824', only='2327-2358', word='2377-2393',
             line='35-51 53-55 1639 1643-1646 1671-1672 1692-1699 1718-1719 1723-1724 1731-1736 1792-1793 1799-1800 1844-1846',
             hatch='1641-1642 1647-1670 1725-1730', broken='1675-1691 1700-1716 1802-1809'),
    40: dict(bar='57-131 160', arrow='649-662', only='2055-2070 2086-2101',
             line='26-35 231 235 297 325 391 430-433 635 681 684 730 1204',
             wide='232-233 248-249 298-299 303-304',
             hatch='236-247 258-263 728-729 731-734 1186-1187 1190-1191',
             broken='369-389'),
    41: dict(bar='54-149', arrow='1016-1030', only='2498-2513 2516-2519 2522-2533',
             word='3688-3704', line='35-38 40-53 389 478 708 714-715 720-722 747-748 757 762 814-815 826-829 1069 1071 1100',
             wide='383 387-388 390 445 707 744 758-761',
             hatch='385-386 391-408 423-427 751-756', broken='678-694 726-742 1008-1015')
}


def indices(spec):
    for span in spec.split():
        ends = span.split('-')
        yield from range(int(ends[0]), int(ends[-1])+1)


def paths(items):
    parts = []
    for cmd, *points in items:
        if cmd == 'qu':
            q, = points
            parts.append([q.ul, q.ur, q.lr, q.ll])
            continue
        assert cmd in ('l', 'c')
        if not parts or abs(parts[-1][-1] - points[0]) > .001:
            parts.append([points[0]])
        if cmd == 'l':
            parts[-1].append(points[1])
        else:
            a, b, c, d = points
            for i in range(1, 17):
                t, u = i / 16, 1 - i / 16
                parts[-1].append(a*u**3 + b*(3*t*u*u) + c*(3*t*t*u) + d*t**3)
    return parts


def polygons(g, kind, rings):
    if kind in ('bar', 'arrow', 'only', 'word'):
        if g['fill'] == (0., 0., 0.):
            shape = Polygon(rings[0], rings[1:]).buffer(0)
            yield from get_parts(shape)
    elif kind == 'broken':
        # Alternating filled and outlined ten-foot segments. Ignore duplicate edges.
        if g['items'][0][0] == 'qu' or g['fill']:
            a,b,c,d = rings[0][:4]
            if math.dist(a,b) < math.dist(b,c):
                a,b,c,d = b,c,d,a
            line = LineString([((x[0]+y[0])/2,(x[1]+y[1])/2) for x,y in [(a,d),(b,c)]])
            if line.length > 8:
                yield line.buffer(.25, cap_style='flat')
    elif g['color'] == (0., 0., 0.) and g['items'][0][0] != 'qu':
        for ring in rings:
            line = LineString(ring)
            width = {'line':6, 'wide':8, 'hatch':12}[kind]
            dash = g['dashes'].split(']')[0].strip('[ ').split()
            on, off = [float(v)/1.8 for v in dash] if dash else (line.length,0)
            for i in range(math.ceil(line.length/(on+off))):
                start = i*(on+off)
                if line.length-start > .04:
                    yield substring(line,start,start+on).buffer(width/24,cap_style='flat',join_style='mitre')


def coordinates(poly):
    return [[[round(x,3),round(y,3)] for x,y in ring.coords[:-1]]
            for ring in (poly.exterior,*poly.interiors)]


paint = {}
layers = {}
(root / 'sheets').mkdir(exist_ok=True)
for sheet, page, ox, oy in [(24,1,836.9,305.5),(25,2,242.2,305.5),
                             (26,3,846.7,331.3),(27,4,383,338.7),
                             (38,12,888.5,447.6),(39,13,112.1,359.4),
                             (40,14,888.5,447.6),(41,15,112.7,359.4)]:
    p = doc[page]
    left,right = ((-350,-40) if sheet%2==0 else (65,365)) if sheet<38 else ((-390,40) if sheet%2==0 else (-25,510))
    clip = pdf.Rect(ox+left*1.8, max(25,oy-213*1.8),ox+right*1.8,min(766,oy+220*1.8))
    scale = 3
    pix = p.get_pixmap(matrix=pdf.Matrix(scale,scale),clip=clip,colorspace=pdf.csGRAY)
    pix.save(root / f'sheets/{sheet}.png')
    layers[sheet] = [round(v/1.8,5) for v in [pix.x/scale-ox,oy-pix.y/scale,pix.width/scale,pix.height/scale]]
    if sheet not in catalog:
        continue
    dr = p.get_drawings()
    for kind, spec in catalog[sheet].items():
        for j in indices(spec):
            g = dr[j]
            rings = [[((q.x-ox)/1.8,(oy-q.y)/1.8) for q in r] for r in paths(g['items'])]
            shapes = [coordinates(poly) for poly in polygons(g,kind,rings) if poly.area > .001]
            if shapes:
                condition = 'existing' if sheet<40 else 'proposed'
                color = 'contrast' if kind=='broken' and g['fill'] and sheet>=40 else 'white'
                paint[f'{condition}/paint/{sheet}/{j}'] = dict(kind=kind,color=color,polygonsFt=shapes)

for name,data in [('paint',paint), ('layers',layers)]:
    (root / f'{name}.json').write_text(json.dumps(data,separators=(',',':'))+'\n')
