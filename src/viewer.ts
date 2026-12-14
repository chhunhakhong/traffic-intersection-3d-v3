import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import cameras from "../data/cameras.json";
import { loadSite, point, type Condition } from "./site";

export const views = [
  "Pole A",
  "WB stop",
  "EB stop",
  "Crosswalk",
  "Channel",
  "NB stop",
  "NB walk",
  "SB stop",
  "Island",
  "Southbound",
  "Northbound",
  "Overview",
  "Plan",
] as const;
export type View = (typeof views)[number];

export type Display = Condition | "changes";
export const isPerspective = (view: View) =>
  view === "Pole A" || view in cameras;
export function createViewer(
  host: HTMLElement,
  site: Awaited<ReturnType<typeof loadSite>>,
  inspect: (phase: Condition, id: string) => void,
) {
  const renderer = new T.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  host.append(renderer.domElement);
  const scene = new T.Scene();
  // A steady, on-demand camera is sufficient for this static study.
  const sky = new T.Mesh(
    new T.SphereGeometry(650, 32, 24),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      vertexShader: `varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
      fragmentShader: `varying vec3 dir; float hash(vec2 p){vec3 p3=fract(vec3(p.xyx)*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
    float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);}
    void main(){
      vec3 d=normalize(dir);
      vec3 sky=mix(vec3(.82,.885,.94),vec3(.11,.345,.64),smoothstep(-.12,.37,d.y));
      vec2 p=d.xz*1.55/max(.02,d.y);
      float cloud=0.,wt=.5;
      for(int i=0;i<6;i++){cloud+=wt*noise(p);p=p*2.08+7.2;wt*=.53;}
      sky=mix(sky,vec3(.99,.97,.965),.66*smoothstep(.52,.82,cloud)*smoothstep(.02,.13,d.y));
      sky+=vec3(1.,.82,.6)*.4*pow(max(0.,dot(d,normalize(vec3(.7,1.,.6)))),7.);
      gl_FragColor=vec4(sky,1.);
      #include <colorspace_fragment>
    }`,
    }),
  );
  const horizon = new T.Mesh(
    new T.PlaneGeometry(1000, 1000).rotateX(-Math.PI / 2),
    new T.MeshStandardMaterial({ color: "#82925f" }),
  );
  horizon.position.y = -0.12;
  scene.add(
    site.backdrop,
    site.base,
    site.existing,
    site.proposed,
    sky,
    horizon,
    new T.HemisphereLight(0xe2efff, 0xcbbbab, 1.65),
  );
  const sun = new T.DirectionalLight(0xfff1d9, 2.38);
  sun.target.position.set(0, 0, 0);
  sun.position.set(100, 150, 62);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, {
    left: -102,
    right: 102,
    top: 102,
    bottom: -102,
    near: 1,
    far: 340,
  });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.normalBias = 0.014;
  sun.shadow.bias = -0.00008;
  scene.add(sun, sun.target);
  const ortho = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 1300);
  const perspective = new T.PerspectiveCamera(45, 1, 0.05, 1000);
  let camera: T.OrthographicCamera | T.PerspectiveCamera = perspective;
  const controls = new OrbitControls<
    T.OrthographicCamera | T.PerspectiveCamera
  >(camera, renderer.domElement);
  controls.maxPolarAngle = Math.PI / 2 - 0.008;
  controls.minZoom = 0.45;
  controls.maxZoom = 30;
  controls.minDistance = 0.8;
  controls.maxDistance = 250;
  controls.screenSpacePanning = false;
  const pins = site.pins.map(({ pole, mode }) => {
    const tag = document.createElement("button");
    tag.textContent = pole.id;
    tag.className = "pin " + mode;
    tag.setAttribute("aria-label", "Inspect " + mode + " pole " + pole.id);
    tag.onclick = () => inspect(mode, pole.id);
    host.append(tag);
    return { tag, mode, pos: point(pole.xy, 32) };
  });
  // Only changed equipment is tinted. A single proposed ground prevents
  // coincident paint and curb surfaces in the comparison.
  const highlights = {
    existing: new T.MeshStandardMaterial({
      color: "#ef594c",
      side: T.DoubleSide,
    }),
    proposed: new T.MeshStandardMaterial({
      color: "#15dfbf",
      side: T.DoubleSide,
    }),
  };
  const components: { mesh: T.Mesh; material: T.Material; phase: Condition }[] =
    [];
  for (const phase of ["existing", "proposed"] as const) {
    site.hardware[phase].traverse((obj) => {
      if (obj instanceof T.Mesh)
        components.push({ mesh: obj, material: obj.material, phase });
    });
  }
  site.existing.visible = false;
  renderer.shadowMap.needsUpdate = true;
  let view: View = "Pole A",
    mode: Display = "proposed",
    labels = true;
  function draw() {
    if (camera === perspective && camera.position.y < 0.25) {
      camera.position.y = 0.25;
      camera.lookAt(controls.target);
    }
    sky.position.copy(camera.position);
    renderer.render(scene, camera);
    const placed: { x: number; y: number }[] = [];
    const width = host.clientWidth,
      height = host.clientHeight;
    const gap = window.matchMedia("(max-width: 650px)").matches ? 24 : 28;
    for (const pin of pins) {
      const p = pin.pos.clone().project(camera);
      pin.tag.hidden =
        !labels ||
        (mode !== "changes" && mode !== pin.mode) ||
        camera === perspective ||
        Math.abs(p.x) > 0.98 ||
        Math.abs(p.y) > 0.96;
      if (pin.tag.hidden) continue;
      // Stack nearby callouts along a leader, keeping their horizontal anchor.
      const x = T.MathUtils.clamp(
        ((p.x + 1) * width) / 2,
        gap / 2,
        width - gap / 2,
      );
      const anchor = ((1 - p.y) * height) / 2;
      const y0 = T.MathUtils.clamp(anchor, gap, height - 3);
      let y = y0;
      for (let i = 0; i <= placed.length * 2; i++) {
        y = y0 + Math.ceil(i / 2) * gap * (i % 2 ? -1 : 1);
        if (
          y >= gap &&
          y <= height - 3 &&
          placed.every(
            (other) =>
              Math.abs(x - other.x) >= gap || Math.abs(y - other.y) >= gap,
          )
        )
          break;
      }
      placed.push({ x, y });
      pin.tag.style.left = x + "px";
      pin.tag.style.top = y + "px";
      pin.tag.style.setProperty("--leader", Math.abs(y - anchor) + "px");
      pin.tag.classList.toggle("below", y > anchor);
    }
  }
  function resize() {
    const w = host.clientWidth,
      h = host.clientHeight;
    if (!w || !h) return;
    const aspect = w / h;
    const [width, height] =
      view === "Island"
        ? [27, 29]
        : view === "Southbound" || view === "Northbound"
          ? [85, 86]
          : [326, 184];
    const span = Math.max(height, width / aspect) / 2;
    Object.assign(ortho, {
      top: span,
      bottom: -span,
      right: span * aspect,
      left: -span * aspect,
    });
    ortho.updateProjectionMatrix();
    perspective.aspect = aspect;
    if (view === "Pole A") {
      perspective.fov = Math.max(
        34,
        T.MathUtils.radToDeg(2 * Math.atan(0.565 / aspect)),
      );
    } else if (view in cameras) {
      const preset = cameras[view as keyof typeof cameras];
      // Match the benchmark's horizontal lens at 16:9. Prevent extreme
      // vertical distortion while preserving the center ray on phones.
      const tangent = preset.sensorMm / (2 * preset.lensMm);
      perspective.fov = T.MathUtils.radToDeg(
        2 * Math.atan(tangent / T.MathUtils.clamp(aspect, 0.85, 16 / 9)),
      );
    }
    perspective.updateProjectionMatrix();
    renderer.setSize(w, h);
    draw();
  }
  function goto(next: View) {
    view = next;
    const detail = isPerspective(view);
    camera = detail ? perspective : ortho;
    controls.object = camera;
    controls.maxPolarAngle = detail ? Math.PI * 0.68 : Math.PI / 2 - 0.008;
    site.backdrop.visible = sky.visible = horizon.visible = detail;
    if (site.mainlanes.visible !== (view !== "Plan")) {
      site.mainlanes.visible = view !== "Plan";
      renderer.shadowMap.needsUpdate = true;
    }
    scene.background = new T.Color("#192a34");
    scene.fog = detail ? new T.FogExp2(0xe4eff8, 0.0055) : null;
    if (view === "Pole A") {
      camera.position.copy(point([-181, 9], 12));
      controls.target.copy(point([-239, 15], 14.2));
    } else if (view in cameras) {
      const preset = cameras[view as keyof typeof cameras];
      camera.position.fromArray(preset.positionM);
      const look = new T.Vector3().fromArray(preset.direction).normalize();
      controls.target
        .copy(camera.position)
        .addScaledVector(look, view.endsWith("stop") ? 28 : 12);
    } else {
      const x = view === "Southbound" ? -53 : view === "Northbound" ? 63 : 23;
      controls.target.copy(
        view === "Island" ? point([-250, 56], 0) : new T.Vector3(x, 0, 4),
      );
      camera.position
        .copy(controls.target)
        .add(
          view === "Plan"
            ? new T.Vector3(0, 230, 0.001)
            : view === "Island"
              ? new T.Vector3(15, 87, 36)
              : new T.Vector3(-52, 207, 155),
        );
    }
    camera.zoom = 1;
    controls.removeEventListener("change", draw);
    controls.update();
    controls.addEventListener("change", draw);
    resize();
  }
  function show(next: Display) {
    mode = next;
    site.existing.visible = mode !== "proposed";
    site.proposed.visible = mode !== "existing";
    site.pavement.existing.visible = mode !== "changes";
    for (const { mesh, material, phase } of components)
      mesh.material = mode === "changes" ? highlights[phase] : material;
    renderer.shadowMap.needsUpdate = true;
    draw();
  }
  function toggleLabels(on: boolean) {
    labels = on;
    draw();
  }
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  function dispose() {
    observer.disconnect();
    controls.dispose();
    scene.traverse((obj) => {
      if (obj instanceof T.Mesh) {
        obj.geometry.dispose();
        obj.material.map?.dispose();
        obj.material.dispose();
        if (obj instanceof T.InstancedMesh) obj.dispose();
      }
    });
    for (const { material } of components) {
      if (
        material instanceof T.MeshStandardMaterial ||
        material instanceof T.MeshBasicMaterial
      )
        material.map?.dispose();
      material.dispose();
    }
    highlights.existing.dispose();
    highlights.proposed.dispose();
    sun.shadow.dispose();
    renderer.dispose();
    host.replaceChildren();
  }
  return { goto, show, toggleLabels, dispose };
}
