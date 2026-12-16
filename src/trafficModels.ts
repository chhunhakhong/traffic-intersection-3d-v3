import { bodyShell } from "./coachwork";
import { pedestrian } from "./pedestrian";
import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

export function trafficModels(warm: (model: T.Group) => Promise<void>) {
  // Soft footprints move with the actors without invalidating the static sun map.
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext("2d")!;
  const falloff = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  falloff.addColorStop(0, "#fff");
  falloff.addColorStop(0.48, "#fffd");
  falloff.addColorStop(1, "#fff0");
  ctx.fillStyle = falloff;
  ctx.fillRect(0, 0, 64, 64);
  const map = new T.CanvasTexture(canvas);
  const shade = new T.MeshBasicMaterial({
    map,
    transparent: true,
    depthWrite: false,
    color: 0x101620,
    opacity: 0.73,
  });
  const beam = new T.MeshBasicMaterial({
    map,
    transparent: true,
    depthWrite: false,
    color: 0xffedbf,
    opacity: 0,
    blending: T.AdditiveBlending,
  });
  const plane = new T.PlaneGeometry().rotateX(-Math.PI / 2);
  function patch(
    parent: T.Group,
    w: number,
    l: number,
    z = 0,
    material = shade,
  ) {
    const mesh = new T.Mesh(plane, material);
    mesh.position.set(0, 0.018, z);
    mesh.scale.set(w, 1, l);
    parent.add(mesh);
    return mesh;
  }

  const glass = new T.MeshStandardMaterial({
    color: 0x263949,
    envMapIntensity: 2.4,
    metalness: 0.32,
    roughness: 0.2,
  });
  const rubber = new T.MeshStandardMaterial({
    color: 0x1b2027,
    side: T.DoubleSide,
  });
  const alloy = new T.MeshStandardMaterial({
    color: 0xb1bac2,
    metalness: 0.48,
    roughness: 0.32,
  });
  const headlight = new T.MeshBasicMaterial({ color: 0xfff7df });
  const tail = new T.MeshBasicMaterial({ color: 0x9b1a13 });
  const brake = new T.MeshBasicMaterial({ color: 0xff3726 });
  function build(kind: "sedan" | "pickup" | "suv", color: string) {
    // Metres, nose along local -Z. Merge the fixed trim once per body style.
    const model = new T.Group();
    model.name = "illustrative/body/" + kind;
    const truck = kind === "pickup",
      sedan = kind === "sedan";
    const width = sedan ? 1.81 : 1.94;
    const length = truck ? 5.42 : sedan ? 4.57 : 4.86;
    const top = sedan ? 1.45 : 1.81;
    const belt = sedan ? 0.95 : 1.13;
    const cabLength = truck ? 2.19 : sedan ? 2.77 : 3.32;
    const cabCenter = truck ? -0.31 : sedan ? 0.14 : 0.45;
    const metal = new T.MeshStandardMaterial({
      color,
      metalness: 0.3,
      roughness: 0.28,
      envMapIntensity: 1.85,
    });
    const batches = new Map<T.Material, T.BufferGeometry[]>();
    function add(
      material: T.Material,
      geometry: T.BufferGeometry,
      x: number,
      y: number,
      z: number,
    ) {
      const batch = batches.get(material) ?? [];
      geometry.translate(x, y, z);
      batch.push(geometry.index ? geometry.toNonIndexed() : geometry);
      batches.set(material, batch);
    }
    function part(
      material: T.Material,
      w: number,
      h: number,
      l: number,
      x: number,
      y: number,
      z: number,
      r = 0.035,
    ) {
      add(material, new RoundedBoxGeometry(w, h, l, 1, r), x, y, z);
    }
    const r = sedan ? 0.317 : 0.372;
    const shell = bodyShell(width, length, belt, r);
    for (const panel of shell.panels) add(metal, panel, 0, 0, 0);
    add(rubber, shell.wells, 0, 0, 0);
    // Close the inboard faces of the wells above and behind the tires.
    part(
      rubber,
      width - 0.49,
      belt - 0.455,
      length - 0.42,
      0,
      (belt + 0.085) / 2,
      0,
    );
    part(metal, width - 0.24, 0.16, 0.21, 0, 0.32, -length / 2 + 0.09);
    part(metal, width - 0.24, 0.16, 0.21, 0, 0.32, length / 2 - 0.09);
    const cab = new RoundedBoxGeometry(
      width - 0.15,
      top - belt + 0.11,
      cabLength,
      2,
      0.11,
    );
    const positions = cab.attributes.position;
    for (let i = 0; i < positions.count; i++) {
      const u = 0.5 + positions.getY(i) / (top - belt + 0.11);
      const z = positions.getZ(i);
      positions.setX(i, positions.getX(i) * (1 - 0.12 * u));
      positions.setZ(i, z + u * (z < 0 ? 0.5 : sedan ? -0.47 : -0.12));
    }
    // Smooth the curved glazing after tapering it. A shallow lateral
    // bow catches a different band of sky along the side windows.
    for (let i = 0; i < positions.count; i++) {
      positions.setX(
        i,
        positions.getX(i) * (1 - 0.045 * (positions.getZ(i) / cabLength) ** 2),
      );
    }
    cab.computeVertexNormals();
    add(glass, cab, 0, (top + belt) / 2 - 0.065, cabCenter);
    part(
      metal,
      width - 0.29,
      0.115,
      cabLength - (sedan ? 0.84 : 0.55),
      0,
      top - 0.04,
      cabCenter + (sedan ? 0 : 0.17),
      0.055,
    );
    if (truck) {
      part(rubber, width - 0.2, 0.06, 1.6, 0, belt, 1.76);
      part(metal, width, 0.19, 0.13, 0, belt, 2.63);
    }
    part(rubber, 0.91, truck ? 0.39 : 0.23, 0.06, 0, belt - 0.31, -length / 2);
    part(rubber, 0.98, 0.1, 0.04, 0, 0.41, -length / 2);
    part(alloy, 0.34, 0.155, 0.036, 0, 0.53, length / 2 + 0.02);
    part(alloy, 0.75, 0.036, 0.07, 0, belt - 0.24, -length / 2);
    for (const side of [-1, 1]) {
      const edge = (side * width) / 2;
      // Raked windscreen and rear posts follow the tapered glass.
      for (const end of [-1, 0, 1]) {
        const dz = end < 0 ? 0.49 : end === 0 ? 0 : sedan ? -0.45 : -0.12;
        const from = new T.Vector3(
          edge - side * 0.077,
          belt - 0.028,
          cabCenter + end * (cabLength / 2 - 0.086),
        );
        const to = new T.Vector3(edge * 0.81, top - 0.05, from.z + dz);
        const center = from.clone().lerp(to, 0.5);
        const post = new RoundedBoxGeometry(
          0.081,
          from.distanceTo(to) + 0.065,
          end === 1 ? 0.165 : 0.089,
          1,
          0.025,
        );
        post.applyQuaternion(
          new T.Quaternion().setFromUnitVectors(
            T.Object3D.DEFAULT_UP,
            to.sub(from).normalize(),
          ),
        );
        add(end === 0 ? rubber : metal, post, center.x, center.y, center.z);
      }
      part(
        rubber,
        0.038,
        0.032,
        cabLength - 0.06,
        edge - side * 0.075,
        belt + 0.009,
        cabCenter,
      );
      part(
        metal,
        0.19,
        0.125,
        0.21,
        edge,
        belt + 0.08,
        cabCenter - cabLength * 0.34,
      );
      part(rubber, 0.026, 0.053, length * 0.56, edge, 0.307, 0);
      for (const offset of [-0.05, 0.73]) {
        if (!truck || offset < 0)
          part(
            alloy,
            0.032,
            0.04,
            0.17,
            edge,
            belt - 0.145,
            cabCenter + offset,
          );
      }
      if (truck) part(metal, 0.13, 0.2, 1.78, edge * 0.92, belt, 1.75);
      part(
        headlight,
        0.33,
        0.107,
        0.085,
        edge * 0.682,
        belt - 0.237,
        -length / 2,
      );
      part(tail, 0.34, 0.14, 0.085, edge * 0.682, belt - 0.2, length / 2);
      for (const end of [-1, 1]) {
        const z = length * 0.315 * end;
        const axle = edge - side * 0.11;
        const tire = new T.LatheGeometry(
          [
            new T.Vector2(r * 0.52, -0.109),
            new T.Vector2(r * 0.88, -0.11),
            new T.Vector2(r, -0.08),
            new T.Vector2(r, 0.08),
            new T.Vector2(r * 0.88, 0.11),
            new T.Vector2(r * 0.52, 0.109),
          ],
          32,
        ).rotateZ(Math.PI / 2);
        add(rubber, tire, axle, r, z);
        add(
          rubber,
          new T.CylinderGeometry(0.206, 0.206, 0.208, 24).rotateZ(Math.PI / 2),
          axle,
          r,
          z,
        );
        add(
          alloy,
          new T.TorusGeometry(r * 0.58, 0.018, 6, 24).rotateY(Math.PI / 2),
          edge,
          r,
          z,
        );
        add(
          alloy,
          new T.CylinderGeometry(0.065, 0.065, 0.25, 12).rotateZ(Math.PI / 2),
          axle,
          r,
          z,
        );
        patch(model, 0.54, 0.72, z).position.x = axle;
      }
    }
    for (const [material, parts] of batches) {
      const mesh = new T.Mesh(mergeGeometries(parts), material);
      if (material === tail) mesh.name = "illustrative/taillights";
      mesh.receiveShadow = true;
      model.add(mesh);
      for (const part of parts) part.dispose();
    }
    // Both wheels on an axle share one rotating spoke mesh.
    const spokes = [];
    for (const side of [-1, 1])
      for (let i = 0; i < 4; i++) {
        spokes.push(
          new T.BoxGeometry(0.021, 0.044, r * 1.16)
            .rotateX((i * Math.PI) / 4)
            .translate((side * width) / 2, 0, 0),
        );
      }
    const hub = new T.Mesh(mergeGeometries(spokes), alloy);
    hub.name = "illustrative/wheel/front";
    hub.position.set(0, r, -length * 0.315);
    const back = hub.clone();
    back.name = "illustrative/wheel/rear";
    back.position.z *= -1;
    model.add(hub, back);
    patch(model, width * 1.7, length * 1.46);
    patch(model, width * 1.12, length * 1.12);
    patch(model, 4.6, 9, -length / 2 - 3.3, beam);
    return model;
  }
  const fleet = [
    build("sedan", "#3977a7"),
    build("pickup", "#e2e5e7"),
    build("suv", "#b84331"),
  ];
  // A single request per type. The two crossings have independent skeletons.
  // Keep the procedural body until the first fully posed frame is ready.
  type Detail = typeof import("./trafficDetail");
  const requests = new Map<string, Promise<T.Group | undefined>>();
  const slots: ((eye: T.Vector3) => void)[] = [];
  let disposed = false,
    night = false;
  const used = new Set<string>();
  function slot(
    id: string,
    parent: T.Group,
    original: T.Group,
    prepare: (module: Detail, source: T.Group) => T.Group,
  ) {
    if (import.meta.env.MODE === "procedural") return;
    let detail: T.Group | undefined;
    let requested = false;
    slots.push((eye) => {
      if (!parent.visible) return;
      const range = eye.distanceTo(parent.position);
      if (!requested && range < 68) {
        requested = true;
        void import("./trafficDetail")
          .then(async (module) => {
            if (!requests.has(id)) requests.set(id, module.loadActor(id));
            const source = await requests.get(id);
            if (!source || disposed) return;
            const model = prepare(module, source);
            model.visible = false;
            original.parent!.add(model);
            await warm(model);
            detail = model;
          })
          .catch((error) => {
            console.warn("Using procedural traffic for", id, error);
          });
      }
      original.visible = !detail || range > 54;
      if (detail) {
        detail.visible = !original.visible;
        if (detail.visible) used.add(detail.userData.title);
      }
    });
  }
  function vehicle(index: number) {
    const body = new T.Group();
    const model = fleet[index % fleet.length].clone();
    const category = new T.Group();
    category.name = model.name;
    model.name = "illustrative/procedural";
    body.add(category);
    category.add(model);
    const rear = model.getObjectByName("illustrative/taillights") as T.Mesh;
    const front = model.getObjectByName("illustrative/wheel/front")!;
    const back = model.getObjectByName("illustrative/wheel/rear")!;
    let detail: ReturnType<Detail["detailedCar"]> | undefined;
    const id = ["executive-sedan", "crew-cab-pickup", "luxury-suv"][
      index % fleet.length
    ];
    slot(id, body, model, (module, source) => {
      detail = module.detailedCar(source, (parent, w, l, z, light) =>
        patch(parent, w, l, z, light ? beam : shade),
      );
      return detail.body;
    });
    return {
      body,
      roll(distanceM: number, on: boolean) {
        front.rotation.x = back.rotation.x = -distanceM / front.position.y;
        rear.material = on ? brake : tail;
        detail?.roll(distanceM, on, night);
      },
    };
  }
  function walker(index: number) {
    const body = new T.Group();
    const base = pedestrian(index, shade);
    body.add(base.body);
    let detail: ReturnType<Detail["riggedWalker"]> | undefined;
    slot(
      index ? "woman-in-denim-jacket" : "man-with-backpack",
      body,
      base.body,
      (module, source) => {
        detail = module.riggedWalker(source, index, shade);
        return detail.body;
      },
    );
    return {
      body,
      stride(distance: number, length: number, weight: number) {
        base.stride(distance, length, weight);
        detail?.stride(distance, length, weight);
      },
    };
  }
  return {
    vehicle,
    walker,
    focus(eye: T.Vector3) {
      used.clear();
      for (const update of slots) update(eye);
    },
    credits: () => [...used],
    dispose() {
      disposed = true;
    },
    night(on: boolean) {
      night = on;
      beam.opacity = on ? 0.16 : 0;
    },
  };
}
