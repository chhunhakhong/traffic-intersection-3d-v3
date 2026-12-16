import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import prior from "../data/existing.json";
import south from "../data/southbound.json";
import north from "../data/northbound.json";
import markings from "../data/markings.json";
import type { Condition } from "./site";

type Phase = Condition | "shared";
const colors = {
  black: "#262b30",
  button: "#edac20",
  slab: "#d1cbbc",
  lid: "#62696b",
  white: "#f9f8ec",
};
type Finish =
  | "steel"
  | keyof typeof colors
  | "ped"
  | "crossing"
  | "push"
  | "pushLeft"
  | "pushRight"
  | "stop"
  | "lanes"
  | "left"
  | "right";

// Shared face textures keep the detail visible at pedestrian height without
// needing a draw call for every sign, finger or character.
function graphic(kind: Finish) {
  const c = document.createElement("canvas");
  c.width = c.height = 384;
  const g = c.getContext("2d")!;
  const text = (value: string, x: number, y: number, size: number) => {
    g.font = "bold " + size + "px Arial, sans-serif";
    g.letterSpacing = "1px";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(value, x, y, 345);
  };
  const ink = "#181c20";
  g.fillStyle = kind === "ped" || kind === "crossing" ? ink : "white";
  g.fillRect(0, 0, 384, 384);
  g.fillStyle = g.strokeStyle = ink;
  g.lineWidth = 8;
  g.beginPath();
  g.roundRect(9, 9, 366, 366, 16);
  g.stroke();
  if (kind === "ped" || kind === "crossing") {
    g.fillStyle = "#ff5926";
    g.beginPath();
    g.roundRect(108, 160, 174, 145, 54);
    g.fill();
    for (let i = 0; i < 4; i++) {
      const y = [95, 63, 76, 110][i];
      g.beginPath();
      g.roundRect(109 + i * 45, y, 37, 224 - y, 18);
      g.fill();
    }
    g.translate(115, 242);
    g.rotate(-0.65);
    g.beginPath();
    g.roundRect(-24, -117, 45, 132, 20);
    g.fill();
  } else if (kind.startsWith("push")) {
    text("PUSH BUTTON", 192, 68, 46);
    text("TO CROSS", 192, 130, 48);
    text(
      kind === "pushLeft" ? "←" : kind === "pushRight" ? "→" : "↔",
      192,
      231,
      142,
    );
    text("WAIT FOR WALK", 192, 324, 37);
  } else if (kind === "stop") {
    g.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = ((i + 0.5) * Math.PI) / 4;
      g.lineTo(192 + 90 * Math.cos(a), 108 + 90 * Math.sin(a));
    }
    g.closePath();
    g.stroke();
    text("STOP", 192, 110, 52);
    text("HERE", 109, 236, 53);
    text("↙ FOR", 118, 311, 47);
    g.beginPath();
    g.arc(287, 217, 16, 0, Math.PI * 2);
    g.fill();
    g.lineWidth = 19;
    g.lineCap = "round";
    g.beginPath();
    g.moveTo(244, 275);
    g.lineTo(288, 245);
    g.lineTo(331, 271);
    g.moveTo(288, 245);
    g.lineTo(279, 291);
    g.lineTo(245, 343);
    g.moveTo(279, 291);
    g.lineTo(318, 343);
    g.stroke();
  } else {
    text(
      kind === "right" ? "↑ ↱" : kind === "left" ? "↰ ↑" : "↑ ↑",
      192,
      147,
      174,
    );
    text("ONLY", 192, 292, 71);
  }
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 8;
  return kind === "ped" || kind === "crossing"
    ? new T.MeshBasicMaterial({ map })
    : new T.MeshStandardMaterial({
        map,
        roughness: 0.73,
        emissiveMap: map,
        emissive: 0x505050,
      });
}

export function roadside(phase: Phase, steel: T.MeshStandardMaterial) {
  const group = new T.Group();
  group.scale.setScalar(0.3048);
  const parts = new Map<Finish, T.BufferGeometry[]>();
  const proposed = phase === "proposed";
  function marker(id: string, [x, y]: number[]) {
    const anchor = new T.Object3D();
    anchor.name = phase + "/" + id;
    anchor.position.set(x, 0.5, -y);
    group.add(anchor);
  }
  // Offset toward the sign's reader along local +Z.
  function place(xy: number[], angle = 0) {
    return (
      mat: Finish,
      w: number,
      h: number,
      d: number,
      height: number,
      out = 0,
      side = 0,
    ) => {
      const geo =
        d < 0
          ? new T.CylinderGeometry(w / 2, w / 2, h, 14)
          : d === 0
            ? new T.PlaneGeometry(w, h)
            : new T.BoxGeometry(w, h, d);
      geo
        .translate(side, height, out)
        .rotateY(angle)
        .translate(xy[0], 0, -xy[1]);
      if (!parts.has(mat)) parts.set(mat, []);
      parts.get(mat)!.push(geo);
    };
  }
  const yaw = (deg: number) => Math.PI / 2 + T.MathUtils.degToRad(deg);
  if (phase !== "shared") {
    const all = [...south.pedestals, ...north.pedestals];
    const layout = proposed
      ? all.map((p) => ({
          ...p,
          mast: false,
          facingDeg: p.faces.map((id) => {
            const [a, b] = all.find((q) => q.id === id)!.xyFt;
            return T.MathUtils.radToDeg(
              Math.atan2(b - p.xyFt[1], a - p.xyFt[0]),
            );
          }),
        }))
      : prior.pedestals.map((p) => ({ ...p, pushSign: "D" }));
    for (const p of layout) {
      const anchor = place(p.xyFt);
      marker((p.mast ? "mast-ped/" : "pedestal/") + p.id, p.xyFt);
      if (!p.mast) {
        anchor("steel", 0.39, 10, -1, 5.5);
        anchor("slab", 1.45, 1, 1.45, 0.5);
        anchor("lid", 0.5, 0.13, -1, 10.5);
      }
      for (const [i, deg] of p.facingDeg.entries()) {
        const angle = yaw(deg),
          part = place(p.xyFt, angle),
          d = p.mast ? 1.28 : 0.88;
        part("steel", 0.16, 2, 0.83, 8.7, d - 0.44);
        part("black", 1.68, 1.68, 0.75, 8.83, d);
        const demoCrossing =
          proposed &&
          (p.id === "F" ||
            p.id === "R" ||
            ((p.id === "G" || p.id === "Q") &&
              all.find((q) => q.id === p.id)?.faces[i] ===
                (p.id === "G" ? "F" : "R")));
        part(demoCrossing ? "crossing" : "ped", 1.5, 1.5, 0, 8.83, d + 0.38);
        part("black", 1.72, 0.09, 0.58, 9.63, d + 0.65);
        for (const side of [-0.8, 0.8])
          part("black", 0.07, 1.57, 0.58, 8.8, d + 0.65, side);
        if (i === 0 || !proposed) {
          const direction = p.pushSign.slice(-1);
          const face = proposed
            ? angle + ((direction === "R" ? -1 : 1) * Math.PI) / 2
            : angle;
          const button = place(p.xyFt, face),
            offset = p.mast ? 0.73 : 0.34;
          button(proposed ? "button" : "lid", 0.52, 0.86, 0.32, 4.25, offset);
          button("black", 0.32, 0.32, 0.09, 4.25, offset + 0.19);
          button("white", 0.75, 1.25, 0.06, 5.46, offset);
          button(
            direction === "L"
              ? "pushLeft"
              : direction === "R"
                ? "pushRight"
                : "push",
            0.75,
            1.25,
            0,
            5.46,
            offset + 0.04,
          );
        }
      }
    }
  }
  function sign(
    id: string,
    xy: number[],
    deg: number,
    w: number,
    h: number,
    face: Finish,
  ) {
    marker("sign/" + id, xy);
    const part = place(xy, yaw(deg));
    part("steel", 0.15, 7.5 + h, -1, (7.5 + h) / 2);
    part("steel", w, h, 0.07, 7.5 + h / 2, 0.11);
    part(face, w, h, 0, 7.5 + h / 2, 0.16);
  }
  if (phase === "shared") {
    for (const s of prior.retained)
      sign(
        s.id,
        s.xyFt,
        s.facingDeg,
        s.widthFt,
        s.heightFt,
        s.id.includes("UMS") ? "lanes" : s.id.includes("8L") ? "left" : "right",
      );
    for (const b of prior.boxes) {
      marker("box/" + b.id, b.xyFt);
      const part = place(b.xyFt);
      part("lid", 3.2, 0.06, 4.5, 0.52);
      part("steel", 2.95, 0.03, 4.2, 0.56);
    }
  }
  if (proposed)
    for (const s of markings.signs) {
      const stop = s.id.startsWith("S6");
      sign(
        s.id,
        s.xyFt,
        s.facingDeg,
        stop ? 3 : 2.5,
        stop ? 3 : 2.5,
        stop ? "stop" : "left",
      );
    }
  for (const c of prior.cabinets) {
    if (
      (c.id.includes("CTMS")
        ? "shared"
        : c.id.startsWith("P")
          ? "proposed"
          : "existing") !== phase
    )
      continue;
    marker("cabinet/" + c.id, c.xyFt);
    const part = place(c.xyFt),
      battery = c.id.includes("BBU");
    if (!battery) part("slab", 6, proposed ? 2 : 1, 6, proposed ? 1 : 0.5);
    part(
      "steel",
      battery ? 1.5 : 4,
      battery ? 3.4 : 5.5,
      2,
      proposed ? 4.75 : 3.75,
    );
    for (let i = 0; i < 4; i++)
      part("lid", 1, 0.06, 0.05, 3.7 + i * 0.17, 1.02);
  }
  if (phase !== "shared")
    for (const s of prior.service.filter((s) =>
      s.id.startsWith(proposed ? "P" : "E"),
    )) {
      marker("service/" + s.id, s.xyFt);
      const part = place(s.xyFt);
      part("steel", 0.42, 16, -1, 8);
      part("lid", 1.3, 2.3, 0.8, 5, 0.52);
    }
  for (const [key, list] of parts) {
    const mat =
      key === "steel"
        ? steel
        : key in colors
          ? new T.MeshStandardMaterial({
              color: colors[key as keyof typeof colors],
              roughness: key === "black" ? 0.56 : 0.86,
            })
          : graphic(key);
    const mesh = new T.Mesh(mergeGeometries(list), mat);
    if (key === "slab") mesh.name = phase + "/concrete/bases";
    if (key === "crossing") mesh.name = "proposed/pedestrian/demo-crossings";
    mesh.castShadow = mesh.receiveShadow = key === "steel" || key in colors;
    group.add(mesh);
  }
  return group;
}
