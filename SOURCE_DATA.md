# Data provenance and audit

The local benchmark is ../blender-traffic-intersection at commit 2c5a9122d4db33e074a9e921721e6710ae46e96e. Paths below refer to that snapshot. The original MIT notice is preserved in data/reference/LICENSE for reused project material. Third-party data retains separate terms.

## Inputs

- data/reference/SH249_Select_Sheets.pdf is the 22-page TxDOT bid extract from plans/. SH 249, Harris County, CSJ 0720-03-153. Plans and seals belong to TxDOT and the engineer of record. This is an independent visualization.
- data/signals.json normalizes POLES and HEADS from work/p4_build_sig.py and work/p5_build_sig.py. Coordinates and arm endpoints are plan feet. Facing is degrees counterclockwise from plan east. A null arm means pole-mounted. Lp is proposed nominal arm length in feet. The luminaire angle and head type codes are retained for later detail work.
- data/source/ contains unchanged work/ files. p3_ext_38_39 holds extracted markings-sheet vectors. p3_rd_mesh and p3_mk_mesh supply roadway and existing paint. p5b_mk and p5b_pads contain proposed linework and warning pad records. These old paint triangles remain as benchmark inputs. The viewer uses the sheet-derived rings below and the marker locations from p5b_mk. p4_existing_signals and p5_proposed_signals retain equipment metadata and base locations for comparison.
- data/reference/ASSUMPTIONS.md is the original project's historical record. Its references and model-specific decisions describe V1.
- naip-2022.webp is a quality 86 WebP conversion of imagery/SH249_SpringCypress_NAIP2022_60cm.tif, USDA FSA NAIP 2022 via TxGIO, public domain. The WebP lacks GeoTIFF metadata. UTM 15N, EPSG 32615, upper left (249515.695, 3323477.014) m, 1233.771728515625 m across 2000 pixels. Plan origin (250126.703, 3323061.583) m with plan-to-UTM rotation −2.9668° per work/p6_common.py.
- [28581715364843976](https://www.mapillary.com/app/?pKey=28581715364843976) and [1503912631573961](https://www.mapillary.com/app/?pKey=1503912631573961) by Mapillary contributor graharg, November 1, 2026, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Copied from work/p9_photos/ after original undistortion, resizing and cropping.

## Registration

From docs/BUILD_LOG.md phase 1, add the following PDF point offsets to each sheet's top-left coordinates. Then subtract (836.9, 305.5), invert Y and multiply by 40/72 to obtain plan feet east and north of the Spring Cypress midline origin.

| Sheet | dx | dy |
|---|---:|---:|
|24|0|0|
|25|594.7|0|
|26|-9.8|-25.8|
|27|453.9|-33.2|
|38, 40|-51.6|-142.1|
|39|724.8|-53.9|
|41|724.2|-53.9|

Three.js uses metres with (east, elevation, −north). Surface meshes already use metres in (east, north, elevation) order.

## Foundation checks

The baseline has 4 existing poles with 14 vehicle heads and 6 proposed poles with 20 heads. All ten bases agree with the old equipment records within 1 mm after conversion. The optional PDF check compares each base to the nearest small, roughly square vector bounding-box center on sheets 24–27. Offsets range from 0.108 to 0.260 ft. This proximity test cannot identify a symbol or prove field accuracy.

V1 reported 4–16 ft differences between some existing head and sign locations and street photos. Ground truth remains uncertain. The original V2 preview at commit 6e2c669 survives in data/reference/foundation as southbound desktop and mobile screenshots, captured before this revision.

## Signal and surface vector audit

The V2 housing coordinates and directions in data/signals.json supersede the original V1 transcriptions. Each ID is local to a condition and equipment type. Sign types recur on multiple poles, so sign instance IDs also include the pole. The same audit covers both frontage roads.

Run `python3 scripts/check.py --pdf` with PyMuPDF (tested with 2.2). The reviewed drawing indices in scripts/audit.py refer to this PDF extract and the drawing order returned by that library. Recheck those indices if the PDF or parser changes. The script leaves the source PDF untouched.

- On sheets 24 and 25, average the four housing corners in each filled head symbol. On sheets 26 and 27, average the four corners of the outlined rectangle. Derive facing from the housing center to the symbol arrow tip. Compare each arm endpoint to the tip of its wedge.
- The earlier proposed southbound centers differed by about 0.38 ft and facings by about 2.1°. The old viewer also projected each center onto the arm. V2 now preserves the housing center and computes the bracket attachment separately. Centers round to 0.01 ft, angles to 0.1°. Pole A has a 54.85 ft drawn span and a 55 ft nominal callout.
- The overlays 24.png through 27.png show arm axes in magenta, housing centers and directions in blue, connections in orange and proposed radar symbols in green. For 38.png and 40.png, magenta traces the modeled return and island edges, cyan outlines selected paint and orange marks warning pad centers. On curbs-40.png and curbs-41.png, magenta shows the proposed raised concrete boundaries, blue the walks, green the ramp runs and orange the pad centers. Inspect these alongside the browser views.
- The CSV lists position and angle residuals plus the horizontal distance from the housing to its support. For pole-mounted heads this is distance to the pole. Horizontal distance is a model output. It is separate from transcription error.

| Check | Count | Largest observed residual, rounded |
|---|---:|---:|
| Arm tips on sheets 24–27 | 12 | 0.006 ft |
| Housing centers on sheets 24–27 | 34 | 0.006 ft |
| Head directions on sheets 24–27 | 34 | 0.05° |
| Selected curb points on sheet 38 | 4 | 0.005 ft |
| Selected paint polygons on sheet 40, maximum nearest vertex error | 16 | 0.001 ft |

These small residuals test transcription against the same plan vectors used to build the records. They do not measure field accuracy. The curb and paint samples do not validate all edges, colors, widths or connectivity.

## Additional inputs

- data/southbound.json uses plan feet for XY pairs, plan degrees for directions and explicit inch or foot suffixes for dimensions. Sheet 23 gives the horizontal signal height and 2 in yellow border. Sheets 26 and 28 locate and describe proposed equipment. Sheet 67 gives the Type IV arm and pole schedule. Sign and radar records adapt V1 work/p5_build_sig.py. Pedestal positions come from data/source/p5_proposed_signals.json. See [V2 assumptions](ASSUMPTIONS.md) for the inferred dimensions and camera settings.
- Sheet 38 supplies the northwest curb return. Sheet 40 supplies the stop-bar edges, Type 22 channel island outlines and warning locations via p5b_pads records 1, 4 and 5. For paths in data/southbound.json, a pair is a line endpoint and a six-number row contains two cubic Bézier control points and the endpoint.
- data/trees.json contains compact crown locations, radii and heights in feet from V1 work/p9_lidar.json for 80 trees. Building heights use the same summary. Source is USGS 3DEP TX_Houston_B24, 2024 flight, tiles 15RTP249322, 249323, 250322 and 250323, public domain. No raw elevation tiles, Blender scenes or benchmark viewer code are needed.
- data/buildings.json adapts 18 footprints from V1 work/p6_osm_buildings.json, rounded to 0.01 ft. © OpenStreetMap contributors, [Open Database License 1.0](https://www.openstreetmap.org/copyright). The footprint data remains available here under ODbL. The runtime uses the local NAIP WebP as distant ground in perspective views. The full PDF remains outside the build. Registered sheet excerpts and two credited street photos are optional runtime layers.

## Comparison inputs

- data/northbound.json extends the southbound equipment records to sheet 27. The viewer uses the same proposed equipment schedule for both junctions. Sheets 26–28 and V1 work/p5_build_sig.py supply sign and radar locations, pedestrian pairings and push-button sign variants. The `symbolFt` values locate the radar symbols for visual checks. The modeled mounting points are calculated separately.
- data/existing.json adapts the sheet 24–25 arm signs, pedestrian attachments and retained sign records from work/p4_build_sig.py. The local p4 and p5 signal extracts supply the existing and proposed cabinet, service, ground-box and pedestal anchors. The project checks separate pedestal and mast-mounted XY positions against those records.
- data/curbs.json contains existing and proposed concrete, grass, walks and ramp corners in plan feet. Each polygon starts with its outer ring followed by any holes. Run `python3 scripts/curbs.py` with Shapely 2.2 to rebuild it from the local pavement triangles, southbound traces and warning pads. The script simplifies the stepped boundaries, preserves curb openings and tests all 19 pad footprints and nine ramp runs for interference after rounding. The plan overlays provide a visual check of the resulting paths.
- data/markings.json uses zero-based indices into p5b_mk.json lines for selected 8 in white strokes and 6 in black contrast strokes. The lists are interpretations of the symbols on sheets 40–41. The source mesh excludes segments shorter than 0.05 ft. The historical check compares both ends of all 157 retained white lines to their triangle pairs. The old overrides are superseded by the path selections in scripts/paint.py. S5 and S6 locations adapt V1 work/p5_build_sig.py and work/p5b_build.py.
- data/bridge.json adapts the USGS-derived longitudinal profile in work/p9_lidar.json, the reconstruction metadata from work/p9_bridge.json and the station equations from work/p9_build_bridge.py. Plan feet use longitudinal station s, transverse offset q, and the skew coordinate v = y − 0.045x. Heights are sampled every 10 ft relative to Spring Cypress pavement. The center sample is 23.69 ft. The modeled width is 143.4 ft. Abutment records are intercept and slope for v as a function of q. Girders, bents, caps and banks are illustrative.
- data/cameras.json adapts seven camera records from work/p9_cameras.json. The source name identifies each benchmark camera. Positions use Three.js metres, directions use the same axes, and sensor and lens dimensions are in millimetres. The same presets work in all three comparison modes.

## Public viewer revision

- Run `python3 scripts/paint.py` from the repository root with PyMuPDF 2.2 and Shapely 2.2. The reviewed PDF drawing ranges in the script refer to this exact extract. Inspect them again after any parser or PDF change. The output `data/paint.json` keys each feature by condition, equipment type, sheet and drawing number. Each polygon uses an outer ring followed by holes, in plan feet. The old extraction discarded narrow shapes and inner paths, including letters in ONLY.
- Cubic curves are sampled in 16 steps. Strokes use flat caps and the selected plan widths. Dashed guides use the drawing dash lengths converted to feet. The script keeps separate subpaths in compound fills and records 128 letters for ONLY, 34 letters for the two LEFT TURN LANE AHEAD sequences and 58 arrow symbols. The optional audit now checks the current sheet 40 ring coordinates. The 129 marker instances use V1 marker centers. See [assumptions](ASSUMPTIONS.md) for line color interpretations.
- The same script renders grayscale excerpts from sheets 24–27 and 38–41 at three pixels per PDF point. `data/layers.json` records left, top, width and height in plan feet after pixel rounding. The eight images in `data/sheets/` retain TxDOT drawing content and are for independent review.
- `data/photos.json` adapts the two solved pinhole cameras in the benchmark's work/p9_photos/p9_cams.json. Positions are plan feet. Basis columns give right, down and forward in plan space. The viewer converts these to Three.js axes and fits each image at 16:9. The photos and derived photo screenshot retain the Mapillary credits and CC BY-SA 4.0 terms given above.
- `data/demo.json` contains illustrative lane endpoints, stop stations expressed as plan X in feet, pole groups, cycle length in seconds and walking segments. The schedule is a demonstration choice. The signal positions remain those in signals.json.
- `scripts/earth.py` uses the plan origin and rotation listed above, then converts UTM 15N to longitude and latitude with pyproj. `scripts/model.ts` uses the same local site builder as the viewer. The downloadable models contain geometry from this project and its credited sources. The browser build and HTML file include software credits.
