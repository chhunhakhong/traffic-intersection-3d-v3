import * as T from "three";
import blocks from "../data/buildings.json";
import profile from "../data/bridge.json";
import survey from "../data/trees.json";
import { bridgeAt, bridgeLimits, bridgeOutline } from "./bridge";
import { roadFt } from "./finishes";
import type { Condition, loadSite } from "./site";

const ft = 0.3048;
type Spot = { x: number; z: number };
type Phase = Condition | "shared";
// Vertical extents depend on position because the bridge follows a grade.
type Solid = {
  ring: Spot[];
  bottom: (p: Spot) => number;
  top: (p: Spot) => number;
};
type Post = Spot & { r: number; top: number; phase: Phase };

const bodyM = 0.35;
const marginFt = 10;
const limits = {
  west: (roadFt.west + marginFt) * ft,
  east: (roadFt.west + roadFt.width - marginFt) * ft,
  north: -(roadFt.south + roadFt.height - marginFt) * ft,
  south: -(roadFt.south + marginFt) * ft,
};
export const flightCeilingM = 60;

const spots = (ring: number[][]) =>
  ring.map(([x, y]) => ({ x: x * ft, z: -y * ft }));

function inside(ring: Spot[], p: Spot) {
  let hit = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i],
      b = ring[j];
    if (
      a.z > p.z !== b.z > p.z &&
      p.x < ((b.x - a.x) * (p.z - a.z)) / (b.z - a.z) + a.x
    )
      hit = !hit;
  }
  return hit;
}

// Move a point to the body's radius outside the nearest edge. The remaining
// motion runs along that edge, so walking into a wall becomes a slide.
function pushOut(ring: Spot[], p: Spot) {
  let best = Infinity,
    near = p;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[j],
      b = ring[i];
    const dx = b.x - a.x,
      dz = b.z - a.z;
    const t = T.MathUtils.clamp(
      ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz || 1),
      0,
      1,
    );
    const c = { x: a.x + dx * t, z: a.z + dz * t };
    const d = Math.hypot(p.x - c.x, p.z - c.z);
    if (d < best) {
      best = d;
      near = c;
    }
  }
  const within = inside(ring, p);
  if ((!within && best >= bodyM) || best < 1e-6) return;
  const scale = ((within ? -1 : 1) * bodyM) / best;
  p.x = near.x + (p.x - near.x) * scale;
  p.z = near.z + (p.z - near.z) * scale;
}

export function collisions(site: Awaited<ReturnType<typeof loadSite>>) {
  const deck = (p: Spot) => bridgeAt(p.x / ft, -p.z / ft).deckFt * ft;
  const soffit = (p: Spot) => bridgeAt(p.x / ft, -p.z / ft).soffitFt * ft;
  const buried = () => -Infinity;
  const [southToe, northToe] = profile.toesFt;
  const span: Solid = {
    ring: spots(bridgeOutline(southToe, northToe)),
    bottom: soffit,
    top: deck,
  };
  const solids: Solid[] = [
    span,
    ...[
      bridgeOutline(bridgeLimits[0] - 100, southToe),
      bridgeOutline(northToe, bridgeLimits[1] + 100),
    ].map((ring) => ({ ring: spots(ring), bottom: buried, top: deck })),
    ...Object.values(profile.bentsFt).flatMap(({ columns }) =>
      columns.map(([x, y]) => ({
        ring: spots([
          [x - 1.5, y - 1.5],
          [x + 1.5, y - 1.5],
          [x + 1.5, y + 1.5],
          [x - 1.5, y + 1.5],
        ]),
        bottom: buried,
        top: soffit,
      })),
    ),
    ...blocks.buildings.map(({ ringFt, heightFt }) => ({
      ring: spots(ringFt),
      bottom: buried,
      top: () => heightFt * ft,
    })),
  ];

  const posts: Post[] = survey.trees.map(({ x, y, h }) => ({
    x: x * ft,
    z: -y * ft,
    r: 0.25,
    top: h * 0.4 * ft,
    phase: "shared",
  }));
  for (const { mode, pole } of site.pins)
    posts.push({
      x: pole.xy[0] * ft,
      z: -pole.xy[1] * ft,
      r: 0.2,
      top: 30 * ft,
      phase: mode,
    });
  // Radius and height by roadside anchor type.
  const sizes: Record<string, [number, number]> = {
    pedestal: [0.22, 3.2],
    sign: [0.06, 3.2],
    cabinet: [0.95, 2.4],
    service: [0.2, 4.9],
  };
  site.base.updateMatrixWorld(true);
  for (const [phase, group] of [
    ["shared", site.base],
    ["existing", site.hardware.existing],
    ["proposed", site.hardware.proposed],
  ] as const) {
    group.updateWorldMatrix(true, true);
    group.traverse((obj) => {
      const size = sizes[obj.name.split("/")[1]];
      if (!size || !obj.name.startsWith(phase + "/")) return;
      const { x, z } = obj.getWorldPosition(new T.Vector3());
      posts.push({ x, z, r: size[0], top: size[1], phase });
    });
  }

  const named = (group: T.Object3D, test: RegExp) => {
    const found: T.Object3D[] = [];
    group.traverse((obj) => {
      if (test.test(obj.name)) found.push(obj);
    });
    return found;
  };
  const common = [
    site.aerial,
    ...named(site.base, /^shared\/(road|grass|bridge\/(deck|bank))$/),
    ...named(site.backdrop, /^shared\/buildings\/shells$/),
  ];
  const pavement = {
    existing: named(site.pavement.existing, /^existing\/curb$/),
    proposed: named(
      site.pavement.proposed,
      /^proposed\/(curb|walk|ramp\/\d+)$/,
    ),
  };
  const ray = new T.Raycaster(new T.Vector3(), new T.Vector3(0, -1, 0), 0, 200);
  const below = (p: Spot, y: number) => inside(span.ring, p) && y < deck(p);

  return {
    // Height of the visible surface underfoot. The deck counts only from above.
    floor(p: Spot, y: number, phases: readonly Condition[]) {
      ray.ray.origin.set(p.x, below(p, y) ? soffit(p) : 100, p.z);
      const hits = ray.intersectObjects(
        [...common, ...phases.flatMap((phase) => pavement[phase])],
        false,
      );
      return hits[0]?.point.y ?? 0;
    },
    ceiling(p: Spot, y: number) {
      return below(p, y) ? soffit(p) : flightCeilingM;
    },
    // `from` is absent when jumping to a new place.
    slide(
      from: Spot | undefined,
      to: Spot,
      low: number,
      high: number,
      phases: readonly Condition[],
    ): Spot {
      const p = { x: to.x, z: to.z };
      const bound = () => {
        p.x = T.MathUtils.clamp(p.x, limits.west, limits.east);
        p.z = T.MathUtils.clamp(p.z, limits.north, limits.south);
      };
      // Someone over a roof or under the deck is inside its outline already.
      // Floor and ceiling heights handle those cases.
      const walls = solids.filter(({ ring }) => !from || !inside(ring, from));
      const meets = (s: Solid) => high > s.bottom(p) && low < s.top(p);
      bound();
      for (let pass = 0; pass < 3; pass++) {
        for (const post of posts) {
          if (
            low >= post.top ||
            (post.phase !== "shared" && !phases.includes(post.phase))
          )
            continue;
          const dx = p.x - post.x,
            dz = p.z - post.z;
          const d = Math.hypot(dx, dz),
            reach = post.r + bodyM;
          if (d >= reach) continue;
          p.x = post.x + (d ? dx / d : 1) * reach;
          p.z = post.z + (d ? dz / d : 0) * reach;
        }
        for (const wall of walls) if (meets(wall)) pushOut(wall.ring, p);
        bound();
      }
      return from && walls.some((s) => meets(s) && inside(s.ring, p))
        ? { x: from.x, z: from.z }
        : p;
    },
  };
}
