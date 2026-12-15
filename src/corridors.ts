import * as T from "three";
import data from "../data/approaches.json";
import profile from "../data/bridge.json";

// Interpolate perpendicular sections along the dominant plan axis in feet.
// Use the same widths for the visible verge and the background clearances.
export const corridors = data.roads.map(({ id, axis, sectionsFt }) => {
  const horizontal = axis === "x";
  const along = horizontal ? 0 : 1;
  const [x, y, span] = sectionsFt[0];
  const sign = Math.sign(sectionsFt[1][along] - sectionsFt[0][along]);
  const stations = sectionsFt.map(
    (row) => (row[along] - sectionsFt[0][along]) * sign,
  );
  const length = stations.at(-1)!;
  function section(d: number) {
    let i = 1;
    while (i < stations.length - 1 && stations[i] < d) i++;
    const t = (d - stations[i - 1]) / (stations[i] - stations[i - 1]);
    const [x, y, w] = sectionsFt[i - 1].map((a, j) =>
      T.MathUtils.lerp(a, sectionsFt[i][j], t),
    );
    return { x, y, radius: w / 2 };
  }
  function clearance(a: number, b: number) {
    const d = sign * (horizontal ? a - x : b - y);
    const s = section(d);
    return Math.max(-d, Math.abs(horizontal ? b - s.y : a - s.x) - s.radius);
  }
  return {
    id,
    horizontal,
    x,
    y,
    span,
    sign,
    section,
    stations,
    length,
    clearance,
  };
});

export function clearOfRoads(xFt: number, yFt: number, radiusFt: number) {
  const [nx, ny] = profile.normal,
    [cx, cy] = profile.originFt;
  const q = (xFt - cx) * nx + (yFt - cy) * ny;
  return (
    Math.abs(q) > profile.widthFt / 2 + radiusFt &&
    corridors.every((r) => r.clearance(xFt, yFt) > radiusFt * 1.2)
  );
}

// Sparse silhouettes along Spring Cypress, outside the sheet boundaries.
// Only the presence of roadside utilities is supported by the photographs.
export function utilities() {
  const posts = new T.InstancedMesh(
    new T.CylinderGeometry(0.115, 0.19, 13, 7),
    new T.MeshLambertMaterial({ color: 0x554d44 }),
    12,
  );
  posts.name = "illustrative/utilities";
  const wire: number[] = [];
  const matrix = new T.Matrix4();
  let index = 0;
  for (const road of corridors.filter((r) => r.horizontal)) {
    let previous: T.Vector3 | undefined;
    for (let i = 0; i < 6; i++) {
      const { x, y, radius } = road.section(105 + 165 * i);
      const top = new T.Vector3(
        x * 0.3048,
        12.8,
        -(y + road.sign * (radius + 18)) * 0.3048,
      );
      posts.setMatrixAt(index++, matrix.makeTranslation(top.x, 6.4, top.z));
      if (previous) {
        for (const drop of [0.25, 1.3, 2.35]) {
          for (let k = 0; k < 10; k++) {
            for (const t of [k / 10, (k + 1) / 10]) {
              const p = previous.clone().lerp(top, t);
              wire.push(p.x, p.y - drop - 4.8 * t * (1 - t), p.z);
            }
          }
        }
      }
      previous = top;
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(wire, 3));
  const lines = new T.LineSegments(
    geo,
    new T.LineBasicMaterial({
      color: 0x3e454b,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    }),
  );
  const group = new T.Group();
  group.add(posts, lines);
  return group;
}
