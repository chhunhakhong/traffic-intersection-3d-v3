import { crossing } from "./crossing";
import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { contacts, lighting, type Lighting } from "./lighting";
import { saveScreenshot } from "./screenshot";
import { demonstration } from "./demonstration";
import { movement, type Travel } from "./movement";
import { approach, review, sightlines, type Sheet, type Photo } from "./review";
import south from "../data/southbound.json";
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

export type Display = Condition | "changes" | "split";
export const isPerspective = (view: View) =>
  view === "Pole A" || view in cameras;
export function createViewer(
  host: HTMLElement,
  site: Awaited<ReturnType<typeof loadSite>>,
  marker: SVGGElement,
  inspect: (phase: Condition, id: string) => void,
  travelled: (travel: Travel) => void,
) {
  const renderer = new T.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  host.append(renderer.domElement);
  const scene = new T.Scene();
  const shading = contacts(site);
  const horizon = new T.Mesh(
    new T.PlaneGeometry(1000, 1000).rotateX(-Math.PI / 2),
    new T.MeshStandardMaterial({ color: "#82925f" }),
  );
  horizon.position.y = -0.12;
  scene.add(site.backdrop, site.base, site.existing, site.proposed, horizon);
  const lights = lighting(renderer, scene, site, draw);
  const { sky } = lights;
  const detailPack =
    import.meta.env.MODE === "procedural"
      ? undefined
      : crossing(renderer, lights, site, draw);
  lights.set("day");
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
      toneMapped: false,
    }),
    proposed: new T.MeshStandardMaterial({
      color: "#15dfbf",
      side: T.DoubleSide,
      toneMapped: false,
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
  let view: View = "Pole A",
    mode: Display = "proposed",
    labels = true;
  const overlay = review(draw);
  let simulation: ReturnType<typeof demonstration> | undefined;
  const photograph = new T.PerspectiveCamera(50, 16 / 9, 0.05, 1000);
  const bridgeDepth = new T.Group();
  const depthOnly = new T.MeshBasicMaterial({
    colorWrite: false,
    side: T.DoubleSide,
  });
  for (const part of site.mainlanes.children) {
    if (!(part instanceof T.Mesh)) continue;
    const mask = new T.Mesh(part.geometry, depthOnly);
    mask.renderOrder = -1;
    bridgeDepth.add(mask);
  }
  bridgeDepth.visible = false;
  scene.add(overlay.group, bridgeDepth);
  let split = 0.5,
    photo: Photo | "" = "",
    animation = 0,
    transition = 0;
  let damp = false;
  function setLighting(preset: Lighting, wet = false) {
    damp = wet && preset !== "day";
    if (detailPack) detailPack.set(preset);
    else lights.set(preset);
    simulation?.night(preset === "night");
    draw();
  }
  function traffic(on: boolean) {
    cancelAnimationFrame(animation);
    if (!on && !simulation) return;
    if (!simulation) {
      simulation = demonstration(site.proposed, async (model) => {
        // Install the same sky and volume hooks before compiling the new
        // variants. Keep playing with the fallback while drivers link them.
        lights.reflect(model);
        detailPack?.traffic(simulation!.group);
        await renderer.compileAsync(model, camera, scene);
      });
      lights.reflect(simulation.group);
      detailPack?.traffic(simulation.group);
      scene.add(simulation.group);
      simulation.night(!!sky.material.uniforms.night.value);
    }
    simulation.group.visible = on;
    const start = performance.now();
    function tick() {
      simulation!.update((performance.now() - start) / 1000, camera.position);
      draw();
      animation = requestAnimationFrame(tick);
    }
    if (on) tick();
    else {
      resetDemo();
      draw();
    }
  }
  function render() {
    const w = host.clientWidth,
      h = host.clientHeight;
    let x = 0,
      y = 0,
      width = w,
      height = h;
    if (photo) {
      width = Math.min(w, h * photograph.aspect);
      height = width / photograph.aspect;
      x = (w - width) / 2;
      y = (h - height) / 2;
      renderer.setViewport(x, y, width, height);
      site.base.visible = false;
      site.pavement.existing.visible = site.pavement.proposed.visible = false;
      sky.visible = horizon.visible = site.backdrop.visible = false;
    }
    for (const mesh of shading.foundations) mesh.visible = !photo;
    const street = camera === perspective && !photo;
    if (street) detailPack?.load();
    lights.focus(street ? camera.position.x : undefined);
    detailPack?.focus(street, camera.position, mode === "changes");
    const submit = (condition: Condition | "changes") => {
      if (condition !== "changes") detailPack?.layout(condition);
      lights.shadows(condition, street, !!photo);
      detailPack?.film.render(
        scene,
        perspective,
        sky,
        damp && street && condition !== "changes",
      );
      renderer.render(scene, photo ? photograph : camera);
    };
    if (mode === "split") {
      renderer.setScissorTest(true);
      for (const before of [true, false]) {
        site.existing.visible = before;
        site.proposed.visible = !before;
        const divider = T.MathUtils.clamp(w * split - x, 0, width);
        renderer.setScissor(
          before ? x : x + divider,
          y,
          before ? divider : width - divider,
          height,
        );
        submit(before ? "existing" : "proposed");
      }
      renderer.setScissorTest(false);
    } else {
      submit(mode);
    }
    if (photo) renderer.setViewport(0, 0, w, h);
  }
  function draw() {
    if (camera === perspective && camera.position.y < 0.25) {
      camera.position.y = 0.25;
      camera.lookAt(controls.target);
    }
    sky.position.copy(camera.position);
    render();
    if (camera === perspective && !photo) {
      const { x, z } = camera.position;
      const direction = camera.getWorldDirection(new T.Vector3());
      const heading = T.MathUtils.radToDeg(
        Math.atan2(direction.x, -direction.z),
      );
      const east = x / 0.3048,
        down = z / 0.3048;
      marker.setAttribute(
        "transform",
        `translate(${east} ${down}) rotate(${heading})`,
      );
      marker.ownerSVGElement!.setAttribute(
        "viewBox",
        [
          Math.min(-400, east - 70),
          Math.min(-227, down - 70),
          Math.max(560, east + 70) - Math.min(-400, east - 70),
          Math.max(240, down + 70) - Math.min(-227, down - 70),
        ].join(" "),
      );
    }
    const placed: { x: number; y: number }[] = [];
    const width = host.clientWidth,
      height = host.clientHeight;
    const gap = window.matchMedia("(max-width: 650px)").matches ? 24 : 28;
    for (const pin of pins) {
      const p = pin.pos.clone().project(camera);
      pin.tag.hidden =
        !labels ||
        !!photo ||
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
  let portrait = false;
  function resize(refresh = true) {
    const w = host.clientWidth,
      h = host.clientHeight;
    if (!w || !h) return;
    const aspect = w / h;
    if (view === "Overview" && portrait !== aspect < 0.88) {
      portrait = !portrait;
      if (!photo) {
        goto(view);
        return;
      }
    }
    const [width, height] =
      view === "Island"
        ? [27, 29]
        : view === "Southbound" || view === "Northbound"
          ? [85, 86]
          : view === "Overview"
            ? aspect < 0.88
              ? [201, 355]
              : [303, 167]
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
      // Preserve the horizontal field of view at 16:9. Prevent extreme
      // vertical distortion while preserving the center ray on phones.
      const tangent = preset.sensorMm / (2 * preset.lensMm);
      perspective.fov = T.MathUtils.radToDeg(
        2 * Math.atan(tangent / T.MathUtils.clamp(aspect, 0.85, 16 / 9)),
      );
    }
    perspective.updateProjectionMatrix();
    renderer.setSize(w, h);
    if (refresh) draw();
  }
  // Street views turn in place. Overhead views keep the orbit controls.
  function look(yaw: number, pitch: number) {
    const offset = camera.position.clone().sub(controls.target);
    const polar = new T.Spherical().setFromVector3(offset);
    polar.theta -= yaw;
    polar.phi = T.MathUtils.clamp(
      polar.phi + pitch,
      0.05,
      controls.maxPolarAngle,
    );
    controls.target.copy(camera.position).sub(offset.setFromSpherical(polar));
    camera.lookAt(controls.target);
  }
  function magnify(factor: number) {
    camera.zoom = T.MathUtils.clamp(
      camera.zoom * factor,
      controls.minZoom,
      controls.maxZoom,
    );
    camera.updateProjectionMatrix();
    draw();
  }
  const mover = movement({
    site,
    camera: perspective,
    target: controls.target,
    phases: () =>
      mode === "existing" || mode === "proposed"
        ? [mode]
        : mode === "changes"
          ? ["proposed"]
          : ["existing", "proposed"],
    look,
    // The traffic loop already draws every frame.
    draw: () => {
      if (!simulation?.group.visible) draw();
    },
    changed: travelled,
  });
  const onStreet = () => camera === perspective && !photo;
  const canvas = renderer.domElement;
  const pointers = new Map<number, { x: number; y: number }>();
  const spread = () => {
    const [a, b] = [...pointers.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  };
  canvas.addEventListener("pointerdown", (e) => {
    if (!onStreet()) return;
    stopMotion();
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener("pointermove", (e) => {
    const from = pointers.get(e.pointerId);
    if (!from || !onStreet()) return;
    const before = pointers.size === 2 ? spread() : 0;
    const dx = e.clientX - from.x,
      dy = e.clientY - from.y;
    from.x = e.clientX;
    from.y = e.clientY;
    if (before) magnify(spread() / before);
    else if (pointers.size === 1) {
      // Keep the grabbed point close to the pointer at any zoom.
      const scale =
        T.MathUtils.degToRad(perspective.fov) /
        (host.clientHeight * camera.zoom);
      look(-dx * scale, dy * scale);
      draw();
    }
  });
  for (const type of ["pointerup", "pointercancel"] as const)
    canvas.addEventListener(type, (e) => pointers.delete(e.pointerId));
  canvas.addEventListener("contextmenu", (e) => {
    if (onStreet()) e.preventDefault();
  });
  canvas.addEventListener(
    "wheel",
    (e) => {
      if (!onStreet()) return;
      e.preventDefault();
      magnify(Math.exp(-T.MathUtils.clamp(e.deltaY, -200, 200) * 0.0012));
    },
    { passive: false },
  );
  // A shared link becomes the starting point until another view is chosen.
  let home: { pose: string; travel: Travel } | undefined;
  let finishWalk: (() => void) | undefined;
  function stopMotion() {
    cancelAnimationFrame(transition);
    finishWalk?.();
    finishWalk = undefined;
  }
  function goto(next: View, smooth = false) {
    stopMotion();
    mover.reset();
    home = undefined;
    const fromSpan = ortho.top / ortho.zoom;
    const from = camera.position.clone(),
      focus = controls.target.clone();
    const previous = camera;
    portrait = host.clientWidth / host.clientHeight < 0.88;
    photo = "";
    bridgeDepth.visible = false;
    site.base.visible = true;
    site.pavement.existing.visible = mode !== "changes";
    site.pavement.proposed.visible = true;
    overlay.measure();
    overlay.sheet("", 0);
    view = next;
    const detail = isPerspective(view);
    controls.enabled = !detail;
    camera = detail ? perspective : ortho;
    controls.object = camera;
    controls.maxPolarAngle = detail ? Math.PI - 0.05 : Math.PI / 2 - 0.008;
    sky.visible = horizon.visible = detail;
    site.street.visible = detail;
    site.backdrop.visible = detail || view === "Overview";
    if (site.mainlanes.visible !== (view !== "Plan")) {
      shading.feet.visible = site.mainlanes.visible = view !== "Plan";
    }
    scene.background = new T.Color("#192a34");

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
              : view === "Overview"
                ? host.clientWidth / host.clientHeight < 0.88
                  ? new T.Vector3(-165, 230, 25)
                  : new T.Vector3(-46, 205, 150)
                : new T.Vector3(-52, 207, 155),
        );
    }
    camera.zoom = 1;
    controls.removeEventListener("change", draw);
    controls.update();
    controls.addEventListener("change", draw);
    const animate =
      smooth && !matchMedia("(prefers-reduced-motion: reduce)").matches;
    const fly = animate && previous === ortho && camera === ortho;
    resize(!fly);
    if (fly) {
      const to = camera.position.clone(),
        target = controls.target.clone();
      const ratio = ortho.top / fromSpan;
      const start = performance.now();
      function step() {
        const t = T.MathUtils.smootherstep(performance.now() - start, 0, 1350);
        ortho.zoom = ratio ** (1 - t);
        ortho.updateProjectionMatrix();
        ortho.position.lerpVectors(from, to, t);
        controls.target.lerpVectors(focus, target, t);
        controls.removeEventListener("change", draw);
        controls.update();
        controls.addEventListener("change", draw);
        draw();
        if (t < 1) transition = requestAnimationFrame(step);
      }
      // The controls can suppress events at identical poses (layout-only step).
      if (
        from.distanceTo(to) < 0.001 &&
        focus.distanceTo(target) < 0.001 &&
        ratio === 1
      )
        draw();
      else step();
    } else if (animate) {
      host.animate([{ opacity: 0.35 }, { opacity: 1 }], {
        duration: 700,
        easing: "ease-out",
      });
    }
  }
  // Both endpoints use the same lens. Bend the walk through the center of
  // the island sidewalk and turn toward the median in the last few metres.
  function walk(done: () => void) {
    finishWalk = done;
    const start = cameras.Channel,
      end = cameras.Crosswalk;
    const sidewalk = south.island.walkFt;
    const midpoint = (a: number, b: number) =>
      point(sidewalk[a], 5).lerp(point(sidewalk[b], 5), 0.5);
    const path = new T.CatmullRomCurve3([
      new T.Vector3().fromArray(start.positionM),
      midpoint(0, 1),
      midpoint(2, 10),
      new T.Vector3().fromArray(end.positionM),
    ]);
    const first = new T.Vector3().fromArray(start.direction);
    const last = new T.Vector3().fromArray(end.direction);
    const begin = performance.now();
    function step() {
      const t = T.MathUtils.clamp((performance.now() - begin) / 16000, 0, 1);
      const fraction = t - (Math.sin(t * 2 * Math.PI) * 0.45) / (2 * Math.PI);
      path.getPointAt(fraction, perspective.position);
      controls.target
        .lerpVectors(first, last, T.MathUtils.smootherstep(fraction, 0.54, 1))
        .normalize()
        .multiplyScalar(12)
        .add(perspective.position);
      controls.update();
      if (t < 1) transition = requestAnimationFrame(step);
      else stopMotion();
    }
    step();
  }
  controls.addEventListener("start", stopMotion);
  function show(next: Display, refresh = true) {
    mode = next;
    site.existing.visible = mode !== "proposed";
    site.proposed.visible = mode !== "existing";
    site.pavement.existing.visible = mode !== "changes";
    for (const { mesh, material, phase } of components)
      mesh.material = mode === "changes" ? highlights[phase] : material;
    if (refresh) draw();
  }
  function toggleLabels(on: boolean) {
    labels = on;
    draw();
  }
  function setPhoto(id: Photo | "") {
    if (!id) {
      goto(view);
      return;
    }
    stopMotion();
    mover.reset();
    photo = id;
    bridgeDepth.visible = true;
    scene.background = overlay.photo(id, photograph);
    controls.enabled = false;
    draw();
  }
  function measure(x: number, y: number) {
    const rect = host.getBoundingClientRect();
    const ray = new T.Raycaster();
    ray.setFromCamera(
      new T.Vector2(
        ((x - rect.left) * 2) / rect.width - 1,
        1 - ((y - rect.top) * 2) / rect.height,
      ),
      camera,
    );
    const p = ray.ray.intersectPlane(
      new T.Plane(new T.Vector3(0, 1, 0)),
      new T.Vector3(),
    );
    if (!p) return "";
    const result = overlay.measure(p);
    draw();
    return result;
  }
  function navigate(key: string) {
    if (photo) return;
    stopMotion();
    const dx = Number(key === "ArrowRight") - Number(key === "ArrowLeft");
    const dy = Number(key === "ArrowUp") - Number(key === "ArrowDown");
    if (!dx && !dy) {
      magnify(key === "-" ? 1 / 1.12 : 1.12);
      return;
    }
    if (camera === perspective) {
      look(dx * 0.065, dy * 0.045);
      draw();
      return;
    } else {
      const right = new T.Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
      const forward = new T.Vector3().crossVectors(camera.up, right);
      const shift = right
        .multiplyScalar(dx)
        .addScaledVector(forward, dy)
        .multiplyScalar((ortho.top * 0.12) / ortho.zoom);
      controls.target.add(shift);
      camera.position.add(shift);
    }
    controls.update();
  }
  function pose(value?: string, travel: Travel = "") {
    if (value) {
      const numbers = value.split(",").map(Number);
      if (
        numbers.length === 7 &&
        numbers.every((n) => Number.isFinite(n) && Math.abs(n) < 1500) &&
        numbers[6] >= 0.45 &&
        numbers[6] <= 30
      ) {
        camera.position.fromArray(numbers);
        controls.target.fromArray(numbers, 3);
        camera.zoom = numbers[6];
        camera.updateProjectionMatrix();
        controls.update();
        if (camera === perspective) {
          mover.reset(travel);
          home = { pose: value, travel };
        }
        draw();
      }
    }
    return [
      ...camera.position.toArray(),
      ...controls.target.toArray(),
      camera.zoom,
    ]
      .map((v) => v.toFixed(5))
      .join(",");
  }
  // A key names a scene object or junction. Plan XY in feet also works.
  function locate(key: string | [number, number], zoom = 5) {
    const anchor =
      typeof key === "string" ? scene.getObjectByName(key) : undefined;
    const center =
      typeof key !== "string"
        ? point(key, 0)
        : key === "south"
          ? point([-180, 0], 0)
          : key === "north"
            ? point([210, 10], 0)
            : anchor?.getWorldPosition(new T.Vector3()).setY(0);
    if (!center) return;
    camera.position.add(center.clone().sub(controls.target));
    controls.target.copy(center);
    camera.zoom = zoom;
    camera.updateProjectionMatrix();
    controls.update();
    draw();
  }
  function visibility() {
    const condition = mode === "existing" ? "existing" : "proposed";
    return sightlines(camera, condition, [site.base, site.hardware[condition]]);
  }
  function approachLines() {
    const condition = mode === "existing" ? "existing" : "proposed";
    if (!(camera instanceof T.PerspectiveCamera)) return [];
    return approach(
      camera,
      condition,
      [site.base, site.hardware[condition]],
      [site.base, site.backdrop],
    );
  }
  function resetDemo() {
    cancelAnimationFrame(animation);
    simulation?.reset();
    for (const { mesh, material } of components)
      if (mesh.name.includes("/lenses/")) mesh.material = material;
  }
  const observer = new ResizeObserver(() => resize());
  observer.observe(host);
  function dispose() {
    mover.stop();
    cancelAnimationFrame(transition);
    cancelAnimationFrame(animation);
    overlay.dispose();
    simulation?.dispose();
    observer.disconnect();
    controls.dispose();
    // The mask borrows the bridge meshes' geometries.
    bridgeDepth.removeFromParent();
    depthOnly.dispose();
    scene.traverse((obj) => {
      if (
        obj instanceof T.Mesh ||
        obj instanceof T.Line ||
        obj instanceof T.Sprite
      ) {
        obj.geometry.dispose();
        obj.material.map?.dispose();
        obj.material.roughnessMap?.dispose();
        obj.material.normalMap?.dispose();
        obj.material.dispose();
        if (obj instanceof T.InstancedMesh) obj.dispose();
        if (obj instanceof T.SkinnedMesh) obj.skeleton.dispose();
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
    detailPack?.dispose();
    lights.dispose();
    renderer.dispose();
    host.replaceChildren();
  }
  return {
    goto,
    walk,
    stopMotion,
    navigate,
    press(key: string) {
      if (!onStreet()) return;
      stopMotion();
      mover.press(key);
    },
    release: mover.release,
    fly() {
      if (!onStreet()) return;
      stopMotion();
      mover.toggleFlight();
    },
    jump(xFt: number, yFt: number) {
      if (!onStreet()) return;
      stopMotion();
      mover.jump(xFt, yFt);
    },
    returnHome() {
      if (!onStreet()) return;
      const start = home;
      goto(view);
      if (start) pose(start.pose, start.travel);
    },
    screenshot(caption: string) {
      render();
      saveScreenshot(
        renderer.domElement,
        mode,
        split,
        photo,
        caption,
        detailPack?.credits(),
        simulation?.group.visible ? simulation.credits() : [],
      );
    },
    show,
    toggleLabels,
    dispose,
    measure,
    pose,
    setLighting,
    traffic,
    visibility,
    locate,
    approachLines,
    setPhoto,
    divide(value: number) {
      split = value;
      draw();
    },
    sheet(id: Sheet | "", opacity: number) {
      overlay.sheet(id, opacity, view !== "Plan");
      draw();
    },
    clearMeasure() {
      overlay.measure();
      draw();
    },
  };
}
