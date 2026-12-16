// Built only with vite build --mode study. Use one treatment per run.
// Keep the actual viewer's camera, export, divider and preset handling.
import * as T from "three";
import { GTAOPass } from "three/addons/postprocessing/GTAOPass.js";
import { FullScreenQuad } from "three/addons/postprocessing/Pass.js";

const mode =
  import.meta.env.MODE === "study"
    ? new URLSearchParams(location.search).get("study")
    : null;
export function streetStudy(
  renderer: T.WebGLRenderer,
  scene: T.Scene,
  camera: T.PerspectiveCamera,
) {
  if (mode === "cube") return captures(renderer, scene);
  if (mode !== "hdr" && mode !== "rolloff" && mode !== "gtao") return;
  const target = new T.WebGLRenderTarget(1, 1, {
    type: T.HalfFloatType,
    samples: 4,
    depthTexture: new T.DepthTexture(1, 1),
  });
  const ao =
    mode === "gtao"
      ? new GTAOPass(scene, camera, 1, 1, {
          depthTexture: target.depthTexture!,
        })
      : undefined;
  if (ao) {
    ao.output = GTAOPass.OUTPUT.Off;
    ao.updateGtaoMaterial({ radius: 0.38, thickness: 0.2, samples: 16 });
    ao.updatePdMaterial({ radius: 5, samples: 12 });
  }
  const display = new T.ShaderMaterial({
    uniforms: {
      frame: { value: target.texture },
      occlusion: { value: ao?.gtaoMap },
    },
    depthTest: false,
    depthWrite: false,
    vertexShader: `varying vec2 st;
    void main(){ st=uv; gl_Position=vec4(position.xy,0.,1.); }`,
    fragmentShader: `varying vec2 st;
    uniform sampler2D frame, occlusion;
    void main(){
      vec4 src=texture2D(frame,st);
      vec3 rgb=src.rgb;
      ${ao ? "rgb*=mix(1.,texture2D(occlusion,st).r,.44);" : ""}
      ${mode === "rolloff" ? "rgb/=1.+.17*max(0.,max(rgb.r,max(rgb.g,rgb.b))-.8);" : ""}
      gl_FragColor=vec4(rgb,1.);
      #include <tonemapping_fragment>
      gl_FragColor.rgb=mix(src.rgb,gl_FragColor.rgb,src.a);
      #include <colorspace_fragment>
    }`,
  });
  const quad = new FullScreenQuad(display);
  const unlit = new Set<T.Material>();
  const size = new T.Vector2();
  return {
    render() {
      // Tag opaque unlit artwork in alpha so signals bypass the ACES fit.
      scene.traverseVisible((o) => {
        if (!(o instanceof T.Mesh)) return;
        const m: T.Material = o.material;
        if (m.toneMapped || m.transparent || unlit.has(m)) return;
        unlit.add(m);
        const prior = m.onBeforeCompile;
        const key = m.customProgramCacheKey();
        m.customProgramCacheKey = () => key + "/unlit";
        m.onBeforeCompile = (shader, gl) => {
          prior.call(m, shader, gl);
          shader.fragmentShader = shader.fragmentShader.replace(
            "#include <opaque_fragment>",
            "#include <opaque_fragment>\ngl_FragColor.a=0.;",
          );
        };
        m.needsUpdate = true;
      });
      renderer.getDrawingBufferSize(size);
      if (target.width !== size.x || target.height !== size.y) {
        target.setSize(size.x, size.y);
        ao?.setSize(size.x, size.y);
      }
      // The full depth field belongs to just this condition. Restoring
      // the canvas also restores its scissor immediately before display.
      renderer.setRenderTarget(target);
      renderer.render(scene, camera);
      ao?.render(renderer, target, target, 0, false);
      renderer.setRenderTarget(null);
      quad.render(renderer);
      renderer.domElement.dataset.study = mode;
      return true;
    },
    dispose() {
      target.dispose();
      ao?.dispose();
      display.dispose();
      quad.dispose();
    },
  };
}

// Compare two local radiance captures in the moving demo. Keep traffic,
// layout geometry and their shadow maps out of both cube maps.
function captures(renderer: T.WebGLRenderer, scene: T.Scene) {
  const probes: T.WebGLCubeRenderTarget[] = [];
  const sun = new T.DirectionalLight();
  const pavement = new T.MeshStandardMaterial({ color: 0x969696 });
  function bake() {
    const shared = new T.Scene();
    const sky = scene.children
      .find((o) => o instanceof T.Mesh && o.material.uniforms?.sunDir)!
      .clone();
    const source = scene.children.find(
      (o) => o instanceof T.DirectionalLight,
    ) as T.DirectionalLight;
    sun.color.copy(source.color);
    sun.intensity = source.intensity;
    sun.position.copy(source.position).sub(source.target.position);
    sun.castShadow = true;
    Object.assign(sun.shadow.camera, {
      left: -70,
      right: 70,
      bottom: -70,
      top: 70,
      far: 360,
    });
    sun.shadow.camera.updateProjectionMatrix();
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.bias = -0.0003;
    const road = scene.getObjectByName("shared/road") as T.Mesh<
      T.BufferGeometry,
      T.MeshStandardMaterial
    >;
    const surface = road.clone();
    pavement.map = road.material.map;
    surface.material = pavement;
    shared.add(
      sky,
      sun,
      scene.children.find((o) => o instanceof T.HemisphereLight)!.clone(),
      surface,
      scene.getObjectByName("shared/bridge/SH249")!.clone(),
    );
    const update = renderer.shadowMap.needsUpdate;
    renderer.shadowMap.needsUpdate = true;
    for (const x of [-14, -39]) {
      const cube = new T.WebGLCubeRenderTarget(128, {
        type: T.HalfFloatType,
        generateMipmaps: true,
        minFilter: T.LinearMipmapLinearFilter,
      });
      const probe = new T.CubeCamera(0.1, 1000, cube);
      probe.position.set(x, 1.45, -5);
      sky.position.copy(probe.position);
      probe.update(renderer, shared);
      probes.push(cube);
    }
    renderer.shadowMap.needsUpdate = update;
  }
  return {
    render() {
      const traffic = scene.getObjectByName("illustrative/traffic");
      if (!traffic?.visible || probes.length) return false;
      bake();
      renderer.domElement.dataset.study = "cube";
      const seen = new Set<T.Material>();
      traffic.traverse((o) => {
        if (
          !(o instanceof T.Mesh) ||
          !(o.material instanceof T.MeshStandardMaterial) ||
          !o.material.envMap ||
          seen.has(o.material)
        )
          return;
        const m = o.material;
        seen.add(m);
        const prior = m.onBeforeCompile,
          key = m.customProgramCacheKey();
        m.customProgramCacheKey = () => key + "/capture";
        m.onBeforeCompile = (shader, gl) => {
          prior.call(m, shader, gl);
          shader.uniforms.under = { value: probes[0].texture };
          shader.uniforms.outside = { value: probes[1].texture };
          shader.fragmentShader =
            "uniform samplerCube under, outside;\n" +
            shader.fragmentShader.replace(
              /float t = \(5\.8-p.y\)[\s\S]*?\n      }/,
              `float lod=clamp(material.roughness*7.,0.,7.);
            vec3 local=mix(textureLod(outside,ray,lod).rgb,textureLod(under,ray,lod).rgb,smoothstep(-7.,5.,opening));
            radiance=mix(radiance,envMapIntensity*local,1.-smoothstep(12.,26.,abs(p.z+5.)));`,
            );
        };
        m.needsUpdate = true;
      });
      return false;
    },
    dispose() {
      sun.shadow.dispose();
      pavement.dispose();
      for (const probe of probes) probe.dispose();
    },
  };
}
