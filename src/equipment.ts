import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import north from "../data/northbound.json";
import prior from "../data/existing.json";
import plan from "../data/southbound.json";
import type { Condition, Pole } from "./site";

// Fabrication dimensions here are in feet. Convert once, at the group boundary.
const up = new T.Vector3(0, 1, 0);
const v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const at = ([x, y]: number[], height: number) => v(x, height, -y);
const yaw = (degrees: number) => Math.PI / 2 + T.MathUtils.degToRad(degrees);

function signFace(legend: string, w: number, h: number) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(w * 144);
  canvas.height = Math.round(h * 144);
  const ctx = canvas.getContext("2d")!;
  const { width, height } = canvas;
  const arrow = legend === "left" || legend === "right";
  ctx.fillStyle = arrow ? "#101417" : "#007451";
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.roundRect(7, 7, width - 14, height - 14, 18);
  ctx.lineWidth = 6;
  ctx.stroke();
  if (arrow) {
    ctx.save();
    if (legend === "right") {
      ctx.translate(width, 0);
      ctx.scale(-1, 1);
    }
    ctx.beginPath();
    for (const [x, y] of [
      [18, 72],
      [91, 15],
      [91, 34],
      [403, 34],
      [403, 110],
      [91, 110],
      [91, 129],
    ])
      ctx.lineTo(x, y);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = "#101418";
  }
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = arrow
    ? "900 72px Arial, sans-serif"
    : "bold 153px Arial, sans-serif";
  ctx.letterSpacing = arrow ? "1px" : "3px";
  ctx.fillText(
    arrow ? "ONE WAY" : legend,
    width / 2 + (arrow ? (legend === "left" ? 31 : -31) : 0),
    height * 0.525,
    width - (arrow ? 128 : 64),
  );
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 8;
  return new T.MeshStandardMaterial({
    map,
    roughness: 0.65,
    emissiveMap: map,
    emissive: 0xffffff,
    emissiveIntensity: 0.17,
  });
}

// Dark bezel, individual emitters and a brighter center remain visible when zoomed.
function lens(lit: boolean) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext("2d")!;
  const gradient = ctx.createRadialGradient(58, 48, 5, 64, 64, 64);
  gradient.addColorStop(0, lit ? "#ff7540" : "#35404a");
  gradient.addColorStop(0.76, lit ? "#ff1908" : "#172027");
  gradient.addColorStop(1, lit ? "#940702" : "#080c10");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = lit ? "#ffbf7da0" : "#98b9d62b";
  for (let x = 4; x < 128; x += 6)
    for (let y = 4; y < 128; y += 6) {
      ctx.beginPath();
      ctx.arc(x, y, 1.75, 0, Math.PI * 2);
      ctx.fill();
    }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  return lit
    ? new T.MeshBasicMaterial({ map })
    : new T.MeshStandardMaterial({ map, metalness: 0.18, roughness: 0.31 });
}

export function equipment(
  pole: Pole,
  mode: Condition,
  steel: T.MeshStandardMaterial,
) {
  const group = new T.Group();
  group.name = mode + "/pole/" + pole.id;
  group.scale.setScalar(0.3048);
  const proposed = mode === "proposed",
    layout = pole.sheet === north.sheet ? north : plan;
  const material = (color: string, metalness = 0, roughness = 0.74) =>
    new T.MeshStandardMaterial({ color, metalness, roughness });
  const hardware = material("#73818a", 0.38, 0.42);
  const black = material("#292d32"),
    face = material("#0d1015"),
    concrete = material("#aaa79e");
  const trim = material("#ffc814"),
    porcelain = material("#eceae0");
  const red = lens(true);
  const lenses = [
    red,
    new T.MeshBasicMaterial({ color: 0xffbe18 }),
    new T.MeshBasicMaterial({ color: 0x27ffac }),
  ];
  const arrowRed = new T.MeshBasicMaterial({ color: 0xff3322 });
  black.side = T.DoubleSide;
  const glass = lens(false);
  // Bake static paint into vertex colors. Keep specular metal, textured
  // faces and lenses separate from the matte finish.
  const lip = material("#444a52");
  const matte = new T.MeshStandardMaterial({
    roughness: 0.56,
    vertexColors: true,
    side: T.DoubleSide,
  });
  const batches = new Map<T.Material, T.BufferGeometry[]>();
  // Combine static parts per material while retaining named placement anchors.
  function add(
    geo: T.BufferGeometry,
    mat: T.Material,
    pos: T.Vector3,
    rot = 0,
  ) {
    geo.rotateY(rot);
    geo.translate(pos.x, pos.y, pos.z);
    if (
      mat instanceof T.MeshStandardMaterial &&
      mat !== matte &&
      !mat.map &&
      mat.metalness === 0
    ) {
      const colors = new Float32Array(geo.attributes.position.count * 3);
      for (let i = 0; i < colors.length; i += 3) mat.color.toArray(colors, i);
      geo.setAttribute("color", new T.BufferAttribute(colors, 3));
      mat = matte;
    }
    if (!batches.has(mat)) batches.set(mat, []);
    batches.get(mat)!.push(geo.index ? geo.toNonIndexed() : geo);
  }
  function anchor(name: string, pos: T.Vector3, rot = 0) {
    const item = new T.Object3D();
    item.name = mode + "/" + name;
    item.position.copy(pos);
    item.rotation.y = rot;
    group.add(item);
  }
  function tube(
    a: T.Vector3,
    b: T.Vector3,
    r: number,
    end = r,
    mat = steel,
    sides = 16,
  ) {
    const dir = b.clone().sub(a);
    const geo = new T.CylinderGeometry(end, r, dir.length(), sides);
    geo.applyQuaternion(
      new T.Quaternion().setFromUnitVectors(up, dir.normalize()),
    );
    add(geo, mat, a.clone().lerp(b, 0.5));
  }
  function box(
    pos: T.Vector3,
    w: number,
    h: number,
    d: number,
    mat: T.Material,
    rot = 0,
    r = 0,
  ) {
    add(
      r ? new RoundedBoxGeometry(w, h, d, 2, r) : new T.BoxGeometry(w, h, d),
      mat,
      pos,
      rot,
    );
  }
  const base = (h: number) => at(pole.xy, h);
  tube(
    base(0),
    base(0.84),
    plan.foundationDiameterIn / 24,
    plan.foundationDiameterIn / 24,
    concrete,
    36,
  );
  tube(base(0.84), base(1.03), 1.18, 1.18, hardware, 12);
  tube(base(1), base(plan.poleHeightFt), 7 / 12, 5 / 12, steel, 24);
  tube(
    base(plan.poleHeightFt - 0.02),
    base(plan.poleHeightFt + 0.12),
    0.46,
    0.44,
  );
  if (proposed) {
    for (let i = 0; i < 8; i++) {
      const offset = v(0.96, 0, 0).applyAxisAngle(up, (i * Math.PI) / 4);
      tube(
        base(1.03).add(offset),
        base(1.24).add(offset),
        0.106,
        0.106,
        steel,
        6,
      );
      tube(
        base(1.24).add(offset),
        base(1.32).add(offset),
        0.065,
        0.065,
        hardware,
        10,
      );
    }
    box(base(2.8).add(v(0.56, 0, 0)), 0.09, 1.2, 0.56, hardware, 0, 0.04);
    box(base(2.8).add(v(0.61, 0, 0)), 0.05, 1.1, 0.48, steel);
  }
  {
    const lum =
      pole.lum ??
      T.MathUtils.radToDeg(
        Math.atan2(pole.arms[0][1] - pole.xy[1], pole.arms[0][0] - pole.xy[0]),
      );
    const dir = v(0, 0, 1).applyAxisAngle(up, yaw(lum));
    const lamp = (s: number, h: number) => base(h).addScaledVector(dir, s);
    const end = plan.luminaireArmFt;
    tube(lamp(0, 28.8), lamp(4, 30.25), 0.12, 0.085);
    tube(lamp(0, 27.4), lamp(4, 30.25), 0.07, 0.055);
    tube(lamp(4, 30.25), lamp(end, 30.5), 0.085, 0.08);
    anchor("lamp/" + pole.id, lamp(end, 30.2));
    box(lamp(end, 30.49), 1.07, 0.39, 2.44, steel, yaw(lum), 0.18);
    box(lamp(end + 0.22, 30.27), 0.93, 0.1, 1.63, porcelain, yaw(lum), 0.04);
  }
  const arms = pole.arms.map((xy, i) => {
    const a = base(19.5 + i * 0.6),
      b = at(xy, 20.5 + i * 0.6);
    const dir = b.clone().sub(a).normalize();
    const step = (s: number) => a.clone().addScaledVector(dir, s);
    tube(step(0.51), b, 0.48, 0.135, steel, 24);
    tube(step(0.46), step(0.74), 0.76, 0.76, hardware, 12);
    tube(step(0.75), step(1.18), 0.54, 0.51);
    tube(b, step(a.distanceTo(b) + 0.08), 0.16, 0.16, black);
    anchor("arm/" + pole.id + "/" + i, b);
    // Station in the plan, then evaluate the arm rise at that fraction.
    return (p: T.Vector3) => {
      const ab = b.clone().sub(a).setY(0);
      const t = T.MathUtils.clamp(
        p.clone().sub(a).dot(ab) / ab.lengthSq(),
        0,
        1,
      );
      return a.clone().lerp(b, t);
    };
  });
  function panel(
    id: string,
    legend: string,
    w: number,
    h: number,
    pos: T.Vector3,
    rot: number,
  ) {
    anchor("sign/" + pole.id + "/" + id, pos, rot);
    box(pos, w, h, 0.09, steel, rot, 0.04);
    add(
      new T.PlaneGeometry(w, h),
      signFace(legend, w, h),
      v(0, 0, 0.05).applyAxisAngle(up, rot).add(pos),
      rot,
    );
  }
  for (const h of pole.heads) {
    const vertical = h.kind.startsWith("v"),
      count = Number(h.kind[1]);
    const center = at(
      h.xy,
      h.arm === null ? 15.8 : plan.signalHeightFt + 0.575,
    );
    const rot = yaw(h.facing);
    const local = (x: number, y: number, z: number) =>
      v(x, y, z).applyAxisAngle(up, rot).add(center);
    anchor("head/" + h.id, center, rot);
    if (h.arm !== null) {
      const mount = arms[h.arm](center);
      anchor("mount/" + h.id, mount);
      const knee = local(0, 0.8, -0.55);
      tube(mount, knee, 0.077, 0.077, hardware);
      tube(knee, local(0, 0, -0.36), 0.075);
      tube(
        mount.clone().add(v(0, -0.2)),
        mount.clone().add(v(0, 0.19)),
        0.255,
        0.255,
        hardware,
      );
    } else
      for (const y of [-1.3, 1.3])
        tube(base(center.y + y), local(0, y, -0.29), 0.08);
    if (h.kind.includes("oneway")) {
      for (const side of [-1, 1])
        tube(local(side, -0.8, -0.4), local(side, -1.65, -0.39), 0.04);
      panel(
        h.id + "-oneway",
        h.kind.endsWith("L") ? "left" : "right",
        3,
        1,
        local(0, -1.65, -0.32),
        rot,
      );
    }
    const length = count * 1.08 + 0.78;
    const w = vertical ? 1.96 : length,
      bh = vertical ? length : 1.96;
    box(local(0, 0, -0.33), w, bh, 0.09, black, rot, 0.04);
    if (proposed) {
      box(local(0, 0, -0.272), w - 0.05, bh - 0.05, 0.036, trim, rot);
      box(
        local(0, 0, -0.245),
        w - 0.05 - plan.borderIn / 6,
        bh - 0.05 - plan.borderIn / 6,
        0.04,
        face,
        rot,
      );
    }
    for (let i = 0; i < count; i++) {
      const shift = (i - (count - 1) / 2) * 1.08;
      const x = vertical ? 0 : shift,
        y = vertical ? -shift : 0;
      box(
        local(x, y, 0),
        vertical ? 1.15 : 1.065,
        vertical ? 1.065 : 1.15,
        0.75,
        black,
        rot,
        0.065,
      );
      const ring = new T.TorusGeometry(0.484, 0.042, 6, 32);
      add(ring, face, local(x, y, 0.39), rot);
      const visor = new T.CylinderGeometry(
        0.49,
        0.51,
        0.7,
        32,
        1,
        true,
        -Math.PI * 0.71,
        Math.PI * 1.42,
      );
      visor.rotateX(-Math.PI / 2);
      // Darken the recessed end, with a thin rolled edge catching skylight.
      const colors = [];
      const vertices = visor.getAttribute("position");
      for (let j = 0; j < vertices.count; j++)
        colors.push(...(vertices.getZ(j) < 0 ? face : black).color.toArray());
      visor.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
      add(visor, matte, local(x, y, 0.74), rot);
      const rim = new T.TorusGeometry(0.51, 0.014, 4, 32, 1.42 * Math.PI);
      rim.rotateZ(-0.21 * Math.PI);
      add(rim, lip, local(x, y, 1.09), rot);
      const turn = h.kind === "h4";
      add(
        new T.CircleGeometry(0.457, 32),
        !turn && proposed && i < 3 ? lenses[i] : i === 0 && !turn ? red : glass,
        local(x, y, 0.41),
        rot,
      );
      if (turn && i === 0) {
        const arrow = new T.Shape();
        arrow.moveTo(-0.4, 0);
        for (const [sx, sy] of [
          [-0.06, 0.33],
          [-0.06, 0.108],
          [0.36, 0.108],
          [0.36, -0.108],
          [-0.06, -0.108],
          [-0.06, -0.33],
        ])
          arrow.lineTo(sx, sy);
        add(new T.ShapeGeometry(arrow), arrowRed, local(x, y, 0.42), rot);
      }
    }
  }
  for (const s of (proposed ? layout.signs : prior.signs).filter(
    (s) => s.pole === pole.id,
  )) {
    const arm = "arm" in s ? Number(s.arm) : 0;
    const [w, h] = s.sizeIn.map((n) => n / 12);
    const rot = yaw(pole.heads.find((h) => h.arm === arm)!.facing);
    const pos = at(s.xyFt, 0);
    pos.y = arms[arm](pos).y - h / 2 - 0.68;
    for (const side of [-1, 1]) {
      const back = v(side * w * 0.3, 0, -0.084)
        .applyAxisAngle(up, rot)
        .add(pos);
      tube(arms[arm](back), back, 0.05, 0.05, hardware);
    }
    panel(s.id, s.legend, w, h, pos, rot);
  }
  if (proposed) {
    for (const r of layout.radar.filter((r) => r.pole === pole.id)) {
      const symbol = at(r.symbolFt, 22);
      const mount = r.assumedAimDeg === undefined ? base(22) : arms[0](symbol);
      const rot =
        r.assumedAimDeg === undefined
          ? Math.atan2(symbol.x - mount.x, symbol.z - mount.z)
          : yaw(r.assumedAimDeg);
      // A symbol gives the aim or arm station. Avoid stretching brackets to it.
      const pos =
        r.assumedAimDeg === undefined
          ? mount.clone().addScaledVector(symbol.sub(mount).normalize(), 1.35)
          : mount.clone().add(v(0, -1.1));
      tube(mount, pos, 0.06);
      anchor("radar/" + r.id, pos, rot);
      box(pos, 0.81, 1, 0.32, hardware, rot, 0.08);
      box(
        v(0, 0, 0.18).applyAxisAngle(up, rot).add(pos),
        0.74,
        0.94,
        0.1,
        porcelain,
        rot,
        0.045,
      );
    }
  }
  for (const [mat, parts] of batches) {
    const mesh = new T.Mesh(mergeGeometries(parts), mat);
    const index = lenses.indexOf(mat as T.MeshBasicMaterial);
    if (proposed && index >= 0) {
      mesh.name = mode + "/lenses/" + pole.id + "/" + index;
      if (index) mesh.material = glass;
    }
    // Sign plates and housings already cast shadows for the flush artwork.
    mesh.castShadow = mat === matte || mat === steel || mat === hardware;
    mesh.receiveShadow =
      !(mat instanceof T.MeshBasicMaterial) &&
      !(mat instanceof T.MeshStandardMaterial && mat.emissiveMap);
    group.add(mesh);
    for (const g of parts) g.dispose();
  }
  return group;
}
