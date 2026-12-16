import assert from "node:assert/strict";
import { copyFile, readFile, writeFile } from "node:fs/promises";
import { cpus } from "node:os";

export async function reviewProbes({ open, dir, browser, viewport, tool }) {
  const page = await open("EB stop");
  const files = ["pass0.bin", "pass1.bin", "pass2.bin", "columns.png"];
  await page.exposeFunction("storePass", async (pass, bytes) => {
    assert.ok(files.includes(pass));
    console.log(pass);
    await writeFile(dir + "/" + pass, Buffer.from(bytes, "base64"));
  });
  const metrics = {
    cpu: cpus()[0].model,
    chromium: browser.version(),
    viewport,
    cold: [],
  };
  metrics.bake = await page.evaluate(async () => {
    const { bake } = await import("/probes.js");
    return bake(window.frame, window.storePass);
  });
  console.log(metrics.bake);
  await page.close();
  const stored = await Promise.all(
    files.map((name) => readFile(dir + "/" + name)),
  );
  for (let i = 1; i <= 2; i++)
    assert.ok(
      !stored[i].equals(stored[i - 1]),
      "Bounces produced identical data",
    );
  metrics.columnBytes = stored[3].length;
  const modes = [
    "accepted",
    "fallback",
    "pass0",
    "pass1",
    "pass2",
    "adjusted",
    "hybrid",
  ];
  const source = "data:image/png;base64," + stored[3].toString("base64");
  const shots = {};
  for (let i = 0; i < 3; i++) {
    const review = await open("EB stop");

    const load = async (mode) => {
      const data = stored[mode === "hybrid" ? 2 : Number(mode.at(-1))];
      return review.evaluate(
        async ({ mode, base64, source }) => {
          const { renderer } = window.frame;
          const gl = renderer.getContext();
          const before = performance.now();
          window.module ??= await import("/probes.js");
          window.trial ??= await window.module.trial(window.frame, source);
          const start = performance.now();
          const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
          window.trial.load(bytes.buffer);
          window.trial.select(mode);
          window.trial.render("east");
          const submit = performance.now();
          gl.readPixels(
            0,
            0,
            1,
            1,
            gl.RGBA,
            gl.UNSIGNED_BYTE,
            new Uint8Array(4),
          );
          const end = performance.now();
          return {
            readyMs: window.readyMs,
            detailMs: window.detailMs,
            setupMs: start - before,
            applyMs: submit - start,
            readbackMs: end - submit,
            gpu: gl.getParameter(
              gl.getExtension("WEBGL_debug_renderer_info")
                ?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER,
            ),
          };
        },
        { mode, source, base64: data.toString("base64") },
      );
    };
    const cold = await load("hybrid");
    const frames = await review.evaluate(() => window.framesDrawn);
    await review.waitForTimeout(1000);
    assert.equal(
      await review.evaluate(() => window.framesDrawn),
      frames,
      "Idle redraw",
    );
    console.log(cold);
    metrics.cold.push(cold);
    if (i !== 2) {
      await review.close();
      continue;
    }
    async function save(mode, view, time) {
      const name = [view, mode, time].filter((x) => x !== undefined).join("-");
      const download = review.waitForEvent("download");
      shots[name] = await review.evaluate(
        async ({ mode, view, time, name }) => {
          const {
            trial,
            frame: { renderer, scene, camera },
          } = window;
          if (time !== undefined) {
            performance.now = () => time * 1000;
            await new Promise(requestAnimationFrame);
          }
          trial.select(mode);
          trial.render(view);
          window.module.saveScreenshot(
            renderer.domElement,
            "proposed",
            0.5,
            "",
            "SH 249 · Proposed · " + name,
          );
          return {
            eyeM: camera.position.toArray(),
            rotation: camera.quaternion.toArray(),
            fov: camera.fov,
            zoom: camera.zoom,
            exposure: renderer.toneMappingExposure,
            atlas: !!scene.getObjectByName("shared/bridge/column").material
              .lightMap,
            car: scene
              .getObjectByName("illustrative/car/west/1/0")
              ?.position.toArray(),
          };
        },
        { mode, view, time, name },
      );
      const shot = shots[name];
      const reference = shots[name.replace(mode, "accepted")];
      assert.equal(shot.atlas, mode !== "fallback");
      assert.equal(shot.exposure, 0.98);
      assert.deepEqual({ ...shot, atlas: true }, reference);
      await writeFile(
        dir + "/" + name + ".png",
        await readFile(await (await download).path()),
      );
      console.log(name);
    }
    for (const mode of modes) {
      if (mode.startsWith("pass")) await load(mode);
      for (const view of ["opening", "bridge", "east"]) await save(mode, view);
    }
    await review.evaluate(() => {
      performance.now = () => 0;
    });
    await tool(review, "Traffic demo");
    await review.evaluate(() =>
      window.trial.install(
        window.frame.scene.getObjectByName("illustrative/traffic"),
        true,
      ),
    );
    for (let t = 28.5; t <= 31.5; t += 0.5) {
      for (const mode of ["accepted", "hybrid"]) await save(mode, "car", t);
    }
    // Step the existing demo clock with real frame time. Use the same
    // 25–35 s interval for both passes while looking out of the opening.
    metrics.motion = await review.evaluate(async () => {
      const results = {};
      const next = () => new Promise(requestAnimationFrame);
      for (const mode of ["accepted", "hybrid"]) {
        window.trial.select(mode);
        window.trial.render("opening");
        const start = await next();
        let prev = start,
          count = window.framesDrawn;
        const intervals = [];
        while (prev - start < 10000) {
          performance.now = () => 25000 + prev - start;
          const time = await next();
          if (window.framesDrawn === count) throw Error("Demo stopped");
          intervals.push(time - prev);
          prev = time;
          count = window.framesDrawn;
        }
        intervals.sort((a, b) => a - b);
        const percentile = (p) =>
          intervals[Math.ceil(intervals.length * p) - 1];
        results[mode] = {
          samples: intervals.length,
          medianMs: percentile(0.5),
          p95Ms: percentile(0.95),
        };
      }
      return results;
    });
    console.log(metrics.motion);
    await review.close();
  }
  await copyFile(
    new URL("./probe-review.html", import.meta.url),
    dir + "/index.html",
  );
  await writeFile(dir + "/metrics.json", JSON.stringify(metrics, null, 2));
  await writeFile(dir + "/shots.json", JSON.stringify(shots, null, 2));
}
