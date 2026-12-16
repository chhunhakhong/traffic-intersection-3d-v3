import * as T from "three";
import { crossingOffset } from "./pedestrian";
import { trafficModels } from "./trafficModels";
import routes from "../data/demo.json";
import { point } from "./site";

// Integral of smoothstep over a four-second acceleration to 8 m/s.
// Reverse the same curve on approach so velocity and acceleration meet at rest.
function travel(seconds: number) {
  const t = T.MathUtils.clamp(seconds / 4, 0, 1);
  return 32 * (t ** 3 - t ** 4 / 2) + 8 * Math.max(seconds - 4, 0);
}

export function demonstration(
  proposed: T.Group,
  warm: (model: T.Group) => Promise<void>,
) {
  const group = new T.Group();
  group.name = "illustrative/traffic";
  group.visible = false;
  // Reuse the actual curved dark lens when a circular indication goes out.
  const off = (
    proposed.getObjectByName(
      "proposed/lenses/" + routes.roads[0].poles[0] + "/1",
    ) as T.Mesh
  ).material;
  const lit = [
    null,
    new T.MeshBasicMaterial({ toneMapped: false, color: 0xffbf0a }),
    new T.MeshBasicMaterial({ toneMapped: false, color: 0x22ff9a }),
  ];
  const models = trafficModels(warm);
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
          const { body: vehicle, roll } = models.vehicle(road + j + i);
          vehicle.name = "illustrative/car/" + id + "/" + j + "/" + i;
          vehicle.rotation.y = Math.atan2(-dir.x, -dir.z);
          group.add(vehicle);
          const range = stopsFt.length > 1 ? 58 : 86;
          const maxInbound = Math.min(range, start.distanceTo(stop) - 2.8);
          const maxOutbound = Math.min(range, end.distanceTo(stop) - 2.8);
          return (elapsed: number) => {
            const t = elapsed - i * 1.35;
            const delta = t < 15 ? travel(t) : -travel(34 - t);
            roll(delta, t <= 0 || t >= 30);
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
  const walk = new T.MeshBasicMaterial({
    toneMapped: false,
    map: new T.CanvasTexture(canvas),
  });
  const people = routes.walksFt.map(([a, b], i) => {
    const { body, stride } = models.walker(i);
    body.name = "illustrative/person/" + i;
    group.add(body);
    const start = point(a, 0),
      end = point(b, 0);
    const length = start.distanceTo(end);
    // Pass just to the right of the fixed eye at the west crossing.
    const direction = end.clone().sub(start);
    body.lookAt(direction);
    const right = direction.cross(body.up).normalize();

    return (time: number) => {
      const t = T.MathUtils.clamp(time - 32, 0, 17);
      const distance =
        (length / 16) *
        (t < 1 ? (t * t) / 2 : t > 16 ? 16 - (17 - t) ** 2 / 2 : t - 0.5);
      body.position.lerpVectors(start, end, distance / length);
      body.position.addScaledVector(right, crossingOffset(i, distance));
      stride(distance, length, Math.min(t, 17 - t, 1));
    };
  });
  return {
    group,
    night: models.night,
    credits: models.credits,
    reset() {
      crossing.material = hand;
      group.visible = false;
    },
    dispose() {
      models.dispose();
      walk.map?.dispose();
      walk.dispose();

      for (const lamp of lit) lamp?.dispose();
    },
    update(seconds: number, eye: T.Vector3) {
      const time = seconds % routes.cycleSeconds;
      crossing.material = time >= 32 && time < 49 ? walk : hand;
      motions.forEach((update) => update(time));
      people.forEach((update) => update(time));
      models.focus(eye);
    },
  };
}
