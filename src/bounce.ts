import * as T from "three";
declare const __COLUMN_LIGHT__: string;

// Each shaft has four independent faces, N/W/S/E. Each face is six
// stacked quads with the same corner order from bottom to top in bridge.ts.
function unwrap(geometry: T.BufferGeometry) {
  const pos = geometry.attributes.position;
  const uv = [];
  for (let i = 0; i < pos.count; i++) {
    const face = Math.floor(i / 24);
    const u = +(i % 4 === 1 || i % 4 === 2);
    const v = pos.getY(i) / pos.getY(face * 24 + 23);
    uv.push(
      ((face % 20) * 8 + 2 + 4 * u) / 160,
      (Math.floor(face / 20) * 20 + 2 + 16 * v) / 160,
    );
  }
  geometry.setAttribute("uv2", new T.Float32BufferAttribute(uv, 2));
}

// Viewer only. Both conditions share a single receiver and the same fallback.
export function columnLighting(bridge: T.Group, draw: () => void) {
  if (!__COLUMN_LIGHT__) return;
  const columns = bridge.getObjectByName("shared/bridge/column") as T.Mesh<
    T.BufferGeometry,
    T.MeshStandardMaterial
  >;
  const original = columns.material;
  const baked = original.clone();
  let ready = false,
    disposed = false;
  const texture = new T.TextureLoader().load(__COLUMN_LIGHT__, () => {
    if (disposed) return;
    ready = true;
    draw();
  });
  unwrap(columns.geometry);
  texture.channel = 2;
  texture.generateMipmaps = false;
  texture.minFilter = T.LinearFilter;
  baked.lightMap = texture;
  baked.vertexColors = false;
  baked.onBeforeCompile = (shader) => {
    // The atlas contains sky plus bounced diffuse irradiance divided by pi,
    // encoded with a square root. Replace hemisphere fill, keep live sunlight.
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <lights_fragment_maps>",
      `
      vec3 bounce = texture2D(lightMap,vLightMapUv).rgb;
      irradiance = PI * bounce * bounce;
    `,
    );
  };
  return {
    use(day: boolean) {
      columns.material = day && ready ? baked : original;
    },
    dispose() {
      disposed = true;
      texture.dispose();
      baked.dispose();
      original.dispose();
    },
  };
}
