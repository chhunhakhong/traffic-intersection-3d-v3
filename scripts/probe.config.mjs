// A separate entry shares Three.js with the real viewer. Nothing from the
// experiment is imported by the normal web, standalone or model builds.
import { mergeConfig } from "vite";
import config from "../vite.config.js";

export default mergeConfig(config, {
  mode: "procedural",
  base: "./",
  build: {
    outDir: "visual-review/probe-build",
    rolldownOptions: {
      preserveEntrySignatures: "strict",
      input: { index: "index.html", probes: "scripts/probes.ts" },
      output: { entryFileNames: "[name].js" },
    },
  },
});
