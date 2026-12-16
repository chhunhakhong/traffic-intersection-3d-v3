# Visual maintenance for SH 249 and Spring Cypress Road

**Phases 0–7 complete.** Both junctions use the same Three.js and WebGL 2 viewer. Start with the [east crossing](docs/images/northbound.jpg), the [westbound stop in damp Low sun](docs/images/sunset.jpg) and [Channel](docs/images/channel.jpg). The [phase record at 6f54fcc](https://github.com/fraxinus1098/traffic-intersection-3d/blob/6f54fcc358880811e3c217dc0391e5619f8ee999/VISUAL_PLAN.md) preserves the original comparisons, measurements, rejected experiments and decisions. The [engineering baseline](https://github.com/fraxinus1098/traffic-intersection-3d/tree/b7e197894797b1dedd3e264829b6924ff45d3085) predates the visual work.

## Handoff

The final geometry revision cleared the pavement in front of ramps 0, 3, 8, 9, 12, 13 and 17. Switching layouts keeps the matching sheet and opacity. Changing junctions selects the corresponding sheet. Outside Site plan the overlay sits 30 mm above the road, with depth testing. Compare and Changes clear it.

Keep the gallery and downloads in sync with these changes. The [README](README.md) uses 13 desktop views. On a push to main, [Pages](.github/workflows/pages.yml) publishes the static viewer, offline HTML, both GLBs, the KMZ and credits from a fresh build. Commit the gallery and source assets. Leave builds, downloaded originals and review output out of Git.

**Next work.** Profile the first traffic playback before adding model detail. Check the angular banks, sparse distant scenery, low contrast of guide dashes on damp pavement and brief loss of mapped shadows between lamps. The southbound photo eye is about 3.24 ft outside the modeled deck edge. Keep plan geometry fixed while investigating calibration.

## What ships

- Dry daylight is the default for engineering review. Existing and Proposed share the camera, pavement finish, sky and bridge. Changes highlights equipment. Low sun, Night, damp surfaces, vegetation, buildings and the traffic cycle are illustrative. See [assumptions](ASSUMPTIONS.md).
- Street views load local optional textures, foliage and indirect daylight. Low sun adds a sky. Traffic loads detailed nearby vehicles and pedestrians on demand. A missing pack leaves generated alternatives. The standalone HTML uses the generated scene with the shared bridge shaft map. See [asset sources, hashes and preparation](SOURCE_DATA.md).
- Use plan feet in the source records and metres in Three.js. Preserve condition, equipment type, ID and sheet references. Keep plan data in `data/`, assembly in `src/site.ts`, rendering in `src/viewer.ts` and controls in `src/main.tsx`.

## Desktop review

Follow [developer setup](README.md#for-developers). Run the full suite locally, including movement and the existing mobile checks. For geometry changes also run the PDF audit after Playwright, which clears `test-results/`. Compare sheets 24–27 for signals, 38–41 for surfaces and 23, 28 and 67 for equipment details. Verify the curb outlines, ramp runs and pad centers on both crossings.

Use 1480 × 860 at device scale 1, reset views, labels off and static traffic for comparisons. Check both junctions, the 16-second walk and the WB stop pavement patch at 35% and 65% divider positions. For bridge lighting use EB stop and the Opening pose `?view=EB+stop&pose=-6,1.6,-6,-37,4,-9,1&labels=off`. Check the street packs, missing-asset fallback, offline operation, both models, KMZ and credits when packaging changes.

```sh
npm run build
npm run export
npm run gallery
node scripts/visual-review.mjs review-name bench
node scripts/visual-review.mjs review-name traffic
```

Use a fresh label in place of `review-name`. The [review runner](scripts/visual-review.mjs) writes to ignored `visual-review/` folders. With no task it records benchmarks, frames and motion. Other tasks include `details`, `approach`, `lighting`, `presentation` and `cycle`. For selected README views use `npm run gallery -- northbound sunset traffic`.

For hardware Chrome on Windows with the repository in WSL, serve the current build using `npm run preview -- --host 127.0.0.1 --port 5188 --strictPort`. In a second WSL terminal run the following from the repository root.

```sh
export REVIEW_CHANNEL=chrome REVIEW_PORT=5188
export WSLENV="REVIEW_CHANNEL:REVIEW_PORT:${WSLENV}"
node.exe scripts/gallery.mjs
node.exe scripts/visual-review.mjs review-name bench
```

Keep the original `realism-baseline/` locally. Preserve the final Phase 7 comparisons and metrics, and the original inputs listed in [SOURCE_DATA.md](SOURCE_DATA.md) if preparing assets again. Intermediate builds and trial images are disposable. Never include third-party design references in the gallery or downloads.

## Regenerate bridge lighting

The [manifest checks](scripts/daylight-manifest.mjs) disable stale bakes. Recheck both maps after changing the bridge, lighting, capture, sky, shader inputs or Three.js version. Both layouts use the 240 × 240 shaft map across all 148 vertical faces. The web viewer also uses the 56 × 864 daylight field. Keep the local Kloofendal sky installed. Capture requires float render targets, linear float filtering and textures at least 8,064 rows tall.

```sh
npx vite build --config scripts/probe.config.mjs
node scripts/visual-review.mjs daylight-review bake
```

Review the three passes, shaft map and hashes under `visual-review/daylight-review/`. To compare passes in a build with valid maps, run `npm run build` and `node scripts/visual-review.mjs daylight-review daylight`, then open the generated comparison page. For hardware capture serve the probe build with `npx vite preview --config scripts/probe.config.mjs` and set the matching review port. Switch back to the regular build for comparison.

Accept each reviewed output separately. The current field uses two extra bounces. The acceptance script checks the captured input and output hashes. Rebuild and repeat the desktop checks after acceptance.

```sh
node scripts/accept-daylight.mjs visual-review/daylight-review 2
node scripts/accept-daylight.mjs visual-review/daylight-review shafts
```

## Desktop measurements

Phase 7 used Chrome 159 on Windows, ANGLE Direct3D 11, a GTX 1060 6 GB and an i7-9700K. Three local opens gave median times to controls of 1.59 s at Overview and 1.60 s at WB stop. Full WB detail took 2.18 s at the median. These figures include browser startup and compilation on loopback.

| Ten-second sample | WB pan | WB divider | Island walk | WB traffic | Opening traffic |
| --- | ---: | ---: | ---: | ---: | ---: |
| Median interval, ms | 16.7 | 16.7 | 16.7 | 16.8 | 16.8 |
| 95th percentile, ms | 17.6 | 17.1 | 18.1 | 18.9 | 18.7 |
| Maximum, ms | 19.3 | 18.6 | 20.2 | 303.7 | 123.0 |

A separate first playback peaked at 317 ms at WB stop and 89 ms at Opening. Replays peaked at 20 and 23 ms. All five one-second idle checks passed. Compare on the same hardware and investigate increases above 15%. The trial targets are 33 ms at the 95th percentile for normal street views and 50 ms for Compare. Display pacing limits these measurements. Software rendering was slow and no minimum GPU has been established.
