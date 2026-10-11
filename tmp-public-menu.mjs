import { chromium } from "@playwright/test";
const browser = await chromium.launch();

// Authed user on a public page
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
const page = await ctx.newPage();
await ctx.request.post("http://localhost:3000/api/auth/login", {
  data: { email: "sara@malekano.ir", password: "123456789" },
});
await page.goto("http://localhost:3000/", { waitUntil: "domcontentloaded" });
await page.waitForTimeout(1000);
await page.getByRole("button", { name: "باز کردن منو" }).click();
await page.waitForTimeout(500);
const menu = await page.evaluate(() => {
  const dialog = document.querySelector('[role="dialog"]');
  const links = [...dialog.querySelectorAll("a")].map(a => ({
    text: a.textContent?.trim(),
    align: getComputedStyle(a).textAlign,
  }));
  const btn = [...dialog.querySelectorAll("button")].find(b => b.textContent?.includes("خروج"));
  return {
    links,
    logoutAlign: btn ? getComputedStyle(btn).textAlign : null,
    hasName: dialog.textContent.includes("سارا"),
    hasEmail: dialog.textContent.includes("sara@"),
    hasAvatar: Boolean(dialog.querySelector("img, [class*='rounded-full']")),
  };
});
console.log("AUTHED MENU:", JSON.stringify(menu, null, 1));
await browser.close();

// Anonymous
const ctx2 = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
const page2 = await ctx2.newPage();
await page2.goto("http://localhost:3000/", { waitUntil: "domcontentloaded" });
await page2.waitForTimeout(800);
await page2.getByRole("button", { name: "باز کردن منو" }).click();
await page2.waitForTimeout(400);
const anon = await page2.evaluate(() => {
  const dialog = document.querySelector('[role="dialog"]');
  return [...dialog.querySelectorAll("a")].map(a => a.textContent?.trim());
});
console.log("ANON MENU:", JSON.stringify(anon));
await browser.close();
