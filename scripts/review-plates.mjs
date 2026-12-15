// Make native-scale comparisons from the fixed Playwright frames. No viewer
// code or reference images are added to the production build.
import { writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { chromium } from "playwright";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
const folders = process.argv.slice(2);
if (!folders.length || folders.some((name) => !/^[a-z0-9_-]+$/i.test(name)))
  throw Error("Usage: node scripts/review-plates.mjs before [after]");
const base = pathToFileURL(resolve("visual-review") + "/").href;
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 400 } });
async function plate(name, width, content) {
  await page.setViewportSize({ width, height: 400 });
  await writeFile(
    "visual-review/" + name + ".html",
    `<!doctype html><meta charset="utf-8"><style>
  * {box-sizing:border-box} body {background:#102233;color:white;margin:0;padding:24px;font:16px system-ui}
  header {font-size:23px;font-weight:700;margin-bottom:18px}
  b {color:#ffca69} section {display:flex;gap:16px;margin-bottom:12px}
  figure {margin:0;position:relative;overflow:hidden}
  img {display:block} i {position:absolute;outline:2px solid #ffca69}
  footer {font-size:13px;color:#bdcfdb;margin-top:18px}
  </style><body>${content}<footer>SH 249 × Spring Cypress Road　·　Independent illustration　·　TxDOT 0720-03-153　·　© OpenStreetMap contributors　·　USGS 3DEP　·　USDA NAIP</footer></body>`,
  );
  await page.goto(base + name + ".html");
  await page.evaluate(() =>
    Promise.all([...document.images].map((i) => i.decode())),
  );
  await page
    .locator("body")
    .screenshot({ path: "visual-review/" + name + ".png" });
}
const areas = [
  ["channel", "Island landing and turn lane", 414, 477],
  ["eb", "Shaded bridge bay", 434, 409],
  ["pole", "Road beyond Pole A", 246, 426],
];
const crop = (folder, [key, , x, y], width, height) =>
  `<figure style="width:${width}px;height:${height}px"><img src="${folder}/${key}.png" style="position:absolute;left:-${x}px;top:-${y}px"></figure>`;
try {
  const trials = [
    ["before", "Original"],
    ["procedural", "Broom finish"],
    ["sample", "Concrete Floor 01"],
  ];
  if (
    trials.every(([id]) => existsSync("visual-review/" + id + "/channel.png"))
  )
    await plate(
      "trials",
      1580,
      `<header>Road relief　·　Channel and westbound stop　·　1:1</header><section>` +
        trials
          .map(
            ([folder, title]) =>
              `<div><b>${title}</b><p></p>${crop(folder, ["channel", "", 88, 550], 500, 202)}<p></p>${crop(folder, ["wb", "", 484, 592], 500, 160)}</div>`,
          )
          .join("") +
        `</section><footer>Sample from Concrete Floor 01 by Rob Tuytel, Poly Haven · CC0 · polyhaven.com/a/concrete_floor_01</footer>`,
    );
  await plate(
    "areas",
    1528,
    "<header>Fixed review areas　·　Baseline</header>" +
      areas
        .map(
          ([key, title, x, y]) =>
            `<p><b>${title}</b></p><figure style="height:330px"><img src="before/${key}.png" style="margin-top:-${y - 42}px"><i style="left:${x}px;top:42px;width:680px;height:240px"></i></figure>`,
        )
        .join(""),
  );
  for (const folder of folders) {
    const photos = ["1503912631573961", "28581715364843976"];
    await plate(
      folder + "-photos",
      1664,
      `<header>Street photos and plan-existing model　·　Matched cameras</header>` +
        photos
          .map(
            (
              id,
            ) => `<section><img width="800" src="../data/reference/${id}_photo.jpg"><img width="800" src="${folder}/${id}.png"></section>
    <p>Photo by graharg · mapillary.com/app/?pKey=${id} · cropped and lens-corrected · CC BY-SA 4.0 · creativecommons.org/licenses/by-sa/4.0/</p>`,
          )
          .join(""),
    );
    if (folder === "before") continue;
    await plate(
      folder + "-details",
      1424,
      `<header>Original on the left　·　Updated on the right　·　Daylight at 1:1</header>` +
        [
          areas[0],
          ["wb", "Westbound driver", 467, 512],
          ["nb-walk", "Northbound crossing", 410, 471],
          ...areas.slice(1),
        ]
          .map(
            (area) =>
              `<p><b>${area[1]}</b></p><section>${crop("before", area, 680, 240)}${crop(folder, area, 680, 240)}</section>`,
          )
          .join(""),
    );
  }
} finally {
  await browser.close();
}
