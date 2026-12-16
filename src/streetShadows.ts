import * as T from "three";
import type { Condition, loadSite } from "./site";

// Reuse the far shadow outside the walker's neighbourhood. Only replace
// the directional light's visibility, leaving sky and probe light intact.
function receiver(
  material: T.MeshStandardMaterial,
  uniforms: Record<string, T.IUniform>,
) {
  const previous = material.onBeforeCompile;
  const key = material.customProgramCacheKey();
  material.customProgramCacheKey = () => key + "/streetSun";
  const lights = T.ShaderChunk.lights_fragment_begin.replace(
    /getShadow\( directionalShadowMap\[ i \].*?\)/,
    "streetSun($&,geometryPosition)",
  );
  material.onBeforeCompile = (shader, renderer) => {
    previous.call(material, shader, renderer);
    Object.assign(shader.uniforms, uniforms);
    shader.fragmentShader =
      `
      uniform highp sampler2DShadow streetDepth, trafficDepth;
      uniform mat4 streetMatrix;
      uniform bool streetEnabled, trafficEnabled;
      float streetSun(float farSun, vec3 positionVS) {
        if(!streetEnabled) return farSun;
        vec3 p = ((vec4(positionVS,1.)-viewMatrix[3])*viewMatrix).xyz;
        float d = distance(p.xz,cameraPosition.xz);
        if(d>=21.) return farSun;
        vec3 q = (streetMatrix*vec4(p,1.)).xyz*.5+.5;
        q.z -= .038/160.;
        // Four bilinear comparisons. A fixed pattern stays put when panning.
        vec2 stepUV = vec2(.78,.36)/2048.;
        float sun = .25*(texture(streetDepth,q+vec3(stepUV,0.))
                       + texture(streetDepth,q-vec3(stepUV,0.))
                       + texture(streetDepth,q+vec3(-stepUV.y,stepUV.x,0.))
                       + texture(streetDepth,q-vec3(-stepUV.y,stepUV.x,0.)));
        if(trafficEnabled) sun=min(sun,texture(trafficDepth,q));
        return mix(sun,farSun,smoothstep(14.,21.,d));
      }
    ` +
      shader.fragmentShader.replace("#include <lights_fragment_begin>", lights);
  };
  material.needsUpdate = true;
}

function target(size: number) {
  const depthTexture = new T.DepthTexture(size, size);
  depthTexture.compareFunction = T.LessEqualCompare;
  depthTexture.minFilter = depthTexture.magFilter = T.LinearFilter;
  return new T.WebGLRenderTarget(size, size, {
    format: T.RedFormat,
    depthTexture,
  });
}

export function streetShadows(
  renderer: T.WebGLRenderer,
  site: Awaited<ReturnType<typeof loadSite>>,
  sun: T.Vector3,
) {
  const camera = new T.OrthographicCamera(-24, 24, 24, -24, 0, 160);
  const still = [target(2048), target(2048)];
  const moving = target(1024);
  const keys: string[] = [];
  const uniforms = {
    streetEnabled: { value: false },
    trafficEnabled: { value: false },
    streetDepth: { value: still[0].depthTexture },
    trafficDepth: { value: still[0].depthTexture },
    streetMatrix: { value: new T.Matrix4() },
  };
  for (const mat of Object.values(site.materials)) {
    if (mat !== site.steel) receiver(mat, uniforms);
  }
  // Depth-only proxies borrow the live geometries. Never toggle layers,
  // castShadow or visibility on the main scene or its other Compare half.
  const solid = new T.MeshBasicMaterial({
    side: T.DoubleSide,
    colorWrite: false,
  });
  const leaves = solid.clone();
  const group = new T.Group();
  const proxies = new Map<T.Mesh, T.Mesh>();
  function add(o: T.Object3D) {
    if (!(o instanceof T.Mesh)) return;
    let proxy = proxies.get(o);
    if (!proxy) {
      const crown = o.name.startsWith("shared/trees/crowns/");
      if (crown) {
        leaves.map = o.material.map;
        leaves.alphaTest = o.material.alphaTest;
      }
      const mat = crown ? leaves : solid;
      if (o instanceof T.InstancedMesh) {
        const batch = new T.InstancedMesh(o.geometry, mat, o.count);
        batch.instanceMatrix = o.instanceMatrix;
        proxy = batch;
      } else if (o instanceof T.SkinnedMesh) {
        // Share the current pose. A plain depth mesh casts the bind pose.
        const skin = new T.SkinnedMesh(o.geometry, mat);
        skin.bind(o.skeleton, o.bindMatrix);
        proxy = skin;
      } else proxy = new T.Mesh(o.geometry, mat);
      proxy.matrixAutoUpdate = false;
      proxies.set(o, proxy);
    }
    proxy.matrix.copy(o.matrixWorld);
    proxy.matrixWorldNeedsUpdate = true;
    group.add(proxy);
  }
  function capture(map: T.WebGLRenderTarget) {
    const shadows = renderer.shadowMap.enabled;
    const previous = renderer.getRenderTarget();
    try {
      renderer.shadowMap.enabled = false;
      renderer.setRenderTarget(map);
      renderer.render(group, camera);
    } finally {
      renderer.setRenderTarget(previous);
      renderer.shadowMap.enabled = shadows;
      group.clear();
    }
  }
  let key = "";
  return {
    prepare(eye: T.Vector3, active: boolean, actors?: T.Group) {
      uniforms.streetEnabled.value = active;
      uniforms.trafficEnabled.value = active && !!actors?.visible;
      if (!active) return;
      // Move only in 128-texel steps along the two light-space axes.
      // The overlap includes the entire fade even across a cache boundary.
      camera.position.copy(sun).multiplyScalar(80);
      camera.lookAt(0, 0, 0);
      camera.updateMatrixWorld();
      const centre = new T.Vector3(eye.x, 0, eye.z).applyMatrix4(
        camera.matrixWorldInverse,
      );
      const x = Math.round(centre.x / 3),
        y = Math.round(centre.y / 3);
      // Track depth as well, including walks beyond the junction centres.
      const z = Math.round((centre.z + 80) / 24);
      key = x + "/" + y + "/" + z;
      camera.translateZ(24 * z);
      camera.translateX(3 * x);
      camera.translateY(3 * y);
      camera.updateMatrixWorld();
      uniforms.streetMatrix.value.multiplyMatrices(
        camera.projectionMatrix,
        camera.matrixWorldInverse,
      );
      if (actors?.visible) {
        actors.updateMatrixWorld();
        actors.traverseVisible((o) => {
          if (o instanceof T.Mesh && !o.material.transparent) add(o);
        });
        capture(moving);
      }
    },
    layout(condition: Condition) {
      if (!uniforms.streetEnabled.value) return;
      const index = condition === "existing" ? 1 : 0;
      uniforms.streetDepth.value = still[index].depthTexture;
      uniforms.trafficDepth.value = uniforms.trafficEnabled.value
        ? moving.depthTexture
        : still[index].depthTexture;
      if (keys[index] === key) return;
      for (const root of [site.base, site[condition], site.backdrop]) {
        root.updateMatrixWorld();
        root.traverseVisible((o) => {
          if (
            o.castShadow ||
            o.name.endsWith("/curb") ||
            o.name.startsWith("shared/trees/") ||
            o.name === "shared/buildings/shells"
          )
            add(o);
        });
      }
      capture(still[index]);
      keys[index] = key;
    },
    dispose() {
      for (const t of [...still, moving]) t.dispose();
      for (const p of proxies.values())
        if (p instanceof T.InstancedMesh) p.dispose();
      solid.dispose();
      leaves.dispose();
    },
  };
}
