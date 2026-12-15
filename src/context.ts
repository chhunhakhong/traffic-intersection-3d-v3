import { utilities } from "./corridors";
import blocks from "../data/buildings.json";
import * as T from "three";
import { vegetation } from "./trees";
import { randomSequence } from "./finishes";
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
  const heightM = (widthM * map.image.height) / map.image.width;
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

  const { group: trees, woods } = vegetation();
  const street = new T.Group();
  street.add(woods, utilities());
  group.add(trees, buildings(), street);
  return { backdrop: group, aerial: plane, street };
}

// Batch all shells, trim and windows into two material batches in plan feet.
function buildings() {
  const random = randomSequence(413);
  const parts: T.BufferGeometry[] = [];
  const windows: T.BufferGeometry[] = [];
  function add(
    geo: T.BufferGeometry,
    color: T.Color,
    top = 1,
    bottom = 1,
    batch = parts,
  ) {
    const surface = geo.index ? geo.toNonIndexed() : geo;
    const pos = surface.getAttribute("position");
    surface.computeBoundingBox();
    const { min, max } = surface.boundingBox!;
    const colors = [];
    for (let i = 0; i < pos.count; i++) {
      const f = (pos.getY(i) - min.y) / (max.y - min.y);
      const shade = T.MathUtils.lerp(bottom, top, f);
      colors.push(color.r * shade, color.g * shade, color.b * shade);
    }
    surface.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    batch.push(surface);
  }
  const trim = new T.Color("#6a645e");
  for (const block of blocks.buildings) {
    const shape = new T.Shape(
      block.ringFt.map(([x, y]) => new T.Vector2(x, y)),
    );
    const h = block.heightFt;
    const stone = new T.Color().setHSL(
      0.079 + random() * 0.04,
      0.11 + random() * 0.15,
      0.32 + random() * 0.19,
    );
    const glass = new T.Color("#526876").multiplyScalar(0.76 + random() * 0.45);
    add(
      new T.ExtrudeGeometry(shape, {
        depth: h - 0.55,
        bevelEnabled: false,
      }).rotateX(-Math.PI / 2),
      stone,
      1,
      0.62,
    );
    add(
      new T.ExtrudeGeometry(shape, { depth: 0.48, bevelEnabled: false })
        .rotateX(-Math.PI / 2)
        .translate(0, h - 1, 0),
      new T.Color("#9c9890").multiplyScalar(0.76 + random() * 0.26),
    );
    for (let i = 0; i < block.ringFt.length; i++) {
      const [x, y] = block.ringFt[i],
        [a, b] = block.ringFt[(i + 1) % block.ringFt.length];
      const length = Math.hypot(a - x, b - y);
      if (length === 0) continue;
      const panel = (
        s: number,
        z: number,
        w: number,
        height: number,
        depth: number,
      ) =>
        new T.BoxGeometry(w, height, depth)
          .rotateY(Math.atan2(b - y, a - x))
          .translate(
            x + ((a - x) * s) / length,
            z,
            -y - ((b - y) * s) / length,
          );
      add(
        panel(length / 2, h - 0.41, length + 0.35, 0.82, 0.88),
        trim,
        1.26,
        0.52,
      );
      // Recess the panes between projecting jambs and a continuous lintel.
      add(panel(length / 2, h - 1.02, length, 0.52, 0.26), stone, 0.26, 0.81);
      if (length < 14) continue;
      const bays = Math.floor((length - 5) / 7);
      const step = (length - 5) / bays;
      const band = Math.min(7.2, h - 4.8);
      for (let j = 0; j < bays; j++) {
        const center = 2.5 + step * (j + 0.5);
        if ((j + 1) % 5 === 0) continue;
        add(
          panel(center, 2 + band / 2, step - 0.35, band, 0.32),
          glass.clone().multiplyScalar(0.74 + random() * 0.42),
          1.32,
          0.28,
          windows,
        );
        for (const side of [-1, 1])
          add(
            panel(
              center + side * (step / 2 - 0.12),
              2 + band / 2,
              0.24,
              band,
              1.05,
            ),
            stone,
            0.74,
            0.42,
          );
        add(panel(center, 1.87, step, 0.26, 0.89), trim, 1, 0.42);
        add(panel(center, 2 + band * 0.74, step - 0.35, 0.19, 0.38), trim);
        add(panel(center, 2.25 + band, step, 0.5, 1.25), stone, 1, 0.35);
      }
    }
  }
  const mesh = new T.Mesh(
    mergeGeometries(parts),
    new T.MeshLambertMaterial({ vertexColors: true }),
  );
  mesh.name = "shared/buildings/shells";
  const glazing = new T.Mesh(
    mergeGeometries(windows),
    new T.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.29,
      metalness: 0.26,
    }),
  );
  glazing.name = "shared/buildings/glass";
  mesh.add(glazing);
  mesh.scale.setScalar(0.3048);
  return mesh;
}
