import * as T from "three";
import signals from "../data/signals.json";
import roadURL from "../data/source/p3_rd_mesh.json?url";
import existingURL from "../data/source/p3_mk_mesh.json?url";
import proposedURL from "../data/source/p5b_proposed_mk_ramps.json?url";

export type Condition = keyof typeof signals;
export type Pole = (typeof signals)[Condition][number];
const up = new T.Vector3(0, 1, 0);
export const point = ([x, y]: number[], height: number) =>
  new T.Vector3(x, height, -y).multiplyScalar(0.3048);

type Surface = { v: number[][]; f: number[][] };
function surface({ v, f }: Surface, color: string) {
  const geo = new T.BufferGeometry();
  geo.setAttribute(
    "position",
    new T.Float32BufferAttribute(
      v.flatMap(([x, y, z]) => [x, z, -y]),
      3,
    ),
  );
  geo.setIndex(
    f.flatMap((face) =>
      face.slice(2).flatMap((c, i) => [face[0], face[i + 1], c]),
    ),
  );
  return new T.Mesh(
    geo,
    new T.MeshStandardMaterial({
      color,
      side: T.DoubleSide,
      flatShading: true,
    }),
  );
}

async function read(url: string) {
  const response = await fetch(url);
  if (!response.ok) throw Error("Could not load site geometry");
  return response.json();
}

export async function loadSite() {
  const [roads, paint, changes] = await Promise.all([
    read(roadURL),
    read(existingURL),
    read(proposedURL),
  ]);
  const base = new T.Group();
  const colors: Record<string, string> = {
    E_RD_Pavement: "#425669",
    E_RD_Roadside: "#214342",
    E_RD_Curb: "#a1b4bc",
    E_RD_Sidewalk_assumed: "#81969d",
  };
  for (const [name, data] of Object.entries<Surface>(roads))
    base.add(surface(data, colors[name] ?? "#789193"));
  const existing = new T.Group(),
    proposed = new T.Group();
  for (const [group, white, yellow] of [
    [existing, paint.white, paint.yellow],
    [proposed, ...changes.objs.slice(0, 2)],
  ] as const) {
    group.add(surface(white, "#eefaff"), surface(yellow, "#ffcc51"));
  }
  return { base, existing, proposed };
}

export function equipment(pole: Pole, accent: string) {
  const group = new T.Group();
  const steel = new T.MeshStandardMaterial({ color: accent });
  const dark = new T.MeshStandardMaterial({ color: "#101822" });
  function tube(a: T.Vector3, b: T.Vector3, r: number, end = r) {
    const dir = b.clone().sub(a);
    const part = new T.Mesh(
      new T.CylinderGeometry(end, r, dir.length(), 12),
      steel,
    );
    part.position.lerpVectors(a, b, 0.5);
    part.quaternion.setFromUnitVectors(up, dir.normalize());
    group.add(part);
  }
  tube(point(pole.xy, 0), point(pole.xy, 30), 0.25, 0.13);
  tube(point(pole.xy, 0), point(pole.xy, 1.6), 0.46);
  const root = point(pole.xy, 19.5);
  const arms = pole.arms.map((xy) => new T.Line3(root, point(xy, 20.5)));
  for (const arm of arms) tube(root, arm.end, 0.17, 0.085);
  for (const h of pole.heads) {
    const pos = point(h.xy, 15.8);
    if (h.arm !== null) {
      const arm = arms[h.arm];
      pos.y = root.y;
      arm.closestPointToPoint(pos, true, pos);
      const mount = pos.clone();
      pos.y = 18.075 * 0.3048;
      tube(mount, pos, 0.045);
    } else tube(point(pole.xy, 15.8), pos, 0.05);
    const vertical = h.kind.startsWith("v");
    const n = Number(h.kind[1]);
    const head = new T.Mesh(
      new T.BoxGeometry(
        vertical ? 0.53 : n * 0.4,
        vertical ? n * 0.4 : 0.53,
        0.29,
      ),
      dark,
    );
    head.position.copy(pos);
    head.rotation.y = Math.PI / 2 + (h.facing * Math.PI) / 180;
    for (let i = 0; i < n; i++) {
      const lens = new T.Mesh(
        new T.CircleGeometry(0.14, 12),
        new T.MeshBasicMaterial({ color: i === 0 ? "#ff614d" : "#354454" }),
      );
      const offset = (i - (n - 1) / 2) * 0.38;
      lens.position.set(vertical ? 0 : offset, vertical ? -offset : 0, 0.146);
      head.add(lens);
    }
    group.add(head);
  }
  return group;
}
