import { expect, test, type Page } from "@playwright/test";

/**
 * City map flow (نقشه شهر):
 * step 1 — pick province + city; step 2 — satellite map of that city
 * with pins; clicking a pin opens the property details panel.
 *
 * A tall viewport keeps the (long) Radix dropdown fully below the
 * trigger so selecting an option is a plain click — the same action a
 * real user performs, without fighting the popper's transform scroll.
 */
test.use({ viewport: { width: 1440, height: 1600 } });

async function pickOption(page: Page, comboboxName: string, matcher: RegExp) {
  await page
    .getByRole("combobox", { name: comboboxName, exact: true })
    .click();
  await page.getByRole("option", { name: matcher }).first().click();
}

test.describe("city map", () => {
  test("picker flow: province → city → map with clickable pins", async ({
    page,
  }) => {
    await page.goto("/map");
    await expect(
      page.getByRole("heading", { name: "نقشه شهر", level: 1 }),
    ).toBeVisible();

    // Step 1 — choose the province.
    await pickOption(page, "استان", /^تهران/);
    // Step 2 — choose the city.
    await pickOption(page, "شهر", /^تهران$/);

    // Step 3 — open the city map.
    await page.getByRole("button", { name: "نمایش روی نقشه" }).click();
    await expect(page).toHaveURL(/\/map\?city=tehran/);

    // The satellite map renders with pins.
    await expect(page.locator(".leaflet-container")).toBeVisible();
    const firstPin = page.locator(".leaflet-marker-icon").first();
    await expect(firstPin).toBeVisible();

    // Clicking a pin opens the details panel with a CTA to the listing.
    await firstPin.click();
    await expect(
      page.getByRole("complementary", { name: /جزئیات ملک/ }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "مشاهده جزئیات ملک" }),
    ).toBeVisible();
  });

  test("direct city URL shows map, panel and related properties", async ({
    page,
  }) => {
    await page.goto("/map?city=tehran");
    await expect(page.locator(".leaflet-container")).toBeVisible();

    const pins = page.locator(".leaflet-marker-icon");
    await expect(pins.first()).toBeVisible();
    await pins.first().click();

    await expect(
      page.getByRole("complementary", { name: /جزئیات ملک/ }),
    ).toBeVisible();
    await expect(page.getByText("سایر املاک روی نقشه")).toBeVisible();
  });

  test("unknown city returns 404", async ({ page }) => {
    const response = await page.goto("/map?city=definitely-not-a-city");
    expect(response?.status()).toBe(404);
  });
});
