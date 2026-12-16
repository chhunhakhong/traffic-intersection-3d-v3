import * as T from "three";
import { LightProbeGridWebGL } from "three/addons/lighting/LightProbeGridWebGL.js";
import { flatten } from "./probe-capture";
import { width, height, pad, size, left, bottom } from "../src/shaftCharts";
import profile from "../data/bridge.json";

// Sample the final capture scene from just outside each shaft. These grids
// are lists of points only. The scene retains the last multi-bounce volume.
export function bakeShafts(
  renderer: T.WebGLRenderer,
  capture: T.Scene,
  columns: T.Mesh,
  first = 0,
  end = columns.geometry.attributes.position.count / 24,
) {
  const positions = columns.geometry.attributes.position;
  const shafts = Object.values(profile.bentsFt).flatMap((b) => b.columns);
  if (
    positions.count !== shafts.length * 96 ||
    bottom(end - 1) + height + pad > size
  )
    throw Error("Unexpected shaft geometry or atlas capacity");
  const samples = width * height;
  const batch = Math.min(
    56,
    Math.floor(renderer.capabilities.maxTextureSize / samples),
  );
  if (!batch) throw Error("Insufficient texture height for shaft samples");
  const sh = new T.SphericalHarmonics3();
  const light = new T.Vector3();
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const image = ctx.createImageData(size, size);
  for (let start = first; start < end; start += batch) {
    const count = Math.min(batch, end - start);
    const charts = Array.from({ length: count }, (_, i) => {
      const face = start + i;
      const at = (k: number) =>
        new T.Vector3()
          .fromBufferAttribute(positions, face * 24 + k)
          .applyMatrix4(columns.matrixWorld);
      const origin = at(0),
        u = at(1).sub(origin),
        v = at(23).sub(origin);
      const normal = u.clone().cross(v).normalize();
      const [east, north] = shafts[Math.floor(face / 4)];
      const centre = new T.Vector3(east * 0.3048, 0, -north * 0.3048);
      if (
        Math.abs(origin.clone().sub(centre).dot(normal) - 0.4572) > 0.001 ||
        v.y < 1
      )
        throw Error("Unexpected shaft face winding or height at " + face);
      origin.addScaledVector(normal, 0.035);
      return { origin, u, v, normal };
    });
    const points = new LightProbeGridWebGL(1, 1, 1, count, samples, 1);
    points.getProbePosition = (i, k, _, target) => {
      const { origin, u, v } = charts[i];
      return target
        .copy(origin)
        .addScaledVector(u, ((k % width) + 0.5) / width)
        .addScaledVector(v, (Math.floor(k / width) + 0.5) / height);
    };
    points.bake(renderer, capture, { cubemapSize: 16, near: 0.015, far: 1000 });
    const data = flatten(renderer, points);
    points.dispose();
    for (let i = 0; i < count; i++) {
      const x = left(start + i),
        y = bottom(start + i);
      for (let k = 0; k < samples; k++) {
        // One real slice between two pads per SH block.
        for (let c = 0; c < 27; c++) {
          const layer = (c >> 2) * 3 + 1;
          sh.coefficients[Math.floor(c / 3)].setComponent(
            c % 3,
            data[((layer * samples + k) * count + i) * 4 + (c % 4)],
          );
        }
        sh.getIrradianceAt(charts[i].normal, light);
        const offset =
          ((y + Math.floor(k / width)) * size + x + (k % width)) * 4;
        for (let c = 0; c < 3; c++)
          image.data[offset + c] =
            255 * Math.sqrt(Math.max(0, light.getComponent(c)) / Math.PI);
        image.data[offset + 3] = 255;
      }
      for (let v = -pad; v < height + pad; v++)
        for (let u = -pad; u < width + pad; u++) {
          const src =
            ((y + T.MathUtils.clamp(v, 0, height - 1)) * size +
              x +
              T.MathUtils.clamp(u, 0, width - 1)) *
            4;
          image.data.copyWithin(((y + v) * size + x + u) * 4, src, src + 4);
        }
    }
  }
  ctx.putImageData(image, 0, 0);
  return canvas.toDataURL().split(",")[1];
}
