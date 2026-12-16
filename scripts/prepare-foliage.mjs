// Bake leafy branch cards once from the RGBA maps in SOURCE_DATA.md.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { chromium } from "playwright";

const inputs = process.argv[2];
assert(inputs, "Usage: node scripts/prepare-foliage.mjs INPUT_DIRECTORY");
async function source(name, hash) {
  const bytes = await readFile(inputs + "/" + name + "_diff_1k.png");
  assert.equal(createHash("sha256").update(bytes).digest("hex"), hash, name);
  return "data:image/png;base64," + bytes.toString("base64");
}
const maps = await Promise.all([
  source(
    "tree_small_02_leaves",
    "d3fc48522c76aa1f91076c6b86f302669822ebe4e2acabd67d42c4d57eaa5ba0",
  ),
  source(
    "pine_tree_01_twig",
    "d02c031de64b8ad671f3dd0da19870fa4783d912ae6674aeab0702871deeaeaa",
  ),
]);
const browser = await chromium.launch();
try {
  const url = await (
    await browser.newPage()
  ).evaluate(async (maps) => {
    const canvas = document.createElement("canvas");
    canvas.width = 1024;
    canvas.height = 512;
    const ctx = canvas.getContext("2d");
    ctx.imageSmoothingQuality = "high";
    let seed = 5243;
    const random = () =>
      (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
    for (const [index, src] of maps.entries()) {
      const img = new Image();
      img.src = src;
      await img.decode();
      ctx.save();
      ctx.translate(256 + index * 512, 430);
      function shoot(x, y, angle, length, depth) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(angle);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, -length);
        ctx.strokeStyle = depth === 2 ? "#524236" : "#67573e";
        ctx.lineWidth = length * 0.026;
        ctx.stroke();
        if (depth) {
          const count = depth === 2 ? 12 : 7;
          for (let i = 0; i < count; i++) {
            const t = 0.18 + (0.82 * i) / (count - 1);
            const scale = (1.15 - t * 0.6) * (0.42 + random() * 0.16);
            shoot(
              0,
              -length * t,
              (i % 2 ? 1 : -1) * (0.62 + random() * 0.68),
              length * scale,
              depth - 1,
            );
          }
        } else {
          for (let i = 0; i < 5; i++) {
            ctx.save();
            ctx.translate(0, (-length * (i + 1)) / 6);
            ctx.rotate((i % 2 ? 1 : -1) * random() * 1.4);
            const size = length * (0.54 + random() * 0.53);
            if (index)
              ctx.drawImage(
                img,
                18,
                35,
                214,
                417,
                -size * 0.27,
                -size,
                size * 0.54,
                size,
              );
            else {
              ctx.scale(size / 620, size / 620);
              ctx.translate(-718, -656);
              ctx.clip(
                new Path2D(
                  "M710 655 L703 597 L695 594 Q633 641 590 570 Q653 521 690 578 L704 582 L700 490 Q608 564 576 475 Q634 404 692 466 L699 467 L697 365 Q581 409 580 304 Q692 274 695 350 L705 351 L693 231 Q590 281 565 168 Q648 135 692 214 L698 210 L697 175 Q682 86 729 48 Q812 55 706 175 L707 285 Q750 174 835 175 Q876 314 714 298 L723 424 Q755 344 865 378 Q838 471 724 435 L726 540 Q754 474 851 513 Q836 587 725 557 L729 655 Z",
                ),
              );
              ctx.drawImage(img, 0, 0);
            }
            ctx.restore();
          }
        }
        ctx.restore();
      }
      shoot(0, 0, 0, 302, 2);
      ctx.restore();
    }
    return canvas.toDataURL("image/webp", 0.95);
  }, maps);
  const bytes = Buffer.from(url.split(",")[1], "base64");
  await mkdir("data/foliage", { recursive: true });
  await writeFile("data/foliage/branches.webp", bytes);
  console.log(bytes.length, createHash("sha256").update(bytes).digest("hex"));
} finally {
  await browser.close();
}
