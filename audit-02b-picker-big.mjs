/**
 * AUDIT 02b — picker selects: worst-case popups reachable per viewport.
 * 360: کرمان (21 cities, tap-visible) + keyboard type-ahead probe.
 * 390: فارس (29 cities, tap-visible).
 */
import { chromium } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";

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
  await page.waitForTimeout(350);
}

const browser = await chromium.launch();

/* ---------- A) 360x780: کرمان (21 cities) ---------- */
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

  await page.locator('button[role="combobox"][aria-label="استان"]').tap();
  await page.locator('[role="listbox"]').waitFor({ timeout: 8000 });
  await page.waitForTimeout(350);
  const kerman = page
    .locator('[role="listbox"] [role="option"]', { hasText: "کرمان" })
    .first();
  await kerman.tap();
  await page.waitForTimeout(450);

  await page
    .locator('button[role="combobox"][aria-label="شهر"], button[role="combobox"][aria-label*="شهر"]')
    .first()
    .tap();
  await page.locator('[role="listbox"]').waitFor({ timeout: 8000 });
  await page.waitForTimeout(350);
  const lb = await measureListbox(page);
  log({ tag: "city listbox کرمان(21) @360x780", lb });

  const vis = await page.evaluate(() =>
    Array.from(document.querySelectorAll('[role="listbox"] [role="option"]'))
      .map((o, i) => {
        const r = o.getBoundingClientRect();
        return {
          i,
          text: o.textContent.trim().slice(0, 16),
          top: Math.round(r.top),
          bottom: Math.round(r.bottom),
          visible: r.bottom > 0 && r.top < window.innerHeight,
          fullyVisible: r.top >= 0 && r.bottom <= window.innerHeight,
        };
      })
  );
  log({
    tag: "کرمان options @360",
    visible: vis.filter((o) => o.visible).length,
    fullyVisible: vis.filter((o) => o.fullyVisible).map((o) => o.text),
    first: vis[0],
    last: vis[vis.length - 1],
  });
  await page.screenshot({ path: "/tmp/opencode/shots/02b-kerman-city-popup-360.png" });

  // swipe inside visible slice
  const box = await page.locator('[role="listbox"]').boundingBox();
  const vx = box.x + box.width / 2;
  const fromY = Math.min(box.y + box.height - 20, 770);
  const toY = Math.max(box.y + 20, 10);
  await touchSwipe(page, vx, fromY, vx, toY);
  const lb2 = await measureListbox(page);
  log({
    tag: "کرمان city popup after swipe @360",
    lb2,
    scrollTopChanged: lb2.viewportScrollTop !== lb.viewportScrollTop,
  });

  // try tapping last option if visible
  const lastOpt = page
    .locator('[role="listbox"] [role="option"]')
    .nth(lb2.optionCount - 1);
  const lastBox = await lastOpt.boundingBox().catch(() => null);
  log({ tag: "کرمان last option box", lastBox });
  if (lastBox && lastBox.y >= 0 && lastBox.y + lastBox.height <= 780) {
    await lastOpt.tap();
    await page.waitForTimeout(400);
    log({
      tag: "کرمان selected last city",
      chosen: await page
        .locator('button[role="combobox"]')
        .nth(1)
        .innerText()
        .catch(() => null),
    });
  }
  await page.keyboard.press("Escape").catch(() => {});
  await ctx.close();
}

/* ---------- B) 390x844: فارس (29 cities) ---------- */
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
  await page.waitForTimeout(350);
  await page.screenshot({ path: "/tmp/opencode/shots/02b-province-popup-390.png" });
  const fars = page
    .locator('[role="listbox"] [role="option"]', { hasText: "فارس" })
    .first();
  await fars.tap();
  await page.waitForTimeout(450);

  await page.locator('button[role="combobox"]').nth(1).tap();
  await page.locator('[role="listbox"]').waitFor({ timeout: 8000 });
  await page.waitForTimeout(350);
  const lb = await measureListbox(page);
  log({ tag: "city listbox فارس(29) @390x844", lb });
  await page.screenshot({ path: "/tmp/opencode/shots/02b-fars-city-popup-390.png" });

  const vis = await page.evaluate(() =>
    Array.from(document.querySelectorAll('[role="listbox"] [role="option"]'))
      .map((o, i) => {
        const r = o.getBoundingClientRect();
        return {
          i,
          text: o.textContent.trim().slice(0, 16),
          top: Math.round(r.top),
          bottom: Math.round(r.bottom),
          visible: r.bottom > 0 && r.top < window.innerHeight,
        };
      })
  );
  log({
    tag: "فارس options @390",
    visible: vis.filter((o) => o.visible).length,
    firstVisible: vis.filter((o) => o.visible)[0],
    lastVisible: vis.filter((o) => o.visible).slice(-1)[0],
  });

  // swipe inside visible slice (popup starts mid-screen at 390)
  const box = await page.locator('[role="listbox"]').boundingBox();
  const vx = box.x + box.width / 2;
  const fromY = Math.min(box.y + box.height - 20, 834);
  const toY = Math.max(box.y + 20, 10);
  await touchSwipe(page, vx, fromY, vx, toY);
  const lb2 = await measureListbox(page);
  log({
    tag: "فارس city popup after swipe @390",
    lb2,
    scrollTopChanged: lb2.viewportScrollTop !== lb.viewportScrollTop,
  });
  await ctx.close();
}

/* ---------- C) keyboard type-ahead probe @360 (workaround?) ---------- */
{
  const ctx = await browser.newContext({
    viewport: { width: 360, height: 780 },
    locale: "fa-IR",
  });
  const page = await ctx.newPage();
  await page.goto(`${BASE}/map`, { waitUntil: "domcontentloaded" });
  await page.waitForLoadState("networkidle", { timeout: 30000 }).catch(() => {});
  const trig = page.locator('button[role="combobox"][aria-label="استان"]');
  await trig.focus();
  await page.keyboard.press("Enter"); // open
  await page.waitForTimeout(350);
  await page.keyboard.type("فارس"); // type-ahead
  await page.waitForTimeout(300);
  const highlighted = await page.evaluate(() => {
    const act = document.querySelector('[role="listbox"] [data-highlighted], [role="option"][aria-selected="true"]');
    return act ? act.textContent.trim() : null;
  });
  log({ tag: "type-ahead probe @360 (physical keyboard only)", highlighted });
  if (highlighted?.startsWith("فارس")) {
    await page.keyboard.press("Enter");
    await page.waitForTimeout(400);
    log({
      tag: "type-ahead selected",
      chosen: await page.locator('button[role="combobox"]').first().innerText(),
    });
  }
  await ctx.close();
}

await browser.close();
writeFileSync("audit-02b-result.json", JSON.stringify(out, null, 2));
