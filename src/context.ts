import blocks from "../data/buildings.json";
import * as T from "three";
import survey from "../data/trees.json";
import aerialURL from "../data/reference/naip-2022.webp";

import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

export async function context() {
  const group = new T.Group();
  // Texture origin is bottom-left. Rotate the UTM image into plan space.
  const map = await new T.TextureLoader().loadAsync(aerialURL);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 8;
  // NAIP pixels are square. Keep the upper-left UTM tie point fixed.
  const widthM = 1233.771728515625;
  const heightM = widthM * map.image.height / map.image.width;
  const geo = new T.PlaneGeometry(widthM, heightM);
  geo.translate(
    widthM / 2 - (250126.703 - 249515.695),
    3323477.014 - 3323061.583 - heightM / 2,
    0,
  );
  geo.rotateZ(T.MathUtils.degToRad(2.9668));
  geo.rotateX(-Math.PI / 2);
  const plane = new T.Mesh(geo, new T.MeshBasicMaterial({ map }));
  plane.name = "shared/aerial/NAIP2022";
  plane.position.y = -0.07;
  group.add(plane);

  const trees = survey.trees;
  const crowns = new T.InstancedMesh(
    new T.IcosahedronGeometry(1, 1),
    new T.MeshStandardMaterial({ flatShading: true }),
    trees.length * 22,
  );
  const trunks = new T.InstancedMesh(
    new T.CylinderGeometry(0.09, 0.19, 1, 7),
    new T.MeshStandardMaterial({ color: "#655b50" }),
    trees.length,
  );
  let seed = 87;
  const rand = () => (seed = Math.imul(seed, 16807) >>> 0) / 4294967296;
  const obj = new T.Object3D();
  for (const [i, t] of trees.entries()) {
    const [x, z, r, h] = [t.x, -t.y, t.r, t.h].map((n) => n * 0.3048);
    const ry = Math.min(r, h * 0.37);
    const trunkHeight = h - ry;
    obj.position.set(x, trunkHeight / 2, z);
    obj.scale.set(1, trunkHeight, 1);
    obj.updateMatrix();
    trunks.setMatrixAt(i, obj.matrix);
    for (let m = 0; m < 22; m++) {
      const angle = m * 2.4,
        u = m / 22,
        a = 0.64 * Math.sqrt(1 - u * u),
        s = 0.3 + rand() * 0.17;
      obj.position.set(
        x + r * Math.sin(angle) * a,
        h - ry + ry * (u - 0.26) * 0.89,
        z + r * Math.cos(angle) * a,
      );
      obj.scale.set(r * s, ry * s, r * s);
      obj.updateMatrix();
      crowns.setMatrixAt(i * 22 + m, obj.matrix);
      crowns.setColorAt(
        i * 22 + m,
        new T.Color().setHSL(
          0.22 + rand() * 0.044,
          0.24 + rand() * 0.22,
          0.052 + 0.041 * u + rand() * 0.025,
        ),
      );
    }
  }
  // A distant, purely illustrative tree line breaks the edge of the aerial.
  const woods = new T.InstancedMesh(
    new T.IcosahedronGeometry(1, 2),
    new T.MeshStandardMaterial({ flatShading: true }),
    900,
  );
  for (let i = 0; i < woods.count; i++) {
    const a = i * 2.4,
      r = 259 + rand() * 32;
    obj.position.set(Math.cos(a) * r, 1, Math.sin(a) * r);
    obj.scale.set(3 + rand() * 5, 2 + rand() * 5, 3 + rand() * 4);
    obj.updateMatrix();
    woods.setMatrixAt(i, obj.matrix);
    woods.setColorAt(
      i,
      new T.Color().setHSL(0.24 + rand() * 0.055, 0.23, 0.04 + rand() * 0.075),
    );
  }
  group.add(trunks, crowns, buildings(), woods);
  return { backdrop: group, aerial: plane, woods };
}

// Simplified distant context appears only in the perspective views.

function buildings() {
  const group = new T.Group();
  const walls: T.BufferGeometry[] = [],
    caps: T.BufferGeometry[] = [],
    windows: T.BufferGeometry[] = [];
  for (const block of blocks.buildings) {
    const shape = new T.Shape(
      block.ringFt.map(([x, y]) => new T.Vector2(x, y)),
    );
    const h = block.heightFt;
    function shell(height: number, z: number) {
      return new T.ExtrudeGeometry(shape, {
        depth: height,
        bevelEnabled: false,
      })
        .rotateX(-Math.PI / 2)
        .translate(0, z, 0);
    }
    walls.push(shell(h - 0.95, 0));
    caps.push(shell(0.95, h - 0.95));
    for (let i = 1; i <= block.ringFt.length; i++) {
      const [x, y] = block.ringFt[i - 1],
        [a, b] = block.ringFt[i % block.ringFt.length];
      const length = Math.hypot(a - x, b - y);
      if (length < 14) continue;
      for (let s = 6; s < length - 3; s += 7) {
        const t = s / length;
        windows.push(
          new T.BoxGeometry(6.45, 7, 0.32)
            .rotateY(Math.atan2(b - y, a - x))
            .translate(x + (a - x) * t, 6, -y - (b - y) * t),
        );
      }
    }
  }
  [walls, caps, windows].forEach((geos, i) =>
    group.add(
      new T.Mesh(
        mergeGeometries(geos),
        new T.MeshStandardMaterial({
          color: ["#beac99", "#584e49", "#344755"][i],
        }),
      ),
    ),
  );
  group.scale.setScalar(0.3048);
  return group;
}
