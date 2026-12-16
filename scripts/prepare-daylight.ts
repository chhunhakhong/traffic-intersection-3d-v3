import { bakeShafts } from "./prepare-shafts";
import * as T from "three";
import { LightProbeGridWebGL } from "three/addons/lighting/LightProbeGridWebGL.js";
import { captureScene, flatten, skyOf, type Frame } from "./probe-capture";
import profile from "../data/bridge.json";
import layout from "../data/daylight-grid.json";
import skyShader from "../src/crossing-sky.glsl?raw";
import skyUrl from "../data/crossing/kloofendal.webp";

declare const __BAKE_INPUTS__: Record<string, string>;

// Evaluate the L2 data on six axes. Pack the ambient cube's six
// directions as consecutive XZ planes, grouped by direction then height.
// Square-root encoding keeps more precision in the dark central spans.
function pack(data: Float32Array) {
  const [nx, ny, nz] = layout.resolution;
  const canvas = document.createElement("canvas");
  canvas.width = nx;
  canvas.height = nz * ny * 6;
  const ctx = canvas.getContext("2d")!;
  const image = ctx.createImageData(nx, canvas.height);
  const sh = new T.SphericalHarmonics3();
  const light = new T.Vector3();
  const axes = Array.from({ length: 6 }, (_, i) =>
    new T.Vector3().setComponent(i >> 1, i % 2 ? 1 : -1),
  );
  for (let z = 0; z < nz; z++)
    for (let y = 0; y < ny; y++)
      for (let x = 0; x < nx; x++) {
        for (let c = 0; c < 27; c++) {
          const layer = (c >> 2) * (nz + 2) + z + 1;
          sh.coefficients[Math.floor(c / 3)].setComponent(
            c % 3,
            data[((layer * ny + y) * nx + x) * 4 + (c % 4)],
          );
        }
        for (const [d, axis] of axes.entries()) {
          sh.getIrradianceAt(axis, light);
          const offset = (((d * ny + y) * nz + z) * nx + x) * 4;
          for (let c = 0; c < 3; c++)
            image.data[offset + c] =
              255 * Math.sqrt(Math.max(0, light.getComponent(c)) / 4);
          image.data[offset + 3] = 255;
        }
      }
  ctx.putImageData(image, 0, 0);
  return canvas.toDataURL().split(",")[1];
}

export async function bakeDaylight(
  { renderer, scene }: Frame,
  save: (name: string, bytes: string) => Promise<void>,
) {
  const [nx, ny, nz] = layout.resolution;
  const [dx, dy, dz] = layout.spacingM;
  if (
    !renderer.extensions.has("EXT_color_buffer_float") ||
    !renderer.extensions.has("OES_texture_float_linear") ||
    renderer.capabilities.maxTextureSize < nx * ny * nz
  )
    throw Error(
      "Baking requires float targets, float filtering and room for one row per probe",
    );
  const grid = new LightProbeGridWebGL(nx * dx, ny * dy, nz * dz, nx, ny, nz);
  grid.position.fromArray(layout.centerM);
  const centres = Object.values(profile.bentsFt).flatMap((b) => b.columns);
  const point = new T.Vector3();
  for (let x = 0; x < nx; x++)
    for (let z = 0; z < nz; z++) {
      grid.getProbePosition(x, 0, z, point);
      if (
        centres.some(
          ([east, north]) =>
            Math.max(
              Math.abs(point.x - east * 0.3048),
              Math.abs(point.z + north * 0.3048),
            ) <
            1.5 * 0.3048 + 0.04,
        )
      )
        throw Error("Probe inside column clearance");
    }
  const sky = skyOf(scene).material.clone();
  const map = await new T.TextureLoader().loadAsync(skyUrl);
  map.generateMipmaps = false;
  map.minFilter = T.LinearFilter;
  map.wrapS = T.RepeatWrapping;
  sky.uniforms.radiance = { value: map };
  sky.fragmentShader = skyShader;
  sky.defines = { INDIRECT_CAPTURE: 1 };
  const capture = captureScene(scene, grid, sky);
  // Use a fixed footprint enclosing both openings and all five cap lines.
  const sun = capture.children.find(
    (o) => o instanceof T.DirectionalLight,
  ) as T.DirectionalLight;
  Object.assign(sun.shadow.camera, {
    left: -92,
    right: 92,
    bottom: -92,
    top: 92,
  });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.mapSize.set(4096, 4096);
  const times = [];
  for (let pass = 0; pass <= 2; pass++) {
    const start = performance.now();
    grid.bake(renderer, capture, {
      cubemapSize: 16,
      near: 0.04,
      far: 1000,
      pass,
    });
    const png = pack(flatten(renderer, grid));
    times.push(performance.now() - start);
    await save("pass" + pass + ".png", png);
  }
  const start = performance.now();
  const shafts = bakeShafts(
    renderer,
    capture,
    scene.getObjectByName("shared/bridge/column") as T.Mesh,
  );
  const shaftMs = performance.now() - start;
  await save("shafts.png", shafts);
  grid.dispose();
  return {
    resolution: layout.resolution,
    passMs: times,
    shaftMs,
    inputs: __BAKE_INPUTS__,
  };
}
