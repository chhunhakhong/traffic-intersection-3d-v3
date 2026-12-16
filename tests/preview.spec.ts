import { existsSync } from "node:fs";
import { test, expect } from "@playwright/test";
import survey from "../data/trees.json" with { type: "json" };
import type { Scene, Camera, InstancedMesh, Mesh, WebGLRenderer } from "three";

declare global {
  interface Window {
    __THREE_DEVTOOLS__: EventTarget;
    frame: {
      scene: Scene;
      camera: Camera;
      renderer: WebGLRenderer;
      viewport: number[];
    };
  }
}

const failures = new WeakMap<object, string[]>();
test.afterEach(async ({ page }) => {
  expect(failures.get(page)).toEqual([]);
});
test.beforeEach(async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  failures.set(page, errors);
  // Observe actual rendered objects without shipping a test API.
  await page.addInitScript(() => {
    const tools = (window.__THREE_DEVTOOLS__ = new EventTarget());
    tools.addEventListener("observe", (event) => {
      const scene = (event as CustomEvent).detail;
      if (scene.isScene)
        scene.onAfterRender = (
          renderer: WebGLRenderer,
          scene: Scene,
          camera: Camera,
        ) => {
          const gl = renderer.getContext();
          const viewport = Array.from(
            gl.getParameter(gl.VIEWPORT) as Int32Array,
          );
          window.frame = { renderer, scene, camera, viewport };
        };
    });
  });
  await page.goto("/?view=Pole+A");
  await expect(page.getByRole("button", { name: "Pole A" })).toBeEnabled({
    timeout: 20000,
  });
});

test("NAIP pixels register to the plan origin and both junctions", async ({
  page,
}) => {
  const points = await page.evaluate(() => {
    const plane = window.frame.scene.getObjectByName(
      "shared/aerial/NAIP2022",
    ) as Mesh<import("three").PlaneGeometry, import("three").MeshBasicMaterial>;
    const { width, height } = plane.material.map!.image;
    const position = plane.geometry.getAttribute("position");
    const corner = (i: number) =>
      plane.localToWorld(
        plane.position.clone().fromBufferAttribute(position, i),
      );
    const origin = corner(0);
    const right = corner(1).sub(origin);
    const down = corner(2).sub(origin);
    // Upper-left pixel coordinates from the UTM transform in SOURCE_DATA.md.
    return [
      [990.472, 673.433],
      [869.013, 646.625],
      [1130.526, 702.287],
    ].map(([u, v]) => {
      const p = origin
        .clone()
        .addScaledVector(right, u / width)
        .addScaledVector(down, v / height);
      return [p.x / 0.3048, -p.z / 0.3048];
    });
  });
  // Plan feet at the origin, sheet 26 pole A and sheet 27 pole K.
  for (const [i, [x, y]] of [
    [0, 0],
    [-248.3, 41.46],
    [286.1, -43.65],
  ].entries()) {
    expect(points[i][0]).toBeCloseTo(x, 2);
    expect(points[i][1]).toBeCloseTo(y, 2);
  }
});

test("tree dimensions follow the survey and the margin uses registered aerial pixels", async ({
  page,
}) => {
  if (existsSync("data/foliage/branches.webp"))
    await page.waitForFunction(
      () => !!window.frame?.scene.getObjectByName("shared/trees/crowns/pine"),
    );
  const { trees, maxDriftM } = await page.evaluate(() => {
    const { scene } = window.frame;
    const trees: number[][] = [];
    scene.traverseVisible((obj) => {
      if (!obj.name.startsWith("shared/trees/crowns/")) return;
      const mesh = obj as InstancedMesh;
      const matrix = obj.matrix.clone(),
        p = obj.position.clone();
      const vertices = mesh.geometry.getAttribute("position");
      for (let i = 0; i < mesh.count; i++) {
        mesh.getMatrixAt(i, matrix);
        const { x, z } = p.setFromMatrixPosition(matrix);
        let r = 0,
          h = 0;
        for (let j = 0; j < vertices.count; j++) {
          p.fromBufferAttribute(vertices, j).applyMatrix4(matrix);
          h = Math.max(h, p.y);
          r = Math.max(r, Math.hypot(p.x - x, p.z - z));
        }
        trees.push([x, -z, r, h].map((n) => n / 0.3048));
      }
    });
    const aerial = scene.getObjectByName("shared/aerial/NAIP2022") as Mesh;
    const edges = scene.getObjectByName(
      "illustrative/approaches/aerial",
    ) as Mesh;
    const corner = (i: number) =>
      aerial.position
        .clone()
        .fromBufferAttribute(aerial.geometry.attributes.position, i);
    const origin = corner(0),
      right = corner(1).sub(origin),
      down = corner(2).sub(origin);
    const { position, uv } = edges.geometry.attributes;
    let maxDriftM = 0;
    for (let i = 0; i < position.count; i++) {
      const p = origin
        .clone()
        .addScaledVector(right, uv.getX(i))
        .addScaledVector(down, 1 - uv.getY(i));
      maxDriftM = Math.max(
        maxDriftM,
        Math.hypot(p.x - position.getX(i), p.z - position.getZ(i)),
      );
    }
    return { trees, maxDriftM };
  });
  expect(maxDriftM).toBeLessThan(0.001);
  expect(trees).toHaveLength(80);
  for (const { x, y, r, h } of survey.trees)
    expect(
      trees.some((row) =>
        [x, y, r, h].every((v, i) => Math.abs(row[i] - v) < 0.001),
      ),
    ).toBe(true);
});

test("concrete and paint share metre-scale relief with transverse ramp grain", async ({
  page,
}) => {
  const result = await page.evaluate(() => {
    const { scene } = window.frame;
    type Finish = Mesh<
      import("three").BufferGeometry,
      import("three").MeshStandardMaterial
    >;
    const surface = (id: string) => scene.getObjectByName(id) as Finish;
    const road = surface("shared/road").material;
    const ramp = scene.getObjectByName("proposed/ramp/0") as Finish;
    const surfaces = [
      "existing/curb",
      "proposed/curb",
      "proposed/walk",
      "existing/paint/white",
      "proposed/paint/white",
      "proposed/paint/contrast",
    ].map(surface);
    const ramps: number[] = [];
    scene.traverse((object) => {
      if (!object.name.startsWith("proposed/ramp/")) return;
      const mesh = object as Finish;
      surfaces.push(mesh);
      const uv = mesh.geometry.getAttribute("uv");
      ramps.push(Math.abs(uv.getY(0) - uv.getY(1)));
    });
    return {
      shared: surfaces.every(
        ({ material }) =>
          material.normalMap === road.normalMap &&
          material.aoMap === road.aoMap,
      ),
      repeat: road.normalMap!.repeat.toArray(),
      colorSpace: road.normalMap!.colorSpace,
      siteChannel: road.aoMap!.channel,
      ramps,
      paint: surface("proposed/paint/white").material.roughness,
      concrete: ramp.material.roughness,
    };
  });
  expect(result.shared).toBe(true);
  expect(result.repeat).toEqual([1, 1]);
  expect(result.colorSpace).toBe("");
  expect(result.siteChannel).toBe(1);
  expect(result.ramps).toHaveLength(9);
  expect(Math.max(...result.ramps)).toBeLessThan(0.00001);
  expect(result.paint).toBeLessThan(result.concrete);
});

test("curb texture follows height and shared pavement stays fixed in Compare", async ({
  page,
}) => {
  test.setTimeout(90000);
  const spans = await page.evaluate(() =>
    ["existing", "proposed"].map((mode) => {
      const curb = window.frame.scene.getObjectByName(mode + "/curb") as Mesh;
      const { normal, uv } = curb.geometry.attributes;
      const heights = [];
      for (let i = 0; i < normal.count; i++)
        if (Math.abs(normal.getY(i)) < 0.01) heights.push(uv.getY(i));
      return Math.max(...heights) - Math.min(...heights);
    }),
  );
  for (const span of spans) expect(span).toBeCloseTo(0.5 * 0.3048, 5);

  await page.setViewportSize({ width: 1480, height: 860 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  const select = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  await select("Driver");
  // The optional images settle together before street shadows are installed.
  // Compare the same treatment even when the first decode is slow.
  await page.waitForFunction(() => {
    const road = window.frame.scene.getObjectByName("shared/road") as Mesh;
    return (road.material as import("three").Material)
      .customProgramCacheKey()
      .includes("/streetSun");
  });
  // Unpainted foreground across a panel joint, clear of equipment shadows.
  const pavement = () =>
    page.screenshot({ clip: { x: 620, y: 680, width: 160, height: 60 } });
  const proposed = await pavement();
  await select("existing");
  expect((await pavement()).equals(proposed)).toBe(true);
  await select("Compare");
  for (const position of ["35", "65"]) {
    await page.getByLabel("Comparison divider").fill(position);
    expect((await pavement()).equals(proposed)).toBe(true);
  }
});

test("inspect both layouts and reset views", async ({ page }, info) => {
  test.setTimeout(90000);
  const button = (name: string) =>
    page.getByRole("button", {
      name:
        (
          {
            "WB stop": "Driver",
            "SB stop": "Southbound stop",
            "EB stop": "Eastbound stop",
            "NB stop": "Northbound stop",
            "NB walk": "East crossing",
            Channel: "Turn lane",
            Crosswalk: "Pedestrian",
            Plan: "Site plan",
          } as Record<string, string>
        )[name] ?? name,
      exact: true,
    });
  const pins = page.locator(".pin:visible");
  const capture = async (name: string) =>
    page.screenshot({ path: info.outputPath(name + ".png") });
  await expect(pins).toHaveCount(0);
  await capture("pole-a");
  await button("Island").click();
  const padCount = () =>
    page.evaluate(() => {
      let count = 0;
      window.frame.scene.traverseVisible((obj) => {
        if (obj.name.startsWith("proposed/pad/")) count++;
      });
      return count;
    });
  expect(await padCount()).toBe(19);
  await button("existing").click();
  expect(await padCount()).toBe(0);
  await button("proposed").click();
  for (const name of [
    "WB stop",
    "SB stop",
    "Crosswalk",
    "Island",
    "Southbound",
    "Plan",
    "Northbound",
    "Overview",
  ]) {
    if (name === "SB stop") await button("More ▴").click();
    await button(name).click();
    await expect(button(name === "SB stop" ? "More ▴" : name)).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(new URL(page.url()).searchParams.get("view")).toBe(name);
    const { heightFt, calls, visible, probes } = await page.evaluate(() => {
      const { scene, camera, renderer } = window.frame;
      const visible: string[] = [];
      scene.traverseVisible((obj) => {
        if (
          obj.name.startsWith("illustrative/") ||
          obj.name.startsWith("shared/shading/")
        )
          visible.push(obj.name);
      });
      return {
        heightFt: camera.position.y / 0.3048,
        calls: renderer.info.render.calls,
        probes: (
          scene.getObjectByName("shared/bridge/beam") as Mesh<
            import("three").BufferGeometry,
            import("three").Material
          >
        ).material
          .customProgramCacheKey()
          .includes("/daylight/"),
        visible,
      };
    });
    const street = ["WB stop", "SB stop", "Crosswalk"].includes(name);
    expect(visible.includes("illustrative/trees/horizon")).toBe(street);
    expect(visible.includes("illustrative/utilities")).toBe(street);
    expect(visible.includes("illustrative/approaches")).toBe(
      street || name === "Overview",
    );
    expect(visible.includes("shared/shading/columns")).toBe(
      name !== "Plan" && !(street && probes),
    );
    console.log(name, calls, "draw calls");
    expect(
      await page.evaluate(
        () =>
          window.frame.scene.getObjectByName("shared/bridge/SH249")!.visible,
      ),
    ).toBe(name !== "Plan");
    expect(calls).toBeGreaterThan(0);
    expect(calls).toBeLessThan(145);
    if (name.endsWith("stop")) expect(heightFt).toBeCloseTo(3.5, 4);
    await capture(name);
  }
  await expect(pins).toHaveCount(6);
  await button("Labels").click();
  await expect(pins).toHaveCount(0);
  await button("Labels").click();
  await button("existing").click();
  await expect(pins).toHaveCount(4);
  await button("Southbound").click();
  await capture("existing-southbound");
  await button("Island").click();
  await capture("existing-island");
  await button("proposed").click();
  await capture("proposed-island");
});

test("scale, offsets and camera framing on desktop and mobile", async ({
  page,
}, info) => {
  test.setTimeout(60000);
  const measurements = await page.evaluate(() => {
    const { scene } = window.frame;
    function pos(name: string) {
      const obj = scene.getObjectByName("proposed/" + name)!;
      return obj
        .getWorldPosition(obj.position.clone())
        .multiplyScalar(1 / 0.3048);
    }
    return ["R", "S", "T"].map((id) => {
      const h = pos("head/" + id),
        mount = pos("mount/" + id);
      return {
        x: h.x,
        y: -h.z,
        z: h.y,
        offset: Math.hypot(h.x - mount.x, h.z - mount.z),
      };
    });
  });
  for (const [i, [x, y, offset]] of [
    [-228.72, -6.53, 0.714],
    [-232.86, 4.93, 1.043],
    [-236.79, 16.24, 1.511],
  ].entries()) {
    const h = measurements[i];
    expect(h.x).toBeCloseTo(x, 3);
    expect(h.y).toBeCloseTo(y, 3);
    expect(h.z - 0.575).toBeCloseTo(17.5, 3);
    expect(h.offset).toBeCloseTo(offset, 2);
  }
  for (const [width, height] of [
    [1280, 800],
    [844, 390],
    [390, 844],
    [320, 640],
  ]) {
    await page.setViewportSize({ width, height });
    await page.getByRole("button", { name: "Pole A" }).click();
    const bounds = await page.evaluate(() => {
      const { scene, camera } = window.frame;
      const p = camera.position.clone();
      let extent = 0;
      scene.getObjectByName("proposed/pole/A")!.traverse((child) => {
        if (!(child as Mesh).isMesh) return;
        const positions = (child as Mesh).geometry.attributes.position;
        for (let i = 0; i < positions.count; i++) {
          p.fromBufferAttribute(positions, i)
            .applyMatrix4(child.matrixWorld)
            .project(camera);
          extent = Math.max(extent, Math.abs(p.x), Math.abs(p.y));
          if (Math.abs(p.z) > 1) throw Error("Camera clipped equipment");
        }
      });
      return {
        extent,
        overflow: document.documentElement.scrollWidth - window.innerWidth,
      };
    });
    expect(bounds.overflow).toBe(0);
    expect(bounds.extent).toBeLessThan(0.98);
    if (width === 390)
      await page.screenshot({ path: info.outputPath("mobile.png") });
  }
});

test("compare pole callouts, follow shared views and inspect approach cameras", async ({
  page,
}, info) => {
  test.setTimeout(90000);
  const button = (name: string) =>
    page.getByRole("button", {
      name:
        (
          {
            "WB stop": "Driver",
            "SB stop": "Southbound stop",
            "EB stop": "Eastbound stop",
            "NB stop": "Northbound stop",
            "NB walk": "East crossing",
            Channel: "Turn lane",
            Crosswalk: "Pedestrian",
            Plan: "Site plan",
          } as Record<string, string>
        )[name] ?? name,
      exact: true,
    });
  await button("Overview").click();
  await button("changes").click();
  const pins = page.locator(".pin:visible");
  await expect(pins).toHaveCount(10);
  const visibleEquipment = () =>
    page.evaluate(() => {
      const ids: string[] = [];
      window.frame.scene.traverseVisible((obj) => {
        if (
          /^(existing|proposed)\/(curb|pole\/C|head\/C|pedestal\/D|radar\/PR1)$/.test(
            obj.name,
          )
        )
          ids.push(obj.name);
      });
      return ids.sort();
    });
  expect(await visibleEquipment()).toEqual([
    "existing/head/C",
    "existing/pedestal/D",
    "existing/pole/C",
    "proposed/curb",
    "proposed/head/C",
    "proposed/pedestal/D",
    "proposed/pole/C",
    "proposed/radar/PR1",
  ]);
  for (const width of [1280, 390, 320]) {
    await page.setViewportSize({ width, height: 800 });
    await expect
      .poll(async () =>
        pins.evaluateAll((tags) => {
          const boxes = tags.map((tag) => tag.getBoundingClientRect());
          return boxes.every((a, i) =>
            boxes
              .slice(i + 1)
              .every(
                (b) =>
                  a.right <= b.left ||
                  b.right <= a.left ||
                  a.bottom <= b.top ||
                  b.bottom <= a.top,
              ),
          );
        }),
      )
      .toBe(true);
    await page.screenshot({
      path: info.outputPath("changes-" + width + ".png"),
    });
  }
  for (const [condition, sheet] of [
    ["existing", "24"],
    ["proposed", "26"],
  ]) {
    await button("Inspect " + condition + " pole C").click();
    await expect(page.locator("aside")).toContainText(
      condition + " · Sheet " + sheet,
    );
    await button("Close details").click();
  }
  await page.reload();
  await expect(button("changes")).toHaveAttribute("aria-pressed", "true");
  await expect(pins).toHaveCount(10);
  await button("existing").click();
  expect(await visibleEquipment()).toEqual([
    "existing/curb",
    "existing/head/C",
    "existing/pedestal/D",
    "existing/pole/C",
  ]);
  await button("proposed").click();
  expect(await visibleEquipment()).toEqual([
    "proposed/curb",
    "proposed/head/C",
    "proposed/pedestal/D",
    "proposed/pole/C",
    "proposed/radar/PR1",
  ]);
  await page.setViewportSize({ width: 1280, height: 800 });
  for (const name of ["EB stop", "Channel", "NB stop", "NB walk"]) {
    await button("More ▴").click();
    await button(name).click();
    const eye = await page.evaluate(() =>
      window.frame.camera.position.toArray(),
    );
    expect(eye[1]).toBeCloseTo(
      name.endsWith("stop") ? 1.0668 : name === "Channel" ? 1.524 : 1.6764,
      4,
    );
    expect(new URL(page.url()).searchParams.get("view")).toBe(name);
    await page.screenshot({ path: info.outputPath(name + ".png") });
  }
});

test("public tour, comparison, offline-friendly photos and share links", async ({
  page,
  context,
}, info) => {
  test.setTimeout(180000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await expect(button("Overview")).toHaveAttribute("aria-pressed", "true");
  await expect(button("Tools")).toBeEnabled({ timeout: 30000 });
  expect(await page.evaluate(() => window.frame.scene.fog)).toBeNull();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: info.outputPath("mobile-overview.png") });
  await button("▷ Tour").click();
  await button("Next").click();
  await expect(page.locator("aside")).toContainText("2 / 7");
  await button("Exit").click();
  await button("Compare").click();
  await page.getByLabel("Comparison divider").fill("68");
  await page.screenshot({ path: info.outputPath("mobile-compare.png") });
  await button("Tools").click();
  await page.getByLabel("Street photo").selectOption("1503912631573961");
  await expect(page.locator("aside")).toContainText("Street photo");
  await button("Exit photo").click();
  await context.grantPermissions(["clipboard-write", "clipboard-read"]);
  await button("Share").click();
  const shared = new URL(
    await page.evaluate(() => navigator.clipboard.readText()),
  );
  expect(shared.searchParams.get("pose")?.split(",")).toHaveLength(7);
  expect(shared.searchParams.get("divider")).toBe("0.68");
  await page.goto(shared.href);
  await expect(page.getByLabel("Comparison divider")).toHaveValue("68");
  await expect(button("Tools")).toBeEnabled({ timeout: 30000 });
});

test("street photos preserve the crop and register to visible pole landmarks", async ({
  page,
}, info) => {
  test.setTimeout(90000);
  // Picks from the lens-corrected photos, expressed in the bundled image pixels.
  const photos = [
    {
      id: "28581715364843976",
      name: "northbound",
      xyFt: [252.45, 7.15],
      landmarks: [
        { heightFt: 30, pixel: [125, 247.5] },
        { heightFt: 0.5, pixel: [120, 767.5] },
      ],
    },
    {
      id: "1503912631573961",
      name: "southbound",
      xyFt: [-210.95, -10.3],
      landmarks: [
        { heightFt: 30, pixel: [650, 475] },
        { heightFt: 19.5, pixel: [655, 557.5] },
      ],
    },
  ];
  for (const { width, height } of [
    { width: 1480, height: 860 },
    { width: 390, height: 844 },
  ]) {
    await page.setViewportSize({ width, height });
    for (const { id, name, xyFt, landmarks } of photos) {
      await page.goto("/?layout=changes&photo=" + id);
      await expect(page.getByRole("button", { name: "Tools" })).toBeEnabled({
        timeout: 20000,
      });
      await expect
        .poll(() =>
          page.evaluate(() => {
            const background = window.frame?.scene.background;
            return background && "isTexture" in background
              ? [background.image?.width, background.image?.height]
              : [];
          }),
        )
        .toEqual([1920, 960]);
      const frame = await page.evaluate(
        ({ xyFt, landmarks }) => {
          const { camera, viewport } = window.frame;
          return {
            viewport,
            pixels: landmarks.map(({ heightFt }) => {
              const projected = camera.position
                .clone()
                .set(xyFt[0], heightFt, -xyFt[1])
                .multiplyScalar(0.3048)
                .project(camera);
              return [(projected.x + 1) * 960, (1 - projected.y) * 480];
            }),
          };
        },
        { xyFt, landmarks },
      );
      expect(
        Math.abs(frame.viewport[2] - 2 * frame.viewport[3]),
      ).toBeLessThanOrEqual(1);
      for (const [i, [x, y]] of frame.pixels.entries()) {
        const [u, v] = landmarks[i].pixel;
        expect(Math.hypot(x - u, y - v)).toBeLessThan(14);
      }
      await page.screenshot({
        path: info.outputPath(name + "-" + width + ".png"),
      });
    }
  }
});

test("plan overlay follows the existing and proposed layouts", async ({
  page,
}) => {
  test.setTimeout(180000);
  const layout = (name: string) =>
    page
      .getByRole("navigation", { name: "Condition" })
      .getByRole("button", { name, exact: true });
  const tools = page.getByRole("button", { name: "Tools", exact: true });
  const overlay = page.getByLabel("Plan overlay");
  await page.goto("/?view=Plan&layout=existing&labels=off");
  await expect(tools).toBeEnabled({ timeout: 60000 });
  for (const [existing, proposed] of [
    ["24", "26"],
    ["25", "27"],
    ["38", "40"],
    ["39", "41"],
  ]) {
    await tools.click();
    await overlay.selectOption(existing);
    await page.getByLabel(/Opacity/).fill("0.46");
    for (const [name, id] of [
      ["proposed", proposed],
      ["existing", existing],
    ]) {
      await layout(name).click();
      await expect(layout(name)).toHaveAttribute("aria-pressed", "true");
      await expect(page).toHaveURL(new RegExp("sheet=" + id + "&opacity=0.46"));
      await expect(page.locator("aside")).toContainText("Sheet " + id);
    }
  }
  // Compare shows both layouts, so a single sheet would mislabel one side.
  await layout("Compare").click();
  await expect(page).not.toHaveURL(/sheet=/);
});

test("sheet, measurements, equipment, visibility and demo isolation", async ({
  page,
}, info) => {
  test.setTimeout(180000);
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const tools = button("Tools");
  await tools.click();
  await page.getByLabel("Plan overlay").selectOption("40");
  await page.getByLabel(/Opacity/).fill("0.46");
  await button("Measure distance").click();
  await page.mouse.click(470, 310);
  await page.mouse.click(670, 310);
  await expect(page.locator("aside")).toContainText(/ft · [\d.]+ m/);
  await page.screenshot({ path: info.outputPath("measure.png") });
  await button("End measurement").click();
  await tools.click();
  await page
    .getByLabel("Inspect equipment")
    .selectOption("proposed/pedestal/F");
  await expect(page.locator("aside")).toContainText("Faces G");
  await tools.click();
  await page.getByLabel("Inspect equipment").selectOption("proposed/head/R");
  await expect(page.locator("aside")).toContainText("Pole A");
  await tools.click();
  for (const direction of ["EB", "NB", "SB", "WB"]) {
    await page
      .getByLabel("Driver sight lines")
      .selectOption(direction + " stop");
    await expect(page.locator(".results")).toContainText(/ft · \d+°/);
  }
  await button("Night").click();
  await button("Close tools").click();
  await page.screenshot({ path: info.outputPath("night-driver.png") });
  await tools.click();
  await button("Night").click();
  const faces = () =>
    page.evaluate(() => {
      const faces: string[] = [];
      window.frame.scene.traverse((obj) => {
        if (
          obj.name.startsWith("proposed/lenses/") ||
          obj.name === "proposed/pedestrian/demo-crossings"
        )
          faces.push(
            (
              obj as Mesh<
                import("three").BufferGeometry,
                import("three").Material
              >
            ).material.uuid,
          );
      });
      return faces;
    });
  const before = await faces();
  expect(before).toHaveLength(19);
  await page.evaluate(() => {
    performance.now = () => 0;
  });
  await button("Traffic demo").click();
  const running = () =>
    page.evaluate(
      () => window.frame.scene.getObjectByName("illustrative/traffic")!.visible,
    );
  expect(await running()).toBe(true);
  const playing = await faces();
  expect(playing).not.toEqual(before);
  const step = async (seconds: number) => {
    await page.evaluate(async (seconds) => {
      performance.now = () => seconds * 1000;
      await new Promise(requestAnimationFrame);
    }, seconds);
    return faces();
  };
  expect((await step(41)).filter((id, i) => id !== before[i])).toHaveLength(1);
  expect(await step(52)).toEqual(playing);
  await button("Stop demo").click();
  expect(await faces()).toEqual(before);
  expect(await running()).toBe(false);
  await button("existing").click();
  expect(await running()).toBe(false);
});

test("keyboard camera, preview, fullscreen and credited image", async ({
  page,
  context,
}, info) => {
  test.setTimeout(150000);
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const marker = page.locator(".inset g[transform]");
  const initial = await marker.getAttribute("transform");
  const pose = () =>
    page.evaluate(() => [
      ...window.frame.camera.position.toArray(),
      ...window.frame.camera.quaternion.toArray(),
      window.frame.camera.zoom,
    ]);
  const reset = await pose();
  await page.keyboard.press("ArrowRight");
  await expect(marker).not.toHaveAttribute("transform", initial!);
  await page.keyboard.press("=");
  const moved = await pose();
  expect(moved.at(-1)).toBeGreaterThan(1);
  for (const i of [0, 1, 2]) expect(moved[i]).toBeCloseTo(reset[i], 10);
  await button("Location map").click();
  await expect(button("Location map")).toHaveAttribute(
    "aria-expanded",
    "false",
  );
  await button("Compare").click();
  const divider = page.getByLabel("Comparison divider");
  await divider.fill("76");
  await expect(page.locator(".inset")).toHaveClass(/left/);
  const url = page.url();
  await page.keyboard.down("v");
  await expect(button("existing")).toHaveAttribute("aria-pressed", "true");
  await expect(divider).toHaveCount(0);
  await page.evaluate(() => window.dispatchEvent(new Event("blur")));
  await expect(divider).toHaveValue("76");
  await page.keyboard.up("v");
  expect(page.url()).toBe(url);
  expect(await pose()).toEqual(moved);
  await button("Tools").click();
  await button("Hold for Existing").hover();
  await page.mouse.down();
  await expect(divider).toHaveCount(0);
  await page.mouse.move(100, 100);
  await page.mouse.up();
  await expect(divider).toHaveValue("76");
  await button("Close tools").click();
  await context.grantPermissions(["clipboard-write", "clipboard-read"]);
  await button("Share").click();
  const shared = await page.evaluate(() => navigator.clipboard.readText());
  await page.goto(shared);
  await expect(button("Tools")).toBeEnabled({ timeout: 30000 });
  for (const [i, n] of (await pose()).entries())
    expect(n).toBeCloseTo(moved[i], 4);
  await button("Pole A").click();
  expect(await pose()).toEqual(reset);
  await button("Fullscreen").click();
  await expect(page.locator("header")).toHaveCSS("opacity", "0", {
    timeout: 12000,
  });
  await expect(divider).toBeVisible();
  await expect(page.locator(".credits")).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(page.locator("header")).toHaveCSS("opacity", "1");
  await button("Exit fullscreen").click();
  await button("Tools").click();
  await page.getByLabel("Street photo").selectOption("28581715364843976");
  await page.waitForLoadState("networkidle");
  await button("Tools").click();
  const download = page.waitForEvent("download");
  await button("Save PNG").click();
  const png = await download;
  expect(png.suggestedFilename()).toBe("SH249-split.png");
  await png.saveAs(info.outputPath("credited.png"));
});

test("walk ends at the crossing and the demo restores the static equipment", async ({
  page,
}, info) => {
  test.setTimeout(120000);
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const eye = () => page.evaluate(() => window.frame.camera.position.toArray());
  await button("Pedestrian").click();
  const end = await eye();
  await button("Tools").click();
  // Hold the clock so a slow machine still samples the start of the walk.
  await page.evaluate(() => {
    const now = performance.now();
    performance.now = () => now;
  });
  await button("Walk to island").click();
  await expect(page.locator("aside")).toContainText("Illustrative walk");
  await expect.poll(async () => (await eye())[0]).toBeLessThan(end[0] - 10);
  await page.evaluate(() => {
    delete (performance as Partial<Performance>).now;
  });
  await expect(button("Stop walk")).toHaveCount(0, { timeout: 30000 });
  for (const [i, n] of (await eye()).entries())
    expect(n).toBeCloseTo(end[i], 4);
  const materials = () =>
    page.evaluate(() => {
      const hashes: string[] = [];
      window.frame.scene
        .getObjectByName("proposed/pole/A")!
        .parent!.traverse((obj) => {
          if ((obj as Mesh).isMesh)
            hashes.push(
              ((obj as Mesh).material as import("three").Material).uuid,
            );
        });
      return hashes;
    });
  const before = await materials();
  await button("Tools").click();
  await button("Traffic demo").click();
  await expect(page.locator("aside")).toContainText("H/R held red");
  expect(await materials()).not.toEqual(before);
  const kinds = await page.evaluate(() => {
    const ids = new Set<string>();
    window.frame.scene.traverseVisible((obj) => {
      if (obj.name.startsWith("illustrative/body/"))
        ids.add(obj.name.split("/").pop()!);
    });
    return Array.from(ids).sort();
  });
  expect(kinds).toEqual(["pickup", "sedan", "suv"]);
  await page.screenshot({ path: info.outputPath("demo.png") });
  await button("Stop demo").click();
  expect(await materials()).toEqual(before);
  await button("Southbound").click();
  await button("Inspect proposed pole A").click();
  await button("Labels").click();
  await button("Tools").click();
  await button("Night").click();
  await button("Close tools").click();
  await expect(page.locator("aside")).toContainText("Mast pole A");
});

test("low sun uses the same sky and cached shadows across Compare", async ({
  page,
}, info) => {
  test.setTimeout(120000);
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await click("Compare");
  await page.evaluate(() => {
    const { scene } = window.frame;
    const deck = scene.getObjectByName("shared/bridge/deck") as Mesh;
    deck.userData.passes = 0;
    deck.onBeforeShadow = () => deck.userData.passes++;
  });
  const inspect = () =>
    page.evaluate(() => {
      const { scene } = window.frame;
      const sun = scene.children.find(
        (o) => o.type === "DirectionalLight",
      ) as import("three").DirectionalLight;
      const column = scene.getObjectByName("shared/bridge/column") as Mesh;
      const beam = scene.getObjectByName("shared/bridge/beam") as Mesh;
      const finish = (mesh: Mesh) =>
        mesh.material as import("three").MeshStandardMaterial;
      const sky = scene.children.find(
        (o) =>
          ((o as Mesh).material as import("three").ShaderMaterial)?.uniforms
            ?.sunDir,
      ) as Mesh;
      const dir = (sky.material as import("three").ShaderMaterial).uniforms
        .sunDir.value;
      return {
        span: sun.shadow.camera.right * 2,
        passes: scene.getObjectByName("shared/bridge/deck")!.userData.passes,
        aligned: dir.dot(
          sun.position.clone().sub(sun.target.position).normalize(),
        ),
        elevation: dir.y,
        formwork:
          !!finish(column).normalMap &&
          finish(column).normalMap === finish(beam).normalMap &&
          finish(column).map !==
            finish(scene.getObjectByName("proposed/curb") as Mesh).map,
        fittings: scene.getObjectByName("proposed/fittings/A")!.visible,
      };
    });
  const day = await inspect();
  expect(day.formwork).toBe(true);
  expect(day.fittings).toBe(true);
  expect(day.aligned).toBeCloseTo(1);
  await click("Tools");
  await click("Low sun");
  await expect(page).toHaveURL(/low=1/);
  await click("Close tools");
  const low = await inspect();
  expect(low.aligned).toBeCloseTo(1);
  expect(low.elevation).toBeLessThan(day.elevation);
  expect(low.passes).toBe(2);
  for (const position of ["28", "64"])
    await page.getByLabel("Comparison divider").fill(position);
  expect((await inspect()).passes).toBe(low.passes);
  await page.screenshot({ path: info.outputPath("low-split.png") });
  await click("Overview");
  const wide = await inspect();
  expect(wide.span).toBeGreaterThan(day.span);
  expect(wide.fittings).toBe(false);
  expect(wide.passes).toBe(4);
  await click("Tools");
  await click("Night");
  await expect(page).toHaveURL(/night=1/);
  expect(new URL(page.url()).searchParams.has("low")).toBe(false);
});

test("column lightmap covers each face only in matching daylight", async ({
  page,
}) => {
  test.setTimeout(90000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  const baked = () =>
    page.evaluate(() => {
      const { scene } = window.frame;
      const column = scene.getObjectByName("shared/bridge/column") as Mesh<
        import("three").BufferGeometry,
        import("three").MeshStandardMaterial
      >;
      return [!!column.material.lightMap, column.material.vertexColors];
    });
  await click("Compare");
  await expect.poll(baked).toEqual([true, false]);
  const layout = await page.evaluate(() => {
    const { scene } = window.frame;
    const column = scene.getObjectByName("shared/bridge/column") as Mesh<
      import("three").BufferGeometry,
      import("three").MeshStandardMaterial
    >;
    const map = column.material.lightMap!;
    const { uv2, position } = column.geometry.attributes;
    const patches = new Set<number>();
    // Check horizontal winding, padding and height at every quad seam.
    for (let i = 0; i < position.count; i++) {
      const patch = Math.floor(i / 24);
      const u = uv2.getX(i) * 240 - 12 * (patch % 20);
      const v = uv2.getY(i) * 240 - 30 * Math.floor(patch / 20);
      if (
        Math.abs(u - (i % 4 === 0 || i % 4 === 3 ? 3 : 9)) > 0.001 ||
        Math.abs(
          v - 3 - (24 * position.getY(i)) / position.getY(patch * 24 + 23),
        ) > 0.001
      )
        throw Error("Column UV " + i);
      patches.add(patch);
    }
    // The first PNG row lies at the foot. All borders extend their own
    // face, including faces spanning the two capture batch boundaries.
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 240;
    const ctx = canvas.getContext("2d")!;
    ctx.drawImage(map.image as HTMLImageElement, 0, 0);
    const pixels = new Uint32Array(
      ctx.getImageData(0, 0, 240, 240).data.buffer,
    );
    for (const face of patches) {
      const start = 30 * Math.floor(face / 20) * 240 + 12 * (face % 20);
      const values = new Set<number>();
      for (let y = 0; y < 30; y++)
        for (let x = 0; x < 12; x++) {
          const pixel = pixels[start + y * 240 + x];
          const edge =
            start +
            240 * Math.max(3, Math.min(y, 26)) +
            Math.max(3, Math.min(x, 8));
          if (!pixel || pixel !== pixels[edge])
            throw Error("Invalid shaft chart " + face);
          values.add(pixel);
        }
      if (values.size < 2) throw Error("Flat shaft chart " + face);
    }
    return [
      patches.size,
      map.channel,
      map.image.width,
      map.image.height,
      map.flipY,
      map.generateMipmaps,
    ];
  });
  expect(layout).toEqual([37 * 4, 2, 240, 240, false, false]);
  await click("Site plan");
  expect(await baked()).toEqual([false, true]);
  await click("Driver");
  expect(await baked()).toEqual([true, false]);
  await click("Tools");
  await click("Night");
  expect(await baked()).toEqual([false, true]);
  await click("Low sun");
  expect(await baked()).toEqual([false, true]);
  await click("Low sun");
  expect(await baked()).toEqual([true, false]);
});

test("the crossing shares one scan and falls back if its relief is missing", async ({
  page,
}) => {
  test.setTimeout(120000);
  test.skip(
    !["aggregate.webp", "relief.png", "kloofendal.webp"].every((file) =>
      existsSync("data/crossing/" + file),
    ),
    "Optional crossing pack absent",
  );
  const inspect = () =>
    page.evaluate(() => {
      if (!window.frame) return;
      const { scene } = window.frame;
      const sky = scene.children.find(
        (o) =>
          (
            o as Mesh<
              import("three").BufferGeometry,
              import("three").ShaderMaterial
            >
          ).material?.uniforms?.sunDir,
      ) as Mesh<import("three").BufferGeometry, import("three").ShaderMaterial>;
      const surface = (id: string) =>
        (
          scene.getObjectByName(id) as Mesh<
            import("three").BufferGeometry,
            import("three").MeshStandardMaterial
          >
        ).material;
      const scan = [
        "shared/road",
        "existing/curb",
        "proposed/curb",
        "existing/paint/white",
        "proposed/paint/white",
      ].map((id) =>
        surface(id).customProgramCacheKey().includes("/aggregate/"),
      );
      return {
        sky: sky.material.fragmentShader.includes("sampler2D radiance"),
        width: sky.material.uniforms.radiance?.value.image.width,
        scan,
        shared:
          surface("proposed/curb") === surface("existing/curb") &&
          surface("proposed/paint/white") === surface("existing/paint/white"),
        atlas: !!surface("shared/bridge/column").lightMap,
      };
    });
  const full = {
    sky: true,
    width: 4096,
    scan: Array(5).fill(true),
    shared: true,
    atlas: true,
  };
  await expect.poll(inspect, { timeout: 25000 }).toEqual(full);
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  await click("Tools");
  await click("Low sun");
  const sunrise = existsSync("data/presentation/rocky-ridge.webp");
  await expect.poll(inspect, { timeout: 25000 }).toEqual({
    ...full,
    sky: sunrise,
    width: sunrise ? 4096 : undefined,
    atlas: false,
  });
  await click("Low sun");
  expect(await inspect()).toEqual(full);
  await page.route(/\/relief(?:-[\w-]+)?\.png$/, (route) =>
    route.fulfill({ body: "" }),
  );
  await page.goto("/?view=Channel&layout=split");
  await expect
    .poll(inspect, { timeout: 30000 })
    .toEqual({ ...full, scan: Array(5).fill(false) });
});

test("the northbound median shows aggregate and tactile contacts only in street review", async ({
  page,
}) => {
  test.setTimeout(90000);
  test.skip(
    !["aggregate.webp", "relief.png"].every((name) =>
      existsSync("data/crossing/" + name),
    ),
    "Optional scan absent",
  );
  await page.emulateMedia({ reducedMotion: "reduce" });
  // Look down the sheet 41 walk at pad 18. Sample the shadowed interior
  // separately from the surrounding ramp so a missing stud pattern fails.
  await page.goto("/?view=NB+walk&pose=76,1.65,-6,76.7,0,-4.14,1&labels=off");
  await page.waitForFunction(() =>
    window.frame?.scene.getObjectByName("illustrative/shared/trim"),
  );
  const sample = await page.evaluate(() => {
    const { scene, camera, renderer } = window.frame;
    const road = scene.getObjectByName("shared/road") as Mesh;
    const uniforms = (
      renderer.properties.get(road.material as import("three").Material) as {
        uniforms: Record<string, import("three").IUniform>;
      }
    ).uniforms;
    const active = uniforms.streetFinish;
    const centre = scene
      .getObjectByName("proposed/pad/18")!
      .position.clone()
      .project(camera);
    const gl = renderer.getContext();
    const read = (x: number, y: number) => {
      const data = new Uint8Array(64 * 24 * 4);
      gl.readPixels(
        Math.round(((1 + x) * gl.drawingBufferWidth) / 2) - 32,
        Math.round(((1 + y) * gl.drawingBufferHeight) / 2) - 12,
        64,
        24,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        data,
      );
      return data;
    };
    const render = () => {
      renderer.render(scene, camera);
      return [read(centre.x, centre.y), read(0, 0.48)];
    };
    const enabled = active.value;
    active.value = 0;
    const before = render();
    active.value = enabled;
    const change = render().map(
      (pixels, i) =>
        pixels.reduce((sum, v, j) => sum + Math.abs(v - before[i][j]), 0) /
        (64 * 24 * 3),
    );
    return { enabled, change };
  });
  expect(sample.enabled).toBe(1);
  for (const delta of sample.change) expect(delta).toBeGreaterThan(1);
  for (const name of ["changes", "Overview"]) {
    await page.getByRole("button", { name, exact: true }).click();
    expect(
      await page.evaluate(() => {
        const { scene, renderer } = window.frame;
        const road = scene.getObjectByName("shared/road") as Mesh;
        return (
          renderer.properties.get(
            road.material as import("three").Material,
          ) as { uniforms: Record<string, import("three").IUniform> }
        ).uniforms.streetFinish.value;
      }),
    ).toBe(0);
  }
});

test("both approaches share one branch atlas and tolerate a missing pack", async ({
  page,
}) => {
  test.setTimeout(90000);
  test.skip(
    !existsSync("data/foliage/branches.webp"),
    "Optional foliage absent",
  );
  const inspect = () =>
    page.evaluate(() => {
      const { scene } = window.frame;
      const names: string[] = [];
      const maps = new Set();
      let count = 0;
      scene.traverseVisible((obj) => {
        if (obj.name.startsWith("shared/trees/crowns/")) {
          count += (obj as InstancedMesh).count;
          names.push(obj.name.split("/").at(-1)!);
        }
        if (obj.name.includes("/crowns/")) {
          maps.add(
            (
              obj as Mesh<
                import("three").BufferGeometry,
                import("three").MeshLambertMaterial
              >
            ).material.map,
          );
        }
      });
      return {
        names: names.sort(),
        maps: maps.size,
        count,
        lots: !!scene.getObjectByName("illustrative/west/lots"),
        east: !!scene.getObjectByName(
          "illustrative/trees/east/crowns/broadleaf",
        ),
        reflections: (
          (scene.getObjectByName("shared/buildings/glass") as Mesh)
            .material as import("three").Material
        )
          .customProgramCacheKey()
          .includes("west/storefront/"),
        edges: !!scene.getObjectByName("illustrative/west/lot-edges"),
      };
    });
  const detail = {
    names: ["broadleaf", "pine"],
    maps: 1,
    count: 80,
    lots: true,
    east: true,
    reflections: true,
    edges: true,
  };
  await expect.poll(inspect, { timeout: 25000 }).toEqual(detail);
  // The new returns, wheel stops and poles must all stay outside the
  // drawing limit and the gap between the parking rows, in plan feet.
  expect(
    await page.evaluate(() => {
      const edges = window.frame.scene.getObjectByName(
        "illustrative/west/lot-edges",
      ) as InstancedMesh;
      const matrix = edges.matrix.clone();
      for (let i = 0; i < edges.count; i++) {
        edges.getMatrixAt(i, matrix);
        const x = matrix.elements[12],
          w = matrix.elements[0];
        if (x + w / 2 >= -400 || (x + w / 2 > -549 && x - w / 2 < -503))
          return false;
      }
      return edges.count > 0 && edges.count <= edges.instanceMatrix.count;
    }),
  ).toBe(true);
  await page.getByRole("button", { name: "Compare", exact: true }).click();
  expect(await inspect()).toEqual(detail);
  await page.route(/\/branches(?:-[\w-]+)?\.webp$/, (route) =>
    route.fulfill({ body: "" }),
  );
  await page.goto("/?view=WB+stop&layout=split");
  // The street pack adds trim after decoding, even if branches are absent.
  await page.waitForFunction(() =>
    window.frame?.scene.getObjectByName("illustrative/shared/trim"),
  );
  expect(await inspect()).toEqual({
    names: ["0", "1", "2"],
    maps: 1,
    count: 80,
    lots: false,
    east: false,
    reflections: false,
    edges: false,
  });
});

test("bridge daylight is shared in Compare and falls back without the field", async ({
  page,
}) => {
  test.setTimeout(120000);
  test.skip(
    !["data/daylight/indirect.png", "data/crossing/kloofendal.webp"].every(
      (name) => existsSync(name),
    ),
    "Optional daylight pack absent",
  );
  await page.emulateMedia({ reducedMotion: "reduce" });
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  const inspect = () =>
    page.evaluate(() => {
      if (!window.frame) return;
      const { scene, renderer } = window.frame;
      if (!scene.getObjectByName("shared/bridge/beam")) return;
      const material = (name: string) =>
        (
          scene.getObjectByName(name) as Mesh<
            import("three").BufferGeometry,
            import("three").MeshStandardMaterial
          >
        ).material;
      const uniforms = (name: string) =>
        (
          renderer.properties.get(material(name)) as {
            uniforms?: Record<string, import("three").IUniform>;
          }
        ).uniforms;
      const road = uniforms("shared/road");
      const field = road?.bridgeLight?.value;
      return {
        installed: material("shared/bridge/beam")
          .customProgramCacheKey()
          .includes("/daylight/"),
        shared:
          !!field &&
          field === uniforms("shared/bridge/beam")?.bridgeLight?.value &&
          material("existing/curb") === material("proposed/curb"),
        dimensions: field && [
          field.image.width,
          field.image.height,
          field.image.depth,
        ],
        active: road?.bridgeActive?.value,
        decal: scene.getObjectByName("shared/shading/columns")!.visible,
        column: !!material("shared/bridge/column").lightMap,
        crossing: material("shared/road")
          .customProgramCacheKey()
          .includes("/aggregate/"),
      };
    });
  await click("More ▴");
  await click("Eastbound stop");
  await click("Compare");
  const full = {
    installed: true,
    shared: true,
    dimensions: [56, 48, 18],
    active: true,
    decal: false,
    column: true,
    crossing:
      existsSync("data/crossing/relief.png") &&
      existsSync("data/crossing/aggregate.webp"),
  };
  await expect.poll(inspect, { timeout: 30000 }).toEqual(full);
  await click("Tools");
  await click("Low sun");
  expect(await inspect()).toMatchObject({
    active: false,
    decal: true,
    column: false,
  });
  await click("Night");
  expect(await inspect()).toMatchObject({
    active: false,
    decal: true,
    column: false,
  });
  await click("Night");
  await click("Close tools");
  await expect.poll(inspect).toEqual(full);
  await click("Overview");
  expect(await inspect()).toMatchObject({
    active: false,
    decal: true,
    column: true,
  });
  await page.route(/\/indirect(?:-[\w-]+)?\.png$/, (route) =>
    route.fulfill({ body: "" }),
  );
  await page.goto("/?view=EB+stop&layout=split");
  await expect.poll(inspect, { timeout: 30000 }).toMatchObject({
    installed: false,
    shared: false,
    column: true,
    decal: true,
    crossing: full.crossing,
  });
});

test("near shadows cache each layout and isolate moving traffic", async ({
  page,
}) => {
  test.setTimeout(120000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  const state = () =>
    page.evaluate(() => {
      const { renderer, scene } = window.frame;
      const road = scene.getObjectByName("shared/road") as Mesh;
      const u = (
        renderer.properties.get(road.material as import("three").Material) as {
          uniforms?: Record<string, import("three").IUniform>;
        }
      ).uniforms;
      if (!u?.streetDepth) return;
      const parts: string[] = [];
      scene.traverseVisible((o) => {
        if (o.name.endsWith("/trim")) parts.push(o.name);
      });
      return {
        active: u.streetEnabled.value,
        moving: u.trafficEnabled.value,
        sun: u.streetDepth.value.uuid,
        actors: u.trafficDepth.value.uuid,
        resolution: u.streetDepth.value.image.width,
        trafficResolution: u.trafficDepth.value.image.width,
        matrix: u.streetMatrix.value.toArray(),
        parts: parts.sort(),
        draws: scene.userData.nearDraws,
      };
    });
  await click("Pedestrian");
  await expect.poll(state, { timeout: 30000 }).toMatchObject({
    active: true,
    moving: false,
    resolution: 2048,
    parts: ["illustrative/proposed/trim", "illustrative/shared/trim"],
  });
  const proposed = (await state())!;
  await click("existing");
  const existing = (await state())!;
  expect(existing.sun).not.toBe(proposed.sun);
  expect(existing.matrix).toEqual(proposed.matrix);
  expect(existing.parts).toEqual([
    "illustrative/existing/trim",
    "illustrative/shared/trim",
  ]);
  await page.evaluate(() => {
    const { renderer, scene } = window.frame;
    const set = renderer.setRenderTarget.bind(renderer);
    scene.userData.nearDraws = {};
    renderer.setRenderTarget = (target, ...args) => {
      const id = target?.depthTexture?.uuid;
      if (id)
        scene.userData.nearDraws[id] = (scene.userData.nearDraws[id] ?? 0) + 1;
      set(target, ...args);
    };
  });
  await click("Compare");
  await page.getByLabel("Comparison divider").fill("65");
  await click("proposed");
  expect(await state()).toMatchObject({ sun: proposed.sun, draws: {} });
  expect(Object.keys((await state())!.draws)).not.toContain(proposed.sun);
  expect(Object.keys((await state())!.draws)).not.toContain(existing.sun);
  await click("Tools");
  await click("Traffic demo");
  const demo = (await state())!;
  expect(demo.moving).toBe(true);
  expect(demo.trafficResolution).toBe(1024);
  expect(demo.actors).not.toBe(proposed.sun);
  expect(demo.draws[demo.actors]).toBeGreaterThan(0);
  expect(demo.draws[proposed.sun]).toBeUndefined();
  await click("Stop demo");
  expect(await state()).toMatchObject({
    sun: proposed.sun,
    moving: false,
    actors: proposed.sun,
  });
  await click("changes");
  expect(await state()).toMatchObject({ active: false, parts: [] });
  await click("Overview");
  expect(await state()).toMatchObject({ active: false, parts: [] });
});

test("traffic loads nearby types once and keeps the procedural car on a failed download", async ({
  page,
}) => {
  test.setTimeout(90000);
  test.skip(
    !["man-with-backpack", "crew-cab-pickup", "executive-sedan"].every((id) =>
      existsSync("data/traffic/" + id + ".gltf"),
    ),
    "Optional traffic pack absent",
  );
  await page.emulateMedia({ reducedMotion: "reduce" });
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  await click("Pedestrian");
  expect(
    await page.evaluate(() =>
      performance
        .getEntriesByType("resource")
        .some((r) => r.name.endsWith(".gltf")),
    ),
  ).toBe(false);
  let failed = 0;
  await page.route("**/executive-sedan*.gltf", (route) => {
    failed++;
    return route.fulfill({ body: "{}" });
  });
  await page.evaluate(() => {
    performance.now = () => 0;
  });
  const actors = () =>
    page.evaluate(() => {
      const ids: string[] = [];
      window.frame.scene
        .getObjectByName("illustrative/traffic")!
        .traverseVisible((o) => {
          if (o.name.startsWith("illustrative/detail/")) ids.push(o.name);
          if (o.name === "illustrative/procedural") ids.push(o.parent!.name);
        });
      return ids;
    });
  for (let i = 0; i < 2; i++) {
    await click("Tools");
    await click("Traffic demo");
    await expect
      .poll(actors, { timeout: 30000 })
      .toEqual(
        expect.arrayContaining([
          "illustrative/detail/man-with-backpack",
          "illustrative/detail/crew-cab-pickup",
          "illustrative/body/sedan",
        ]),
      );
    await click("Stop demo");
    expect(await actors()).toEqual([]);
  }
  expect(failed).toBe(1);
});

test("presentation reflections are isolated across Compare and reset in daylight", async ({
  page,
}) => {
  test.setTimeout(150000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const click = (name: string) => button(name).click();
  // Exercise the same controls with an unavailable sunset panorama.
  await page.route(/\/rocky-ridge(?:-[\w-]+)?\.webp$/, (r) =>
    r.fulfill({ body: "" }),
  );
  await page.goto("/?view=WB+stop&layout=split&low=1&damp=1&labels=off");
  const state = () =>
    page.evaluate(() => {
      if (!window.frame) return;
      const { scene, renderer } = window.frame;
      const road = scene.getObjectByName("shared/road") as Mesh;
      if (!road) return;
      const u = (
        renderer.properties.get(road.material as import("three").Material) as {
          uniforms?: Record<string, import("three").IUniform>;
        }
      ).uniforms;
      if (!u?.streetDepth) return;
      return {
        damp: u.damp.value,
        map: !!u.roadImage.value,
        near: u.streetEnabled.value,
        shaft: u.shaftStrength?.value,
        lamp: u.streetBias.value === 0,
        lightmap: !!(
          scene.getObjectByName("shared/bridge/column") as Mesh<
            import("three").BufferGeometry,
            import("three").MeshStandardMaterial
          >
        ).material.lightMap,
      };
    });
  await expect.poll(state, { timeout: 45000 }).toMatchObject({
    damp: true,
    map: true,
    near: true,
    shaft: 0,
    lamp: false,
    lightmap: false,
  });
  // Read fixed road patches on opposite sides of both divider positions.
  // Each half must match its own untouched pixels after a divider drag.
  await page.evaluate(() => {
    const { scene, renderer } = window.frame;
    const after = scene.onAfterRender;
    scene.userData.passes = [];
    scene.onAfterRender = function (...args) {
      after.apply(this, args);
      const gl = renderer.getContext();
      const target = renderer.getRenderTarget();
      if (target) {
        scene.userData.passes.push([
          target.width,
          gl.isEnabled(gl.SCISSOR_TEST),
        ]);
      } else {
        scene.userData.patches = [0.2, 0.8].map((x) => {
          const bytes = new Uint8Array(64 * 24 * 4);
          gl.readPixels(
            Math.floor(gl.drawingBufferWidth * x),
            42,
            64,
            24,
            gl.RGBA,
            gl.UNSIGNED_BYTE,
            bytes,
          );
          return bytes.reduce(
            (hash, byte) => Math.imul(hash ^ byte, 16777619),
            2166136261,
          );
        });
      }
    };
  });
  const move = async (position: string) => {
    await page.getByLabel("Comparison divider").fill(position);
    return page.evaluate(() => {
      const data = window.frame.scene.userData;
      return { passes: data.passes.splice(0), patches: data.patches };
    });
  };
  const first = await move("35"),
    second = await move("65");
  expect(first.patches).toHaveLength(2);
  expect(first.patches[0]).not.toBe(first.patches[1]);
  expect(second.patches).toEqual(first.patches);
  expect(second.passes).toEqual([
    [640, false],
    [640, false],
  ]);
  await click("Tools");
  await expect(button("Damp pavement")).toHaveAttribute("aria-pressed", "true");
  await click("Night");
  await expect(page).toHaveURL(/damp=1/);
  expect(await state()).toMatchObject({
    damp: true,
    map: true,
    lamp: true,
    lightmap: false,
  });
  await click("Night");
  expect(await state()).toMatchObject({
    damp: false,
    map: false,
    lamp: false,
    lightmap: true,
  });
  await expect(button("Damp pavement")).toHaveCount(0);
  await expect(page).not.toHaveURL(/damp=/);
});
