import { roadside } from "./roadside";
import { approaches } from "./approaches";
import { context } from "./context";
import * as T from "three";
import signals from "../data/signals.json";
import { bridge } from "./bridge";

import { finishes } from "./finishes";
import { ground, markings } from "./surfaces";
import { equipment, equipmentParts } from "./equipment";

export type Condition = keyof typeof signals;
export type Pole = (typeof signals)[Condition][number];
export const point = ([x, y]: number[], height: number) =>
  new T.Vector3(x, height, -y).multiplyScalar(0.3048);

export async function loadSite() {
  // Load the local aerial while building the pavement and equipment.
  const surroundings = context();
  const materials = finishes();
  const base = new T.Group(),
    existing = new T.Group(),
    proposed = new T.Group();
  const pavement = { existing: new T.Group(), proposed: new T.Group() };
  const hardware = { existing: new T.Group(), proposed: new T.Group() };
  ground(base, pavement.existing, pavement.proposed, materials);
  const mainlanes = bridge(materials);
  base.add(mainlanes);
  const pins = [];
  const parts = equipmentParts();
  for (const mode of ["existing", "proposed"] as const) {
    const group = mode === "existing" ? existing : proposed;
    group.add(pavement[mode], hardware[mode]);
    hardware[mode].add(roadside(mode, materials.steel));
    pavement[mode].add(markings(mode, materials));
    for (const pole of signals[mode]) {
      const model = equipment(pole, mode, materials.steel, parts);
      hardware[mode].add(model);
      pins.push({ mode, pole });
    }
  }

  base.add(roadside("shared", materials.steel));
  const scenery = await surroundings;
  scenery.backdrop.add(approaches(scenery.aerial, materials));
  return {
    materials,
    steel: materials.steel,
    paint: materials.white,
    base,
    existing,
    proposed,
    pins,
    ...scenery,
    mainlanes,
    hardware,
    pavement,
  };
}
