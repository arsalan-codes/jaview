import { join } from "node:path";

import { expect, test } from "@playwright/test";

/**
 * The 3D listing journey end to end, across three roles (spec §15–§17,
 * §28, §60):
 *
 *  1. an agent uploads the real GLB fixture, places it on the pin and
 *     confirms both the location and the placement → PENDING;
 *  2. an admin approves it;
 *  3. an anonymous visitor gets the model on a MapLibre canvas — with
 *     its controls, OSM attribution and street/satellite switch — while
 *     a second, WebGL-less context receives the 2D map instead of a
 *     hole where the canvas should be.
 *
 * The GLB is deliberately slowed in flight so «در حال بارگذاری» is
 * observable rather than a race, and so the model's re-application
 * after the style switch is caught in the act.
 */

const GLB = join(process.cwd(), "tests", "e2e", "fixtures", "house.glb");
const IMAGE = join(process.cwd(), "public/uploads/seed/scene-01.webp");
const TITLE = `کاخ سه‌بعدی تست ${Date.now().toString(36)}`;

test.describe("3D model listing", () => {
  test("a real GLB reaches the visitor's screen, and degrades without WebGL", async ({
    page,
    browser,
  }) => {
    test.setTimeout(240_000);

    /* ---------------------------------------------------------------- */
    /* 1) agent — eight steps, real file, confirmed placement            */
    /* ---------------------------------------------------------------- */

    await page.goto("/login");
    await page.getByLabel(/ایمیل/).fill("agent@example.com");
    await page.getByLabel(/رمز عبور/).first().fill("123456789");
    await page.getByRole("button", { name: /ورود/ }).click();
    await expect(page).toHaveURL(/\/dashboard/, { timeout: 20_000 });

    await page.goto("/dashboard/properties/new");

    // ۰ اطلاعات پایه
    await page.getByLabel(/عنوان آگهی/).fill(TITLE);
    await page
      .getByRole("combobox", { name: /نوع معامله را انتخاب کنید/ })
      .click();
    await page.getByRole("option", { name: "فروش" }).click();
    await page.getByRole("combobox", { name: /نوع ملک را انتخاب کنید/ }).click();
    await page.getByRole("option", { name: "آپارتمان" }).click();
    await page.getByRole("button", { name: /مرحله بعد/ }).click();

    // ۱ موقعیت — the pin and its confirmation are what gate publishing
    await page
      .getByRole("combobox", { name: "استان را انتخاب کنید", exact: true })
      .click();
    await page.getByRole("option").first().click();
    await page
      .getByRole("combobox", { name: "شهر را انتخاب کنید", exact: true })
      .click();
    await page.getByRole("option").first().click();
    await page.getByLabel(/عرض جغرافیایی \(دستی\)/).fill("35.7000");
    await page.getByLabel(/طول جغرافیایی \(دستی\)/).fill("51.4000");
    await page
      .getByRole("checkbox", { name: /موقعیت ملک را تأیید می‌کنم/ })
      .check();
    await page.getByRole("button", { name: /مرحله بعد/ }).click();

    // ۲ مشخصات / ۳ قیمت
    await page.getByLabel(/متراژ/).fill("95");
    await page.getByRole("button", { name: /مرحله بعد/ }).click();
    await page.getByLabel(/قیمت کل/).fill("6100000000");
    await page.getByRole("button", { name: /مرحله بعد/ }).click();

    // ۴ امکانات و تصاویر
    await page.locator('input[type="file"]').setInputFiles(IMAGE);
    await expect(page.getByText("تصویر اصلی")).toBeVisible({ timeout: 30_000 });
    await page.getByRole("button", { name: /مرحله بعد/ }).click();

    // ۵ مدل سه‌بعدی — the server validates the real bytes before storing
    await page.locator('input[type="file"]').setInputFiles(GLB);
    await expect(page.getByText("از سوی سرور تأیید شد")).toBeVisible({
      timeout: 60_000,
    });
    await page.getByRole("button", { name: /مرحله بعد/ }).click();

    // ۶ تنظیم روی نقشه — place it, then confirm the transform
    await expect(
      page.getByRole("heading", { name: "تنظیم مدل روی نقشه" }),
    ).toBeVisible();
    await page
      .getByRole("button", { name: "تأیید جای‌گذاری", exact: true })
      .click();
    await expect(
      page.getByRole("button", { name: "جای‌گذاری تأیید شد", exact: true }),
    ).toBeVisible();
    await page.getByRole("button", { name: /مرحله بعد/ }).click();

    // ۷ بازبینی — the gate is satisfied, so no warning banner appears
    await expect(page.getByText(/موقعیت ملک هنوز تأیید نشده است/)).toHaveCount(0);
    // Dispatch the submit exactly once, straight from the page. A real
    // pointer click gets retried by Playwright when the button
    // re-renders mid-action — and a second submit races the first one's
    // redirect. The redirect itself is the criterion.
    await page
      .getByRole("button", { name: /ثبت آگهی/ })
      .evaluate((el) => (el as HTMLButtonElement).click())
      .catch(() => undefined);
    await expect(page).toHaveURL(/\/dashboard\/properties$/, { timeout: 30_000 });

    /* ---------------------------------------------------------------- */
    /* 2) admin — approve                                                */
    /* ---------------------------------------------------------------- */

    await page.context().clearCookies();
    await page.goto("/login");
    await page.getByLabel(/ایمیل/).fill("admin@example.com");
    await page.getByLabel(/رمز عبور/).first().fill("123456789");
    await page.getByRole("button", { name: /ورود/ }).click();
    await expect(page).toHaveURL(/\/dashboard/, { timeout: 20_000 });

    await page.goto("/admin/properties?status=PENDING");
    const row = page
      .getByRole("article")
      .filter({ has: page.getByRole("link", { name: TITLE }) });
    await expect(row).toHaveCount(1);

    // Read the slug while the row still exists — approving refreshes it away.
    const href = await row
      .getByRole("link", { name: TITLE })
      .getAttribute("href");
    expect(href).toMatch(/^\/properties\//);
    const slug = href!.slice("/properties/".length);

    // Same disconnect hazard as above: approving refreshes the row out
    // from under the click, so the toast is what proves the action.
    await row
      .getByRole("button", { name: "تأیید", exact: true })
      .click({ timeout: 5_000 })
      .catch(() => undefined);
    await expect(page.getByText("آگهی تأیید و منتشر شد")).toBeVisible({
      timeout: 15_000,
    });

    /* ---------------------------------------------------------------- */
    /* 3) visitor — the model on a street-level 3D canvas                */
    /* ---------------------------------------------------------------- */

    // A fresh, cookie-less context — and with the service worker off.
    // The agent's context has already run sw.js, whose /uploads rule is
    // cache-first: the preview above put this very GLB into Cache
    // Storage, so a visitor sharing that context would be served from
    // cache with no request at all — nothing to slow down and no
    // observable loading state. Block the SW and the file must take the
    // network like it would for a first-time visitor.
    const visitorContext = await browser.newContext({
      baseURL: "http://localhost:3000",
      serviceWorkers: "block",
    });
    const visitorPage = await visitorContext.newPage();

    // Slow the file in flight: without it the 2 KB fixture is parsed
    // before any assertion could ever observe its loading state.
    await visitorPage.route("**/*.glb", async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 1_500));
      await route.continue();
    });
    const firstModelRequest = visitorPage.waitForResponse((response) =>
      response.url().endsWith(".glb"),
    );

    await visitorPage.goto(`/properties/${slug}`);
    // level 1: the related-properties grid links back to this listing
    // with an <h3> of the very same title.
    await expect(
      visitorPage.getByRole("heading", { level: 1, name: TITLE }),
    ).toBeVisible();

    // The 3D component mounted (the 2D fallback has no such control) …
    await expect(
      visitorPage.getByRole("button", { name: "بازگشت به ملک" }),
    ).toBeVisible({ timeout: 30_000 });

    // … and it is honestly reporting the fetch it is waiting for.
    await expect(
      visitorPage.getByText(/در حال بارگذاری مدل سه‌بعدی/),
    ).toBeVisible({ timeout: 30_000 });
    expect((await firstModelRequest).status()).toBe(200);
    await expect(
      visitorPage.getByText(/در حال بارگذاری مدل سه‌بعدی/),
    ).toBeHidden({ timeout: 30_000 });

    // The map survives whatever the model did — and the model did load.
    await expect(
      visitorPage.getByText(/بارگذاری مدل سه‌بعدی ناموفق بود/),
    ).toHaveCount(0);
    await expect(visitorPage.locator(".maplibregl-canvas")).toBeVisible();
    await expect(visitorPage.locator(".maplibregl-ctrl-attrib")).toContainText(
      "OpenStreetMap",
    );

    // Show/hide is wired to the real layer, not decoration.
    await visitorPage
      .getByRole("button", { name: "پنهان‌کردن مدل سه‌بعدی" })
      .click();
    await expect(
      visitorPage.getByRole("button", { name: "نمایش مدل سه‌بعدی" }),
    ).toBeVisible();
    await visitorPage
      .getByRole("button", { name: "نمایش مدل سه‌بعدی" })
      .click();
    await expect(
      visitorPage.getByRole("button", { name: "پنهان‌کردن مدل سه‌بعدی" }),
    ).toBeVisible();

    /* Street → satellite: the style is swapped underneath the model,
       which must come back rather than vanish with the old style. */
    await visitorPage.getByRole("button", { name: "نمای ماهواره‌ای" }).click();
    await expect(
      visitorPage.getByRole("button", { name: "نمای خیابان" }),
    ).toBeVisible({ timeout: 30_000 });
    await expect(
      visitorPage.getByText(/در حال بارگذاری مدل سه‌بعدی/),
    ).toBeVisible({ timeout: 30_000 });
    await expect(
      visitorPage.getByText(/در حال بارگذاری مدل سه‌بعدی/),
    ).toBeHidden({ timeout: 30_000 });
    await expect(visitorPage.locator(".maplibregl-canvas")).toBeVisible();
    await expect(
      visitorPage.getByText(/بارگذاری مدل سه‌بعدی ناموفق بود/),
    ).toHaveCount(0);

    await visitorContext.close();

    /* ---------------------------------------------------------------- */
    /* 4) the same visitor without WebGL gets a real 2D map, not a hole  */
    /* ---------------------------------------------------------------- */

    const noGlContext = await browser.newContext({
      baseURL: "http://localhost:3000",
    });
    const noGlPage = await noGlContext.newPage();
    await noGlPage.addInitScript({
      content: `(() => {
        const original = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
          if (typeof type === "string" && type.includes("webgl")) return null;
          return original.call(this, type, ...rest);
        };
      })();`,
    });

    await noGlPage.goto(`/properties/${slug}`);
    await expect(
      noGlPage.getByRole("heading", { level: 1, name: TITLE }),
    ).toBeVisible();
    await expect(noGlPage.locator(".leaflet-container")).toBeVisible({
      timeout: 30_000,
    });
    await expect(noGlPage.locator(".maplibregl-canvas")).toHaveCount(0);

    await noGlContext.close();
  });
});
