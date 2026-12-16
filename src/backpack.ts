import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

// The original pocket has square edges within arm's reach of Crosswalk.
// Keep the fabric maps and pad the bag and harness in chest-local metres.
export function backpack(body: T.Group) {
  const chest = body.getObjectByName("Chest")!;
  const bag = new T.Group();
  bag.position.set(0, -0.01, -0.174);
  chest.add(bag);
  let fabric!: T.MeshStandardMaterial;
  body.traverse((o) => {
    if (o instanceof T.SkinnedMesh && o.material.name === "Backpack_Orange") {
      o.visible = false;
      fabric = o.material;
    }
  });
  function panel(
    w: number,
    h: number,
    d: number,
    r: number,
    x: number,
    y: number,
    z: number,
  ) {
    return new RoundedBoxGeometry(w, h, d, 3, r).translate(x, y, z);
  }
  function piping(radius: number, points: number[][]) {
    const path = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)));
    return new T.TubeGeometry(path, 36, radius, 8).toNonIndexed();
  }
  function add(material: T.Material, parts: T.BufferGeometry[]) {
    const mesh = new T.Mesh(mergeGeometries(parts), material);
    mesh.receiveShadow = true;
    bag.add(mesh);
    for (const part of parts) part.dispose();
  }
  add(fabric, [
    panel(0.314, 0.441, 0.184, 0.081, 0, 0, 0),
    panel(0.254, 0.163, 0.078, 0.037, 0, -0.084, -0.093),
  ]);
  const webbing = [
    panel(0.308, 0.102, 0.177, 0.048, 0, -0.174, 0),
    panel(0.221, 0.009, 0.009, 0.004, 0, -0.05, -0.13),
    panel(0.012, 0.04, 0.007, 0.003, 0.068, -0.068, -0.136),
    piping(0.009, [
      [-0.05, 0.2, 0.026],
      [-0.036, 0.244, 0.026],
      [0.036, 0.244, 0.026],
      [0.05, 0.2, 0.026],
    ]),
    piping(0.004, [
      [-0.156, -0.16, 0],
      [-0.156, 0.128, 0],
      [-0.134, 0.198, 0],
      [-0.078, 0.22, 0],
      [0.078, 0.22, 0],
      [0.134, 0.198, 0],
      [0.156, 0.128, 0],
      [0.156, -0.16, 0],
    ]),
  ];
  for (const side of [-1, 1]) {
    const strap = piping(0.013, [
      [0, 0.096, 0.063],
      [0, 0.205, 0.102],
      [0, 0.22, 0.193],
      [0, 0.164, 0.274],
      [0, 0.025, 0.287],
    ]);
    webbing.push(strap.scale(1.85, 1, 1).translate(side * 0.116, 0, 0));
  }
  add(
    new T.MeshStandardMaterial({ color: 0x252a33, roughness: 0.85 }),
    webbing,
  );
  add(new T.MeshStandardMaterial({ color: 0xbcb6a1 }), [
    panel(0.048, 0.024, 0.004, 0.002, 0, 0.092, -0.093),
  ]);
}
