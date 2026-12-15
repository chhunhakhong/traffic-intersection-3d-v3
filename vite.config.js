import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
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

export default defineConfig({
  define: { __COLUMN_LIGHT__: JSON.stringify(columnLight()) },
});
