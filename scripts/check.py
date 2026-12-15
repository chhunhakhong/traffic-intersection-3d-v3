"""Validate the SH 249 seed data. Pass --pdf for an optional vector cross-check."""
import json
import math
import sys
from pathlib import Path

DATA = Path(__file__).resolve().parents[1] / "data"


def read(path):
    return json.loads((DATA / path).read_text())


def check_pdf(poles):
    import pymupdf

    offsets = [(0, 0), (594.7, 0), (-9.8, -25.8), (453.9, -33.2)]
    with pymupdf.open(DATA / "reference/SH249_Select_Sheets.pdf") as doc:
        for i, (dx, dy) in enumerate(offsets):
            page = doc[i + 1]  # sheet 23 starts this extract
            centers = [((r.x0+r.x1)/2, (r.y0+r.y1)/2)
                       for item in page.get_drawings()
                       if (r := item["rect"]) and 1 <= r.width <= 7
                       and abs(r.width-r.height) < .2]
            for pole in poles:
                if pole["sheet"] != 24+i:
                    continue
                x, y = pole["xy"]
                xy = 836.9 + x*1.8 - dx, 305.5 - y*1.8 - dy
                distance = min(math.dist(xy, c) for c in centers)/1.8
                print(24+i, pole["id"], round(distance, 3), "ft")
                assert distance < .5, pole["id"]


signals = read("signals.json")
for condition, prefix, count, heads in [
    ("existing", "p4_existing", 4, 14), ("proposed", "p5_proposed", 6, 20)
]:
    poles = signals[condition]
    objects = read(f"source/{prefix}_signals.json")["objs"]
    bases = {o["props"]["sh249_callout"]: o for o in objects if "_MA_" in o["name"]}
    assert len(poles) == len(bases) == count
    assert set(bases) == {p["id"] for p in poles}
    assert sum(len(p["heads"]) for p in poles) == heads
    assert len({h["id"] for p in poles for h in p["heads"]}) == heads
    for p in poles:
        base = bases[p["id"]]
        assert base["props"]["sh249_sheet"] == p["sheet"]
        assert math.dist(base["loc"][:2], [x*.3048 for x in p["xy"]]) < .001
        for h in p["heads"]:
            assert h["arm"] is None or 0 <= h["arm"] < len(p["arms"])
    print(condition, count, "poles,", heads, "heads")

changes = read("source/p5b_proposed_mk_ramps.json")["objs"][:2]
assert [o["name"] for o in changes] == ["P_MK_White", "P_MK_Yellow"]
for mesh in [*read("source/p3_rd_mesh.json").values(),
             *read("source/p3_mk_mesh.json").values(), *changes]:
    assert all(len(v) == 3 and all(map(math.isfinite, v)) for v in mesh["v"])
    assert all(len(f) == 3 and all(0 <= i < len(mesh["v"]) for i in f) for f in mesh["f"])
print("Surface indices and coordinates OK")
if "--pdf" in sys.argv:
    check_pdf(signals["existing"] + signals["proposed"])

south, north = read('southbound.json'), read('northbound.json')
for plan, ids, ped_ids in [(south, 'ABC', 'DEFGHIJ'), (north, 'KLM', 'NOPQRST')]:
    poles = {p['id']: p for p in signals['proposed'] if p['sheet'] == plan['sheet']}
    assert set(poles) == set(ids)
    for pole in poles.values():
        assert abs(math.dist(pole['xy'], pole['arms'][0])-pole['Lp']) < .2
        assert all(math.isfinite(h['facing']) and len(h['xy']) == 2 for h in pole['heads'])
    for kind in ['signs', 'radar']:
        keys = [(part['pole'], part['id']) for part in plan[kind]]
        assert len(set(keys)) == len(keys) == 5
        assert all(p in poles for p, _ in keys)
    assert {p['id'] for p in plan['pedestals']} == set(ped_ids)
    for ped in plan['pedestals']:
        assert all(any(other['id'] == target and ped['id'] in other['faces']
                       for other in plan['pedestals']) for target in ped['faces'])
        assert ped['pushSign'] in ('R10-3eL', 'R10-3eR', 'R10-3eD')

prior = read('existing.json')
for prefix, items in [('p4_existing', prior['pedestals']),
                      ('p5_proposed', south['pedestals']+north['pedestals'])]:
    objects = {o['name']: o for o in read(f'source/{prefix}_signals.json')['objs']}
    for item in items:
        tag = prefix[3].upper() + ('_MA_' if item.get('mast') else '_PED_') + item['id']
        obj, = [obj for name, obj in objects.items() if name.split('_')[:3] == tag.split('_')]
        assert math.dist(obj['loc'][:2], [c*.3048 for c in item['xyFt']]) < .001
        if 'pushSign' in item:
            assert item['pushSign'] in obj['props']['sh249_push_button']

pads = {p['id']: p for p in read('source/p5b_pads.json')}
curbs = read('curbs.json')
assert set(pads) == set(range(19))
assert {s['id'] for s in curbs['slopes']} == {0, 2, 3, 8, 9, 11, 12, 13, 17}
for slope in curbs['slopes']:
    a, b, c, d = slope['cornersFt']
    p = pads[slope['id']]
    assert abs(math.dist(a, d) - 6) < .002
    assert abs(math.dist([(x+y)/2 for x, y in zip(a, b)], (p['x'], p['y']))-1) < .002
for kind in ['existing', 'proposed', 'walks', 'grass']:
    for poly in curbs[kind]:
        assert all(len(ring) >= 3 and all(math.isfinite(x+y) for x,y in ring) for ring in poly)

# The width and contrast overrides address original line numbers. Ensure they
# map to exactly the intended triangle pairs, including after skipped strokes.
styles = read('markings.json')
assert set(styles['wide8in']).isdisjoint(styles['contrast6in'])
lines = read(styles['lineSource'])['lines']
valid = [i for i, (a,b,color) in enumerate(lines) if color == 'white' and math.dist(a,b) >= .05]
assert len(valid) == 157 and set(styles['wide8in']+styles['contrast6in']) <= set(valid)
for n, i in enumerate(valid):
    vs = changes[0]['v'][4*n:4*n+4]
    assert set(sum(changes[0]['f'][2*n:2*n+2], [])) == set(range(4*n,4*n+4))
    for j, xy in enumerate(lines[i][:2]):
        center = [(x+y)/2 for x,y in zip(vs[j][:2],vs[3-j][:2])]
        assert math.dist(center, [c*.3048 for c in xy]) < .0002, i

# The unmarked backdrop may narrow or turn beyond the sheet edges. Check
# the entire paved strip against the recorded trunk centers in plan feet.
trees = read('trees.json')['trees']
roads = read('approaches.json')['roads']
assert len({road['id'] for road in roads}) == len(roads) == 6
for road in roads:
    axis = 'xy'.index(road['axis'])
    sections = road['sectionsFt']
    start = sections[0][axis]
    assert start in ((-400, 560) if axis == 0 else (-240, 227))
    for a, b in zip(sections, sections[1:]):
        assert (b[axis]-a[axis])*start > 0 and min(a[2],b[2]) > 0
        for tree in trees:
            xy = tree['x'], tree['y']
            t = (xy[axis]-a[axis])/(b[axis]-a[axis])
            if 0 <= t <= 1:
                x, y, span = (u+t*(v-u) for u,v in zip(a,b))
                assert abs(xy[1-axis]-(x,y)[1-axis]) > span/2, (road['id'],tree)
print('Six unmarked approaches clear all surveyed trunks')

bridge = read('bridge.json')
assert abs(math.hypot(*bridge['axis'])-1) < .0001
assert sum(len(b['columns']) for b in bridge['bentsFt'].values()) == 37
assert [s for s,z in bridge['profileFt']] == list(range(-500,501,10))
assert bridge['profileFt'][50][1] == 23.69
cameras = read('cameras.json')
assert len(cameras) == 7
for view, cam in cameras.items():
    assert abs(math.hypot(*cam['direction'])-1) < .0001
    if view.endswith('stop'):
        assert cam['positionM'][1] == 1.0668
assert south['island']['pads'] == [1, 4, 5]
assert all(int(pads[n]['s']) == 40 for n in south['island']['pads'])
assert all(len(row) in (2, 6) and all(map(math.isfinite, row))
           for path in [south['return38Ft'], *south['island']['raisedFt'],
                        south['island']['walkFt']] for row in path)
rpm = read('source/p5b_proposed_mk_ramps.json')['objs'][2]
assert rpm['name'] == 'P_MK_RPM'
assert all(len(face) == 4 and all(0 <= i < len(rpm['v']) for i in face)
           for face in rpm['f'])
print('Both junctions, 19 pads, 157 white lines, bridge and camera inputs OK')
if '--pdf' in sys.argv:
    from audit import audit
    audit()

paint = read('paint.json')
for sheet in [38,39,40,41]:
    condition = 'existing' if sheet<40 else 'proposed'
    prefix = f'{condition}/paint/{sheet}/'
    features = {int(k.split('/')[-1]):v for k,v in paint.items() if k.startswith(prefix)}
    assert len([v for v in features.values() if v['kind']=='arrow']) == 14+sheet%2
    assert len([v for v in features.values() if v['kind']=='word']) == 17*(sheet%2)
    assert sum(v['kind']=='bar' for v in features.values()) == {38:36,39:34,40:35,41:35}[sheet]
    letters = sorted(i for i,v in features.items() if v['kind']=='only')
    assert len(letters)==32
    for i in letters[::4]:
        glyphs = [features[i+j] for j in range(4)]
        assert all(g['kind']=='only' for g in glyphs)
        assert [len(g['polygonsFt'][0]) for g in glyphs]==[2,1,1,1]
    for feature in features.values():
        for poly in feature['polygonsFt']:
            assert all(len(ring)>=3 and all(math.isfinite(x+y) for x,y in ring) for ring in poly)
    assert (DATA/'sheets'/f'{sheet}.png').exists()
assert sum(v['color']=='contrast' for v in paint.values())==15
assert set(read('layers.json'))==set('24 25 26 27 38 39 40 41'.split())
print('32 complete ONLY words, 58 arrows, 140 crossing and stop-bar fills, 15 contrast segments OK')
