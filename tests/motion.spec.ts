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
