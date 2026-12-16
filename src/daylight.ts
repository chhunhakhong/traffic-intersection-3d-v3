import * as T from "three";
import type { loadSite } from "./site";
import layout from "../data/daylight-grid.json";
import profile from "../data/bridge.json";
import receiver from "./daylight.glsl?raw";

export const [nx, ny, nz] = layout.resolution;

// A 2 m cell can overlap the contact zone of at most one shaft. Look up
// its exact centre instead of looping over all 37 per pavement fragment.
function columnCentres() {
  const size = 64;
  const data = new Float32Array(2 * size * size).fill(1000);
  for (const { columns } of Object.values(profile.bentsFt)) {
    for (const [east, north] of columns) {
      const x = east * 0.3048,
        z = -north * 0.3048;
      for (
        let row = Math.floor((z - 1.5) / 2);
        row <= Math.floor((z + 1.5) / 2);
        row++
      ) {
        for (
          let col = Math.floor((x - 1.5) / 2);
          col <= Math.floor((x + 1.5) / 2);
          col++
        ) {
          const i = 2 * ((row + size / 2) * size + col + size / 2);
          data[i] = x;
          data[i + 1] = z;
        }
      }
    }
  }
  const texture = new T.DataTexture(data, size, size, T.RGFormat, T.FloatType);
  texture.needsUpdate = true;
  return texture;
}

// One trilinear 3D sampler, with six stacks of horizontal slices.
// The PNG holds data, not sRGB albedo. Decode only once for both layouts.
export function daylight(
  site: Awaited<ReturnType<typeof loadSite>>,
  source: HTMLImageElement,
) {
  const canvas = document.createElement("canvas");
  canvas.width = nx;
  canvas.height = nz * ny * 6;
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(source, 0, 0);
  const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
  const atlas = new T.Data3DTexture(
    new Uint8Array(pixels.buffer),
    nx,
    nz,
    ny * 6,
  );
  atlas.minFilter = atlas.magFilter = T.LinearFilter;
  atlas.needsUpdate = true;

  const centres = columnCentres();
  const column = site.mainlanes.getObjectByName(
    "shared/bridge/column",
  ) as T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>;
  const feet = site.base.getObjectByName("shared/shading/columns")!;
  const active = { value: false };
  const uniforms = {
    bridgeActive: active,
    columnCentres: { value: centres },
    bridgeLight: { value: atlas },
    gridCentre: { value: new T.Vector3().fromArray(layout.centerM) },
    gridStep: { value: new T.Vector3().fromArray(layout.spacingM) },
    gridSize: { value: new T.Vector3(nx, ny, nz) },
    bridgeAcross: {
      value: new T.Vector2(profile.normal[0], -profile.normal[1]),
    },
    bridgeOrigin: {
      value: new T.Vector2(
        profile.originFt[0],
        -profile.originFt[1],
      ).multiplyScalar(0.3048),
    },
    girderPitch: {
      value: ((profile.widthFt - 6) * 0.3048) / (profile.girders - 1),
    },
    halfSpan: { value: profile.widthFt * 0.3048 * 0.5 },
    capLines: {
      value: Object.values(profile.bentsFt).map((b) => b.v * 0.3048),
    },
  };
  const seen = new Set<T.MeshStandardMaterial>();
  function install(
    material: T.MeshStandardMaterial,
    kind: "GROUND" | "STRUCTURE" | "OBJECT" | "COLUMN",
  ) {
    if (seen.has(material)) return;
    seen.add(material);
    const previous = material.onBeforeCompile;
    const key = material.customProgramCacheKey();
    material.customProgramCacheKey = () => key + "/daylight/" + kind;
    material.onBeforeCompile = (shader, gl) => {
      previous.call(material, shader, gl);
      Object.assign(shader.uniforms, uniforms);
      shader.fragmentShader =
        `#define BRIDGE_${kind}
        uniform bool bridgeActive;
        uniform highp sampler2D columnCentres;
        uniform highp sampler3D bridgeLight;
        uniform vec3 gridCentre,gridStep,gridSize;
        uniform vec2 bridgeAcross, bridgeOrigin;
        uniform float girderPitch,halfSpan,capLines[${uniforms.capLines.value.length}];
      ` +
        shader.fragmentShader.replace(
          "#include <lights_fragment_end>",
          receiver,
        );
    };
    material.needsUpdate = true;
  }
  for (const part of ["beam", "shadow", "fascia"]) {
    const mesh = site.mainlanes.getObjectByName(
      "shared/bridge/" + part,
    ) as T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>;
    install(mesh.material, "STRUCTURE");
  }
  install(site.steel, "OBJECT");
  for (const m of Object.values(site.materials)) {
    if (m.roughnessMap?.channel === 1) install(m, "GROUND");
  }
  return {
    atlas,
    centres,
    use(on: boolean) {
      active.value = on;
      feet.visible = site.mainlanes.visible && !on;
      // The column atlas can finish loading before or after street detail.
      if (on && column.material.lightMap) install(column.material, "COLUMN");
    },
    traffic(group: T.Group) {
      group.traverse((o) => {
        if (o instanceof T.Mesh && o.material instanceof T.MeshStandardMaterial)
          install(o.material, "OBJECT");
      });
    },
  };
}
