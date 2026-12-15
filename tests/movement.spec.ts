import { expect, test, type Page } from "@playwright/test";
import type { Camera, Scene, WebGLRenderer } from "three";
import bridge from "../data/bridge.json" with { type: "json" };

const ft = 0.3048;
const eye = 5.5 * ft;
let errors: string[];

test.beforeEach(async ({ page }) => {
  errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.setViewportSize({ width: 1480, height: 860 });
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
          window.frame = { renderer, scene, camera, viewport: [] };
        };
    });
  });
});
test.afterEach(() => expect(errors).toEqual([]));

async function open(page: Page, query: string) {
  await page.goto("/?" + query);
  await expect(
    page.getByRole("button", { name: "Tools", exact: true }),
  ).toBeEnabled({ timeout: 30000 });
}
const at = (page: Page) =>
  page.evaluate(() => window.frame.camera.position.toArray());
// Plan feet and eye height, looking along a plan direction.
function pose(x: number, y: number, up: number, dx: number, dy: number) {
  const p = [x * ft, up, -y * ft];
  return [...p, p[0] + dx * 10, up, p[2] - dy * 10, 1].join(",");
}
async function hold(page: Page, key: string, ms: number) {
  await page.keyboard.down(key);
  await page.waitForTimeout(ms);
  await page.keyboard.up(key);
}
// Hold until the camera arrives, regardless of the renderer's frame rate.
async function holdUntil(
  page: Page,
  key: string,
  arrived: (p: number[]) => boolean,
) {
  await page.keyboard.down(key);
  await expect
    .poll(async () => arrived(await at(page)), { timeout: 60000 })
    .toBe(true);
}
async function settle(page: Page) {
  let last = "";
  await expect
    .poll(
      async () => {
        const now = JSON.stringify(await at(page));
        const same = now === last;
        last = now;
        return same;
      },
      { intervals: [700], timeout: 30000 },
    )
    .toBe(true);
}

test("walk, fly, stop on blur and return to the starting view", async ({
  page,
}, info) => {
  test.setTimeout(120000);
  await open(page, "view=WB+stop");
  const legend = page.locator(".legend");
  await expect(legend).toBeVisible();
  await page.screenshot({ path: info.outputPath("legend.png") });
  const start = await at(page);
  await holdUntil(page, "w", (p) => p[0] < start[0] - 2);
  await page.keyboard.up("w");
  await settle(page);
  const walked = await at(page);
  expect(walked[0]).toBeLessThan(start[0] - 2);
  expect(walked[1]).toBeGreaterThan(eye - 0.01);
  expect(walked[1]).toBeLessThan(eye + 0.17);
  await expect(legend).toBeVisible();
  await expect(page.locator("aside")).toContainText("Walking");

  await page.keyboard.press("f");
  await expect(page.locator("aside")).toContainText("Flying");
  await holdUntil(page, "Space", (p) => p[1] > walked[1] + 2);
  await page.keyboard.up("Space");
  await settle(page);
  const high = (await at(page))[1];
  // Space still flies after a toolbar click instead of repeating it.
  const compare = page.getByRole("button", { name: "Compare" });
  await compare.click();
  await page.getByRole("button", { name: "Controls", exact: true }).click();
  await expect(legend).toHaveCount(0);
  await holdUntil(page, "Space", (p) => p[1] > high + 1);
  await page.keyboard.up("Space");
  await expect(legend).toHaveCount(0);
  await page.keyboard.press("h");
  await expect(legend).toBeVisible();
  await settle(page);
  const top = (await at(page))[1];
  await holdUntil(page, "c", (p) => p[1] < top - 1);
  await page.keyboard.up("c");
  await settle(page);
  await page.screenshot({ path: info.outputPath("fly.png") });

  await page.keyboard.down("a");
  await page.waitForTimeout(400);
  await page.evaluate(() => window.dispatchEvent(new Event("blur")));
  await settle(page);
  await page.keyboard.up("a");

  await page.keyboard.press("r");
  await settle(page);
  for (const [i, n] of (await at(page)).entries())
    expect(n).toBeCloseTo(start[i], 5);
  await expect(page.locator("aside")).not.toContainText("Flying");
});

test("columns, the abutment and the site edge stop the walker", async ({
  page,
}) => {
  test.setTimeout(180000);
  const [x, y] = bridge.bentsFt.C.columns[0];
  // A flat face stops a direct approach.
  await open(page, "view=WB+stop&pose=" + pose(x + 8, y, eye, -1, 0));
  await holdUntil(page, "w", (p) => p[0] / ft < x + 2.7);
  await page.waitForTimeout(2000);
  await page.keyboard.up("w");
  await settle(page);
  expect((await at(page))[0] / ft).toBeCloseTo(x + 1.5 + 0.35 / ft, 1);

  // An angled approach slides along the face and continues past it.
  await open(
    page,
    "view=WB+stop&pose=" + pose(x + 8, y - 2.5, eye, -0.94, 0.34),
  );
  await page.keyboard.down("w");
  for (let passed = false, i = 0; !passed; i++) {
    expect(i).toBeLessThan(150);
    const [a, , b] = await at(page);
    passed = a / ft < x - 4;
    expect(
      Math.max(Math.abs(a / ft - x), Math.abs(-b / ft - y)),
    ).toBeGreaterThan(1.5);
    await page.waitForTimeout(250);
  }
  await page.keyboard.up("w");

  // Run north under the deck toward the closed end of the bridge.
  await open(page, "view=WB+stop&pose=" + pose(-35, 70, eye, 0, 1));
  await page.keyboard.down("Shift");
  const station = (p: number[]) => -p[2] / ft - 0.045 * (p[0] / ft);
  await holdUntil(page, "w", (p) => station(p) > 94);
  await page.waitForTimeout(3000);
  await page.keyboard.up("w");
  await page.keyboard.up("Shift");
  await settle(page);
  const [a, height, b] = await at(page);
  expect(-b / ft - 0.045 * (a / ft)).toBeLessThan(96);
  expect(height).toBeLessThan(eye + 0.2);

  await open(page, "view=WB+stop&pose=" + pose(530, -5, eye, 1, 0));
  await page.keyboard.down("Shift");
  await holdUntil(page, "w", (p) => p[0] / ft > 549);
  await page.waitForTimeout(2000);
  await page.keyboard.up("w");
  await page.keyboard.up("Shift");
  await settle(page);
  expect((await at(page))[0] / ft).toBeLessThanOrEqual(550.01);
});

test("flight stays below the soffit, and landing from above rests on the deck", async ({
  page,
}) => {
  test.setTimeout(120000);
  await open(page, "view=WB+stop&travel=fly&pose=" + pose(5, 15, 2, 0, 1));
  await holdUntil(page, "Space", (p) => p[1] > 4);
  await page.waitForTimeout(3000);
  await page.keyboard.up("Space");
  await settle(page);
  expect((await at(page))[1]).toBeLessThan(15 * ft);

  await open(page, "view=WB+stop&travel=fly&pose=" + pose(5, 15, 20, 0, 1));
  await page.keyboard.press("f");
  await settle(page);
  const height = (await at(page))[1];
  const deckFt = bridge.profileFt.find(([s]) => s === 10)![1];
  expect(height).toBeCloseTo(deckFt * ft + eye, 2);
});

test("enter from overhead, jump on the map, look and share the position", async ({
  page,
  context,
}, info) => {
  test.setTimeout(150000);
  await open(page, "view=Overview");
  await page.screenshot({ path: info.outputPath("overview.png") });
  await hold(page, "w", 900);
  await settle(page);
  await expect(page.locator("aside")).toContainText("Walking");
  expect((await at(page))[1]).toBeLessThan(eye + 0.2);

  const before = await at(page);
  await page.locator(".inset svg").click({ position: { x: 150, y: 50 } });
  await expect.poll(async () => (await at(page))[0]).toBeGreaterThan(before[0]);
  const jumped = await at(page);
  const facing = () =>
    page.evaluate(() => window.frame.camera.quaternion.toArray());
  const heading = await facing();
  await page.mouse.move(700, 350);
  await page.mouse.down();
  await page.mouse.move(850, 380, { steps: 3 });
  await page.mouse.up();
  expect(await at(page)).toEqual(jumped);
  expect(await facing()).not.toEqual(heading);

  await context.grantPermissions(["clipboard-write", "clipboard-read"]);
  await page.getByRole("button", { name: "Share", exact: true }).click();
  const link = await page.evaluate(() => navigator.clipboard.readText());
  expect(new URL(link).searchParams.get("travel")).toBe("walk");
  await page.goto(link);
  await expect(page.locator("aside")).toContainText("Walking", {
    timeout: 30000,
  });
  for (const [i, n] of (await at(page)).entries())
    expect(n).toBeCloseTo(jumped[i], 4);
});

test("movement keys keep an open plan sheet and the running demo", async ({
  page,
}) => {
  test.setTimeout(120000);
  await open(page, "view=Plan&sheet=40");
  const before = await at(page);
  await page.keyboard.press("d");
  await expect.poll(async () => (await at(page))[0]).toBeGreaterThan(before[0]);
  expect(new URL(page.url()).searchParams.get("sheet")).toBe("40");

  await open(page, "view=Southbound");
  await page.getByRole("button", { name: "Tools", exact: true }).click();
  await page.getByRole("button", { name: "Traffic demo" }).click();
  await hold(page, "w", 900);
  expect((await at(page))[1]).toBeLessThan(3);
  expect(
    await page.evaluate(
      () => window.frame.scene.getObjectByName("illustrative/traffic")!.visible,
    ),
  ).toBe(true);
});
