import { existsSync } from "node:fs";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { MeshoptDecoder } from "meshoptimizer/decoder";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { riggedWalker } from "../src/walkerRig";
import { detailedCar } from "../src/vehicleRig";
import { expect, test } from "@playwright/test";
import * as T from "three";
import routes from "../data/demo.json" with { type: "json" };
import { crossingOffset, pedestrian } from "../src/pedestrian";

test("both walkers plant each shoe through the crossing, including the west detour", () => {
  for (const [index, [a, b]] of routes.walksFt.entries()) {
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]) * 0.3048;
    const { body, stride } = pedestrian(index, new T.MeshBasicMaterial());
    const shoes = [0, 1].map((i) =>
      body.getObjectByName("illustrative/shoe/" + i)!,
    );
    const planted = [new T.Vector3(), new T.Vector3()];
    let worstSlip = 0,
      lowest = Infinity,
      unsupported = 0;
    for (let i = 0; i <= 1000; i++) {
      const distance = (length * i) / 1000;
      body.position.set(-crossingOffset(index, distance), 0, distance);
      stride(distance, length, i === 0 || i === 1000 ? 0 : 1);
      let contacts = 0;
      for (const [j, shoe] of shoes.entries()) {
        const p = shoe.getWorldPosition(new T.Vector3());
        lowest = Math.min(lowest, p.y);
        if (Math.abs(p.y - 0.061) < 1e-8) {
          contacts++;
          if (Math.abs(planted[j].y - 0.061) < 1e-8)
            worstSlip = Math.max(worstSlip, p.distanceTo(planted[j]));
        }
        planted[j].copy(p);
      }
      if (!contacts) unsupported++;
      if (i === 0 || i === 1000) expect(contacts).toBe(2);
    }
    expect(worstSlip).toBeLessThan(0.0001);
    expect(lowest).toBeCloseTo(0.061, 5);
    expect(unsupported).toBe(0);
  }
});

// Decode the distributed skin and bind matrices in Node, omitting images.
async function actor(id: string) {
  const path = "data/traffic/" + id + ".gltf";
  test.skip(!existsSync(path), "Optional actor absent");
  await MeshoptDecoder.ready;
  const io = new NodeIO()
    .registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({ "meshopt.decoder": MeshoptDecoder });
  const doc = await io.read(path);
  for (const ext of doc.getRoot().listExtensionsUsed())
    if (ext.extensionName === "EXT_meshopt_compression") ext.dispose();
  for (const tex of doc.getRoot().listTextures()) tex.dispose();
  const bytes = await io.writeBinary(doc);
  const { scene } = await new GLTFLoader().parseAsync(bytes.slice().buffer, "");
  return scene;
}
for (const [index, id] of [
  "man-with-backpack",
  "woman-in-denim-jacket",
].entries()) {
  test(
    id + " keeps a sole on the ground and a planted ankle fixed",
    async () => {
      const scene = await actor(id);
      const { body, stride } = riggedWalker(
        scene,
        index,
        new T.MeshBasicMaterial(),
      );
      let sole!: T.SkinnedMesh;
      body.traverse((o) => {
        if (
          o instanceof T.SkinnedMesh &&
          (o.material as T.Material).name.startsWith("Sole")
        )
          sole = o;
      });
      const feet = ["R", "L"].map((side) =>
        body.getObjectByName("Foot_" + side)!,
      );
      const previous = [new T.Vector3(), new T.Vector3()];
      const [a, b] = routes.walksFt[index];
      const length = Math.hypot(b[0] - a[0], b[1] - a[1]) * 0.3048;
      const height = feet[0].getWorldPosition(new T.Vector3()).y;
      const v = new T.Vector3();
      let slip = 0,
        unsupported = 0,
        worst = 0;
      for (let i = 0; i <= 1000; i++) {
        const d = (length * i) / 1000;
        body.position.set(-crossingOffset(index, d), 0, d);
        stride(
          d,
          length,
          Math.min(1, Math.sqrt((32 * Math.min(d, length - d)) / length)),
        );
        body.updateMatrixWorld();
        let ground = Infinity;
        for (let k = 0; k < sole.geometry.attributes.position.count; k++)
          ground = Math.min(ground, sole.getVertexPosition(k, v).y);
        worst = Math.max(worst, Math.abs(ground));
        let contacts = 0;
        feet.forEach((foot, j) => {
          const p = foot.getWorldPosition(v);
          if (Math.abs(p.y - height) < 1e-6) {
            contacts++;
            if (Math.abs(previous[j].y - height) < 1e-6)
              slip = Math.max(slip, p.distanceTo(previous[j]));
          }
          previous[j].copy(p);
        });
        if (!contacts) unsupported++;
        if (i === 0 || i === 1000) expect(contacts).toBe(2);
      }

      expect(unsupported).toBe(0);
      expect(slip).toBeLessThan(0.0001);
      expect(worst).toBeLessThan(0.0005);
    },
  );
}

for (const [id, width, length] of [
  ["luxury-suv", 2.354, 4.965],
  ["executive-sedan", 2.165, 5.009],
  ["crew-cab-pickup", 2.294, 5.718],
] as const) {
  test(
    id + " fits the queue and rolls four grounded wheels forward",
    async () => {
      const source = await actor(id);
      const { body, roll } = detailedCar(source, () => new T.Mesh());
      const bounds = new T.Box3().setFromObject(body);
      const size = bounds.getSize(new T.Vector3());
      expect(size.x).toBeCloseTo(width, 3);
      expect(size.z).toBeCloseTo(length, 3);
      expect(bounds.getCenter(new T.Vector3()).z).toBeCloseTo(0);
      const lamps = new Map<string, T.MeshStandardMaterial>();
      body.traverse((o) => {
        if (o instanceof T.Mesh) lamps.set(o.material.name, o.material);
      });
      const lens = lamps.get("Lens_Red")!;
      roll(0, false, true);
      const running = lens.emissiveIntensity;
      expect(running).toBeGreaterThan(0);
      expect(lamps.get("LED")!.emissiveIntensity).toBeGreaterThan(1);
      roll(0, true, true);
      expect(lens.emissiveIntensity).toBeGreaterThan(running);
      roll(0, false);
      expect(lens.emissiveIntensity).toBe(0);
      expect(lamps.get("LED")!.emissiveIntensity).toBe(1);
      for (const name of ["FL", "FR", "RL", "RR"]) {
        roll(0, true);
        const wheel = body.getObjectByName("Wheel_" + name)!;
        const center = wheel.getWorldPosition(new T.Vector3());
        expect(Math.sign(center.z)).toBe(name[0] === "F" ? -1 : 1);
        // In the vehicle's -Z frame the bottom of the tyre moves toward +Z.
        const mark = wheel.worldToLocal(center.clone().setY(0));
        let error = 0;
        for (let i = 1; i <= 32; i++) {
          const theta = (i * Math.PI) / 64;
          roll(theta * center.y, false);
          const p = wheel.localToWorld(mark.clone()).sub(center);
          expect(p.z).toBeCloseTo(center.y * Math.sin(theta), 6);
          // Use the vertices instead of the rotating axis-aligned bounds.
          error = Math.max(
            error,
            Math.abs(new T.Box3().setFromObject(wheel, true).min.y),
          );
        }
        expect(error).toBeLessThan(0.002);
      }
    },
  );
}
