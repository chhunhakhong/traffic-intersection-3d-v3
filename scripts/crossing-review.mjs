import assert from "node:assert/strict";
import { copyFile, readFile, writeFile } from "node:fs/promises";

export async function reviewCrossing({ open, dir, click, tool }) {
  const shots = {},
    cold = [];
  for (const mode of ["both", "both", "both", "fallback", "sky", "pavement"]) {
    const page = await open("Channel", "", mode);
    await page.emulateMedia({ reducedMotion: "reduce" });
    const timing = await page.evaluate(() => ({
      controls: window.readyMs,
      submitted: window.detailMs,
      ...window.lighting,
    }));
    console.log(mode, timing);
    if (mode === "both") {
      cold.push(timing);
      if (cold.length < 3) {
        await page.close();
        continue;
      }
    }
    assert(timing.atlas);
    const save = async (view) => {
      const name = view + "-" + mode;
      const download = page.waitForEvent("download");
      await tool(page, "Save PNG");
      await writeFile(
        dir + "/" + name + ".png",
        await readFile(await (await download).path()),
      );
      shots[name] = await page.evaluate(() => {
        const { scene, camera, renderer } = window.frame;
        return {
          eyeM: camera.position.toArray(),
          rotation: camera.quaternion.toArray(),
          zoom: camera.zoom,
          fov: camera.fov,
          exposure: renderer.toneMappingExposure,
          atlas: !!scene.getObjectByName("shared/bridge/column").material
            .lightMap,
        };
      });
      assert.deepEqual(shots[name], shots[view + "-both"]);
      console.log(name);
    };
    await save("channel");
    await click(page, "existing");
    await save("existing");
    await click(page, "proposed");
    await click(page, "Pedestrian");
    await save("crosswalk");
    await click(page, "Driver");
    await click(page, "Compare");
    await save("compare");

    if (mode === "both" || mode === "fallback") {
      await click(page, "proposed");
      await page.evaluate(() => {
        performance.now = () => 0;
      });
      await tool(page, "Walk to island");
      for (let step = 0; step <= 32; step++) {
        const { pose, data } = await page.evaluate(async (step) => {
          performance.now = () => step * 500;
          await new Promise(requestAnimationFrame);
          const { renderer, camera, scene } = window.frame;
          // Preserve the last pose even after the walk has gone idle.
          renderer.render(scene, camera);
          return {
            pose: [
              ...camera.position.toArray(),
              ...camera.quaternion.toArray(),
            ],
            data: renderer.domElement.toDataURL("image/jpeg", 0.96),
          };
        }, step);
        const name = "walk-" + step + "-" + mode;
        shots[name] = pose;
        assert.deepEqual(pose, shots["walk-" + step + "-both"]);
        await writeFile(
          dir + "/" + name + ".jpg",
          Buffer.from(data.split(",")[1], "base64"),
        );
      }
    }
    await page.close();
  }
  await writeFile(
    dir + "/shots.json",
    JSON.stringify({ cold, shots }, null, 2) + "\n",
  );
  await copyFile("scripts/crossing-review.html", dir + "/index.html");
}
