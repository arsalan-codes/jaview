import { chromium } from "@playwright/test";
const BASE = "http://localhost:3000";
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
const page = await ctx.newPage();
let badPost = 0;
page.on("request", (r) => { if (r.method() === "POST" && /\/api\/properties$/.test(r.url())) badPost++; });
await ctx.request.post(BASE + "/api/auth/login", { data: { email: "sara@malekano.ir", password: "123456789" } });
await page.goto(BASE + "/dashboard/properties/new", { waitUntil: "domcontentloaded" });
await page.waitForTimeout(1500);
await page.locator("#title").fill("تست نهایی ژست گام ششم");
await page.getByRole("combobox", { name: "نوع معامله را انتخاب کنید", exact: true }).click();
await page.getByRole("option", { name: "فروش" }).first().click();
await page.getByRole("combobox", { name: "نوع ملک را انتخاب کنید", exact: true }).click();
await page.getByRole("option", { name: "آپارتمان" }).first().click();
await page.getByRole("button", { name: "مرحله بعد" }).click(); // →1
await page.waitForTimeout(500);
await page.getByRole("combobox", { name: "استان را انتخاب کنید", exact: true }).click();
await page.getByRole("option", { name: "تهران" }).first().click();
await page.waitForTimeout(600);
await page.getByRole("combobox", { name: "شهر را انتخاب کنید", exact: true }).click();
await page.waitForTimeout(400);
await page.getByRole("option", { name: "تهران" }).first().click();
await page.waitForTimeout(500);
await page.getByRole("button", { name: "مرحله بعد" }).click(); // →2
await page.waitForTimeout(400);
await page.locator("#area").fill("90");
await page.getByRole("button", { name: "مرحله بعد" }).click(); // →3
await page.waitForTimeout(400);
await page.locator("#price").fill("3000000000");
await page.getByRole("button", { name: "مرحله بعد" }).click(); // →4
await page.waitForTimeout(500);
const png = await page.evaluate(() => {
  const c = document.createElement("canvas"); c.width = 640; c.height = 480;
  const g = c.getContext("2d"); g.fillStyle = "#456"; g.fillRect(0, 0, 640, 480);
  return c.toDataURL("image/png").split(",")[1];
});
await page.locator('input[type="file"][accept*="image"]').setInputFiles({ name: "p.png", mimeType: "image/png", buffer: Buffer.from(png, "base64") });
await page.waitForSelector("text=تصاویر آپلود شد", { timeout: 60_000 });
await page.waitForTimeout(800);
await page.getByRole("button", { name: "مرحله بعد" }).click(); // →5 (model)
await page.waitForTimeout(600);
console.log("step5 visible:", await page.getByText("مدل سه‌بعدی ملک").isVisible().catch(() => false));
await page.getByRole("button", { name: "مرحله بعد" }).click(); // →6 (placement)
await page.waitForTimeout(700);
console.log("step6 visible:", await page.getByText("تنظیم مدل روی نقشه").isVisible().catch(() => false));
// the dangerous gesture:
await page.getByRole("button", { name: "مرحله بعد" }).click(); // →7 review
await page.waitForTimeout(900);
console.log("P0 stray POST fired:", badPost, "(must be 0)");
console.log("P0 review visible:", await page.getByText("بازبینی اطلاعات آگهی").isVisible().catch(() => false));
const submitBtn = page.getByRole("button", { name: "ثبت آگهی" });
console.log("P0 submit visible on step7:", await submitBtn.isVisible().catch(() => false));
// deliberate tap submits (gesture starts on the button itself → allowed):
await submitBtn.click();
await page.waitForTimeout(3000);
console.log(" deliberate submit → POST count:", badPost, "| toasts:", JSON.stringify((await page.locator("[data-sonner-toast]").allTextContents()).slice(-2)));
await browser.close();
