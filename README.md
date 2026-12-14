# SH 249 × Spring Cypress Road

A browser-based traffic signal study for Harris County, Texas. This independent V2 repository runs without Blender, LiDAR, or access to the original project. For illustration only.

## Run locally

Use Node 22.17+ and npm. Run `npm ci` once, then `npm run dev` and open the printed URL in a WebGL 2 browser.

Switch between Existing and Proposed to compare vehicle signal layouts and pavement paint. The letters identify mast poles on the corresponding sheets. Choose Southbound or Northbound to focus on a frontage road. Drag to orbit, right-drag to pan and scroll to zoom. Select a view again to reset it.

The preview uses schematic equipment, static red lenses and flat road geometry. It omits the mainlane bridge, signs, pedestrian equipment, ramp changes and traffic. The street photos and PDF stay outside the production build.

## Verify

- `npm run check` checks the data using Python 3.10+.
- `python3 scripts/check.py --pdf` also checks pole registration if PyMuPDF is installed.
- `npm run build` type-checks and produces a static site in dist/. Serve it with `npm run preview`.
- `npx playwright install chromium` once, then `npm test` for a browser smoke test and screenshots in test-results/.

## Continue development

Read [the brief](PROJECT_BRIEF.md), [roadmap](ROADMAP.md), [source notes and credits](SOURCE_DATA.md) and [working conventions](AGENTS.md). Start with the southbound junction at pole A on sheet 26.
