import { backpack } from "./backpack";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";

const urls = import.meta.glob<string>("../data/traffic/*.gltf", {
  query: "?url",
  import: "default",
  eager: true,
});

export async function loadActor(id: string) {
  const url = urls["../data/traffic/" + id + ".gltf"];
  if (!url) return;
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const { scene, asset } = await loader.loadAsync(url);
  scene.userData.title = (asset.extras as { title: string }).title;
  scene.name = "illustrative/detail/" + id;
  scene.traverse((o) => {
    if (!(o instanceof T.Mesh)) return;
    o.receiveShadow = true;
    const m = o.material as T.MeshStandardMaterial;
    if (m.transparent) {
      m.depthWrite = false;
      if (m.name.startsWith("Glass")) {
        m.side = T.FrontSide;
        m.roughness = 0.095;
        m.envMapIntensity = 2.2;
        m.opacity = m.name === "Glass" ? 0.61 : 0.82;
      }
    }
    if (m.name.startsWith("Paint_")) {
      m.envMapIntensity = 1.85;
      m.color.set(
        id === "luxury-suv"
          ? "#b84331"
          : id === "executive-sedan"
            ? "#3977a7"
            : "#e2e5e7",
      );
    }
    if (m.name.startsWith("Hair")) m.roughness = 0.83;
    if (m.name.startsWith("Seat")) m.color.multiplyScalar(0.35);
  });
  if (id === "man-with-backpack") backpack(scene);
  return scene;
}

export { detailedCar } from "./vehicleRig";
export { riggedWalker } from "./walkerRig";
