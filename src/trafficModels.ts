import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

export function trafficModels() {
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
  }

  const glass = new T.MeshStandardMaterial({
    color: 0x294255,
    metalness: 0.32,
    roughness: 0.2,
  });
  const rubber = new T.MeshStandardMaterial({ color: 0x1b2027 });
  const alloy = new T.MeshStandardMaterial({
    color: 0xb1bac2,
    metalness: 0.35,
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
      metalness: 0.21,
      roughness: 0.34,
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
    part(metal, width, belt - 0.28, length, 0, (belt + 0.28) / 2, 0, 0.14);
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
    part(rubber, 0.81, 0.24, 0.06, 0, belt - 0.27, -length / 2);
    part(alloy, 0.75, 0.036, 0.07, 0, belt - 0.24, -length / 2);
    for (const side of [-1, 1]) {
      const edge = (side * width) / 2;
      part(
        metal,
        0.1,
        top - belt,
        0.1,
        edge * 0.865,
        (top + belt) / 2,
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
      part(rubber, 0.026, 0.053, length * 0.56, edge, 0.395, 0);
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
      part(headlight, 0.39, 0.13, 0.085, edge * 0.71, belt - 0.2, -length / 2);
      part(tail, 0.34, 0.16, 0.085, edge * 0.74, belt - 0.2, length / 2);
      for (const end of [-1, 1]) {
        const r = sedan ? 0.317 : 0.372;
        const z = length * 0.315 * end;
        for (let i = 0; i < 6; i++) {
          const a = (i * Math.PI) / 3;
          add(
            rubber,
            new T.CylinderGeometry(0.034, 0.034, 0.009, 8).rotateZ(Math.PI / 2),
            edge * 0.92 + side * 0.123,
            r + 0.128 * Math.cos(a),
            z + 0.128 * Math.sin(a),
          );
        }
        add(
          rubber,
          new T.CylinderGeometry(r, r, 0.235, 20).rotateZ(Math.PI / 2),
          edge * 0.919,
          r,
          z,
        );
        add(
          alloy,
          new T.CylinderGeometry(0.195, 0.195, 0.242, 14).rotateZ(Math.PI / 2),
          edge * 0.92,
          r,
          z,
        );
      }
    }
    for (const [material, parts] of batches) {
      const mesh = new T.Mesh(mergeGeometries(parts), material);
      if (material === tail) mesh.name = "illustrative/taillights";
      mesh.receiveShadow = true;
      model.add(mesh);
      for (const part of parts) part.dispose();
    }
    patch(model, width * 1.92, length * 1.55);
    patch(model, 4.6, 9, -length / 2 - 3.3, beam);
    return model;
  }
  const fleet = [
    build("sedan", "#3977a7"),
    build("pickup", "#e2e5e7"),
    build("suv", "#b84331"),
  ];
  function vehicle(index: number) {
    const body = new T.Group();
    const model = fleet[index % fleet.length].clone();
    body.add(model);
    const rear = model.getObjectByName("illustrative/taillights") as T.Mesh;
    return {
      body,
      braking(on: boolean) {
        rear.material = on ? brake : tail;
      },
    };
  }

  function walker(index: number) {
    const body = new T.Group();
    patch(body, 0.95, 0.7);
    const figure = new T.Group();
    body.add(figure);
    const skin = new T.MeshStandardMaterial({
      color: index ? 0x985d39 : 0xc38761,
    });
    const coat = new T.MeshStandardMaterial({
      color: index ? 0x359797 : 0xee962f,
    });
    const pants = new T.MeshStandardMaterial({ color: 0x273548 });
    function segment(
      parent: T.Object3D,
      material: T.Material,
      radius: number,
      length: number,
      x: number,
      y: number,
    ) {
      const part = new T.Mesh(
        new T.CapsuleGeometry(radius, length - 2 * radius, 4, 10).translate(
          0,
          -length / 2,
          0,
        ),
        material,
      );
      part.position.set(x, y, 0);
      parent.add(part);
      return part;
    }
    segment(figure, skin, 0.117, 0.292, 0, 1.746);
    const hair = segment(figure, rubber, 0.122, 0.254, 0, 1.768);
    hair.position.z = -0.023;
    hair.scale.y = 0.87;
    const pack = new T.Mesh(
      new RoundedBoxGeometry(0.294, 0.414, 0.152, 2, 0.065),
      pants,
    );
    pack.position.set(0, 1.197, -0.148);
    figure.add(pack);
    const pocket = new T.Mesh(
      new RoundedBoxGeometry(0.224, 0.149, 0.05, 1, 0.019),
      rubber,
    );
    pocket.position.set(0, -0.089, -0.081);
    pack.add(pocket);
    segment(figure, coat, 0.197, 0.65, 0, 1.5).scale.z = 0.72;
    const sides = [-1, 1].map((side) => {
      const thigh = segment(figure, pants, 0.091, 0.497, side * 0.096, 0.899);
      const shin = segment(thigh, pants, 0.073, 0.456, 0, -0.411);
      const shoe = new T.Mesh(
        new RoundedBoxGeometry(0.143, 0.113, 0.267, 1, 0.04),
        rubber,
      );
      shoe.position.set(0, -0.407, 0.047);
      shin.add(shoe);
      const arm = segment(figure, coat, 0.069, 0.381, side * 0.204, 1.403);
      const forearm = segment(arm, skin, 0.055, 0.329, 0, -0.32);
      return (phase: number, weight: number) => {
        const swing = Math.sin(phase) * side;
        const bend = Math.max(0, Math.cos(phase) * side);
        thigh.rotation.x = -weight * (0.38 * swing + 0.28 * bend);
        shin.rotation.x = weight * (0.08 + 0.76 * bend);
        shoe.rotation.x = -thigh.rotation.x - shin.rotation.x * 0.72;
        arm.rotation.x = weight * 0.37 * swing;
        forearm.rotation.x = -0.17 - weight * 0.29;
      };
    });
    return {
      body,
      stride(distance: number, weight: number) {
        const phase = (2 * Math.PI * distance) / 1.22;
        figure.position.y = weight * (0.019 * Math.cos(2 * phase) - 0.012);
        figure.rotation.y = 0.059 * weight * Math.sin(phase);
        sides.forEach((move) => move(phase, weight));
      },
    };
  }
  return {
    vehicle,
    walker,
    night(on: boolean) {
      beam.opacity = on ? 0.16 : 0;
    },
  };
}
