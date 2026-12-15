import * as T from "three";
import { clearOfRoads, corridors } from "./corridors";
import survey from "../data/trees.json";
import { randomSequence } from "./finishes";

// A small cutout of leaf clusters. Work from the shaded interior to the
// sunlit tips. The same texture serves the skyline and individual branches.
function leaves() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext("2d")!;
  const random = randomSequence(318);
  for (let i = 0; i < 69; i++) {
    const a = i * 2.4,
      r = (74 + random() * 23) * Math.sqrt(1 - i / 69);
    const x = 128 + r * Math.cos(a),
      y = 128 + r * Math.sin(a);
    const shade = 158 + random() * 52 - y * 0.24;
    for (let j = 0; j < 86; j++) {
      const angle = random() * 2 * Math.PI,
        offset = 29 * Math.sqrt(random());
      const dy = offset * Math.sin(angle);
      const c = shade + random() * 65 - dy;
      ctx.fillStyle = `rgb(${c} ${c} ${c})`;
      ctx.beginPath();
      ctx.ellipse(
        x + offset * Math.cos(angle),
        y + dy,
        2 + random() * 4,
        2 + random() * 2,
        angle,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }
  }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  return map;
}

// Overlapping sprays have fixed orientations in 3D, including upward facing
// branches for aerial views. Normalize each form to a unit height and radius.
function crown(form: number) {
  const random = randomSequence(205 + form);
  const vertices: number[] = [],
    colors: number[] = [],
    uv: number[] = [];
  const count = 39;
  const plane = new T.PlaneGeometry(1, 1, 3, 3).toNonIndexed();
  const pos = plane.getAttribute("position");
  const p = new T.Vector3();
  for (let j = 0; j < count; j++) {
    const angle = j * 2.4 + random() * 0.6,
      t = j / count;
    const r = (0.64 + random() * 0.24) * (1 - t ** (form + 1));
    const center = new T.Vector3(
      r * Math.cos(angle),
      t + random() * 0.24,
      r * Math.sin(angle),
    );
    const size = 0.42 + random() * 0.44;
    const tilt = new T.Euler(-random() * 1.35, Math.PI / 2 - angle, 0, "YXZ");
    const green = 0.81 + random() * 0.37;
    for (let i = 0; i < pos.count; i++) {
      p.fromBufferAttribute(pos, i);
      uv.push(p.x + 0.5, p.y + 0.5);
      const tone = (0.58 + t * 0.64 + p.y * 0.4) * green;
      // Cup each spray so its silhouette retains depth when seen edge on.
      p.z = 0.24 - 0.8 * (p.x * p.x + p.y * p.y);
      p.multiplyScalar(size).applyEuler(tilt).add(center);
      vertices.push(p.x, p.y, p.z);
      colors.push(tone * (0.84 + t * 0.25), tone, tone * 0.92);
    }
  }
  plane.dispose();
  const geo = new T.BufferGeometry();
  geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geo.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
  geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geo.computeBoundingBox();
  const bounds = geo.boundingBox!;
  let radius = 0;
  for (let i = 0; i < vertices.length; i += 3)
    radius = Math.max(radius, Math.hypot(vertices[i], vertices[i + 2]));
  const height = bounds.max.y - bounds.min.y;
  geo.translate(0, -bounds.min.y, 0);
  geo.scale(1 / radius, 1 / height, 1 / radius);
  geo.computeVertexNormals();
  return geo;
}

export function vegetation() {
  const random = randomSequence(87);
  const group = new T.Group();
  const map = leaves();
  const foliage = new T.MeshLambertMaterial({
    map,
    vertexColors: true,
    alphaTest: 0.44,
    side: T.DoubleSide,
  });
  const obj = new T.Object3D();
  const trunks = new T.InstancedMesh(
    new T.CylinderGeometry(0.48, 1, 1, 7),
    new T.MeshLambertMaterial(),
    survey.trees.length * 4,
  );
  trunks.name = "shared/trees/trunks";
  group.add(trunks);
  for (let form = 0; form < 3; form++) {
    const trees = survey.trees.filter((_, i) => i % 3 === form);
    const crowns = new T.InstancedMesh(crown(form), foliage, trees.length);
    crowns.name = "shared/trees/crowns/" + form;
    group.add(crowns);
    for (const [i, t] of trees.entries()) {
      const [x, z, r, h] = [t.x, -t.y, t.r, t.h].map((n) => n * 0.3048);
      const depth = Math.min(h * 0.76, r * (2.2 - form * 0.46));
      const base = h - depth,
        trunk = base + depth * 0.46;
      const angle = random() * 2 * Math.PI;
      obj.position.set(x, base, z);
      obj.rotation.set(0, angle, 0);
      obj.scale.set(r, depth, r);
      obj.updateMatrix();
      crowns.setMatrixAt(i, obj.matrix);
      crowns.setColorAt(
        i,
        new T.Color().setHSL(
          0.205 + random() * 0.09,
          0.28 + random() * 0.24,
          0.18 + random() * 0.11,
        ),
      );

      const width = 0.055 + r * 0.033;
      const bark = new T.Color("#746454").multiplyScalar(0.6 + random() * 0.55);
      for (let j = 0; j < 4; j++) {
        const index = (3 * i + form) * 4 + j;
        const a = angle + j * 2.1 + 0.45 * random();
        const root = new T.Vector3(
          x,
          j ? base * (0.54 + random() * 0.36) : -0.07,
          z,
        );
        const tip = new T.Vector3(x, trunk, z);
        if (j)
          tip.add(
            new T.Vector3(
              Math.sin(a) * r * 0.49,
              -depth * 0.14,
              Math.cos(a) * r * 0.49,
            ),
          );
        obj.position.lerpVectors(root, tip, 0.5);
        const radius = j ? width * 0.53 : width;
        obj.scale.set(radius, root.distanceTo(tip), radius);
        obj.quaternion.setFromUnitVectors(
          T.Object3D.DEFAULT_UP,
          tip.sub(root).normalize(),
        );
        obj.updateMatrix();
        trunks.setMatrixAt(index, obj.matrix);
        trunks.setColorAt(index, bark);
      }
    }
  }
  const woods = groves(map);

  return { group, woods };
}

// Overlap small stands at different depths. The entire projected width of
// each cutout must clear the road, including the two mainlane approaches.
function groves(map: T.CanvasTexture) {
  const random = randomSequence(141);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#615c50";
  ctx.beginPath();
  ctx.moveTo(121, 256);
  ctx.lineTo(127, 94);
  ctx.lineTo(135, 256);
  ctx.fill();
  for (let i = 0; i < 17; i++) {
    const a = i * 2.4;
    const r = 69 * Math.sqrt(1 - i / 17);
    const size = 45 + random() * 82;
    const x = 128 + r * Math.cos(a),
      y = 109 + r * 0.9 * Math.sin(a);
    ctx.globalAlpha = 0.88;
    ctx.drawImage(map.image, x - size / 2, y - size / 2, size, size);
  }
  // Understory breaks up the line of trunks at the foot of each stand.
  for(let j=0;j<6;j++)
    ctx.drawImage(map.image,42+j*21,216+(j%3)*7,58,51);
  const silhouette = new T.CanvasTexture(canvas);
  silhouette.colorSpace = T.SRGBColorSpace;
  const woods = new T.InstancedMesh(
    new T.PlaneGeometry(1, 1),
    new T.MeshLambertMaterial({
      map: silhouette,
      alphaTest: 0.38,
      side: T.DoubleSide,
    }),
    112 * 8 + corridors.length * 2 * 36,
  );
  woods.name = "illustrative/trees/horizon";
  const obj = new T.Object3D();
  let count = 0;
  for (let i = 0; i < 112; i++) {
    const a = i * 2.4;
    const radius = 225 + random() * 211;
    const size = 6 + random() * 9;
    const hue = 0.21 + random() * 0.09;
    for (let j = 0; j < 8; j++) {
      const x = radius * Math.cos(a) + (random() - 0.5) * 68;
      const z = radius * Math.sin(a) + (random() - 0.5) * 68;
      const h = size * (0.47 + random() * 0.69);
      const width = h * (0.7 + random() * 0.74);
      place(x, z, h, width, a, hue, false);
    }
  }
  // Stagger low scrub and taller clumps beside the receding pavement.
  for (const road of corridors) {
    for (const side of [-1, 1]) {
      for (let j = 0; j < 36; j++) {
        const d = (0.28 + 0.71 * random()) * road.length;
        const { x, y, radius } = road.section(d);
        const shrub = j % 3 !== 0;
        const h = shrub ? 2 + random() * 5 : 8 + random() * 7;
        const width = h * (0.8 + random() * 0.85);
        const q = side * (radius + width * 2 + 5 + random() * 58);
        const east = (x + (road.horizontal ? 0 : q)) * 0.3048;
        const z = -(y + (road.horizontal ? q : 0)) * 0.3048;
        place(
          east,
          z,
          h,
          width,
          Math.atan2(z, east),
          0.21 + random() * 0.085,
          shrub,
        );
      }
    }
  }
  function place(
    x: number,
    z: number,
    h: number,
    width: number,
    a: number,
    hue: number,
    shrub: boolean,
  ) {
    if (!clearOfRoads(x / 0.3048, -z / 0.3048, width / 0.6096 + 3)) return;
    obj.position.set(x, h * (shrub ? 0.24 : 0.5) - 0.1, z);
    obj.rotation.set(0, -a - Math.PI / 2 + (random() - 0.5) * 0.85, 0);
    obj.scale.set(width, h, 1);
    obj.updateMatrix();
    woods.setMatrixAt(count, obj.matrix);
    woods.setColorAt(
      count++,
      new T.Color().setHSL(hue, 0.24 + random() * 0.15, 0.14 + random() * 0.13),
    );
  }
  woods.count = count;
  return woods;
}
