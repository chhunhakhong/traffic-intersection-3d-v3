import { test, expect } from "@playwright/test";
test("inspect both layouts and reset views", async ({ page }, info) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  await page.goto("/");
  const pins = page.locator(".pin:visible");
  await expect(pins).toHaveCount(6, { timeout: 15000 });
  await page.screenshot({ path: info.outputPath("overview.png") });
  await page.getByText("existing", { exact: true }).click();
  await expect(pins).toHaveCount(4);
  for (const name of ["Plan", "Northbound", "Southbound", "Overview"]) {
    await page.getByRole("button", { name }).click();
    await expect(page.getByRole("button", { name })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByText("proposed", { exact: true }).click();
  await expect(pins).toHaveCount(6);
  await page.screenshot({ path: info.outputPath("mobile.png") });
  expect(errors).toEqual([]);
});
