import assert from "node:assert/strict";
import { FloatType } from "three";
import { HDRLoader } from "three/addons/loaders/HDRLoader.js";

// Upper hemisphere, in linear radiance. Compress only the bright core and
// preserve chromaticity. The live directional light supplies direct sun.
export function upperSky(hdr) {
  const { data, width, height } = new HDRLoader()
    .setDataType(FloatType)
    .parse(hdr.buffer.slice(hdr.byteOffset, hdr.byteOffset + hdr.byteLength));
  assert(width === 4096 && height === 2048);
  const sky = new Uint8ClampedArray(width * height * 2);
  for (let i = 0; i < sky.length; i += 4) {
    const peak = Math.max(data[i], data[i + 1], data[i + 2]);
    const gain =
      peak <= 2 ? 1 : (2 + 6 * (1 - Math.exp((2 - peak) / 6))) / peak;
    for (let j = 0; j < 3; j++)
      sky[i + j] = 255 * Math.cbrt((data[i + j] * gain) / 8);
    sky[i + 3] = 255;
  }

  return Buffer.from(sky).toString("base64");
}
