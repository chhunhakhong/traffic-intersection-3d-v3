// Run against a fresh production build and export. All instrumentation lives
// in Playwright, so the static viewer doesn't carry a benchmark or test API.
import { chromium } from "playwright";
import { mkdir, readdir, readFile, stat, writeFile } from "node:fs/promises";
import { cpus } from "node:os";

const [, , label, task = "all"] = process.argv;
if (
  !label ||
  !/^[a-z0-9_-]+$/i.test(label) ||
  ![
    "bench",
    "traffic",
    "lighting",
    "probes",
    "bake",
    "daylight",
    "pipeline",
    "crossing",
    "frames",
    "motion",
    "trial",
    "details",
    "approach",
    "presentation",
    "cycle",
    "all",
  ].includes(task)
)
  throw new Error(
    "Usage: node scripts/visual-review.mjs LABEL [bench|traffic|lighting|probes|bake|daylight|pipeline|crossing|frames|motion|trial|details|approach|presentation|cycle]",
  );
const dir = "visual-review/" + label;
await mkdir(dir, { recursive: true });
const outDir =
  process.env.REVIEW_BUILD ??
  (["probes", "bake"].includes(task) ? "visual-review/probe-build" : "dist");
// A native browser can use the host GPU while Vite runs inside WSL.
const port = Number(process.env.REVIEW_PORT);
let server;
if (!port) {
  const { preview } = await import("vite");
  server = await preview({
    build: { outDir },
    preview: { host: "127.0.0.1", port: 5188 },
  });
}
const url = server ? server.resolvedUrls.local[0] : `http://127.0.0.1:${port}/`;
const browser = await chromium.launch(
  process.env.REVIEW_CHANNEL
    ? { channel: process.env.REVIEW_CHANNEL }
    : { args: ["--enable-unsafe-swiftshader"] },
);
const viewport = { width: 1480, height: 860 };
const errors = [];
const assets = await readdir(outDir + "/assets");
const hasSky = assets.some((file) => file.startsWith("kloofendal-"));
const hasScan = ["aggregate-", "relief-"].every((prefix) =>
  assets.some((file) => file.startsWith(prefix)),
);
const streetDetail =
  task === "probes"
    ? undefined
    : hasSky
      ? hasScan
        ? "both"
        : "sky"
      : hasScan
        ? "pavement"
        : undefined;
async function open(view, options = "", treatment, indirect) {
  const page = await browser.newPage({ viewport, deviceScaleFactor: 1 });
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (msg) => {
    if (msg.type() !== "error") return;
    const source = msg.location().url;
    // Chrome requests a default tab icon even when none is declared.
    if (source === url + "favicon.ico" && msg.text().includes("404")) return;
    errors.push(source + " " + msg.text());
  });
  if (indirect !== undefined)
    await page.route("**/indirect-*.png", (route) =>
      route.fulfill({ body: indirect, contentType: "image/png" }),
    );
  if (task === "trial" && process.env.SAMPLE)
    await page.route("**/relief-*.png", (route) => route.fulfill({ body: "" }));
  if (task === "crossing")
    await page.route("**/branches-*.webp", (route) =>
      route.fulfill({ body: "" }),
    );
  if (task === "crossing" && treatment !== "both") {
    // An undecodable response exercises the actual fallback. Allow the
    // colour image through alone to check that relief is required too.
    if (treatment !== "sky")
      await page.route("**/kloofendal-*.webp", (route) =>
        route.fulfill({ body: "" }),
      );
    if (treatment !== "pavement")
      await page.route("**/relief-*.png", (route) =>
        route.fulfill({ body: "" }),
      );
  }
  await page.addInitScript((treatment) => {
    window.framesDrawn = 0;
    window.__THREE_DEVTOOLS__ = new EventTarget();
    window.__THREE_DEVTOOLS__.addEventListener("observe", ({ detail }) => {
      if (!detail.isScene) return;
      let column, pole;
      detail.onAfterRender = (renderer, scene, camera) => {
        // Exclude the auxiliary sky scene used to filter reflections.
        column ??= scene.getObjectByName("shared/bridge/column");
        if (!column) return;
        window.frame = { renderer, scene, camera };
        window.framesDrawn++;
        if (!window.detailMs) {
          pole ??= scene.getObjectByName("proposed/pole/A");
          const reflections = pole.children.some((o) => o.material?.envMap);
          const atlas = !!column.material.lightMap;
          if (treatment) {
            const sky = scene.children.find(
              (o) => o.material?.uniforms?.sunDir,
            );
            const road = scene.getObjectByName("shared/road").material;
            if (
              !!sky.material.uniforms.radiance !==
                ["sky", "both"].includes(treatment) ||
              road.customProgramCacheKey().includes("/aggregate/") !==
                ["pavement", "both"].includes(treatment)
            )
              return;
          }
          if (
            (atlas || !column.geometry.attributes.uv2) &&
            (reflections || !renderer.extensions.has("EXT_color_buffer_float"))
          ) {
            window.detailMs = performance.now();
            window.lighting = { atlas, reflections };
          }
        }
      };
    });
    new MutationObserver((_, obs) => {
      if (document.querySelector("header nav button:enabled")) {
        window.readyMs = performance.now();
        obs.disconnect();
      }
    }).observe(document, { subtree: true, attributes: true, childList: true });
  }, treatment);
  await page.goto(
    url + "?view=" + encodeURIComponent(view) + "&labels=off" + options,
  );
  await page.waitForFunction(() => !!(window.readyMs && window.detailMs));
  return page;
}

async function bench() {
  const report = {
    cpu: cpus()[0].model,
    channel: process.env.REVIEW_CHANNEL ?? "playwright",
    chromium: browser.version(),
    viewport,
    cold: [],
  };
  if (task === "traffic") {
    await measureMotion(report, ["demo", "opening"]);
    await writeFile(
      dir + "/traffic.json",
      JSON.stringify(report, null, 2) + "\n",
    );
    return;
  }
  for (let i = 0; i < 3; i++) {
    const page = await open("Overview");
    const sample = await page.evaluate(() => {
      const { renderer, scene } = window.frame;
      const gl = renderer.getContext();
      const textures = new Set();
      scene.traverse((obj) => {
        for (const value of Object.values(obj.material ?? {}))
          if (value?.isTexture && !value.isRenderTargetTexture)
            textures.add(value);
      });
      let bytes = 0;
      for (const t of textures) {
        const { width, height } = t.image;
        bytes += width * height * 4 * (t.generateMipmaps ? 4 / 3 : 1);
      }
      return {
        gpu: gl.getParameter(
          gl.getExtension("WEBGL_debug_renderer_info")
            ?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER,
        ),
        readyMs: window.readyMs,
        detailMs: window.detailMs,
        lighting: window.lighting,
        transferred: performance
          .getEntries()
          .reduce((n, e) => n + (e.transferSize || 0), 0),
        materialMiB: bytes / 1048576,
      };
    });
    console.log(sample);
    report.cold.push(sample);
    await page.close();
  }
  report.street = [];
  for (let i = 0; i < 3; i++) {
    const page = await open("WB stop", "", streetDetail);
    const sample = await page.evaluate(() => ({
      readyMs: window.readyMs,
      detailMs: window.detailMs,
      foliage: !!window.frame.scene.getObjectByName("shared/trees/crowns/pine"),
      daylight: window.frame.scene
        .getObjectByName("shared/bridge/beam")
        .material.customProgramCacheKey()
        .includes("/daylight/"),
      lighting: window.lighting,
    }));
    console.log("WB stop", sample);
    report.street.push(sample);
    await page.close();
  }
  report.optionalImageBytes = 0;
  report.crossingBytes = 0;
  report.foliageBytes = 0;
  report.daylightBytes = 0;
  report.presentationBytes = 0;
  for (const file of assets) {
    if (/^(aggregate|relief|kloofendal)-/.test(file))
      report.crossingBytes += (await stat(outDir + "/assets/" + file)).size;
    else if (file.startsWith("rocky-ridge-"))
      report.presentationBytes += (await stat(outDir + "/assets/" + file)).size;
    else if (file.startsWith("indirect-"))
      report.daylightBytes += (await stat(outDir + "/assets/" + file)).size;
    else if (file.startsWith("branches-"))
      report.foliageBytes += (await stat(outDir + "/assets/" + file)).size;
    else if (/\.(png|jpg)$/.test(file))
      report.optionalImageBytes += (
        await stat(outDir + "/assets/" + file)
      ).size;
  }
  report.offlineBytes = (await stat(outDir + "/SH249.html")).size;
  await measureMotion(report, ["pan", "divider", "walk", "demo", "opening"]);
  await writeFile(
    dir + "/metrics.json",
    JSON.stringify(report, null, 2) + "\n",
  );
}
// Paired ten-second pans and divider drags. Count a painted animation
// tick once, even with two conditions and two reflected cameras.
async function lightingMotion() {
  const page = await open(
    "EB stop",
    "&pose=-6,1.6,-6,-37,4,-9,1",
    streetDetail,
  );
  await page.emulateMedia({ reducedMotion: "reduce" });
  const report = {
    cpu: cpus()[0].model,
    chromium: browser.version(),
    viewport,
    gpu: await page.evaluate(() => {
      const gl = window.frame.renderer.getContext();
      return gl.getParameter(
        gl.getExtension("WEBGL_debug_renderer_info")?.UNMASKED_RENDERER_WEBGL ??
          gl.RENDERER,
      );
    }),
    runs: {},
  };
  async function toggle(name) {
    await tool(page, name);
    await click(page, "Close tools");
  }
  async function run(name, mode) {
    const count = await page.evaluate(() => window.framesDrawn);
    await page.waitForTimeout(1000);
    if (count !== (await page.evaluate(() => window.framesDrawn)))
      throw Error("Idle redraw " + name);
    report.runs[name] = await sampleMotion(page, mode);
    console.log(name, report.runs[name]);
  }
  await toggle("Low sun");
  if (assets.some((file) => file.startsWith("rocky-ridge-")))
    await page.waitForFunction(() =>
      window.frame.scene.children.some((o) =>
        o.material?.uniforms?.radiance?.value.image.src.includes("rocky-ridge"),
      ),
    );
  await run("opening", "pan");
  await page.keyboard.press("r");
  await toggle("Damp pavement");
  await run("openingDamp", "pan");
  await click(page, "Driver");
  await click(page, "Compare");
  await run("splitDamp", "divider");
  await toggle("Damp pavement");
  await run("split", "divider");
  await toggle("Night");
  await run("night", "divider");
  await toggle("Damp pavement");
  await run("nightDamp", "divider");
  await page.close();
  await writeFile(
    dir + "/lighting.json",
    JSON.stringify(report, null, 2) + "\n",
  );
}

async function measureMotion(report, modes) {
  for (const mode of modes) {
    const page = await open(
      mode === "walk" ? "Channel" : mode === "opening" ? "EB stop" : "WB stop",
      mode === "divider"
        ? "&layout=split"
        : mode === "opening"
          ? "&pose=-6,1.6,-6,-37,4,-9,1"
          : "",
      streetDetail,
    );
    await page.waitForTimeout(1000);
    const count = await page.evaluate(() => window.framesDrawn);
    await page.waitForTimeout(1000);
    if (count !== (await page.evaluate(() => window.framesDrawn)))
      throw Error("Idle redraw");
    if (mode === "demo" || mode === "opening") await startDemo(page, mode);
    if (mode === "walk") await tool(page, "Walk to island");
    report[mode] = await sampleMotion(page, mode);
    if (task === "traffic") {
      // Include loading and compilation in the first sample. Repeat with
      // the same cached actors and the same example clock offset.
      report[mode].detail = await page.evaluate(() => {
        const { renderer, camera } = window.frame;
        const gl = renderer.getContext();
        const types = new Set();
        window.frame.scene.traverse((o) => {
          if (o.name.startsWith("illustrative/detail/")) types.add(o.name);
        });
        return {
          gpu: gl.getParameter(
            gl.getExtension("WEBGL_debug_renderer_info")
              ?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER,
          ),
          eyeM: camera.position.toArray(),
          types: [...types].sort(),
        };
      });
      await click(page, "Stop demo");
      await page.evaluate(() => {
        delete performance.now;
      });
      await startDemo(page, mode);
      report[mode].repeat = await sampleMotion(page, mode);
    }
    console.log(mode, report[mode]);
    await page.close();
  }
}
async function startDemo(page, mode) {
  await tool(page, "Traffic demo");
  if (mode === "opening")
    await page.evaluate(() => {
      // Starting the example resets the selected view, including URL poses.
      const { camera } = window.frame;
      camera.position.set(-6, 1.6, -6);
      camera.lookAt(-37, 4, -9);
      const now = performance.now.bind(performance);
      performance.now = () => now() + 25000;
    });
}
async function sampleMotion(page, mode) {
  return await page.evaluate(async (mode) => {
    const slider = document.querySelector(".splitter input");
    const set = Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      "value",
    ).set;
    const next = () =>
      new Promise((resolve) =>
        requestAnimationFrame(() => resolve(performance.now())),
      );
    const start = await next();
    let previous = start,
      count = window.framesDrawn,
      step = 0;
    const intervals = [];
    while (previous - start < 10000) {
      if (mode === "pan")
        window.dispatchEvent(
          new KeyboardEvent("keydown", {
            key: Math.floor(step++ / 6) % 2 ? "ArrowLeft" : "ArrowRight",
          }),
        );
      if (slider) {
        set.call(slider, 20 + Math.abs(((step++ * 3) % 120) - 60));
        slider.dispatchEvent(new Event("input", { bubbles: true }));
      }
      const now = await next();
      if (count !== window.framesDrawn) {
        intervals.push(now - previous);
        previous = now;
        count = window.framesDrawn;
      } else if (now - start > 11000) throw Error("Motion stopped");
    }
    intervals.sort((a, b) => a - b);
    const percentile = (p) => intervals[Math.ceil(intervals.length * p) - 1];
    return {
      samples: intervals.length,
      elapsedMs: previous - start,
      medianMs: percentile(0.5),
      p95Ms: percentile(0.95),
      maxMs: percentile(1),
    };
  }, mode);
}
const click = (page, name) =>
  page.getByRole("button", { name, exact: true }).click();
async function tool(page, name) {
  await click(page, "Tools");
  await click(page, name);
}
async function capture(page, name) {
  await page.mouse.move(1, 1);
  await page.screenshot({
    path: dir + "/" + name + ".png",
    animations: "disabled",
    style: ".legend { display: none }",
  });
  console.log(name);
}
async function frames(page) {
  await capture(page, "channel");
  await click(page, "Driver");
  await capture(page, "wb");
  if (task === "trial") return;
  await click(page, "Compare");
  await capture(page, "compare");
  await click(page, "proposed");
  for (const [name, button, more] of [
    ["crosswalk", "Pedestrian"],
    ["eb", "Eastbound stop", true],
    ["nb", "Northbound stop", true],
    ["sb", "Southbound stop", true],
    ["nb-walk", "East crossing", true],
    ["overview", "Overview"],
    ["pole", "Pole A"],
  ]) {
    if (more) await click(page, "More ▴");
    await click(page, button);
    await capture(page, name);
  }
  await tool(page, "Night");
  await click(page, "Tools");
  await capture(page, "night");
  await tool(page, "Night");
  await click(page, "Tools");
  await click(page, "existing");
  for (const id of ["1503912631573961", "28581715364843976"]) {
    // Exit photo restores the last street preset, including its shadow map.
    if (id === "28581715364843976") {
      await click(page, "More ▴");
      await click(page, "Northbound stop");
    }
    // Borrow the actual calibrated camera (including view offset), then
    // exit the photo tool to restore all base meshes and remove its mask.
    await click(page, "Tools");
    await page.getByLabel("Street photo").selectOption(id);
    await page.evaluate(() => {
      window.photoCamera = window.frame.camera.clone();
    });
    await click(page, "Exit photo");
    const image = await page.evaluate(() => {
      const { scene, renderer } = window.frame;
      const camera = window.photoCamera;
      const { fullWidth, fullHeight } = camera.view;
      const sky = scene.children.find((o) => o.material?.uniforms?.night);
      const old = sky.position.clone();
      sky.position.copy(camera.position);
      const { width, height } = renderer.domElement;
      renderer.setSize(fullWidth, fullHeight, false);
      renderer.shadowMap.needsUpdate = true;
      renderer.render(scene, camera);
      const result = renderer.domElement.toDataURL();
      renderer.setSize(width, height, false);
      sky.position.copy(old);
      return result;
    });
    await writeFile(
      dir + "/" + id + ".png",
      Buffer.from(image.split(",")[1], "base64"),
    );
    console.log(id);
  }
}

// Step the real walk clock. Save evenly spaced frames regardless of GPU speed.
// The slow pan rotates at the eye point and leaves the live controls alone.
async function motion(page) {
  const bounds = await page.locator(".stage canvas").boundingBox();

  await page.evaluate(() => {
    performance.now = () => 0;
  });
  await tool(page, "Walk to island");
  await page.addStyleTag({ content: "section > :not(.stage) { opacity:0 }" });
  for (const kind of task === "trial" ? ["walk"] : ["walk", "pan"]) {
    if (kind === "pan") await click(page, "Driver");
    await mkdir(dir + "/" + kind, { recursive: true });
    const steps = task === "trial" ? 8 : kind === "walk" ? 32 : 12;
    for (let i = 0; i <= steps; i++) {
      await page.evaluate(
        async ({ kind, i, steps }) => {
          if (kind === "walk") {
            performance.now = () => (i * 16000) / steps;
            await new Promise(requestAnimationFrame);
          } else {
            const { scene, renderer, camera } = window.frame;
            camera.rotateOnWorldAxis(camera.up, i === 0 ? -0.12 : 0.24 / steps);
            renderer.render(scene, camera);
          }
        },
        { kind, i, steps },
      );
      await page.screenshot({
        clip: bounds,
        quality: 96,
        path: dir + "/" + kind + "/" + String(i).padStart(3, "0") + ".jpg",
      });
    }
    console.log(kind);
  }
}

// Step the same clock used by the live demo. Capture every second of the
// loop and extra frames near the eye, independent of playback frame rate.
async function cycle(page) {
  await mkdir(dir + "/cycle", { recursive: true });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await click(page, "Pedestrian");
  await page.evaluate(() => {
    performance.now = () => 0;
  });
  await tool(page, "Traffic demo");
  const times = Array.from({ length: 53 }, (_, i) => i);
  times.splice(35, 0, 34.25, 34.5, 34.75);
  times.splice(39, 0, 35.25, 35.5, 35.75);
  // Capture in the same frame as the tick, before the WebGL drawing
  // buffer is discarded. Queue writes outside the animation callback.
  await page.exposeFunction("saveFrame", (time, src) =>
    writeFile(
      dir + "/cycle/" + time + ".jpg",
      Buffer.from(src.split(",")[1], "base64"),
    ),
  );
  await page.evaluate(async (times) => {
    const captures = [];
    for (const t of times) {
      performance.now = () => t * 1000;
      await new Promise(requestAnimationFrame);
      captures.push(
        window.saveFrame(
          t,
          window.frame.renderer.domElement.toDataURL("image/jpeg", 0.95),
        ),
      );
    }
    await Promise.all(captures);
  }, times);
  await click(page, "Stop demo");
  await capture(page, "restored");
}

// Capture credited PNGs through the viewer. Extra inspection poses use
// metres in the same eye, target, zoom order as a shared camera URL.
async function details(page) {
  await mkdir(dir + "/shots", { recursive: true });
  await page.emulateMedia({ reducedMotion: "reduce" });
  const shots = {};
  const save = async (id, pose) => {
    if (pose)
      await page.evaluate((pose) => {
        const { camera, scene } = window.frame;
        camera.position.fromArray(pose);
        camera.lookAt(...pose.slice(3, 6));
        camera.zoom = pose[6];
        camera.updateProjectionMatrix();
        scene.children
          .find((o) => o.material?.uniforms?.night)
          .position.copy(camera.position);
      }, pose);
    const result = page.waitForEvent("download");
    await tool(page, "Save PNG");
    // Write the completed local download in one go across the WSL share.
    const png = await readFile(await (await result).path());
    await writeFile(dir + "/shots/" + id + ".png", png);
    shots[id] = await page.evaluate(() => {
      const { scene, camera, renderer } = window.frame;
      const column = scene.getObjectByName("shared/bridge/column");
      return {
        eyeM: camera.position.toArray(),
        rotation: camera.quaternion.toArray(),
        fov: camera.fov,
        zoom: camera.zoom,
        exposure: renderer.toneMappingExposure,
        atlas: !!column.material.lightMap,
      };
    });
    console.log(id);
  };
  const light = async (name) => {
    await tool(page, name);
    await click(page, "Close tools");
    await page.evaluate(
      () =>
        new Promise((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(resolve)),
        ),
    );
  };
  if (task === "approach") {
    await click(page, "Pole A");
    await save("pole");
    await save("north-lot", [-103, 1.6, -9, -137, 3, -28, 1]);
    await save("south-lot", [-94, 1.6, 18, -68, 3, 52, 1]);
    await click(page, "Pedestrian");
    await save("crosswalk");
    await click(page, "Driver");
    await click(page, "Compare");
    await save("compare");
    await light("Low sun");
    await save("compare-low");
    await light("Low sun");
    await click(page, "proposed");
    await click(page, "Overview");
    await save("overview");
    await writeFile(dir + "/shots.json", JSON.stringify(shots, null, 2) + "\n");
    return;
  }
  if (task === "presentation") {
    await click(page, "Pole A");
    await save("pole");
    await light("Night");
    await save("night");
    await click(page, "existing");
    await save("night-existing");
    await click(page, "proposed");
    await click(page, "Driver");
    await save("wb-night");
    await light("Low sun");
    await save("wb-low");
    await light("Low sun");
    await click(page, "Pedestrian");
    await page.evaluate(() => {
      performance.now = () => 0;
    });
    await tool(page, "Traffic demo");
    for (const [t, frame] of [
      [3, "queue"],
      [36, "pass"],
      [41, "crossing"],
    ]) {
      await page.evaluate(async (t) => {
        performance.now = () => t * 1000;
        await new Promise(requestAnimationFrame);
      }, t);
      await save(frame);
    }
    await light("Night");
    await save("crossing-night");
    return;
  }
  const bridge = [-20, 1.7, 7, 3, 3, 2, 1];
  const opening = [-6, 1.6, -6, -37, 4, -9, 1];
  await save("channel");
  await light("Low sun");
  await save("channel-low");
  await click(page, "More ▴");
  await click(page, "Eastbound stop");
  await save("east-low");
  await save("bridge-low", bridge);
  await save("opening-low", opening);
  await light("Low sun");
  await click(page, "More ▴");
  await click(page, "Eastbound stop");
  await save("east");
  await save("bridge", bridge);
  await save("opening", opening);
  await click(page, "Pedestrian");
  await save("crosswalk");
  await click(page, "Pole A");
  await save("pole");
  await save("signal-r", [-66.78, 4.86, 1.23, -69.71, 5.78, 1.97, 1.45]);
  await save("collar", [-73.4, 5.05, -9.85, -75.56, 5.98, -12, 1.55]);
  await save("back", [-78, 5.25, -8, -72.4, 5.72, -6.75, 1]);
  await click(page, "More ▴");
  await click(page, "Northbound stop");
  await save("signal-h", [78.7, 5, -0.9, 81.72, 5.76, -1.42, 1.48]);
  await click(page, "Driver");
  await click(page, "Compare");
  await save("compare");
  await writeFile(dir + "/shots.json", JSON.stringify(shots, null, 2) + "\n");
}

try {
  if (["bench", "traffic", "all"].includes(task)) await bench();
  if (task === "lighting") await lightingMotion();
  else if (task === "crossing") {
    const { reviewCrossing } = await import("./crossing-review.mjs");
    await reviewCrossing({ open, dir, click, tool });
  } else if (task === "pipeline") {
    const { reviewPipeline } = await import("./pipeline-review.mjs");
    await reviewPipeline({ open, dir, click, tool, sampleMotion });
  } else if (task === "daylight") {
    const { reviewDaylight } = await import("./daylight-review.mjs");
    await reviewDaylight({ open, dir, click, tool });
  } else if (task === "bake") {
    const { digest } = await import("./daylight-manifest.mjs");
    const page = await open("EB stop");
    await page.exposeFunction("storePass", async (name, bytes) => {
      if (!/^(?:pass[012]|shafts)\.png$/.test(name))
        throw Error("Unexpected probe filename");
      await writeFile(dir + "/" + name, Buffer.from(bytes, "base64"));
      console.log(name);
    });
    const result = await page.evaluate(async () => {
      const { bakeDaylight } = await import("/daylight.js");
      return bakeDaylight(window.frame, window.storePass);
    });
    console.log(result.resolution, result.passMs);
    const hashes = [0, 1, 2].map((pass) =>
      digest(dir + "/pass" + pass + ".png"),
    );
    if (new Set(hashes).size !== 3) throw Error("Repeated pass");
    await writeFile(
      dir + "/bake.json",
      JSON.stringify(
        { ...result, hashes, shaftHash: digest(dir + "/shafts.png") },
        null,
        2,
      ),
    );
    await page.close();
  } else if (task === "probes") {
    const { reviewProbes } = await import("./probe-review.mjs");
    await reviewProbes({ open, dir, browser, viewport, tool });
  } else if (task !== "bench" && task !== "traffic") {
    const page = await open(
      "Channel",
      "",
      task === "trial" && process.env.SAMPLE
        ? hasSky
          ? "sky"
          : undefined
        : streetDetail,
    );
    // Optional local 2 m OpenGL normal map for an isolated road trial.
    if (task === "trial" && process.env.SAMPLE) {
      const src =
        "data:image/jpeg;base64," +
        (await readFile(process.env.SAMPLE)).toString("base64");
      await page.evaluate(async (src) => {
        const { scene, renderer, camera } = window.frame;
        const road = scene.getObjectByName("shared/road").material;
        const sample = new Image();
        sample.src = src;
        await sample.decode();
        const map = new road.normalMap.constructor(sample);
        map.wrapS = map.wrapT = road.normalMap.wrapS;
        map.anisotropy = 4;
        road.normalMap = map;
        road.normalMap.repeat.setScalar(0.5);
        road.normalMap.needsUpdate = true;
        renderer.render(scene, camera);
      }, src);
    }
    if (task === "cycle") await cycle(page);
    else if (["details", "approach", "presentation"].includes(task))
      await details(page);
    else if (task !== "motion") await frames(page);
    if (task === "all") await click(page, "proposed");
    if (["all", "trial", "motion"].includes(task)) await motion(page);
    await page.close();
  }
  if (errors.length) throw Error(errors.join("\n"));
} finally {
  await browser.close();
  await server?.close();
}
