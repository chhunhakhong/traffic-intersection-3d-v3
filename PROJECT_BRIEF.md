# SH 249 at Spring Cypress Road

Build an interactive, reusable visualization of the SH 249 diamond interchange at Spring Cypress Road, CSJ 0720-03-153. The audience is civil engineers comparing a proposed signal upgrade with plan-existing conditions.

## Design direction

Keep engineering inputs editable and traceable to plan sheets. Generate geometry in Three.js and use React for controls. Support both frontage roads with consistent viewing angles so changes can be inspected at driver height, from the sidewalk and overhead. Use realistic materials and lighting with a separate, legible change view. Preserve the option to load a second site without rewriting the renderer.

Prioritize fast opening and responsive navigation on desktop. The web viewer and offline HTML may exceed 10 MB. Track their sizes separately and measure frame rate on named hardware before making performance claims. Keep the workflow local and static. Keep raw elevation tiles and heavy reference materials out of the build.

The [visual maintenance guide](VISUAL_PLAN.md) covers the Three.js rendering pipeline and locally packaged assets. About 200 MB is acceptable for the full high-detail experience. Keep one viewer with the existing comparison controls and optional tools. Preserve the standalone HTML and avoid requiring Blender or Unreal Engine. Use the existing street photos without collecting new ones or recreating individual businesses. Focus visual design, performance and screenshot review on desktop only.

Check placement against plan vectors. Document deviations and uncertain dimensions. Any illustrative timing or queue behavior must be labeled. This is a visualization for review and learning, with no survey, traffic analysis or construction certification.
