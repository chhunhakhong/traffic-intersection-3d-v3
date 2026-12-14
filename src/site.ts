import { roadside } from "./roadside";
import { context } from "./context";
import * as T from "three";
import signals from "../data/signals.json";
import { bridge } from "./bridge";

import { finishes } from "./finishes";
import { ground, markings } from "./surfaces";
import { equipment } from "./equipment";

export type Condition = keyof typeof signals;
export type Pole = (typeof signals)[Condition][number];
export const point = ([x, y]: number[], height: number) =>
  new T.Vector3(x, height, -y).multiplyScalar(0.3048);

export async function loadSite() {
  const backdrop = await context();
  const base = new T.Group(),
    existing = new T.Group(),
    proposed = new T.Group();
  const pavement = { existing: new T.Group(), proposed: new T.Group() };
  const hardware = { existing: new T.Group(), proposed: new T.Group() };
  const materials = finishes();
  ground(base, pavement.existing, pavement.proposed, materials);
  const mainlanes = bridge();
  base.add(mainlanes);
  const pins = [];
  for (const mode of ["existing", "proposed"] as const) {
    const group = mode === "existing" ? existing : proposed;
    group.add(pavement[mode], hardware[mode]);
    hardware[mode].add(roadside(mode));
    pavement[mode].add(markings(mode, materials));
    for (const pole of signals[mode]) {
      const model = equipment(pole, mode);
      hardware[mode].add(model);
      pins.push({ mode, pole });
    }
  }

  base.add(roadside("shared"));
  return {
    base,
    existing,
    proposed,
    pins,
    ...backdrop,
    mainlanes,
    hardware,
    pavement,
  };
}
