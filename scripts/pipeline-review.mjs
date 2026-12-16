import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { readFile, writeFile } from "node:fs/promises";

// Use --before with the previous web build, then the study build with the
// same label. Keep the real Save PNG path, including the credits strip.
export async function reviewPipeline({ open, dir, click, tool, sampleMotion }) {
  const before = process.argv.includes("--before");
  const baseline = dir + "/before.json";
  const shots =
    !before && existsSync(baseline)
      ? JSON.parse(await readFile(baseline, "utf8"))
      : {};
  const timings = {};
  for (const mode of before
    ? ["before"]
    : ["direct", "hdr", "gtao", "rolloff", "cube"]) {
    const page = await open("Channel", "&study=" + mode, "both");
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.evaluate(() => {
      HTMLCanvasElement.prototype.toBlob = function () {
        window.png = this.toDataURL();
      };
    });
    async function save(name, pose, t) {
      await page.evaluate(
        async ({ pose, t }) => {
          window.png = null;
          const { camera, scene } = window.frame;
          if (pose) {
            camera.position.fromArray(pose);
            camera.lookAt(...pose.slice(3));
            scene.children
              .find((o) => o.material?.uniforms?.sunDir)
              .position.copy(camera.position);
          }
          if (t !== undefined) {
            performance.now = () => 1000 * t;
            await new Promise(requestAnimationFrame);
          }
        },
        { pose, t },
      );
      await tool(page, "Save PNG");
      const { png, active, error, ...shot } = await page.evaluate(() => {
        const { renderer, camera, scene } = window.frame;
        return {
          png: window.png,
          active: renderer.domElement.dataset.study,
          error: renderer.getContext().getError(),
          eyeM: camera.position.toArray(),
          rotation: camera.quaternion.toArray(),
          zoom: camera.zoom,
          fov: camera.fov,
          exposure: renderer.toneMappingExposure,
          vehicle:
            scene
              .getObjectByName("illustrative/car/west/1/0")
              ?.position.toArray() ?? null,
          walker:
            scene
              .getObjectByName("illustrative/person/0")
              ?.position.toArray() ?? null,
        };
      });
      assert.equal(error, 0);
      assert.equal(
        active,
        before || mode === "direct" ? undefined : mode,
        "Use the --mode study build",
      );
      assert.equal(shot.exposure, 0.98);
      const item = (shots[name] ??= { pose: shot, modes: [] });
      assert.deepEqual(item.pose, shot, name);
      item.modes.push(mode);
      await writeFile(
        dir + "/" + name + "-" + mode + ".png",
        Buffer.from(png.split(",")[1], "base64"),
      );
      console.log(name, mode);
    }
    const opening = [-6, 1.6, -6, -37, 4, -9],
      bridge = [-20, 1.7, 7, 3, 3, 2];
    if (mode !== "cube") {
      await save("channel");
      if (
        !before &&
        mode !== "rolloff" &&
        !process.argv.includes("--frames-only")
      ) {
        await click(page, "Driver");
        const pan = await sampleMotion(page, "pan");
        await click(page, "Compare");
        await page.waitForTimeout(400);
        const divider = await sampleMotion(page, "divider");
        await click(page, "proposed");
        timings[mode] = { pan, divider };
        console.log(mode, timings[mode]);
        await writeFile(
          dir + "/effects.json",
          JSON.stringify(timings, null, 2) + "\n",
        );
      }
      await page.evaluate(() => {
        performance.now = () => 0;
      });
      await tool(page, "Walk to island");
      for (const t of [6, 8, 10, 12, 16]) await save("walk" + t, undefined, t);
      await click(page, "Driver");
      await save("driver");
      await save("mount", [-78, 1.6, -8, -72.4, 5.72, -6.75]);
      await save("cabinet", [8.7, 1.63, -15, 7.7, 1.5, -18.2]);
      await save("bridge", bridge);
      await save("side", [1, 1.6, -6, 0, 2.2, -24]);
      await save("opening", opening);
      await click(page, "existing");
      await save("existing", [1, 1.6, -15.4, 2.5, 1.42, -18]);
      await click(page, "Compare");
      for (const position of ["35", "65"]) {
        await page.getByLabel("Comparison divider").fill(position);
        await save("split" + position, bridge);
      }
      await click(page, "proposed");
      if (mode === "direct" || before) {
        for (let x = -62; x <= 73; x += 15)
          await save("east" + x, [x, 1.6, 9, x + 30, 2, 7]);
      }
    }
    if (before || mode === "direct" || mode === "cube") {
      await click(page, "Pedestrian");
      await page.evaluate(() => {
        performance.now = () => 0;
      });
      await tool(page, "Traffic demo");
      for (const t of [3, 36, 41]) await save("cross" + t, undefined, t);
      for (let t = 28.5; t <= 31.5; t += 0.5) await save("car" + t, opening, t);
    }
    await page.close();
  }
  await writeFile(
    before ? baseline : dir + "/pipeline.json",
    JSON.stringify(shots, null, 2) + "\n",
  );
  if (!before) {
    const template = await readFile("scripts/pipeline-review.html", "utf8");
    await writeFile(
      dir + "/index.html",
      template.replace("/*shots*/ {}", JSON.stringify(shots)),
    );
  }
}
