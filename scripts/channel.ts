// Executed in the live viewer by channel.mjs. No second set of camera or sky constants.
import * as T from "three";
import { GLTFExporter } from "three/addons/exporters/GLTFExporter.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

type Frame = {
  renderer: T.WebGLRenderer;
  scene: T.Scene;
  camera: T.PerspectiveCamera;
};

// Bake instance tints into vertex colors for importers without _COLOR_0 support.
function expand(mesh: T.InstancedMesh) {
  const parts = [];
  for (let i = 0; i < mesh.count; i++) {
    const matrix = new T.Matrix4(),
      tint = new T.Color();
    mesh.getMatrixAt(i, matrix);
    mesh.getColorAt(i, tint);
    const g = mesh.geometry.clone().applyMatrix4(matrix);
    const count = g.attributes.position.count;
    const colors = new Float32Array(count * 3);
    for (let j = 0; j < count; j++) {
      const c = new T.Color();
      if (g.attributes.color) c.fromBufferAttribute(g.attributes.color, j);
      c.multiply(tint).toArray(colors, 3 * j);
    }
    g.setAttribute("color", new T.BufferAttribute(colors, 3));
    parts.push(g);
  }
  const merged = new T.Mesh(mergeGeometries(parts), mesh.material);
  merged.name = mesh.name;
  merged.applyMatrix4(mesh.matrix);
  mesh.parent!.add(merged);
  mesh.removeFromParent();
}

// Blender environment longitude is measured clockwise from east toward south.
// Encode sqrt(linear / 16) in PNG, retaining the bright area around the sun.
function environment(renderer: T.WebGLRenderer, sky: T.ShaderMaterial) {
  const material = sky.clone();
  material.vertexShader =
    "varying vec3 dir; void main(){dir=position;gl_Position=vec4(position,1.);}";
  material.fragmentShader = material.fragmentShader
    .replace(
      "vec3 d=normalize(dir);",
      `
      float a=dir.x*3.14159265, b=dir.y*1.57079633;
      vec3 d=vec3(cos(a)*cos(b),sin(b),sin(a)*cos(b));`,
    )
    .replace("#include <tonemapping_fragment>", "")
    .replace(
      "#include <colorspace_fragment>",
      "gl_FragColor.rgb=sqrt(gl_FragColor.rgb)*.25;",
    );
  material.side = T.DoubleSide;
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2), material);
  quad.frustumCulled = false;
  renderer.setSize(2048, 1024, false);
  renderer.render(quad, new T.OrthographicCamera());
  return renderer.domElement.toDataURL();
}

export async function capture(
  { scene, renderer, camera }: Frame,
  save: (chunk: string) => Promise<void>,
) {
  const canvas = renderer.domElement;
  const { x, y, width, height } = canvas.getBoundingClientRect();
  renderer.render(scene, camera);
  const web = canvas.toDataURL();
  const sun = scene.children.find(
    (o) => o instanceof T.DirectionalLight,
  ) as T.DirectionalLight;
  const fill = scene.children.find(
    (o) => o instanceof T.HemisphereLight,
  ) as T.HemisphereLight;
  const backdrop = scene.getObjectByName("shared/aerial/NAIP2022")!.parent!;
  const sky = scene.children.find(
    (o) => o instanceof T.Mesh && o.material.uniforms?.sunDir,
  ) as T.Mesh<T.SphereGeometry, T.ShaderMaterial>;
  const horizon = scene.children.find(
    (o) => o instanceof T.Mesh && o.geometry.type === "PlaneGeometry",
  )!;
  // Check actual model vertices against their imported positions and projections.
  const landmarks = [
    "proposed/fittings/A",
    "proposed/ramp/3",
    "shared/bridge/fascia",
  ].map((name) => {
    const mesh = scene.getObjectByName(name) as T.Mesh;
    const pos = mesh.geometry.attributes.position;
    let best = Infinity,
      positionM: number[] = [],
      pixel: number[] = [];
    for (let i = 0; i < pos.count; i++) {
      const p = mesh.localToWorld(new T.Vector3().fromBufferAttribute(pos, i));
      const ndc = p.clone().project(camera);
      if (ndc.z > 1 || ndc.z < 0) continue;
      const d = Math.hypot(ndc.x, ndc.y);
      if (d >= best) continue;
      best = d;
      positionM = p.toArray();
      pixel = [((ndc.x + 1) * width) / 2, ((1 - ndc.y) * height) / 2];
    }
    if (best > 1) throw Error("Missing landmark " + name);
    return { name, positionM, pixel };
  });
  const settings = {
    web,
    three: T.REVISION,
    crop: { x, y, width, height },
    landmarks,
    camera: {
      name: "Channel",
      positionM: camera.position.toArray(),
      forward: camera.getWorldDirection(new T.Vector3()).toArray(),
      up: new T.Vector3().setFromMatrixColumn(camera.matrixWorld, 1).toArray(),
      projection: camera.projectionMatrix.toArray(),
      near: camera.near,
      far: camera.far,
    },
    sun: {
      direction: sky.material.uniforms.sunDir.value.toArray(),
      color: sun.color.toArray(),
      strength: sun.intensity,
    },
    fill: {
      sky: fill.color.toArray(),
      ground: fill.groundColor.toArray(),
      strength: fill.intensity,
    },
    exposure: renderer.toneMappingExposure,
    sky: environment(renderer, sky.material),
  };
  backdrop.getObjectByName("illustrative/trees/shade")!.removeFromParent();
  const instances: T.InstancedMesh[] = [];
  backdrop.traverse((o) => {
    if (o instanceof T.InstancedMesh && o.instanceColor) instances.push(o);
  });
  instances.forEach(expand);
  const buffer = (await new GLTFExporter().parseAsync([backdrop, horizon], {
    binary: true,
    trs: true,
  })) as ArrayBuffer;
  for (let start = 0; start < buffer.byteLength; start += 49152)
    await save(
      btoa(
        String.fromCharCode(
          ...new Uint8Array(buffer.slice(start, start + 49152)),
        ),
      ),
    );
  return settings;
}
