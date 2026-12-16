import { existsSync } from "node:fs";
import { inputs } from "./daylight-manifest.mjs";
import { mergeConfig } from "vite";
import config from "../vite.config.js";

// Pin inputs in the actual bake build, even when served from another host.
const hdr = existsSync("data/crossing/kloofendal.webp");
export default mergeConfig(config, {
  define: { __BAKE_INPUTS__: JSON.stringify(hdr ? inputs(true) : {}) },
  mode: "procedural",
  base: "./",
  build: {
    outDir: "visual-review/probe-build",
    rolldownOptions: {
      preserveEntrySignatures: "strict",
      input: {
        index: "index.html",
        ...(hdr ? { daylight: "scripts/prepare-daylight.ts" } : {}),
      },
      output: { entryFileNames: "[name].js" },
    },
  },
});
