# Photorealism at SH 249 and Spring Cypress Road

**Active plan · Three.js and WebGL 2 · Desktop**

**Next chat · Phase 1, finish the replacement.** Start with the [one-bay results](#phase-1-evidence) and open `visual-review/realism-bay/index.html`. Compare Current viewer, Adjusted probes and Probes + shaft map. Test a single extra bounce with the same adjustment, then extend the shaft bake to all 37 columns in batches. Check both layouts, adjacent bays and the first shader compile before switching the production map, invalidation and tests together. Keep the [Phase 0 baseline](#phase-0-evidence) available. The [engineering model](https://github.com/fraxinus1098/traffic-intersection-3d/tree/b7e197894797b1dedd3e264829b6924ff45d3085) and accepted column lighting are unchanged. The [previous plan](https://github.com/fraxinus1098/traffic-intersection-3d/blob/b7e197894797b1dedd3e264829b6924ff45d3085/VISUAL_PLAN.md) survives in Git history.

[Visual target](#what-should-look-different) · [Decisions](#decisions-and-tradeoffs) · [Free assets](#where-to-find-free-assets) · [Rendering](#rendering-techniques-to-test) · [Blender](#retiring-blender) · [Phases](#implementation-order) · [Checks](#how-to-judge-a-change) · [Handoff](#handoff)

## What should look different

The goal is a believable walk through an ordinary Houston-area interchange. At the edge of the bridge shadow, the pavement should brighten toward the opening. Light reflected from the road should reveal the lower faces of the beams. A moving car should pick up the dark deck in its windows, then brighten as it emerges. Beyond Pole A, a driver should see a road continuing between distinct roadside lots, irregular vegetation and utilities. These cues should hold up while walking, looking sideways and dragging Compare.

| Viewer at Pole A | Street-level context near the other junction |
| --- | --- |
| [![Pole A, looking down an empty approach past similar windows and trees](docs/images/proposed.jpg)](docs/images/proposed.jpg) | [![Street photo showing uneven grass, trees, utilities, traffic and the bridge](data/reference/28581715364843976_photo.jpg)](data/reference/28581715364843976_photo.jpg) |

These different viewpoints illustrate the gap in roadside detail. Use the calibrated photo poses below for direct comparisons.

| Study these together | What to carry into the viewer |
| --- | --- |
| [Pool facing the windows](docs/visual-targets/pool-interior-01.jpg) · [Reverse angle](docs/visual-targets/pool-interior-02.jpg) · [Local view out of the span](data/reference/1503912631573961_photo.jpg) | Light changes across repeated supports. The far opening is bright, yet the nearby cap, conduit, beam faces and shadowed gutter remain distinct. Test the existing `opening` inspection pose and EB stop. |
| [Living area](docs/visual-targets/living-area.jpg) · [Channel](docs/images/channel.jpg) · [Crosswalk](docs/images/walk.jpg) | Small contacts and varied highlights give objects weight. Look for them at curb lips, the pole base, tactile domes, paint and slab joints. |
| [Street photo](data/reference/28581715364843976_photo.jpg) · [Pole A](docs/images/proposed.jpg) · [WB stop](docs/images/driver.jpg) | Compare the number of overlapping layers between the near signal and the horizon. Repeated blue windows, bald verges and the empty, fading road are the biggest breaks in the illusion. |
| [Original brief](docs/visual-targets/original-prompt.jpg) · [Lighting breakdown](docs/visual-targets/lighting-techniques.jpg) · [Architecture](docs/visual-targets/engine-architecture.jpg) | The reference describes a custom renderer on Three.js. Judge results at eye height and in motion. Use the breakdown as a list of techniques to test. The screenshots alone cannot establish how fast the example ran. |

Keep all six third-party images in [docs/visual-targets/](docs/visual-targets/) for internal comparison only. Exclude them from the application, public gallery and exports. Both local photographs are by graharg on Mapillary, cropped and lens-corrected under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Preserve [credits and provenance](SOURCE_DATA.md). Their weather, camera and date differ from the plans. Use the photos for surface character and scale. Collect no new street photography and recreate no individual business.

**Two visual targets.** Dry daylight must look credible with traffic off and all plan features legible. A separate, clearly illustrative low-sun view should bring out warm highlights and long shadows. Try damp surfaces there as a later experiment. Keep the reference interior's damage, heavy vignette and dramatic shafts out of normal review.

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
- Proposed packaging is a fast first view with optional locally hosted detail loaded by area and distance. Keep a self-contained `SH249.html` with the procedural fallback. Evaluate embedding more after measuring startup and memory. Full-detail use without internet can use a local static folder. Test both packaging paths before promising parity.
- [The exporter](scripts/export.mjs) currently inlines everything and expects only HTML, JS and CSS. Isolate optional assets and decoders from that build before importing a large pack. Load shared assets once for both layouts. Missing packs must fall back consistently. Do not require a CDN, service token, publishing step or Blender install.
- Preserve editable plan data in [data/](data/), site assembly in [src/site.ts](src/site.ts), rendering in [src/viewer.ts](src/viewer.ts) and controls in [src/main.tsx](src/main.tsx). Extract focused modules. Keep stable IDs scoped by condition and type, sheet references, plan feet and explicit conversions to metres.

## Where to find free assets

Start with free assets. The entries below are **candidates**, with no new files acquired or accepted. Match local scale and appearance before adopting anything.

| Need | First places to look | What to check |
| --- | --- | --- |
| Road, curb and bridge | Poly Haven [Concrete Floor 01](https://polyhaven.com/a/concrete_floor_01) and [cast concrete](https://polyhaven.com/a/concrete), [ambientCG](https://ambientcg.com/), [CGBookcase](https://www.cgbookcase.com/textures) | Compare complete matched sets of base color, OpenGL normal and roughness. Preserve directional grooves and believable slab sizes. Reject obvious repeating grooves, paving blocks or baked-in shadows. |
| Sky and reflections | Poly Haven [partly cloudy sky](https://polyhaven.com/a/kloofendal_38d_partly_cloudy_puresky) and [low sun](https://polyhaven.com/a/rocky_ridge_puresky) | Use a sky-only environment so an unrelated landscape never appears. Match the sun direction, shadow and reflection. Avoid counting the bright sun twice. |
| Streetside vegetation | Poly Haven [Pine Tree 01](https://polyhaven.com/a/pine_tree_01) and [Tree Small 02](https://polyhaven.com/a/tree_small_02) | Inspect silhouettes, leaf transparency, bark and distance detail. These are source examples. Select locally plausible species and formats that work without Blender. Simplify dense originals before use. |
| Everyday vehicles and roadside props | [Sketchfab downloadable models](https://sketchfab.com/developers/download-api) with individual license filters, [Vinish.Dev cars](https://vinish.dev/free-3d-models/realistic-cars) | Trial the SUV first, then a sedan and pickup. Check actual wheel pivots, glass, interior, dimensions, material count, authorship and redistribution terms. Avoid logos and ripped game models. |
| Pedestrians | [MakeHuman core assets](https://www.makehumancommunity.org/about/license.html) or a clearly licensed rigged glTF model | Check clothing, skin, rig and motion rights separately. Fit the existing crossing paths and foot timing. Inspect shoes, gait, posture and scale at the closest pass. |

**A concrete vehicle trial.** The [Vinish.Dev Luxury SUV](https://vinish.dev/free-3d-models/realistic-cars) is listed under CC BY 4.0 at 4.3 MB with four separate wheels and 157,159 triangles. Its 4.96 m length is close to the 4.86 m SUV in [trafficModels.ts](src/trafficModels.ts). Verify width including mirrors, wheel radius, local −Z forward direction and ground contact. Use a simplified version for distant queues. File size alone misses the cost of drawing many cars.

**Licensing and preparation.** Prefer CC0 for anything a user can extract from the site or downloads. Check [Poly Haven](https://polyhaven.com/license) and [ambientCG](https://docs.ambientcg.com/license/) terms. [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) can work with attribution, license link and recorded changes. Check the actual listing, included textures and intended redistribution in each format. A free download alone does not establish those rights. Skip unclear items. Retain credits even for CC0.

For each accepted asset, record title, creator, source URL, version or hash, license, dimensions, modifications, local path, download size, intended views and export inclusion in [SOURCE_DATA.md](SOURCE_DATA.md). Update exported credits, including today's claims that everything is generated locally. Keep raw downloads, binary scene files and build outputs out of Git. Prefer compact local texture derivatives and reproducible mesh preparation with [glTF Transform](https://gltf-transform.dev/). For larger models, specify how the local static pack is built from pinned inputs and test a clean checkout with the pack absent. Ship any decoder locally.

Keep signals, equipment positions, lettering, pavement outlines, ramps and bridge alignment generated from project records. Treat visual wear, plants, structures and activity as illustrative. Preserve the 80 measured tree envelopes and 18 building footprints. Keep added scenery out of measurements, sight-line checks, photo masks, plan layers and engineering downloads. Document assumptions in [ASSUMPTIONS.md](ASSUMPTIONS.md).

## Rendering techniques to test

Use [lighting.ts](src/lighting.ts), [bounce.ts](src/bounce.ts) and [finishes.ts](src/finishes.ts) as the baseline. Aim to test every relevant technique from the supplied breakdown. Record an explicit reason when a trial is rejected or deferred.

| Technique | Current viewer | Next experiment and evidence |
| --- | --- | --- |
| Multi-bounce diffuse light and volumetric light probes | Hemisphere fill, a pavement gradient and a bake on 37 column shafts | The [one-bay trial](#phase-1-evidence) tested [LightProbeGridWebGL](https://threejs.org/docs/pages/LightProbeGridWebGL.html) with zero, one and two extra passes. Compare one and two after the same shadow adjustment before choosing a pass count. |
| Precomputed surface lighting | A 160 × 160 atlas, four by sixteen samples per shaft face | The pilot recaptures 13 shafts at 6 × 24 samples per face. Test higher-detail fixed lighting on caps, beams and pavement if the volume misses their contacts. Preserve the ground's existing `uv1` and avoid overlapping charts, seam bleed or double fill. Three's [LightMapper](https://threejs.org/docs/pages/LightMapper.html) targets WebGPU. Check compatibility before choosing a baker. |
| Real-time sun and soft shadows | Two cached 2048² maps covering 134 m each at street level, about 6.5 cm per sample | Test tighter, stable near shadows and softer distant edges. Include nearby trees and buildings. Isolate moving shadows from the static cache. Inspect the mast, curb and feet while panning and walking between junctions. |
| Ambient occlusion | Painted contact patches and a broad ground field | Trial [GTAO](https://threejs.org/docs/pages/GTAOPass.html) at curb lips, beam seats and base plates. Reduce overlapping darkening. Reject halos, crawling edges or a seam at the divider. |
| Material shading and reflections | Generated finishes, distant sky and ground reflection on selected glossy materials | Combine scanned material sets with world-scale variation and custom GLSL where useful. Compare local reflection captures under the deck and in open sky. Look for the bridge moving across glass and steel as the eye moves. |
| HDR, exposure and post-processing | Fixed ACES exposure by day, separate night treatment | Test a linear high-dynamic-range render target, highlight roll-off and one display conversion. Keep exposure shared across Compare. Preserve unlit signals, photos, Changes colors, labels and plan overlays. Check Save PNG against the viewer. |
| Volumetric light shafts | Distance fog only | Test short, subtle ray-marched shafts in low sun where the deck occludes the light. Check motion, noise and cost. Keep only where plausible. |
| Planar reflections | Dry pavement with no reflected camera | For a separate damp-pavement study, compare roughness and local reflections with one restricted reflected pass. Avoid mirror-like dry roads and invented puddles. Retain the simpler version if indistinguishable in motion. |
| First-person experience | Free walking, flying, collision and a guided walk | Review pace, eye height, shade transitions and foot contact. Keep the inspection cameras stable and respect reduced motion. Consider optional ambient audio only after visual work and a separate licensing review. |

Keep direct sunlight and changing equipment out of shared indirect-light data. Use independent lighting per preset or fall back where a bake does not apply. Avoid recomputing lighting at every visit. A small trial should establish the cost and feasibility of saving and reloading probe data before designing a site-wide system.

For Compare, apply depth-dependent effects to each condition in isolation with matched camera, exposure, sampling and asset readiness. Composite the divider and interface afterward. Count a split pair as one displayed frame. Compare GPU cost with the current scissor rendering. Ensure stationary views still stop drawing.

## Retiring Blender

The site is generated in Three.js. No Blender MCP session, Blender installation or Unreal project is needed to open, build, test or export it. The previous work used Blender's Python package for two separate outputs.

1. **Presentation stills.** Retired in Phase 1. Both JPEGs matched the Phase 0 history copies by SHA-256 before removal. The README retains the interactive Channel view and the source notes link to Git history.
2. **Daylight on the bridge.** The viewer consumes [a small PNG](data/column-light.png) produced with Cycles. [Vite](vite.config.js) checks the [manifest](data/column-light.json), which hashes the bridge, lighting code, capture and Python scripts. Editing even `src/lighting.ts` or deleting a listed script disables the map. The [browser test](tests/preview.spec.ts) expects the accepted daylight map. Save before images and verify which lighting path is active in every comparison.
3. **Replacement and cleanup.** Test the probe approach separately before touching hashed inputs. Compare it with the current lit scene and the procedural fallback under identical light. Once a reproducible Three.js solution meets the checks, migrate the lighting tests, invalidation logic and asset references together. Retire the old map, manifest, Python baker, renderer and any unused capture helpers after checking their consumers. Keep useful camera capture logic. Preserve historical attribution in Git. Never silence a stale-light warning by merely changing a hash.

No new Blender renders, Blender-based asset conversion or Blender rebakes are planned. If the probe test fails, document the visual gap and try an alternative Three.js bake while maintaining the current baseline.

## Implementation order

Use one reviewable change per chat when practical. Each phase should leave a working viewer. The first decision is whether the improvement is obvious in a full desktop frame and in motion at the two test areas.

- [x] **0 · Capture the baseline.** Saved the [comparison set, three visible defects and hardware timings](#phase-0-evidence). The viewer, plan data and lighting inputs remain unchanged.
- [ ] **1 · Prove the lighting path.** The [pilot](#phase-1-evidence) is ready for review. Keep the current viewer lighting until the replacement passes.
  - [x] Preserve and retire the gallery stills. Test one bridge bay, moving traffic, three bounce counts, saved data and a higher-resolution shaft bake. Record matched frames, startup, bake time and memory.
  - [ ] Validate the remaining shafts, compare both layouts, address first-use compilation, migrate the manifest and tests, then retire the old baker and map. Leave full bridge lighting for Phase 4.
- [ ] **2 · Finish one crossing.** Compare the current sky against a locally prepared HDR sky. Separately compare the current pavement against a complete scanned set blended with the existing grooves, then test the combination. The previous [sample](SOURCE_DATA.md#material-comparison-only) changed only the normal map. Add restrained grit near shared edges, curb highlights and variation in paint sheen. Preserve exact markings. Reject obvious seams and invented distress.
- [ ] **3 · Finish the approach beyond Pole A.** Trial two or three optimized tree forms, verge plants, irregular ground transitions and directional shadows. Use the recorded envelopes. Vary generic rooflines, facade depth, entrances, glazing and parking context within the existing footprints and surroundings. Resolve the blank horizon without implying extra plan markings. Review WB stop, Crosswalk and Overview.
- [ ] **4 · Complete the custom daylight pipeline.** Extend proven indirect lighting across the bridge. Test near shadows, local reflections, ambient occlusion, HDR and output conversion individually. Add visible details at beam connections, cabinet edges and signal attachments where warranted. Compare daylight against Phase 0 before expanding beyond the pilot.
- [ ] **5 · Put people and vehicles in the scene.** Replace one close vehicle and one walker first. Validate their scale, rolling wheels, contact and directional shadows, planted feet and lighting changes under the deck. Keep the optional 52 s example, paths, static restoration and red H/R left arrows. Inspect the nearest pass and loop boundaries before adding variants.
- [ ] **6 · Test presentation lighting.** Review low sun, night, shafts and damp-surface reflections separately. Keep presentation effects optional, illustrative and consistent on both sides. Inspect bright openings, dark lenses, sign legibility and credited PNGs.
- [ ] **7 · Extend and verify.** Apply accepted work to both junctions. Check all driver and pedestrian views, free motion, Compare, fallback quality, offline export, local pack and performance. Document supported hardware, sizes and remaining visual limits. Refresh gallery images from the browser.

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

## Handoff

Update the next chat at the top and check off only work accepted against the comparison. Add a short entry here with the revision, views, local evidence, measured cost, tradeoffs and next action.

| Session | Decision and evidence | Next action |
| --- | --- | --- |
| Planning on `b7e1978` | Reviewed six reference images, the desktop gallery, both street photos, the historical stills and the renderer. Selected a custom Three.js pipeline, free assets first and a staged Blender retirement. No implementation or asset downloads. | Phase 0 baseline and desktop measurements. |
| Phase 0 on `4940bf0` | `visual-review/realism-baseline/` holds both junctions, matched lighting pairs, both photo poses, Compare and the walk. GTX 1060 median time to controls was 1.50 s. Live p95 intervals were 16.8–18.2 ms. Sampling the walk every 0.5 s preserves framing but cannot establish smoothness. | Phase 1 · Retire the gallery stills and trial WebGL probes in one bay. Compare the current map, procedural fallback and probes in the same daylight before editing hashed inputs. |
| Phase 1 pilot on `19f2936` | `visual-review/realism-bay/` compares `opening`, `bridge`, EB stop and traffic. Adjusted probes plus a shaft map improved separation in shade. Preparation took 5.33 s and the first hybrid frame added 722 ms. The shipped viewer still uses the original map. | Compare adjusted bounce counts, batch the remaining shafts, verify neighbouring bays and both layouts, then decide on the replacement. |
