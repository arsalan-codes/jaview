// TEMP QA script — auth pages audit. DELETE AFTER USE.
import { launch, newContext, VIEWPORTS, OVERFLOW_SCAN, TAP_SCAN, INPUT_SCAN, log, BASE } from "./qa-helper.mjs";

const pages = ["/login", "/register", "/forgot-password"];
const browser = await launch();

for (const vp of VIEWPORTS) {
  const context = await newContext(browser, vp);
  for (const path of pages) {
    const page = await context.newPage();
    try {
      await page.goto(BASE + path, { waitUntil: "networkidle", timeout: 30000 });
      await page.waitForTimeout(500);
      const overflow = await page.evaluate(OVERFLOW_SCAN);
      const inputs = await page.evaluate(INPUT_SCAN);
      const tap = await page.evaluate(TAP_SCAN);
      const layout = await page.evaluate(() => {
        const out = { path: location.pathname };
        const form = document.querySelector("form");
        if (form) {
          const r = form.getBoundingClientRect();
          const cs = getComputedStyle(form);
          out.form = { left: Math.round(r.left), width: Math.round(r.width), height: Math.round(r.height), padding: cs.padding };
          const submit = form.querySelector('button[type="submit"]');
          if (submit) {
            const sr = submit.getBoundingClientRect();
            out.submit = { top: Math.round(sr.top), bottom: Math.round(sr.bottom), h: Math.round(sr.height), w: Math.round(sr.width), fullyInViewport: sr.top >= 0 && sr.bottom <= window.innerHeight };
          }
        }
        const card = document.querySelector("form > div");
        if (card) {
          const r = card.getBoundingClientRect();
          const cs = getComputedStyle(card);
          out.card = { left: Math.round(r.left), width: Math.round(r.width), padding: cs.padding, maxWidth: cs.maxWidth };
        }
        const header = document.querySelector("header");
        if (header) {
          const hr = header.getBoundingClientRect();
          out.header = { h: Math.round(hr.height), bottom: Math.round(hr.bottom), position: getComputedStyle(header).position };
          const main = document.querySelector("main");
          if (main) {
            const mr = main.getBoundingClientRect();
            out.mainTop = Math.round(mr.top);
            out.mainOverlapHeader = mr.top < hr.bottom - 2;
          }
        }
        out.vh = window.innerHeight;
        return out;
      });
      log(`${vp.name} ${path}`, { overflow, inputs, tap, layout });
    } catch (e) {
      log(`${vp.name} ${path} ERROR`, { error: String(e).slice(0, 200) });
    }
    await page.close();
  }
  await context.close();
}
await browser.close();
console.log("\nAUTH AUDIT DONE");
