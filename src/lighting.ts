import * as T from "three";
import profile from "../data/bridge.json";
import south from "../data/southbound.json";
import { point, type Condition, type loadSite } from "./site";

// A blurred horizon profile for galvanized parts only. Evaluating it from
// reflection elevation avoids filtering a whole environment cube at startup.
export function reflections(steel: T.MeshStandardMaterial) {
  const strength = { value: 1 };
  steel.onBeforeCompile = (shader) => {
    shader.uniforms.horizonStrength = strength;
    shader.fragmentShader =
      "uniform float horizonStrength;\n" +
      shader.fragmentShader.replace(
        "#include <opaque_fragment>",
        `
        vec3 ray = reflect(-geometryViewDir, normal);
        float elevation = transformDirectionByInverseViewMatrix(ray, viewMatrix).y;
        vec3 ground = mix(vec3(.24,.215,.19),vec3(.09,.11,.10),smoothstep(-.6,-.12,elevation));
        vec3 sky = mix(vec3(.95,.98,1.),vec3(.32,.55,.88),smoothstep(.15,1.,elevation));
        vec3 horizon = mix(ground,sky,smoothstep(-.16,.24,elevation));
        outgoingLight += horizonStrength * horizon * material.specularColorBlended;
        if (horizonStrength < .5) outgoingLight /= 1.0 + outgoingLight * 1.18;
        #include <opaque_fragment>
      `,
      );
  };
  return strength;
}

// Small soft footprints sit on the actual pavement or raised island at each
// anchor. Keep these viewer-only decals outside the sight-line occluders.
export function contacts(site: Awaited<ReturnType<typeof loadSite>>) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext("2d")!;
  const shade = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  shade.addColorStop(0, "#131920c0");
  shade.addColorStop(0.38, "#13192088");
  shade.addColorStop(0.7, "#13192024");
  shade.addColorStop(1, "#13192000");
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, 64, 64);
  const material = new T.MeshBasicMaterial({
    map: new T.CanvasTexture(canvas),
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const plane = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const down = new T.Raycaster(undefined, new T.Vector3(0, -1, 0));
  const grass = site.base.getObjectByName("shared/grass")!;
  function batch(
    mode: Condition,
    bases: { pos: T.Vector3; widthFt: number }[],
  ) {
    const surface = [grass, site[mode].getObjectByName(mode + "/curb")!];
    const mesh = new T.InstancedMesh(plane, material, bases.length);
    for (const [i, { pos, widthFt }] of bases.entries()) {
      down.ray.origin.copy(pos).y = 1;
      pos.y = (down.intersectObjects(surface)[0]?.point.y ?? 0) + 0.002;
      const size = widthFt * 0.3048 * 2.5;
      mesh.setMatrixAt(
        i,
        new T.Matrix4().makeScale(size, 1, size).setPosition(pos),
      );
    }
    return mesh;
  }
  const foundations = [];
  for (const mode of ["existing", "proposed"] as const) {
    const bases = site.pins
      .filter((p) => p.mode === mode)
      .map(({ pole }) => ({
        pos: point(pole.xy, 0),
        widthFt: south.foundationDiameterIn / 12,
      }));
    site.hardware[mode].traverse((obj) => {
      if (obj.name.startsWith(mode + "/pedestal/"))
        bases.push({
          pos: obj.getWorldPosition(new T.Vector3()),
          widthFt: 1.8,
        });
    });
    const mesh = batch(mode, bases);
    mesh.name = mode + "/shading/bases";
    foundations.push(mesh);
    site[mode].add(mesh);
  }
  const columns = Object.values(profile.bentsFt).flatMap(({ columns }) =>
    columns.map((xy) => ({ pos: point(xy, 0), widthFt: 4 })),
  );
  const feet = batch("proposed", columns);
  feet.name = "shared/shading/columns";
  site.base.add(feet);
  // Exclude these flat decals from equipment occlusion checks.
  feet.raycast = () => {};
  return { feet, foundations };
}

// Aim each lamp down and slightly into its junction. The plan anchors define
// the fixtures, while the spread and direction of the light are illustrative.
export function streetlights(site: Awaited<ReturnType<typeof loadSite>>) {
  const glazing = new T.MeshBasicMaterial({ color: 0xffedbf });
  const lens = new T.SphereGeometry(0.14, 16, 8).scale(1, 0.34, 1.6);
  const lamps = site.pins.map(({ mode, pole }) => {
    const origin = site[mode]
      .getObjectByName(mode + "/lamp/" + pole.id)!
      .getWorldPosition(new T.Vector3());
    const light = new T.SpotLight(0xffdeac, 48, 25, Math.PI * 0.35, 0.77, 1.35);
    light.position.copy(origin);
    light.position.y -= 0.1;
    const center = new T.Vector3();
    const peers = site.pins.filter((p) => p.pole.sheet === pole.sheet);
    for (const p of peers) center.add(point(p.pole.xy, 0));
    center.divideScalar(peers.length);
    const base = point(pole.xy, 0);
    const aim = center.sub(origin).setY(0).setLength(4.5);
    light.target.position.copy(origin).add(aim).setY(0);
    const bulb = new T.Mesh(lens, glazing);
    bulb.rotation.y = Math.atan2(origin.x - base.x, origin.z - base.z);
    bulb.position.y = 0.084;
    light.add(bulb);
    light.visible = false;
    site.hardware[mode].add(light, light.target);
    return light;
  });
  const signs = new Map<T.MeshStandardMaterial, number>();
  for (const group of [site.base, ...Object.values(site.hardware)])
    group.traverse((obj) => {
      if (
        obj instanceof T.Mesh &&
        obj.material instanceof T.MeshStandardMaterial &&
        obj.material.emissiveMap
      )
        signs.set(obj.material, obj.material.emissiveIntensity);
    });
  return (on: boolean) => {
    for (const lamp of lamps) lamp.visible = on;
    for (const [sign, day] of signs)
      sign.emissiveIntensity = day * (on ? 1.75 : 1);
  };
}
