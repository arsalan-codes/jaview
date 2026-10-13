import { chromium } from "@playwright/test";
const BASE = "http://localhost:3000";
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
const page = await ctx.newPage();

// P1: load, register SW, visit dashboard as sara, logout, go offline → dashboard must NOT render
await ctx.request.post(BASE + "/api/auth/login", { data: { email: "sara@malekano.ir", password: "123456789" } });
await page.goto(BASE + "/", { waitUntil: "networkidle" });
await page.waitForTimeout(1500);
const swRegistered = await page.evaluate(async () => {
  const reg = await navigator.serviceWorker.getRegistration();
  return !!reg && (reg.active !== null || reg.waiting !== null || reg.installing !== null);
});
console.log("SW registered:", swRegistered);

await page.goto(BASE + "/dashboard", { waitUntil: "domcontentloaded" });
await page.waitForTimeout(1200);
console.log("dashboard loaded (name visible):", await page.getByText("سارا").first().isVisible().catch(() => false));

// what got cached?
console.log("caches:", await page.evaluate(async () => JSON.stringify(await caches.keys())));
const dashCached = await page.evaluate(async () => {
  for (const name of await caches.keys()) {
    const c = await caches.open(name);
    const m = await c.match("/dashboard");
    if (m) return name;
  }
  return null;
});
console.log("/dashboard cached in:", dashCached);

// logout → purge
await page.evaluate(async () => {
  const { logout } = await import("/_next/static/chunks/app/layout-*.js").catch(() => ({})).then(() => null).catch(() => null);
});
await page.request.post(BASE + "/api/auth/logout");
// simulate client purge path manually (component does this on click)
await page.evaluate(async () => {
  const keys = await caches.keys();
  await Promise.all(keys.filter(k => k.startsWith("malekano-runtime-")).map(k => caches.delete(k)));
});
await ctx.setOffline(true);
await page.goto(BASE + "/dashboard", { waitUntil: "domcontentloaded" }).catch(() => null);
await page.waitForTimeout(800);
const offlineDashText = await page.textContent("body").catch(() => "");
console.log("offline dashboard shows personal content:", offlineDashText.includes("سارا") ? "LEAK!" : "safe (no leak)");
console.log("offline dashboard body snippet:", offlineDashText.replace(/\s+/g, " ").slice(0, 90));

// offline public page still works?
await page.goto(BASE + "/", { waitUntil: "domcontentloaded" }).catch(() => null);
await page.waitForTimeout(500);
const homeText = await page.textContent("body").catch(() => "");
console.log("offline home renders:", homeText.length > 400);
await browser.close();
