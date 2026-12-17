# SH 249 at Spring Cypress Road

**[Open the interactive 3D viewer](https://chhunhakhong.github.io/traffic-intersection-3d-v3/)**  ·  [Take the guided tour](https://chhunhakhong.github.io/traffic-intersection-3d-v3/?tour=1)  ·  [Download for offline use](#downloads)

See how a proposed traffic signal upgrade would change two intersections in Harris County, Texas. SH 249 crosses over Spring Cypress Road on a bridge. Its two frontage roads meet Spring Cypress Road at street level, one on each side of the bridge.

**No installation or account needed.** Open the viewer on your phone or computer, or select any screenshot below to start from that view.

[![Aerial view of both frontage roads with the six proposed signal poles labeled](docs/images/overview.jpg)](https://chhunhakhong.github.io/traffic-intersection-3d-v3/)

## What would change?

The TxDOT plans show four existing signal poles supporting 14 vehicle signals. The proposed layout has six poles and 20 vehicle signals, along with new pedestrian equipment, ramps and pavement markings. **Existing** shows what the project plans recorded. Street conditions may differ.

| Existing at the southbound island | Proposed at the same location |
|---|---|
| [![Existing traffic signals seen from the island](docs/images/existing.jpg)](https://chhunhakhong.github.io/traffic-intersection-3d-v3/?view=Pole+A&layout=existing) | [![Proposed overhead signals, street sign and crossing](docs/images/proposed.jpg)](https://chhunhakhong.github.io/traffic-intersection-3d-v3/?view=Pole+A&layout=proposed) |

Try **Compare** and drag the divider across the road. Hold **V** for a quick look at Existing. Release it to return to the same view and divider position. **Changes** shows existing equipment in coral and proposed equipment in teal on the proposed pavement. Choose **Tools → Changes by junction** to see the pole IDs and signal counts for each sheet.

| Driver's view with the divider | Changes at the southbound junction |
|---|---|
| [![Looking west from the stop line](docs/images/driver.jpg)](https://chhunhakhong.github.io/traffic-intersection-3d-v3/?view=WB+stop&layout=split) | [![Signal poles in coral and teal](docs/images/changes.jpg)](https://chhunhakhong.github.io/traffic-intersection-3d-v3/?view=Southbound&layout=changes) |
| **Walk from the island** | **See the lights at night** |
| [![Crosswalk leading to the median](docs/images/walk.jpg)](https://chhunhakhong.github.io/traffic-intersection-3d-v3/?view=Crosswalk) | [![Proposed signals and streetlight after dark](docs/images/night.jpg)](https://chhunhakhong.github.io/traffic-intersection-3d-v3/?view=Pole+A&night=1) |
| **Start the walk to the island** | **See the crossing during the traffic demo** |
| [![View across the turn lane toward the island](docs/images/channel.jpg)](https://chhunhakhong.github.io/traffic-intersection-3d-v3/?view=Channel) | [![A pedestrian crossing Spring Cypress Road while vehicles wait](docs/images/traffic.jpg)](https://chhunhakhong.github.io/traffic-intersection-3d-v3/?view=Crosswalk) |
| **East crossing at the northbound junction** | **Westbound stop in low sun** |
| [![Looking from the north curb across the bars toward the median](docs/images/northbound.jpg)](https://chhunhakhong.github.io/traffic-intersection-3d-v3/?view=NB+walk) | [![Warm sunlight and signal reflections on damp pavement](docs/images/sunset.jpg)](https://chhunhakhong.github.io/traffic-intersection-3d-v3/?view=WB+stop&low=1&damp=1) |
| **Street photo with signal locations** | **The original drawing over the model** |
| [![Northbound junction with both sets of signals superimposed](docs/images/photo.jpg)](https://chhunhakhong.github.io/traffic-intersection-3d-v3/?layout=changes&photo=28581715364843976) | [![Sheet 40 showing crosswalks and pavement markings](docs/images/plan.jpg)](https://chhunhakhong.github.io/traffic-intersection-3d-v3/?view=Plan&sheet=40&opacity=0.52&labels=off) |

[Street photo](https://www.mapillary.com/app/?pKey=28581715364843976) by graharg on Mapillary. The cropped, lens-corrected photo with the model overlay is shared under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).

## How to explore

1. **Take the tour.** Choose **Tour**, then **Play** for a seven-stop walkthrough or **Next** to go at your own pace.
2. **Pick a viewpoint.** Choose **Driver** or **Pedestrian**. **More** lists all four driving directions and three crossings. You can also click the **Location** map to jump to a spot.
3. **Move around.** Drag to look and use **W A S D** to move. **F** switches between walking and flying, and **R** returns you to the start. Scroll or pinch to zoom. The full list of controls stays on screen. Press **H** to hide or show it.
4. **Try the tools.** **Tools** has a 16-second walk to the island, a traffic demo, low sun and night lighting, plan overlays, a distance tool and a sight-line check from each stop bar and up to 300 ft back along the approach. Low sun and Night also offer damp pavement in street views. **Find by ID** jumps to a pole, signal or pedestrian signal, and **Equipment schedule** lists every item with its plan sheet and downloads it as CSV.
5. **Save or share.** **Share** copies a link to your exact view. **Tools → Save PNG** downloads the picture with credits.

**Site plan** hides the bridge for a closer look. Tap a pole label for its plan details.

> **Independent illustration for learning and review.** The traffic demo uses an invented 52-second cycle with through traffic only. Lighting, walking paths, measurements, visibility results and street-photo alignment are approximate. This model cannot establish construction dimensions, traffic performance or compliance.

## Downloads

| File | How to use it |
|---|---|
| [Offline HTML viewer](https://chhunhakhong.github.io/traffic-intersection-3d-v3/SH249.html) · about 5.66 MB | Right-click the link and choose **Save link as**. Double-click the saved file to open it in a WebGL 2 browser. The model, tour, photos and plan layers are included. |
| [Google Earth KMZ](https://chhunhakhong.github.io/traffic-intersection-3d-v3/SH249.kmz) · 108 KB | Open in Google Earth Pro. Turn on one layout at a time to explore pavement markings and simplified signal locations. |
| [Existing GLB](https://chhunhakhong.github.io/traffic-intersection-3d-v3/existing.glb) · 15.56 MB · [Proposed GLB](https://chhunhakhong.github.io/traffic-intersection-3d-v3/proposed.glb) · 18.09 MB | Open either static model in a 3D viewer that supports GLB. |

The viewer and all downloads update together after each successful GitHub Pages deployment. For a one-click HTML download, open the viewer and choose **Tools → Download offline viewer**. [Credits and licenses](https://chhunhakhong.github.io/traffic-intersection-3d-v3/credits.txt) accompany the downloads.

## Background and sources

This Three.js and React viewer uses [selected plan sheets](data/reference/SH249_Select_Sheets.pdf) from TxDOT project **0720-03-153**, USGS elevation summaries, USDA aerial imagery, [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), two Mapillary photos by graharg, textures from Poly Haven and [vehicle and pedestrian models by vinish.dev](SOURCE_DATA.md#close-traffic-and-walkers).

The web viewer loads extra textures, trees and detailed traffic as you need them. The offline HTML uses simpler generated versions so it fits in one file, and leaves out some planting, parking, shadows and damp pavement. Walking and traffic need a WebGL 2 browser with hardware acceleration.

See the [sources and credits](SOURCE_DATA.md) and [modeling assumptions](ASSUMPTIONS.md).

## Make your own version

You're welcome to copy this project and change it. Select **Fork** on GitHub, then publish your copy:

1. In your copy, open **Settings → Pages** and set **Source** to **GitHub Actions**.
2. Open the **Actions** tab and enable workflows if asked.
3. Clone your copy. From its folder, run this command with your GitHub username and repository name in place of `YOUR-NAME` and `YOUR-REPO`. It points the README links and local builds to your copy. On Windows, use Git Bash.

   ```sh
   perl -pi -e 's#fraxinus1098\.github\.io/traffic-intersection-3d#YOUR-NAME.github.io/YOUR-REPO#g; s#fraxinus1098/traffic-intersection-3d\.git#YOUR-NAME/YOUR-REPO.git#g' README.md package.json
   ```

4. Commit and push to `main`. Your site appears at `https://YOUR-NAME.github.io/YOUR-REPO/` once the **Publish viewer** workflow finishes.

Published builds detect your repository, so links inside the viewer and downloads point to your copy. The credits also link back to the [original project](https://github.com/fraxinus1098/traffic-intersection-3d).

The project's own code and documentation use the [MIT license](LICENSE). Keep its copyright notice in copies. Photos, map data, textures and vehicle and pedestrian models have [their own terms](SOURCE_DATA.md), and some require attribution or sharing under the same license.

## For developers

Use Node 22.17+ and Python 3.10+. Run `npm ci`, then `npm run dev`. No credentials or external data services are needed.

| Command | What it does |
|---|---|
| `npm run check` | Validates the saved plan data |
| `npm run build` | Type-checks and builds the viewer in `dist/` |
| `npm run preview` | Serves the build, with full detail and no internet connection needed |
| `npm test` | Runs the browser tests. Run `npx playwright install chromium` once first |
| `npm run export` | Adds the offline HTML, GLB, KMZ and credits to an existing build. Needs `pip install pyproj` |
| `npm run gallery` | Refreshes the 13 README images from an existing build |

Run the full test suite before merging. Publishing skips the timing-sensitive `tests/movement.spec.ts`. Leave `dist/` out of Git.

Before changing the bridge or its lighting, read [how to regenerate the lightmaps](VISUAL_PLAN.md#regenerate-bridge-lighting). Before changing plan data, read the [source notes](SOURCE_DATA.md).

[GitHub Actions](.github/workflows/pages.yml) builds and deploys the site from main. See the [project brief](PROJECT_BRIEF.md), [visual maintenance guide](VISUAL_PLAN.md) and [working conventions](AGENTS.md).
