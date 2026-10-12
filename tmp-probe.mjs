import { chromium } from "@playwright/test";
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 360, height: 780 } });
await p.goto("http://localhost:3000/map", { waitUntil: "domcontentloaded" });
await p.waitForSelector("form");
await p.waitForTimeout(1000);
const html = await p.evaluate(() => {
  const form = document.querySelector("form");
  const btns = [...form.querySelectorAll("button")];
  return btns.map(x => ({ aria: x.getAttribute("aria-label"), attrs: [...x.attributes].map(a=>a.name).join(","), text: x.textContent.trim().slice(0,20) }));
});
console.log(JSON.stringify(html, null, 1));
await b.close();
