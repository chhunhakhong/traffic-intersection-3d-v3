# SH 249 at Spring Cypress Road · Visual improvement plan

**Milestones 1–5 complete.** The next review is a desktop GPU check of night lighting, navigation and motion. The measurements below use software rendering. Keep the existing camera IDs, plan records and local-only runtime.

## Design decisions

- **One viewer.** Keep Existing, Proposed, Changes and Compare in their current roles. Keep Site plan as a camera preset. Use the existing Tools menu, Labels toggle, Tour and fullscreen controls. A person comparing two layouts should be able to change lighting or hide labels without changing their view or losing their selection. No separate presentation or engineering mode.
- **Desktop first.** A larger download is acceptable when the improvement is visible and the viewer still opens and responds comfortably on desktop. There is no 10 MB ceiling. Keep current mobile tests and take simple responsive fixes as opportunities arise. Skip a dedicated mobile redesign.
- **Simple surroundings.** Use the existing tree measurements, building footprints, aerial and two photo overlays. No additional site photography, business reconstruction, storefront branding or detailed commercial lots. Spend effort on the road, bridge, signals and visible edges of the site.
- **Preserve the comparison.** Share lighting, surroundings and surface treatment across layouts. Keep the camera, lens and texture coordinates fixed when switching. Differences should come from the project records. Keep Changes colors, plan excerpts and photo overlays readable and faithful to their source colors.

## Desktop review views

Capture matching before and after images from a reset camera at a consistent desktop viewport, such as 1480 × 860. Save baselines outside `test-results/` before rerunning Playwright, which clears that directory. Use the gallery in [README.md](README.md) for orientation.

| Preset | What to inspect |
| --- | --- |
| Pole A | Steel highlights, lenses, sign lettering, pole bases and distant tree silhouettes. Repeat at night. |
| Driver (`WB stop`) | Pavement at a shallow angle, signal contrast, horizon and continuity across the Compare divider. |
| Pedestrian (`Crosswalk`) | Slab joints, curb faces, paint, warning pads, bridge shade and the far sidewalk. |
| Overview | Both junctions in one frame, bridge ends, aerial seams and repeating textures. |
| Site plan (`Plan`) and Northbound | Check sheet alignment, labels, Changes colors and whether improvements carry across to the second junction. |

## Implementation order

### 1. Pavement and concrete

- [x] Capture the desktop baseline and record opening measurements before changing rendering. Start in `src/surfaces.ts`. Keep the existing plan polygons, elevations, paint boundaries and cameras fixed.
- [x] Give roadway concrete, sidewalks, curb faces, grass and striping distinct finishes. Keep fine aggregate at close range and add broader, subtle tone and roughness variation that survives at driver distance. Use the existing world scale and give vertical curb faces texture coordinates that vary with height.
- [x] Try subtle joint shading, wear along the pavement edges and slight variation in paint reflectivity. Keep warning tiles distinct, lettering crisp and black contrast markings legible. Avoid invented damage, prominent tire tracks or aging that implies a change in project scope.
- [x] Compare procedural detail with small, reusable local material maps where helpful. Check for visible tiling overhead and shimmer while orbiting. Use deterministic placement so the surface stays still across comparisons.

**Done when** the crosswalk has visible material depth, the driver view reads cleanly toward the horizon, and switching or dragging Compare introduces no shift in shared pavement detail. Review this pass before changing the lighting so its effect is easy to judge.

#### Milestone 1 review

Compared reset views at 1480 × 860 before any lighting changes. The crosswalk and turn lane show grain on the paint, lighter sidewalk panels and shaded curb faces without vertical streaks. The first pass repeated a conspicuous grass pattern overhead. A larger, lower-contrast tile reduced that effect. Six successive Crosswalk orbit captures showed no obvious shimmer in the paint or joints. Checked both Pole A layouts, Pole A at night, Overview, Northbound in Changes, both pedestrian crossings and the sheet 40 overlay. Warning pads, letter openings and black contrast strokes remain distinct. The existing aerial cutoffs and bright night poles remain for later milestones.

The viewer builds four small detail maps once per site and shares a single non-repeating roughness and shading map. This keeps fine grain local while avoiding a repeating pattern of broad stains. No new image downloads, plan edits or changes to surface elevations, cameras or lighting. The desktop test compares a 160 × 60 px patch across a WB stop joint. Existing, Proposed and Compare at 35% and 65% produced identical pixels. It also checks the vertical texture span on both sets of 6 in curb faces. The PDF vector checks passed, the offline HTML opened with networking disabled and both GLBs passed glTF validation without warnings or errors.

| Local production preview | Before | After |
| --- | ---: | ---: |
| Initial Overview transfer, bytes | 628,709 | 630,070 |
| Standalone HTML, bytes | 5,521,483 | 5,523,455 |
| Navigation to enabled controls, median of three fresh browser contexts | 3.30 s | 3.24 s |
| Crosswalk orbit, 12 updates | 652 ms | 608 ms |
| WB stop divider, 10 updates | 767 ms | 777 ms |
| WB stop demo, 12 frames | 531 ms | 505 ms |

Chromium 160.0.8195.19 with SwiftShader on a four-vCPU Intel Core i7-9700K VM, device scale 1. Transfer sums browser Resource Timing transfer sizes for the navigation, JS, CSS and aerial. Interaction rows give mean intervals between scene renders, counting each pair of Compare renders once. These short software-rendered samples are regression checks only. Check motion and shimmer on a physical desktop GPU before drawing performance conclusions.

### 2. Daylight, equipment and bridge

- [x] Tune sun, sky, exposure and indirect light in `src/viewer.ts`. Test a compact local environment for reflections. Add soft contact shading at bases, curb edges and column feet. Check both junctions before increasing shadow resolution.
- [x] In `src/equipment.ts` and `src/roadside.ts`, refine galvanized steel, black housings, visor depth cues, lens faces and sign lettering. Prioritize visible material differences at Pole A. Keep the generated assemblies, IDs and mounting stations.
- [x] In `src/bridge.ts`, vary the concrete finish on the deck, beams, barriers and columns. Make the underside darker near beam intersections while keeping equipment beneath the bridge visible. Preserve the sampled deck profile.
- [x] Check that lighting adjustments leave the sky, photo backdrop, plan sheets and comparison highlights correctly exposed. Try more expensive effects only if the simpler pass leaves a visible problem.

**Done when** poles and columns appear grounded, the bridge has readable depth, and the signals remain easy to distinguish in sunlight and shade.

#### Milestone 2 review

Compared both Pole A layouts, the night preset, both crossings, the northbound approach, Changes, the street photo and sheet 40 at 1480 × 860. The updated lettering fills more of each panel. The visor lips and recessed lens shading separate unlit faces from the housing. The bridge uses the existing profile, concrete grain and local shading around the cap, slab and column connections. Both junctions retained the 2048 × 2048 shadow map. The sky and light levels change independently of the photo and sheet textures.

A 256 × 128 local environment test took 5.52 s to enable controls in the software renderer. Computing the sky and ground colors directly from the reflection angle on steel avoids filtering the environment at startup. Night reflections are subdued. The bright areas near lamps remain for milestone 5.

### 3. Vegetation and aerial transitions

- [x] In `src/context.ts`, vary tree silhouettes, foliage and trunks using a few reusable forms. Retain the 80 recorded tree locations, crown sizes and heights. Keep the illustrative tree line out of Overview and Site plan.
- [x] Break up solid green areas with restrained grass variation. Give existing building shells simple roof edges, muted facade variation and shaded windows. Keep buildings visually secondary.
- [x] Soften the rectangular site boundary by matching ground tones and blending the outer terrain into the registered aerial. Address conspicuous road and bridge cutoffs with simplified context beyond the drawing limits where useful. Keep plan markings inside their source limits.
- [x] Preserve the NAIP image proportions and tie point. Keep all illustrative extensions separate from review geometry, measurements and sight-line checks.

**Done when** the site reads continuously in Overview and the skyline looks natural from Driver and Pedestrian. Confirm the aerial registration test still passes.

#### Milestone 3 review

The first distant tree forms looked angular at driver height. A shared leaf texture now breaks up the skyline and covers curved clusters on the measured trees. The three crown forms use the original locations, radii and heights. The browser checks all 80 records to 0.001 ft and the margin texture against the registered aerial to 0.001 m. Buildings retain their footprints and heights with muted trim, shaded windows and simple roof edges.

The backdrop blends the outside margins into the same NAIP texture and continues six approaches and both bridge ends without extending the paint. Site plan and the closer overhead presets omit the backdrop. Only perspective views include the distant tree line. The transitions are approximate, especially where the aerial shows older pavement. See [assumptions](ASSUMPTIONS.md).

#### Combined desktop review

Compared local production previews of the milestone 1 and milestone 3 builds at 1480 × 860, device scale 1. Both runs used Chromium 160.0.8195.19 and SwiftShader on the same four-vCPU Intel Core i7-9700K VM. Startup is the median of three fresh browser contexts. Interaction times are mean intervals between scene renders, counting both halves of Compare as one update.

| Measure | Milestone 1 | Milestone 3 |
| --- | ---: | ---: |
| Initial Overview transfer, bytes | 630,070 | 633,092 |
| Standalone HTML, bytes | 5,523,455 | 5,532,605 |
| Navigation to enabled controls | 3.07 s | 4.77 s |
| Crosswalk orbit, 12 updates | 598 ms | 595 ms |
| WB stop divider, 10 updates | 703 ms | 616 ms |
| WB stop demo, 12 frames | 492 ms | 453 ms |

Startup remains slower on the software renderer after simplifying the reflection calculation, sharing the foliage and metal textures and overlapping the aerial request with geometry generation. The final three opening times ranged from 4.13 to 4.92 s. The short interaction samples showed no slowdown. Check startup and motion on a physical desktop GPU before drawing performance conclusions.

The shared WB stop pavement patch stayed identical across Existing, Proposed and both divider positions. Reviewed both crossings, four driver views, Overview, both Pole A layouts, night, Northbound Changes, sheet 40 and the northbound street photo. A small depth offset cleared patches of grass showing through the margin in portrait Overview. Reviewed the PDF overlays for sheets 24–27, 38, 40 and 41. The plan inputs and camera records are unchanged.

The data check, production build and PDF audit passed. All nine browser checks passed on the final revision across two runs after the first process stopped following check six. The offline viewer opened with networking disabled. Both GLBs passed glTF validation with zero warnings and errors. The exports omit the backdrop and its illustrative approaches.

### 4. Desktop controls and navigation

- [x] In `src/main.tsx` and `src/style.css`, keep frequent presets one click away. Group remaining cameras by approach and crossing, with clear direction names. Preserve current preset IDs, shared URLs, reset behavior and tour stops.
- [x] Let fullscreen controls recede when idle and return on pointer movement or keyboard focus. Keep active tools, attribution, demo notices and the Compare handle accessible. Add keyboard camera navigation and a screenshot action that retains required credits.
- [x] Try a collapsible location inset for street views showing the camera and facing direction. Reuse plan coordinates. Keep it clear of the signals and comparison divider.
- [x] Keep the draggable divider. Try a momentary Existing preview that restores the prior layout on release or lost focus. Add a short summary of documented changes per junction. Consider paired views only if the divider leaves a clear comparison problem.

**Done when** a reviewer can find any approach, compare from the same position, inspect equipment and share the view without losing orientation. Keep optional controls out of the primary toolbar.

#### Milestone 4 review

The one-click presets cover both junctions, the site plan, island, Pole A and the default driver and pedestrian views. More groups all four approaches and three crossings. The plan-based location map follows the eye and heading, collapses on request and moves across the screen when the divider is near its right edge. The junction summaries give existing and proposed pole IDs and head counts by sheet.

Checked the arrow keys, zoom, preset reset and reopening a shared camera. Holding V or the button in Tools restores the original Compare position on release or loss of window focus. The divider and brief preview covered the comparison without adding paired windows. Fullscreen hides idle controls after 3.2 s while retaining the divider, credits and active notices. Tab restores the controls. Saving a PNG copies the rendered scene, includes the comparison boundary and adds a caption and attribution beneath the frame. Inspected a downloaded northbound photo comparison with its Mapillary source and license.

### 5. Night lighting, movement and tour

- [x] Shape streetlight falloff toward the roadway, reduce bright clipping on poles, tune sign reflections and keep signal glow restrained. Keep night lighting labeled illustrative. Consider alternate daylight angles under Tools after the default day and night views work well.
- [x] Improve the optional demo in `src/demonstration.ts` with reusable sedan, pickup and SUV forms, glass, wheels, shadows, vehicle lights and more natural pedestrian movement. Keep traffic off by default. Consider light background activity as a separate toggle only if useful.
- [x] Smooth stops, starts and tour transitions. Explore a continuous drive or walk between existing viewpoints. Preserve the example timing notice and static H/R indications. Documented turning movements or phase changes require supporting records.
- [x] Add a graphics quality control under Tools only if desktop measurements show a useful tradeoff. Reduce shadow and foliage costs first. Preserve comparison geometry at every setting.

**Done when** the night scene retains detail around lamps, motion conveys scale, and leaving the demo restores the static scene without stray vehicles or changed indications.

#### Milestone 5 review

Compared reset desktop views at 1480 × 860. At Pole A the lamp and nearby steel are now distinct, the mast arm retains a narrow highlight, the sign legends remain readable and the light falls toward the roadway. Checked the northbound driver and westbound Compare views at night. The red lens faces retain their existing emitter pattern. Kept the single daylight angle and left background traffic off to keep both layouts consistent.

The traffic demo builds three shared vehicle forms on first use. Vehicles ease into and out of stops, with brake lights, nighttime headlight patches and soft ground shadows. The walkers bend at the knees and elbows and match their stride to the length of the crossing. A close review at Crosswalk showed the first walker passing through the eye point. A small offset now keeps the walker to one side. The proposed equipment materials, including the pedestrian hand and vehicle lenses, match the pre-demo state after stopping. The signal groups and example cycle are unchanged. H and R retain their red arrows.

The seven-stop tour blends framing and camera position between overhead stops and fades between different projections. Reduced motion skips the tour transitions. The optional walk takes 16 s from Channel to Crosswalk. The browser test compares its endpoint with the reset camera. Dragging or using an arrow key interrupts the walk.

#### Local checks for milestones 4 and 5

Compared the production previews on the same four-vCPU Intel Core i7-9700K VM with Chromium 160.0.8195.19, SwiftShader, 1480 × 860 and device scale 1. Transfer includes the page, JS, CSS and aerial. Cold open is the median of three fresh browser contexts. Interaction values are mean intervals between rendered updates, counting a pair of Compare renders once.

| Measure | Milestone 3 baseline | Milestone 5 |
| --- | ---: | ---: |
| Initial Overview transfer, bytes | 633,092 | 638,555 |
| Standalone HTML, bytes | 5,532,605 | 5,548,216 |
| Navigation to enabled controls | 4.51 s | 4.06 s |
| Crosswalk orbit, 12 updates | 590 ms | 560 ms |
| WB stop divider, 10 updates | 596 ms | 617 ms |
| WB stop demo, 12 frames | 476 ms | 449 ms |

The divider sample took about 21 ms longer per update. These short software-rendered samples provide no clear case for a graphics quality setting. Retained the existing shadow resolution, foliage and comparison geometry. Check motion and response on a physical desktop GPU before making performance claims.

The data check, production build, all 11 Playwright tests and the PDF audit passed. Reviewed the gallery, desktop approaches on both sides of the bridge, mobile Overview and Compare, and the overlays for sheets 24–27, 38, 40 and 41. No changes to plan or camera records. The offline viewer completed all seven tour stops with networking disabled and the island walk responded to keyboard interruption. Both GLBs passed glTF validation with zero errors or warnings. The KMZ passed its archive, pole count and pavement polygon checks.

## Verification and handoff

- Run `npm run check`, `npm run build` and `npm test` after changes. Inspect desktop views above, including both conditions and Compare. Test both sides of the bridge. Check keyboard and shared links when controls change.
- Record the initial web transfer and standalone HTML size separately. Compare cold open to usable controls, orbit responsiveness, Compare dragging and demo playback on the same desktop, browser and viewport. Record hardware and camera for frame-rate results. Playwright's software renderer can catch regressions but cannot establish desktop GPU performance.
- If startup or interaction worsens noticeably, reduce the largest costs first. Reuse textures and geometry, load optional web assets on demand and preserve on-demand rendering when idle. Keep all runtime resources local. After asset or export changes, run `npm run export` after building and verify the offline HTML with networking disabled and both GLBs.
- Record asset origins, licenses and redistribution terms in [SOURCE_DATA.md](SOURCE_DATA.md) and update export credits. Put illustrative choices in [ASSUMPTIONS.md](ASSUMPTIONS.md). Existing uncertainties about ramps, paint, hardware and timing remain in force. Check any deliberate geometry revision against the relevant sheets and update its tests.
- As each milestone lands, mark completed items, record the evidence and remaining issues here, and move the next-session pointer forward. Keep generated builds and temporary comparison captures out of version control.
