# SH 249 × Spring Cypress Road

An interactive comparison of TxDOT's plan-existing and proposed signals at both frontage roads in Harris County, Texas. Start at the southbound channel island and inspect proposed mast arm A. This independent study is for illustration only.

## Run locally

Use Node 22.17+ and npm. Run `npm ci` once, then `npm run dev` and open the printed URL in a WebGL 2 browser. All runtime assets live here. No Blender installation, elevation tiles, data service or publishing account is needed.

## Review the plans

- Switch between **Existing** and **Proposed** at the same camera position. **Changes** shows existing equipment in coral and proposed equipment in teal over the proposed pavement. Shared context keeps its normal colors.
- **Pole A** looks west toward the proposed 55 ft arm. **Island** shows the Type 22 crossing from above. **Southbound** and **Northbound** frame each junction. **Overview** shows the bridge. **Plan** hides it to expose the surface streets.
- Select a pole label in an overhead view for the condition, sheet, drawn arm lengths, head IDs and base coordinates in plan feet. Press Escape or close the card to return. Toggle **Labels** for an unobstructed view.
- **WB stop** and **SB stop** use a driver eye height of 3 ft 6 in. **Crosswalk** looks from the island toward the median. Open **More** for the eastbound and northbound stops, the right-turn channel and the northbound junction's east crossing.
- Drag to orbit, right-drag to pan and scroll to zoom. On touch screens, use one finger to orbit and two to pan or zoom. Select a camera again to reset it. The URL preserves the selected preset and layout, for example `?view=Southbound&layout=changes`. Manual camera movements are local.

Signals and pedestrian displays are static. The bridge, sidewalk grades, sign artwork and mounting details include approximations. The model cannot establish field clearances, compliance or traffic performance.

## Verify

- `npm run check` checks the data with Python 3.10+.
- `npm run build` type-checks and produces a relative-path static site in `dist/`. Serve it locally with `npm run preview`.
- Run `npx playwright install chromium` once, then `npm test`. The browser checks all three modes, scene geometry, camera heights, framing, draw calls, shared links and mobile controls. Screenshots go to `test-results/`.
- For the optional vector audit, install PyMuPDF and run `python3 scripts/check.py --pdf` **after** the browser tests. Playwright clears its output directory. The audit produces eight overlays and a per-feature CSV in `test-results/plans/`. See [audit notes](SOURCE_DATA.md) for interpretation.
- To regenerate `data/curbs.json` after editing surface inputs, install Shapely and run `python3 scripts/curbs.py`. This checks the rounded curb geometry against all warning pad footprints and ramp runs. The viewer uses the saved rings directly.

## Continue development

Read [working conventions](AGENTS.md), [the brief](PROJECT_BRIEF.md), [source notes and credits](SOURCE_DATA.md), [model assumptions](ASSUMPTIONS.md) and [the roadmap](ROADMAP.md).
