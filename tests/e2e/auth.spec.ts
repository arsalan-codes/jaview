import { expect, test } from "@playwright/test";

test.describe("auth flows", () => {
  test("dashboard redirects anonymous users to login", async ({ page }) => {
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/login/);
  });

  test("admin redirects anonymous users to login", async ({ page }) => {
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/login/);
  });

  test("login with demo credentials shows dashboard", async ({ page }) => {
    await page.goto("/login");

    await page.getByLabel(/ایمیل/).fill("user@example.com");
    await page.getByLabel(/رمز عبور/).first().fill("123456789");
    await page.getByRole("button", { name: /ورود/ }).click();

    // Login succeeds and lands on the dashboard.
    await expect(page).toHaveURL(/\/dashboard/, { timeout: 20_000 });
    // Time-aware greeting: «صبح بخیر» … «شب بخیر» (all end in خیر).
    await expect(
      page.getByRole("heading", { name: /خیر/ }),
    ).toBeVisible();
  });

  test("login rejects wrong password", async ({ page }) => {
    await page.goto("/login");

    await page.getByLabel(/ایمیل/).fill("user@example.com");
    await page.getByLabel(/رمز عبور/).first().fill("wrong-password");
    await page.getByRole("button", { name: /ورود/ }).click();

    await expect(page.getByText(/نادرست|خطا|مطابقت/)).toBeVisible({
      timeout: 15_000,
    });
  });

  test("agent dashboard displays agent listings", async ({ page }) => {
    await page.goto("/login");

    await page.getByLabel(/ایمیل/).fill("agent@example.com");
    await page.getByLabel(/رمز عبور/).first().fill("123456789");
    await page.getByRole("button", { name: /ورود/ }).click();

    await expect(page).toHaveURL(/\/dashboard/, { timeout: 20_000 });
    await page.goto("/dashboard/properties");
    await expect(
      page.getByRole("heading", { name: "آگهی‌های من" }),
    ).toBeVisible();
  });

  test("admin panel requires admin role", async ({ page }) => {
    await page.goto("/login");

    await page.getByLabel(/ایمیل/).fill("admin@example.com");
    await page.getByLabel(/رمز عبور/).first().fill("123456789");
    await page.getByRole("button", { name: /ورود/ }).click();

    await expect(page).toHaveURL(/\/dashboard/, { timeout: 20_000 });
    await page.goto("/admin");
    await expect(
      page.getByRole("heading", { name: "داشبورد مدیریت" }),
    ).toBeVisible();
  });

  test("login page redirects authed users to dashboard", async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel(/ایمیل/).fill("user@example.com");
    await page.getByLabel(/رمز عبور/).first().fill("123456789");
    await page.getByRole("button", { name: /ورود/ }).click();
    await expect(page).toHaveURL(/\/dashboard/, { timeout: 20_000 });

    await page.goto("/login");
    await expect(page).toHaveURL(/\/dashboard/);
  });
});
