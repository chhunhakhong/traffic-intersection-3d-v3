import * as T from "three";
import { GLTFExporter } from "three/addons/exporters/GLTFExporter.js";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { loadSite, type Condition } from "../src/site";

export async function exportScene(
  mode: Condition,
  save: (chunk: string) => Promise<void>,
) {
  const site = await loadSite();
  const scene = new T.Scene();
  scene.name = "SH 249 × Spring Cypress Road";
  scene.userData = {
    mode,
    units: "metres",
    source: "https://github.com/fraxinus1098/traffic-intersection-3d",
    note: "Illustrative only. TxDOT CSJ 0720-03-153. See credits.txt.",
  };
  scene.add(site.base, site[mode]);
  scene.traverse((obj) => {
    if (!(obj instanceof T.Mesh)) return;
    if (!obj.geometry.index) obj.geometry = mergeVertices(obj.geometry);
    // Keep the broom direction consistent across GLB viewers.
    if (obj.material.normalMap) obj.geometry.computeTangents();
    // The ground already packs occlusion, roughness and zero metalness in
    // RGB. Let GLTFExporter reuse it instead of repacking it per material.
    const mat = obj.material;
    if (
      mat instanceof T.MeshStandardMaterial &&
      mat.roughnessMap &&
      mat.roughnessMap === mat.aoMap &&
      mat.metalness === 0
    )
      mat.metalnessMap = mat.roughnessMap;
  });
  const buffer = (await new GLTFExporter().parseAsync(scene, {
    binary: true,
    trs: true,
  })) as ArrayBuffer;
  for (let start = 0; start < buffer.byteLength; start += 49152) {
    const block = new Uint8Array(buffer.slice(start, start + 49152));
    await save(btoa(String.fromCharCode(...block)));
  }
}
