import { columnLighting } from "./bounce";
import * as T from "three";
import { roadFt } from "./finishes";
import survey from "../data/trees.json";
import profile from "../data/bridge.json";
import south from "../data/southbound.json";
import { point, type Condition, type loadSite } from "./site";

export type Lighting = "day" | "low" | "night";
type Site = Awaited<ReturnType<typeof loadSite>>;
const presets = {
  day: {
    direction: [120, 140, 62],
    color: 0xfff2da,
    sun: 3.6,
    fill: 1.32,
    sky: 0xc6deff,
    ground: 0xd5e0ec,
    exposure: 0.98,
  },
  low: {
    direction: [-128, 27, 38],
    color: 0xffb672,
    sun: 5.2,
    fill: 0.86,
    sky: 0xbdd8ff,
    ground: 0xe1bba0,
    exposure: 1.1,
  },
  night: {
    direction: [120, 140, 62],
    color: 0xbbccff,
    sun: 0.17,
    fill: 0.39,
    sky: 0x93b0ed,
    ground: 0xd7c9b9,
    exposure: 1,
  },
};

// Capture the same sky in linear light for polished surfaces. Below the
// horizon the probe sees a dark verge and a broad pavement reflector.
export function lighting(
  renderer: T.WebGLRenderer,
  scene: T.Scene,
  site: Site,
  draw: () => void,
) {
  const haze = new T.Fog(0xc4ceda, 135, 600);
  const sun = new T.DirectionalLight();
  const fill = new T.HemisphereLight();
  const sky = new T.Mesh(
    new T.SphereGeometry(650, 32, 24),
    new T.ShaderMaterial({
      uniforms: {
        night: { value: 0 },
        low: { value: 0 },
        sunDir: { value: new T.Vector3() },
      },
      side: T.BackSide,
      depthWrite: false,
      vertexShader: `varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
      fragmentShader: `
    uniform float night, low;
    uniform vec3 sunDir;
    varying vec3 dir;
    float hash(vec2 p){vec3 p3=fract(vec3(p.xyx)*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
    float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);}
    void main(){
      vec3 d=normalize(dir);
      float facing=max(0.,dot(d,sunDir));
      vec3 haze=mix(vec3(.77,.99,1.42),vec3(1.27,.82,.53),low);
      vec3 sky=mix(haze,vec3(.046,.209,.52),smoothstep(-.065,.367,d.y));
      vec2 p=d.xz*1.55/max(.02,d.y);
      float cloud=0.,wt=.5;
      for(int i=0;i<6;i++){cloud+=wt*noise(p);p=p*2.08+7.2;wt*=.53;}
      vec3 light=mix(vec3(1.,.94,.84),vec3(1.,.59,.31),low);
      vec3 white=mix(vec3(.67,.78,.94),1.8*light,smoothstep(.5,.88,cloud));
      sky=mix(sky,white,.87*smoothstep(.46,.77,cloud)*smoothstep(.02,.15,d.y));
      sky+=light*(.42*pow(facing,13.)+2.*pow(facing,140.)+10.*smoothstep(.99991,.99998,facing));
      vec3 ground=mix(vec3(.26,.235,.21),vec3(.055,.07,.066),smoothstep(-.55,-.08,d.y));
      sky=mix(ground,sky,smoothstep(-.08,.025,d.y));
      gl_FragColor=vec4(mix(sky,sky*vec3(.009,.015,.038)+vec3(.009,.005,.002)*(1.-smoothstep(0.,.17,d.y)),night),1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
    }),
  );
  scene.add(sky, fill, sun, sun.target);
  const shine = new Set<T.MeshStandardMaterial>();
  let map: T.WebGLCubeRenderTarget | undefined;
  // The demo is built on demand, often after the reflection probe is ready.
  function reflect(root: T.Object3D) {
    root.traverse((object) => {
      if (!(object instanceof T.Mesh)) return;
      const mat = object.material;
      if (mat instanceof T.MeshBasicMaterial) mat.toneMapped = false;
      if (
        mat instanceof T.MeshStandardMaterial &&
        mat.metalness > 0 &&
        mat.roughness < 0.5 &&
        !shine.has(mat)
      ) {
        shine.add(mat);
        mat.envMapIntensity =
          mat === site.steel ? 0.84 : mat.envMapIntensity * 0.4;
        if (map) mat.envMap = map.texture;
      }
    });
  }
  reflect(scene);
  // Reduce only the indirect fill below the deck. Derive distance to the
  // opening from the same site UVs on pavement and markings.
  const cover = { value: 0 };
  const daylight = { value: 0 };
  const ground = new Set<T.MeshStandardMaterial>();
  scene.traverse((obj) => {
    if (obj instanceof T.Mesh && obj.material.roughnessMap?.channel === 1)
      ground.add(obj.material);
  });
  const { west, south, width, height } = roadFt;
  const [nx, ny] = profile.normal;
  const [cx, cy] = profile.originFt;
  const transverse = new T.Vector3(
    width * nx,
    height * ny,
    (west - cx) * nx + (south - cy) * ny,
  );
  const skew = new T.Vector3(-0.045 * width, height, south - 0.045 * west);
  const [start, end] = profile.abutments.map(([v]) => v);
  for (const mat of ground) {
    const previous = mat.onBeforeCompile;
    const key = mat.customProgramCacheKey();
    mat.customProgramCacheKey = () => key + "/deck";
    mat.onBeforeCompile = (shader, gl) => {
      previous.call(mat, shader, gl);
      shader.uniforms.cover = cover;
      shader.uniforms.daylight = daylight;
      shader.uniforms.transverse = { value: transverse };
      shader.uniforms.skew = { value: skew };
      shader.fragmentShader =
        "uniform float cover, daylight; uniform vec3 transverse, skew;\n" +
        shader.fragmentShader.replace(
          "#include <lights_fragment_end>",
          `float q = dot(vec3(vRoughnessMapUv, 1.), transverse);
         float v = dot(vec3(vRoughnessMapUv, 1.), skew);
         float deckEdge = ${profile.widthFt / 2} - abs(q);
         float gap = min(deckEdge, min(v - (${start}), ${end} - v));
         float covered = smoothstep(-10., 47., gap);
         irradiance *= 1. - cover * covered;
         // Open curb faces pick up light from the sky and bright pavement.
         // Keep the contact gradient at their feet and taper under the deck.
         #ifdef USE_COLOR
           float vertical = 1. - abs(transformNormalByInverseViewMatrix(geometryNormal, viewMatrix).y);
           irradiance *= 1. + daylight * (1. - covered) * .8 * vertical;
         #endif
         #include <lights_fragment_end>`,
        );
    };
  }
  let frame = 0;
  const illuminate = streetlights(site);
  const columns = columnLighting(site.mainlanes, draw);
  const { paint } = site;
  const dry = { paint: paint.roughness, steel: site.steel.roughness };
  function set(preset: Lighting) {
    const night = preset === "night";
    const p = presets[preset];
    daylight.value = Number(preset === "day");
    renderer.toneMapping = night ? T.NoToneMapping : T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = p.exposure;
    haze.color.set(night ? 0x172541 : preset === "low" ? 0xe4c5ad : 0xc4ceda);
    fill.color.set(p.sky);
    fill.groundColor.set(p.ground);
    fill.intensity = p.fill;
    sun.color.set(p.color);
    sun.intensity = p.sun;
    const uniforms = sky.material.uniforms;
    uniforms.sunDir.value.fromArray(p.direction).normalize();
    uniforms.night.value = Number(night);
    uniforms.low.value = Number(preset === "low");
    site.aerial.material.color.setScalar(night ? 0.055 : 0.42);
    illuminate(night);
    paint.roughness = night ? 0.42 : dry.paint;
    site.steel.roughness = night ? 0.29 : dry.steel;
    cancelAnimationFrame(frame);
    if (!renderer.extensions.has("EXT_color_buffer_float")) return;
    function filterSky() {
      const probe = new T.Scene();
      probe.add(new T.Mesh(sky.geometry, sky.material));
      const generator = new T.PMREMGenerator(renderer);
      const previous = map;
      map = generator.fromScene(probe, 0, 0.1, 1000);
      generator.dispose();
      for (const mat of shine) {
        mat.envMap = map.texture;
        mat.needsUpdate = true;
      }
      previous?.dispose();
    }
    // Keep the reflection shader variant and switch both skies together.
    // Only defer the initial capture to allow the first frame through.
    if (map) filterSky();
    else
      frame = requestAnimationFrame(() => {
        frame = requestAnimationFrame(() => {
          filterSky();
          draw();
        });
      });
  }
  // Keep one static map per side of Compare. Viewpoint rotations and the
  // island walk stay inside the same light-space footprint.
  sun.castShadow = true;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  const maps = [sun.shadow, sun.shadow.clone()];
  const keys: string[] = [];
  function shadows(
    condition: Condition | "changes",
    street: boolean,
    photo: boolean,
  ) {
    const side = street ? (sun.target.position.x > 0 ? 1 : -1) : 0;
    const index = condition === "existing" ? 1 : 0;
    const shadow = (sun.shadow = maps[index]);
    const key = [
      condition,
      side,
      sky.material.uniforms.low.value,
      site.mainlanes.visible,
      photo,
    ].join("/");
    renderer.shadowMap.needsUpdate = keys[index] !== key;
    if (!renderer.shadowMap.needsUpdate) return;
    keys[index] = key;
    const span = street ? 67 : 102;
    Object.assign(shadow.camera, {
      left: -span,
      right: span,
      top: span,
      bottom: -span,
      near: 1,
      far: 360,
    });
    shadow.camera.updateProjectionMatrix();
    shadow.mapSize.set(2048, 2048);
    shadow.normalBias = street ? 0.011 : 0.014;
    // At grazing light the PCF taps span several centimetres of depth
    // on the fascia and signal backs. Offset by about one shadow texel.
    shadow.bias = street ? -0.000165 : -0.00025;
    // At 11 degrees the depth difference across a pavement tap triples.
    if (sky.material.uniforms.low.value) shadow.bias *= 3.6;
    shadow.radius = street ? 0.82 : 1;
  }
  function focus(x: number | undefined) {
    scene.fog = x === undefined ? null : haze;
    const uniforms = sky.material.uniforms;
    columns?.use(
      site.mainlanes.visible &&
        site.base.visible &&
        !uniforms.night.value &&
        !uniforms.low.value,
    );
    cover.value =
      site.mainlanes.visible && !sky.material.uniforms.night.value ? 0.48 : 0;
    sun.target.position.set(x === undefined ? 0 : x > 0 ? 31 : -31, 0, 0);
    sun.position
      .copy(sun.target.position)
      .addScaledVector(sky.material.uniforms.sunDir.value, 190);
  }
  return {
    sky,
    reflect,
    set,
    focus,
    shadows,
    dispose() {
      columns?.dispose();
      cancelAnimationFrame(frame);
      map?.dispose();
      for (const shadow of maps) shadow.dispose();
    },
  };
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
  const treeShade = new T.InstancedMesh(plane, material, survey.trees.length);
  treeShade.name = "illustrative/trees/shade";
  treeShade.renderOrder = 1;
  for (const [i, { x, y, r }] of survey.trees.entries()) {
    const pos = point([x, y], 1);
    down.ray.origin.copy(pos);
    const surface = down.intersectObject(grass)[0];
    const { west, south, width, height } = roadFt;
    const inside =
      x >= west && x <= west + width && y >= south && y <= south + height;
    pos.y = (surface?.point.y ?? (inside ? 0 : site.aerial.position.y)) + 0.004;
    const size = r * 0.3048 * 2.45;
    treeShade.setMatrixAt(
      i,
      new T.Matrix4().makeScale(size, 1, size).setPosition(pos),
    );
  }
  site.backdrop.add(treeShade);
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
  // A depth-tested halo keeps the bright core visible without blurring the
  // signal faces or needing another full-screen pass.
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext("2d")!;
  const falloff = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  falloff.addColorStop(0, "#fff9");
  falloff.addColorStop(0.21, "#fff3");
  falloff.addColorStop(0.58, "#ffffff0a");
  falloff.addColorStop(1, "#fff0");
  ctx.fillStyle = falloff;
  ctx.fillRect(0, 0, 64, 64);
  const glow = new T.SpriteMaterial({
    map: new T.CanvasTexture(canvas),
    color: 0xffdaa2,
    blending: T.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const lamps = site.pins.map(({ mode, pole }) => {
    const origin = site[mode]
      .getObjectByName(mode + "/lamp/" + pole.id)!
      .getWorldPosition(new T.Vector3());
    const light = new T.SpotLight(
      0xffdfb4,
      141,
      32,
      Math.PI * 0.34,
      0.69,
      1.72,
    );
    light.position.copy(origin);
    light.position.y -= 0.1;
    const center = new T.Vector3();
    const peers = site.pins.filter((p) => p.pole.sheet === pole.sheet);
    for (const p of peers) center.add(point(p.pole.xy, 0));
    center.divideScalar(peers.length);
    const base = point(pole.xy, 0);
    const aim = center.sub(origin).setY(0).setLength(5.8);
    light.target.position.copy(origin).add(aim).setY(0);
    const bulb = new T.Mesh(lens, glazing);
    bulb.rotation.y = Math.atan2(origin.x - base.x, origin.z - base.z);
    bulb.position.y = 0.084;
    const halo = new T.Sprite(glow);
    halo.scale.setScalar(2.2);
    halo.raycast = () => {};
    light.add(bulb, halo);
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
