import { defineConfig } from "@playwright/test";
export default defineConfig({
  webServer: {
    command: "npm run dev -- --host 127.0.0.1 --port 5193 --strictPort",
    url: "http://127.0.0.1:5193",
  },
  testDir: "./tests",
  use: {
    screenshot: "only-on-failure",
    baseURL: "http://127.0.0.1:5193",
    launchOptions: { args: ["--enable-unsafe-swiftshader"] },
  },
});
