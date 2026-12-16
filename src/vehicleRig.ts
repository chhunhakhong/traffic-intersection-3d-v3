import * as T from "three";

export function detailedCar(
  source: T.Group,
  patch: (
    parent: T.Group,
    w: number,
    l: number,
    z?: number,
    light?: boolean,
  ) => T.Mesh,
) {
  const body = source.clone();
  // Source nose is +Z. Recenter the bumper extents on the route station.
  const box = new T.Box3().setFromObject(body);
  const length = box.max.z - box.min.z;
  body.position.z = (box.min.z + box.max.z) / 2;
  body.rotation.y = Math.PI;
  const wheels = ["FL", "FR", "RL", "RR"].map((name) => {
    const wheel = body.getObjectByName("Wheel_" + name)!;
    const { x, y: radius, z } = wheel.position;
    patch(body, 0.58, 0.74, z).position.x = x;
    const rest = wheel.quaternion.clone();
    // Rotate about the axle in parent coordinates even on mirrored rims.
    const axle = new T.Vector3(1, 0, 0);
    return (distance: number) =>
      wheel.quaternion.setFromAxisAngle(axle, distance / radius).multiply(rest);
  });
  let lamp!: T.MeshStandardMaterial,
    lens!: T.MeshStandardMaterial,
    front!: T.MeshStandardMaterial;
  body.traverse((o) => {
    if (!(o instanceof T.Mesh)) return;
    if (o.material.name === "Lens_Red") {
      lens = o.material = o.material.clone();
      lens.emissive.set(0xff1908);
    }
    if (o.material.name === "LED") front = o.material;
    if (o.material.name === "LED_Red") {
      lamp = o.material = o.material.clone();
    }
  });
  patch(body, 3.26, length * 1.4);
  patch(body, 2.28, length * 1.1);
  patch(body, 4.6, 9, box.max.z + 3.3, true);
  return {
    body,
    roll(distance: number, braking: boolean, night = false) {
      for (const wheel of wheels) wheel(distance);
      lamp.emissiveIntensity = braking ? 3 : night ? 1.35 : 0.32;
      lens.emissiveIntensity = night ? (braking ? 0.86 : 0.28) : 0;
      front.emissiveIntensity = night ? 4 : 1;
    },
  };
}
