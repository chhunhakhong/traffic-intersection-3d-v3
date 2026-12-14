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
    if (obj instanceof T.Mesh && !obj.geometry.index)
      obj.geometry = mergeVertices(obj.geometry);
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
