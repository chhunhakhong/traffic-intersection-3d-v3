import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import routes from "../data/demo.json";
import { point } from "./site";

// Illustrative movements. Distances along each straight lane are in feet.
function car(color: string) {
  const group = new T.Group();
  const metal = new T.MeshStandardMaterial({ color, metalness: 0.25 });
  const dark = new T.MeshStandardMaterial({ color: 0x172538 });
  function part(size: number[], pos: number[], material: T.Material) {
    const mesh = new T.Mesh(new RoundedBoxGeometry(...size, 2, 0.14), material);
    mesh.position.fromArray(pos);
    group.add(mesh);
  }
  part([1.83, 0.8, 4.55], [0, 0.69, 0], metal);
  part([1.64, 0.68, 2.58], [0, 1.12, 0.16], dark);
  part([1.58, 0.14, 2.33], [0, 1.45, 0.18], metal);
  for (const side of [-1, 1]) {
    for (const end of [-1, 1]) {
      const wheel = new T.Mesh(
        new T.CylinderGeometry(0.325, 0.325, 0.23, 16).rotateZ(Math.PI / 2),
        dark,
      );
      wheel.position.set(0.84 * side, 0.33, 1.43 * end);
      group.add(wheel);
    }
    part(
      [0.45, 0.14, 0.09],
      [side * 0.58, 0.83, -2.27],
      new T.MeshBasicMaterial({ color: 0xfff4cb }),
    );
    part(
      [0.5, 0.16, 0.09],
      [side * 0.57, 0.83, 2.27],
      new T.MeshBasicMaterial({ color: 0xe73023 }),
    );
  }
  return group;
}
function walker() {
  const body = new T.Group();
  const skin = new T.MeshStandardMaterial({ color: 0xb57950 });
  const coat = new T.MeshStandardMaterial({ color: 0xf69d30 });
  const pants = new T.MeshStandardMaterial({ color: 0x203451 });
  const head = new T.Mesh(new T.SphereGeometry(0.13), skin);
  head.position.y = 1.62;
  const torso = new T.Mesh(new T.CapsuleGeometry(0.19, 0.32), coat);
  torso.position.y = 1.17;
  body.add(head, torso);
  const limbs = [-1, 1].flatMap((side) =>
    [false, true].map((arm) => {
      const length = arm ? 0.62 : 0.84,
        radius = arm ? 0.057 : 0.083;
      const limb = new T.Mesh(
        new T.CapsuleGeometry(radius, length - 2 * radius).translate(
          0,
          -length / 2,
          0,
        ),
        arm ? coat : pants,
      );
      limb.position.set(side * (arm ? 0.218 : 0.097), arm ? 1.38 : 0.85, 0);
      body.add(limb);
      return limb;
    }),
  );
  return { body, limbs };
}

export function demonstration(proposed: T.Group) {
  const group = new T.Group();
  group.name = "illustrative/traffic";
  group.visible = false;
  const off = new T.MeshStandardMaterial({ color: 0x23292a });
  const lit = [
    null,
    new T.MeshBasicMaterial({ color: 0xffbf0a }),
    new T.MeshBasicMaterial({ color: 0x22ff9a }),
  ];
  const cars = [
    "#2767a1",
    "#ca452c",
    "#eef0ec",
    "#568576",
    "#e8b74d",
    "#506286",
  ];
  const motions = routes.roads.map(
    ({ pathFt, stopsFt, poles, greenStart, id }, road) => {
      const start = point(pathFt[0], 0),
        end = point(pathFt[1], 0);
      const dir = end.clone().sub(start).normalize();
      const lamps = poles.flatMap((p) =>
        lit.map((mat, index) => {
          const mesh = proposed.getObjectByName(
            "proposed/lenses/" + p + "/" + index,
          ) as T.Mesh;
          return { mesh, index, on: mat ?? mesh.material };
        }),
      );
      const queue = stopsFt.flatMap((x, j) =>
        [0, 1].map((i) => {
          const stop = start
            .clone()
            .addScaledVector(
              dir,
              (x * 0.3048 - start.x) / dir.x - (4 + i * 6.2),
            );
          const vehicle = car(cars[(road + j + 2 * i) % cars.length]);
          vehicle.name = "illustrative/car/" + id + "/" + j + "/" + i;
          vehicle.rotation.y = Math.atan2(-dir.x, -dir.z);
          group.add(vehicle);
          const range = stopsFt.length > 1 ? 58 : 86;
          const maxInbound = Math.min(range, start.distanceTo(stop) - 2.4);
          const maxOutbound = Math.min(range, end.distanceTo(stop) - 2.4);
          return (elapsed: number) => {
            const t = elapsed - i * 1.35;
            // Accelerate from rest, cruise, then replenish the queue during red.
            const delta =
              t < 0
                ? 0
                : t < 15
                  ? t < 4
                    ? t * t
                    : 8 * t - 16
                  : -Math.min(range, Math.max(0, 34 - t) ** 2 * 0.55);
            vehicle.visible = delta < maxOutbound && delta > -maxInbound;
            vehicle.position.copy(stop).addScaledVector(dir, delta);
          };
        }),
      );
      return (time: number) => {
        const elapsed =
          (time + routes.cycleSeconds - greenStart) % routes.cycleSeconds;
        const active = elapsed < 10 ? 2 : elapsed < 13 ? 1 : 0;
        for (const { mesh, index, on } of lamps)
          mesh.material = active === index ? on : off;
        queue.forEach((update) => update(elapsed));
      };
    },
  );
  const crossing = proposed.getObjectByName(
    "proposed/pedestrian/demo-crossings",
  ) as T.Mesh;
  const hand = crossing.material;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 192;
  const pen = canvas.getContext("2d")!;
  pen.fillStyle = "#181c20";
  pen.fillRect(0, 0, 192, 192);
  pen.fillStyle = pen.strokeStyle = "#ecfff6";
  pen.beginPath();
  pen.arc(106, 34, 14, 0, Math.PI * 2);
  pen.fill();
  pen.lineWidth = 15;
  pen.lineJoin = pen.lineCap = "round";
  pen.beginPath();
  pen.moveTo(46, 90);
  pen.lineTo(96, 58);
  pen.lineTo(144, 91);
  pen.moveTo(96, 58);
  pen.lineTo(88, 105);
  pen.lineTo(51, 163);
  pen.moveTo(88, 105);
  pen.lineTo(133, 163);
  pen.stroke();
  const walk = new T.MeshBasicMaterial({ map: new T.CanvasTexture(canvas) });
  const people = routes.walksFt.map(([a, b], i) => {
    const { body, limbs } = walker();
    body.name = "illustrative/person/" + i;
    group.add(body);
    const start = point(a, 0),
      end = point(b, 0);
    body.lookAt(end.clone().sub(start));
    return (time: number) => {
      const t = T.MathUtils.clamp((time - 32) / 17, 0, 1);
      body.position.lerpVectors(start, end, t);
      limbs.forEach(
        (part, j) =>
          (part.rotation.x =
            (t > 0 && t < 1 ? Math.sin(time * 10) * 0.39 : 0) *
            [1, -1, -1, 1][j]),
      );
    };
  });
  return {
    group,
    update(seconds: number) {
      const time = seconds % routes.cycleSeconds;
      crossing.material = time >= 32 && time < 49 ? walk : hand;
      motions.forEach((update) => update(time));
      people.forEach((update) => update(time));
    },
  };
}
