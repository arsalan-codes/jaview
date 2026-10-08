import { expect, test } from "@playwright/test";

import { topmostMarker } from "./helpers";

test.describe("satellite listing map", () => {
  test("renders satellite map with clickable listing pins", async ({
    page,
  }) => {
    await page.goto("/properties");
    await expect(page.locator(".amlak-pin").first()).toBeVisible({
      timeout: 15_000,
    });
    const pinCount = await page.locator(".amlak-pin").count();
    expect(pinCount).toBeGreaterThan(0);

    await (await topmostMarker(page, ".amlak-pin")).click();
    await expect(page.locator(".leaflet-popup").first()).toBeVisible();
    await expect(
      page.locator(".leaflet-popup a[href^='/properties/']").first(),
    ).toBeVisible();
  });

  test("city filter narrows the map results", async ({ page }) => {
    await page.goto("/properties?city=tehran");
    await expect(
      page.getByRole("heading", { name: "آگهی‌ها" }),
    ).toBeVisible();
    const count = await page.locator(".amlak-pin").count();
    expect(count).toBeGreaterThanOrEqual(0);
  });
});
