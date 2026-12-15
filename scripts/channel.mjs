// Run after npm run export. Keep the presentation scene out of dist and the app.
import { createServer } from "vite";
import { chromium } from "playwright";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile, copyFile } from "node:fs/promises";

const dir = "visual-review/phase6";
await mkdir(dir, { recursive: true });
const git = (...args) => execFileSync("git", args, { encoding: "utf8" }).trim();
const hash = async (path) =>
  createHash("sha256")
    .update(await readFile(path))
    .digest("hex");
const server = await createServer({
  cacheDir: dir + "/.vite",
  optimizeDeps: { include: ["three/addons/exporters/GLTFExporter.js"] },
  server: { host: "127.0.0.1", port: 5196 },
});
await server.listen();
const browser = await chromium.launch({
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const viewport = { width: 1480, height: 860 };
  const page = await browser.newPage({ viewport, deviceScaleFactor: 1 });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error));
  page.setDefaultTimeout(90000);
  await page.addInitScript(() => {
    window.__THREE_DEVTOOLS__ = new EventTarget();
    window.__THREE_DEVTOOLS__.addEventListener("observe", ({ detail }) => {
      if (detail.isScene)
        detail.onAfterRender = (renderer, scene, camera) => {
          if (
            camera.isPerspectiveCamera &&
            scene.getObjectByName("shared/road")
          )
            window.frame = { renderer, scene, camera };
        };
    });
  });
  await page.goto(server.resolvedUrls.local[0] + "?view=Channel&labels=off");
  await page.waitForFunction(() =>
    window.frame?.scene
      .getObjectByName("proposed/pole/A")
      .children.some((o) => o.material?.envMap),
  );
  const chunks = [];
  await page.exposeFunction("saveBlock", (chunk) =>
    chunks.push(Buffer.from(chunk, "base64")),
  );
  const { web, sky, ...settings } = await page.evaluate(async () => {
    const { capture } = await import("/scripts/channel.ts");
    return capture(window.frame, window.saveBlock);
  });
  if (errors.length) throw errors[0];
  await writeFile(dir + "/web.png", Buffer.from(web.split(",")[1], "base64"));
  await writeFile(dir + "/sky.png", Buffer.from(sky.split(",")[1], "base64"));
  await writeFile(dir + "/context.glb", Buffer.concat(chunks));
  await copyFile("dist/credits.txt", dir + "/credits.txt");
  const sha256 = {};
  for (const file of [
    "dist/proposed.glb",
    "dist/existing.glb",
    dir + "/context.glb",
    dir + "/sky.png",
    "data/cameras.json",
    "package-lock.json",
    "src/lighting.ts",
    "src/bridge.ts",
    "data/bridge.json",
    "scripts/channel.ts",
  ])
    sha256[file] = await hash(file);
  const record = {
    revision: git("rev-parse", "HEAD"),
    modified: git("status", "--short"),
    sha256,
    chromium: browser.version(),
    viewport,
    ...settings,
  };
  await writeFile(
    dir + "/channel.json",
    JSON.stringify(record, null, 2) + "\n",
  );
  console.log(dir, settings.crop, settings.landmarks);
} finally {
  await browser.close();
  await server.close();
}
