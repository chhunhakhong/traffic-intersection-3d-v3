import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import {
  manifestPath,
  atlasPath,
  digest,
} from "./scripts/daylight-manifest.mjs";
import { defineConfig } from "vite";

// A stale map must never light a changed structure. Check once when starting
// Vite or building either distribution, without shipping the inputs as JS.
function columnLight() {
  const manifest = "data/column-light.json";
  if (!existsSync(manifest)) return "";
  const { sha256 } = JSON.parse(readFileSync(manifest, "utf8"));
  for (const [path, digest] of Object.entries(sha256)) {
    if (
      !existsSync(path) ||
      createHash("sha256").update(readFileSync(path)).digest("hex") !== digest
    ) {
      console.warn(`Column lightmap disabled because ${path} changed.`);
      return "";
    }
  }
  return (
    "data:image/png;base64," + readFileSync("data/column-light.png", "base64")
  );
}

function bridgeDaylight() {
  if (!existsSync(manifestPath) || !existsSync(atlasPath)) return false;
  const { sha256 } = JSON.parse(readFileSync(manifestPath, "utf8"));
  for (const [path, hash] of Object.entries(sha256)) {
    if (!existsSync(path) || digest(path) !== hash) {
      console.warn(`Bridge probes disabled because ${path} changed.`);
      return false;
    }
  }
  return true;
}
export default defineConfig({
  define: {
    __BRIDGE_DAYLIGHT__: JSON.stringify(bridgeDaylight()),
    __COLUMN_LIGHT__: JSON.stringify(columnLight()),
  },
});
