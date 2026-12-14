# Intersection study · V2

Build an interactive, reusable visualization of the SH 249 diamond interchange at Spring Cypress Road, CSJ 0720-03-153. The audience is civil engineers comparing a proposed signal upgrade with plan-existing conditions. The original Blender project remains available as a separate benchmark.

## Design direction

Keep engineering inputs editable and traceable to plan sheets. Generate geometry in Three.js and use React for controls. Support both frontage roads with consistent viewing angles so changes can be inspected at driver height, from the sidewalk and overhead. Use realistic materials and lighting with a separate, legible change view. Preserve the option to load a second site without rewriting the renderer.

Keep the default workflow local, static and lightweight. Target less than 10 MB on first load and measure frame rate on named hardware before making performance claims. Avoid raw elevation tiles and Blender dependencies. Keep heavy reference materials out of the build.

The first milestone is a convincing southbound close-up that also agrees with the plan overhead. Use the original images for visual comparison and plan vectors for placement checks. Document deviations and uncertain dimensions. Any illustrative timing or queue behavior must be labeled. This is a visualization for review and learning, with no survey, traffic analysis or construction certification.
