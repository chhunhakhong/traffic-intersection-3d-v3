import * as T from "three";
import profile from "../data/bridge.json";
import type { loadSite } from "./site";
import type { Lighting } from "./lighting";
import air from "./presentation.glsl?raw";

type Site = Awaited<ReturnType<typeof loadSite>>;

export function presentation(site: Site) {
  const installed = new Set<T.MeshStandardMaterial>();
  let low = false;
  function enable(mat: T.MeshStandardMaterial) {
    if (low) (mat.defines ??= {}).LOW_SUN_AIR = 1;
    else delete mat.defines?.LOW_SUN_AIR;
    mat.needsUpdate = true;
  }
  const uniforms = {
    deckNormal: { value: new T.Vector2(profile.normal[0], -profile.normal[1]) },
    deckHalfWidth: { value: (profile.widthFt * 0.3048) / 2 },
    shaftStrength: { value: 0 },
  };
  function add(material: T.MeshStandardMaterial) {
    if (installed.has(material)) return;
    installed.add(material);
    const previous = material.onBeforeCompile;
    const key = material.customProgramCacheKey();
    material.customProgramCacheKey = () => key + "/air";
    material.onBeforeCompile = (shader, gl) => {
      previous.call(material, shader, gl);
      // A cached program can be rebound after another preset compiled
      // on this material. Keep its uniform references across all variants.
      Object.assign(shader.uniforms, uniforms);
      if (!low) return;
      shader.fragmentShader = shader.fragmentShader
        .replace("void main() {", air + "\nvoid main() {")
        .replace(
          "#include <opaque_fragment>",
          "outgoingLight+=scatter(vViewPosition);\n#include <opaque_fragment>",
        );
    };
    enable(material);
  }
  function install(group: T.Group) {
    group.traverse((o) => {
      if (o instanceof T.Mesh && o.material instanceof T.MeshStandardMaterial)
        add(o.material);
    });
  }
  for (const m of Object.values(site.materials)) add(m);
  install(site.mainlanes);
  return {
    traffic: install,
    focus(eye: T.Vector3, preset: Lighting, active: boolean) {
      if (low !== (preset === "low")) {
        low = preset === "low";
        for (const mat of installed) enable(mat);
      }
      // Fade before the eye leaves the structure, including over the deck.
      const edge = Math.abs(
        eye.x * profile.normal[0] - eye.z * profile.normal[1],
      );
      const station = Math.abs(eye.z + 0.045 * eye.x);
      const fade = (value: number, start: number, end: number) =>
        1 - T.MathUtils.smoothstep(value, start, end);
      uniforms.shaftStrength.value =
        active && preset === "low"
          ? fade(edge, 17, 25) * fade(station, 22, 39) * fade(eye.y, 4, 6)
          : 0;
    },
  };
}
