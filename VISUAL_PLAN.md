# Photorealism at SH 249 and Spring Cypress Road

**Phases 0–7 complete · Three.js and WebGL 2 · Desktop**

**Phase 7 · Both junctions verified.** Start at the [east crossing](docs/images/northbound.jpg) for the extended concrete finish, tactile plates and roadside planting. Check the [westbound stop](docs/images/sunset.jpg) for the reduced glare on damp pavement. The [desktop review](#phase-7-evidence) covered the full viewer, the fallback without optional assets and the offline export. The most visible remaining gaps are the angular banks, sparse distant scenery and low contrast of some guide dashes in Low sun. Profile the first traffic playback before adding more model detail.

The [engineering baseline](https://github.com/fraxinus1098/traffic-intersection-3d/tree/b7e197894797b1dedd3e264829b6924ff45d3085) and [previous plan](https://github.com/fraxinus1098/traffic-intersection-3d/blob/b7e197894797b1dedd3e264829b6924ff45d3085/VISUAL_PLAN.md) remain in Git.

[Visual target](#what-should-look-different) · [Decisions](#decisions-and-tradeoffs) · [Free assets](#where-to-find-free-assets) · [Rendering](#rendering-techniques-to-test) · [Blender](#retiring-blender) · [Phases](#implementation-order) · [Checks](#how-to-judge-a-change) · [Handoff](#handoff)

## What should look different

The goal is a believable walk through an ordinary Houston-area interchange. At the edge of the bridge shadow, the pavement should brighten toward the opening. Light reflected from the road should reveal the lower faces of the beams. A moving car should pick up the dark deck in its windows, then brighten as it emerges. Beyond Pole A, a driver should see a road continuing between distinct roadside lots, irregular vegetation and utilities. These cues should hold up while walking, looking sideways and dragging Compare.

| Viewer at Pole A | Street-level context near the other junction |
| --- | --- |
| [![Pole A, looking down the approach past storefronts and trees](docs/images/proposed.jpg)](docs/images/proposed.jpg) | [![Street photo showing uneven grass, trees, utilities, traffic and the bridge](data/reference/28581715364843976_photo.jpg)](data/reference/28581715364843976_photo.jpg) |

These different viewpoints illustrate the gap in roadside detail. Use the calibrated photo poses below for direct comparisons.

| Study these together | What to carry into the viewer |
| --- | --- |
| [Pool facing the windows](docs/visual-targets/pool-interior-01.jpg) · [Reverse angle](docs/visual-targets/pool-interior-02.jpg) · [Local view out of the span](data/reference/1503912631573961_photo.jpg) | Light changes across repeated supports. The far opening is bright, yet the nearby cap, conduit, beam faces and shadowed gutter remain distinct. Test the existing `opening` inspection pose and EB stop. |
| [Living area](docs/visual-targets/living-area.jpg) · [Channel](docs/images/channel.jpg) · [Crosswalk](docs/images/walk.jpg) | Small contacts and varied highlights give objects weight. Look for them at curb lips, the pole base, tactile domes, paint and slab joints. |
| [Street photo](data/reference/28581715364843976_photo.jpg) · [Pole A](docs/images/proposed.jpg) · [WB stop](docs/images/driver.jpg) | Compare the number of overlapping layers between the near signal and the horizon. The new planting breaks up the windows. The fading road, sparse skyline and broad slopes still stand out. |
| [Original brief](docs/visual-targets/original-prompt.jpg) · [Lighting breakdown](docs/visual-targets/lighting-techniques.jpg) · [Architecture](docs/visual-targets/engine-architecture.jpg) | The reference describes a custom renderer on Three.js. Judge results at eye height and in motion. Use the breakdown as a list of techniques to test. The screenshots alone cannot establish how fast the example ran. |

Keep all six third-party images in [docs/visual-targets/](docs/visual-targets/) for internal comparison only. Exclude them from the application, public gallery and exports. Both local photographs are by graharg on Mapillary, cropped and lens-corrected under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Preserve [credits and provenance](SOURCE_DATA.md). Their weather, camera and date differ from the plans. Use the photos for surface character and scale. Collect no new street photography and recreate no individual business.

**Two visual targets.** Dry daylight must look credible with traffic off and all plan features legible. A separate, clearly illustrative low-sun view should bring out warm highlights and long shadows. The web viewer offers a separate damp pavement option in Low sun and Night. Keep the reference interior's damage, heavy vignette and dramatic shafts out of normal review.

## Decisions and tradeoffs

| Route considered | Benefit | Cost and decision |
| --- | --- | --- |
| More procedural detail alone | Tiny files, deterministic variation, precise markings | Repeating foliage, clean surfaces and generic shells persist. Retain as a fallback and for features driven by the plans. |
| **Professional assets and a custom Three.js pipeline** | Retains the browser, walking, Compare and one editable site. Gives us control of lighting, materials and camera response. | **Chosen.** Requires asset preparation, GPU measurement and careful handling of split views. Use existing Three.js features where they work and write focused shaders and passes for the gaps. |
| A bespoke C++ path tracer like the reference | Full control of offline light transport | Expensive to build and maintain. First test multi-bounce lighting with Three.js itself. |
| WebGPU migration | Additional compute and rendering options | Would require revisiting the existing GLSL hooks and fallback. No migration planned. |
| Blender stills or Unreal Engine | Offline presentation quality or a high-end native experience | Separate workflows and maintenance. Both are out of scope. All new deliverables come from the interactive viewer. |

Compare the [original Channel browser frame](https://github.com/fraxinus1098/traffic-intersection-3d/blob/b7e197894797b1dedd3e264829b6924ff45d3085/docs/images/channel.jpg) with the [offline still](https://github.com/fraxinus1098/traffic-intersection-3d/blob/b7e197894797b1dedd3e264829b6924ff45d3085/docs/images/render-proposed.jpg). At the same viewpoint, offline lighting improved the bridge opening and steel. The road still looked uniformly clean, the embankment angular and the buildings repetitive. The frames used different filtering, exposure treatment and crops. This comparison supports investing in assets alongside lighting, without isolating either effect.

### Delivery and performance

- Keep one site, one set of controls and local assets at runtime. About **200 MB for the full high-detail experience** is acceptable. Treat that as a planning allowance. Track initial transfer, optional downloads, standalone HTML bytes, decoded texture memory and render targets separately. There is no 10 MB limit.
- The web build loads local detail on demand. A local static folder preserves full detail offline. The self-contained `SH249.html` uses the procedural fallback. See the [delivery measurements](#phase-7-evidence).
- [The exporter](scripts/export.mjs) uses procedural mode and inlines only the base viewer, photos and sheets. Keep future optional assets and decoders out of that build. Load shared assets once for both layouts. Missing packs must fall back consistently. Do not require a CDN, service token, publishing step or Blender install.
- Preserve editable plan data in [data/](data/), site assembly in [src/site.ts](src/site.ts), rendering in [src/viewer.ts](src/viewer.ts) and controls in [src/main.tsx](src/main.tsx). Extract focused modules. Keep stable IDs scoped by condition and type, sheet references, plan feet and explicit conversions to metres.

## Where to find free assets

Phase 2 uses [two CC0 assets](SOURCE_DATA.md#crossing-textures) from this list. Phase 3 uses [the leaf and twig textures from both tree examples](SOURCE_DATA.md#roadside-foliage). Phase 5 uses [five vinish.dev models](SOURCE_DATA.md#close-traffic-and-walkers). Phase 6 adds [Rocky Ridge](SOURCE_DATA.md#presentation-sky). Other entries remain candidates. Match local scale and appearance before adopting anything.

| Need | First places to look | What to check |
| --- | --- | --- |
| Road, curb and bridge | Poly Haven [Concrete Floor 01](https://polyhaven.com/a/concrete_floor_01) and [cast concrete](https://polyhaven.com/a/concrete), [ambientCG](https://ambientcg.com/), [CGBookcase](https://www.cgbookcase.com/textures) | Compare complete matched sets of base color, OpenGL normal and roughness. Preserve directional grooves and believable slab sizes. Reject obvious repeating grooves, paving blocks or baked-in shadows. |
| Sky and reflections | Poly Haven [partly cloudy sky](https://polyhaven.com/a/kloofendal_38d_partly_cloudy_puresky) and [low sun](https://polyhaven.com/a/rocky_ridge_puresky) | Use a sky-only environment so an unrelated landscape never appears. Match the sun direction, shadow and reflection. Avoid counting the bright sun twice. |
| Streetside vegetation | Poly Haven [Pine Tree 01](https://polyhaven.com/a/pine_tree_01) and [Tree Small 02](https://polyhaven.com/a/tree_small_02) | Inspect silhouettes, leaf transparency, bark and distance detail. These are source examples. Select locally plausible species and formats that work without Blender. Simplify dense originals before use. |
| Everyday vehicles and roadside props | [Sketchfab downloadable models](https://sketchfab.com/developers/download-api) with individual license filters, [Vinish.Dev cars](https://vinish.dev/free-3d-models/realistic-cars) | Trial the SUV first, then a sedan and pickup. Check actual wheel pivots, glass, interior, dimensions, material count, authorship and redistribution terms. Avoid logos and ripped game models. |
| Pedestrians | [MakeHuman core assets](https://www.makehumancommunity.org/about/license.html) or a clearly licensed rigged glTF model | Check clothing, skin, rig and motion rights separately. Fit the existing crossing paths and foot timing. Inspect shoes, gait, posture and scale at the closest pass. |

**Vehicle trial.** The [Luxury SUV](https://vinish.dev/free-3d-models/realistic-cars) retains 157,159 triangles and four wheel pivots. Its length of 4.965 m is close to the generated SUV's 4.86 m. See the [measurements and decision](#phase-5-evidence) on the sedan, pickup, walkers and distance limit.

**Licensing and preparation.** Prefer CC0 for anything a user can extract from the site or downloads. Check [Poly Haven](https://polyhaven.com/license) and [ambientCG](https://docs.ambientcg.com/license/) terms. [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) can work with attribution, license link and recorded changes. Check the actual listing, included textures and intended redistribution in each format. A free download alone does not establish those rights. Skip unclear items. Retain credits even for CC0.

For each accepted asset, record title, creator, source URL, version or hash, license, dimensions, modifications, local path, download size, intended views and export inclusion in [SOURCE_DATA.md](SOURCE_DATA.md). Update exported credits with each addition. Keep raw downloads, binary scene files and build outputs out of Git. Prefer compact local texture derivatives and reproducible mesh preparation with [glTF Transform](https://gltf-transform.dev/). For larger models, specify how the local static pack is built from pinned inputs and test a clean checkout with the pack absent. Ship any decoder locally.

Keep signals, equipment positions, lettering, pavement outlines, ramps and bridge alignment generated from project records. Treat visual wear, plants, structures and activity as illustrative. Preserve the 80 measured tree envelopes and 18 building footprints. Keep added scenery out of measurements, sight-line checks, photo masks, plan layers and engineering downloads. Document assumptions in [ASSUMPTIONS.md](ASSUMPTIONS.md).

## Rendering techniques to test

Use [lighting.ts](src/lighting.ts), [bounce.ts](src/bounce.ts) and [finishes.ts](src/finishes.ts) as the baseline. Aim to test every relevant technique from the supplied breakdown. Record an explicit reason when a trial is rejected or deferred.

| Technique | Current viewer | Next experiment and evidence |
| --- | --- | --- |
| Multi-bounce diffuse light and volumetric light probes | The [bridge volume](#phase-4-evidence) uses two extra passes with [LightProbeGridWebGL](https://threejs.org/docs/pages/LightProbeGridWebGL.html). All 37 shafts use the same capture scene. | Check the sloped banks and upper recesses against dedicated surface samples. Keep the per-face padding check. |
| Precomputed surface lighting | A 240 × 240 atlas, six by twenty-four samples per shaft face | Test higher-detail fixed lighting on caps, beams and pavement if the volume misses their contacts. Preserve the ground's existing `uv1` and avoid overlapping charts, seam bleed or double fill. Three's [LightMapper](https://threejs.org/docs/pages/LightMapper.html) targets WebGPU. Check compatibility before choosing a baker. |
| Real-time sun and soft shadows | The web viewer keeps the wide 134 m sun map and [a 48 m near map](#street-shadows-and-display-trials) per layout. Traffic has its own depth map. | The [presentation checks](#phase-6-evidence) extend tyre and shoe shadows to low sun and the nearest streetlight. Watch for changes when walking between lamps. |
| Ambient occlusion | Shaft, footing and cabinet contact shading, decals and the broad ground field | [Full-resolution GTAO](#street-shadows-and-display-trials) added little and changed some stationary pixels on divider drags. Keep local contacts. |
| Material shading and reflections | Generated finishes, [scanned concrete and HDR sky](#phase-2-evidence) and an approximate soffit with filtered girder spacing | [Two local captures](#street-shadows-and-display-trials) darkened the glass and lost detail. The new glazing and paint use the projected deck. Grazing views still pick up sky. |
| HDR, exposure and post-processing | Daylight uses ACES at 0.98 and a single display conversion. Night has a separate treatment. | [Linear target and highlight trials](#street-shadows-and-display-trials) did not justify the extra buffers. Keep direct output. |
| Volumetric light shafts | [Low sun](#phase-6-evidence) samples the cached sun depth along short rays beneath the deck. | Keep daylight clear. Check the fade along the banks during the wider walk. |
| Planar reflections | [Damp pavement](#phase-6-evidence) uses a filtered half-resolution reflection per visible layout. | Keep dry by default. Watch the low-sun highlight over arrow markings from the remaining driver eyes. |
| First-person experience | Free walking, flying, collision and a guided walk | Review pace, eye height, shade transitions and foot contact. Keep the inspection cameras stable and respect reduced motion. Consider optional ambient audio only after visual work and a separate licensing review. |

Keep direct sunlight and changing equipment out of shared indirect-light data. Use independent lighting per preset or fall back where a bake does not apply. Avoid recomputing lighting at every visit. A small trial should establish the cost and feasibility of saving and reloading probe data before designing a site-wide system.

For Compare, apply depth-dependent effects to each condition in isolation with matched camera, exposure, sampling and asset readiness. Composite the divider and interface afterward. Count a split pair as one displayed frame. Compare GPU cost with the current scissor rendering. Ensure stationary views still stop drawing.

## Retiring Blender

The [historical stills and Cycles tools](https://github.com/fraxinus1098/traffic-intersection-3d/tree/b7e197894797b1dedd3e264829b6924ff45d3085) remain in Git. The viewer, captures and offline preparation now use Three.js. The [replacement](#phase-1-completion) keeps the bridge volume and shaft map independently validated. Use the camera poses in the [review script](scripts/visual-review.mjs) for comparisons.

## Implementation order

Use one reviewable change per chat when practical. Each phase should leave a working viewer. The first decision is whether the improvement is obvious in a full desktop frame and in motion at the two test areas.

- [x] **0 · Capture the baseline.** Saved the [comparison set, three visible defects and hardware timings](#phase-0-evidence). The viewer, plan data and lighting inputs remain unchanged.
- [x] **1 · Prove the lighting path.** The [full shaft bake](#phase-1-completion) replaces the Cycles map.
  - [x] Preserve and retire the gallery stills. Test one bridge bay, moving traffic, three bounce counts, saved data and a higher-resolution shaft bake. Record matched frames, startup, bake time and memory.
  - [x] Validate the remaining shafts, compare both layouts, address first-use compilation, migrate the manifest and tests, then retire the old baker and map.
- [x] **2 · Finish one crossing.** [Compared four treatments](#phase-2-evidence) and retained the local HDR sky with a matched concrete scan, directional grooves, shared-edge grit, curb shading, paint sheen and a first attempt at warning plate contact. The previous [normal-only sample](SOURCE_DATA.md#material-comparison-only) remains available for historical context. Phase 7 extends the pilot to both junctions.
- [x] **3 · Finish the approach beyond Pole A.** The [western lots and verge](#phase-3-completion) are in the web viewer.
  - [x] Trial two instanced tree forms, a layered skyline, verge plants, irregular ground colour and directional ground shadows. Check all 80 measured envelopes. Differentiate four generic shells, entrances and two parking areas without extending plan markings. Compare WB stop, Pole A, Crosswalk, Overview and the walk.
  - [x] Refine the lot edges, dark glass, canopy shade and clumped grass at the two close inspection poses. Check the distant road against the local photo for depth and review software rendering cost before using the same treatment elsewhere.
- [x] **4 · Complete the custom daylight pipeline.** [Bridge daylight and contact shading](#phase-4-evidence) are in the web viewer.
  - [x] Extend the indirect-light trial across all five support lines and both directions. Compare zero, one and two extra passes, check the Phase 0 poses and test the projected deck against sky reflections on moving cars.
  - [x] Test near shadows and separate moving shadows from the static cache. Compare local reflection captures with the projected soffit. Test ambient occlusion, HDR and output conversion individually.
  - [x] Review beam connections, cabinets and signal attachments at eye height. Check the cooler bank transition and any new geometry against the plan references.
- [x] **5 · Put people and vehicles in the scene.** [Close traffic and rigged walkers](#phase-5-evidence) are in the optional web demo.
  - [x] Trial a red SUV and backpack walker. Check scale, wheel rotation, tyre and shoe contact, directional shadows, deck reflections, the close pass and the loop.
  - [x] Add the sedan, pickup and second walker, retain distant and offline fallbacks, check the 52 s cycle and static restoration, and measure first and repeat playback.
- [x] **6 · Test presentation lighting.** [Low sun, Night, local shafts and optional damp pavement](#phase-6-evidence) passed the desktop comparison. Checked the opening, foot and tyre contact, dark lenses, signs, Compare isolation and credited PNGs. Dry daylight remains the default.
- [x] **7 · Extend and verify.** [Extended the finish and roadside detail to both junctions](#phase-7-evidence), corrected warning plate shading and softened glare and lamp transitions. Checked all four driver and three pedestrian views, free movement, Compare, both packaging paths, fallback and desktop performance. Refreshed the [13 browser images](README.md).

## How to judge a change

Use desktop **1480 × 860, device scale 1**, labels off, reset cameras and static traffic unless testing the demo. Keep automated mobile checks. The [review script](scripts/visual-review.mjs) includes the under-deck `opening` camera at (−6, 1.6, −6) m looking toward (−37, 4, −9) m in Three.js coordinates. Use fresh labels for later captures. The ignored `visual-review/` folder may be absent and can be recreated locally.

```sh
npm run build
npm run export
node scripts/visual-review.mjs review-name
node scripts/visual-review.mjs review-name details
```

Use the [README setup](README.md#for-developers), including pyproj and Playwright Chromium. The default review run includes the benchmark, frames and motion. Its benchmark reads `dist/SH249.html` from the export. Additional tasks include `cycle` and `presentation`. Store evidence outside `test-results/`, which Playwright clears. Compare full frames first, a close crop second and motion last. Record what still fails at normal size.

- **Performance.** Record the reported GPU, CPU, browser and viewport. Earlier SwiftShader results measure software rendering. On the same physical desktop, compare median time to controls over three cold opens, time to full detail, frame counts, median and p95 intervals over 10 s pans, divider drags, walking and demo playback. Check memory and idle drawing. Suggested p95 targets are 33 ms for normal street views and 50 ms for Compare. Investigate regressions above 15% against the same baseline. Treat these as trial targets until measured.
- **Engineering.** Preserve Existing, Proposed, Changes, Compare, shared URLs, movement, inspection and sheet alignment. Keep the WB stop 160 × 60 pixel patch stable at 35% and 65% divider positions. Verify both junctions and the 16 s walk. The southbound photo eye falls about 3.24 ft outside the modeled deck edge. Calibration remains unresolved. Never move plan features to match the photograph.
- **Checks.** Run `npm run check`, `npm run build` and `npm test` after changes. For geometry, compare the [plan sheets](data/reference/SH249_Select_Sheets.pdf), especially 24–27 for signals, 38–41 for surfaces and 23, 28 and 67 for details. Run `python3 scripts/check.py --pdf` and update tests for deliberate revisions. For asset or packaging changes, run `npm run export`, check offline use with external networking blocked, both GLBs, KMZ, attribution and the missing-pack fallback. Keep local work independent of publishing.

## Phase 0 evidence

Captured on 2026-12-15 using the production build at `4940bf0`. Only documentation changed between `b7e1978` and this revision. Keep the original files in the ignored `visual-review/realism-baseline/` folder. Use a new label for every experiment.

Open `index.html` in that folder for the local comparison page. It switches between lighting presets, pairs the Existing model with each street photo and plays the sampled walk. The script recreates the captures and JSON. The local page, copies of the earlier Channel gallery in `history/` and `credits.txt` are separate review aids.

| Local evidence | How to read it |
| --- | --- |
| `shots/` and `shots.json` | Credited PNGs with eye position, rotation, lens, exposure and column map state recorded separately. The `opening` and `bridge` captions inherit EB stop. Use their filenames and poses to distinguish them. |
| `compare.png`, `pole.png`, `eb.png`, `channel.png`, `crosswalk.png` | Full desktop frames with controls. Compare splits WB stop at 50%. |
| `1503912631573961.png` and `28581715364843976.png` | Existing at the two 1920 × 960 photo poses. Compare with the same IDs in `data/reference/`. The deck is missing overhead in the southbound model frame because of the unresolved camera offset. Use `opening` for the lighting study. |
| `walk/000.jpg` through `032.jpg`, `pan/000.jpg` through `012.jpg` | Canvas crops at half-second steps from 0 to 16 s and 13 angular samples at WB stop. Use `metrics.json` for live timing. |

**Lighting check.** Channel, EB stop, `bridge` and `opening` each have a daylight and low-sun pair with identical position, rotation, field of view and zoom. Daylight used the 160 × 160 column map, filtered sky reflections and ACES exposure 0.98. Low sun used the procedural column shading at exposure 1.10. The presets also change the sun direction and fill. Phase 1 needs a separate daylight comparison with only the indirect lighting varied.

**Verification.** Data checks, production build, export and all 20 Playwright tests passed, including the 35% and 65% Compare patch check. The local comparison page loaded all 73 selected images and motion samples offline. The column map and all hashed inputs still match their manifest.

### Three visible defects

1. **The west approach fades to a blank strip.** At Pole A, the median ends and a broad gray road runs into haze between nearly identical blue windows. The WB pan and both halves of Compare expose the same empty lots. In the northbound street photo, grass, utility poles, lines and tree crowns overlap at different depths even before accounting for traffic. Check for that depth with traffic off.
2. **The bridge shadow looks like a band across the road.** In `opening`, the outer girder already catches light, but the pavement stays dark blue almost to the sun line. In `bridge`, the lower beam faces repeat at similar brightness above the median and the lanes. Low sun lights individual shafts without resolving the dark road. In Phase 1, look for a gradual lift in shade toward the exit and more light on the beam undersides above bright pavement. Preserve the direct shadow edge and the dark joints at the caps.
3. **The crossing looks freshly cut from a single material.** The fine grooves and slab joints are visible. The white bars, ramp edges and gutter stay equally clean across Channel and Crosswalk. Watch the pole footing at 8 s and the yellow pad at 12 s. Their edges meet the concrete with little change in finish. Test local contact shading, grit and differences in sheen while keeping the marking outlines fixed.

### Desktop measurements

Headless Windows Chrome 159.0.8154.59 reported **NVIDIA GeForce GTX 1060 6GB** via ANGLE Direct3D 11 on an Intel Core i7-9700K. Vite served the build over loopback from WSL. The viewport was 1480 × 860 at scale 1 with labels off. Traffic ran only for the demo timing.

| Live input over 10 s | Frame intervals | Median | p95 |
| --- | ---: | ---: | ---: |
| WB stop pan | 601 | 16.7 ms | 17.5 ms |
| WB stop Compare divider | 601 | 16.7 ms | 16.8 ms |
| Walk from Channel | 601 | 16.7 ms | 18.2 ms |
| WB stop demo | 601 | 16.7 ms | 18.2 ms |

The script counts animation ticks with a new scene draw, including a split pair once. No idle redraw occurred during the one-second checks. These intervals met the trial targets on this desktop. The roughly 60 Hz cadence does not measure GPU time or remaining capacity.

- **Startup.** Three fresh Overview contexts in one browser reached enabled controls at 3,756 / 1,450 / 1,500 ms (median **1,500 ms**). The first scene render with the column map and filtered sky reflections finished submission at 3,754 / 1,488 / 1,550 ms (median **1,550 ms**). These events are independent. The first open includes browser warm-up.
- **Size.** Median initial transfer was 670,791 bytes. Optional sheets and photos total 2,909,569 bytes on disk. Standalone HTML is 5,609,548 bytes. Material textures account for an estimated 52.23 MiB at RGBA8 including generated mipmaps.
- **Render targets.** Budget about 32 MiB per cached 2048² shadow map for RGBA8 and 32-bit depth, up to 64 MiB for Compare, plus about 4 MiB for the filtered 256² RGBA16F sky cube with mips. These are allocation estimates. They exclude the canvas, transient filtering targets, buffers and driver overhead. Total GPU memory remains unmeasured.

### Repeat on this GPU

The default Playwright Chromium on this WSL setup reported SwiftShader. For the hardware run, serve the same build and export with `npm run preview -- --host 127.0.0.1 --port 5188 --strictPort`. In a second WSL terminal at the repository root, use Windows Node and installed Chrome. Check the actual renderer in `metrics.json` before comparing results.

```sh
export REVIEW_CHANNEL=chrome REVIEW_PORT=5188
export WSLENV="REVIEW_CHANNEL:REVIEW_PORT:${WSLENV}"
node.exe scripts/visual-review.mjs review-name
node.exe scripts/visual-review.mjs review-name details
```

## Phase 1 evidence

**Decision on 2026-12-15 · Keep the hybrid for a wider test.** The trial lights the westbound bay between bents C and N. From `opening` the lower beam faces separate from the recessed webs and the pavement brightens toward the exit. From `bridge` and EB stop the warmer trial bay is visible left of the median. The adjacent bay still has cooler fill. That transition, the first-use shader cost and coverage of only 13 of 37 shafts rule out replacing the viewer map in this step.

Open `visual-review/realism-bay/index.html` locally. The page uses a [local template](scripts/probe-review.html). It switches among seven treatments at three static views and plays paired half-second samples of the westbound demo from 28.5 to 31.5 s. All 35 credited PNGs load offline. The [runner](scripts/probe-review.mjs) checks poses, lens, exposure, map presence and matching vehicle positions. `shots.json` records the camera and car, and `metrics.json` records the hardware and timings. The `atlas` flag records the original map bound outside the pilot. The filename identifies the treatment within it.

| Comparison | Result at 1480 × 860, scale 1, Proposed, ACES 0.98 |
| --- | --- |
| Current viewer and procedural fallback | With the trial off, the scene pixels matched the Phase 0 daylight frames within one 8-bit channel level, excluding captions. Removing the map made the shaft faces flatter. The road stayed the same. |
| Zero, one and two extra bounces | The first capture sees sky and surfaces lit by the live sun. Each extra pass samples the previous volume. The first extra pass helps the beam bottoms. The second makes little visible difference. All three nearly lose the foreground road in black at the accepted exposure. Reject raw replacement of fill. |
| Adjusted probes | Compressing the range of indirect light and retaining contact shading separates the beams at the cap. The median shaft faces still look alike. The adjustment accounts for much of the visible improvement. Keep the raw frames for comparison. |
| Probes + shaft map | The same adjusted two-bounce grid with a second, face-specific bake restores direction on the shafts. In `opening`, 60 × 30 px road patches at (590, 660) and (590, 497) went from mean RGB levels of 24 and 39 to 30 and 53. The direct sun line stays distinct. These are 8-bit screenshot values. |
| Traffic | The red SUV darkens under the deck and brightens as it exits. At 29 s its rear panel is visibly darker than in the current viewer. Bright sky still appears on the side glass under cover. Test local reflections in Phase 4. |

**Preparation.** The [isolated entry](scripts/probe.config.mjs) shares Three.js with the viewer. [The baker and receiver](scripts/probes.ts) capture 1,638 probes with 16² cube faces, omit the sun disc, equipment, existing shade and traffic, and keep direct shadows live. The grid clears the shaft footprints. The shader replaces diffuse fill in the bay and leaves the ground's `uv1` intact. Another 7,488 samples use the final grid to light 52 shaft faces at 6 × 24 samples per face with three texels of padding. See [placement and shading assumptions](ASSUMPTIONS.md#phase-1-local-daylight-experiment). The pilot uses the accepted `uv2` layout and checks it before baking. All eight original manifest hashes still match.

**Cost.** Windows Chrome 159.0.8154.59, ANGLE D3D11, GTX 1060 6GB and i7-9700K. The bake context closes before playback. Three fresh EB stop contexts load the saved data without recapturing the scene.

| Measurement | Result |
| --- | --- |
| Grid preparation including readback and half-float packing | 1.098 / 0.654 / 0.651 s per pass, 2.40 s total. The separate shaft bake and PNG encoding took 2.92 s. Timings exclude writing files. |
| Trial data | One 104,832-byte RGBA16F volume plus 18,928-byte shaft PNG. The two textures use about 327 KiB decoded without mips. Only one volume is needed for playback. No production transfer increase. |
| Bake memory | About 205 KiB per RGBA32F grid, plus one snapshot and one readback target. Shaft capture uses about 2.40 MiB each for its padded target and readback, plus a 1.03 MiB projection target. Estimates exclude the additional shadow map, driver allocations and CPU copies. |
| Startup | Median 1,578 ms to controls and 1,627 ms to the reference frame. Loading the trial module, decoding local data, compiling and submitting the hybrid frame through one-pixel readback took another 722 / 73 / 70 ms. This excludes Playwright file transport. Investigate the first compile before rollout. |
| Demo at `opening`, 25–35 s | With the trial switched off and on, each 10 s run recorded 600 draws, 16.7 ms median and 16.8 ms p95. Both used the instrumented shader. Frame intervals cannot establish GPU headroom. No idle redraws during three one-second checks. |

**Verification.** Data checks, the production build, separate trial type-check and export passed. The first Playwright run passed 19 of 20 tests. The walk toward the abutment timed out on SwiftShader with two workers. The unchanged test passed alone on SwiftShader and in hardware Chrome. The original column map, 35% and 65% Compare patches and automated mobile checks passed. The standalone HTML opened without networking and remained 5,609,548 bytes. The GLBs, KMZ and export credits passed their checks. No trial assets entered `dist/`.

### Repeat the bay study

Use a fresh label. This build writes only to the ignored review folder. Baking needs floating-point render targets, linear float filtering and a maximum texture size of at least 7,488. The normal viewer has no new requirements.

```sh
npx vite build --config scripts/probe.config.mjs
node scripts/visual-review.mjs bay-review probes
```

For the same WSL hardware route, build as above, then serve with `npx vite preview --config scripts/probe.config.mjs --host 127.0.0.1 --port 5192 --strictPort`. In a second WSL terminal run the following commands.

```sh
export REVIEW_CHANNEL=chrome REVIEW_PORT=5192
export WSLENV="REVIEW_CHANNEL:REVIEW_PORT:${WSLENV}"
node.exe scripts/visual-review.mjs bay-review probes
```

### Phase 1 completion

**2026-12-16 on `ebabd47`.** Keep the [Three.js shaft map](SOURCE_DATA.md#daylight-reference-and-column-lightmap). The [baker](scripts/prepare-shafts.ts) samples 148 faces at 6 × 24 positions each, in batches of 56, 56 and 36 faces after the two extra daylight passes. This keeps the largest batch at 8,064 positions. Both GPU runs produced identical PNG hashes for the new shafts and the existing Phase 4 field. On the GTX 1060 the three grid passes took 9.86 s together and face capture with readback and encoding took 8.10 s, then 8.07 s on repeat. The 45,958-byte shaft PNG takes 225 KiB decoded without mips, up from 100 KiB. No additional viewer target or web request.

In `visual-review/completion/`, compare `old` and `final` at Proposed Opening, Existing North row (`side`) and Bridge in Compare (`split`). Camera, lens and exposure match. In Opening the fallback loses the dark seat and foot. The first replacement (`new`) made the upper faces too dark. A gentler curve lifts the near shaft patch at (1240, 336), 40 × 124 px, from 51.5 to 57.0 mean RGB levels, versus 63.4 with Cycles and 80.8 with vertex shading. The road patch at (590, 497) stayed at 47.5. The new faces are still darker toward the caps. The [receiver](src/bounce.ts) starts decoding with the aerial and shades contacts without a second shader when the volume arrives. In the matched EB openings the map was bound on the first draw and the settled program count went from 54 to 53. No trial module loads at runtime.

Use the [daylight bake command](#repeat-the-daylight-study) to generate both outputs. After review, run `node scripts/accept-daylight.mjs visual-review/LABEL shafts` separately from volume acceptance. Rebuild and run the daylight tests. The old map, manifest, Python renderer, baker and Blender-only capture helpers have been removed. Earlier evidence sections describe their original revisions.

## Phase 2 evidence

**Decision on 2026-12-15 · Keep the combined treatment for the southbound crossing.** Open `visual-review/realism-crossing/index.html` locally. Switch among Procedural, Sky only, Pavement only and Combined at Channel in both layouts, Crosswalk and WB stop Compare. Walk to island pairs 33 half-second samples from 0 to 16 s. All 16 credited PNGs and 66 walk frames loaded offline. [The runner](scripts/crossing-review.mjs) verifies matching poses and lenses, the column atlas and ACES exposure 0.98. Its `shots.json` records the three Channel starts. The baseline folder is unchanged.

| Check | Desktop result at 1480 × 860, scale 1 |
| --- | --- |
| Procedural | An undecodable sky plus a missing relief image left the generated materials intact even with the scanned colour available. Channel matched Phase 0 exactly above the credits. Crosswalk and Compare differed by at most one 8-bit channel level. |
| Sky only | Smaller cloud forms brighten toward the sun above the Channel mast. At WB stop blue sky opens beyond the signals. The first 208 kB lossy sky showed blocks in the gradients. Keep the 2.06 MB lossless encoding. Steel uses the same panorama. The lower 185 rows of all four views matched Procedural exactly. |
| Pavement only | At Channel the bars stay crisp against the more varied aggregate. Mean brightness in the road patch at (1020, 600), 200 × 80 px, changed from 143 to 137 and the standard deviation rose from 9.9 to 12.7. In the bar at (684, 564), 120 × 15 px, the mean changed from 224 to 222. Values are 8-bit pixel RGB averages. The scan keeps the original grooves and joints. |
| Combined and walking | The shaded curb feet, thin lip highlight and grit beside the shared edge read best near 4 s. The apparent contact at 12 s came from the existing geometry and lighting. [Phase 7](#phase-7-evidence) found and corrected an inactive plate shader. No obvious tile boundary appeared along the walk. The pole footing near 8 s still looks plain, white paint sheen is subtle and the empty buildings and approach remain conspicuous. Revisit contacts with the Phase 4 occlusion trial. |

**Scope.** [The crossing module](src/crossing.ts) requests the [three local derivatives](SOURCE_DATA.md#crossing-textures) once on first street use. Both layouts switch together after decoding. The [sky](src/crossing-sky.glsl) follows the daylight sun in all perspective views and feeds the existing filtered reflections. The [material shader](src/crossing-concrete.glsl) fades around the island and with viewing distance. The additional plate shading uses the existing instances. Low sun and night retain their original skies. No plan data, geometry, illumination intensities, shadow settings or column inputs changed. See [assumptions](ASSUMPTIONS.md#crossing-materials). The optional Phase 1 probe build uses the procedural path.

**Cost.** The same i7-9700K, GTX 1060 6GB, ANGLE D3D11 and Windows Chrome 159.0.8154.59 as Phase 0. Median Overview controls took 1,533 ms, with the initial column and reflection frame at 1,537 ms. Median initial transfer was 673,925 bytes before the final tab icon and keyboard setup changes. The detail pack adds 5,335,174 bytes on first street use and an estimated 26.67 MiB of RGBA8 textures including surface mipmaps. The first view keeps the previous 52.23 MiB estimate. The trial adds no render targets. CPU copies and driver allocations are excluded.

| Three fresh Channel contexts | First | Second | Third |
| --- | ---: | ---: | ---: |
| Controls enabled | 3,379 ms | 1,491 ms | 1,632 ms |
| Combined frame submitted with filtered reflections and column map | 4,489 ms | 1,792 ms | 1,949 ms |

First-use loading, shader compilation and filtering together can leave the generated view visible for another 1.11 s. The two subsequent differences were 301 and 317 ms. These are submission timings on loopback. Test slower hosts before expanding the pack. The 10 s pan, divider, walk and demo runs each counted 601 displayed frames with a 16.7 ms median. Their p95 intervals were 17.8, 17.4, 17.8 and 17.7 ms respectively. All four stopped drawing at idle. These figures do not measure GPU headroom.

**Verification.** The data checks, PDF vector audit, production build and export passed. All 21 Playwright checks passed in hardware Chrome, including the automated mobile checks and both Compare divider positions. The local server stopped after 19 passes. The two remaining tests passed after restarting it. The crossing fallback also passed in SwiftShader. The standalone HTML opened without networking at 5,610,105 bytes. Both GLBs and KMZ passed the export checks. The web credits identify both assets and the standalone bundle excludes the shaders and texture data. A separate build with the entire texture directory absent opened Channel in Compare and handled both divider positions. All eight hashes of the accepted column map and its inputs still match. Hardware Chrome requested a missing favicon, so the page declares an empty local icon. Keyboard handlers now attach in the same React commit that enables controls to avoid missing the first movement key while detail loads.

### Repeat the crossing study

Build and export as above. The preparation step is optional. Run the following commands with the same fresh label. Use the [Windows Chrome setup](#repeat-on-this-gpu) with `node.exe` for hardware timings. The review uses the production build, intercepting individual texture requests for the single-treatment comparisons. The interactive page and frames stay in the ignored review folder.

```sh
node scripts/visual-review.mjs crossing-review bench
node scripts/visual-review.mjs crossing-review crossing
```

## Phase 3 evidence

**Decision on 2026-12-15 · Keep the first western approach treatment.** With traffic off at Pole A, short shrubs and two parking areas now separate the grass from the storefronts. The utility run passes in front of taller trees and the road recedes into a lighter layer of crowns. WB stop still shows a broad, evenly coloured strip beyond the median. The [northbound street photo](data/reference/28581715364843976_photo.jpg) has more overlap between utilities, vegetation and the roadside. It is a different junction and viewing direction.

Open `visual-review/realism-approach/index.html` locally. The page switches among four sets of seven credited PNGs. The folders `approach-original`, `approach-trees`, `approach-lots` and `realism-approach` sit beside one another in the ignored review directory. Their `shots.json` records match exactly, including lens, position, rotation, exposure and column map state. All 28 frames, 33 walk samples and 13 WB pan samples loaded offline. The two lot poses use the Pole A caption and custom eye positions in metres.

| View or trial | Observation and decision |
| --- | --- |
| Before and first tree trial | The original generated crowns looked nearly circular. The first branch cards left conspicuous gaps, strong green highlights and too many exposed trunks. Keep the second layer of low growth and varied branch angles. The west skyline sits beyond the last unmarked approach section. |
| Pole A and WB stop Compare | The long south wall and green-trimmed north entrance are distinguishable behind the signal heads. The far tree line is visible under both skies. At the edge of the pan, some older round cutouts and blue window bands still appear. |
| Close lot views | The first grass tufts looked pale and a hedge crossed an entrance. Lower, lit blades and a shorter planting bed help. Clumps are still conspicuous. The raised trim and door hardware read better than the earlier stripe of windows. Canopies need more shade below them. The aerial transition beside the north lot remains soft. |
| Crosswalk, walk and Overview | The brick-coloured shell becomes visible toward the end of the walk. Glass looks almost black on its shaded side. The crossing stays legible. Overview retains the aerial and measured trees and hides the additional parking areas, skyline and planting. |

**Implementation.** [Branch preparation](scripts/prepare-foliage.mjs) uses the RGBA maps from [two CC0 assets](SOURCE_DATA.md#roadside-foliage). Their glTF geometry buffers alone were listed at about 95 and 949 MB, so only the leafy stem and pine twig became local texture inputs. [Instanced branches](src/foliage.ts) use a common atlas, outward canopy normals and coverage from alpha. Distant trees use fewer sprays. [Western ground shading](src/roadsideLots.ts) projects the tree and building envelopes and lot lights into one shared texture when the sun changes. It covers the verge and lots beyond the main shadow cameras and excludes plan pavement. See [assumptions](ASSUMPTIONS.md#roadside-detail). No signals, plan geometry, OSM rings, USGS measurements, collision inputs or bridge lighting files changed.

**Desktop cost.** Windows Chrome 159.0.8154.59 on the i7-9700K and GTX 1060 6GB, ANGLE D3D11, 1480 × 860 at scale 1, labels off. Vite preview transferred 677,518 bytes on the initial Overview. Median time to controls over three fresh contexts was 1,619 ms, with the first column and reflection frame at 1,670 ms. A separate uncompressed HTTP server transferred 1,654,321 bytes. Use the Vite run in `metrics.json` for comparison with earlier phases.

| Fresh WB stop contexts | First | Second | Third |
| --- | ---: | ---: | ---: |
| Controls enabled | 2,846 ms | 1,639 ms | 1,545 ms |
| Detail frame submitted with both packs, reflections and column map | 4,256 ms | 2,079 ms | 1,942 ms |

The first WB stop took another 1.41 s after controls were enabled. Later contexts needed about 0.4 s. Over 10 s each, the pan, divider, walk and demo recorded 601, 600, 601 and 601 displayed frames. All four had a 16.7 ms median. Their p95 intervals were 17.6, 16.9, 17.7 and 17.7 ms. No idle redraws. These intervals include display pacing and cannot establish GPU headroom.

The extra branch download is 216,804 bytes, bringing all first-street textures to 5,551,978 bytes. At RGBA8 with mipmaps, budget 2.67 MiB for the atlas and 10.67 MiB for the generated projection mask beyond Phase 2. The initial estimate remains 52.23 MiB. No new render targets. Estimates exclude the canvas backing store, mesh buffers, CPU copies and driver allocations.

**Verification.** The data checks, PDF vector audit, production build and export passed. Reviewed sheets 26, 38 and 40 against the west crossing. The two-worker SwiftShader run timed out on aerial and tree registration. Stopped that run and repeated those tests and the foliage fallback with one worker. All three passed. Hardware Chrome passed 17 checks before the local server stopped and the last five passed after restart. Coverage includes both mobile checks, the 35% and 65% Compare patch, the 80 visible tree dimensions, the accepted column lighting and the shared atlas. A separate production build without `data/foliage/` retained the generated trees, scanned crossing and column map at both divider positions. Offline HTML opened with networking disabled at 5,611,903 bytes. Both GLBs, KMZ and export credits were checked.

### Repeat the approach study

Build and export as in [the desktop procedure](#how-to-judge-a-change). Use one fresh label across the following commands. The [hardware setup](#repeat-on-this-gpu) uses `node.exe` with Vite serving the build. The script recreates the current frames, pose records, motion samples and measurements. The four-way page and earlier trials are local review aids.

```sh
node scripts/visual-review.mjs approach-review approach
node scripts/visual-review.mjs approach-review motion
node scripts/visual-review.mjs approach-review bench
```

### Phase 3 completion

**2026-12-16 on `ebabd47`.** Keep the new western treatment in the optional foliage pack. Compare `visual-review/completion/lot2-north.png` and `lot2-south.png` with the Phase 3 pilot’s north and south lot views. Both camera records match exactly. The low returns and contacts define the edge of the north parking pad. Shorter blades distributed across the verge break up the previously isolated clumps. The [storefront shader](src/storefronts.ts) projects the five canopy rectangles onto the façades. A first trial made the glass too uniformly pale. The retained strip shows different amounts of tree and sky as the eye moves. At (330, 420) in the south view the lower pane went from 10 to 41 mean RGB levels. At (790, 373) in the north view the patch below the canopy went from 119 to 54. Both are 16 × 12 px. The reflections approximate the surroundings. There are no modeled interiors.

In `lot2-wb.png` at WB stop, eight nearer crowns and extended shadowing overlap the parking lights, wires and the distant trees. The [local photograph](data/reference/28581715364843976_photo.jpg) shows a different junction with more utility detail and traffic. The road still opens into haze, with restrained wheel wear on the illustrative extension. No new lane markings. Checked the western limits against sheets 26, 38 and 40. The 18 building rings, 80 measured tree envelopes and engineering data are unchanged. See [assumptions](ASSUMPTIONS.md#roadside-detail).

**Software cost.** Playwright Chromium 160.0.8195.19, ANGLE Vulkan SwiftShader in WSL, 1480 × 860, scale 1. At WB stop, draw calls remained at 75. Simplifying small branches in the additional stands and reducing blades per instance brought triangles from 742,614 to 676,704. The reflection strip adds about 0.67 MiB with mips, with no network request or extra render target. In `visual-review/completion/software.mjs`, two warmup draws precede ten small camera turns with a synchronous pixel read after each. Median time rose from 914.5 ms to 957.5 ms, about 5%. These short samples include CPU load and synchronization. Software playback is too slow for a smooth walkthrough. Keep this treatment local to the west approach.

### Combined release checks for Phases 1 and 3

**Hardware.** See `visual-review/completion/metrics.json` for Chrome 159.0.8154.59, ANGLE D3D11, GTX 1060 6GB and i7-9700K at 1480 × 860. Vite transferred 715,180 bytes on Overview. Median time over three new contexts was 1.50 s to controls and 1.55 s to the lit frame. WB stop took 1.63 s to controls and 2.19 s to full detail. The first WB load took 4.93 s. Early shaft decoding avoids a second material switch but does not eliminate initial pack decoding, filtering or compilation elsewhere. Optional web textures still total 5,636,464 bytes.

The 10 s WB pan, divider, island walk, WB demo and Opening demo recorded p95 intervals of 18.2, 17.8, 17.8, 18.2, 18.2 ms respectively, with 601 intervals per run. All five idle checks passed. Display cadence does not measure GPU headroom.

**Verification.** Data checks, PDF audit, production build, capture type-check and export passed. Hardware Chrome passed 23 tests in one run. The walk test lost its page context and passed unchanged on retry. The three focused SwiftShader checks passed, covering Compare at 35% and 65%, chart UVs, padding and lighting modes, lot boundaries and missing foliage. A separate build without any optional packs kept the shaft map and procedural trees at both divider positions. Editing the chart code, sun input or PNG independently disabled the shaft map in a temporary copy. The 5,653,075-byte standalone viewer opened with networking disabled. Both GLBs, KMZ and updated credits passed inspection.

## Phase 4 evidence

**Decision on 2026-12-15 · Keep the bridge daylight volume in the web viewer.** Open `visual-review/realism-daylight/index.html` locally. Switch between Before and 2 extra at Opening, Bridge, North row, Eastbound stop, Existing and Compare. Westbound traffic adds a sky-only reflection comparison at the same two-bounce setting. All 45 credited frames loaded offline. [The review](scripts/daylight-review.mjs) holds the HDR sky, terrain, foliage, ACES exposure 0.98, lens, pose, shaft map and vehicle positions fixed. Before gives the PNG loader an empty response. The three common poses also match [Phase 0](#phase-0-evidence) exactly in `shots.json`. The earlier sky and lots differ.

| Desktop comparison | Finding |
| --- | --- |
| Opening | The road brightens toward the sun line. The same 60 × 30 px patches used in Phase 1 at (590, 660) and (590, 497) went from mean RGB levels 23.6 and 39.3 to 31.5 and 47.5. These are 8-bit screenshot values. The final lift includes a shadow curve on the pavement. |
| Bridge, North row and Compare | Both carriageways show the lower beam faces against darker webs. The warm and cool split at the median in Phase 1 is gone. The first wider trial made the shaft feet appear to float. Square contact shading and a warmer response to the existing face map help. Restricting the strongest contact to horizontal surfaces removed a black smear on the cap sides. The bank still turns cool toward the abutment. |
| Extra bounces | At Bridge the mean absolute RGB difference from the two-bounce frame above the credits was 3.90 levels with zero extra passes and 0.63 with one. The first extra pass helps most. Keep two for the small lift in shade at the same playback cost. |
| Westbound demo, 28.5–31.5 s | The red SUV moves through shade and brightens at the exit. At 28.5 s the rear window patch at (885, 438), 160 × 72 px, averaged RGB (16, 28, 41) with sky reflection and (5, 11, 19) with the projected deck. The side glass stays bright at grazing angles. The reflection lacks distinct girders. Compare a local capture before extending the technique. |

**Lighting.** The [shared capture scene](scripts/probe-capture.ts) and [baker](scripts/prepare-daylight.ts) sample 8,064 positions with the [local HDR sky](SOURCE_DATA.md#crossing-textures) and fixed structural geometry. [The shader](src/daylight.glsl) uses the resulting six directional samples per position on concrete, paint, beams, steel and demo actors. A reflected ray into the approximate soffit reuses this lighting on glossy materials. This avoids an extra camera pass. The [148 face charts for 37 shafts](src/bounce.ts) still supply the face-specific light. The legacy bake, all eight hashes and plan geometry remain intact. See [assumptions](ASSUMPTIONS.md#bridge-daylight-volume).

**Cost.** The three offline captures, readbacks and PNG encodes took 3.66, 3.41 and 3.37 s. Repeat bakes produced identical SHA-256 for the two-bounce PNG on this GPU. The [optional volume](SOURCE_DATA.md#bridge-daylight-volume) adds 84,486 bytes at first street use, bringing street assets to 5,636,464 bytes. The 56 × 48 × 18 RGBA8 texture takes 189 KiB and the 64² RG32F column lookup takes 32 KiB. No new viewer render targets. These estimates exclude CPU copies and driver allocations.

**Desktop timing.** Windows Chrome 159.0.8154.59, ANGLE D3D11, GTX 1060 6GB and i7-9700K at 1480 × 860, scale 1. Vite served 679,953 bytes on Overview. Three fresh contexts reached controls in a median 1,640 ms and the initial lit frame in 1,680 ms. WB stop reached controls in 2,673 / 1,536 / 1,554 ms and submitted full detail in 4,441 / 1,985 / 2,000 ms. The first gap grew from 1.41 s in Phase 3 to 1.77 s. The median full-detail time is similar to Phase 3. Measure first-use compilation separately before adding another pass.

| Live 10 s sample | Displayed intervals | Median | p95 |
| --- | ---: | ---: | ---: |
| WB pan | 601 | 16.7 ms | 17.8 ms |
| Compare divider | 601 | 16.7 ms | 16.8 ms |
| Walk from Channel | 601 | 16.6 ms | 18.0 ms |
| WB demo | 601 | 16.7 ms | 18.1 ms |
| Demo at Opening, approximately 25–35 s | 600 | 16.7 ms | 18.3 ms |

All five idle checks passed. Display cadence cannot establish GPU headroom. See `metrics.json` for the individual runs.

**Verification.** Data and PDF audits, type checks, production build and export passed. Hardware Chrome passed all 23 Playwright tests, including the mobile checks and Compare at 35% and 65%. The new fallback test initially blocked the Vite URL module along with the PNG. After restricting interception to the image, it passed on SwiftShader and hardware Chrome. An independent build without `data/daylight/` kept the original shaft map, decals and crossing in Compare at both divider positions. The offline HTML opened without networking at 5,612,058 bytes. Both GLBs and the KMZ passed export checks.

### Repeat the daylight study

Use the same fresh label for all three tasks. Keep the checked-in daylight pack installed for the web comparison. The separate capture build needs the local HDR sky, float render targets, linear float filtering and at least 8,064 rows in a texture. The viewer only needs WebGL 2. For [hardware Chrome](#repeat-on-this-gpu), serve the probe build with the Phase 1 preview config for `bake`, then serve the regular production build for `daylight` and `bench`.

```sh
npx vite build --config scripts/probe.config.mjs
node scripts/visual-review.mjs daylight-review bake
npm run build
npm run export
node scripts/visual-review.mjs daylight-review daylight
node scripts/visual-review.mjs daylight-review bench
```

The [runner](scripts/visual-review.mjs) saves the three trial PNGs, hashes and timings in the ignored review folder. Only after reviewing a replacement, run `node scripts/accept-daylight.mjs visual-review/daylight-review 2` to copy the selected pass and update its manifest. Rebuild and recheck the viewer. An input change disables the volume at build time. Accept the [shaft map](#phase-1-completion) separately.

### Street shadows and display trials

**Decision on 2026-12-16 · Keep the near shadows, projected girder shading and street details.** Open `visual-review/realism-pipeline/index.html` locally. The [review](scripts/pipeline-review.mjs) matches eye, rotation, lens, exposure and actor positions across 35 views and times. Before is `1a3ec2a`. Viewer is the direct path. All 125 credited PNGs loaded offline.

**Shadows.** The [near shadow map](src/streetShadows.ts) replaces direct sun visibility on the ground within 14 m of the eye and fades to the existing wide map by 21 m. Each layout caches a 48 m square at 2,048², about 2.34 cm per sample. The sun camera advances in 3 m increments along its image axes, keeping its texels fixed on the ground. The demo projects nearby vehicles and walkers separately at 1,024². The filters combine visibility before shading so the deck shadow cannot blacken twice.

At Channel the mast and sign retain their silhouettes across the curb. At 8 s the pedestrian post shadow reaches its base. At 41 s in Crosswalk the walker casts a directional shadow across the white stripe. Ten eastbound samples span X −62 to +73 m. A separate 83-position check moved the map 48 times in whole 128-texel increments and reproduced the starting PNG after the scene settled. See `alignment.json`. The fixed filter approximates softness and distant edges still use the wider map.

**Bridge and hardware.** [Trim batches](src/streetDetails.ts) follow all 85 girder seats, the existing and proposed cabinet anchors, and each arm-mounted head and clamp. The first cabinet pass left the battery looking unsupported. A pair of returns and contact shading tie it to the box and slab. The side view bank at (455, 348), 160 × 57 px, changed from mean RGB (44, 47, 48) to (42, 41, 37). This is a warmer visual adjustment. The banks still lack dedicated lighting samples. Checked sheets 23–28 and the long mast schedule on 67. See [assumptions](ASSUMPTIONS.md#street-shadows-and-equipment-detail) for the limits of these details.

**Separate trials.** The [study build](scripts/street-study.ts) uses the same web materials. Screen effects render a complete condition before applying the divider scissor. The normal build omits the trial code and targets.

| Comparison | Result and decision |
| --- | --- |
| Two local reflection captures | Captured shared road, bridge and sky at X −14 and −39 m, height 1.45 m, Z −5 m using 128² cube faces. At 28.5 s the earlier rear window crop averaged RGB (2, 5, 11) with the cubes and (5, 11, 19) with the projected girders. The captures muted the moving pattern. Keep the reflected hit on the approximate soffit, filtered with the modeled girder pitch and surface roughness. Side glass at grazing angles can still appear too bright. |
| Linear HDR and display | The 4× multisampled RGBA16F target applied ACES once in the display pass and used alpha to bypass the fit on opaque unlit artwork. Channel changed by 0.78 of 255 levels on average, mostly along edges. The separate highlight curve changed that result by another 0.32 levels and dulled bright cloud detail. Keep the existing conversion and sharper fine edges. |
| GTAO over linear HDR | Full-resolution depth reconstruction, 0.38 m radius, 16 samples, Poisson denoising and 44% blend. Only 1.36% of the 8 s walk image changed by more than four levels averaged across RGB. At Bridge, 90 pixels outside the moving divider region changed by more than one level between 35% and 65%. Direct output was identical there. Keep analytic contacts and the scanned base finish. |

On the Phase 4 desktop, the 10 s WB pan and divider p95 intervals were 17.9 / 18.1 ms for direct, 18.0 / 18.4 ms for linear HDR and 18.0 / 18.2 ms with GTAO (`effects.json`, before final trim adjustments). All three were display limited. At 1480 × 735 drawing pixels the resolved and multisampled colour and depth surfaces budget about 62 MiB, plus 17 MiB for the two GTAO buffers. The retained near maps budget 20 MiB per used layout and 5 MiB for demo depth including R8 attachments and 32-bit depth. These estimates exclude driver overhead. The web viewer reuses existing assets and credits.

**Production timing.** On the same GTX 1060, i7-9700K and Chrome 159 at 1480 × 860, Overview transferred 682,908 bytes. Three new contexts reached controls in a median 1.52 s and submitted the lit frame in 1.56 s. Each 10 s sample had 599–601 displayed intervals at 16.6–16.7 ms median. All five idle checks passed. See `metrics.json`.

| p95 interval | WB pan | Divider | Island walk | WB demo | Opening demo |
| --- | ---: | ---: | ---: | ---: | ---: |
| Earlier daylight | 17.8 ms | 16.8 ms | 18.0 ms | 18.1 ms | 18.3 ms |
| Completed pipeline | 17.7 ms | 17.5 ms | 17.3 ms | 17.4 ms | 17.7 ms |

WB stop took a median 1.97 s to controls and 2.58 s to full detail, up from 1.55 and 2.00 s. To check that increase I alternated the saved and current builds in eight fresh contexts on the same browser. Medians were 1.63 / 2.07 s before and 1.53 / 2.01 s after. See `first.json` for the two ports, 5196 before and 5194 after, and the three times in ms for controls, first aggregate frame and full detail. The median slowdown did not repeat. First use is still variable. The slowest production WB opening took 5.16 s to submit full detail.

**Verification.** The data and PDF audits, type checks, build, export and all 24 hardware Chrome tests passed. An initial Compare test caught different stages of the asynchronous load. Delaying the field reproduced it. The test now waits for the street materials before checking the same 160 × 60 pixels at 35% and 65%. A separate build without the sky, crossing, foliage or daylight packs retained the near shadows and shaft map on both sides. Channel Save PNG matched the displayed 1480 × 735 image exactly above the credits in both builds. The standalone file opened with networking disabled at 5,612,120 bytes. Both GLBs kept identical geometry and images with new names for the concrete and painted batches. The KMZ checks passed.

**Reproduce.** Use the regular build and export for `bench`. Optionally run `node scripts/visual-review.mjs LABEL pipeline --before` against the earlier production build first. Reuse the label with the study build. Hardware Chrome can use the [local preview setup](#repeat-on-this-gpu) on each build. The optional `--frames-only` flag repeats the images without replacing trial timings.

```sh
npm run build
npm run export
node scripts/visual-review.mjs LABEL bench
npx vite build --base=./ --mode study --outDir visual-review/study
REVIEW_BUILD=visual-review/study node scripts/visual-review.mjs LABEL pipeline
```

## Phase 5 evidence

**Decision on 2026-12-16 · Keep the five close models in the web demo.** In the ignored `visual-review/actors/` folder, compare `36.png`, `41.png`, `28.5.png` and `31.5.png` with `cross36-direct`, `cross41-direct`, `car28.5-direct` and `car31.5-direct` from `visual-review/realism-pipeline/`. The 41 and 28.5 s views are from the initial two-model trial. The other two show the full fleet. The camera, sun and route stations stayed fixed.

**Crosswalk.** At 36 s the shirt and hair catch the light at the shoulder. The square pocket in `pilot36.png` was particularly apparent at this distance. The retained [backpack](src/backpack.ts) uses the same fabric with a padded shape, handle, straps and zipper. At 41 s the shoe meets the white paint and the shadow extends down the stripe. The [traffic depth pass](src/streetShadows.ts) shares the animated skeleton. Sampling the closest pass every 0.25 s from 34 to 35 s gave a minimum horizontal eye-to-root distance of 0.79 m. The hair silhouette and hands still look stylized.

**Opening.** The new SUV shows mirrors, seats, wiper, lamps and exhausts through the shade. The side glass catches the sky toward the exit. At the original Opening pose, seven half-second samples from 28.5 to 31.5 s followed the SUV from X −12.25 to −34.84 m. A 16 × 8 px patch projected near the rear glass rose from 18 to 64 mean RGB levels (`inspection.log`). The patch includes different parts of the cabin as the viewing angle changes. It measures the combined appearance. The clear coat and base paint use the same approximate deck hit. No new reflection camera or depth target. The cabin is unoccupied and the glass omits nearby traffic reflections.

**Geometry and timing.** The [models and credits](SOURCE_DATA.md#close-traffic-and-walkers) are independent of all engineering inputs. Compared the existing example paths with the bar outlines on sheets 40 and 41. The two walking tracks intersect five and eight crossing bars respectively. The westbound path crosses drawings 127 and 125. Even the 5.718 m pickup fits the 6.2 m queue spacing. The [motion tests](tests/motion.spec.ts) sample all twelve wheel rims and tread bottoms over a quarter turn, including the mirrored sides. Contact stayed within 2 mm of the road plane. At 1,001 positions per walker at least one skinned sole was within 0.5 mm of that plane, with planted ankle drift below 0.1 mm per sample. The 6 mm walk and 12 mm paint overlays can cover a small part of a shoe. See [assumptions](ASSUMPTIONS.md#traffic-detail). The through indications and walking interval keep the 52 s example. H/R left arrows remain red. As before, the walkers return to their starts at the loop boundary.

**Delivery.** Initial Overview transfer was about 722 kB. The lazy [loader](src/trafficDetail.ts) and local decoder add about 76 kB of JavaScript before gzip. Each type loads once within 68 m during the demo and displays within 54 m. The five self-contained text glTF files total 8,535,897 bytes on disk. Their embedded maps budget 61.33 MiB decoded at RGBA8 with mips, excluding buffers, driver allocations and CPU copies. Distant traffic, missing types and the 5,658,234-byte standalone viewer use generated models. The swap can be visible at the distance threshold and while loading.

**First use and repeat.** Run `node scripts/visual-review.mjs LABEL traffic` after building, or use the [hardware setup](#repeat-on-this-gpu). This timing task takes no screenshots. Starting Traffic demo resets the URL pose, so the runner now reapplies Opening after starting the clock and records the eye. Earlier Opening benchmarks may have measured EB stop. The matched inspection frames set the camera after starting the example.

On Chrome 159.0.8154.59, GTX 1060 6GB via ANGLE D3D11, i7-9700K, 1480 × 860 at scale 1, the initial WB trial had a 1,687 ms maximum frame interval despite an 18.3 ms p95. The retained [viewer](src/viewer.ts) keeps rendering the generated model during asynchronous shader compilation. First use still has a noticeable hitch. These are separate runs, with possible browser and driver caching. See `visual-review/actors/traffic.json` for the two 10 s samples per eye, with 16.7–16.8 ms medians.

| Eye | First frames | First p95 / maximum | Repeat frames | Repeat p95 / maximum |
| --- | ---: | ---: | ---: | ---: |
| WB stop | 565 | 18.4 / 330.3 ms | 601 | 18.0 / 19.2 ms |
| Opening, 25–35 s | 587 | 18.5 / 88.1 ms | 601 | 18.3 / 20.9 ms |

**Verification.** Data checks, the PDF vector audit, production build and export passed. The standalone demo started and stopped with networking disabled. Both GLBs and the KMZ passed their export checks. A separate build without `data/traffic/` drew all three generated vehicle types and both walkers, requested no glTF and stopped cleanly. Regenerating all five files reproduced their hashes.

Hardware Chrome passed 29 of 30 tests on the first run. The missing-relief test intercepted only the development URL. Updated the relief and foliage checks to recognize production fingerprints and wait for street detail. Both passed on rerun. The new failed-model test also passed on SwiftShader in development. It verifies one request across two starts, the generated sedan fallback, continued detail on other actors and static restoration.

## Phase 6 evidence

**Presentation study on `48f86be` · 2026-12-16.** Use **Tools → Low sun** or **Night**. In an Existing, Proposed or Compare street view, enable **Damp pavement** separately. Selecting the active light again restores dry daylight. Shared links preserve the choice with `damp=1`. The web viewer labels the preset on screen and in Save PNG. Photo, overhead and Changes views omit the damp pass.

The ignored `visual-review/presentation6/` folder holds the desktop pairs. The traffic clock was held at 28.5 s at Opening and 41 s at Crosswalk, using the Phase 5 eyes, lenses and paths. The custom Opening frames inherit Crosswalk in their caption. The filenames and logs identify the actual pose. See [assumptions](ASSUMPTIONS.md#presentation-lighting) for the light and surface models.

| Trial | Observation and decision |
| --- | --- |
| Low sun at Opening | Compare `before28.5l.png` with `dry28.5l.png`. The [11.4° sun](src/lighting.ts) reaches under the fascia, separates the column faces and catches the side glass. The SUV now casts a long shadow that meets the tyres. Lowering the sun exposed striping on the bank. Increased the grazing depth offset in the final build. Side glass still catches bright sky beneath the deck. |
| Night at Crosswalk and Pole A | Compare `before41n.png` with `dry41n.png`. The walker casts a short shadow across the stripe. [One lamp per layout](src/streetShadows.ts) reuses the close depth maps. In `drypole.png` the red arrow and two red circles remain distinct from the dark lenses. ONE WAY and SH 249 remain readable. Night reflections use the same sky as the camera. The SUV rear lamps looked dim in `dry28.5n.png`. The revised lenses in `wet28.5n.png` glow at running intensity and brighten further under braking. |
| Sun shafts alone | Compare `dry28.5l.png` with `shaft28.5l.png`. The [20-step ray march](src/presentation.glsl) adds a warm veil near the opening while the upper recesses stay dark. The 130 × 120 patch at (890, 230) gained about 9, 6 and 3 levels in RGB. The fixed dither can show grain on a dark beam. Keep the effect local to the low-sun bridge view. It uses the existing sun map with no extra render target. |
| Damp material and planar reflection | `rough28.5l.png` changes colour and roughness alone. In `wet28.5l.png` the reflected SUV and signal heads become visible. `wet41l.png` shows the walker's reflection meeting the shoes. The first reflection was too bright over paint. The [retained shader](src/damp.ts) varies moisture with surface grain, reduces direct glare and bounds reflected highlights. In the road patch at (290, 490), 370 × 230 px, 18,144 pixels exceeded 245 in all three channels in the initial reflected frame and 859 in `final28.5l.png`. Direct glare still obscures some distant paint. Keep the option off for normal review. |

**Cost and delivery.** The [new sky](SOURCE_DATA.md#presentation-sky) adds 2,185,176 bytes on first Low sun street use and 16 MiB decoded at RGBA8. Night reuses the existing cloud texture. The reflected camera clips below 20 mm, renders one full layout at a time and uses a mip chain to blur the reflection before the display transform. At 1480 × 735 drawing pixels its 740 × 368 RGBA16F target and 32-bit depth budget 3.81 MiB including colour mips. It caps at 960 × 540 and releases the target on leaving the effect. These estimates exclude browser copies, buffers and driver overhead.

**Daylight control.** A change to the shared lighting module invalidates both manifests. Repeated the [daylight bake](#repeat-the-daylight-study) and compared both PNGs byte for byte before accepting the new input hashes. The volume and 148 shaft charts are identical. Rebuilding both sky derivatives and the concrete pack also reproduced the checked-in files. Plan inputs, camera presets, paths, exposure values and the 52 s example stayed fixed.

**Motion.** Run `node scripts/visual-review.mjs LABEL lighting` after building, or use the [hardware Chrome setup](#repeat-on-this-gpu). This task takes no screenshots. See `lighting.json` for Windows Chrome 159.0.8154.59 via ANGLE D3D11 on the GTX 1060 6GB and i7-9700K at 1480 × 860, scale 1. Traffic was off. Each 10 s run recorded 600–601 displayed intervals with 16.6–16.7 ms medians. All six one-second idle checks passed. These display-limited timings exclude initial compilation and cannot establish GPU headroom.

| p95 displayed interval | Dry | Damp |
| --- | ---: | ---: |
| Opening pan, Low sun with shafts | 17.2 ms | 17.3 ms |
| WB stop divider, Low sun | 17.0 ms | 16.8 ms |
| WB stop divider, Night | 16.9 ms | 16.9 ms |

**Verification.** Data checks, the PDF vector audit, type checks, the production build, offline export and all 31 Chrome tests passed. The [Compare check](tests/preview.spec.ts) blocks the new sky, opens a shared low-sun link with damp pavement and verifies an unscissored reflection per condition. Two separate 64 × 24 px samples stayed fixed at 35% and 65%. Switching to Night kept the damp option. Returning to daylight released the reflection and restored the shaft bake. The [vehicle checks](tests/motion.spec.ts) cover running, braking and daylight lamp intensities on all three types.

After a final adjustment to keep shaft uniforms available when Three.js reuses a cached shader, repeated Low sun → Night → Low sun → daylight at Opening. A second production build omitted `data/presentation/` entirely. It made no sky request for Low sun and kept the generated sky. The full build requested Rocky Ridge once. An 80 × 40 pixel patch gave the same low-sun channel sum on both visits within each build. Both returned to the same daylight sum with the shaft map active. See `repeat.log`. The standalone HTML opened with networking disabled at 5,658,559 bytes. Both GLBs and the KMZ passed their checks.

## Phase 7 evidence

**Desktop extension on `f33b285` · 2026-12-16.** Compare the [east crossing](docs/images/northbound.jpg) with the [west crossing](docs/images/walk.jpg) and [Channel](docs/images/channel.jpg). The [pavement shader](src/crossing-concrete.glsl) now follows the eye through both junctions and the bridge opening. This removes the pilot’s fixed boundary. It keeps the shared curb mask and the 14–34 m fade, with gentle wear along the four example paths even with traffic off. [Changes, photo and overhead](src/crossing.ts) views omit the scan on pavement and plates. No new asset downloads.

**What changed at eye height.** The ignored `visual-review/phase7/` folder contains the following desktop checks, with labels off and traffic stopped unless noted. The gallery retains its original controls and labels. Measurements use the PNGs at 1480 × 860 and scale 1, with coordinates from the top left.

| Comparison | Finding |
| --- | --- |
| NB stop, SB stop, EB stop and WB stop | Compare `old-nb`, `old-sb`, `old-eb` with their `final-*` counterparts, then [WB Compare](docs/images/driver.jpg). Slab seams cross the mottling and faint wheel paths. The NB road patch at (510, 660), 160 × 79 px, changed from 128.3 to 122.6 mean 8-bit luma. Signal locations and stop-bar edges are fixed. |
| East crossing and median | In `old-nw.png` the bars lead toward repeated blue windows. In [the new view](docs/images/northbound.jpg) small trees and low shrubs interrupt the glass and service wall. The bank still has broad flat facets. For sheet 41 pad 18 use `?view=NB+walk&pose=76,1.65,-6,76.7,0,-4.14,1&labels=off`. Both `wet-nw.png` and `final-nw.png` are **dry daylight**. The first belongs to the earlier driver review batch. |
| Correction to Phase 2 | The plate and dome instances both have unit vertical scale. The old height check suppressed the contact effect on both, so the Phase 2 impression did not establish that the shader worked. The new test uses the plate’s unequal horizontal dimensions and preserves the existing shader hooks. The shadowed stud pattern now reads across the plate. At (645, 409), 160 × 80 px, luma standard deviation rose from 7.1 to 11.1. The [regression test](tests/preview.spec.ts) switches just the finish off and on at the same eye and samples the pad and surrounding concrete separately. |
| Roadside depth | The four eastern [frontages](src/context.ts) reuse the trim and canopy construction. Both sides use one [glass reflection strip](src/storefronts.ts) and one [ground projection](src/roadsideLots.ts). `next-nb.png` exposed a flat green mass from a trial replacement skyline. Removed the nearby cutouts along the three newly planted approaches and kept instanced branches. Compare `final-nb.png`. The local street photo still has more utility detail and denser roadside activity. |
| Damp Low sun | Compare `wet-*` against `damp-*` for all four driver directions. The worst glare was at [WB stop](docs/images/sunset.jpg). Rolling off the direct specular peak before the reflection reduced pixels above 245 in all channels from 148 to zero in the 220 × 130 road patch at (400, 615). The guide dashes there are still low contrast. Dry daylight remains the review default. |
| Free movement | Walking east from (48, 1.6764, −11) m in Night Compare gave 268 samples per layout. The nearest lamp switched near X 62 m in Existing and 55 m in Proposed. Both shadow weights fell below 0.005 across the switch. This softens the jump but leaves the midpoint without a mapped shadow. See `transition.json` and [assumptions](ASSUMPTIONS.md#presentation-lighting). Walking west from Opening in Low sun produced 59 intermediate shaft strengths between full and zero. |

**Placement and isolation.** Compared the sheet 40 and 41 curb, ramp and plate overlays with the crossing views. The PDF audit covers both signal layouts and selected surface vectors. Checked the eastern foliage instance transforms in plan feet against the shared grass polygons and building rings. All 3,200 added grass origins fell on turf. No new trunk fell inside a building, and sampling 48 points around each new crown found no overlapping footprint or intrusion onto the review pavement. Added planting stays in the street backdrop. The 80 measured trees, 18 footprints, signal anchors, paths, camera data and engineering layers are unchanged. The [additional wear and surroundings](ASSUMPTIONS.md#roadside-detail) are illustrative.

**Hardware and motion.** Use a hardware-accelerated WebGL 2 browser. Floating-point colour buffers enable filtered sky lighting and the half-float reflection target. Without them the viewer skips the filtered sky and uses an 8-bit damp target. The measured desktop was Chrome 159.0.8154.59 on Windows, ANGLE Direct3D 11, GeForce GTX 1060 6GB and Core i7-9700K. This is a tested configuration. No minimum GPU or other browser frame rate has been established. The earlier [software check](#phase-3-completion) was too slow for smooth walking.

Fresh contexts on the same browser and Vite loopback, before and after, are in `visual-review/phase7-before/metrics.json` and `visual-review/phase7/metrics.json`. The three-open medians to controls and lit frame at Overview went from 1.53 / 1.59 s to 1.59 / 1.65 s. WB stop controls and full detail went from 1.44 / 1.99 s to 1.60 / 2.18 s. The first WB detail submission took 5.17 s. These browser timings include startup and compilation. They do not measure slow-network delivery.

| Ten seconds each | WB pan | WB divider | Island walk | WB traffic | Opening traffic |
| --- | ---: | ---: | ---: | ---: | ---: |
| Before p95, ms | 17.1 | 16.8 | 17.2 | 17.2 | 17.3 |
| After p95, ms | 17.6 | 17.1 | 18.1 | 18.9 | 18.7 |
| After median, ms | 16.7 | 16.7 | 16.7 | 16.8 | 16.8 |
| After displayed intervals | 601 | 601 | 600 | 563 | 583 |
| After maximum, ms | 19.3 | 18.6 | 20.2 | 303.7 | 123.0 |

All five one-second idle checks passed. The display-paced p95 values met the trial targets and increased less than 15%. They do not measure GPU headroom. First-use demo stalls remain visible. The WB maximum rose from 262 to 304 ms and Opening from 79 to 123 ms. A [separate traffic run](scripts/visual-review.mjs) in `traffic.json` recorded first-play peaks of 317 and 89 ms. Immediate replays peaked at 20 and 23 ms, with p95 of 18.4 and 18.2 ms. The stalls concentrate on first use. These timings alone cannot separate model decoding, shader compilation and texture uploads.

**Local delivery.** Initial Overview transfer was 726,548 bytes, up from 725,158. The 21,094,985-byte static viewer includes 5,636,464 bytes of optional street textures, 2,185,176 of Low sun sky, 8,535,897 of traffic models, 76,684 of lazy traffic code and 2,909,569 of photos and sheets. With downloads and credits the folder totals 60,524,166 bytes. The 5,659,152-byte standalone HTML keeps the generated surfaces, sky, trees and demo, plus the shared shaft map and updated shells. Serve the full folder locally for the optional effects.

The estimated initial material textures use 52.35 MiB. The 4096 × 1024 ground mask now uses 21.33 MiB with mips, up 10.67 MiB. Other additional street texture budgets remain about 26.67 MiB for sky and scan, 2.67 MiB for branches, 0.67 MiB for the glass strip and 221 KiB for the volume and lookup. Allow another 16 MiB for Low sun and up to 61.33 MiB for traffic maps. Phase 7 adds no render targets. The existing wide and near maps budget about 32 and 20 MiB per used layout, moving depth 5 MiB, filtered sky about 4 MiB and damp reflection 3.81 MiB at this size. Figures exclude transient passes, buffers, CPU copies, canvas and driver overhead.

**Verification.** `npm run check`, `python3 scripts/check.py --pdf`, `npm run build` and `npm run export` passed. In hardware Chrome, `npm test` passed 31 tests including the 16 s walk, flight, WB divider and existing mobile coverage. The new northbound test timed out looking for an uppercase button label. It passed on a targeted rerun after correcting the selector to match `changes`.

With external requests blocked, the complete web build requested each applicable texture and nearby model once. A separate build without the crossing, foliage, daylight, traffic or presentation directories showed generated finishes, trees and traffic, kept the shaft map and made no requests for the missing assets. See `confirmed/release.log`, `confirmed/full.png` and `confirmed/bare.png` for the combined rerun with both lamp transitions. Two 160 × 60 px samples at East crossing stayed fixed at 35% and 65% within each build. The offline export opened with networking disabled. Both GLBs match the preceding build after resolving image buffer order, including 263 and 475 accessors and 26 and 31 images respectively. The KMZ’s KML is byte-identical.

**Repeat.** Follow [the desktop procedure](#how-to-judge-a-change) with a fresh label and run `node scripts/visual-review.mjs LABEL bench` and `node scripts/visual-review.mjs LABEL traffic`. Use [hardware Chrome](#repeat-on-this-gpu) for comparable timings. The [gallery runner](scripts/gallery.mjs) accepts the same port and channel. It waits for the street pack, selected sky and visible traffic models at 41 s. Use `npm run gallery` for all 13 views or `npm run gallery -- northbound sunset traffic` for a selection.

## Handoff

Update the next chat at the top and check off only work accepted against the comparison. Add a short entry here with the revision, views, local evidence, measured cost, tradeoffs and next action.

| Session | Decision and evidence | Next action |
| --- | --- | --- |
| Planning on `b7e1978` | Reviewed six reference images, the desktop gallery, both street photos, the historical stills and the renderer. Selected a custom Three.js pipeline, free assets first and a staged Blender retirement. No implementation or asset downloads. | Phase 0 baseline and desktop measurements. |
| Phase 0 on `4940bf0` | `visual-review/realism-baseline/` holds both junctions, matched lighting pairs, both photo poses, Compare and the walk. GTX 1060 median time to controls was 1.50 s. Live p95 intervals were 16.8–18.2 ms. Sampling the walk every 0.5 s preserves framing but cannot establish smoothness. | Phase 1 · Retire the gallery stills and trial WebGL probes in one bay. Compare the current map, procedural fallback and probes in the same daylight before editing hashed inputs. |
| Phase 1 pilot on `19f2936` | `visual-review/realism-bay/` compares `opening`, `bridge`, EB stop and traffic. Adjusted probes plus a shaft map improved separation in shade. Preparation took 5.33 s and the first hybrid frame added 722 ms. The shipped viewer still uses the original map. | Compare adjusted bounce counts, batch the remaining shafts, verify neighbouring bays and both layouts, then decide on the replacement. |
| Phase 2 on `0f414ba` | `visual-review/realism-crossing/` compares four treatments across both layouts and the 16 s walk. The combined web treatment adds 5.34 MB on first street use. The walk recorded 17.8 ms p95. Bright aggregate remains visible up close and the pole footing still lacks contact detail. | Trial Phase 3 tree forms and roadside depth at Pole A. Keep the unfinished Phase 1 replacement isolated. |
| Phase 3 pilot on `2becd0a` | `visual-review/realism-approach/` compares two tree forms, planting, shadows and four revised shells in seven views. The branch atlas adds 217 kB on first street use. The close views still expose dark glass and repeated clumps. | Refine the two lot views and recheck WB stop in motion. Keep the Phase 1 replacement separate. |
| Phase 4 daylight on `d8b3aef` | `visual-review/realism-daylight/` compares six poses and the westbound demo. The two-bounce field adds 84 kB and covers both carriageways. The side windows still catch bright sky. | Test tighter near shadows in Channel and the walk. Compare actual local reflections at the opening. Keep the existing shaft bake until Phase 1 passes. |
| Phase 4 completion on `1a3ec2a` | `visual-review/realism-pipeline/` compares near and moving shadows, cabinet and signal trim, the banks, reflections and display trials. Keep direct output. Near depth adds up to 45 MiB. | Phase 5 · Replace one close car and one walker, then recheck contact, scale, reflections, motion and timing. |
| Phases 1 and 3 complete on `ebabd47` | `visual-review/completion/` holds the matched bridge and lot comparisons and desktop measurements. The Three.js map covers all 148 faces. Keep the new lot edges, canopy shade, glass and verge treatment. Software rendering remains slow. | Phase 5 · Test a single replacement vehicle and walker at the existing poses and times. |
| Phase 5 on `ae8f655` | [Close traffic](#phase-5-evidence) adds three vehicles and two walkers on demand. `visual-review/actors/` holds the four desktop comparisons and first and repeat timings. The first WB run still has a 330 ms peak. | Phase 6 · Test low sun and night at the same eyes, with shafts and damp surfaces in separate trials. |
| Phase 6 on `48f86be` | [Presentation lighting](#phase-6-evidence) adds a 2.19 MB optional sky, short shafts and nearest-lamp shadows. The damp pass uses a shared 3.81 MiB target at the review size. See Opening, Crosswalk and Pole A in `visual-review/presentation6/`. | Phase 7 · Extend the crossing finish to the other junction. Check glare over driver markings, changes between nearby lamps, packaging, first-use cost and the gallery. |
| Phase 7 on `f33b285` | [Both junctions](#phase-7-evidence) share the street finish and roadside treatment. See NB walk, WB stop, the other five street presets and the two builds in `visual-review/phase7/`. The larger shadow mask adds 10.67 MiB. Motion p95 was 17.1–18.9 ms. The nearest lamp loses its mapped shadow briefly at each switch. | Profile the 317 ms first-play peak. Revisit the bank contours, distant roadside layers and damp guide contrast at the same eyes. |
| Plan overlay follow-up on `6d404e5` | Switching between Existing and Proposed now keeps the plan overlay and loads the matching sheet (24/26, 25/27, 38/40, 39/41) at the same camera and opacity. Camera changes keep it and pick the sheet for that junction. Outside Site plan it lies 30 mm above the road with depth testing, so curbs, poles and the bridge hide it. Compare and Changes still clear it. No geometry or sheet registration changes. | Continue with the Phase 7 next action. |
| Ramp openings on `6d404e5` | Removed the raised curb wedges left in front of ramps 0, 3, 8, 9, 12, 13 and 17, where the curb crosses the pad at an angle. `scripts/curbs.py` now clears each sloped ramp at full width out to the pavement and asserts that the path stays open. Ramps 2 and 11 and the flat island openings were already clear. Pads, slopes, walks and grass are unchanged. Checked in plan geometry only. The gallery images and exports predate this change. | Continue with the Phase 7 next action. |
