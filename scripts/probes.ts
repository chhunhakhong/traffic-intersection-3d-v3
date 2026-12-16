export { saveScreenshot } from "../src/screenshot";
// Local daylight experiment only. Loaded from Playwright after the first
// complete frame, never from the viewer or inside the render loop.
import * as T from "three";
import { LightProbeGridWebGL } from "three/addons/lighting/LightProbeGridWebGL.js";
import profile from "../data/bridge.json";

type Frame = {
  renderer: T.WebGLRenderer;
  scene: T.Scene;
  camera: T.PerspectiveCamera;
};
type Standard = T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>;
const bridge = "shared/bridge/";
const structure = ["beam", "shadow", "column", "fascia"];
const skyOf = (scene: T.Scene) =>
  scene.children.find(
    (o) => o instanceof T.Mesh && o.material.uniforms?.sunDir,
  ) as T.Mesh<T.SphereGeometry, T.ShaderMaterial>;

// C to N, with overscan into the adjacent spans and both approaches.
// Probe centres are 0.925, 2.775 and 4.625 m above the pavement, below the caps.
function volume() {
  const grid = new LightProbeGridWebGL(82, 5.55, 30, 39, 3, 14);
  grid.position.set(-5.35, 2.775, -9.8);
  grid.updateBoundingBox();
  return grid;
}

function captureScene(scene: T.Scene, grid: LightProbeGridWebGL) {
  const capture = new T.Scene();
  const sky = skyOf(scene);
  const material = sky.material.clone();
  // Keep the broad sky glow. Only reflected sunlight belongs in the grid.
  const disk = "+10.*smoothstep(.99991,.99998,facing)";
  if (!material.fragmentShader.includes(disk))
    throw Error("Check daylight sky shader");
  material.fragmentShader = material.fragmentShader.replace(disk, "");
  const dome = new T.Mesh(sky.geometry, material);
  dome.onBeforeRender = (_, __, camera) =>
    dome.matrixWorld.makeTranslation(camera.position);
  const sun = (
    scene.children.find(
      (o) => o instanceof T.DirectionalLight,
    ) as T.DirectionalLight
  ).clone();
  sun.target.position.set(0, 0, 0);
  sun.position.copy(sky.material.uniforms.sunDir.value).multiplyScalar(190);
  const diffuse = (level: number) =>
    new T.MeshLambertMaterial({
      color: new T.Color().setScalar(level),
      side: T.DoubleSide,
      flatShading: true,
    });
  // Use the fixed geometry and the same neutral reflectances as the column
  // reference. No equipment, paint, actors, old vertex shading or baked fill.
  const road = new T.Mesh(
    new T.PlaneGeometry(300, 300).rotateX(-Math.PI / 2),
    diffuse(0.21),
  );
  road.receiveShadow = true;
  capture.add(grid, dome, sun, sun.target, road);
  for (const part of [...structure, "deck", "bank"]) {
    const source = scene.getObjectByName(bridge + part) as Standard;
    const mesh = new T.Mesh(
      source.geometry,
      diffuse(part === "bank" ? 0.2 : part === "column" ? 0.64 : 0.43),
    );
    mesh.applyMatrix4(source.matrixWorld);
    mesh.receiveShadow = mesh.castShadow = true;
    capture.add(mesh);
  }
  return capture;
}

// Read all padded slices with one synchronous 2D readback per pass. This
// uses the public grid texture and keeps private render targets untouched.
function flatten(renderer: T.WebGLRenderer, grid: LightProbeGridWebGL) {
  const texture = grid.texture!;
  const { width, height, depth } = texture.image;
  if (depth !== 7 * (grid.resolution.z + 2))
    throw Error("Check Three.js probe atlas packing");
  const target = new T.WebGLRenderTarget(width, height * depth, {
    type: T.FloatType,
    depthBuffer: false,
  });
  const material = new T.ShaderMaterial({
    uniforms: { atlas: { value: texture } },
    vertexShader: "void main(){gl_Position=vec4(position.xy,0.,1.);}",
    fragmentShader: `
      uniform highp sampler3D atlas;
      void main(){
        ivec2 p=ivec2(gl_FragCoord.xy);
        int h=textureSize(atlas,0).y;
        gl_FragColor=texelFetch(atlas,ivec3(p.x,p.y%h,p.y/h),0);
      }`,
  });
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2), material);
  const data = new Float32Array(width * height * depth * 4);
  renderer.setRenderTarget(target);
  renderer.render(quad, new T.OrthographicCamera());
  renderer.readRenderTargetPixels(target, 0, 0, width, height * depth, data);
  renderer.setRenderTarget(null);
  quad.geometry.dispose();
  material.dispose();
  target.dispose();
  if (!data.every(Number.isFinite) || !data.some((value) => value > 0))
    throw Error("Invalid SH readback");
  return data;
}

// Sample the actual four faces of each shaft at the edges of this bay.
// This second grid is a list of capture points only. The volume in the
// capture scene supplies the incident light from the previous passes.
function faces(renderer: T.WebGLRenderer, capture: T.Scene, columns: Standard) {
  const bents = Object.values(profile.bentsFt);
  const first =
    4 *
    bents
      .slice(0, bents.indexOf(profile.bentsFt.C))
      .reduce((n, b) => n + b.columns.length, 0);
  const count =
    4 * (profile.bentsFt.C.columns.length + profile.bentsFt.N.columns.length);
  const width = 6,
    height = 24,
    samples = width * height;
  if (renderer.capabilities.maxTextureSize < samples * count)
    throw Error("Sample batch exceeds GPU texture height");
  const positions = columns.geometry.attributes.position;
  const charts = Array.from({ length: count }, (_, i) => {
    const offset = (i + first) * 24;
    const at = (k: number) =>
      new T.Vector3()
        .fromBufferAttribute(positions, offset + k)
        .applyMatrix4(columns.matrixWorld);
    const uv = columns.geometry.attributes.uv2;
    if (
      Math.abs(uv.getX(offset) * 240 - (((i + first) % 20) * 12 + 3)) > 0.001 ||
      Math.abs(
        uv.getY(offset) * 240 - (Math.floor((i + first) / 20) * 30 + 3),
      ) > 0.001
    )
      throw Error("Shaft chart no longer matches the viewer UVs");
    const origin = at(0);
    const u = at(1).sub(origin),
      v = at(23).sub(origin);
    const normal = u.clone().cross(v).normalize();
    origin.addScaledVector(normal, 0.035);
    return { origin, u, v, normal };
  });
  const points = new LightProbeGridWebGL(1, 1, 1, count, samples, 1);
  points.getProbePosition = (i, k, _, target) => {
    const { origin, u, v } = charts[i];
    return target
      .copy(origin)
      .addScaledVector(u, ((k % width) + 0.5) / width)
      .addScaledVector(v, (Math.floor(k / width) + 0.5) / height);
  };
  points.bake(renderer, capture, { cubemapSize: 16, near: 0.015, far: 1000 });
  const data = flatten(renderer, points);
  points.dispose();
  const sh = new T.SphericalHarmonics3();
  const light = new T.Vector3();
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 240;
  const ctx = canvas.getContext("2d")!;
  const image = ctx.createImageData(240, 240);
  // One real slice between two pads per SH block. Project to the surface
  // normal and reuse the existing UV layout at 1.5x resolution. Extend all
  // four edges independently so adjacent faces never share a filter tap.
  for (let i = 0; i < count; i++) {
    const x = ((first + i) % 20) * 12 + 3,
      y = Math.floor((first + i) / 20) * 30 + 3;
    for (let v = -3; v < height + 3; v++)
      for (let u = -3; u < width + 3; u++) {
        const k =
          T.MathUtils.clamp(v, 0, height - 1) * width +
          T.MathUtils.clamp(u, 0, width - 1);
        for (let c = 0; c < 27; c++) {
          const layer = Math.floor(c / 4) * 3 + 1;
          sh.coefficients[Math.floor(c / 3)].setComponent(
            c % 3,
            data[((layer * samples + k) * count + i) * 4 + (c % 4)],
          );
        }
        sh.getIrradianceAt(charts[i].normal, light);
        const idx = ((y + v) * 240 + x + u) * 4;
        for (let c = 0; c < 3; c++)
          image.data[idx + c] =
            255 * Math.sqrt(Math.max(0, light.getComponent(c)) / Math.PI);
        image.data[idx + 3] = 255;
      }
  }
  ctx.putImageData(image, 0, 0);
  return canvas.toDataURL().split(",")[1];
}

export async function bake(
  { scene, renderer }: Frame,
  save: (name: string, bytes: string) => Promise<void>,
) {
  if (
    !renderer.extensions.has("EXT_color_buffer_float") ||
    !renderer.extensions.has("OES_texture_float_linear")
  )
    throw Error("Float render targets and filtering required for baking");
  const grid = volume();
  // A cell inside a closed shaft records darkness and interpolates a
  // false dark patch onto the surrounding roadway. Check in plan metres.
  const point = new T.Vector3();
  const centres = Object.values(profile.bentsFt).flatMap((b) => b.columns);
  for (let x = 0; x < grid.resolution.x; x++)
    for (let z = 0; z < grid.resolution.z; z++) {
      grid.getProbePosition(x, 0, z, point);
      if (
        centres.some(
          ([east, north]) =>
            Math.max(
              Math.abs(point.x - east * 0.3048),
              Math.abs(point.z + north * 0.3048),
            ) <
            1.5 * 0.3048 + 0.04,
        )
      )
        throw Error("Probe intersects a shaft. Reposition the volume.");
    }
  const capture = captureScene(scene, grid);
  const timings = [];
  for (let pass = 0; pass <= 2; pass++) {
    const start = performance.now();
    grid.bake(renderer, capture, {
      cubemapSize: 16,
      near: 0.04,
      far: 1000,
      pass,
    });
    const submitted = performance.now();
    const data = flatten(renderer, grid);
    const read = performance.now();
    const half = Uint16Array.from(data, T.DataUtils.toHalfFloat);
    const end = performance.now();
    timings.push({
      submitMs: submitted - start,
      readbackMs: read - submitted,
      packMs: end - read,
      bytes: half.byteLength,
    });
    let str = "";
    const bytes = new Uint8Array(half.buffer);
    for (let i = 0; i < bytes.length; i += 8192)
      str += String.fromCharCode(...bytes.subarray(i, i + 8192));
    await save("pass" + pass + ".bin", btoa(str));
  }
  const start = performance.now();
  const png = faces(
    renderer,
    capture,
    scene.getObjectByName(bridge + "column") as Standard,
  );
  const facesMs = performance.now() - start;
  await save("columns.png", png);
  grid.dispose();
  return { resolution: grid.resolution.toArray(), timings, facesMs };
}

// Use Three's own L2 evaluation and atlas addressing. Installing a grid as
// a scene light here would add its irradiance to every material's fill.
const chunk = T.ShaderChunk.lightprobes_pars_fragment;
const sample = chunk.slice(
  chunk.indexOf("vec3 getLightProbeGridIrradiance"),
  chunk.lastIndexOf("#endif"),
);

export async function trial(
  { scene, camera, renderer }: Frame,
  source: string,
) {
  const surface = await new T.TextureLoader().loadAsync(source);
  surface.flipY = false;
  surface.generateMipmaps = false;
  surface.minFilter = T.LinearFilter;
  if (surface.image.width !== 240 || surface.image.height !== 240)
    throw Error("Invalid shaft atlas");
  const grid = volume();
  const { x, y, z } = grid.resolution;
  const atlas = { value: null as T.Data3DTexture | null };
  const column = scene.getObjectByName(bridge + "column") as Standard;
  const accepted = column.material;
  if (!accepted.lightMap || !sample.startsWith("vec3"))
    throw Error("Missing reference or grid shader");
  // The baked material differs from its source only by these two switches
  // and the compile hook (which Three does not copy).
  const fallback = accepted.clone();
  fallback.lightMap = null;
  fallback.vertexColors = true;
  const enabled = { value: 0 },
    adjusted = { value: 0 };
  const patched = new Set<T.MeshStandardMaterial>();
  function install(root: T.Object3D, moving = false) {
    root.traverse((o) => {
      if (
        !(o instanceof T.Mesh) ||
        !(o.material instanceof T.MeshStandardMaterial)
      )
        return;
      const mat = o.material;
      const fixed = structure.some((part) => o.name === bridge + part);
      if (
        patched.has(mat) ||
        (!moving && !fixed && mat.roughnessMap?.channel !== 1)
      )
        return;
      patched.add(mat);
      const previous = mat.onBeforeCompile;
      const key = mat.customProgramCacheKey();
      mat.customProgramCacheKey = () =>
        key + "/bay/" + fixed + "/" + (mat === accepted);
      mat.onBeforeCompile = (shader, gl) => {
        previous.call(mat, shader, gl);
        Object.assign(shader.uniforms, {
          bayAtlas: atlas,
          bayEnabled: enabled,
          bayAdjusted: adjusted,
          baySurface: { value: surface },
          bayMin: { value: grid.boundingBox.min },
          bayMax: { value: grid.boundingBox.max },
          bayRes: { value: grid.resolution },
          bayStations: {
            value: new T.Vector2(
              profile.bentsFt.C.v,
              profile.bentsFt.N.v,
            ).multiplyScalar(0.3048),
          },
          bayNormal: {
            value: new T.Vector2(profile.normal[0], -profile.normal[1]),
          },
        });
        shader.fragmentShader =
          `
          uniform highp sampler3D bayAtlas;
          uniform vec3 bayMin,bayMax,bayRes;
          uniform vec2 bayStations,bayNormal;
          uniform float bayEnabled,bayAdjusted;
          uniform sampler2D baySurface;
          ` +
          shader.fragmentShader
            .replace(
              "#include <lights_pars_begin>",
              "#include <lights_pars_begin>\n" + sample,
            )
            .replace(
              "#include <lights_fragment_end>",
              `
          vec3 p=((vec4(geometryPosition,1.)-viewMatrix[3])*viewMatrix).xyz;
          float station=-p.z-.045*p.x;
          float side=min(station-bayStations.x,bayStations.y-station);
          float opening=${(profile.widthFt * 0.3048) / 2}-abs(dot(p.xz,bayNormal));
          // Feather across the adjacent bays and return to the original
          // light above the deck. All distances in this block are metres.
          float weight=bayEnabled*smoothstep(-3.,0.,side)*smoothstep(-9.,-3.,opening)*(1.-smoothstep(6.8,7.1,p.y));
          if(weight>0.){
            vec3 n=transformNormalByInverseViewMatrix(geometryNormal,viewMatrix);
            vec3 local=getLightProbeGridIrradiance(bayAtlas,bayMin,bayMax,bayRes,p,n);
            if(bayAdjusted>0.){
              // Compress the irradiance range at fixed exposure. Use one
              // curve for the road, markings and curbs to retain contrast.
              local=1.48*pow(max(local,vec3(.002)),vec3(.36));
              ${
                fixed
                  ? `
                float seat=1.-smoothstep(.55,1.65,abs(side));
                float belowSlab=1.-smoothstep(5.85,6.95,p.y);
                float contact=mix(.44,1.,belowSlab)*(1.-.45*seat*smoothstep(5.3,5.85,p.y));
                local*=contact*mix(.66,1.12,max(0.,-n.y));
                ${
                  mat === accepted
                    ? `
                if(bayAdjusted>1.){
                  vec3 texel=texture2D(baySurface,vLightMapUv).rgb;
                  local=.95*pow(PI*texel*texel,vec3(.72));
                  local*=mix(.56,1.,smoothstep(.1,.47,p.y));
                }else{
                  local*=.72*mix(.45,1.,smoothstep(0.,.4,p.y)*smoothstep(0.,.75,4.92-p.y));
                }`
                    : ""
                }
              `
                  : ""
              }
            }
            // Undo procedural vertex dimming only for the indirect term.
            ${fixed && mat.vertexColors ? "local/=max(vColor.rgb,vec3(.05));" : ""}
            irradiance=mix(irradiance,local,weight);
            iblIrradiance*=1.-weight;
          }
          #include <lights_fragment_end>`,
            );
      };
      mat.needsUpdate = true;
    });
  }
  const east = camera.clone();
  function render(view: string) {
    camera.copy(east);
    if (view === "opening" || view === "car") {
      camera.position.set(-6, 1.6, -6);
      camera.lookAt(-37, 4, -9);
    } else if (view === "bridge") {
      camera.position.set(-20, 1.7, 7);
      camera.lookAt(3, 3, 2);
    }
    skyOf(scene).position.copy(camera.position);
    renderer.render(scene, camera);
  }
  return {
    render,
    install,
    load(buffer: ArrayBuffer) {
      if (buffer.byteLength !== x * y * (z + 2) * 7 * 8)
        throw Error("Invalid bay atlas size");
      const texture = new T.Data3DTexture(
        new Uint16Array(buffer),
        x,
        y,
        (z + 2) * 7,
      );
      texture.type = T.HalfFloatType;
      texture.minFilter = texture.magFilter = T.LinearFilter;
      texture.needsUpdate = true;
      atlas.value?.dispose();
      atlas.value = texture;
      install(scene);
    },
    select(mode: string) {
      adjusted.value = mode === "hybrid" ? 2 : Number(mode === "adjusted");
      enabled.value = Number(mode.startsWith("pass") || adjusted.value > 0);
      column.material = mode === "fallback" ? fallback : accepted;
    },
  };
}
