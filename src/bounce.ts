import * as T from "three";
import { size, height, pad, unwrap } from "./shaftCharts";
declare const __COLUMN_LIGHT__: string;

// Start decoding alongside the aerial. The same material handles both the
// first daylight draw and street detail, even without the optional volume.
const image = __COLUMN_LIGHT__ ? new Image() : undefined;
if (image) image.src = __COLUMN_LIGHT__;

export function columnLighting(bridge: T.Group, draw: () => void) {
  if (!image) return;
  const columns = bridge.getObjectByName("shared/bridge/column") as T.Mesh<
    T.BufferGeometry,
    T.MeshStandardMaterial
  >;
  const original = columns.material;
  const baked = original.clone();
  const texture = new T.Texture(image);
  function upload() {
    if (image?.naturalWidth !== size || image.naturalHeight !== size) return;
    texture.needsUpdate = true;
  }
  function loaded() {
    upload();
    draw();
  }
  if (image.complete) upload();
  else image.addEventListener("load", loaded, { once: true });
  unwrap(columns.geometry);
  texture.channel = 2;
  texture.flipY = false;
  texture.generateMipmaps = false;
  texture.minFilter = T.LinearFilter;
  baked.lightMap = texture;
  baked.vertexColors = false;
  baked.onBeforeCompile = (shader) => {
    // Replace hemisphere fill only. Apply the contact falloff in chart
    // coordinates so all five rows meet the pavement and caps consistently.
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <lights_fragment_maps>",
      `
      vec3 bounce = texture2D(lightMap,vLightMapUv).rgb;
      float h = (mod(vLightMapUv.y*${size}.,${height + 2 * pad}.)-${pad}.)/${height}.;
      float contact = smoothstep(.03,.12,h)*(1.-smoothstep(.88,1.,h));
      irradiance = vec3(1.,.96,.87)*pow(PI*bounce*bounce,vec3(.67))*mix(.44,1.,contact);
    `,
    );
  };
  return {
    use(day: boolean) {
      columns.material = day && texture.version > 0 ? baked : original;
    },
    dispose() {
      image.removeEventListener("load", loaded);
      texture.dispose();
      baked.dispose();
      original.dispose();
    },
  };
}
