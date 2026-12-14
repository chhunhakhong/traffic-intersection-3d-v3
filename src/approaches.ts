import * as T from "three";
import { roadFt, type Finishes } from "./finishes";
import { bridgeSection, bridgeLimits, deckHalfFt } from "./bridge";

const ft = 0.3048;
const { west, south, width, height } = roadFt;
const east = west + width,
  north = south + height;
// Illustrative unmarked pavement at the six openings. Coordinates, width
// and length are plan feet. Direction is the change per foot along X or Y.
const roads = [
  { x: west, y: -25, dx: -1, dy: -0.055, span: 94 },
  { x: east, y: 45, dx: 1, dy: 0.055, span: 80 },
  { x: -311, y: north, dx: -0.58, dy: 1, span: 78 },
  { x: 91, y: north, dx: -0.58, dy: 1, span: 42 },
  { x: -10, y: south, dx: 0.58, dy: -1, span: 124 },
  { x: 325, y: south, dx: 0.58, dy: -1, span: 86 },
];

// Indexed strips with per-vertex opacity for the transition to the aerial.
function strips() {
  const vertices: number[] = [],
    uv: number[] = [],
    colors: number[] = [],
    indices: number[] = [];
  function strip(
    rows: number[],
    cols: number[],
    sample: (row: number, col: number) => number[],
  ) {
    for (const [i, row] of rows.entries()) {
      for (const [j, col] of cols.entries()) {
        const [x, y, z, alpha, u = x, v = y, tone = 1] = sample(row, col);
        const k = vertices.length / 3;
        vertices.push(x, z, -y);
        colors.push(tone, tone, tone, alpha);
        uv.push(u, v);
        if (i && j)
          indices.push(
            k - cols.length - 1,
            k - 1,
            k,
            k - cols.length - 1,
            k,
            k - cols.length,
          );
      }
    }
  }
  function geometry() {
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
    geo.setAttribute("color", new T.Float32BufferAttribute(colors, 4));
    geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }
  return { strip, geometry };
}

export function approaches(
  aerial: T.Mesh<T.PlaneGeometry, T.MeshBasicMaterial>,
  materials: Finishes,
) {
  const group = new T.Group();
  group.name = "illustrative/approaches";
  const pavement = strips(),
    banks = strips();
  const cos = Math.cos(0.058),
    sin = Math.sin(0.058);
  for (const { x, y, dx, dy, span } of roads) {
    const horizontal = Math.abs(dx) === 1;
    const r = span / 2;
    pavement.strip([0, 65, 145, 270], [-r, -r + 6, r - 6, r], (d, q) => {
      const a = (x + dx * d + (horizontal ? 0 : q)) * ft,
        b = (y + dy * d + (horizontal ? q : 0)) * ft;
      return [
        a,
        b,
        0,
        (1 - T.MathUtils.smoothstep(d, 45, 270)) * (Math.abs(q) === r ? 0 : 1),
        cos * a - sin * b,
        sin * a + cos * b,
        0.71,
      ];
    });
  }
  for (const limit of bridgeLimits) {
    const rows = Array.from({ length: 25 }, (_, i) => i * 12);
    const deck = Array.from(
      { length: 37 },
      (_, i) => deckHalfFt * (i / 18 - 1),
    );
    const sample = (d: number, q: number) => {
      const {
        xyz: [x, y, z],
        u,
        v,
      } = bridgeSection(limit, d, q);
      const alpha = 1 - T.MathUtils.smoothstep(d, 130, 288);
      return [x, y, z, alpha, u, v];
    };
    pavement.strip(rows, deck, sample);
    for (const side of [-1, 1])
      banks.strip(rows, [side * deckHalfFt, side * (deckHalfFt + 33)], sample);
    // Taper the central barrier and parapets into the unmarked continuation.
    for (const q of [-deckHalfFt + 1.3, 0, deckHalfFt - 1.3]) {
      pavement.strip(rows, [-1.2, -0.5, 0.5, 1.2], (d, offset) => {
        const [x, y, z, alpha, u, v] = sample(d, q + offset);
        const rise = (Math.abs(offset) < 1 ? 3.4 : 0) * ft * alpha;
        return [x, y, z + rise, alpha, u, v + rise, 1.55];
      });
    }
  }
  function add(
    name: string,
    geometry: T.BufferGeometry,
    map: T.Texture,
    color: T.Color,
  ) {
    const material = new T.MeshLambertMaterial({
      map,
      color,
      side: T.DoubleSide,
      transparent: true,
      vertexColors: true,
      flatShading: true,
    });
    material.forceSinglePass = true;
    const mesh = new T.Mesh(geometry, material);
    mesh.name = group.name + "/" + name;
    group.add(mesh);
  }
  add(
    "pavement",
    pavement.geometry(),
    materials.road.map!,
    new T.Color("#a6a8ab"),
  );
  add("banks", banks.geometry(), materials.grass.map!, new T.Color("#819957"));

  // Trace the registered aerial back over just the outside margins, fading
  // to zero toward the site interior and at each approach. Leave paint clear.
  const edges = strips();
  const corners = aerial.geometry.getAttribute("position");
  const corner = (i: number) => new T.Vector3().fromBufferAttribute(corners, i);
  const origin = corner(0),
    right = corner(1).sub(origin),
    down = corner(2).sub(origin);
  const steps = (length: number) =>
    Array.from({ length: Math.ceil(length / 5) + 1 }, (_, i) =>
      Math.min(i * 5, length),
    );
  for (const horizontal of [true, false]) {
    for (const side of [-1, 1]) {
      const start = horizontal
        ? side > 0
          ? north
          : south
        : side > 0
          ? east
          : west;
      const openings = roads.filter((r) => (horizontal ? r.y : r.x) === start);
      edges.strip(
        [0, 8, 22, 45, 65],
        steps(horizontal ? width : height),
        (d, t) => {
          const x = horizontal ? west + t : start - side * d;
          const y = horizontal ? start - side * d : south + t;
          let opacity =
            1 - T.MathUtils.smoothstep(d, horizontal && side > 0 ? 23 : 9, 65);
          for (const r of openings) {
            const gap =
              Math.abs(horizontal ? x - r.x + r.dx * d : y - r.y + r.dy * d) -
              r.span / 2;
            opacity *= T.MathUtils.smoothstep(gap, -3, 10);
          }
          const p = new T.Vector3(x * ft, 0, -y * ft).sub(origin);
          return [
            x * ft,
            y * ft,
            0.165,
            opacity,
            p.dot(right) / right.lengthSq(),
            1 - p.dot(down) / down.lengthSq(),
          ];
        },
      );
    }
  }
  const mat = new T.MeshBasicMaterial({
    map: aerial.material.map,
    transparent: true,
    vertexColors: true,
    side: T.DoubleSide,
    depthWrite: false,
    // Keep the blend above the raised turf at shallow angles on small screens.
    polygonOffset: true,
    polygonOffsetFactor: -0.5,
    polygonOffsetUnits: -2,
  });
  mat.forceSinglePass = true;
  mat.color = aerial.material.color;
  const edge = new T.Mesh(edges.geometry(), mat);
  edge.name = group.name + "/aerial";
  group.add(edge);
  return group;
}
