import assert from "node:assert/strict";
import { readFile, writeFile } from "node:fs/promises";

// Use the production shaders and Save PNG. Intercept the completed canvas
// locally to avoid a browser download prompt for every animation sample.
export async function reviewDaylight({ open, dir, click, tool }) {
  const shots = {};
  const opening = [-6, 1.6, -6, -37, 4, -9];
  const bridge = [-20, 1.7, 7, 3, 3, 2];
  for (const mode of ["before", "pass0", "pass1", "pass2", "sky"]) {
    const png =
      mode === "before"
        ? ""
        : await readFile(
            dir + "/" + (mode === "sky" ? "pass2" : mode) + ".png",
          );
    const page = await open("EB stop", "", "both", png);
    await page.emulateMedia({ reducedMotion: "reduce" });
    const field = await page.evaluate(() => {
      const { scene } = window.frame;
      HTMLCanvasElement.prototype.toBlob = function () {
        window.png = this.toDataURL();
      };
      return scene
        .getObjectByName("shared/bridge/beam")
        .material.customProgramCacheKey()
        .includes("/daylight/");
    });
    assert.equal(field, mode !== "before");
    const save = async (view, pose, time) => {
      const name = view + "-" + mode + (time === undefined ? "" : "-" + time);
      await page.evaluate(
        async ({ pose, time }) => {
          const { camera } = window.frame;
          window.png = null;
          if (pose) {
            camera.position.fromArray(pose);
            camera.lookAt(...pose.slice(3));
          }
          if (time !== undefined) {
            performance.now = () => 1000 * time;
            await new Promise(requestAnimationFrame);
          }
        },
        { pose, time },
      );
      await tool(page, "Save PNG");
      const { png, ...shot } = await page.evaluate(() => {
        const { scene, camera, renderer } = window.frame;
        return {
          png: window.png,
          eyeM: camera.position.toArray(),
          rotation: camera.quaternion.toArray(),
          zoom: camera.zoom,
          fov: camera.fov,
          exposure: renderer.toneMappingExposure,
          atlas: !!scene.getObjectByName("shared/bridge/column").material
            .lightMap,
          car: scene
            .getObjectByName("illustrative/car/west/1/0")
            ?.position.toArray(),
        };
      });
      assert(shot.atlas);
      assert.equal(shot.exposure, 0.98);
      shots[name] = shot;
      assert.deepEqual(shot, shots[name.replace("-" + mode, "-before")]);
      await writeFile(
        dir + "/" + name + ".png",
        Buffer.from(png.split(",")[1], "base64"),
      );
      console.log(name);
    };
    if (mode !== "sky") {
      await save("east");
      await save("opening", opening);
      await save("bridge", bridge);
      await save("side", [1, 1.6, -6, 0, 2.2, -24]);
      await click(page, "existing");
      await save("existing", opening);
      await click(page, "Compare");
      await save("split", bridge);
      await click(page, "proposed");
    }
    if (mode !== "pass0" && mode !== "pass1") {
      await page.evaluate(() => {
        performance.now = () => 0;
      });
      await tool(page, "Traffic demo");
      if (mode === "sky")
        await page.evaluate(() => {
          const used = new Set();
          window.frame.scene
            .getObjectByName("illustrative/traffic")
            .traverse((o) => {
              const m = o.material;
              if (!m?.isMeshStandardMaterial || used.has(m)) return;
              used.add(m);
              const base = m.onBeforeCompile;
              const key = m.customProgramCacheKey();
              m.customProgramCacheKey = () => key + "/sky-only";
              m.onBeforeCompile = (shader, gl) => {
                base.call(m, shader, gl);
                shader.fragmentShader = shader.fragmentShader.replace(
                  "defined(BRIDGE_OBJECT) && defined(USE_ENVMAP)",
                  "0 && defined(USE_ENVMAP)",
                );
              };
              m.needsUpdate = true;
            });
        });
      for (let t = 28.5; t <= 31.5; t += 0.5) await save("car", opening, t);
    }
    await page.close();
  }
  await writeFile(dir + "/shots.json", JSON.stringify(shots, null, 2) + "\n");
  const template = await readFile("scripts/probe-review.html", "utf8");
  await writeFile(
    dir + "/index.html",
    template.replace(
      '<html lang="en">',
      '<html lang="en" data-study="bridge">',
    ),
  );
}
