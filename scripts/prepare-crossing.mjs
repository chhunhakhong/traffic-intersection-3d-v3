// Optional offline preparation. Pass a directory containing the four original
// Poly Haven downloads listed in SOURCE_DATA.md. No runtime decoder or CDN.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import { chromium } from "playwright";
import { FloatType } from "three";
import { HDRLoader } from "three/addons/loaders/HDRLoader.js";

const inputs = process.argv[2];
assert(inputs, "Usage: node scripts/prepare-crossing.mjs INPUT_DIRECTORY");
async function source(file, hash) {
  const bytes = await readFile(inputs + "/" + file);
  assert.equal(createHash("sha256").update(bytes).digest("hex"), hash, file);
  return bytes;
}
const hdr = await source(
  "kloofendal_38d_partly_cloudy_puresky_4k.hdr",
  "257fa01e23f33197156c4d69234a89111b143f747c8f1a356846256b747d150e",
);
const maps = await Promise.all(
  [
    [
      "diff",
      "ca24c52dabae67ef49093f91d8f9b9e5328a3b9fcb1327742ff6181ee542e017",
    ],
    [
      "nor_gl",
      "796b010208e346bbeec4c468f286c3892852a454f77cb516d6f4a6e7c240de01",
    ],
    [
      "rough",
      "e66fa941d6daa33ba334c853bf126c85f1d77e7b72778073237e4ef8c7c97774",
    ],
  ].map(async ([name, hash]) => {
    const jpg = await source("concrete_floor_01_" + name + "_2k.jpg", hash);
    return "data:image/jpeg;base64," + jpg.toString("base64");
  }),
);

// Upper hemisphere, in linear radiance. Compress only the bright core and
// preserve chromaticity. The live directional light supplies direct sun.
const { data, width, height } = new HDRLoader()
  .setDataType(FloatType)
  .parse(hdr.buffer);
assert(width === 4096 && height === 2048);
const sky = new Uint8ClampedArray(width * height * 2);
for (let i = 0; i < sky.length; i += 4) {
  const peak = Math.max(data[i], data[i + 1], data[i + 2]);
  const gain = peak <= 2 ? 1 : (2 + 6 * (1 - Math.exp((2 - peak) / 6))) / peak;
  for (let j = 0; j < 3; j++)
    sky[i + j] = 255 * Math.cbrt((data[i + j] * gain) / 8);
  sky[i + 3] = 255;
}

const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  const textures = await page.evaluate(
    async ({ maps, bytes }) => {
      function canvas(width, height) {
        const c = document.createElement("canvas");
        c.width = width;
        c.height = height;
        return c.getContext("2d", { willReadFrequently: true });
      }
      const dome = canvas(4096, 1024);
      const rgba = new Uint8ClampedArray(Uint8Array.fromBase64(bytes).buffer);
      dome.putImageData(new ImageData(rgba, 4096), 0, 0);
      const [color, normal, rough] = await Promise.all(
        maps.map(async (src) => {
          const img = new Image();
          img.src = src;
          await img.decode();
          const ctx = canvas(1024, 1024);
          ctx.drawImage(img, 0, 0, 1024, 1024);
          return ctx;
        }),
      );
      // Preserve the two signed OpenGL slopes and linear roughness together.
      // Avoid chroma subsampling on these unrelated channels.
      const packed = normal.getImageData(0, 0, 1024, 1024);
      const r = rough.getImageData(0, 0, 1024, 1024);
      for (let i = 0; i < packed.data.length; i += 4)
        packed.data[i + 2] = r.data[i];
      normal.putImageData(packed, 0, 0);
      return {
        "kloofendal.webp": dome.canvas.toDataURL("image/webp", 1),
        "aggregate.webp": color.canvas.toDataURL("image/webp", 0.94),
        "relief.png": normal.canvas.toDataURL(),
      };
    },
    { maps, bytes: Buffer.from(sky).toString("base64") },
  );
  await mkdir("data/crossing", { recursive: true });
  for (const [file, url] of Object.entries(textures)) {
    const bytes = Buffer.from(url.split(",")[1], "base64");
    await writeFile("data/crossing/" + file, bytes);
    console.log(
      file,
      bytes.length,
      createHash("sha256").update(bytes).digest("hex"),
    );
  }
} finally {
  await browser.close();
}
