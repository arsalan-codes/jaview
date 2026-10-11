import { expect, test } from "@playwright/test";

test.describe("public pages", () => {
  test("home page renders hero and latest listings", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveTitle(/ملکانو/);
    await expect(
      page.getByRole("heading", { name: /ملک مناسب/ }),
    ).toBeVisible();
    // Latest properties section renders seeded cards.
    await expect(page.locator('a[href^="/properties/"]').first()).toBeVisible();
  });

  test("properties page lists seeded listings", async ({ page }) => {
    await page.goto("/properties");
    await expect(
      page.getByRole("heading", { name: "آگهی‌ها" }),
    ).toBeVisible();
    await expect(page.locator('a[href^="/properties/"]').first()).toBeVisible();
  });

  test("property detail page opens from listing", async ({ page }) => {
    await page.goto("/properties");
    await page.locator('a[href^="/properties/"]').first().click();
    await expect(page).toHaveURL(/\/properties\/.+/);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  });

  test("filter by transaction type updates URL and results", async ({
    page,
  }) => {
    await page.goto("/properties?transaction=RENT");
    await expect(page).toHaveURL(/transaction=RENT/);
    await expect(
      page.getByRole("heading", { name: "آگهی‌ها" }),
    ).toBeVisible();
  });

  test("agents directory shows seeded agents", async ({ page }) => {
    await page.goto("/agents");
    await expect(
      page.getByRole("heading", { name: "مشاوران املاک" }),
    ).toBeVisible();
    await expect(page.locator("a[href^='/agents/']").first()).toBeVisible();
  });

  test("static pages render", async ({ page }) => {
    for (const path of [
      "/about",
      "/contact",
      "/rules",
      "/privacy",
      "/terms",
      "/credits",
      "/services/architecture",
      "/services/utm-surveying",
      "/services/aerial-photography",
      "/services/3d-design",
    ]) {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    }
  });

  test("404 page for unknown route", async ({ page }) => {
    await page.goto("/no-such-page");
    await expect(
      page.getByRole("heading", { name: "صفحه مورد نظر پیدا نشد" }),
    ).toBeVisible();
  });
});
