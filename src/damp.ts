import * as T from "three";
import type { Finishes } from "./finishes";

// The road and 12 mm paint overlays share one horizontal reflector.
// Accumulate in linear light, before the viewer's single display transform.
export function dampPavement(renderer: T.WebGLRenderer, m: Finishes) {
  const mirror = new T.PerspectiveCamera();
  const frame = new T.Vector2();
  const texture = { value: null as T.Texture | null };
  const damp = { value: false };
  const receivers = [m.road, m.white, m.contrast];
  let target: T.WebGLRenderTarget | undefined;
  for (const mat of receivers) {
    const prior = mat.onBeforeCompile;
    const key = mat.customProgramCacheKey();
    const paint = mat !== m.road;
    mat.customProgramCacheKey = () => key + "/film/" + paint;
    mat.onBeforeCompile = (shader, gl) => {
      prior.call(mat, shader, gl);
      Object.assign(shader.uniforms, {
        damp,
        roadImage: texture,
        frameSize: { value: frame },
      });
      shader.fragmentShader =
        `
        uniform bool damp;
        uniform sampler2D roadImage;
        uniform vec2 frameSize;
      ` +
        shader.fragmentShader
          .replace(
            "#include <lights_physical_fragment>",
            `
        float film=0.;
        if(damp){
          // The same broad, world-anchored field runs across both layouts.
          float grain=sampledDiffuseColor.g;
          float moisture=.69+1.55*(.84-texelRoughness.g);
          film= (1.-smoothstep(24.,56.,length(vViewPosition))) *
              clamp(moisture+1.25*(grain-${paint ? ".80" : ".66"}),.22,.98);
          diffuseColor.rgb *= 1.-film*${paint ? ".21" : ".43"};
          roughnessFactor=mix(roughnessFactor, ${paint ? ".35" : ".41"},film);
        }
        #include <lights_physical_fragment>
      `,
          )
          .replace(
            "#include <opaque_fragment>",
            `
        if(film>0.){
          // Mirror pitch and roll invert screen Y. Widen the lobe with
          // roughness, breaking up the image with the actual surface relief.
          vec2 uv=gl_FragCoord.xy/frameSize;
          uv.y=1.-uv.y;
          vec3 n=transformNormalByInverseViewMatrix(geometryNormal,viewMatrix);
          uv+=n.xz*vec2(.027,.052);
          float lod=.76+3.25*material.roughness;
          vec3 reflected=textureLod(roadImage,uv,lod).rgb;
          float grazing=1.-clamp(dot(geometryNormal,geometryViewDir),0.,1.);
          // Compress the solar peak already represented by direct sun.
          reflected *= min(1.,1.18/max(.001,max(reflected.r,max(reflected.g,reflected.b))));
          float fresnel=.02+${paint ? ".13" : ".4"}*pow(grazing,4.);
          // Roll off the sun lobe before mixing in the sky. A fixed
          // reduction still clips across dashed guides at the WB stop.
          vec3 spec=reflectedLight.directSpecular;
          float peak=max(spec.r,max(spec.g,spec.b));
          outgoingLight-=spec*(1.-(1.-.54*film)/(1.+peak*film*1.28));
          outgoingLight=mix(outgoingLight,reflected,film*fresnel);
        }
        #include <opaque_fragment>
      `,
          );
    };
    mat.needsUpdate = true;
  }
  function disable() {
    damp.value = false;
    texture.value = null;
    target?.dispose();
    target = undefined;
  }
  return {
    render(
      scene: T.Scene,
      camera: T.PerspectiveCamera,
      sky: T.Mesh,
      on: boolean,
    ) {
      if (!on) {
        disable();
        return;
      }
      renderer.getDrawingBufferSize(frame);
      const scale = Math.min(0.5, 960 / frame.x, 540 / frame.y);
      const w = Math.max(1, Math.round(frame.x * scale)),
        h = Math.max(1, Math.round(frame.y * scale));
      target ??= new T.WebGLRenderTarget(w, h, {
        type: renderer.extensions.has("EXT_color_buffer_float")
          ? T.HalfFloatType
          : T.UnsignedByteType,
        minFilter: T.LinearMipmapLinearFilter,
        generateMipmaps: true,
      });
      target.setSize(w, h);
      mirror.copy(camera);
      mirror.position.y *= -1;
      mirror.quaternion.x *= -1;
      mirror.quaternion.z *= -1;
      mirror.updateMatrixWorld();
      // Oblique near plane 2 cm above road level clips the aerial and
      // contact decals. The sky and all actual above-ground silhouettes
      // are captured for this layout, independent of the divider.
      const plane = new T.Plane(new T.Vector3(0, 1, 0), -0.02).applyMatrix4(
        mirror.matrixWorldInverse,
      );
      const clip = new T.Vector4(...plane.normal.toArray(), plane.constant);
      const corner = new T.Vector4(
        Math.sign(clip.x),
        Math.sign(clip.y),
        1,
        1,
      ).applyMatrix4(camera.projectionMatrixInverse);
      const extent = clip.dot(corner);
      if (extent <= 0) {
        damp.value = false;
        return;
      }
      clip.multiplyScalar(2 / extent);
      const p = mirror.projectionMatrix.elements;
      p[2] = clip.x;
      p[6] = clip.y;
      p[10] = clip.z + 1;
      p[14] = clip.w;
      mirror.projectionMatrixInverse.copy(mirror.projectionMatrix).invert();
      const previous = renderer.getRenderTarget();
      try {
        for (const mat of receivers) mat.visible = false;
        sky.position.copy(mirror.position);
        renderer.setRenderTarget(target);
        renderer.render(scene, mirror);
      } finally {
        renderer.setRenderTarget(previous);
        sky.position.copy(camera.position);
        for (const mat of receivers) mat.visible = true;
      }
      damp.value = true;
      texture.value = target.texture;
    },
    dispose: disable,
  };
}
