import { chromium } from "@playwright/test";
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
p.on("pageerror", e => console.log("PAGEERROR:", String(e).slice(0,120)));
await p.goto("http://localhost:3000/map", { waitUntil: "domcontentloaded" });
await p.waitForSelector("form");
await p.waitForTimeout(1000);
await p.locator("form button[role='combobox']").nth(0).click();
await p.waitForSelector("[data-radix-popper-content-wrapper] [role='listbox']");
await p.locator("[data-radix-popper-content-wrapper] [role='option']", { hasText: "فارس" }).first().click();
await p.waitForTimeout(600);
console.log("prov:", await p.locator("form button[role='combobox']").nth(0).textContent());
const cnt = await p.locator("form button[role='combobox']").count();
console.log("combobox count:", cnt);
const cityT = p.locator("form button[role='combobox']").nth(1);
console.log("city label:", (await cityT.textContent().catch(e=>("ERR:"+String(e).split('\n')[0]))));
console.log("city aria-disabled:", await cityT.getAttribute("aria-disabled").catch(()=>null));
await cityT.click({ timeout: 6000 }).catch(e => console.log("city click ERR:", String(e).split('\n')[0]));
await p.waitForTimeout(800);
const popup = await p.evaluate(() => {
  const w = document.querySelector("[data-radix-popper-content-wrapper]");
  if (!w) return { open: false };
  const items = [...w.querySelectorAll("[role='option']")];
  const wr = w.getBoundingClientRect();
  return { open: true, n: items.length, top: Math.round(wr.top), bottom: Math.round(wr.bottom), h: Math.round(wr.height),
    first: items[0]?.textContent.trim(), last: items.at(-1)?.textContent.trim(),
    scrollable: (() => { const v = w.querySelector("[data-radix-select-viewport]"); return v ? { c: v.clientHeight, s: v.scrollHeight } : null; })() };
});
console.log("city popup:", JSON.stringify(popup));
// try to click the last option
if (popup.open) {
  const lastBox = await p.locator("[data-radix-popper-content-wrapper] [role='option']").last().boundingBox().catch(() => null);
  console.log("last option box:", JSON.stringify(lastBox), "winH:", 844);
  // swipe test inside visible part of popup
  const cdp = await p.context().newCDPSession(p);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: 195, y: 500 }] });
  for (let i=1;i<=10;i++){ await cdp.send("Input.dispatchTouchEvent", { type:"touchMove", touchPoints:[{ x:195, y:500-i*26 }]}); await p.waitForTimeout(16); }
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await p.waitForTimeout(400);
  const st = await p.evaluate(() => { const v = document.querySelector("[data-radix-select-viewport]"); return v ? { scrollTop: v.scrollTop, scrollH: v.scrollHeight, clientH: v.clientHeight, popupOpen: !!document.querySelector("[data-radix-popper-content-wrapper]") } : { popupOpen: false }; });
  console.log("after swipe:", JSON.stringify(st));
}
await b.close();
