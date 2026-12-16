import { readFileSync } from "node:fs";
import { shaftPath, validBake } from "./scripts/daylight-manifest.mjs";
import { defineConfig } from "vite";

// Check at build time without shipping preparation code or raw inputs.
export default defineConfig({
  define: {
    __BRIDGE_DAYLIGHT__: JSON.stringify(validBake()),
    __COLUMN_LIGHT__: JSON.stringify(
      validBake(true)
        ? "data:image/png;base64," + readFileSync(shaftPath, "base64")
        : "",
    ),
  },
});
