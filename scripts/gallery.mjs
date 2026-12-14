import { chromium } from "playwright";
import { preview } from "vite";
import { mkdir } from "node:fs/promises";

const server = await preview({
  preview: { host: "127.0.0.1", port: 5179, strictPort: true },
});
const browser = await chromium.launch({
  args: ["--enable-unsafe-swiftshader"],
});
try {
  await mkdir("docs/images", { recursive: true });
  const page = await browser.newPage({
    viewport: { width: 1480, height: 860 },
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
  ]) {
    await page.goto(
      server.resolvedUrls.local[0] +
        "?view=" +
        encodeURIComponent(view) +
        "&layout=" +
        layout +
        options,
    );
    await page.waitForSelector("header nav button:enabled");
    await page.waitForLoadState("networkidle");
    await page.screenshot({
      path: "docs/images/" + name + ".jpg",
      quality: 91,
    });
    console.log(name);
  }
  if (errors.length) throw new Error(errors.join("\n"));
} finally {
  await browser.close();
  await server.close();
}
