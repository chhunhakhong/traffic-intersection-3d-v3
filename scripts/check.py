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
