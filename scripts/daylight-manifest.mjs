import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

export const atlasPath = "data/daylight/indirect.png";
export const manifestPath = "data/daylight/manifest.json";
export const digest = (path) =>
  createHash("sha256").update(readFileSync(path)).digest("hex");

export function inputs() {
  return Object.fromEntries(
    [
      "data/bridge.json",
      "data/daylight-grid.json",
      "data/crossing/kloofendal.webp",
      "src/bridge.ts",
      "src/surfaces.ts",
      "src/lighting.ts",
      "src/crossing-sky.glsl",
      "scripts/probe-capture.ts",
      "scripts/prepare-daylight.ts",
      "node_modules/three/package.json",
    ].map((path) => [path, digest(path)]),
  );
}
