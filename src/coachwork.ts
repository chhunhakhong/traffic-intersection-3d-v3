import * as T from "three";

// Loft transverse sections from bumper to bumper. The skirt folds in over
// each wheel, leaving a real opening and a shaded return behind the arch.
// Local metres with the front at -Z.
export function bodyShell(
  width: number,
  length: number,
  belt: number,
  r: number,
) {
  const stations = new Set<number>([0]);
  for (const side of [-1, 1]) {
    for (const d of [0, 0.035, 0.1, 0.2, 0.36])
      stations.add(side * (length / 2 - d));
    for (let i = 0; i <= 20; i++)
      stations.add(
        side * length * 0.315 + (r + 0.064) * Math.cos((i * Math.PI) / 20),
      );
  }
  const skin: number[] = [],
    lining: number[] = [],
    faces: number[] = [];
  const rows = Array.from(stations).sort((a, b) => a - b);
  const caps: T.BufferGeometry[] = [];
  for (const [i, z] of rows.entries()) {
    const end = length / 2 - Math.abs(z);
    const round = 1 - T.MathUtils.smoothstep(end, 0, 0.32);
    const hood = 1 - T.MathUtils.smoothstep(end, 0, 1.24);
    const top = belt - hood * (z < 0 ? 0.11 : 0.045) - round * 0.05;
    const offset = Math.abs(z) - length * 0.315;
    const arch = Math.abs(offset) <= r + 0.06401;
    const bottom = arch
      ? r + Math.sqrt(Math.max(0, (r + 0.064) ** 2 - offset ** 2))
      : 0.235 + 0.06 * round;
    const x = width / 2 - round * 0.112 - 0.035 * hood;
    const shoulder = Math.max(bottom + 0.028, top - 0.13);
    const half = [
      [x - 0.036, bottom],
      [x + 0.008, bottom + 0.024],
      [x + 0.012, shoulder],
      [x - 0.012, top - 0.06],
      [x - 0.064, top - 0.018],
      [x - 0.18, top],
    ];
    const section = [
      ...half.map(([x, y]) => [-x, y]),
      [0, top + 0.024],
      ...half.reverse(),
    ];
    for (const [j, [x, y]] of section.entries()) {
      const k = skin.length / 3;
      skin.push(x, y, z);
      const n = section.length;
      if (i && j) faces.push(k - n - 1, k - 1, k, k - n - 1, k, k - n);
    }
    for (const side of [-1, 1]) {
      lining.push(
        side * (x - 0.036),
        bottom,
        z,
        side * (x - 0.32),
        bottom - 0.04,
        z,
      );
    }
    if (i === 0 || i === rows.length - 1) {
      const shape = new T.Shape(section.map(([x, y]) => new T.Vector2(x, y)));
      const cap = new T.ShapeGeometry(shape);
      if (z < 0) cap.rotateY(Math.PI);
      caps.push(cap.translate(0, 0, z));
    }
  }
  const wells: number[] = [];
  for (let i = 4; i < lining.length / 3; i += 4)
    for (const k of [i, i + 2]) wells.push(k - 4, k - 3, k, k, k - 3, k + 1);
  function mesh(coords: number[], index: number[]) {
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(coords, 3));
    geo.setAttribute(
      "uv",
      new T.BufferAttribute(new Float32Array((coords.length / 3) * 2), 2),
    );
    geo.setIndex(index);
    geo.computeVertexNormals();
    return geo;
  }
  return { panels: [mesh(skin, faces), ...caps], wells: mesh(lining, wells) };
}
