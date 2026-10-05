import { expect, test } from "@playwright/test";

/**
 * Full listing-creation flow through the 6-step form
 * (login as demo agent → new listing → upload image → submit).
 */
test.describe("listing creation", () => {
  test("agent can create a listing with an image", async ({ page }) => {
    // Login
    await page.goto("/login");
    await page.getByLabel(/ایمیل/).fill("agent@example.com");
    await page.getByLabel(/رمز عبور/).first().fill("123456789");
    await page.getByRole("button", { name: /ورود/ }).click();
    await expect(page).toHaveURL(/\/dashboard/, { timeout: 20_000 });

    // Step 0 — base info
    await page.goto("/dashboard/properties/new");
    await expect(
      page.getByRole("heading", { name: "ثبت آگهی جدید" }),
    ).toBeVisible();

    await page
      .getByLabel(/عنوان آگهی/)
      .fill("آپارتمان تست هشتاده متری در تهرانپارس");
    await page.getByRole("combobox", { name: /نوع معامله را انتخاب کنید/ }).click();
    await page.getByRole("option", { name: "فروش" }).click();
    await page.getByRole("combobox", { name: /نوع ملک را انتخاب کنید/ }).click();
    await page.getByRole("option", { name: "آپارتمان" }).click();
    await page.getByRole("button", { name: /مرحله بعد/ }).click();

    // Step 1 — location
    await page.getByRole("combobox", { name: "استان را انتخاب کنید", exact: true }).click();
    await page.getByRole("option").first().click();
    await expect(
      page.getByRole("combobox", { name: "شهر را انتخاب کنید", exact: true }),
    ).toBeEnabled();
    await page.getByRole("combobox", { name: "شهر را انتخاب کنید", exact: true }).click();
    await page.getByRole("option").first().click();
    await page.getByRole("button", { name: /مرحله بعد/ }).click();

    // Step 2 — details
    await page.getByLabel(/متراژ/).fill("85");
    await page.getByRole("button", { name: /مرحله بعد/ }).click();

    // Step 3 — pricing (SALE → price)
    await page.getByLabel(/قیمت کل/).fill("4500000000");
    await page.getByRole("button", { name: /مرحله بعد/ }).click();

    // Step 4 — amenities + images
    await page
      .locator('input[type="file"]')
      .setInputFiles("public/uploads/seed/scene-01.webp");
    // Wait for the upload to finish and the preview to appear.
    await expect(page.getByText("تصویر اصلی")).toBeVisible({
      timeout: 30_000,
    });
    await page.getByRole("button", { name: /مرحله بعد/ }).click();

    // Step 5 — review & submit
    await page.getByRole("button", { name: /ثبت آگهی/ }).click();

    // Redirected to the listings table with a success toast.
    await expect(page).toHaveURL(/\/dashboard\/properties$/, {
      timeout: 20_000,
    });
    await expect(
      page.getByRole("heading", { name: "آگهی‌های من" }),
    ).toBeVisible();
    await expect(
      page
        .getByRole("link", { name: /آپارتمان تست هشتاده متری/ })
        .first(),
    ).toBeVisible();
  });
});
