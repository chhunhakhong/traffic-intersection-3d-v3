import { shrubs } from "./roadsideLots";
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import survey from "../data/trees.json";
import { clearOfRoads, corridors } from "./corridors";
import { randomSequence } from "./finishes";

const ft = 0.3048;
type Tree = (typeof survey.trees)[number];

// Both meshes share a pivot at the trunk foot. Work in fractions of the
// measured radius (XZ) and height (Y), including the branch card corners.
function form(pine: boolean, distant: boolean) {
  const random = randomSequence(pine ? 698 : 780);
  const wood: T.BufferGeometry[] = [];
  const xyz: number[] = [],
    normals: number[] = [],
    uv: number[] = [],
    colors: number[] = [],
    indices: number[] = [];
  function limb(a: T.Vector3, b: T.Vector3, width: number) {
    const axis = b.clone().sub(a);
    const cylinder = new T.CylinderGeometry(
      width * 0.32,
      width,
      axis.length(),
      distant ? 4 : 7,
      1,
      true,
    );
    cylinder.applyQuaternion(
      new T.Quaternion().setFromUnitVectors(
        T.Object3D.DEFAULT_UP,
        axis.normalize(),
      ),
    );
    const mid = a.clone().lerp(b, 0.5);
    wood.push(cylinder.translate(mid.x, mid.y, mid.z));
  }
  const trunk = (y: number) => new T.Vector3(pine ? 0 : 0.14 * y, y, 0);
  limb(trunk(-0.035), trunk(pine ? 0.95 : 0.7), pine ? 0.056 : 0.043);
  const branches = distant ? 21 : 35;
  for (let j = 0; j < branches; j++) {
    const t = j / branches,
      a = j * 2.4 + random() * 0.6;
    const out = new T.Vector3(Math.cos(a), 0, Math.sin(a));
    const reach =
      (pine ? 1 - 0.68 * t : Math.sqrt(1 - (t - 0.25) ** 2)) *
      (0.49 + 0.36 * random());
    const y = pine ? 0.42 + t * 0.49 : 0.46 + t * 0.34 + random() * 0.12;
    const end = trunk(y).addScaledVector(out, reach);
    const fork = trunk(pine ? y - 0.03 : 0.29 + t * 0.37);
    // The fine upper twigs are subpixel in the background stands.
    if (!distant || j < 6) limb(fork, end, pine ? 0.009 : 0.016);
    const sprays = distant ? 5 : 10;
    for (let k = 0; k < sprays; k++) {
      const angle = a + (random() - 0.5) * 4.5;
      const tip = new T.Vector3(Math.cos(angle), 0, Math.sin(angle));
      const across = new T.Vector3(-tip.z, 0, tip.x);
      const width =
        (pine ? 0.58 : 0.48) * (0.6 + random() * 0.68) * (distant ? 1.42 : 1);
      const root = fork.clone().lerp(end, 0.34 + (0.66 * k) / sprays);
      const lift = (pine ? 0.03 : 0.04) + (random() - 0.47) * 0.26;
      const roll = (random() - 0.5) * 0.34;
      const light = (0.44 + 0.46 * t) * (0.71 + random() * 0.55);
      const start = xyz.length / 3;
      for (const v of [0, 1])
        for (const u of [-0.5, 0.5]) {
          const p = root
            .clone()
            .addScaledVector(across, u * width)
            .addScaledVector(tip, v * width * 0.58);
          p.y += v * lift + u * roll;
          xyz.push(p.x, p.y, p.z);
          // Shade the outside of the crown, independent of card orientation.
          const n = new T.Vector3(
            p.x + 0.3 * tip.x,
            (p.y - 0.47) * 2.6 + 0.38,
            p.z + 0.3 * tip.z,
          ).normalize();
          normals.push(n.x, n.y, n.z);
          const tone = light * (0.57 + 0.58 * v);
          colors.push(tone, tone, tone);
          uv.push((Number(pine) + 0.5 + u * 0.98) / 2, 0.01 + 0.98 * v);
        }
      indices.push(
        start,
        start + 1,
        start + 2,
        start + 2,
        start + 1,
        start + 3,
      );
    }
  }
  let radius = 0,
    height = 0;
  for (let i = 0; i < xyz.length; i += 3) {
    radius = Math.max(radius, Math.hypot(xyz[i], xyz[i + 2]));
    height = Math.max(height, xyz[i + 1]);
  }
  const crown = new T.BufferGeometry();
  crown.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
  crown.setAttribute("normal", new T.Float32BufferAttribute(normals, 3));
  crown.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  crown.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  crown.setIndex(indices);
  const trunkMesh = mergeGeometries(wood);
  for (const geo of [crown, trunkMesh])
    geo.scale(1 / radius, 1 / height, 1 / radius);
  return { crown, trunkMesh };
}

function westGroves() {
  const trees: Tree[] = [];
  const random = randomSequence(890);
  const west = corridors.find((r) => r.id === "west")!;
  for (const side of [-1, 1]) {
    for (let i = 0; i < 96; i++) {
      const d = 385 + random() * (west.length - 385);
      const s = west.section(d);
      const h = 12 + random() ** 2 * 60;
      const r = h * (0.21 + random() * 0.34);
      const y = s.y + side * (s.radius + r * 1.3 + 5 + random() * 90);
      if (clearOfRoads(s.x, y, r)) trees.push({ x: s.x, y, h, r });
    }
  }
  // A second, lower layer breaks up the gaps between exposed trunks.
  for (const side of [-1, 1])
    for (let i = 0; i < 74; i++) {
      const { x, y, radius } = west.section(
        390 + random() * (west.length - 390),
      );
      const h = 7 + random() * 10,
        r = h * 0.87;
      const north = y + side * (radius + r * 1.4 + 8 + random() * 54);
      if (clearOfRoads(x, north, r)) trees.push({ x, y: north, h, r });
    }
  // Stagger a few nearer crowns on the outer verge between the parking
  // areas and the original distant stands. Keep both driveway gaps open.
  for (const [x, y, h, r] of [
    [-456, 36, 20, 8],
    [-572, 33, 28, 11],
    [-592, 32, 19, 8],
    [-675, 47, 38, 13],
    [-694, 36, 24, 11],
    [-474, -91, 17, 6],
    [-638, -93, 23, 7],
    [-763, -117, 31, 13],
  ])
    if (clearOfRoads(x, y, r)) trees.push({ x, y, h, r });
  // A skyline beyond the last section, outside the entire road strip.
  for (let i = 0; i < 86; i++) {
    const h = i % 2 ? 12 + random() * 19 : 39 + random() * 38;
    trees.push({
      x: -1930 - random() * 94,
      y: -285 + random() * 360,
      h,
      r: h * (0.24 + random() * 0.28),
    });
  }
  return trees;
}

// Street-only layers behind the two northbound corners. The nearby
// groups stay on shared turf. The stands beyond the drawing avoid the
// approaches, the bridge banks and the recorded building envelopes.
const planted = corridors.filter(
  (r) => r.id.endsWith("-nb") || r.id === "east",
);
function eastGroves() {
  const trees: Tree[] = [
    { x: 214, y: 124, h: 25, r: 10 },
    { x: 302, y: 146, h: 34, r: 13 },
    { x: 332, y: 131, h: 21, r: 9 },
    { x: 411, y: 151, h: 42, r: 13 },
    { x: 480, y: 108, h: 25, r: 10 },
    { x: 502, y: 118, h: 22, r: 9 },
    { x: 361, y: -83, h: 21, r: 9 },
    { x: 388, y: -123, h: 29, r: 11 },
    { x: 402, y: -143, h: 19, r: 9 },
    { x: 464, y: -84, h: 32, r: 11 },
    { x: 515, y: -63, h: 24, r: 8 },
  ];
  const random = randomSequence(973);
  for (const road of planted) {
    const start = road.horizontal ? 410 : 290;
    for (let i = 0; i < 86; i++) {
      const { x, y, radius } = road.section(
        start + random() * (road.length - start),
      );
      const h = i % 3 === 0 ? 8 + random() * 13 : 24 + random() * 45;
      const r = h * (0.25 + random() * 0.28);
      const offset =
        (i % 2 ? 1 : -1) * (radius + 20 + r * 1.4 + random() * 101);
      const east = road.horizontal ? x : x + offset;
      const north = road.horizontal ? y + offset : y;
      if (clearOfRoads(east, north, r + 10))
        trees.push({ x: east, y: north, r, h });
    }
  }
  return trees;
}

export function foliage(map: T.Texture, fallback: T.Group, street: T.Group) {
  const random = randomSequence(99);
  const leaves = new T.MeshLambertMaterial({
    map,
    vertexColors: true,
    side: T.DoubleSide,
    alphaTest: 0.21,
    alphaToCoverage: true,
  });
  leaves.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <map_fragment>",
        `
        #include <map_fragment>
        // Transparent texels contribute black to the smaller mip levels.
        diffuseColor.rgb /= max(.36, diffuseColor.a);
      `,
      )
      .replace(
        "#include <normal_fragment_begin>",
        `
        #include <normal_fragment_begin>
        normal *= faceDirection;
      `,
      )
      .replace(
        "#include <fog_fragment>",
        T.ShaderChunk.fog_fragment.replace("fogFar,", "fogFar * 1.36,"),
      );
  };
  const bark = new T.MeshLambertMaterial({ color: 0x57493c });
  bark.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <fog_fragment>",
      T.ShaderChunk.fog_fragment.replace("fogFar,", "fogFar * 1.36,"),
    );
  };
  const measured = new T.Group();
  fallback.visible = false;
  fallback.parent!.add(measured);
  // Keep the fallback horizon outside the new stands, clearing the
  // foreground along the northbound frontage and Spring Cypress.
  const horizon = street.getObjectByName(
    "illustrative/trees/horizon",
  ) as T.InstancedMesh;
  const matrix = new T.Matrix4(),
    color = new T.Color();
  let count = 0;
  for (let i = 0; i < horizon.count; i++) {
    horizon.getMatrixAt(i, matrix);
    const { x, z } = new T.Vector3().setFromMatrixPosition(matrix);
    if (x < -180 && Math.abs(z) < 108) continue;
    if (planted.some((r) => r.clearance(x / ft, -z / ft) < 290)) continue;
    horizon.getColorAt(i, color);
    horizon.setColorAt(count, color);
    horizon.setMatrixAt(count++, matrix);
  }
  horizon.count = count;
  horizon.instanceColor!.needsUpdate =
    horizon.instanceMatrix.needsUpdate = true;
  const beds = shrubs();
  const west = [...westGroves(), ...beds.filter((t) => t.x < 0)];
  const east = [...eastGroves(), ...beds.filter((t) => t.x > 0)];
  const distantForms = [form(false, true), form(true, true)];
  // Keep opposite stands in separate batches for frustum culling.
  for (const [prefix, group] of [
    ["shared/trees/", survey.trees],
    ["illustrative/trees/west/", west],
    ["illustrative/trees/east/", east],
  ] as const)
    for (const pine of [false, true]) {
      const distant = group !== survey.trees;
      const trees = group.filter((t) => t.h / t.r > 2.85 === pine);
      const { crown, trunkMesh } = distant
        ? distantForms[Number(pine)]
        : form(pine, false);
      const crowns = new T.InstancedMesh(crown, leaves, trees.length);
      const trunks = new T.InstancedMesh(trunkMesh, bark, trees.length);
      const kind = pine ? "pine" : "broadleaf";
      crowns.name = prefix + "crowns/" + kind;
      trunks.name = prefix + "wood/" + kind;
      const obj = new T.Object3D();
      for (const [i, { x, y, r, h }] of trees.entries()) {
        obj.position.set(
          x * ft,
          distant && h < 18 ? -h * 0.23 * ft : 0,
          -y * ft,
        );
        obj.scale.set(r * ft, h * ft, r * ft);
        obj.rotation.y = random() * Math.PI * 2;
        obj.updateMatrix();
        crowns.setMatrixAt(i, obj.matrix);
        trunks.setMatrixAt(i, obj.matrix);
        const tint = pine
          ? new T.Color(0.59, 0.98, 0.77)
          : new T.Color(0.67, 0.65, 0.55);
        crowns.setColorAt(i, tint.multiplyScalar(0.76 + random() * 0.62));
      }
      (distant ? street : measured).add(crowns, trunks);
    }
  return [...survey.trees, ...west, ...east];
}
