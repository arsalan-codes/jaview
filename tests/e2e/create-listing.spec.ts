import { expect, test } from "@playwright/test";

/**
 * Full listing-creation flow through the 8-step form
 * (login as demo agent → new listing → upload image → confirm the
 * location → submit).
 *
 * The map and the manual coordinate fields are two views of one state,
 * so the test can drive the pin through the inputs — no tile network
 * round-trip required — and the confirmation checkbox only unlocks once
 * a point exists.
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

    // Step 1 — location: pick the city, place a pin, confirm it.
    // Publishing is gated on that confirmation (see handleFormSubmit).
    await page.getByRole("combobox", { name: "استان را انتخاب کنید", exact: true }).click();
    await page.getByRole("option").first().click();
    await expect(
      page.getByRole("combobox", { name: "شهر را انتخاب کنید", exact: true }),
    ).toBeEnabled();
    await page.getByRole("combobox", { name: "شهر را انتخاب کنید", exact: true }).click();
    await page.getByRole("option").first().click();

    await page.getByLabel(/عرض جغرافیایی \(دستی\)/).fill("35.7000");
    await page.getByLabel(/طول جغرافیایی \(دستی\)/).fill("51.4000");
    await expect(
      page.getByRole("checkbox", { name: /موقعیت ملک را تأیید می‌کنم/ }),
    ).toBeEnabled();
    await page
      .getByRole("checkbox", { name: /موقعیت ملک را تأیید می‌کنم/ })
      .check();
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

    // Step 5 — 3D model (optional: no file, carry on)
    await expect(page.getByRole("heading", { name: "مدل سه‌بعدی ملک" })).toBeVisible();
    await page.getByRole("button", { name: /مرحله بعد/ }).click();

    // Step 6 — placement (nothing to place without a file)
    await expect(
      page.getByRole("heading", { name: "تنظیم مدل روی نقشه" }),
    ).toBeVisible();
    await page.getByRole("button", { name: /مرحله بعد/ }).click();

    // Step 7 — review & submit. The location gate must be satisfied, so
    // no blocking banner is shown.
    await expect(
      page.getByText(/موقعیت ملک هنوز تأیید نشده است/),
    ).toHaveCount(0);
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
