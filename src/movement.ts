import * as T from "three";
import { collisions } from "./collision";
import type { Condition, loadSite } from "./site";

export type Travel = "" | "walk" | "fly";
export const moveKeys = ["KeyW", "KeyA", "KeyS", "KeyD"];

const eyeM = 5.5 * 0.3048;
// Metres per second, at normal and Shift speed.
const speeds = { walk: [4, 10], fly: [10, 28] };
const strideM = 0.25;
const stepUpM = 0.6;

// Free movement for the street camera. Frames run only while something moves.
export function movement({
  site,
  camera,
  target,
  phases,
  look,
  draw,
  changed,
}: {
  site: Awaited<ReturnType<typeof loadSite>>;
  camera: T.PerspectiveCamera;
  target: T.Vector3;
  phases: () => readonly Condition[];
  look: (yaw: number, pitch: number) => void;
  draw: () => void;
  changed: (travel: Travel) => void;
}) {
  const solid = collisions(site);
  const held = new Set<string>();
  const velocity = new T.Vector3(),
    wish = new T.Vector3(),
    right = new T.Vector3(),
    forward = new T.Vector3();
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  let travel: Travel = "",
    frame = 0,
    last = 0;

  function set(next: Travel) {
    if (next === travel) return;
    travel = next;
    changed(next);
  }
  const axis = (plus: string, minus: string) =>
    Number(held.has(plus)) - Number(held.has(minus));
  const body = (y: number) =>
    travel === "fly" ? [y - 0.3, y + 0.3] : [y - eyeM + 0.3, y + 0.1];

  function place(x: number, y: number, z: number) {
    const { position } = camera;
    target.x += x - position.x;
    target.y += y - position.y;
    target.z += z - position.z;
    position.set(x, y, z);
  }
  function stride(dx: number, dz: number) {
    const { x, y, z } = camera.position;
    const on = phases();
    const from = { x, z };
    const [low, high] = body(y);
    const to = solid.slide(from, { x: x + dx, z: z + dz }, low, high, on);
    if (travel === "walk") {
      const feet = Math.max(y - eyeM, solid.floor(from, y, on));
      if (solid.floor(to, y, on) > feet + stepUpM) return;
    }
    place(to.x, y, to.z);
  }
  function tick() {
    const now = performance.now();
    const dt = Math.min(0.25, (now - last) / 1000);
    last = now;
    const yaw = axis("ArrowRight", "ArrowLeft"),
      pitch = axis("ArrowUp", "ArrowDown");
    if (yaw || pitch)
      look((yaw * 1.6 * dt) / camera.zoom, (pitch * 1.1 * dt) / camera.zoom);

    let moving = false;
    if (travel) {
      const fast = held.has("ShiftLeft") || held.has("ShiftRight");
      right.set(1, 0, 0).applyQuaternion(camera.quaternion);
      forward.crossVectors(camera.up, right);
      wish
        .set(0, 0, 0)
        .addScaledVector(right, axis("KeyD", "KeyA"))
        .addScaledVector(forward, axis("KeyW", "KeyS"));
      if (travel === "fly") wish.y = axis("Space", "KeyC");
      wish.normalize().multiplyScalar(speeds[travel][Number(fast)]);
      const ease = calm.matches ? 1 : 1 - Math.exp(-10 * dt);
      velocity.lerp(wish, ease);
      if (!wish.lengthSq() && velocity.length() < 0.04) velocity.set(0, 0, 0);

      const dx = velocity.x * dt,
        dz = velocity.z * dt;
      const steps = Math.ceil(Math.hypot(dx, dz) / strideM);
      for (let i = 0; i < steps; i++) stride(dx / steps, dz / steps);

      const { x, y, z } = camera.position;
      const floor = solid.floor({ x, z }, y, phases());
      if (travel === "walk") {
        const drop = floor + eyeM - y;
        const settled = Math.abs(drop) < 0.002;
        const change = T.MathUtils.clamp(drop * ease, -14 * dt, 14 * dt);
        place(x, settled ? floor + eyeM : y + change, z);
        moving = !settled;
      } else {
        const top = solid.ceiling({ x, z }, y) - 0.35;
        place(x, Math.max(floor + 0.4, Math.min(top, y + velocity.y * dt)), z);
      }
      moving ||= velocity.lengthSq() > 0;
    }
    const active = [...held].some((key) => !key.startsWith("Shift"));
    frame = moving || active ? requestAnimationFrame(tick) : 0;
    draw();
  }
  function start() {
    if (frame) return;
    last = performance.now();
    frame = requestAnimationFrame(tick);
  }
  function stop() {
    cancelAnimationFrame(frame);
    frame = 0;
    held.clear();
    velocity.set(0, 0, 0);
  }
  return {
    stop,
    // A camera preset or shared link sets the mode without moving.
    reset(next: Travel = "") {
      stop();
      set(next);
    },
    press(key: string) {
      held.add(key);
      if (moveKeys.includes(key) && !travel) set("walk");
      if (!key.startsWith("Shift")) start();
    },
    release(key?: string) {
      if (key) held.delete(key);
      else held.clear();
    },
    toggleFlight() {
      velocity.y = 0;
      set(travel === "fly" ? "walk" : "fly");
      start();
    },
    jump(xFt: number, yFt: number) {
      stop();
      if (!travel) set("walk");
      const flying = travel === "fly";
      const on = phases();
      const y = flying ? camera.position.y : eyeM;
      const [low, high] = body(y);
      const p = solid.slide(
        undefined,
        { x: xFt * 0.3048, z: -yFt * 0.3048 },
        low,
        high,
        on,
      );
      const floor = solid.floor(p, y, on);
      place(p.x, flying ? Math.max(y, floor + 0.4) : floor + eyeM, p.z);
      draw();
    },
    get travel() {
      return travel;
    },
  };
}
