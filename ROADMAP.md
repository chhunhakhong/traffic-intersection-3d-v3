# Development roadmap

## Foundation complete

- Independent local repository, editable pole and head records, original PDF and compact references.
- Both frontage roads, existing and proposed layouts, orthographic cameras, pole registration checks and automated browser coverage.
- Southbound desktop and mobile reference images from commit 6e2c669 in data/reference/foundation.

## Southbound prototype complete

- Audited six arm tips and seventeen housing centers and facings on sheets 24 and 26. Corrected the southbound records, separated mounting stations from housing centers and added reproducible overlays and residuals.
- Built proposed pole A with tapered steel, foundation, hardware, visors, signs, luminaire and radar. Shared the assembly with B and C. Added proposed pedestrian pedestals D–J, concrete surfaces, daylight, shadows and lightweight context.
- Rebuilt the northwest return and proposed Type 22 island. Checked sampled sheet 40 paint, restored raised markers and compared existing and proposed overhead views. Checked southbound placement against the plan sheets and reviewed driver views.
- Added Pole A, WB stop, SB stop and Island presets. Verified driver height, head offsets, condition isolation, draw calls and framing on desktop, portrait and landscape screens. The static build loaded under a subdirectory with about 3.86 MB of uncompressed assets. Hardware frame rates remain unmeasured.

## Static comparison complete

- Extended the audit to sheets 25 and 27. Checked 12 arm tips and 34 housing centers and facings across both conditions. Added radar overlays on the proposed signal sheets and curb overlays for sheets 40 and 41.
- Replaced stepped surface meshes with compact curb rings. Added both median crossings, channel paths, nine ramp runs, 19 warning pads and selected width and contrast adjustments. Verified the source mapping for 157 white lines.
- Added existing and proposed pedestrian faces, street and lane signs, push buttons, cabinets, retained roadside equipment and the northbound mast assemblies. Kept H and R static because sheet 28 shows two red-arrow labels.
- Added a profiled SH 249 deck, 17 girders, five support rows, abutments, barriers and approach banks. Extended the building and tree context to both sides. Added four driver and three pedestrian presets with consistent viewpoints across layouts.
- Added Changes, pole inspection, shareable presets and collision handling for labels. Verified desktop and mobile views, layout switching and camera resets. Plan hides the bridge for pavement review.
- A Chromium test served the production build under /study/ with all six requests local and 2,452,953 decoded bytes. The proposed Plan view used 106 draw calls in the Playwright software renderer. The draw-call test is a regression check. Hardware frame rates remain unmeasured.

## Visual review and access complete

- Removed perspective fog and adjusted surface contrast, the aerial background and portrait framing. Overview opens on both junctions.
- Rebuilt pavement polygons from sheets 38–41. Preserved the interior contours of lettering, sampled curved arrows and dotted guides, reviewed stripe widths and separated proposed contrast paint. Added data tests for all 32 ONLY markings and 58 arrows across both layouts.
- Added GitHub Pages publishing, a self-contained HTML viewer, separate GLBs, a Google Earth KMZ and a nine-image README gallery. The standalone build includes the optional sheet and photo layers. Local viewing stays independent of publication.
- Added plain-language presets, fullscreen, camera sharing, an adjustable before-and-after divider and a seven-stop presentation with manual steps or autoplay.

## Engineering review tools complete

- Added registered excerpts from sheets 24–27 and 38–41 with opacity control and horizontal measurements in feet and metres.
- Extended inspection to individual vehicle heads and pedestrian equipment. Added preset sight-line checks from all four driver positions and two approximate Mapillary photo overlays.
- Added night lighting, camera transitions and an optional traffic demonstration with through lanes, short queues, pedestrian crossings and changing displays. The example cycle is illustrative. H and R remain red.

## Next milestone · Field and plan validation

Repaired the camera projection for both street photos using the bundled crop and fixed lens calibration. Added bridge occlusion and checked visible pole landmarks on desktop and mobile. The plan and field hardware still differ in places.

Corrected the NAIP ground plane to preserve the 2000 × 1340 image proportions. Checked road continuity in desktop and mobile overhead views and added a registration test at the plan origin and poles A and K. The illustrative tree line now appears only in perspective views.

1. Verify remaining inferred curb limits, Type 5 transitions, lane signs and uncertain paint treatments against additional source material.
2. Obtain a confirmed phase and timing plan, including H/R, before modeling documented operations. Extend the demonstration to turns and continuous journeys between junctions.
3. Review overlay alignment and visibility against more field photographs. Record the hardware and camera preset for each frame-rate measurement.

## Longer term

- Test the data and renderer split with a second documented intersection. Keep site-specific geometry and assumptions separate.
- Expand accessibility testing on physical phones and tablets. Collect feedback from reviewers and first-time visitors.
