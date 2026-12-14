import * as T from "three";
import curbs from "../data/curbs.json";
import paint from "../data/paint.json";
import vectors from "../data/source/p5b_mk.json";
import pads from "../data/source/p5b_pads.json";

export type Surface = { v: number[][]; f: number[][] };
const ft = 0.3048;

export function surface({ v, f }: Surface, material: T.Material) {
  const geo = new T.BufferGeometry();
  geo.setAttribute(
    "position",
    new T.Float32BufferAttribute(
      v.flatMap(([x, y, z]) => [x, z, -y]),
      3,
    ),
  );
  geo.setIndex(
    f.flatMap((face) =>
      face.slice(2).flatMap((c, i) => [face[0], face[i + 1], c]),
    ),
  );
  geo.computeVertexNormals();
  const mesh = new T.Mesh(geo, material);
  mesh.receiveShadow = true;
  return mesh;
}

// Seeded, tileable aggregate and illustrative concrete panel joints. Texture
// coordinates refer to plan metres so adjoining patches share the grain.
function paving(color: string, joints = false) {
  let seed = 116;
  const rand = () =>
    (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  const c = document.createElement("canvas");
  c.width = c.height = 1024;
  const ctx = c.getContext("2d")!;
  const pixels = ctx.createImageData(c.width, c.height);
  for (let i = 0; i < pixels.data.length; i += 4) {
    const n = 202 + rand() * 52 - (rand() < 0.035 ? rand() * 70 : 0);
    pixels.data.set([n, n, n, 255], i);
  }
  ctx.putImageData(pixels, 0, 0);
  for (let i = 0; i < 1600; i++) {
    ctx.fillStyle = "rgba(67,55,53,.032)";
    ctx.fillRect(rand() * 1024, rand() * 1024, rand() * 48, rand() * 8);
  }
  if (joints)
    for (let i = 0; i < 350; i++) {
      const x = rand() * 1024,
        y = rand() * 1024,
        r = rand() * 97 + 10;
      const stain = ctx.createRadialGradient(x, y, 0, x, y, r);
      stain.addColorStop(0, "rgba(72,63,52,.037)");
      stain.addColorStop(1, "rgba(72,63,52,0)");
      ctx.fillStyle = stain;
      ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
  if (joints)
    for (let i = 0; i < 1024; i += 512) {
      ctx.fillStyle = "rgba(76,64,55,.42)";
      ctx.fillRect(i, 0, 2, 1024);
      ctx.fillRect(0, i, 1024, 2);
      ctx.fillStyle = "rgba(51,45,41,.08)";
      ctx.fillRect(i, 0, 6, 1024);
      ctx.fillRect(0, i, 1024, 6);
    }
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 8;
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.repeat.set(1 / (ft * (joints ? 30 : 12)), 1 / (ft * (joints ? 24 : 12)));
  map.rotation = -0.058;
  return new T.MeshStandardMaterial({
    map,
    color,
    side: T.DoubleSide,
    flatShading: true,
    roughness: 0.96,
  });
}
function uvWorld(mesh: T.Mesh) {
  const geo = mesh.geometry,
    pos = geo.getAttribute("position"),
    uv = [];
  for (let i = 0; i < pos.count; i++) uv.push(pos.getX(i), -pos.getZ(i));
  geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
}

function warnings(group: T.Group) {
  const mat = new T.MeshStandardMaterial({ color: "#edaf29", roughness: 0.75 });
  const stud = new T.CylinderGeometry(0.006, 0.011, 0.005, 8);
  const total = pads.reduce(
    (n, p) => n + Math.floor(p.len * 6) * Math.floor(p.dep * 6),
    0,
  );
  const domes = new T.InstancedMesh(stud, mat, total);
  const tiles = new T.InstancedMesh(
    new T.BoxGeometry(1, 0.009, 1),
    mat,
    pads.length,
  );
  let index = 0;
  for (const [i, pad] of pads.entries()) {
    const panel = new T.Object3D();
    panel.name = "proposed/pad/" + pad.id;
    panel.position.set(pad.x * ft, 0.011, -pad.y * ft);
    panel.rotation.y = T.MathUtils.degToRad(pad.axis);
    panel.updateMatrix();
    const nx = Math.floor(pad.len * 6),
      nz = Math.floor(pad.dep * 6);
    for (let x = 0; x < nx; x++)
      for (let z = 0; z < nz; z++) {
        const offset = new T.Matrix4().makeTranslation(
          ((x - (nx - 1) / 2) * ft) / 6,
          0.007,
          ((z - (nz - 1) / 2) * ft) / 6,
        );
        domes.setMatrixAt(index++, offset.premultiply(panel.matrix));
      }
    tiles.setMatrixAt(
      i,
      panel.matrix.clone().scale(new T.Vector3(pad.len * ft, 1, pad.dep * ft)),
    );
    group.add(panel);
  }
  tiles.receiveShadow = domes.receiveShadow = true;
  group.add(tiles, domes);
}

export function ground(base: T.Group, existing: T.Group, proposed: T.Group) {
  const pavement = paving("#808387", true),
    slab = paving("#cdc9bd"),
    grass = paving("#718c51");
  const road = new T.Mesh(
    new T.PlaneGeometry(960 * ft, 467 * ft)
      .rotateX(-Math.PI / 2)
      .translate(80 * ft, 0, 6.5 * ft),
    pavement,
  );
  uvWorld(road);
  road.receiveShadow = true;
  base.add(road);

  function layer(
    target: T.Group,
    paths: number[][][][],
    y: number,
    mat: T.Material,
    name: string,
  ) {
    const shapes = paths.map(([outer, ...holes]) => {
      const vertices = (ring: number[][]) =>
        ring.map(([x, y]) => new T.Vector2(x * ft, y * ft));
      const shape = new T.Shape(vertices(outer));
      shape.holes = holes.map((h) => new T.Path(vertices(h)));
      return shape;
    });
    const geo = new T.ExtrudeGeometry(shapes, {
      depth: y,
      bevelEnabled: false,
    });
    geo.rotateX(-Math.PI / 2);
    const mesh = new T.Mesh(geo, mat);
    mesh.name = name;
    mesh.receiveShadow = true;
    uvWorld(mesh);
    target.add(mesh);
  }
  layer(existing, curbs.existing, 0.5 * ft, slab, "existing/curb");
  layer(proposed, curbs.proposed, 0.5 * ft, slab, "proposed/curb");
  layer(base, curbs.grass, 0.51 * ft, grass, "shared/grass");
  layer(proposed, curbs.walks, 0.006, paving("#b4afa2", true), "proposed/walk");
  for (const run of curbs.slopes) {
    const mesh = surface(
      {
        v: run.cornersFt.map(([x, y], i) => [
          x * ft,
          y * ft,
          i < 2 ? 0.006 : 0.5 * ft,
        ]),
        f: [[0, 1, 2, 3]],
      },
      slab,
    );
    mesh.name = "proposed/ramp/" + run.id;
    uvWorld(mesh);
    proposed.add(mesh);
  }
  warnings(proposed);
}

// Preserve inner contours (including counters in O, A, D and R) during triangulation.
export function markings(mode: "existing" | "proposed") {
  const group = new T.Group();
  for (const color of ["white", "contrast"]) {
    const shapes = Object.entries(paint).flatMap(([key, feature]) => {
      if (!key.startsWith(mode + "/") || color !== feature.color) return [];
      return feature.polygonsFt.map(([shell, ...holes]) => {
        const points = (ring: number[][]) =>
          ring.map(([x, y]) => new T.Vector2(x * ft, y * ft));
        const outline = new T.Shape(points(shell));
        outline.holes = holes.map((h) => new T.Path(points(h)));
        return outline;
      });
    });
    if (!shapes.length) continue;
    const mesh = new T.Mesh(
      new T.ShapeGeometry(shapes).rotateX(-Math.PI / 2),
      new T.MeshStandardMaterial({
        color: color === "white" ? "#fffef5" : "#202225",
        side: T.DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }),
    );
    mesh.position.y = 0.012;
    mesh.receiveShadow = true;
    mesh.name = mode + "/paint/" + color;
    group.add(mesh);
  }
  if (mode === "proposed") {
    const markers = new T.InstancedMesh(
      new T.BoxGeometry(ft / 3, 0.023, ft / 3),
      new T.MeshStandardMaterial(),
      vectors.rpm.length,
    );
    vectors.rpm.forEach(([x, y, amber], i) => {
      markers.setMatrixAt(
        i,
        new T.Matrix4().makeTranslation(Number(x) * ft, 0.022, -Number(y) * ft),
      );
      markers.setColorAt(i, new T.Color(amber ? "#ffc031" : "#ffffff"));
    });
    markers.name = "proposed/paint/markers";
    group.add(markers);
  }
  return group;
}
