# Development roadmap

## Foundation complete

- Independent local repository, editable pole and head records, original PDF and compact references.
- Both frontage roads, existing and proposed layouts, orthographic cameras, pole registration checks and automated browser coverage.
- Southbound desktop and mobile reference images from commit 6e2c669 in data/reference/foundation.

## Southbound prototype complete

- Audited six arm tips and seventeen housing centers and facings on sheets 24 and 26. Corrected the southbound records, separated mounting stations from housing centers and added reproducible overlays and residuals.
- Built proposed pole A with tapered steel, foundation, hardware, visors, signs, luminaire and radar. Shared the assembly with B and C. Added proposed pedestrian pedestals D–J, concrete surfaces, daylight, shadows and lightweight context.
- Rebuilt the northwest return and proposed Type 22 island. Checked sampled sheet 40 paint, restored raised markers and compared existing and proposed overhead views. Reviewed the model against the PDF and V1 southbound comparison and driver images.
- Added Pole A, WB stop, SB stop and Island presets. Verified driver height, head offsets, condition isolation, draw calls and framing on desktop, portrait and landscape screens. The static build loaded under a subdirectory with about 3.86 MB of uncompressed assets. No hardware frame-rate benchmark yet.

## Static comparison complete

- Extended the audit to sheets 25 and 27. Checked 12 arm tips and 34 housing centers and facings across both conditions. Added radar overlays on the proposed signal sheets and curb overlays for sheets 40 and 41.
- Replaced stepped surface meshes with compact curb rings. Added both median crossings, channel paths, nine ramp runs, 19 warning pads and selected width and contrast adjustments. Verified the source mapping for 157 white lines.
- Added existing and proposed pedestrian faces, street and lane signs, push buttons, cabinets, retained roadside equipment and the northbound mast assemblies. Kept H and R static because sheet 28 shows two red-arrow labels.
- Added a profiled SH 249 deck, 17 girders, five support rows, abutments, barriers and approach banks. Extended the building and tree context to both sides. Matched four driver and three pedestrian presets to the benchmark.
- Added Changes, pole inspection, shareable presets and collision handling for labels. Verified desktop and mobile views, layout switching and camera resets. Plan hides the bridge for pavement review.
- A Chromium test served the production build under /study/ with all six requests local and 2,452,953 decoded bytes. The proposed Plan view used 106 draw calls in the Playwright software renderer. The draw-call test is a regression check. Hardware frame rates remain unmeasured.

## Next milestone · Engineering review tools

1. Add optional registered plan layers and point-to-point measurements, with clear sheet and unit readouts.
2. Refine the remaining inferred curb limits, Type 5 transitions, lane signs and paint treatments as better evidence becomes available. Confirm the H/R sequence before adding animated indications.
3. Extend selection from mast poles to pedestrian equipment and individual heads.

## Future work

- Explore night lighting and camera transitions.
- Derive lane paths, turns, queues and pedestrian crossings. Separate illustrative timing from documented phasing.
- Compare both versions on the same hardware and viewpoints before considering publication.
