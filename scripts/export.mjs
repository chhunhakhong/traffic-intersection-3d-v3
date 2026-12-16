import { build } from "vite";
import { chromium } from "playwright";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
import { original, source } from "./repo.mjs";

await mkdir("dist", { recursive: true });
const attribution = await readFile("data/reference/LICENSE", "utf8");
const licenses = await Promise.all(
  ["react", "react-dom", "scheduler", "three"].map(
    async (name) =>
      name +
      "\n" +
      (await readFile("node_modules/" + name + "/LICENSE", "utf8")),
  ),
);
const notes = [
  "SH 249 × Spring Cypress Road • independent illustration • " + source,
  ...(source === original ? [] : ["Originally based on " + original]),
  "TxDOT plan excerpts · CSJ 0720-03-153. USGS 3DEP and USDA NAIP via TxGIO.",
  "Base textures, procedural sky and contact shading generated locally by this project. Illustrative approaches use the registered USDA NAIP backdrop.",
  "Daylight and optional web textures from Poly Haven (CC0, https://polyhaven.com/license). Kloofendal 38d Partly Cloudy (Pure Sky) by Greg Zaal and Jarod Guest, upper sky used to bake shaft lighting in both viewers and compressed for web daylight, night clouds, reflections and the optional Three.js bridge irradiance volume. https://polyhaven.com/a/kloofendal_38d_partly_cloudy_puresky",
  "Rocky Ridge (Pure Sky) by Greg Zaal and Jarod Guest, Poly Haven CC0. Compressed upper hemisphere for optional low sun and reflections. https://polyhaven.com/a/rocky_ridge_puresky",
  "Concrete Floor 01 by Rob Tuytel, filtered and packed for both frontage road crossings. https://polyhaven.com/a/concrete_floor_01",
  "Tree Small 02 by Rico Cilliers and Pine Tree 01 by Rob Tuytel and Rico Cilliers. Leaf and twig textures assembled into branch cards. https://polyhaven.com/a/tree_small_02 and https://polyhaven.com/a/pine_tree_01. All Poly Haven textures are omitted from the standalone HTML, GLB and KMZ.",
  "Illustrative web traffic by vinish.dev, CC BY 4.0 https://creativecommons.org/licenses/by/4.0/ · Luxury SUV and Executive Sedan https://vinish.dev/free-3d-models/realistic-cars · Crew Cab Pickup https://vinish.dev/free-3d-models/pickups-and-suvs · Man with Backpack and Woman in Denim Jacket https://vinish.dev/free-3d-models/casual-people · Repacked and compressed, trim batched, materials and backpack modified, clips replaced with local motion. These assets are omitted from the standalone HTML, GLBs and KMZ.",
  "Local procedural traffic, location map, night lighting and island walk. Motion and timing are illustrative. No field timing or illumination measurements.",
  "Web traffic decoder · meshoptimizer\n" +
    (await readFile("node_modules/meshoptimizer/LICENSE.md", "utf8")),
  "Building data © OpenStreetMap contributors, ODbL 1.0. https://www.openstreetmap.org/copyright",
  "Street photos by graharg on Mapillary, cropped and undistorted, CC BY-SA 4.0. https://creativecommons.org/licenses/by-sa/4.0/",
  ...["1503912631573961", "28581715364843976"].map(
    (key) => "https://www.mapillary.com/app/?pKey=" + key,
  ),
  attribution,
  ...licenses,
].join("\n\n");
await writeFile("dist/credits.txt", notes);

// Let Vite inline all imported assets, including review layers, in a separate
// pass so the web edition still loads the optional images on demand.
const result = await build({
  mode: "procedural",
  base: "./",
  logLevel: "error",
  build: { write: false, assetsInlineLimit: Infinity },
});
const output = result.output ?? result[0].output;
assert.equal(output.length, 3, "Offline build must only emit HTML, JS and CSS");
const script = output.find((o) => o.type === "chunk").code;
assert(
  !script.includes("aggregateColor") &&
    !script.includes("kloofendal.webp") &&
    !script.includes("rocky-ridge.webp") &&
    !script.includes("shaftStrength") &&
    !script.includes("roadImage") &&
    !script.includes("branches.webp") &&
    !script.includes("bridgeLight") &&
    !script.includes("indirect.png") &&
    !script.includes(".gltf") &&
    !script.includes("EXT_meshopt_compression"),
  "Standalone must use procedural finishes",
);
const css = output.find((o) => o.fileName.endsWith(".css")).source;
const html = output
  .find((o) => o.fileName === "index.html")
  .source.replace(
    /<script[^>]+src=[^>]*><\/script>/,
    () =>
      '<script type="module">' +
      script.replace(/<\/script/gi, "<\\/script") +
      "</script>",
  )
  .replace(/<link rel="stylesheet"[^>]*>/, () => "<style>" + css + "</style>")
  .replace(
    "</body>",
    () =>
      "<details hidden><summary>Attribution</summary><pre>" +
      notes.replaceAll("&", "&amp;").replaceAll("<", "&lt;") +
      "</pre></details></body>",
  );
const offline = "dist/SH249.html";
await writeFile(offline, html);
const browser = await chromium.launch({
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({ viewport: { width: 900, height: 620 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("request", (r) => {
    if (/^https?:/.test(r.url())) errors.push(r.url());
  });
  await page.context().setOffline(true);
  await page.goto(pathToFileURL(resolve(offline)).href);
  await page.waitForSelector("button.labels:enabled");
  await page.waitForFunction(
    () => document.querySelector("canvas") && !document.querySelector("output"),
  );
  await page.getByRole("button", { name: "Tools", exact: true }).click();
  await page.getByRole("button", { name: "Traffic demo", exact: true }).click();
  await page.getByRole("button", { name: "Stop demo", exact: true }).click();
  await page.getByRole("button", { name: "Tools", exact: true }).click();
  await page.getByLabel("Street photo").selectOption("1503912631573961");
  await page.getByRole("button", { name: "Tools", exact: true }).click();
  await page.getByLabel("Plan overlay").selectOption("40");
  await page.waitForTimeout(700);
  assert.deepEqual(errors, []);
  console.log(
    "Offline viewer opened over file:// with network disabled",
    Buffer.byteLength(html),
    "bytes",
  );
  await page.close();

  // Use the same Three.js scene factory for the two model downloads.
  const compiled = await build({
    logLevel: "error",
    build: {
      write: false,
      lib: { entry: "scripts/model.ts", name: "model", formats: ["iife"] },
    },
  });
  const tab = await browser.newPage();
  await tab.addScriptTag({
    content: (compiled.output ?? compiled[0].output)[0].code,
  });
  for (const mode of ["existing", "proposed"]) {
    const chunks = [];
    await tab.exposeFunction("save" + mode, (chunk) =>
      chunks.push(Buffer.from(chunk, "base64")),
    );
    await tab.evaluate(
      async (mode) => window.model.exportScene(mode, window["save" + mode]),
      mode,
    );
    const bytes = Buffer.concat(chunks);
    assert.equal(bytes.toString("utf8", 0, 4), "glTF");
    assert.equal(bytes.readUInt32LE(8), bytes.length);
    const doc = JSON.parse(
      bytes.toString("utf8", 20, 20 + bytes.readUInt32LE(12)),
    );
    const relief = doc.meshes
      .flatMap((mesh) => mesh.primitives)
      .filter((p) => doc.materials[p.material]?.normalTexture);
    assert(relief.length && relief.every((p) => "TANGENT" in p.attributes));
    assert(
      doc.nodes.some((n) => n.name === mode + "/head/C") &&
        doc.nodes.some((n) => n.name === mode + "/curb"),
    );
    assert(
      !doc.nodes.some(
        (n) =>
          n.name?.startsWith("illustrative/west/") ||
          n.name?.includes("/trees/") ||
          n.name?.startsWith(mode === "existing" ? "proposed/" : "existing/"),
      ),
    );
    await writeFile("dist/" + mode + ".glb", bytes);
    console.log(mode, doc.meshes.length, "meshes", bytes.length, "bytes");
  }
} finally {
  await browser.close();
}
