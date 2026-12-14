import * as T from "three";
import survey from "../data/trees.json";
import { randomSequence } from "./finishes";

// A small cutout of leaf clusters. Work from the shaded interior to the
// sunlit tips. The same texture serves the skyline and individual branches.
function leaves() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext("2d")!;
  const random = randomSequence(318);
  for (let i = 0; i < 85; i++) {
    const a = i * 2.4,
      r = 92 * Math.sqrt(1 - i / 85);
    const x = 128 + r * Math.cos(a),
      y = 128 + r * Math.sin(a);
    const shade = 158 + random() * 52 - y * 0.24;
    for (let j = 0; j < 110; j++) {
      const angle = random() * 2 * Math.PI,
        offset = 32 * random();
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
  const count = 36;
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
    const size = 0.68 + random() * 0.35;
    const tilt = new T.Euler(-random() * 1.35, Math.PI / 2 - angle, 0, "YXZ");
    const green = 0.78 + random() * 0.35;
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
        const a = angle + j * 2.1;
        const root = new T.Vector3(x, j ? base * 0.74 : 0, z);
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
  // Distant vegetation is illustrative and only visible from street presets.
  const woods = new T.InstancedMesh(
    new T.PlaneGeometry(1, 1),
    new T.MeshLambertMaterial({ map, alphaTest: 0.4 }),
    560,
  );
  woods.name = "illustrative/trees/horizon";
  for (let i = 0; i < woods.count; i++) {
    const a = i * 2.4,
      radius = 255 + random() * 44;
    const height =
      8 + 9 * random() + Math.sin(13 * a) * 2 + Math.sin(24 * a) * 1.5;
    obj.position.set(Math.cos(a) * radius, height * 0.2, Math.sin(a) * radius);
    obj.rotation.set(0, -a - Math.PI / 2, 0);
    obj.scale.set(11 + random() * 15, height, 1);
    obj.updateMatrix();
    woods.setMatrixAt(i, obj.matrix);
    woods.setColorAt(
      i,
      new T.Color().setHSL(
        0.21 + random() * 0.105,
        0.24,
        0.16 + random() * 0.1,
      ),
    );
  }
  group.add(woods);
  return { group, woods };
}
