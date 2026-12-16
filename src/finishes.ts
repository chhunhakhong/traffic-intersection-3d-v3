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

// One metre in both directions. Filter tangent slopes in the mip chain so
// broom marks soften into a neutral normal at grazing angles and at distance.
function broomFinish() {
  const size = 512;
  const ctx = canvas(size);
  const pixels = ctx.createImageData(size, size);
  const random = randomSequence(24938);
  const aggregate = noise(random, 128);
  const drag = noise(random, 8, 220);
  const spread = noise(random, 4, 33);
  const ridges = noise(random, 5, 64);
  const heights = new Float32Array(size * size);
  for (let y = 0, i = 0; y < size; y++) {
    for (let x = 0; x < size; x++, i++) {
      const u = x / size,
        v = y / size;
      // Irregular grooves and occasional pores. Heights in illustrative mm.
      const shift = spread(u, v);
      const tine = Math.cos(2 * Math.PI * (v * 53 + shift * 0.34));
      heights[i] =
        aggregate(u, v) * 0.95 +
        drag(u, v) * 1.15 +
        ridges(u, v) * 0.7 -
        Math.max(0, tine) ** 2 * (1.35 + shift * 0.8) +
        (random() - 0.5) * 0.85 -
        (random() < 0.025 ? random() * 2 : 0);
    }
  }
  const scale = size / 2000;
  for (let y = 0, i = 0; y < size; y++) {
    const above = ((y + size - 1) % size) * size;
    const below = ((y + 1) % size) * size;
    for (let x = 0; x < size; x++, i++) {
      const row = y * size;
      const dx =
        heights[row + ((x + size - 1) % size)] -
        heights[row + ((x + 1) % size)];
      const dy = heights[below + x] - heights[above + x]; // canvas Y runs down
      const length = 127.5 / Math.sqrt(1 + scale * scale * (dx * dx + dy * dy));
      pixels.data[4 * i] = 127.5 + dx * scale * length;
      pixels.data[4 * i + 1] = 127.5 + dy * scale * length;
      pixels.data[4 * i + 2] = 127.5 + length;
      pixels.data[4 * i + 3] = 255;
    }
  }
  ctx.putImageData(pixels, 0, 0);
  const map = new T.CanvasTexture(ctx.canvas);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.anisotropy = 4;
  return map;
}

// A narrow recess with a lighter lip and soft shoulders, all in the colour map.
function joint(pixel: number, spacing: number, grain: number) {
  const d = pixel % spacing;
  if (!d) return -122 + grain * 28;
  if (d === 1) return 24 + grain * 14;
  const shoulder = Math.max(0, 1 - Math.min(d, spacing - d) / 15);
  return -shoulder * shoulder * (28 + grain * 11);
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
        tone = 232 + fleck * 36 + patch * 10 + grain * 13;
      } else {
        tone = 214 + fleck * 41 + patch * 14 + grain * 17 + strokes(u, v) * 11;
        tone += joint(x, size / 2, grain) + joint(y, size / 2, grain);
        // Slight batch variation between adjoining pours.
        tone += (u < 0.5 ? 5 : -5) + (v < 0.5 ? -3 : 3);
        if (random() < 0.055) tone -= random() * 105;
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
      pixels.data[i + 1] = 215 + variation * 37;
      // Reserve blue for zero metalness in GLB. Store common curb proximity
      // in alpha for the viewer, with a floor to limit canvas rounding.
      pixels.data[i + 3] = 255 - 160 * edge;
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
  const broom = broomFinish();
  function textured(mat: T.MeshStandardMaterial, strength: number) {
    mat.normalMap = broom;
    mat.normalScale.setScalar(strength);
    return mat;
  }
  function stripe(color: string) {
    const mat = textured(material(paint, color, 0.55, 0.22), 0.18);
    mat.polygonOffset = true;
    mat.polygonOffsetFactor = mat.polygonOffsetUnits = -1;
    return mat;
  }
  const road = textured(material(detail("road"), "#989a9b", 0.9), 1);
  // A 28 cm site texel can locate the gutter but cannot resolve grit.
  // Use the existing filtered colour sample to pick out the dark grains
  // only beside shared curbs. No extra texture fetch or per-layout decals.
  road.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <roughnessmap_fragment>",
      `#include <roughnessmap_fragment>
       float edge = (1.0 - texelRoughness.a) * (255.0 / 160.0);
       float grit = 1.0 - smoothstep(0.28, 0.63, sampledDiffuseColor.g);
       diffuseColor.rgb *= 1.0 - edge * (vec3(.12,.15,.18) + grit * .58);
       roughnessFactor = mix(roughnessFactor, .96, edge);`,
    );
  };
  const curb = textured(material(walk, "#ded9cb", 0.94, 0.65), 0.65);
  curb.vertexColors = true;
  return {
    steel: galvanized(),
    pad: new T.MeshStandardMaterial({ color: "#edaf29", roughness: 0.75 }),
    road,
    grass: material(detail("grass"), "#819f5f", 1),
    curb,
    walk: textured(material(walk, "#cbc5b7", 0.98, 0.65), 0.95),
    ramp: textured(material(walk, "#d7d2c7", 1, 0.65), 1.15),
    white: stripe("#fffef9"),
    contrast: stripe("#25262a"),
  };
}
// One 4.8 m square of cast concrete. Use the same relief for the seams,
// fine board grain and small voids as for the colour. Canvas Y runs down
// from the top of each pour, so streaks soften toward the foot.
export function formwork() {
  const size = 512;
  const random = randomSequence(72003);
  const broad = noise(random, 9, 12);
  const grain = noise(random, 144, 42);
  const streaks = noise(random, 128, 3);
  const surface = canvas(size),
    relief = canvas(size);
  const color = surface.createImageData(size, size);
  const normal = relief.createImageData(size, size);
  const heights = new Float32Array(size * size);
  for (let y = 0, i = 0; y < size; y++) {
    for (let x = 0; x < size; x++, i++) {
      const u = x / size,
        v = y / size;
      const patch = broad(u, v),
        line = grain(u, v);
      const seam = x % 128;
      const lip = seam === 0 ? -1 : seam === 1 ? 0.3 : 0;
      const pore = random() < 0.019 ? random() : 0;
      const runoff =
        Math.max(0, streaks(u, v) + 0.22 * patch) ** 2 * Math.exp(-v * 6);
      const batch = [0, -6, 4, -2][Math.floor(x / 128)];
      const tone =
        224 +
        batch +
        11 * patch +
        9 * line +
        26 * (random() - 0.5) +
        lip * 41 -
        pore * 134 -
        runoff * 47;
      color.data.set(
        [tone, tone - runoff * 3, tone - 2 - runoff * 6, 255],
        i * 4,
      );
      heights[i] = lip * 2.2 - pore * 4 + line * 0.9 + random() * 0.82;
    }
  }
  for (let y = 0, i = 0; y < size; y++) {
    for (let x = 0; x < size; x++, i++) {
      const dx =
        heights[y * size + ((x + size - 1) % size)] -
        heights[y * size + ((x + 1) % size)];
      const dy =
        heights[(i + size) % heights.length] -
        heights[(i + heights.length - size) % heights.length];
      const scale = 127.5 / Math.hypot(1, dx * 0.14, dy * 0.14);
      normal.data.set(
        [
          127.5 + dx * 0.14 * scale,
          127.5 + dy * 0.14 * scale,
          127.5 + scale,
          255,
        ],
        i * 4,
      );
    }
  }
  surface.putImageData(color, 0, 0);
  relief.putImageData(normal, 0, 0);
  const map = new T.CanvasTexture(surface.canvas);
  const normalMap = new T.CanvasTexture(relief.canvas);
  map.colorSpace = T.SRGBColorSpace;
  for (const texture of [map, normalMap]) {
    texture.wrapS = texture.wrapT = T.RepeatWrapping;
    texture.anisotropy = 4;
    texture.repeat.setScalar(1 / 4.8);
  }
  return { map, normalMap };
}
