import { chromium } from "playwright";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
import { upperSky } from "./upper-sky.mjs";

const sha256 = (data) => createHash("sha256").update(data).digest("hex");
const hdr = await readFile(process.argv[2] + "/rocky_ridge_puresky_4k.hdr");
assert.equal(
  sha256(hdr),
  "82efe60eea01151530c16f841270bfbdb5dd5eafdc3f285fb3cc368d8c0a7501",
);
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  const url = await page.evaluate((bytes) => {
    const canvas = document.createElement("canvas");
    canvas.width = 4096;
    canvas.height = 1024;
    const rgba = new Uint8ClampedArray(Uint8Array.fromBase64(bytes).buffer);
    canvas.getContext("2d").putImageData(new ImageData(rgba, 4096), 0, 0);
    return canvas.toDataURL("image/webp", 1);
  }, upperSky(hdr));
  const bytes = Buffer.from(url.split(",")[1], "base64");
  await mkdir("data/presentation", { recursive: true });
  await writeFile("data/presentation/rocky-ridge.webp", bytes);
  console.log(bytes.length, sha256(bytes));
} finally {
  await browser.close();
}
