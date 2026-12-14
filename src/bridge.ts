import * as T from "three";
import profile from "../data/bridge.json";
import { surface, type Surface } from "./surfaces";

// Station s follows the mainlanes. Offset q is positive toward the east.
// Cross-street stations v follow the skew of Spring Cypress, y - .045x.
const [ax, ay] = profile.axis,
  [nx, ny] = profile.normal,
  [cx, cy] = profile.originFt;
const half = profile.widthFt / 2,
  structure = profile.slabFt + profile.girderFt;
const station = (v: number, q: number) =>
  (v - cy + 0.045 * cx - q * (ny - 0.045 * nx)) / (ay - 0.045 * ax);
const height = (s: number) => {
  const samples = profile.profileFt;
  const u = T.MathUtils.clamp((s - samples[0][0]) / 10, 0, samples.length - 1);
  const i = Math.floor(u);
  return T.MathUtils.lerp(
    samples[i][1],
    samples[Math.min(i + 1, samples.length - 1)][1],
    u - i,
  );
};
const point = (s: number, q: number, z: number) => [
  (cx + s * ax + q * nx) * 0.3048,
  (cy + s * ay + q * ny) * 0.3048,
  z * 0.3048,
];

export function bridge() {
  const group = new T.Group();
  group.name = "shared/bridge/SH249";
  const colors = {
    deck: "#929394",
    fascia: "#e1dfd9",
    beam: "#9f9d96",
    shadow: "#797d81",
    stripe: "#99342c",
    white: "#fdfbf6",
    yellow: "#efb633",
    bank: "#879560",
  };
  type Finish = keyof typeof colors;
  const batches = new Map<Finish, Surface>();
  function quad(
    mat: Finish,
    a: number[],
    b: number[],
    c: number[],
    d: number[],
  ) {
    if (!batches.has(mat)) batches.set(mat, { v: [], f: [] });
    const { v, f } = batches.get(mat)!;
    const n = v.length;
    v.push(a, b, c);
    if (c === d) f.push([n, n + 1, n + 2]);
    else {
      v.push(d);
      f.push([n, n + 1, n + 2, n + 3]);
    }
  }
  // Sweep an open or closed profile along a range of skew stations.
  function sweep(
    mat: Finish,
    section: number[][],
    start: number,
    end: number,
    step = 12,
  ) {
    const n = Math.ceil((end - start) / step);
    const row = (v: number) =>
      section.map(([q, dz]) => {
        const s = station(v, q);
        return point(s, q, height(s) + dz);
      });
    let a = row(start);
    for (let i = 1; i <= n; i++) {
      const b = row(start + ((end - start) * i) / n);
      for (let k = 1; k < a.length; k++)
        quad(mat, a[k - 1], a[k], b[k], b[k - 1]);
      a = b;
    }
  }
  const lo = -235,
    hi = 207;
  const [[south, skewS], [north, skewN]] = profile.abutments;
  // Subdivide across the skew so that paint and the roadway follow the same grade.
  const grid = (z: number) =>
    Array.from({ length: 37 }, (_, i) => [half * (i / 18 - 1), z]);
  sweep("deck", grid(0), lo, hi, 4);
  sweep("shadow", grid(-profile.slabFt), south, north, 6);
  for (const side of [-1, 1]) {
    const edge = side * half;
    sweep(
      "fascia",
      [
        [edge, -profile.slabFt],
        [edge, 0],
        [edge - side * 0.48, 1],
        [edge - side * 0.75, 3.4],
        [edge - side * 1.5, 3.4],
        [edge - side * 1.75, 1],
        [edge - side * 2.3, 0],
      ],
      lo,
      hi,
    );
    sweep(
      "stripe",
      [
        [edge + side * 0.018, -0.66],
        [edge + side * 0.018, -0.19],
      ],
      south,
      north,
    );
    for (const q of [side * 13, side * 49])
      sweep(
        Math.abs(q) === 13 ? "yellow" : "white",
        [
          [q - 0.25, 0.035],
          [q + 0.25, 0.035],
        ],
        lo,
        hi,
        4,
      );
    for (const q of [side * 25, side * 37])
      for (let s = -320; s < 320; s += 40) {
        const p = (s: number, u: number) => point(s, q + u, height(s) + 0.032);
        const [a, b] = [
          Math.max(s, station(lo, q)),
          Math.min(s + 10, station(hi, q)),
        ];
        if (b > a)
          quad("white", p(a, -0.25), p(a, 0.25), p(b, 0.25), p(b, -0.25));
      }
  }
  sweep(
    "fascia",
    [
      [-1.5, 0],
      [-0.62, 3.8],
      [0.62, 3.8],
      [1.5, 0],
    ],
    lo,
    hi,
  );
  for (let i = 0; i < profile.girders; i++) {
    const q = T.MathUtils.lerp(-half + 3, half - 3, i / (profile.girders - 1));
    const outer = i === 0 || i === profile.girders - 1;
    const section = outer
      ? [
          [-1.4, 3.83],
          [-1.4, 0],
          [1.4, 0],
          [1.4, 3.83],
        ]
      : [
          [-1.7, 3.83],
          [-1.7, 3.45],
          [-0.3, 3.2],
          [-0.3, 1.1],
          [-1.33, 0.55],
          [-1.33, 0],
          [1.33, 0],
          [1.33, 0.55],
          [0.3, 1.1],
          [0.3, 3.2],
          [1.7, 3.45],
          [1.7, 3.83],
        ];
    sweep(
      outer ? "fascia" : "beam",
      section.map(([x, y]) => [q + x, y - structure]),
      south + q * skewS,
      north + q * skewN,
    );
  }
  for (const { v, columns } of Object.values(profile.bentsFt)) {
    const band = (q: number) =>
      [
        [-1.8, 0],
        [-1.8, -3],
        [1.8, -3],
        [1.8, 0],
      ].map(([offset, z]) => {
        const s = station(v + offset, q);
        return point(s, q, height(s) - structure + z);
      });
    let a = band(-half - 1);
    for (let q = -half + 3; q <= half + 5; q += 4) {
      const b = band(Math.min(q, half + 1));
      for (let i = 0; i < 3; i++) quad("beam", a[i], a[i + 1], b[i + 1], b[i]);
      a = b;
    }
    for (const [x, y] of columns) {
      const bottom = [
        [1, 1],
        [-1, 1],
        [-1, -1],
        [1, -1],
      ].map(([u, w]) => [(x + 1.5 * u) * 0.3048, (y + 1.5 * w) * 0.3048, 0]);
      const top = bottom.map(([px, py]) => [
        px,
        py,
        (height((x - cx) * ax + (y - cy) * ay) - structure - 2.8) * 0.3048,
      ]);
      // Two columns are displaced to clear roadside equipment. Return their
      // cap to the girder line so there is no gap above the column.
      const offset = v + 0.045 * x - y;
      if (Math.abs(offset) > 1.8) {
        const cap = (u: number) =>
          [
            [-1.65, -0.1],
            [1.65, -0.1],
            [1.65, 2.7],
            [-1.65, 2.7],
          ].map(([dx, dz]) => [
            (x + dx) * 0.3048,
            u * 0.3048,
            top[0][2] + dz * 0.3048,
          ]);
        const start = cap(y - Math.sign(offset) * 1.55),
          end = cap(y + offset);
        for (let j = 0; j < 4; j++) {
          const k = (j + 1) % 4;
          quad("beam", start[j], end[j], end[k], start[k]);
        }
        quad("beam", start[0], start[1], start[2], start[3]);
      }
      for (let i = 0; i < 4; i++) {
        const j = (i + 1) % 4;
        quad("fascia", bottom[i], bottom[j], top[j], top[i]);
      }
    }
  }
  for (const [index, [v, slope]] of profile.abutments.entries()) {
    const toe = profile.toesFt[index],
      limit = index ? hi : lo;
    const bank = (q: number) => {
      const s = station(v + q * slope, q);
      return [
        point(station(toe, q), q, 0.15),
        point(s, q, height(s) - structure - 2),
        point(s, q, height(s)),
      ];
    };
    let a = bank(-half);
    for (let i = 1; i <= 24; i++) {
      const b = bank(half * (i / 12 - 1));
      quad("beam", a[0], a[1], b[1], b[0]);
      quad("shadow", a[1], a[2], b[2], b[1]);
      a = b;
    }
    for (const side of [-1, 1]) {
      const q = half * side;
      const far = station(limit, q),
        outer = q + side * 33;
      const foot = point(station(limit, outer), outer, 0.45);
      const ab = bank(q);
      quad("bank", ab[0], ab[1], ab[2], foot);
      quad("bank", ab[2], point(far, q, height(far)), foot, foot);
    }
  }
  for (const [key, geo] of batches) {
    const mesh = surface(
      geo,
      new T.MeshStandardMaterial({
        color: colors[key],
        side: T.DoubleSide,
        flatShading: true,
      }),
    );
    mesh.castShadow = key !== "white" && key !== "yellow";
    mesh.receiveShadow = key !== "deck";
    mesh.name = "shared/bridge/" + key;
    group.add(mesh);
  }
  return group;
}
