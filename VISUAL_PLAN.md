# Making SH 249 at Spring Cypress Road look real

**Complete. Kept as a record and a starting point for future visual work.** Phases 0–6 are done. The [Phase 6 review](#phase-6-review) covers the matched Channel render and bridge lighting. The [approach and movement review](#approach-and-movement-review) covers the four driver views, island walk and traffic cycle. Physical GPU timings remain open.

**What is kept.** Code, the column lightmap, the rebuild scripts, the reference images and the [Existing](docs/images/render-existing.jpg) and [Proposed](docs/images/render-proposed.jpg) 4K stills are in Git. The `visual-review/` folders named below were local working files and may have been deleted. The scripts recreate the folder when run.

**Desktop only for this and future sessions.** Use 1480 × 860 at device scale 1 for the reference frames. Focus visual design, performance work and screenshot review on desktop. Skip mobile tuning and manual phone or portrait review. Existing automated coverage can stay in place.

**Free movement is available at street level.** [Movement](src/movement.ts) handles walking and flying. [Collision](src/collision.ts) derives ground height and obstacles from the model data. Check walking in Compare on a physical GPU along with the other open timings.

[Visual quality target](#visual-quality-target) · [Output options](#choose-the-output-by-what-people-need-to-do) · [Phases](#phases-and-stopping-points) · [Verification](#how-to-judge-and-ship-each-phase) · [Next session](#next-session)

## Recommendation

Keep **one editable Three.js model**. Improve the browser viewer first, preserve the single-file HTML, and use the same model for an optional offline render of a few important views. Start with the **turn lane, west crossing and bridge opening**. That short stretch puts concrete, paint, galvanized steel, foliage, deep shade and bright sky in one frame. It also has a 16-second walk we can replay to catch details that flicker or slide.

![Channel view before this work, with the ramp in front, the bridge on the left and the mast arm above the crossing](https://raw.githubusercontent.com/fraxinus1098/traffic-intersection-3d/8a502c1/docs/images/channel.jpg)

The first convincing result should be visible from **Channel**. At the bottom of the frame, light catches the broom finish on the ramp and the tops of the warning domes. Across the road, a narrow highlight follows the mast. On the left, you can see daylight bounce off the pavement onto the lower columns, with dark seams where beams meet the deck. Beyond them the road continues toward the other junction. Dragging Compare should change the installation while the sun, grain and background stay put.

## Visual quality target

**Aim for a street-level frame that could pass for a photograph of this intersection.** The strongest cue in the supplied pool scenes is how light reveals depth. A beam catches the edge of a rail, tiles reflect the windows in patches, and objects remain distinct in deep shade. At SH 249, look for the same relationships between the sky, bridge, pavement and equipment. Use the local street photos below to judge what belongs here.

JPEG copies of all six images are in [docs/visual-targets/](docs/visual-targets/). They come from someone else’s published project and are kept for visual reference only, so the project license does not cover them. Keep them out of the application, public gallery and exports. The descriptions below also work on their own.

| Local file | What to study | How to judge the intersection |
| --- | --- | --- |
| [pool-interior-01.jpg](docs/visual-targets/pool-interior-01.jpg) | Wide view with tall windows on the left. Repeated columns recede from bright sun into shade. | **Channel and EB stop, Phase 2.** Follow a row of supports through the opening. Each should have a bright face, a shaded face and a darker junction with the cap. Keep the far signals readable. |
| [pool-interior-02.jpg](docs/visual-targets/pool-interior-02.jpg) | Reverse view with a clock on the wall. Light skims the steps and the window reflection breaks up across wet tile. | **Crosswalk and WB stop, Phases 1 and 5.** Check how light picks out the curb lip, warning domes and paint. In an optional after-rain study, let rough concrete break up the reflection of the sky. |
| [living-area.jpg](docs/visual-targets/living-area.jpg) | Low sunlight picks out material changes around the column, bed and scattered objects. Contact shadows give even small items weight. | **Pole A and the island walk, Phases 1 and 3.** Look for a narrow glint on fasteners, shade inside visors, dust along the curb and clean contact between the base plate and foundation. |
| [original-prompt.jpg](docs/visual-targets/original-prompt.jpg) | The creative brief emphasizes a believable experience at walking height. | **Channel to Crosswalk, Phases 0–5.** Replay the same 16 seconds. Detail should hold up while moving, with steady framing and no shimmer, texture drift or abrupt changes in brightness. |
| [lighting-techniques.jpg](docs/visual-targets/lighting-techniques.jpg) | The author's breakdown separates precomputed bounce light from live sunlight, shadows and reflections. | **Bridge opening, Phases 2 and 6.** Compare the best daylight pass with a matched offline frame. Test a bake if it visibly improves the shaded bay. |
| [engine-architecture.jpg](docs/visual-targets/engine-architecture.jpg) | The author describes keeping Three.js for scene management while customizing selected rendering tasks. | **All phases.** Keep one site model. Before replacing a renderer feature, show the remaining visual problem in a fixed view and measure the cost of the alternative. |

**Review in neutral daylight first.** At each checkpoint, open the relevant reference, the previous intersection frame and the new frame side by side. Judge the full composition at normal size, inspect one close detail, then replay the walk or pan. Record what improved and what still looks artificial. Check Existing and Proposed with identical light and camera settings.

For presentation, try **golden hour** to bring out relief and long shadows, then **after rain** to explore reflections. Keep these illustrative studies separate from the dry daylight comparison. Leave the abandoned interior's damage, debris, heavy vignette and dramatic light shafts out of the everyday street scene.

## What the views showed before this work

These are visual observations and proposed treatments. The two [credited street photos](SOURCE_DATA.md#inputs) are useful for scale, contrast and surface character. They show different weather and viewpoints from the gallery. They cannot establish plan-existing equipment locations, pavement distress, grades or lighting levels.

| Inspect | What's visible now | First improvement to try |
| --- | --- | --- |
| [Channel](https://github.com/fraxinus1098/traffic-intersection-3d/blob/8a502c1/docs/images/channel.jpg) and [Crosswalk](https://github.com/fraxinus1098/traffic-intersection-3d/blob/8a502c1/docs/images/walk.jpg) | Slabs have grain, but concrete and paint look similarly smooth in oblique light. The ramp edges are unusually clean. | Separate the way paint, broomed slabs, curb faces and warning domes catch light. Concentrate variation at joints and shared edges. |
| [Westbound Compare](https://github.com/fraxinus1098/traffic-intersection-3d/blob/8a502c1/docs/images/driver.jpg) and [the view out from under the deck](data/reference/1503912631573961_photo.jpg) | The photo shows directional grooves, a dirty gutter, a deep band of shade and strong differences between faces of the same support. | Test fine relief at driver height and bounce light on one row of columns. Look back toward the opening from `EB stop`. |
| [Pole A](https://github.com/fraxinus1098/traffic-intersection-3d/blob/8a502c1/docs/images/proposed.jpg) and [night](https://github.com/fraxinus1098/traffic-intersection-3d/blob/8a502c1/docs/images/night.jpg) | The faces are legible. The long arm has little to reflect, and the road behind it dissolves into a wall of trees. | Let metal pick up sky, road and bridge. Give the approach a visible path into the distance. |
| [Northbound photo](data/reference/28581715364843976_photo.jpg) and [Overview](https://github.com/fraxinus1098/traffic-intersection-3d/blob/8a502c1/docs/images/overview.jpg) | The photo has overlapping trees, roadside structures and irregular grass edges. From above, sharp modeled areas meet a soft aerial. | Add depth in layers using the recorded trees and footprints. Preserve the registered aerial for orientation. |
| [Traffic demo](https://github.com/fraxinus1098/traffic-intersection-3d/blob/8a502c1/docs/images/traffic.jpg) | The close walker, slab-sided cars and dark windows reveal the simplified models. | Improve silhouettes, glass and contact with pavement once the static scene works. Keep traffic optional. |

Both street photos are by graharg on Mapillary, cropped and lens-corrected under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Use the existing copies for comparison only. No new street photography or individual business reconstruction is needed.

## Choose the output by what people need to do

| Route | Advantages | Costs and limits | Decision |
| --- | --- | --- | --- |
| Three.js WebGL 2 on the web and in `SH249.html` | Keeps live Compare, saved cameras, plan tools and offline use. Improvements reach both junctions. | Every effect competes with navigation and two views in Compare. Embedded maps increase the HTML size. | **Primary delivery.** Put the best affordable improvements here. |
| Higher-detail assets in the same viewer | Larger local textures, better shadows or baked lighting can load after controls work. Same cameras and controls. | More memory and more combinations to test. A single HTML file still carries every embedded byte. | **Preferred interactive upgrade** if measurements justify it. Offer a local static folder for the heavier version. |
| Blender Cycles stills or a short film | Path-traced bounce, reflections and soft shadows at presentation resolution. Useful as a lighting reference even for the browser. | Render time, material translation and camera matching. Viewers can't move freely in a film. | **Preferred companion.** Try one matched still before committing to a sequence. Blender can render the generated geometry without hand-modeling the site. |
| Three.js WebGPU with node materials | Opens up compute and advanced effects while retaining a web interface. | The [migration guide](https://threejs.org/manual/pages/webgpurenderer.html) calls for porting custom shaders and material hooks. That includes our sky and steel. The WebGL fallback still needs testing. | Revisit for a specific effect or measured bottleneck. |
| Native desktop application, e.g. Unreal Engine with [Lumen](https://dev.epicgames.com/documentation/en-us/unreal-engine/lumen-technical-details-in-unreal-engine) | Dynamic indirect light and reflections during free exploration. | Hardware requirements, packaging, scene import and a second implementation of any review tools. | Consider only if high-detail **free movement** becomes essential and the web trial falls short. |

The single-file format affects packaging. A folder alone will not make a frame faster. If the goal is a beautiful 4K comparison for a meeting, the offline stills are the shortest route after the first material pass. If the goal is exploring every angle, continue through the browser phases.

## Phases and stopping points

**First decision point is the end of Phase 2.** Review the whole walk then. If it feels convincing, extend the approach to the rest of the site. If the bridge still looks flat, bring the Phase 6 lighting test forward before adding more detail.

| Phase | What to bring back for review | Relative effort |
| --- | --- | --- |
| 0 | Fixed views, paired photo references and a performance baseline | Small |
| 1 | Three material treatments under identical light, then one finished crossing | Medium |
| 2 | A daylight walk and a view through the bridge with usable detail in sun and shade | Large |
| 3 | Close views of both sides of the equipment and the bridge connections | Medium |
| 4 | Four approaches with convincing depth and a clean overhead view | Large |
| 5 | The same site after dark and one full demo cycle | Medium to large |
| 6 | An optional matched offline still, then a decision on baked light or a film | Medium for the still, large for a repeatable bake |

Effort estimates assume the current model stays editable in Three.js. Treat each checkbox as a reviewable piece of work. Split larger phases across chats and leave the next action at the top of this file.

### 0 · Establish a fair comparison

- [x] Save reset views outside `test-results/` before Playwright clears it. Use 1480 × 860 at device scale 1, labels off, static traffic and fixed daylight. Capture Channel, Crosswalk, EB stop, WB stop in Compare, Pole A day and night, NB stop, NB walk and Overview. Keep the original framing for each.
- [x] Use the two poses in [data/photos.json](data/photos.json) for a **scene-only** comparison against each local photo. The current photo tool hides the base and pavement. The diagnostic capture retains the whole scene and reuses the lens, crop and off-center projection in [src/review.ts](src/review.ts). Compare the resulting images side by side. Never move plan objects to fit the picture.
- [x] Measure cold open, motion, Compare and download costs using the protocol below. Record any missing hardware results as pending. Capture a short walk and slow pan for motion review.

**Exit** with repeatable frames, timings where available and three marked areas to judge again at the same scale. Use the near ramp, shaded bridge bay and road beyond Pole A. If hardware is unavailable, continue visual trials and leave the default quality decision open.

### 1 · Make the concrete and paint respond to light

- [x] **First checkpoint, one material.** Hold the sky and camera fixed. Compare the existing road, a procedural relief map, and one locally prepared concrete sample with the same physical scale. Use Channel and WB stop, then check the walk. Keep the simplest version whose grooves and aggregate still read at normal viewing size without shimmering.
- [x] **Second checkpoint, the crossing.** Carry the winner to the curb, sidewalk and ramp with their own grain direction. Give paint a subtly different sheen while retaining the exact outlines, letter openings and black contrast strokes. Use the existing raised domes. Look for paint that appears to float at the shallowest angle.
- [x] Vary broad slab tone, medium joint lips and fine pores independently. Add sparse grit along common curb edges and subtle travel polish only where consistent across layouts. Keep placement deterministic in world metres. Exclude cracks, repairs, standing water and invented lane traces from the review scene.

[The road tile](src/finishes.ts) spans 30 × 24 ft at 1024², about 8.9 × 7.1 mm per texel. The joints are drawn into color. The shared 1024 × 512 roughness and occlusion field spans 960 × 467 ft, roughly 28 cm per texel. **Keep that field for broad variation.** The original target for relief was a separate 1 m, 1024² fine tile, about 1 mm per texel. The results below use 512². This avoids enlarging every slab texture. Use filtering and fade fine detail at distance.

| Material source | Benefit | Risk and how to use it |
| --- | --- | --- |
| Seeded procedural maps | Repeatable, compact, aligned with geometry. | Noise alone looks uniform. Use for joints, wear placement, broad variation and the offline fallback. |
| Scanned material set | Related color, normal and roughness maps capture irregular detail. | Scale, baked shadows and obvious repeats can give it away. Try a clean sample first. [Poly Haven's concrete](https://polyhaven.com/a/concrete) is a candidate for bridge formwork only, with conspicuous grooves to screen out. Check the [asset terms](https://polyhaven.com/license). |
| Generated imagery | Useful for a custom patch of fine aggregate, mottling or a leaf cluster. | Generated maps can disagree about depth and lighting. Request a seamless, evenly lit, overhead sample without markings. Derive or author the relief and roughness together, inspect a tiled grid under two light directions and reject visible seams or baked highlights. |

**Use the selected procedural tile with shared placement.** A normal map lets small grooves catch light as the camera moves. Roughness controls how broad or sharp the highlights are. Keep geometry, sign legends, arrows, pads and signal indications driven by the project records. Use [Three.js standard materials](https://threejs.org/docs/pages/MeshStandardMaterial.html) first. Add custom shading only for a demonstrated need such as blending two scales of roughness.

**Exit** when the surfaces look distinct in motion, shared pavement stays fixed in Compare and the same treatment works at NB walk. Save before and after crops plus a full frame. Stop adding texture resolution when only a magnified crop improves.

### Surface review

The December 14, 2026 baseline is `742a8c5`. The second set uses the Phase 1 working tree on that revision. Both use the production viewer at 1480 × 860, device scale 1. The controls, daylight, poses, source records and geometry stayed fixed. The crossing changes are easiest to see in the lower third of Channel and the foreground of WB stop.

- **Choice.** The original was flat beside the landing. The [Concrete Floor 01 sample](SOURCE_DATA.md#material-comparison-only) added irregular aggregate but lost most of its relief at driver height. The seeded finish kept directional strokes in the foreground of Channel and WB stop, softening toward the stop bars. It needs no external image. We chose a single 512² tile over 1 m, about 1.95 mm per texel, because the grooves already read at the reset scale. The sample used about 0.98 mm per texel. The two patterns differ, so the trial cannot isolate the effect of resolution.
- **Crossing.** The full walk and NB walk show more distinct joint shoulders, slab tones and less uniformly white paint. The raised domes and paint outlines remain intact. No visible gap opened beneath the bars in the shallow driver views. Mipmaps and anisotropic filtering reduce distant contrast. The broad field alone could only place a blurred band along the gutter, so the road shader uses that field to darken selected grains from the color tile. The GLBs retain the standard texture maps and omit this extra shader adjustment.
- **Limits.** The shaded supports still blend together at EB stop and the road beyond Pole A runs into the tree line. The southbound photo shows overhead girders where the scene shows sky. Projecting the saved eye position onto the bridge normal in `data/bridge.json` gives q = −74.94 ft, about 3.24 ft outside the modeled edge at −71.70 ft. The northbound photo has a much darker opening and more roadside context. Check the bridge extent and photo calibration independently before interpreting that difference as a lighting problem. No objects were repositioned.
- **Evidence.** Local `visual-review/` is ignored by Git and survives Playwright cleanup. `before/` and `after/` hold the reset PNGs, both 1920 × 960 scene-only photo poses, motion samples and metrics. The local `index.html` compares matching frames with a slider. See `areas.png`, `trials.png`, `after-details.png` and `after-photos.png`. The 680 × 240 review windows begin at (414, 477) in Channel, (434, 409) in EB stop and (246, 426) at Pole A, in pixels from the top left.

The data check, production build, PDF audit and offline export passed. All 12 Playwright tests passed across two runs, including the unchanged 160 × 60 px divider comparison. Both GLBs passed glTF validation without errors or warnings. The KMZ contains the same KML as the baseline.

#### Repeat locally

Run `npm run build`, then `npm run export` for the matching standalone file. Use `node scripts/visual-review.mjs before` on the starting build and `node scripts/visual-review.mjs after` after rebuilding and exporting. Choose fresh labels to preserve an earlier run. The optional final argument `frames`, `motion` or `bench` runs only that part. Use `REVIEW_BUILD` to point to a saved production folder. The motion sequence steps through the actual 16 s route every 0.5 s and a 0.24 rad westbound pan in 12 steps. These are visual samples. Use the live timing run to evaluate responsiveness.

For a road trial, use `node scripts/visual-review.mjs procedural trial`, then `SAMPLE=visual-review/sample.jpg node scripts/visual-review.mjs sample trial` with the local 2 m normal JPEG listed in the source notes. The original trial isolated the road before extending the treatment. Run `node scripts/review-plates.mjs before after` to make the reference pairs and native-scale crops. The three-way plate is optional and uses the two trial directories when present.

#### Measurements

Chromium 160.0.8195.19 with ANGLE Vulkan SwiftShader on an Intel Core i7-9700K host, four logical CPUs visible. Each cold run opens the default Overview in a new browser context. The median is time to enabled controls. Optional bytes sum the eight PNG layers and two JPEG photos on disk. Material memory estimates count distinct scene textures as RGBA8 with mip chains when enabled, excluding shadows, framebuffer and render targets.

| Measurement | Baseline | Phase 1 |
| --- | ---: | ---: |
| Cold controls, median of three | 4.876 s | 4.327 s |
| Initial transfer | 638,555 B | 639,304 B |
| Optional images | 2,909,569 B | 2,909,569 B |
| Standalone HTML | 5,548,216 B | 5,549,691 B |
| Estimated material textures | 49.27 MiB | 50.61 MiB |
| WB stop pan, median / p95 | 489 / 593 ms | 414 / 428 ms |
| WB stop Compare, median / p95 | 687 / 793 ms | 542 / 789 ms |
| WB stop demo, median / p95 | 509 / 899 ms | 420 / 505 ms |

The 10 s runs sample animation frames containing a draw, counting a split pair once. The pan uses repeated arrow inputs and the divider sweeps in 3 percentage point increments. Idle rendering stopped in both builds. Both exceeded the trial frame budgets on SwiftShader. With 15–25 intervals per run and variable host load, the lower medians do not establish a speedup. These figures do not measure display presentation time. Physical desktop GPU results and the default quality decision remain pending.

### 2 · Give daylight direction and the bridge depth

- [x] **Exposure and reflections.** Test one coherent sky, sun and ground environment against today's procedural sky, hemisphere fill and steel-only horizon reflection in [viewer.ts](src/viewer.ts) and [lighting.ts](src/lighting.ts). Use a small local [prefiltered environment](https://threejs.org/docs/pages/PMREMGenerator.html) after first paint. Remove overlapping steel highlights and rebalance fill. Compare fixed daylight with one optional low sun angle that rakes across the crossing.
- [x] **Color.** Keep lighting in linear space, color maps in sRGB and normal and roughness data uncolored. Compare the existing output with a fixed [tone mapper](https://threejs.org/docs/pages/WebGLRenderer.html) that preserves bright detail. Use one exposure per lighting preset on both sides. If adding post-processing, apply [output conversion](https://threejs.org/docs/pages/OutputPass.html) once. Preserve source photos, plan sheets, Changes colors and annotations outside the effect. Check the custom sky and unlit indications too. The goal is useful highlight detail on ordinary displays. HDR monitor output is a separate decision.
- [x] **Shadows.** The original 2048² [sun shadow map](https://threejs.org/manual/pages/shadows.html) covered 204 m across, about 10 cm per sample in light space. Try a tighter, stable street-view region with wider coverage retained for Overview. Compare thin arm shadows, curb contacts and clipping at both junctions. Split view originally refreshed shadows for each half. Profile per-condition caching before increasing resolution. Invalidate when sun, visible casters or bridge visibility change.
- [x] **Under the deck.** Compare existing vertex shading with a soft gradient driven by distance to open sky and reflected pavement light. Darken the beam intersections, soften the transition toward the opening and retain detail on the columns. Avoid doubling the existing contact decals. Use the offline trial below if this still looks flat.

**Exit** when the bright opening, shaded beams and dark signal housings all retain detail at EB stop. Check the reverse direction, the night preset and dragging the divider. Keep neutral daylight as the default. This is the first point to choose between a better interactive scene and immediate presentation renders.

### 3 · Finish the structures people see up close

- [x] **Pole A and the island.** Refine mast collars, bracket joints, sign backs and edge highlights. Show the distinction between galvanized metal, painted housings, shaded lens interiors and clear lens covers. Inspect from behind at Channel. The existing model already has bolts, visors and access covers. Spend geometry on visible silhouettes and use surface maps for tiny seams.
- [x] **Bridge.** [Bridge beams and columns](src/bridge.ts) originally reused the curb map. Give them oriented formwork, subtle pores, changes between pours and restrained runoff below edges. Inspect the fascia stripe, beam seats and column feet in side light. Preserve the sampled profile and support positions.
- [x] Reuse repeated parts and simplify distant decorative detail. Keep illustrative pieces separate from measurement and sight-line geometry. Carry improvements across both junctions using the same equipment builders.

**Exit** when an unlit lens stays distinguishable from a lit one, signs remain legible, close connections look supported and inspection still returns the right IDs. Check the proposed H and R arrows and the shadow of each layout separately.

### Daylight and structure review

Work started at `ca2d937`. The saved Phase 1 frames in `visual-review/after/` and the production build use the same reset cameras and traffic settings. The local gallery in `visual-review/phase3/index.html` includes the finished screenshots and a before-and-after slider. These captures are local working files and stay out of the viewer and Git.

- **Daylight.** The first ACES trial in `sun-trial/` softened bright areas but left a pale sky and overly dark signal backs. The accepted version changes the sky gradient and painted finish. It uses fixed ACES exposure of 0.98 by day and 1.10 in **Tools → Low sun**. Low sun is optional, shares as `low=1` and carries an illustrative label into a saved PNG. Night retains the original output conversion. Source photos, sheets, Changes tints, measurement marks and lit indications bypass tone mapping.
- **Reflections.** After the first frame the viewer prefilters the sky and ground for glossy equipment only. Direct sunlight and reduced hemisphere fill serve the rest of the scene. The old steel-only highlight is gone. The sky and sun share a direction. The reflection is a distant approximation, so adjacent signs and girders do not appear in it. Keeping the probe off the ground materials avoids adding environment lookups across most of the frame.
- **Shadows.** Each 2048² map covers 134 m at street level and 204 m overhead. The street footprint follows the junction and stays fixed through the island walk. The two layouts can retain separate maps. Changes reuses the proposed slot. Sun direction, bridge visibility, camera region, photo mode and the caster set determine when to redraw. A larger depth offset reduced false striping across the fascia and yellow borders at shallow angles. Thin brackets and the edges of deep shadows still show some aliasing.
- **Bridge.** At EB stop, compare the opening and the rows of columns on either side. The shaft faces vary with the opening direction, the cap joints are darker and the pavement contributes a warmer tone near the foot. The new 512² formwork colour and normal maps follow the girder, cap and shaft faces. Neither the profile nor the 37 column locations changed. The walk and the reverse view retain enough separation between supports to keep working in the browser. A separate bake remains optional.
- **Calibration.** The existing southbound photo eye is about 3.24 ft outside the modeled edge and looks west, away from the span. The plan and photo checks constrain the equipment independently. They cannot resolve whether the camera or the reconstructed deck accounts for the missing overhead girders. Keep both inputs unchanged. The extra under-deck shots use independent inspection poses, never a shifted registration.
- **Equipment.** The Channel side shows the rear rails and articulating connections. Pole A shows the tapered arm, collars, bolts and sign fronts. Both H and R show a red left arrow with three dark sections. The shared lens geometry and maps keep highlights on unlit covers separate from emitted light. The hardware details are illustrative and drop out at a distance. The tree line beyond Pole A remains the clearest break in the scene.

For a repeat, run the [production review](#repeat-locally) with a fresh label. Add `node scripts/visual-review.mjs LABEL details` for the 12 credited PNGs, including the two low-sun approaches, both sides of Pole A and the H/R close-ups. The inspection poses are recorded in metres in that script. See [assumptions](ASSUMPTIONS.md) for the modeling choices.

#### Desktop checks and measurements

The data check, production build and PDF audit passed. The audit covered all 12 arm tips and 34 head symbols. All 13 browser tests passed across runs, including the unchanged WB pavement comparison at 35% and 65%. A cold-load timeout required a repeat of the low-sun test. It counted two deck shadow passes on the change of sun direction, zero additional passes during divider moves and two more on return to Overview. Both GLBs validated without errors or warnings, the KML was unchanged and the standalone viewer opened with networking disabled.

The three columns below use the same 1480 × 860 Chromium 160.0.8195.19 benchmark on an Intel Core i7-9700K host with ANGLE Vulkan SwiftShader. See the local `metrics.json` files in `visual-review/phase1/`, `phase3/` and `phase3-repeat/`. The repeat used the same production build after the first cold median exceeded the 15% investigation threshold.

| Measurement | Phase 1 | Phases 2–3 | Phases 2–3 repeat |
| --- | ---: | ---: | ---: |
| Cold controls, median of three | 4.425 s | 6.639 s | 4.962 s |
| Initial transfer | 639,304 B | 642,100 B | 642,100 B |
| Optional images | 2,909,569 B | 2,909,569 B | 2,909,569 B |
| Standalone HTML | 5,549,691 B | 5,556,953 B | 5,556,953 B |
| Estimated material textures | 50.61 MiB | 51.77 MiB | 51.77 MiB |
| WB stop pan, median / p95 | 438 / 544 ms | 506 / 674 ms | 448 / 490 ms |
| WB stop Compare, median / p95 | 573 / 857 ms | 561 / 778 ms | 536 / 766 ms |
| WB stop demo, median / p95 | 466 / 699 ms | 473 / 563 ms | 467 / 516 ms |

Idle rendering stopped. The repeat cold median was about 12% above Phase 1. The first set of three cold loads ranged from 4.81 to 11.47 s. That spread and the 17–23 samples per motion run limit performance conclusions. Software rendering remains well above the frame budgets. Material estimates exclude the filtered reflection render target and the second shadow map used by Compare. Keep a physical desktop GPU run open.

### 4 · Make the road continue beyond the intersection

- [x] Start with the vanishing points at Pole A and NB stop. [The six approaches](src/approaches.ts) originally faded into the 2022 aerial and [the distant trees](src/trees.ts) formed a ring of 560 planes. Break up the skyline along road corridors and layer the verge, distant pavement and tree groups so roads recede naturally. Use gentle distance haze only beyond the review area.
- [x] Keep all 80 measured tree envelopes and 18 building footprints. Vary branch openings, leaf clusters, grass edges and near-tree contact shade. Add window recesses, roof shadows and muted reflections to the most visible generic buildings. Try sparse background silhouettes of utilities only where supported by the photos, clearly illustrative and outside review geometry.
- [x] Test street and overhead separately. Avoid sharp steps into blurry aerial pixels, trees across travel paths and sudden changes during the island walk. Keep inferred context out of Site plan, photo masks and review exports. Stop painted markings at the source limits.

**Exit** when the road reads as continuous from all four driver presets and the background stays secondary to the signals. Confirm aerial registration and tree dimensions still pass.

### 5 · Night and movement

- [x] Revisit night exposure after daylight materials settle. Shape lamp falloff, keep illuminated and unlit lenses distinct, and test a narrow reflection on paint and steel. Keep lamp pools illustrative. Try restrained glow only if the light source remains readable.
- [x] Improve the existing three vehicle forms with curved panels, wheel wells, glass reflections and grounding. Improve the close pedestrian's proportions, foot placement and contact shadow. Inspect starts, stops and the nearest pass on the island walk and in the demo. Keep the camera stable and reduced-motion behavior intact.
- [x] For a presentation shot, test low sun or damp pavement separately. Limit reflections to appropriate surfaces. Try roughness variation before a second reflected camera. Reserve volumetric shafts for a shot where the bridge actually interrupts the light. Puddles would imply unverified drainage, so keep them out of normal review.

**Exit** when static day and night still work without the demo, the optional 52 s example restores the original signals on exit, and the route stays smooth. Keep the illustrative timing notice, traffic off by default and H/R left arrows red.

### Approach and movement review

The working tree started at `d71e2b1`. Open `visual-review/phase5/index.html` locally for the desktop frames, Phase 3 comparison slider and scrubbers for the 16 s island walk and 52 s demonstration. These review files stay outside Git and the viewer. The [repeat procedure](#repeat-locally) now includes SB stop. Run `node scripts/visual-review.mjs LABEL cycle` for the traffic sequence and `node scripts/visual-review.mjs LABEL presentation` for credited PNGs at matching cameras.

- **Approaches.** At Pole A and WB stop, follow the verges past the last painted segments. The road now recedes between groups of trees. At NB and SB stop, the nearest crowns frame a gap along the frontage road. At EB stop, the road is visible through the span. Simply continuing the straight axes would have placed surveyed trunks on the eastern and southern extensions. The [new sections](data/approaches.json) follow the general bend seen in the aerial and narrow beyond the review area. All six strips clear the measured trunk centers. No paint, curb, signal, bridge or camera records changed.
- **Surroundings.** The first trial in `approach-trial/` left a dark seam at the horizon and a background pole touching a signal in projection. The final street views blend the distant sky earlier, add lower plants and start the utility silhouettes farther back. Overview retains the registered aerial, all 80 measured crowns and 18 building footprints. Haze, the extra tree groups and utilities are confined to perspective views. Site plan, photo masks and GLBs omit the backdrop. The two fixed photo poses still show the known discrepancy at the southbound deck edge. The windows and vegetation are generic, and areas between buildings still show soft aerial pixels.
- **Night.** Compare the highlight along the arm and the edge of the lamp at Pole A with the Phase 3 frame. A small halo and a warmer cone leave the emitting surface visible. White paint and steel have narrower highlights. Switching back restores daylight roughness. The separate presentation study uses Low sun on dry pavement at WB stop. No rain, standing water, light shafts or extra camera pass were needed.
- **Movement.** The three vehicle forms share curved panels, recessed wheel wells, rolling spokes and the sky reflection used by the static hardware. The first pass exposed the background above the tires. A dark inner liner now closes those openings. The close pedestrian has separate shoe contacts, a shorter first and last step, and legs that bend to reach each landing. Both crossings keep their original endpoints. The fixed camera, reduced-motion navigation, signal schedule and red H/R arrows are unchanged. The actors are still simplified, with soft contact shading and visible resets at the limits of the example.

#### Phase 4–5 desktop checks and measurements

All 14 tests passed across runs. A test caught the first haze implementation leaving a fog object in Overview. The final viewer removes it outside street views. The suite checked the aerial tie points, crown dimensions, the unchanged WB stop comparison patch at 35% and 65%, and the materials of the 18 circular lens groups and crossing indication after stopping the demo. Both walkers kept a planted foot at 1,001 samples per path. The 59 demo captures include identical first and last frames. The local gallery also loaded all 33 walk samples and ten comparison pairs.

The data checks, production build, PDF audit and offline export passed. The audit checked 12 arm tips and 34 head symbols. The offline viewer opened with networking disabled. Both GLBs validated with zero errors or warnings and contained no backdrop geometry. The KML in the KMZ matched the previous build byte for byte.

The table compares a fresh run of the saved Phase 3 build with two runs of the updated build. All used the Intel Core i7-9700K, Chromium 160.0.8195.19 and ANGLE Vulkan SwiftShader at 1480 × 860 and scale 1. Local reports are in `visual-review/phase3-control/`, `phase5/` and `phase5-repeat/`.

| Measurement | Phase 3 control | Phases 4–5 | Phases 4–5 repeat |
| --- | ---: | ---: | ---: |
| Cold controls, median of three | 5.104 s | 6.369 s | 5.349 s |
| Initial transfer | 642,100 B | 648,417 B | 648,417 B |
| Optional images | 2,909,569 B | 2,909,569 B | 2,909,569 B |
| Standalone HTML | 5,556,953 B | 5,577,353 B | 5,577,353 B |
| Estimated material textures | 51.77 MiB | 52.13 MiB | 52.13 MiB |
| WB stop pan, median / p95 | 532 / 670 ms | 577 / 638 ms | 584 / 756 ms |
| WB stop Compare, median / p95 | 649 / 710 ms | 717 / 1,010 ms | 681 / 904 ms |
| WB stop demo, median / p95 | 548 / 623 ms | 636 / 755 ms | 611 / 813 ms |

Idle rendering stopped. The initial cold median increased by about 25% over the control. The repeat reduced that gap to 5%, with median motion intervals 5–12% longer than the control. Compare and demo p95 intervals remained higher in both runs. Each ten-second run provided only 14–19 frames, so p95 represents the slowest frame. Physical GPU testing remains open, particularly for divider drags and playback.

### 6 · High-detail rendering and baked light

The useful idea in the supplied lighting breakdown is the division of work. Compute light bouncing between fixed surfaces once, store it in a texture called a lightmap, then draw direct sunlight, shadows and reflections as the viewer runs. This is most promising under the bridge, where the sky is blocked and bounced light matters. A single daylight bake loses its value when the sun moves or the deck disappears in Site plan.

- [x] **One matched render.** Start from the generated Proposed GLB and the Channel camera. [The export](scripts/model.ts) contains the base and one condition. It omits the backdrop, camera, viewer lighting, custom reflections and demo. Transfer the missing context from the same site builder and save camera position, forward/up, projection, viewport crop, sun, material settings, asset versions and revision alongside the render. Check metre scale, axes and screen positions of the pole, ramp and fascia before judging light. Remove duplicated painted-in shade where the renderer computes it.
- [x] **Decide where the result belongs.** Compare one Cycles frame at browser resolution against the best web frame. If the improvement is primarily in the background or surfaces, fix those upstream. If the shade is visibly richer, test a small bake. If only a presentation needs the extra quality, produce paired Existing and Proposed 4K stills from the same camera. Test a short sequence for flicker before rendering the full walk. Include condition, illustrative status and credits.
- [x] **Bake one bay only if justified.** Follow the [Cycles baking workflow](https://docs.blender.org/manual/en/latest/render/cycles/baking.html?highlight=bake) to compute indirect diffuse light offline. Use shared static bridge geometry and neutral pavement. Exclude direct sunlight, surface color, changing equipment, markings and actors. Keep sun shadows and reflections live. Use a padded, non-overlapping lightmap layout matched to the runtime mesh. [Ground UVs](src/surfaces.ts) already use `uv1` for site variation. Preserve it. Check orientation, seams, brightness and whether the old fill or vertex shade needs to be reduced.
- [x] **Keep or discard.** Disable mismatched bakes at night, at other sun angles and when the bridge is hidden. Invalidate on changes to geometry, lighting or material inputs. Reject the bake if it leaves ghost shadows, adds inconspicuous detail or costs too much to distribute. Consider light probes for moving vehicles only if they visibly fail to enter shade. Screen-space ambient occlusion can help small contacts but can produce halos and divider artifacts. Test it separately.

No custom path tracer is planned. Reconsider one only if a repeatable offline bake proves valuable and an existing baker cannot handle a demonstrated requirement.

### Phase 6 review

**Kept the daylight bake on the columns.** The working tree started at `97887ab`. At Channel, the 1480 × 860 desktop viewport contains a 1480 × 744 drawing area starting at y = 77. [The capture](scripts/channel.mjs) records the camera, projection, crop, lights, texture inputs and source revision. After importing the Proposed GLB, [the renderer](scripts/render_channel.py) checked the camera against a fitting on pole A, ramp 3 and the fascia. The largest screen error was 0.00026 px. This measures agreement between renderers, independent of field registration.

Open `visual-review/phase6/index.html` in this working copy to compare the two browser frames, inspect the bridge detail and slide between the 4K stills. Compare `phase5/web.png` with `proposed.png` in that folder for the original lighting study. The Cycles frame shows cooler, brighter outer faces beside a much darker opening. The leading curb also receives more light from the pavement. Thin shadows under the painted bars revealed their WebGL depth offset. The presentation renderer now excludes the flat paint from shadow casting. The browser retains its sharper markings and distance haze. It uses more daylight fill and a stronger contribution on exposed curb faces.

The first bake isolated the opening between bents C and N. Compare the supports on the right of that opening in `pilot-channel.png` and `full-channel.png`. The black patches outside the pilot were unassigned faces. The accepted map covers all 37 shafts so walking through an adjacent bay keeps the same lighting model. See `full-eb.png`, `full-bay.png` and `full-inside.png`. The strongest change is the separation between the outermost shaft and the receding row. The small texture softens fine detail near the cap. Beams and pavement still use approximate fill. No plan coordinates, grades or equipment changed.

The [baker](scripts/bake_columns.py) separates diffuse bounce from a sky-only pass with the sun switched off. Both exclude receiver colour, markings, vehicles and layout-specific equipment. The viewer uses [a separate UV channel](src/bounce.ts) and a single shared material for the two sides of Compare. Changing lighting or hiding the deck restores the original material. Vite checks the [input hashes](data/column-light.json) on start and build. Missing or stale inputs leave both conditions on procedural shading. The 15,733-byte PNG is embedded locally in both editions. Direct sunlight, shadows and reflections remain live. See the [lighting assumptions](ASSUMPTIONS.md#daylight-under-the-bridge).

The static study answered the lighting question. No film, screen-space occlusion or second interactive renderer was needed. The 16 s walk stays interactive. The locally rendered 4K pair keeps the centre ray and vertical field of view, trimming the sides equally for 16:9. Labels and source credits travel with both presentation frames. The backdrop, sky capture and intermediate files stay outside the public viewer and model downloads.

Full-frame denoising stopped on this machine after Cycles had written both 3840 × 2160 buffers. The saved stills use those buffers with Open Image Denoise on the CPU in a separate step, then AgX and the Blender credit stamp. Existing used 8 samples and Proposed used 12. The repeat script renders four overlapping regions with a 64 px margin on interior edges. It denoises each region before compositing and applying the display transform. A 960 × 540 trial checked the assembly and framing. Small differences in grain are expected.

The data check and production build passed. All 20 Playwright tests passed across runs, including the WB stop pixel comparison, the layout of all 148 column faces and the lighting switches. Two navigation tests and the timed walk needed separate runs during offline rendering. The PDF audit covered all 12 arm tips and 34 heads. A fresh capture reproduced the sky and the full column bake byte for byte. The 5,609,548-byte offline HTML opened with the network disabled. Both GLBs passed validation with zero errors and warnings. Image packing order changed, but the mesh buffers, individual images and other glTF records matched the previous export. The KMZ contained identical KML.

#### Repeat the Channel render

Use the normal project setup, including Playwright Chromium and pyproj. Only offline rendering and rebuilding the accepted lightmap need the Blender Python package. The commands below use a separate Python 3.11 environment. Keep the viewer’s regular Python environment active for the export.

```sh
npm run build
npm run export
node scripts/channel.mjs
python3.11 -m venv visual-review/cycles
visual-review/cycles/bin/python -m pip install bpy==4.5.3 Pillow
visual-review/cycles/bin/python scripts/render_channel.py proposed --samples 8
visual-review/cycles/bin/python scripts/render_channel.py existing --uhd --samples 8
visual-review/cycles/bin/python scripts/render_channel.py proposed --uhd --samples 12
```

The captures and settings are written under `visual-review/phase6/`. A fresh capture replaces the current web reference. Save a copy first for a before-and-after comparison. Use `visual-review/cycles/bin/python scripts/bake_columns.py --trial` for the one-bay texture or omit the flag to inspect the full texture. Use `--accept` to regenerate the viewer PNG and manifest from the current export and capture. Restart Vite after changing bake inputs. Check the application again in Channel, EB stop and Compare, including switches to Low sun, Night and Site plan.

## How to judge and ship each phase

**Protect the comparison.** Keep [plan facts and attribution](SOURCE_DATA.md) separate from [visual assumptions](ASSUMPTIONS.md). Preserve condition, equipment type, ID, sheet, plan feet and conversion to Three.js metres. Preserve the four existing comparison modes and shared camera URLs. Check sheets 24–27 for equipment, 38–41 for surfaces, and 23, 28 and 67 for relevant details. Review any deliberate geometry change against the [selected sheets](data/reference/SH249_Select_Sheets.pdf), run the PDF audit and update the affected tests. This remains an illustration for review.

**Measure before expanding.** The original baseline recorded 638,555 bytes for opening Overview, 5,548,216 bytes for standalone HTML and a 4.06 s median to controls in Chromium with SwiftShader. A prior 256 × 128 environment trial took 5.52 s to controls. These are historical software-rendered observations. They justify checking startup cost and provide no desktop GPU frame rate.

- Use the same named GPU, CPU, browser, viewport and scale for before and after. Report median time to usable controls over three cold production loads, initial transferred bytes, optional bytes, standalone file size and estimated texture memory separately. Record median and 95th percentile frame intervals over repeatable 10 s pans, divider drags and demo playback. Count a split pair once. Check idle rendering stops.
- Suggested trial targets are a 95th percentile interval below 33 ms in a normal street view and 50 ms in Compare on the chosen desktop. Investigate cold opens or interaction times more than 15% slower than baseline. These are proposed decision thresholds. If the baseline already misses them, prioritize responsiveness and keep expensive effects optional. There is no fixed 10 MB ceiling.
- A 2048² RGBA8 map with a full mip chain is about 21 MiB in [uncompressed texture memory](https://threejs.org/manual/pages/textures.html). Three such maps cost about 64 MiB before shadows or render targets. Reuse tiles and load larger sets on demand. Consider [KTX2](https://threejs.org/docs/pages/KTX2Loader.html) if memory warrants the added local decoder and packaging work.
- Keep all runtime resources local. [The offline exporter](scripts/export.mjs) inlines imported assets and expects HTML, JS and CSS only. Exclude optional large sets from that build unless deliberately embedded. On a missing asset, use the same procedural fallback on both sides. Record source, scale, modifications, license and credits for every adopted asset. Keep raw scans, binary scenes and generated outputs out of Git.

**Verify the result.** Run `npm run check`, `npm run build` and `npm test`. On desktop, inspect full frames and motion at both junctions, Overview, Compare, Changes, sheet 40, photo alignment and a credited PNG. Preserve the [existing pixel comparison](tests/preview.spec.ts) across the 160 × 60 px WB stop patch at 35% and 65%. After asset or export changes run `npm run export`, verify offline operation with networking disabled, inspect both GLBs and check the KMZ. Local work requires no publishing step.

## Next session

> The visual update is complete. Rebuild the daylight map if the bridge or lighting inputs change. Field calibration and physical GPU measurements remain separate open questions.

At the end of each session, mark only accepted items, update the next action above and leave a short entry below. Include the revision, views compared, evidence location, results, rejected alternatives and remaining uncertainty.

| Session | Decision and evidence | Next action |
| --- | --- | --- |
| Planning | Reviewed the gallery, desktop captures, both local photos, render and export paths at `8a502c1`. No visual changes. | Phase 0. Physical desktop GPU results remain open. |
| Reference archive | Saved six user-supplied PNGs locally and verified each against its attachment by SHA-256. The three scene images are 3840 × 2160. | Phase 0. Use the reference table to guide the first comparison. |
| Phases 0–1 on `742a8c5` | Saved reset views, photo pairs, motion samples and software timings in `visual-review/`. Selected the procedural normal tile over the original and sampled road. Checked Channel, WB stop, both walks, Pole A and the bridge. | Phase 2 daylight. Revisit bridge framing and obtain a physical GPU run. |
| Phases 2–3 on `ca2d937` | Compared both junctions, the island walk, H/R, night and matched photo poses. Kept the interactive daylight and bridge shading. See `visual-review/phase3/`. | Phase 4 approaches. The southbound photo discrepancy and physical GPU timings remain open. |
| Desktop review on `ca2d937` | Verified the 12 credited screenshots, nine comparison pairs and cached low-sun shadows. Repeated the desktop timings. | Keep future visual work desktop-only, beginning with Phase 4. |
| Phases 4–5 on `d71e2b1` | Reviewed four approaches, Overview, photo pairs, night, Low sun and both motion sequences in `visual-review/phase5/`. Replaced straight extensions that crossed measured trunks. Kept dry lighting and the original 52 s schedule. | Optional Phase 6 Channel still. Check Compare and demo timing on a physical GPU. The southbound photo discrepancy remains open. |
| Phase 6 on `97887ab` | Matched Channel in Cycles, tested one bay, then kept a shared daylight map for 37 columns. Compared Channel, EB stop and under-deck views in `visual-review/phase6/`. | Visual work complete. The southbound photo discrepancy and physical GPU timings remain open. |
