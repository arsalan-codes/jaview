/**
 * AUDIT 02 — /map picker: big-province city popup (فارس, 29 cities),
 * popular-city cards, form button, screenshots. Report-only.
 */
import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";

const BASE = "http://localhost:3000";
mkdirSync("/tmp/opencode/shots", { recursive: true });
const out = [];
const log = (o) => {
  out.push(o);
  console.log(JSON.stringify(o, null, 2));
};

async function measureListbox(page) {
  return page.evaluate(() => {
    const el = document.querySelector('[role="listbox"]');
    if (!el) return null;
    const cs = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    const viewport = el.querySelector("[data-radix-select-viewport]");
    return {
      rect: { x: r.x, y: r.y, w: r.width, h: r.height },
      maxHeight: cs.maxHeight,
      overflowY: cs.overflowY,
      scrollHeight: el.scrollHeight,
      clientHeight: el.clientHeight,
      optionCount: el.querySelectorAll('[role="option"]').length,
      viewportScrollHeight: viewport?.scrollHeight,
      viewportClientHeight: viewport?.clientHeight,
      viewportScrollTop: viewport?.scrollTop,
    };
  });
}

async function touchSwipe(page, fromX, fromY, toX, toY, steps = 14) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [{ x: fromX, y: fromY }],
  });
  for (let i = 1; i <= steps; i++) {
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [
        {
          x: fromX + ((toX - fromX) * i) / steps,
          y: fromY + ((toY - fromY) * i) / steps,
        },
      ],
    });
    await page.waitForTimeout(14);
  }
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await cdp.detach();
  await page.waitForTimeout(300);
}

const browser = await chromium.launch();

/* ---------- A) 360x780: فارس (29 cities) popup + cards ---------- */
{
  const ctx = await browser.newContext({
    viewport: { width: 360, height: 780 },
    isMobile: true,
    hasTouch: true,
    locale: "fa-IR",
  });
  const page = await ctx.newPage();
  await page.goto(`${BASE}/map`, { waitUntil: "domcontentloaded" });
  await page.waitForLoadState("networkidle", { timeout: 30000 }).catch(() => {});

  // cards + form measurements
  const cards = await page.evaluate(() => {
    const els = Array.from(document.querySelectorAll('a[href^="/map?city="]'));
    return els.slice(0, 12).map((el) => {
      const r = el.getBoundingClientRect();
      return {
        name: el.querySelector("p")?.textContent?.trim(),
        w: Math.round(r.width),
        h: Math.round(r.height),
        x: Math.round(r.x),
        y: Math.round(r.y),
        hasImg: !!el.querySelector("img"),
        imgLoaded: el
          .querySelector("img")
          ?.getAttribute("data-nimg") === undefined,
        imgComplete: el.querySelector("img")?.complete ?? null,
        imgNatural: el.querySelector("img")?.naturalWidth ?? null,
        imgRect: el.querySelector("img")
          ? (() => {
              const ir = el.querySelector("img").getBoundingClientRect();
              return { w: Math.round(ir.width), h: Math.round(ir.height) };
            })()
          : null,
      };
    });
  });
  log({ tag: "popular cards @360", cards });

  const overlaps = await page.evaluate(() => {
    const els = Array.from(
      document.querySelectorAll('a[href^="/map?city="]'),
    ).slice(0, 12);
    const bad = [];
    for (let i = 0; i < els.length; i++)
      for (let j = i + 1; j < els.length; j++) {
        const a = els[i].getBoundingClientRect();
        const b = els[j].getBoundingClientRect();
        const ox = Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left));
        const oy = Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
        if (ox > 2 && oy > 2)
          bad.push({
            a: els[i].querySelector("p")?.textContent,
            b: els[j].querySelector("p")?.textContent,
            ox,
            oy,
          });
      }
    return bad;
  });
  log({ tag: "card overlaps @360", overlaps });

  const submitBtn = await page
    .locator('button:has-text("نمایش روی نقشه")')
    .first()
    .boundingBox();
  log({ tag: "submit button box @360", submitBtn });

  const labelAssoc = await page.evaluate(() => {
    const lp = document.getElementById("picker-province");
    const lc = document.getElementById("picker-city");
    return {
      pickerProvinceLabelTargetExists: !!lp,
      pickerCityLabelTargetExists: !!lc,
      triggerAriaLabels: Array.from(
        document.querySelectorAll('button[role="combobox"]'),
      ).map((b) => b.getAttribute("aria-label")),
    };
  });
  log({ tag: "label/trigger association", labelAssoc });

  // open فارس
  await page.locator('button[role="combobox"][aria-label="استان"]').tap();
  await page.locator('[role="listbox"]').waitFor({ timeout: 8000 });
  await page.waitForTimeout(300);
  // فارس is 6th option — visible? tap it
  const fars = page.locator('[role="listbox"] [role="option"]', { hasText: "فارس" }).first();
  await fars.tap().catch(async () => {
    await page.keyboard.press("Escape");
  });
  await page.waitForTimeout(400);

  await page.locator('button[role="combobox"][aria-label="شهر"]').tap();
  await page.locator('[role="listbox"]').waitFor({ timeout: 8000 });
  await page.waitForTimeout(300);
  const cityList = await measureListbox(page);
  log({ tag: "city listbox فارس(29) @360x780", cityList });
  await page.screenshot({ path: "/tmp/opencode/shots/02-fars-city-popup-360.png" });

  // visible option count (fully inside viewport)
  const visibleOpts = await page.evaluate(() => {
    const vw = window.visualViewport.height;
    return Array.from(document.querySelectorAll('[role="listbox"] [role="option"]'))
      .map((o, i) => {
        const r = o.getBoundingClientRect();
        return { i, text: o.textContent.trim().slice(0, 18), top: Math.round(r.top), bottom: Math.round(r.bottom), fullyVisible: r.top >= 0 && r.bottom <= vw };
      });
  });
  log({ tag: "option visibility @360", fullyVisible: visibleOpts.filter((o) => o.fullyVisible).map((o) => `${o.i}:${o.text}`), first: visibleOpts[0], last: visibleOpts[visibleOpts.length - 1] });

  // swipe INSIDE the visible part of the popup (up = scroll down)
  const lb = await page.locator('[role="listbox"]').boundingBox();
  const vx = lb.x + lb.width / 2;
  const fromY = Math.min(lb.y + lb.height - 30, 760);
  const toY = Math.max(lb.y + 30, 10);
  await touchSwipe(page, vx, fromY, vx, toY);
  const afterSwipe = await measureListbox(page);
  log({ tag: "city popup after swipe", afterSwipe, scrollTopChanged: afterSwipe.viewportScrollTop !== cityList.viewportScrollTop });

  // keyboard type-ahead: reopen & press "ی" repeatedly? For فارس try reaching late option via ArrowDown keys
  await page.keyboard.press("Escape");
  await page.waitForTimeout(300);
  await ctx.close();
}

/* ---------- B) 390x844: فارس popup ---------- */
{
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    locale: "fa-IR",
  });
  const page = await ctx.newPage();
  await page.goto(`${BASE}/map`, { waitUntil: "domcontentloaded" });
  await page.waitForLoadState("networkidle", { timeout: 30000 }).catch(() => {});
  await page.locator('button[role="combobox"][aria-label="استان"]').tap();
  await page.locator('[role="listbox"]').waitFor({ timeout: 8000 });
  await page.waitForTimeout(300);
  await page.screenshot({ path: "/tmp/opencode/shots/02-province-popup-390.png" });
  // فارس visible at 390? (popup starts y=437 → first ~11 options visible)
  const provVis = await page.evaluate(() => {
    return Array.from(document.querySelectorAll('[role="listbox"] [role="option"]'))
      .map((o, i) => {
        const r = o.getBoundingClientRect();
        return { i, text: o.textContent.trim().slice(0, 14), top: Math.round(r.top), bottom: Math.round(r.bottom), visible: r.bottom > 0 && r.top < window.innerHeight };
      })
      .filter((o) => o.visible);
  });
  log({ tag: "province options visible @390", provVis });
  // select فارس if visible
  const farsVisible = provVis.find((o) => o.text.startsWith("فارس"));
  if (farsVisible) {
    await page
      .locator('[role="listbox"] [role="option"]')
      .nth(farsVisible.i)
      .tap();
    await page.waitForTimeout(400);
    await page.locator('button[role="combobox"][aria-label="شهر"]').tap();
    await page.locator('[role="listbox"]').waitFor({ timeout: 8000 });
    await page.waitForTimeout(300);
    const cityList = await measureListbox(page);
    log({ tag: "city listbox فارس(29) @390x844", cityList });
    await page.screenshot({ path: "/tmp/opencode/shots/02-fars-city-popup-390.png" });
    const vis = await page.evaluate(() =>
      Array.from(document.querySelectorAll('[role="listbox"] [role="option"]'))
        .map((o, i) => {
          const r = o.getBoundingClientRect();
          return { i, text: o.textContent.trim().slice(0, 14), top: Math.round(r.top), bottom: Math.round(r.bottom), visible: r.bottom > 0 && r.top < window.innerHeight };
        })
        .filter((o) => o.visible),
    );
    log({ tag: "city options visible @390", count: vis.length, first: vis[0], last: vis[vis.length - 1] });
  }
  await ctx.close();
}

/* ---------- C) 768 + 1440 picker sanity ---------- */
for (const vp of [{ w: 768, h: 1024 }, { w: 1440, h: 900 }]) {
  const ctx = await browser.newContext({
    viewport: { width: vp.w, height: vp.h },
    hasTouch: vp.w < 800,
    locale: "fa-IR",
  });
  const page = await ctx.newPage();
  await page.goto(`${BASE}/map`, { waitUntil: "domcontentloaded" });
  await page.waitForLoadState("networkidle", { timeout: 30000 }).catch(() => {});
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  await page.locator('button[role="combobox"][aria-label="استان"]').tap();
  await page.locator('[role="listbox"]').waitFor({ timeout: 8000 });
  await page.waitForTimeout(300);
  const lb = await measureListbox(page);
  log({ tag: `province listbox @${vp.w}`, overflowPx: overflow, lb });
  await page.screenshot({ path: `/tmp/opencode/shots/02-province-popup-${vp.w}.png` });
  await ctx.close();
}

await browser.close();
await import("node:fs").then((fs) =>
  fs.writeFileSync("audit-02-result.json", JSON.stringify(out, null, 2)),
);
