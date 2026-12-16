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
  const { mesh, canopies } = buildings();
  group.add(trees, mesh, street);
  return { backdrop: group, aerial: plane, street, trees, canopies };
}

// Generic frontage treatments for the nearest blocks. Entries are edge
// indices on clockwise OSM rings. Heights and offsets are in plan feet.
const frontages = new Map([
  [
    254607811,
    { style: "shop", entries: [7, 8], wall: "#d2b998", trim: "#37534d" },
  ],
  [
    254607808,
    { style: "hall", entries: [0], wall: "#bcb5a7", trim: "#41434a" },
  ],
  [
    254607807,
    { style: "cafe", entries: [0], wall: "#a66f55", trim: "#803d2a" },
  ],
  [
    254607812,
    { style: "office", entries: [3], wall: "#e8ddc2", trim: "#615246" },
  ],
  [
    914467661,
    { style: "shop", entries: [2], wall: "#c89b75", trim: "#564039" },
  ],
  [
    678202816,
    { style: "office", entries: [2], wall: "#ccc2a9", trim: "#455659" },
  ],
  [
    914467657,
    { style: "hall", entries: [6, 15], wall: "#d3c9b7", trim: "#495861" },
  ],
  [
    914467658,
    { style: "cafe", entries: [0], wall: "#b28767", trim: "#594834" },
  ],
]);

// Batch all shells, trim and windows into two material batches in plan feet.
function buildings() {
  const random = randomSequence(413);
  const canopies: {
    centre: T.Vector3;
    along: T.Vector2;
    width: number;
    depth: number;
  }[] = [];
  const panes = randomSequence(405);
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
    const facade = frontages.get(block.osmId);
    const shop = facade?.style === "shop",
      hall = facade?.style === "hall";
    const cafe = facade?.style === "cafe",
      office = facade?.style === "office";
    const accent = new T.Color(facade?.trim);
    if (facade) {
      stone.set(facade.wall);
      glass.set(shop ? "#455350" : cafe ? "#394445" : "#525960");
    }
    const roof = h - (shop ? 2.2 : cafe ? 1.6 : office ? 2.7 : 0);
    add(
      new T.ExtrudeGeometry(shape, {
        depth: roof - 0.55,
        bevelEnabled: false,
      }).rotateX(-Math.PI / 2),
      stone,
      1,
      0.62,
    );
    add(
      new T.ExtrudeGeometry(shape, { depth: 0.48, bevelEnabled: false })
        .rotateX(-Math.PI / 2)
        .translate(0, roof - 1, 0),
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
        offset = 0,
      ) =>
        new T.BoxGeometry(w, height, depth)
          .translate(0, 0, offset)
          .rotateY(Math.atan2(b - y, a - x))
          .translate(
            x + ((a - x) * s) / length,
            z,
            -y - ((b - y) * s) / length,
          );
      if (facade) {
        // Advance the original pane sequence so other blocks keep their colours.
        if (length >= 14)
          for (let j = 1; j <= Math.floor((length - 5) / 7); j++)
            if (j % 5) random();
        // These rings run clockwise. Outward is local negative Z.
        const face = (
          s: number,
          y: number,
          w: number,
          height: number,
          depth: number,
          color: T.Color,
          shade = 1,
          offset = 0,
        ) =>
          add(
            panel(s, y, w, height, depth, offset),
            color,
            shade,
            shade * 0.73,
          );
        const mid = length / 2;
        const entry = facade.entries.includes(i);
        const top = entry ? h : roof;
        if (top > roof)
          face(mid, (top + roof - 1) / 2, length, top - roof + 1, 1.05, stone);
        face(mid, top - 0.36, length + 0.24, 0.72, 1.23, accent);
        face(mid, top - 1, length, 0.54, 0.84, stone, 0.52);
        if (!entry) face(mid, 0.64, length, 1.28, 0.7, accent, 0.62);
        if (cafe || shop)
          face(mid, top - 1.55, length, 0.25, 1.14, stone, 1.28);
        if (length < 13) continue;
        if (hall && !entry) {
          // Service wall with recessed joints facing the lot.
          for (let s = 5; s < length; s += 17)
            face(s, roof / 2, 0.62, roof - 2, 0.68, stone, 0.78);
          continue;
        }
        const bays = Math.max(1, Math.floor((length - 4) / (hall ? 14 : 6)));
        const step = (length - 4) / bays;
        const door = entry ? Math.floor(bays * 0.45) : -1;
        const lintel = hall ? 12 : 8.5;
        for (let j = 0; j < bays; j++) {
          const s = 2 + step * (j + 0.5);
          if (hall && Math.abs(j - door) > 2) {
            face(s, roof / 2, 0.8, roof - 2, 1.4, stone, 0.85);
            continue;
          }
          if (!entry && ((j + 1) % 4 === 0 || j === 0)) continue;
          const opening = j === door,
            sill = opening ? 0.28 : 1.75;
          const width = step - (office ? 1.65 : 0.65);
          add(
            panel(s, (sill + lintel) / 2, width, lintel - sill, 0.36),
            glass.clone().multiplyScalar(0.63 + panes() * 0.86),
            1.14,
            0.19,
            windows,
          );
          for (const sign of [-1, 1]) {
            face(
              s + (sign * width) / 2,
              lintel / 2,
              0.32,
              lintel,
              1.03,
              stone,
              0.9,
            );
            if (opening)
              face(s + sign * 0.38, 3.7, 0.09, 1.9, 0.6, trim, 2.2, -0.34);
          }
          face(s, lintel - 1.25, width, 0.15, 0.52, accent);
          if (hall && entry) {
            // Divide the wide panes at the public end of the service wall.
            for (const side of [-1, 1])
              face(
                s + (side * width) / 6,
                (lintel + sill) / 2,
                0.19,
                lintel - sill,
                0.54,
                accent,
              );
          }
          if (opening) {
            face(s, lintel / 2, 0.18, lintel, 0.6, accent);
            face(s, 0.51, width, 0.42, 0.6, trim);
          } else face(s, sill, width, 0.26, 0.97, stone);
        }
        face(mid, lintel + 0.32, length, 0.64, 0.98, stone, 0.68);
        if (entry) {
          const w = hall
            ? Math.min(5, bays) * step
            : office
              ? step * 2.6
              : length - 0.9;
          const center =
            (hall && bays > 5) || office ? 2 + step * (door + 0.5) : mid;
          const depth = shop ? 4.8 : 3.7;
          // Share the actual soffit planes with the optional shadow pass.
          // Local X/Z are east/south in feet, as on the shell mesh.
          const along = new T.Vector2(a - x, y - b).normalize();
          canopies.push({
            centre: new T.Vector3(
              x + along.x * center + along.y * depth * 0.45,
              lintel + 0.24,
              -y + along.y * center - along.x * depth * 0.45,
            ),
            along,
            width: w,
            depth,
          });
          face(center, lintel + 0.95, w, 1.14, depth, accent, 1, -depth * 0.45);
          face(
            center,
            lintel + 1.56,
            w + 0.15,
            0.13,
            depth + 0.25,
            trim,
            1.4,
            -depth * 0.45,
          );
          face(
            center,
            lintel + 0.32,
            w,
            0.16,
            depth,
            accent,
            0.3,
            -depth * 0.45,
          );
          for (const sign of [-1, 1]) {
            const x = center + sign * (w / 2 - 0.68);
            face(
              x,
              lintel / 2,
              0.64,
              lintel + 0.72,
              0.65,
              accent,
              0.75,
              -depth * 0.82,
            );
            face(x, 1.5, 1.44, 3, 1.42, stone, 0.85, -depth * 0.82);
          }
        }
        continue;
      }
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
  return { mesh, canopies };
}
