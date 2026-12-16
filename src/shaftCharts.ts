import * as T from "three";

// A row has 20 independent N/W/S/E charts. The first PNG row is the foot
// of face zero. Keep three replicated texels on each side of every chart.
export const width = 6,
  height = 24,
  pad = 3,
  size = 240;
export const left = (face: number) => (face % 20) * (width + 2 * pad) + pad;
export const bottom = (face: number) =>
  Math.floor(face / 20) * (height + 2 * pad) + pad;

export function unwrap(geometry: T.BufferGeometry) {
  const pos = geometry.attributes.position;
  const uv = [];
  for (let i = 0; i < pos.count; i++) {
    const face = Math.floor(i / 24);
    const u = +(i % 4 === 1 || i % 4 === 2);
    const v = pos.getY(i) / pos.getY(face * 24 + 23);
    uv.push(
      (left(face) + width * u) / size,
      (bottom(face) + height * v) / size,
    );
  }
  geometry.setAttribute("uv2", new T.Float32BufferAttribute(uv, 2));
}
