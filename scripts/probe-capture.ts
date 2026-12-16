import * as T from "three";
import type { LightProbeGridWebGL } from "three/addons/lighting/LightProbeGridWebGL.js";

export type Frame = {
  renderer: T.WebGLRenderer;
  scene: T.Scene;
  camera: T.PerspectiveCamera;
};
type Standard = T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>;
const bridge = "shared/bridge/";
const structure = ["beam", "shadow", "column", "fascia"];
export const skyOf = (scene: T.Scene) =>
  scene.children.find(
    (o) => o instanceof T.Mesh && o.material.uniforms?.sunDir,
  ) as T.Mesh<T.SphereGeometry, T.ShaderMaterial>;

export function captureScene(
  scene: T.Scene,
  grid: LightProbeGridWebGL,
  material: T.ShaderMaterial,
) {
  const capture = new T.Scene();
  const sky = skyOf(scene);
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
export function flatten(renderer: T.WebGLRenderer, grid: LightProbeGridWebGL) {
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
