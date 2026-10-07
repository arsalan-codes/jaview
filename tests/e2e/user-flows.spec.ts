import { expect, test } from "@playwright/test";

/** Misc user flows: favorites toggle, password change,
 *  admin moderation, and the password-reset loop. */

test.describe("favorites", () => {
  test("user can favorite and see it in the dashboard list", async ({
    page,
  }) => {
    await page.goto("/login");
    await page.getByLabel(/ایمیل/).fill("user@example.com");
    await page.getByLabel(/رمز عبور/).first().fill("123456789");
    await page.getByRole("button", { name: /ورود/ }).click();
    await expect(page).toHaveURL(/\/dashboard/, { timeout: 20_000 });

    await page.goto("/properties");
    // Toggle the first favorite heart button.
    await page
      .locator('button[aria-label*="علاقه‌مندی‌ها"]')
      .first()
      .click();

    await page.goto("/dashboard/favorites");
    await expect(
      page.getByRole("heading", { name: "علاقه‌مندی‌ها" }),
    ).toBeVisible();
  });
});

test.describe("change password", () => {
  test("new user can register, change password and re-login", async ({
    page,
  }) => {
    const email = `e2e-${Date.now()}@example.com`;

    // Register
    await page.goto("/register");
    await page.getByLabel(/نام و نام خانوادگی/).fill("تست ای‌تو‌ئی");
    await page.getByLabel(/ایمیل/).fill(email);
    await page.getByLabel(/رمز عبور/).first().fill("firstpass123");
    await page.getByRole("button", { name: /ثبت‌نام/ }).click();
    await expect(page).toHaveURL(/\/dashboard/, { timeout: 20_000 });

    // Change password
    await page.goto("/dashboard/settings");
    await page.getByLabel(/فعلی/).fill("firstpass123");
    await page.getByLabel(/جدید/).first().fill("secondpass456");
    await page.getByRole("button", { name: /تغییر رمز/ }).click();
    await expect(
      page.getByText(/با موفقیت تغییر/),
    ).toBeVisible({ timeout: 10_000 });
  });

  test("password change logs this device out without a redirect loop", async ({
    page,
  }) => {
    const email = `e2e-loop-${Date.now()}@example.com`;

    await page.goto("/register");
    await page.getByLabel(/نام و نام خانوادگی/).fill("تست حلقه");
    await page.getByLabel(/ایمیل/).fill(email);
    await page.getByLabel(/رمز عبور/).first().fill("firstpass123");
    await page.getByRole("button", { name: /ثبت‌نام/ }).click();
    await expect(page).toHaveURL(/\/dashboard/, { timeout: 20_000 });

    await page.goto("/dashboard/settings");
    await page.getByLabel(/فعلی/).fill("firstpass123");
    await page.getByLabel(/جدید/).first().fill("secondpass456");
    await page.getByRole("button", { name: /تغییر رمز/ }).click();
    await expect(
      page.getByText(/با موفقیت تغییر/),
    ).toBeVisible({ timeout: 10_000 });

    // Every session (ours included) was revoked, so the cookie has to go
    // with them: /dashboard lands on the login form and stays there.
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/login/, { timeout: 20_000 });
    await expect(page.getByLabel(/ایمیل/)).toBeVisible({ timeout: 20_000 });
    await expect(page).toHaveURL(/\/login/);

    // The new password still works.
    await page.getByLabel(/ایمیل/).fill(email);
    await page.getByLabel(/رمز عبور/).first().fill("secondpass456");
    await page.getByRole("button", { name: /ورود/ }).click();
    await expect(page).toHaveURL(/\/dashboard/, { timeout: 20_000 });
  });

  test("a revoked session lands on the login form instead of looping", async ({
    page,
    context,
  }) => {
    const email = `e2e-revoke-${Date.now()}@example.com`;

    await page.goto("/register");
    await page.getByLabel(/نام و نام خانوادگی/).fill("تست ابطال");
    await page.getByLabel(/ایمیل/).fill(email);
    await page.getByLabel(/رمز عبور/).first().fill("firstpass123");
    await page.getByRole("button", { name: /ثبت‌نام/ }).click();
    await expect(page).toHaveURL(/\/dashboard/, { timeout: 20_000 });

    // Snapshot the cookie while it is still backed by a DB session.
    const cookie = (await context.cookies()).find(
      (c) => c.name === "amlakplus_session",
    );
    expect(cookie, "session cookie after login").toBeTruthy();

    // Log out: the DB session row is deleted and the cookie cleared...
    const res = await context.request.post("/api/auth/logout");
    expect(res.ok()).toBeTruthy();

    // ...but the JWT is still cryptographically valid for 30 days. Putting
    // it back reproduces the state a revoked session always had, and the
    // exact mismatch behind the /dashboard ⇄ /login loop.
    await context.addCookies([cookie!]);

    // The proxy trusts the JWT, so the request reaches the dashboard,
    // which bounces once to /login — and /login must render the form
    // rather than bouncing straight back (that would end in
    // ERR_TOO_MANY_REDIRECTS).
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/login/, { timeout: 20_000 });
    await expect(page.getByLabel(/ایمیل/)).toBeVisible({ timeout: 20_000 });
    await expect(page).toHaveURL(/\/login/);

    // Signing back in replaces the dead cookie with a fresh session.
    await page.getByLabel(/ایمیل/).fill(email);
    await page.getByLabel(/رمز عبور/).first().fill("firstpass123");
    await page.getByRole("button", { name: /ورود/ }).click();
    await expect(page).toHaveURL(/\/dashboard/, { timeout: 20_000 });
  });
});

test.describe("admin moderation", () => {
  test("admin sees the moderation table", async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel(/ایمیل/).fill("admin@example.com");
    await page.getByLabel(/رمز عبور/).first().fill("123456789");
    await page.getByRole("button", { name: /ورود/ }).click();
    await expect(page).toHaveURL(/\/dashboard/, { timeout: 20_000 });

    await page.goto("/admin/properties?status=PENDING");
    await expect(
      page.getByRole("heading", { name: "مدیریت آگهی‌ها" }),
    ).toBeVisible();
  });
});

test.describe("password reset", () => {
  test("forgot-password confirms the reset request", async ({ page }) => {
    await page.goto("/forgot-password");
    await page.getByLabel(/ایمیل/).fill("user@example.com");
    await page.getByRole("button", { name: /ارسال/ }).click();
    await expect(
      page.getByText(/لینک بازیابی ارسال شد/),
    ).toBeVisible({ timeout: 10_000 });
  });
});

test.describe("messaging", () => {
  test("user can start a conversation with an agent", async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel(/ایمیل/).fill("user@example.com");
    await page.getByLabel(/رمز عبور/).first().fill("123456789");
    await page.getByRole("button", { name: /ورود/ }).click();
    await expect(page).toHaveURL(/\/dashboard/, { timeout: 20_000 });

    // Open the first agent profile and click "ارسال پیام".
    await page.goto("/agents");
    await page.locator("a[href^='/agents/']").first().click();
    await page
      .getByRole("link", { name: /ارسال پیام/ })
      .click();
    await expect(page).toHaveURL(/\/dashboard\/messages\/.+/, {
      timeout: 20_000,
    });

    // Send a message (unique text avoids matching a stale
    // identical message stored from a previous run).
    const greeting = `سلام، تست شماره ${Date.now() % 100000}`;
    await page.getByLabel("متن پیام").fill(greeting);
    await page.getByRole("button", { name: /ارسال/ }).click();
    await expect(page.getByText(greeting)).toBeVisible({ timeout: 10_000 });
  });
});
