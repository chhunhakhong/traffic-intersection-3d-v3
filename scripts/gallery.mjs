import { chromium } from "playwright";
import { mkdir, readdir } from "node:fs/promises";

// The hardware review can use native Chrome with Vite running in WSL.
const port = Number(process.env.REVIEW_PORT);
const assets = await readdir("dist/assets");
const has = (id) => assets.some((file) => file.startsWith(id + "-"));
let server;
if (!port) {
  const { preview } = await import("vite");
  server = await preview({
    preview: { host: "127.0.0.1", port: 5179, strictPort: true },
  });
}
const url = server?.resolvedUrls.local[0] ?? `http://127.0.0.1:${port}/`;
const browser = await chromium.launch(
  process.env.REVIEW_CHANNEL
    ? { channel: process.env.REVIEW_CHANNEL }
    : { args: ["--enable-unsafe-swiftshader"] },
);
try {
  await mkdir("docs/images", { recursive: true });
  const page = await browser.newPage({
    viewport: { width: 1480, height: 860 },
  });
  // Network idle can precede texture decoding and shader compilation.
  // Observe a displayed frame without adding a viewer test API.
  await page.addInitScript(() => {
    window.__THREE_DEVTOOLS__ = new EventTarget();
    window.__THREE_DEVTOOLS__.addEventListener("observe", ({ detail }) => {
      if (!detail.isScene) return;
      detail.onAfterRender = (renderer, scene) => {
        if (renderer.getRenderTarget() || !scene.getObjectByName("shared/road"))
          return;
        window.siteScene = scene;
      };
    });
  });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  for (const [name, view, layout, options = ""] of [
    ["overview", "Overview", "proposed"],
    ["existing", "Pole A", "existing"],
    ["proposed", "Pole A", "proposed"],
    ["changes", "Southbound", "changes"],
    ["walk", "Crosswalk", "proposed"],
    ["night", "Pole A", "proposed", "&night=1"],
    ["plan", "Plan", "proposed", "&sheet=40&opacity=0.52&labels=off"],
    ["photo", "Overview", "changes", "&photo=28581715364843976"],
    ["driver", "WB stop", "split"],
    ["channel", "Channel", "proposed"],
    ["northbound", "NB walk", "proposed"],
    ["sunset", "WB stop", "proposed", "&low=1&damp=1"],
    ["traffic", "Crosswalk", "proposed"],
  ]) {
    if (process.argv.length > 2 && !process.argv.slice(2).includes(name))
      continue;
    await page.goto(
      url + "?view=" + encodeURIComponent(view) + "&layout=" + layout + options,
    );
    await page.waitForSelector("header nav button:enabled");
    await page.waitForLoadState("networkidle");
    if (!["overview", "changes", "photo", "plan"].includes(name)) {
      const sky = name === "sunset" ? "rocky-ridge" : "kloofendal";
      await page.waitForFunction(
        (sky) => {
          const scene = window.siteScene;
          if (!scene?.getObjectByName("illustrative/shared/trim")) return false;
          // The main group is installed atomically. Low sun loads separately.
          return (
            !sky ||
            scene.children.some((o) =>
              o.material?.uniforms?.radiance?.value.image.src.includes(sky),
            )
          );
        },
        has(sky) ? sky : null,
      );
    }
    await page.addStyleTag({ content: ".legend { display: none }" });
    if (name === "traffic") {
      // Sample the same walking phase on every machine, regardless of frame rate.
      await page.getByRole("button", { name: "Tools", exact: true }).click();
      await page.evaluate(() => {
        performance.now = () => 0;
      });
      await page.getByRole("button", { name: "Traffic demo" }).click();
      await page.evaluate(async () => {
        performance.now = () => 41_000;
        await new Promise(requestAnimationFrame);
      });
      const actors = [
        "man-with-backpack",
        "executive-sedan",
        "crew-cab-pickup",
      ].filter(has);
      await page.waitForFunction((ids) => {
        const visible = new Set();
        window.siteScene
          .getObjectByName("illustrative/traffic")
          .traverseVisible((o) => visible.add(o.name));
        return ids.every((id) => visible.has("illustrative/detail/" + id));
      }, actors);
    }
    await page.screenshot({
      path: "docs/images/" + name + ".jpg",
      quality: 91,
    });
    console.log(name);
  }
  if (errors.length) throw new Error(errors.join("\n"));
} finally {
  await browser.close();
  await server?.close();
}
