# Data provenance and audit

The local benchmark is ../blender-traffic-intersection at commit 2c5a9122d4db33e074a9e921721e6710ae46e96e. Paths below refer to that snapshot. The original MIT notice is preserved in data/reference/LICENSE for reused project material. Third-party data retains separate terms.

## Inputs

- data/reference/SH249_Select_Sheets.pdf is the 22-page TxDOT bid extract from plans/. SH 249, Harris County, CSJ 0720-03-153. Plans and seals belong to TxDOT and the engineer of record. This is an independent visualization.
- data/signals.json normalizes POLES and HEADS from work/p4_build_sig.py and work/p5_build_sig.py. Coordinates and arm endpoints are plan feet. Facing is degrees counterclockwise from plan east. A null arm means pole-mounted. Lp is proposed nominal arm length in feet. The luminaire angle and head type codes are retained for later detail work.
- data/source/ contains unchanged work/ files. p3_ext_38_39 holds extracted markings-sheet vectors. p3_rd_mesh and p3_mk_mesh supply roadway and existing paint. p5b_mk and p5b_pads contain proposed linework and warning pad records. Only the white and yellow paint from p5b_proposed_mk_ramps is rendered. p4_existing_signals and p5_proposed_signals retain equipment metadata and base locations for comparison.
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

## What has been verified

The baseline has 4 existing poles with 14 vehicle heads and 6 proposed poles with 20 heads. All ten bases agree with the old equipment records within 1 mm after conversion. The optional PDF check compares each base to the nearest small, roughly square vector bounding-box center on sheets 24–27. Offsets range from 0.108 to 0.260 ft. This proximity test cannot identify a symbol or prove field accuracy. Head positions, arm tips and road boundaries still need independent checks. The benchmark reports existing head and sign discrepancies of 4–16 ft against street photos.

The preview assumes flat pavement, simplified 30 ft shafts, arms rising from 19.5 to 20.5 ft and schematic head centers at 18.075 or 15.8 ft. Colors indicate the selected layout. Static red lenses are placeholders. No LiDAR, Blender scenes, prior viewer code or exports were imported.
