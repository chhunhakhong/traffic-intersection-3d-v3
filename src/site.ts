import { roadside } from "./roadside";
import { context } from "./context";
import * as T from "three";
import signals from "../data/signals.json";
import { bridge } from "./bridge";
import existingURL from "../data/source/p3_mk_mesh.json?url";
import proposedURL from "../data/source/p5b_proposed_mk_ramps.json?url";
import { ground, surface, proposedPaint } from "./surfaces";
import { equipment } from "./equipment";

export type Condition = keyof typeof signals;
export type Pole = (typeof signals)[Condition][number];
export const point = ([x, y]: number[], height: number) =>
  new T.Vector3(x, height, -y).multiplyScalar(0.3048);

async function read(url: string) {
  const response = await fetch(url);
  if (!response.ok) throw Error("Could not load site geometry");
  return response.json();
}
export async function loadSite() {
  const [paint, changes, backdrop] = await Promise.all([
    read(existingURL),
    read(proposedURL),
    context(),
  ]);
  const base = new T.Group(),
    existing = new T.Group(),
    proposed = new T.Group();
  const pavement = { existing: new T.Group(), proposed: new T.Group() };
  const hardware = { existing: new T.Group(), proposed: new T.Group() };
  ground(base, pavement.existing, pavement.proposed);
  const mainlanes = bridge();
  base.add(mainlanes);
  const white = new T.MeshStandardMaterial({
    color: 0xfffdf5,
    side: T.DoubleSide,
    flatShading: true,
  });
  const yellow = white.clone();
  yellow.color.set("#f8bd23");
  const [revised, shadow] = proposedPaint(changes.objs[0]);
  const contrast = white.clone();
  contrast.color.set("#26292b");
  pavement.proposed.add(surface(shadow, contrast));
  const pins = [];
  for (const mode of ["existing", "proposed"] as const) {
    const group = mode === "existing" ? existing : proposed;
    group.add(pavement[mode], hardware[mode]);
    hardware[mode].add(roadside(mode));
    const [w, y] =
      mode === "existing"
        ? [paint.white, paint.yellow]
        : [revised, changes.objs[1]];
    pavement[mode].add(surface(w, white), surface(y, yellow));
    for (const pole of signals[mode]) {
      const model = equipment(pole, mode);
      hardware[mode].add(model);
      pins.push({ mode, pole });
    }
  }
  pavement.proposed.add(surface(changes.objs[2], white));
  base.add(roadside("shared"));
  return {
    base,
    existing,
    proposed,
    pins,
    backdrop,
    mainlanes,
    hardware,
    pavement,
  };
}
