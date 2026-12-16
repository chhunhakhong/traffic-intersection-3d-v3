import * as T from "three";
import { footstep } from "./pedestrian";

// Both source rigs face +Z and have unrotated rest joints. Work in the
// walker's local metres so an eye-level turn never enters the leg solve.
export function riggedWalker(body: T.Group, index: number, shade: T.Material) {
  const bone = (name: string) => body.getObjectByName(name)!;
  const pelvis = bone("Hips"),
    chest = bone("Chest"),
    head = bone("Head");
  const restHeight = pelvis.position.y;
  const plane = new T.PlaneGeometry().rotateX(-Math.PI / 2);
  function contact() {
    const patch = new T.Mesh(plane, shade);
    patch.position.y = 0.017;
    body.add(patch);
    return patch;
  }
  contact().scale.set(0.72, 1, 0.65);
  const legs = ["_R", "_L"].map((suffix, i) => {
    const side = i ? 1 : -1;
    const arm = bone("UpperArm" + suffix),
      elbow = bone("LowerArm" + suffix);
    const thigh = bone("UpperLeg" + suffix),
      shin = bone("LowerLeg" + suffix);
    const foot = bone("Foot" + suffix);
    const ankle = foot.position
      .clone()
      .add(shin.position)
      .add(thigh.position)
      .add(pelvis.position);
    const upper = shin.position.clone().normalize(),
      lower = foot.position.clone().normalize();
    const a = shin.position.length(),
      b = foot.position.length();
    const target = new T.Vector3(),
      axis = new T.Vector3(),
      knee = new T.Vector3();
    const femur = new T.Vector3(),
      inverse = new T.Quaternion();
    const shadeFoot = contact();
    return (distance: number, length: number, step: number, swing: number) => {
      const { lift, z, lateral, t } = footstep(
        index,
        i,
        distance,
        length,
        step,
      );
      target.copy(ankle);
      target.x += lateral;
      target.z += z;
      target.y += lift;
      shadeFoot.position.set(target.x, 0.017, target.z + 0.06);
      shadeFoot.scale.set(0.26 - lift, 1, 0.49 - lift);
      // Intersect spheres at the hip and ankle. Choose the point on the
      // circle toward +Z to keep the knee forward through the lateral turn.
      target.sub(pelvis.position).sub(thigh.position);
      const d = target.length();
      axis.copy(target).normalize();
      const along = (d * d + a * a - b * b) / (2 * d);
      knee
        .set(0, 0, 1)
        .addScaledVector(axis, -axis.z)
        .normalize()
        .multiplyScalar(Math.sqrt(Math.max(0, a * a - along * along)))
        .addScaledVector(axis, along);
      thigh.quaternion.setFromUnitVectors(upper, femur.copy(knee).normalize());
      shin.quaternion.setFromUnitVectors(lower, target.sub(knee).normalize());
      foot.quaternion.copy(shin.quaternion).invert();
      foot.rotateX(lift * 3.1 * (1 - 2 * t));
      shin.quaternion.premultiply(inverse.copy(thigh.quaternion).invert());
      arm.rotation.set(side * swing * 0.34 + 0.09, 0, -side * 0.57);
      elbow.rotation.x = -0.32 - side * swing * 0.11;
    };
  });
  return {
    body,
    stride(distance: number, length: number, weight: number) {
      const step = length / Math.round(length / 0.594);
      const phase = (Math.PI * distance) / step;
      const swing = weight * Math.sin(phase);
      pelvis.position.x = weight * 0.028 * Math.cos(phase);
      pelvis.position.y = restHeight - 0.008 - 0.057 * Math.sin(phase) ** 2;
      chest.rotation.set(
        0.035 * weight,
        -0.105 * swing,
        0.022 * weight * Math.cos(phase),
      );
      head.rotation.set(-0.024 * weight, 0.07 * swing, 0);
      for (const move of legs) move(distance, length, step, swing);
    },
  };
}
