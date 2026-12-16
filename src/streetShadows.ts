import * as T from "three";
import type { Lighting } from "./lighting";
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
  const lights = T.ShaderChunk.lights_fragment_begin
    .replace(
      /getShadow\( directionalShadowMap\[ i \].*?\)/,
      "streetSun($&,geometryPosition)",
    )
    .replace(
      "SpotLight spotLight;",
      `$&
      float localShadow = streetEnabled ? streetLamp(geometryPosition) : 1.;`,
    )
    .replace(
      "getSpotLightInfo( spotLight, geometryPosition, directLight );",
      `$&
     if (streetEnabled && directLight.visible &&
         distance(spotLight.position,(viewMatrix*vec4(lampOrigin,1.)).xyz)<.1)
       directLight.color *= localShadow;`,
    );
  material.onBeforeCompile = (shader, renderer) => {
    previous.call(material, shader, renderer);
    Object.assign(shader.uniforms, uniforms);
    shader.fragmentShader =
      `
      uniform highp sampler2DShadow streetDepth, trafficDepth;
      uniform mat4 streetMatrix;
      uniform bool streetEnabled, trafficEnabled;
      uniform vec3 lampOrigin;
      uniform float streetBias, lampWeight;
      #if NUM_SPOT_LIGHTS > 0
      float streetLamp(vec3 positionVS) {
        vec3 p = ((vec4(positionVS,1.)-viewMatrix[3])*viewMatrix).xyz;
        vec4 clip = streetMatrix*vec4(p,1.);
        vec3 q = .5+.5*clip.xyz/clip.w;
        if(clip.w<=1. || max(abs(q.x-.5),abs(q.y-.5))>.5) return 1.;
        q.z -= .00075;
        vec2 delta = vec2(1.4,.6)/2048.;
        float lamp = .25*(texture(streetDepth,q+vec3(delta,0.))
                         +texture(streetDepth,q-vec3(delta,0.))
                         +texture(streetDepth,q+vec3(-delta.y,delta.x,0.))
                         +texture(streetDepth,q+vec3(delta.y,-delta.x,0.)));
        if(trafficEnabled) lamp=min(lamp,texture(trafficDepth,q));
        return 1.-.84*lampWeight*(1.-lamp);
      }
      #endif
      float streetSun(float farSun, vec3 positionVS) {
        if(!streetEnabled || streetBias == 0.) return farSun;
        vec3 p = ((vec4(positionVS,1.)-viewMatrix[3])*viewMatrix).xyz;
        float d = distance(p.xz,cameraPosition.xz);
        if(d>=21.) return farSun;
        vec3 q = (streetMatrix*vec4(p,1.)).xyz*.5+.5;
        q.z -= streetBias/160.;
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
  // Use the same targets for the nearest pool of light at night. Point
  // straight down so the lens and its own support stay outside the frustum.
  const down = new T.PerspectiveCamera(138, 1, 1, 35);
  down.rotation.x = -Math.PI / 2;
  const lamps = {
    existing: [] as T.SpotLight[],
    proposed: [] as T.SpotLight[],
  };
  for (const mode of ["existing", "proposed"] as const)
    site.hardware[mode].traverse((o) => {
      if (o instanceof T.SpotLight) lamps[mode].push(o);
    });
  const still = [target(2048), target(2048)];
  const moving = target(1024);
  const keys: string[] = [];
  const uniforms = {
    streetEnabled: { value: false },
    trafficEnabled: { value: false },
    streetDepth: { value: still[0].depthTexture },
    trafficDepth: { value: still[0].depthTexture },
    streetBias: { value: 0.038 },
    lampWeight: { value: 0 },
    lampOrigin: { value: new T.Vector3() },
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
  function capture(map: T.WebGLRenderTarget, view: T.Camera) {
    const shadows = renderer.shadowMap.enabled;
    const previous = renderer.getRenderTarget();
    try {
      renderer.shadowMap.enabled = false;
      renderer.setRenderTarget(map);
      renderer.render(group, view);
    } finally {
      renderer.setRenderTarget(previous);
      renderer.shadowMap.enabled = shadows;
      group.clear();
    }
  }
  function projection(view: T.Camera, actors?: T.Group) {
    view.updateMatrixWorld();
    uniforms.streetMatrix.value.multiplyMatrices(
      view.projectionMatrix,
      view.matrixWorldInverse,
    );
    if (actors?.visible) {
      actors.updateMatrixWorld();
      actors.traverseVisible((o) => {
        if (o instanceof T.Mesh && !o.material.transparent) add(o);
      });
      capture(moving, view);
    }
  }
  let key = "";
  let night = false;
  const position = new T.Vector3();
  let traffic: T.Group | undefined;
  return {
    prepare(
      eye: T.Vector3,
      active: boolean,
      preset: Lighting,
      actors?: T.Group,
    ) {
      uniforms.streetEnabled.value = active;
      uniforms.trafficEnabled.value = active && !!actors?.visible;
      if (!active) return;
      night = preset === "night";
      uniforms.streetBias.value = night ? 0 : preset === "low" ? 0.105 : 0.038;
      if (night) {
        position.copy(eye);
        traffic = actors;
        return;
      }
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
      key = preset + "/" + x + "/" + y + "/" + z;
      camera.translateZ(24 * z);
      camera.translateX(3 * x);
      camera.translateY(3 * y);
      projection(camera, actors);
    },
    layout(condition: Condition) {
      if (!uniforms.streetEnabled.value) return;
      const index = condition === "existing" ? 1 : 0;
      uniforms.streetDepth.value = still[index].depthTexture;
      uniforms.trafficDepth.value = uniforms.trafficEnabled.value
        ? moving.depthTexture
        : still[index].depthTexture;
      if (night) {
        // Only one fixture has a depth map. Fade its occlusion at the
        // bisector so changing cameras cannot flip a shadow in one frame.
        let nearest = lamps[condition][0];
        let first = Infinity,
          second = Infinity;
        for (const lamp of lamps[condition]) {
          const distance = position.distanceTo(lamp.position);
          if (distance < first) {
            nearest = lamp;
            second = first;
            first = distance;
          } else second = Math.min(second, distance);
        }
        uniforms.lampWeight.value = T.MathUtils.smoothstep(
          second - first,
          0,
          4,
        );
        uniforms.lampOrigin.value.copy(nearest.position);
        down.position.copy(nearest.position);
        key = "lamp/" + nearest.id;
        projection(down, traffic);
      }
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
      capture(still[index], night ? down : camera);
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
