import { expect, test, type Page } from "@playwright/test";

import { topmostMarker } from "./helpers";

/**
 * Merged map flow (/map):
 * step 1 — pick province + city; step 2 — the 3D map of that city with
 * property markers; clicking a marker opens the property mini-card.
 * /map3d redirects here (Tehran) so old links keep working.
 *
 * A tall viewport keeps the (long) Radix dropdown fully below the
 * trigger so selecting an option is a plain click — the same action a
 * real user performs, without fighting the popper's transform scroll.
 */
test.use({ viewport: { width: 1440, height: 1600 } });

type DebugManager = {
  map: { loaded: () => boolean };
};

/** Wait until the 3D engine is ready. The DOM overlays (markers, panels)
 *  exist once ready; tile loading continues in the background and must
 *  never fail a test on a slow network. */
async function waitForMapLoaded(page: Page) {
  await expect(page.locator("[data-ready]")).toHaveAttribute(
    "data-ready",
    "true",
    { timeout: 90_000 },
  );
}

async function pickOption(page: Page, comboboxName: string, matcher: RegExp) {
  await page
    .getByRole("combobox", { name: comboboxName, exact: true })
    .click();
  await page.getByRole("option", { name: matcher }).first().click();
}

test.describe("merged city map", () => {
  test.setTimeout(240_000);

  test("picker flow: province → city → 3D map with clickable markers", async ({
    page,
  }) => {
    await page.goto("/map");
    await expect(
      page.getByRole("heading", { name: "نقشه املاک", level: 1 }),
    ).toBeVisible();

    // Step 1 — choose the province.
    await pickOption(page, "استان", /^تهران/);
    // Step 2 — choose the city.
    await pickOption(page, "شهر", /^تهران$/);

    // Step 3 — open the city map (the merged 3D explorer).
    await page.getByRole("button", { name: "نمایش روی نقشه" }).click();
    await expect(page).toHaveURL(/\/map\?city=tehran/);

    await waitForMapLoaded(page);
    await expect(page.locator("canvas.maplibregl-canvas")).toBeVisible();
    await expect(page.getByText("نقشه املاک تهران")).toBeVisible();
    await expect(page.getByRole("link", { name: "تغییر شهر" })).toBeVisible();

    // Clicking a property marker opens the property mini-card.
    const marker = await topmostMarker(page, ".amlak3d-marker");
    await marker.click();
    const card = page.getByRole("complementary", { name: /^ملک: / });
    await expect(card).toBeVisible({ timeout: 30_000 });
    await expect(
      card.getByRole("link", { name: "مشاهده صفحه ملک" }),
    ).toBeVisible();
  });

  test("direct city URL shows the 3D map and its markers", async ({
    page,
  }) => {
    await page.goto("/map?city=tehran");
    await waitForMapLoaded(page);

    const marker = page.locator(".amlak3d-marker").first();
    await expect(marker).toBeVisible({ timeout: 60_000 });
    // The satellite toggle from the old city map lives in the provider select.
    const styleSelect = page.getByRole("combobox", { name: "سبک نقشه" });
    await expect(styleSelect).toBeVisible();
    await expect(styleSelect).toContainText("ماهواره‌ای");
  });

  test("unknown city returns 404", async ({ page }) => {
    const response = await page.goto("/map?city=definitely-not-a-city");
    expect(response?.status()).toBe(404);
  });

  test("/map3d redirects to the merged Tehran view", async ({ page }) => {
    await page.goto("/map3d");
    await expect(page).toHaveURL(/\/map\?city=tehran/);
    await waitForMapLoaded(page);
  });
});
