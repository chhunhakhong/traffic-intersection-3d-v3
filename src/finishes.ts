import * as T from "three";
import curbs from "../data/curbs.json";

const ft = 0.3048;
export const roadFt = { west: -400, south: -240, width: 960, height: 467 };

export function randomSequence(seed: number) {
  return () =>
    (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
}

// Bilinear noise with a wrapped border. Sample a small grid for mottling and
// elongated cells for broom marks, without seams at the edges of the tile.
function noise(random: () => number, columns: number, rows = columns) {
  const grid = Float32Array.from(
    { length: columns * rows },
    () => random() * 2 - 1,
  );
  return (u: number, v: number) => {
    const x = u * columns,
      y = v * rows;
    const left = Math.floor(x),
      right = (left + 1) % columns;
    const top = Math.floor(y) * columns,
      bottom = (top + columns) % grid.length;
    return T.MathUtils.lerp(
      T.MathUtils.lerp(grid[top + left], grid[top + right], x - left),
      T.MathUtils.lerp(grid[bottom + left], grid[bottom + right], x - left),
      y - Math.floor(y),
    );
  };
}

function canvas(width: number, height = width) {
  const c = document.createElement("canvas");
  c.width = width;
  c.height = height;
  return c.getContext("2d")!;
}

// A narrow recess with a lighter lip and soft shoulders, all in the colour map.
function joint(pixel: number, spacing: number) {
  const d = pixel % spacing;
  if (!d) return -85;
  if (d === 1) return 13;
  return -Math.max(0, 12 - Math.min(d, spacing - d)) * 1.35;
}

// Two panels per tile along each concrete axis. Spans are in plan feet.
const tiles = {
  road: { size: 1024, seed: 116, widthFt: 30, heightFt: 24 },
  walk: { size: 512, seed: 412, widthFt: 12, heightFt: 12 },
  grass: { size: 512, seed: 76, widthFt: 79, heightFt: 79 },
  paint: { size: 256, seed: 38, widthFt: 4, heightFt: 4 },
};

function detail(kind: keyof typeof tiles) {
  const { size, seed, widthFt, heightFt } = tiles[kind];
  const ctx = canvas(size);
  const pixels = ctx.createImageData(size, size);
  const random = randomSequence(seed);
  const mottling = noise(random, 13),
    grit = noise(random, size / 4);
  const strokes = noise(random, size / 32, size);
  const meadow = noise(randomSequence(178), 5, 7);
  for (let y = 0, i = 0; y < size; y++) {
    for (let x = 0; x < size; x++, i += 4) {
      const u = x / size,
        v = y / size;
      const fleck = random() - 0.5;
      const patch = mottling(u, v),
        grain = grit(u, v);
      let tone: number,
        tint = 0;
      if (kind === "grass") {
        const broad = meadow(u, v) * 9;
        tone = 193 + fleck * 76 + patch * 9 + grain * 26 + broad;
        tint = patch * 10 + broad;
      } else if (kind === "paint") {
        tone = 244 + fleck * 33 + patch * 6 + grain * 8;
      } else {
        tone = 216 + fleck * 49 + patch * 7 + grain * 13 + strokes(u, v) * 7;
        tone += joint(x, size / 2) + joint(y, size / 2);
        // Slight batch variation between adjoining pours.
        tone += (u < 0.5 ? 2 : -2) + (v < 0.5 ? -2 : 2);
        if (random() < 0.045) tone -= random() * 80;
      }
      pixels.data[i] = tone + tint;
      pixels.data[i + 1] = tone;
      pixels.data[i + 2] = tone;
      pixels.data[i + 3] = 255;
    }
  }
  ctx.putImageData(pixels, 0, 0);
  const map = new T.CanvasTexture(ctx.canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 8;
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.repeat.set(1 / (ft * widthFt), 1 / (ft * heightFt));
  return map;
}

// One non-repeating occlusion (R) and roughness (G) map for the whole site.
// Limit edge wear to curb lines present in BOTH conditions, so the shared
// road never shows a ghost island or a seam at the comparison divider.
function siteFinish() {
  const w = 1024,
    h = 512;
  const ctx = canvas(w, h);
  const { west, south, width, height } = roadFt;
  ctx.scale(w / width, -h / height);
  ctx.translate(-west, -south - height);
  for (const paths of [curbs.existing, curbs.proposed]) {
    ctx.beginPath();
    for (const polygon of paths) {
      for (const ring of polygon) {
        ctx.moveTo(ring[0][0], ring[0][1]);
        for (const [x, y] of ring) ctx.lineTo(x, y);
        ctx.closePath();
      }
    }
    ctx.lineWidth = 2.2;
    ctx.lineJoin = "round";
    ctx.stroke();
    ctx.globalCompositeOperation = "destination-in";
  }
  const pixels = ctx.getImageData(0, 0, w, h);
  const random = randomSequence(116);
  const broad = noise(random, 32, 16),
    medium = noise(random, 124, 62),
    fine = noise(random, 384, 192);
  for (let y = 0, i = 0; y < h; y++) {
    for (let x = 0; x < w; x++, i += 4) {
      const u = x / w,
        v = y / h;
      const variation = broad(u, v) + medium(u, v) * 0.7 + fine(u, v) * 0.45;
      const edge = pixels.data[i + 3] / 255;
      pixels.data[i] = 195 + variation * 45 - edge * 140;
      pixels.data[i + 1] = 220 + variation * 28;
      pixels.data[i + 3] = 255;
    }
  }
  ctx.putImageData(pixels, 0, 0);
  const map = new T.CanvasTexture(ctx.canvas);
  map.channel = 1;
  return map;
}

// Wrap a shared mottled zinc finish around the tubes and fittings.
function galvanized() {
  const ctx = canvas(128, 512);
  const pixels = ctx.createImageData(128, 512);
  const random = randomSequence(249);
  const patches = noise(random, 24, 96);
  for (let i = 0; i < 128 * 512; i++) {
    const tone =
      234 +
      14 * patches((i % 128) / 128, Math.floor(i / 128) / 512) +
      30 * (random() - 0.5);
    pixels.data[4 * i] = pixels.data[4 * i + 1] = pixels.data[4 * i + 2] = tone;
    pixels.data[4 * i + 3] = 255;
  }
  ctx.putImageData(pixels, 0, 0);
  const map = new T.CanvasTexture(ctx.canvas);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.colorSpace = T.SRGBColorSpace;
  return new T.MeshStandardMaterial({
    color: "#b5bec6",
    map,
    metalness: 0.68,
    roughness: 0.34,
  });
}

export type Finishes = ReturnType<typeof finishes>;

export function finishes() {
  const field = siteFinish();
  const paint = detail("paint"),
    walk = detail("walk");
  const material = (
    map: T.Texture,
    color: string,
    roughness: number,
    aoMapIntensity = 1,
  ) =>
    new T.MeshStandardMaterial({
      map,
      color,
      roughness,
      roughnessMap: field,
      aoMap: field,
      aoMapIntensity,
      side: T.DoubleSide,
      flatShading: true,
    });
  function stripe(color: string) {
    const mat = material(paint, color, 0.69, 0.22);
    mat.polygonOffset = true;
    mat.polygonOffsetFactor = mat.polygonOffsetUnits = -1;
    return mat;
  }
  const curb = material(walk, "#ded9cb", 1, 0.65);
  curb.vertexColors = true;
  return {
    steel: galvanized(),
    road: material(detail("road"), "#969799", 0.96),
    grass: material(detail("grass"), "#819f5f", 1),
    curb,
    walk: material(walk, "#cbc5b7", 1, 0.65),
    white: stripe("#fffef9"),
    contrast: stripe("#25262a"),
  };
}
