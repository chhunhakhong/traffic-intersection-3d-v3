import type { Display } from "./viewer";
import type { Photo } from "./review";

// Copy the freshly rendered WebGL buffer synchronously. Keep the attribution
// outside the image so it survives a download without covering the model.
export function saveScreenshot(
  source: HTMLCanvasElement,
  mode: Display,
  divider: number,
  photo: Photo | "",
  caption: string,
  assets: string[] = [],
  actors: string[] = [],
) {
  const image = document.createElement("canvas");
  const scale = Math.max(1, source.width / source.clientWidth);
  image.width = source.width;
  const ctx = image.getContext("2d")!;
  const font = `${13 * scale}px system-ui`;
  ctx.font = font;
  const lines = [
    caption,
    ...(photo
      ? [
          "Photo by graharg · Mapillary · cropped, lens-corrected with model overlay",
          "mapillary.com/app/?pKey=" + photo,
          "CC BY-SA 4.0 · creativecommons.org/licenses/by-sa/4.0/",
        ]
      : [
          "© OpenStreetMap contributors · openstreetmap.org/copyright · USGS 3DEP · USDA NAIP",
          ...(assets.length ? [assets.join(" · ") + " · Poly Haven CC0"] : []),
        ]),
    ...(actors.length
      ? [
          "Adapted " +
            actors.join(", ") +
            " · vinish.dev/free-3d-models/ · CC BY 4.0 · creativecommons.org/licenses/by/4.0/",
        ]
      : []),
    "TxDOT 0720-03-153 · Independent illustration",
  ].flatMap((text) => {
    const rows = [""];
    for (const word of text.split(" ")) {
      const line = rows.at(-1)!;
      if (
        line &&
        ctx.measureText(line + " " + word).width > image.width - 28 * scale
      )
        rows.push(word);
      else rows[rows.length - 1] = line ? line + " " + word : word;
    }
    return rows;
  });
  image.height = source.height + (lines.length * 19 + 18) * scale;
  ctx.fillStyle = "#101e2b";
  ctx.fillRect(0, 0, image.width, image.height);
  ctx.drawImage(source, 0, 0);
  if (mode === "split") {
    ctx.fillStyle = "#fff";
    ctx.fillRect(image.width * divider, 0, 2 * scale, source.height);
  }
  ctx.font = font;
  lines.forEach((line, i) => {
    ctx.fillStyle = i ? "#d6e2ed" : "#ffca69";
    ctx.fillText(
      line,
      14 * scale,
      source.height + (23 + i * 19) * scale,
      image.width - 28 * scale,
    );
  });
  image.toBlob((blob) => {
    if (!blob) return;
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = "SH249-" + mode + ".png";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 30000);
  });
}
