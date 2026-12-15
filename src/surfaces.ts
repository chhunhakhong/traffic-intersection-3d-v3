import * as T from "three";
import { roadFt, type Finishes } from "./finishes";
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

// UVs follow plan metres. Keep the site-wide finish in a second channel so
// the fine grain can turn down the curb without distorting the edge shading.
const skew = 0.058;
function uvWorld(mesh: T.Mesh, curb = false, angle = skew) {
  const geo = mesh.geometry,
    pos = geo.getAttribute("position"),
    normal = geo.getAttribute("normal");
  const uv = [],
    site = [],
    colors = [];
  const { west, south, width, height } = roadFt;
  const c = Math.cos(angle),
    s = Math.sin(angle);
  for (let i = 0; i < pos.count; i++) {
    const east = pos.getX(i),
      north = -pos.getZ(i),
      up = pos.getY(i);
    site.push((east / ft - west) / width, (north / ft - south) / height);
    const u = c * east - s * north,
      v = s * east + c * north;
    const vertical = Math.abs(normal.getY(i)) < 0.01;
    if (vertical) {
      const along = Math.abs(normal.getX(i)) > Math.abs(normal.getZ(i)) ? v : u;
      uv.push(along, 0.75 + up);
    } else uv.push(u, v);
    if (curb) {
      const shade = vertical ? 0.5 + (0.5 * up) / (0.5 * ft) : 1;
      colors.push(shade, shade, shade);
    }
  }
  geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geo.setAttribute("uv1", new T.Float32BufferAttribute(site, 2));
  if (curb) geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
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

export function ground(
  base: T.Group,
  existing: T.Group,
  proposed: T.Group,
  materials: Finishes,
) {
  const { west, south, width, height } = roadFt;
  const road = new T.Mesh(
    new T.PlaneGeometry(width * ft, height * ft)
      .rotateX(-Math.PI / 2)
      .translate((west + width / 2) * ft, 0, -(south + height / 2) * ft),
    materials.road,
  );
  road.name = "shared/road";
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
    // Turn the broom across the sidewalk. Its square joints still line
    // up with the surrounding curb tops.
    uvWorld(
      mesh,
      mat === materials.curb,
      mat === materials.walk ? skew + Math.PI / 2 : skew,
    );
    target.add(mesh);
  }
  layer(existing, curbs.existing, 0.5 * ft, materials.curb, "existing/curb");
  layer(proposed, curbs.proposed, 0.5 * ft, materials.curb, "proposed/curb");
  layer(base, curbs.grass, 0.51 * ft, materials.grass, "shared/grass");
  layer(proposed, curbs.walks, 0.006, materials.walk, "proposed/walk");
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
      materials.ramp,
    );
    mesh.name = "proposed/ramp/" + run.id;
    // Sweep across the run parallel to its lower edge.
    const [a, b] = run.cornersFt;
    uvWorld(mesh, false, -Math.atan2(b[1] - a[1], b[0] - a[0]));
    proposed.add(mesh);
  }
  warnings(proposed);
}

// Preserve inner contours (including counters in O, A, D and R) during triangulation.
export function markings(mode: "existing" | "proposed", materials: Finishes) {
  const group = new T.Group();
  for (const color of ["white", "contrast"] as const) {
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
      materials[color],
    );
    uvWorld(mesh);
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
