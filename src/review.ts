import * as T from "three";
import layers from "../data/layers.json";
import photos from "../data/photos.json";
import signals from "../data/signals.json";
import demo from "../data/demo.json";
import type { Condition } from "./site";
import { point } from "./site";

const sheets = import.meta.glob("../data/sheets/*.png", {
  eager: true,
  import: "default",
}) as Record<string, string>;
const pictures = import.meta.glob("../data/reference/*_photo.jpg", {
  eager: true,
  import: "default",
}) as Record<string, string>;
export type Photo = keyof typeof photos;
export type Sheet = keyof typeof layers;
export function review(redraw: () => void) {
  const loader = new T.TextureLoader();
  const group = new T.Group();
  const layersById = new Map<
    Sheet,
    T.Mesh<T.PlaneGeometry, T.MeshBasicMaterial>
  >();
  // Site plan floats the sheet over the model. Other views lay it just above
  // the paint so curbs, poles and the bridge hide it naturally.
  function sheet(id: Sheet | "", opacity: number, grounded = false) {
    for (const layer of layersById.values()) layer.visible = false;
    if (!id) return;
    let layer = layersById.get(id);
    if (!layer) {
      const [x, y, w, h] = layers[id];
      const map = loader.load(sheets["../data/sheets/" + id + ".png"], redraw);
      map.colorSpace = T.SRGBColorSpace;
      map.anisotropy = 8;
      layer = new T.Mesh(
        new T.PlaneGeometry(w * 0.3048, h * 0.3048).rotateX(-Math.PI / 2),
        new T.MeshBasicMaterial({
          toneMapped: false,
          map,
          transparent: true,
          depthWrite: false,
        }),
      );
      layer.position.copy(point([x + w / 2, y - h / 2], 0));
      layer.renderOrder = 5;
      layer.name = "review/sheet/" + id;
      layersById.set(id, layer);
      group.add(layer);
    }
    layer.position.y = grounded ? 0.03 : 0.65;
    layer.material.depthTest = grounded;
    layer.material.opacity = opacity;
    layer.visible = true;
  }
  const cache = new Map<Photo, T.Texture>();
  function photo(id: Photo, camera: T.PerspectiveCamera) {
    const {
      sizePx: [w, h],
      focalPx,
      principalPx: [cx, cy],
      basis,
      locationFt,
    } = photos[id];
    if (!cache.has(id)) {
      const map = loader.load(
        pictures["../data/reference/" + id + "_photo.jpg"],
        redraw,
      );
      map.colorSpace = T.SRGBColorSpace;
      cache.set(id, map);
    }
    const axis = (i: number) =>
      new T.Vector3(basis[0][i], basis[2][i], -basis[1][i]);
    camera.position.copy(point(locationFt, locationFt[2]));
    camera.up.copy(axis(1)).negate();
    camera.lookAt(camera.position.clone().add(axis(2)));
    camera.fov = T.MathUtils.radToDeg(2 * Math.atan(h / (2 * focalPx)));
    // Pixel coordinates start at the upper-left image edge. Cropping the
    // bottom of the original frame leaves the optical center below mid-frame.
    camera.setViewOffset(w, h, w / 2 - cx, h / 2 - cy, w, h);
    return cache.get(id)!;
  }
  const path = new T.Line(
    new T.BufferGeometry(),
    new T.LineBasicMaterial({
      toneMapped: false,
      color: 0xff4d36,
      depthTest: false,
      transparent: true,
    }),
  );
  group.add(path);
  path.renderOrder = 6;
  const dots = [0, 1].map(() => {
    const dot = new T.Mesh(
      new T.SphereGeometry(0.32),
      new T.MeshBasicMaterial({
        toneMapped: false,
        color: 0xffca69,
        depthTest: false,
        transparent: true,
      }),
    );
    dot.renderOrder = 7;
    group.add(dot);
    return dot;
  });
  const points: T.Vector3[] = [];
  function measure(p?: T.Vector3) {
    if (!p || points.length === 2) points.length = 0;
    if (p) points.push(p);
    dots.forEach((dot, i) => {
      dot.visible = !!points[i];
      if (points[i]) dot.position.copy(points[i]);
    });
    path.visible = points.length === 2;
    if (!path.visible) return "";
    path.geometry.setFromPoints(points);
    path.geometry.computeBoundingSphere();
    const m = points[0].distanceTo(points[1]);
    return (m / 0.3048).toFixed(1) + " ft · " + m.toFixed(2) + " m";
  }
  measure();
  return {
    group,
    sheet,
    photo,
    measure,
    dispose: () => cache.forEach((map) => map.dispose()),
  };
}

type Head = (typeof signals)["proposed"][number]["heads"][number];

// A hit on the head's own pole within a metre of its center is its own
// housing seen at a steep angle, past the 0.55 m allowance.
function describe(head: Head, hit: T.Intersection, range: number) {
  const name = blocker(hit.object);
  const pole = [...signals.existing, ...signals.proposed].find((p) =>
    (p.heads as Head[]).includes(head),
  );
  return pole &&
    name.startsWith("pole " + pole.id + " ") &&
    range - hit.distance < 1
    ? "its own housing (steep angle, likely a model artifact)"
    : name;
}

// A readable name for the first object a ray meets, from the nearest named
// ancestor. Unnamed batches are roadside hardware such as cabinets and posts.
function blocker(hit: T.Object3D | undefined) {
  for (let o = hit; o; o = o.parent ?? undefined) {
    const pole = o.name.match(
      /^(existing|proposed)\/(?:pole|matte|fittings|lenses)\/([^/]+)/,
    );
    if (pole) return "pole " + pole[2] + " (" + pole[1] + ")";
    if (o.name.startsWith("shared/bridge/")) {
      const part = o.name.split("/")[2];
      return "SH 249 bridge" + (part === "SH249" ? "" : " " + part);
    }
    if (o.name.endsWith("/concrete/bases")) return "pole foundation";
    if (/^shared\/road|\/paint\/|^proposed\/(pad|ramp)\//.test(o.name))
      return "pavement";
  }
  return "roadside hardware";
}

// One ray from the camera to a head. The ray ends short of the housing to
// avoid counting the face, lens or visor as an obstruction.
function check(
  camera: T.Camera,
  head: Head,
  cast: T.Raycaster,
  occluders: T.Object3D[],
) {
  const ahead = camera.getWorldDirection(new T.Vector3());
  const center = point(head.xy, head.arm === null ? 15.8 : 18.075);
  const ray = center.clone().sub(camera.position);
  const range = ray.length();
  const projected = center.clone().project(camera);
  const inFrame =
    projected.z < 1 &&
    Math.max(Math.abs(projected.x), Math.abs(projected.y)) <= 1;
  cast.set(camera.position, ray.clone().normalize());
  cast.far = range - 0.55;
  const hit = cast.intersectObjects(occluders, true)[0];
  return {
    id: head.id,
    range: Math.round(range / 0.3048),
    angle: Math.round(T.MathUtils.radToDeg(ray.angleTo(ahead))),
    result: !inFrame ? "Outside view" : hit ? "Obstructed" : "Clear",
    by: inFrame && hit ? describe(head, hit, range) : "",
  } as const;
}

// Heads within 75 m, ahead of the eye and facing it within about 37°.
function facingHeads(camera: T.Camera, mode: Condition) {
  const ahead = camera.getWorldDirection(new T.Vector3());
  return signals[mode].flatMap((pole) =>
    pole.heads.filter((head) => {
      const ray = point(head.xy, head.arm === null ? 15.8 : 18.075).sub(
        camera.position,
      );
      const facing = T.MathUtils.degToRad(head.facing);
      return !(
        ray.length() > 75 ||
        ray.dot(ahead) < 0 ||
        ray
          .normalize()
          .dot(new T.Vector3(Math.cos(facing), 0, -Math.sin(facing))) > -0.8
      );
    }),
  );
}

// A camera-space check at the preset eye point.
export function sightlines(
  camera: T.Camera,
  mode: Condition,
  occluders: T.Object3D[],
) {
  const cast = new T.Raycaster();
  return facingHeads(camera, mode).map((head) =>
    check(camera, head, cast, occluders),
  );
}

export const approachFt = [0, 50, 100, 150, 200, 250, 300];

// Repeats the check for the heads seen at the stop bar from points further
// back along the lane. The lane direction comes from the demo path that best
// matches the preset heading. The eye keeps its height above the ground found
// below each point and its view direction. Points with no modeled ground
// below are reported as beyond the model.
export function approach(
  camera: T.PerspectiveCamera,
  mode: Condition,
  occluders: T.Object3D[],
  ground: T.Object3D[],
) {
  const heads = facingHeads(camera, mode);
  const heading = camera.getWorldDirection(new T.Vector3()).setY(0).normalize();
  const back = demo.roads
    .map(({ pathFt: [a, b] }) =>
      point(b as [number, number], 0)
        .sub(point(a as [number, number], 0))
        .normalize(),
    )
    .reduce((best, d) => (d.dot(heading) > best.dot(heading) ? d : best));
  const down = new T.Raycaster();
  const cast = new T.Raycaster();
  const floor = (at: T.Vector3) => {
    down.set(at.clone().setY(at.y + 2), new T.Vector3(0, -1, 0));
    down.far = 6;
    return down.intersectObjects(ground, true)[0]?.point.y;
  };
  const start = floor(camera.position);
  const height = start === undefined ? 0 : camera.position.y - start;
  const eye = camera.clone();
  type Result = ReturnType<typeof check>["result"] | "Beyond model";
  const rows = heads.map((head) => ({
    id: head.id,
    results: [] as Result[],
    by: [] as string[],
  }));
  for (const ft of approachFt) {
    eye.position.copy(camera.position).addScaledVector(back, -ft * 0.3048);
    const y = floor(eye.position);
    if (y !== undefined) eye.position.y = y + height;
    eye.updateMatrixWorld();
    heads.forEach((head, i) => {
      const seen =
        y === undefined ? undefined : check(eye, head, cast, occluders);
      rows[i].results.push(seen ? seen.result : "Beyond model");
      rows[i].by.push(seen ? seen.by : "");
    });
  }
  return rows;
}
