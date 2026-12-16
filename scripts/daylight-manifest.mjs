import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";

export const atlasPath = "data/daylight/indirect.png";
export const manifestPath = "data/daylight/manifest.json";
export const shaftPath = "data/shaft-light.png";
export const shaftManifest = "data/shaft-light.json";
export const digest = (path) =>
  createHash("sha256").update(readFileSync(path)).digest("hex");

const sky = "data/crossing/kloofendal.webp";
const capture = [
  "data/bridge.json",
  "data/daylight-grid.json",
  sky,
  "src/bridge.ts",
  "src/surfaces.ts",
  "src/lighting.ts",
  "src/crossing-sky.glsl",
  "scripts/probe-capture.ts",
  "scripts/prepare-daylight.ts",
  "node_modules/three/package.json",
];
const shaftInputs = [
  "scripts/prepare-shafts.ts",
  "src/shaftCharts.ts",
  "src/bounce.ts",
  ...capture,
];
export function inputs(shafts = false) {
  return Object.fromEntries(
    (shafts ? shaftInputs : capture).map((path) => [path, digest(path)]),
  );
}

// Validate the complete expected list, even when a manifest loses a key.
// The already baked shaft map also works in builds without the web sky pack.
export function validBake(shafts = false) {
  const [manifest, png, paths] = shafts
    ? [shaftManifest, shaftPath, shaftInputs]
    : [manifestPath, atlasPath, capture];
  if (!existsSync(manifest) || !existsSync(png)) return false;
  const { sha256 } = JSON.parse(readFileSync(manifest, "utf8"));
  for (const path of [...paths, png]) {
    if (shafts && path === sky && sha256?.[path] && !existsSync(path)) continue;
    if (!existsSync(path) || digest(path) !== sha256?.[path]) {
      console.warn(`${png} disabled because ${path} changed.`);
      return false;
    }
  }
  return true;
}
