# Working in this repository

Read README.md, PROJECT_BRIEF.md, SOURCE_DATA.md and ROADMAP.md before changing the model. Continue from the first unfinished milestone. Keep the sibling blender-traffic-intersection project unchanged as a benchmark. Never depend on its paths at runtime.

- Keep plan data in data/, rendering in src/site.ts and src/viewer.ts, and controls in src/main.tsx. Extract focused modules as the scene grows.
- Preserve sheet references, stable IDs and explicit units. Scope IDs by condition and equipment type. Document assumptions separately from plan facts.
- Keep the initial experience static-host friendly. Avoid raw LiDAR, binary Blender files and committed build outputs. Retain attribution when adapting data.
- Run npm run check, npm run build and npm test after changes. Inspect desktop and mobile images for visual changes. Compare altered geometry with plan sheets and update tests with any deliberate data revisions.
- Update ROADMAP.md as milestones land. Keep local development independent of publishing.
