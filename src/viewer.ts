import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import signals from "../data/signals.json";
import { equipment, loadSite, point, type Condition } from "./site";

export const views = ["Overview", "Southbound", "Northbound", "Plan"] as const;
export type View = (typeof views)[number];

export function createViewer(
  host: HTMLElement,
  site: Awaited<ReturnType<typeof loadSite>>,
) {
  const renderer = new T.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  host.append(renderer.domElement);
  const scene = new T.Scene();
  scene.background = new T.Color("#0d1925");
  const grid = new T.GridHelper(1400, 140, "#203345", "#182a39");
  grid.position.y = -0.3;
  scene.add(
    site.base,
    site.existing,
    site.proposed,
    grid,
    new T.HemisphereLight(0xffffff, 0xb5caff, 1.65),
  );
  const sun = new T.DirectionalLight(0xfff8ec, 2.1);
  sun.position.set(-3, 6, 2);
  scene.add(sun);
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 2000);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.maxPolarAngle = 1.47;
  controls.minZoom = 0.45;
  controls.maxZoom = 22;
  controls.screenSpacePanning = false;
  const pins = Object.values(signals).flatMap((poles) =>
    poles.map((pole) => {
      const proposed = pole.sheet >= 26;
      const tag = document.createElement("span");
      tag.textContent = pole.id;
      tag.className = "pin";
      host.append(tag);
      const model = equipment(pole, proposed ? "#ffb437" : "#62dded");
      scene.add(model);
      return { model, tag, proposed, pos: point(pole.xy, 31) };
    }),
  );
  function draw() {
    renderer.render(scene, camera);
    for (const { tag, model, pos } of pins) {
      tag.hidden = !model.visible;
      const p = pos.clone().project(camera);
      tag.style.left = (p.x + 1) * 50 + "%";
      tag.style.top = (1 - p.y) * 50 + "%";
    }
  }
  let view: View = "Overview";
  function resize() {
    const w = host.clientWidth,
      h = host.clientHeight;
    const detail = view === "Southbound" || view === "Northbound";
    const span =
      Math.max(detail ? 107 : 184, ((detail ? 128 : 326) * h) / w) / 2;
    camera.top = span;
    camera.bottom = -span;
    camera.right = (span * w) / h;
    camera.left = -camera.right;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    draw();
  }
  function goto(next: View) {
    view = next;
    const x = view === "Southbound" ? -51 : view === "Northbound" ? 63 : 23;
    controls.target.set(x, 0, 4);
    camera.position
      .copy(controls.target)
      .add(
        view === "Plan"
          ? new T.Vector3(0, 310, 0.001)
          : new T.Vector3(-62, 240, 195),
      );
    camera.zoom = 1;
    controls.update();
    resize();
  }
  function show(mode: Condition) {
    site.existing.visible = mode === "existing";
    site.proposed.visible = !site.existing.visible;
    for (const pin of pins)
      pin.model.visible = pin.proposed === site.proposed.visible;
    draw();
  }
  controls.addEventListener("change", draw);
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  function dispose() {
    observer.disconnect();
    controls.dispose();
    scene.traverse((obj) => {
      if (obj instanceof T.Mesh || obj instanceof T.GridHelper) {
        obj.geometry.dispose();
        obj.material.dispose();
      }
    });
    renderer.dispose();
    host.replaceChildren();
  }
  return { goto, show, dispose };
}
