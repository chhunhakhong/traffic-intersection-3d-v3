import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

// Local +Z follows the crossing. The west path skirts the saved eye.
export function crossingOffset(index: number, distanceM: number) {
  return index === 0 ? 0.78 * (1 - T.MathUtils.smoothstep(distanceM, 3, 9)) : 0;
}

export function footstep(
  index: number,
  i: number,
  distance: number,
  length: number,
  step: number,
) {
  // Each foot rests for half a stride. Interpolate between two fixed
  // landings for the other half, shortening the first and last swing.
  const k = 2 * Math.floor((distance / step + 0.5 - i) / 2) + i;
  const from = Math.max(0, k * step),
    to = Math.min(length, (k + 2) * step);
  const t = T.MathUtils.smoothstep(
    distance,
    Math.max(0, (k + 0.5) * step),
    Math.min(length, (k + 1.5) * step),
  );
  const landing = T.MathUtils.lerp(from, to, t);
  const lift = Math.sin(t * Math.PI) * 0.121;
  const z = landing - distance;
  const lateral =
    crossingOffset(index, distance) - crossingOffset(index, landing);
  return { lift, z, lateral, t };
}

export function pedestrian(index: number, shade: T.Material) {
  const body = new T.Group(),
    torso = new T.Group();
  body.add(torso);
  const fabric = (color: number) =>
    new T.MeshStandardMaterial({ color, roughness: 0.85 });
  const skin = fabric(index ? 0x985d39 : 0xc38761);
  const shirt = fabric(index ? 0x359797 : 0xe79538);
  const trousers = fabric(0x304055),
    dark = fabric(0x19202d),
    sole = fabric(0xaaa99d);
  const hair = fabric(0x382e29);
  function add(
    parent: T.Object3D,
    material: T.Material,
    geometry: T.BufferGeometry,
    x: number,
    y: number,
    z = 0,
  ) {
    const mesh = new T.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }
  const oval = (x: number, y: number, z: number) =>
    new T.SphereGeometry(1, 16, 12).scale(x, y, z);
  const box = (w: number, h: number, d: number, r: number) =>
    new RoundedBoxGeometry(w, h, d, 2, r);
  const shadow = new T.PlaneGeometry().rotateX(-Math.PI / 2);
  add(body, shade, shadow, 0, 0.016).scale.set(0.8, 1, 0.65);
  // Profiles are [radius, elevation] in metres from the hip.
  function profile(points: number[][], depth: number) {
    return new T.LatheGeometry(
      points.map(([r, y]) => new T.Vector2(r, y)),
      20,
    ).scale(1, 1, depth);
  }
  add(torso, trousers, oval(0.178, 0.127, 0.127), 0, 0);
  add(
    torso,
    shirt,
    profile(
      [
        [0, 0.014],
        [0.175, 0.02],
        [0.183, 0.049],
        [0.163, 0.15],
        [0.194, 0.34],
        [0.208, 0.432],
        [0.185, 0.476],
        [0.086, 0.516],
        [0, 0.51],
      ],
      0.68,
    ),
    0,
    0,
  );
  add(
    torso,
    skin,
    new T.CylinderGeometry(0.059, 0.073, 0.15, 14),
    0,
    0.541,
    0.013,
  );
  add(
    torso,
    shirt,
    new T.TorusGeometry(0.081, 0.011, 8, 24).rotateX(Math.PI / 2),
    0,
    0.516,
    0.006,
  );
  add(torso, skin, oval(0.091, 0.121, 0.105), 0, 0.66, 0.032);
  add(torso, skin, oval(0.017, 0.023, 0.019), 0, 0.645, 0.13);
  add(torso, hair, oval(0.102, 0.105, 0.111), 0, 0.701, 0.004).rotation.x =
    0.23;
  if (index) add(torso, hair, oval(0.067, 0.064, 0.061), 0, 0.741, -0.078);
  add(torso, dark, box(0.278, 0.386, 0.152, 0.063), 0, 0.24, -0.152);
  add(torso, trousers, box(0.238, 0.147, 0.056, 0.023), 0, 0.168, -0.229);
  add(torso, sole, box(0.084, 0.018, 0.009, 0.004), 0, 0.192, -0.258);
  const legs = [-1, 1].map((side, i) => {
    add(torso, skin, oval(0.017, 0.028, 0.02), side * 0.088, 0.65, 0.013);
    add(torso, dark, oval(0.01, 0.006, 0.006), side * 0.037, 0.668, 0.127);
    // Wide straps follow the collar, then fold down behind the shoulder.
    const strap = new T.CatmullRomCurve3([
      new T.Vector3(0.134 * side, 0.18, 0.048),
      new T.Vector3(0.135 * side, 0.365, 0.109),
      new T.Vector3(0.126 * side, 0.49, 0.063),
      new T.Vector3(0.122 * side, 0.52, -0.008),
      new T.Vector3(0.113 * side, 0.482, -0.096),
      new T.Vector3(0.095 * side, 0.36, -0.14),
    ]);
    add(torso, dark, new T.TubeGeometry(strap, 18, 0.021, 8), 0, 0);
    const arm = new T.Group();
    arm.position.set(side * 0.203, 0.408, 0);
    arm.rotation.z = side * 0.087;
    torso.add(arm);
    add(arm, shirt, new T.CapsuleGeometry(0.068, 0.106, 5, 12), 0, -0.058);
    add(arm, skin, new T.CapsuleGeometry(0.052, 0.15, 5, 12), 0, -0.21);
    const elbow = new T.Group();
    elbow.position.y = -0.285;
    arm.add(elbow);
    add(
      elbow,
      skin,
      profile(
        [
          [0, -0.28],
          [0.031, -0.26],
          [0.047, -0.09],
          [0.046, 0],
          [0, 0.03],
        ],
        0.96,
      ),
      0,
      0,
    );
    add(elbow, skin, oval(0.033, 0.074, 0.045), 0, -0.297);
    const link = 0.446;
    const thigh = add(
      body,
      trousers,
      profile(
        [
          [0, -0.48],
          [0.069, -0.45],
          [0.073, -0.35],
          [0.096, -0.099],
          [0.091, 0],
          [0, 0.04],
        ],
        1.11,
      ),
      side * 0.086,
      0,
    );
    const calf = add(
      thigh,
      trousers,
      profile(
        [
          [0, -0.44],
          [0.058, -0.437],
          [0.059, -0.39],
          [0.076, -0.15],
          [0.066, 0.004],
          [0, 0.041],
        ],
        1.04,
      ),
      0,
      -link,
    );
    const shoe = add(
      body,
      dark,
      box(0.123, 0.108, 0.262, 0.046),
      side * 0.086,
      0,
      0.05,
    );
    shoe.name = "illustrative/shoe/" + i;
    add(shoe, sole, box(0.126, 0.03, 0.27, 0.014), 0, -0.046);
    const contact = add(body, shade, shadow, 0, 0.017);
    return (
      distance: number,
      length: number,
      step: number,
      hip: number,
      swing: number,
    ) => {
      const { lift, z, lateral, t } = footstep(
        index,
        i,
        distance,
        length,
        step,
      );
      const down = hip - 0.092 - lift;
      // Solve the two equal leg links in the vertical plane through the ankle.
      const bend = Math.acos(
        Math.min(1, Math.hypot(down, z, lateral) / (2 * link)),
      );
      thigh.position.y = hip;
      thigh.rotation.set(
        -Math.atan2(z, Math.hypot(down, lateral)) - bend,
        0,
        Math.atan2(lateral, down),
        "ZXY",
      );
      calf.rotation.x = 2 * bend;
      shoe.position.set(side * 0.086 + lateral, 0.061 + lift, z + 0.048);
      shoe.rotation.x = lift * 3.2 * (1 - 2 * t);
      contact.position.set(shoe.position.x, 0.017, shoe.position.z);
      contact.scale.set(0.28 + lift, 1, 0.49 + lift);
      arm.rotation.x = side * swing * 0.37;
      elbow.rotation.x = -0.29 - side * swing * 0.12;
    };
  });
  return {
    body,
    stride(distance: number, length: number, weight: number) {
      const step = length / Math.round(length / 0.594);
      const phase = (Math.PI * distance) / step;
      const hip = 0.939 - weight * 0.037 * Math.sin(phase) ** 2;
      const swing = weight * Math.sin(phase);
      torso.position.y = hip;
      torso.rotation.set(
        0.058 * weight,
        -0.095 * swing,
        0.023 * weight * Math.cos(phase),
      );
      for (const move of legs) move(distance, length, step, hip, swing);
    },
  };
}
