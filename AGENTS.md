# Working in this repository

Read README.md, PROJECT_BRIEF.md, SOURCE_DATA.md and VISUAL_PLAN.md before changing the model. The visual plan is complete, so treat it as a record unless the user starts new visual work. Keep documentation and status updates focused on this repository. Use only local assets at runtime.

- Keep plan data in data/, rendering in src/site.ts and src/viewer.ts, and controls in src/main.tsx. Extract focused modules as the scene grows.
- Preserve sheet references, stable IDs and explicit units. Scope IDs by condition and equipment type. Document assumptions separately from plan facts.
- Keep the initial experience static-host friendly. Avoid raw LiDAR, binary scene files and committed build outputs. Retain attribution when adapting data.
- Run npm run check, npm run build and npm test after changes. Focus visual work and screenshot review on desktop only. Leave existing automated mobile coverage in place. Compare altered geometry with plan sheets and update tests with any deliberate data revisions.
- Update VISUAL_PLAN.md when new visual work lands. Keep local development independent of publishing.
