# Visual maintenance for SH 249 and Spring Cypress Road

Both junctions use the same Three.js and WebGL 2 viewer. Keep the gallery and downloads in sync with visual changes. Commit the gallery and source assets. Leave builds, downloaded originals and review output out of Git.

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

The scripts use Playwright's Chromium by default. To measure with your own GPU, serve the build with `npm run preview -- --host 127.0.0.1 --port 5188 --strictPort` and set `REVIEW_CHANNEL=chrome REVIEW_PORT=5188` when running the gallery or review script. Compare results only on the same hardware.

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

## Known limits

- The first traffic playback can pause briefly while models load.
- Mapped night shadows disappear briefly when the eye is midway between two lamps.
- The southbound photo camera sits about 3.24 ft outside the modeled deck edge. Keep plan geometry fixed when investigating this.
- Software rendering is slow. No minimum GPU has been established.
