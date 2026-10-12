/* REPORT-ONLY audit: /map city picker — dropdown geometry, touch scroll, cards. */
import { chromium, devices } from "@playwright/test";
import fs from "node:fs";

const BASE = "http://localhost:3000";
const OUT = "tmp-audit-map-picker-result.json";
const results = { picker: [], errors: [] };

function rec(viewport, area, data) {
  results.picker.push({ viewport, area, ...data });
  console.log(`[${viewport}] ${area}: ${JSON.stringify(data)}`);
}

async function overflowCheck(page, viewport) {
  const o = await page.evaluate(() => {
    const doc = document.documentElement;
    const bad = [];
    if (doc.scrollWidth > doc.clientWidth + 1) {
      // find offenders
      const vw = doc.clientWidth;
      for (const el of document.querySelectorAll("*")) {
        const r = el.getBoundingClientRect();
        if (r.width > 0 && (r.right > vw + 1 || r.left < -1)) {
          const cs = getComputedStyle(el);
          if (cs.position === "fixed" || cs.position === "absolute" || r.width > vw + 1)
            bad.push({
              tag: el.tagName.toLowerCase(),
              cls: String(el.className).slice(0, 80),
              left: Math.round(r.left),
              right: Math.round(r.right),
              w: Math.round(r.width),
            });
        }
      }
    }
    return {
      scrollWidth: doc.scrollWidth,
      clientWidth: doc.clientWidth,
      bodyScrollWidth: document.body.scrollWidth,
      offenders: bad.slice(0, 8),
    };
  });
  rec(viewport, "h-overflow", o);
}

async function measureRadixPopup(page, viewport, label) {
  return await page.evaluate((label) => {
    const wrapper = document.querySelector("[data-radix-popper-content-wrapper]");
    if (!wrapper) return { open: false };
    const content = wrapper.querySelector("[role='listbox']") || wrapper.firstElementChild;
    const viewportEl = wrapper.querySelector("[data-radix-select-viewport]");
    const items = [...wrapper.querySelectorAll("[role='option']")];
    const wr = wrapper.getBoundingClientRect();
    const cr = content?.getBoundingClientRect();
    const vr = viewportEl?.getBoundingClientRect();
    const cs = content ? getComputedStyle(content) : null;
    const vs = viewportEl ? getComputedStyle(viewportEl) : null;
    const ws = getComputedStyle(wrapper);
    const itemsSample = items.slice(0, 3).map((i) => ({
      text: i.textContent.trim().slice(0, 24),
      h: Math.round(i.getBoundingClientRect().height),
    }));
    return {
      open: true,
      label,
      optionCount: items.length,
      itemH: itemsSample[0]?.h ?? null,
      wrapper: {
        top: Math.round(wr.top),
        bottom: Math.round(wr.bottom),
        left: Math.round(wr.left),
        right: Math.round(wr.right),
        h: Math.round(wr.height),
        w: Math.round(wr.width),
        maxHeight: ws.maxHeight,
        position: ws.position,
        overflow: ws.overflow,
      },
      content: {
        h: Math.round(cr?.height ?? 0),
        w: Math.round(cr?.width ?? 0),
        maxHeight: cs?.maxHeight ?? null,
        overflow: cs?.overflow ?? null,
        inlineMaxH: content?.style?.maxHeight || null,
      },
      viewport: {
        clientH: viewportEl?.clientHeight ?? null,
        scrollH: viewportEl?.scrollHeight ?? null,
        overflowY: vs?.overflowY ?? null,
        touchAction: vs?.touchAction ?? null,
        rectH: Math.round(vr?.height ?? 0),
      },
      clippedByViewportBottom: wr.bottom > window.innerHeight,
      windowH: window.innerHeight,
      scrollUpBtn: !!wrapper.querySelector("[data-radix-select-scroll-up-button]"),
      scrollDownBtn: !!wrapper.querySelector("[data-radix-select-scroll-down-button]"),
      itemsSample,
    };
  }, label);
}

async function tryTouchScroll(page, viewport, label) {
  // Touch-swipe the viewport and report scrollTop delta
  const info = await page.evaluate((label) => {
    const vp = document.querySelector("[data-radix-select-viewport]");
    if (!vp) return { hasViewport: false };
    vp.scrollTop = 0;
    const r = vp.getBoundingClientRect();
    return {
      hasViewport: true,
      x: Math.round(r.x + r.width / 2),
      y: Math.round(r.y + Math.min(r.height, window.innerHeight - r.y) / 2),
      before: vp.scrollTop,
      clientH: vp.clientHeight,
      scrollH: vp.scrollHeight,
    };
  }, label);
  if (!info.hasViewport) return { ...info };
  if (info.scrollH <= info.clientH) {
    return { ...info, scrolled: false, note: "no overflow: scrollHeight==clientHeight" };
  }
  // perform touch swipe on the viewport center (clamped into screen)
  const cx = Math.min(Math.max(info.x, 20), 340);
  const cy = Math.min(Math.max(info.y, 60), 700);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: cx, y: cy }] });
  for (let i = 1; i <= 8; i++) {
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ x: cx, y: cy - i * 30 }],
    });
    await page.waitForTimeout(16);
  }
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await page.waitForTimeout(400);
  const after = await page.evaluate(() => {
    const vp = document.querySelector("[data-radix-select-viewport]");
    return { after: vp?.scrollTop ?? -1, scrollH: vp?.scrollHeight ?? 0, clientH: vp?.clientHeight ?? 0 };
  });
  return { ...info, ...after, scrolled: after.after > 0 };
}

async function auditPicker(viewportName, device) {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({
    ...device,
    locale: "fa-IR",
    timezoneId: "Asia/Tehran",
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e).slice(0, 200)));
  try {
    await page.goto(`${BASE}/map`, { waitUntil: "domcontentloaded", timeout: 60000 });
    await page.waitForSelector("form", { timeout: 30000 });
    await page.waitForTimeout(1500);
    await overflowCheck(page, viewportName);

    /* ---------- popular city cards ---------- */
    const cards = await page.evaluate(() => {
      const links = [...document.querySelectorAll('a[href^="/map?city="]')];
      return links.slice(0, 12).map((a) => {
        const r = a.getBoundingClientRect();
        const img = a.querySelector("img");
        return {
          name: a.textContent?.trim().slice(0, 20),
          x: Math.round(r.x), y: Math.round(r.y),
          w: Math.round(r.width), h: Math.round(r.height),
          imgLoaded: img ? img.complete && img.naturalWidth > 0 : null,
          imgRendered: img ? { w: Math.round(img.getBoundingClientRect().width), h: Math.round(img.getBoundingClientRect().height) } : null,
        };
      });
    });
    // overlap detection between cards
    let cardOverlaps = 0;
    for (let i = 0; i < cards.length; i++)
      for (let j = i + 1; j < cards.length; j++) {
        const a = cards[i], b = cards[j];
        if (a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h) cardOverlaps++;
      }
    rec(viewportName, "popular-cards", {
      count: cards.length,
      first: cards[0],
      cardOverlaps,
      smallTapTargets: cards.filter((c) => c.w < 44 || c.h < 44).length,
      brokenImages: cards.filter((c) => c.imgLoaded === false).length,
    });

    /* ---------- province select ---------- */
    const provTrigger = page.locator("button[aria-label='استان']");
    await provTrigger.click();
    await page.waitForSelector("[role='listbox']", { timeout: 8000 });
    await page.waitForTimeout(600);
    const provPopup = await measureRadixPopup(page, viewportName, "province");
    rec(viewportName, "province-popup", provPopup);
    // select a province with the most cities: فارس (29)
    const fars = page.locator("[role='option']", { hasText: "فارس" }).first();
    await fars.click().catch(() => {});
    await page.waitForTimeout(400);
    const selected = await page.evaluate(() => {
      const t = document.querySelector("button[aria-label='استان']");
      return t?.textContent?.trim().slice(0, 30) ?? null;
    });
    rec(viewportName, "province-selected", { selected });

    /* ---------- city select (the complaint) ---------- */
    const cityTrigger = page.locator("button[aria-label='شهر']");
    const disabled = await cityTrigger.isDisabled().catch(() => null);
    rec(viewportName, "city-trigger", { disabled });
    if (!disabled) {
      await cityTrigger.click();
      await page.waitForSelector("[role='listbox']", { timeout: 8000 });
      await page.waitForTimeout(700);
      const cityPopup = await measureRadixPopup(page, viewportName, "city");
      rec(viewportName, "city-popup", cityPopup);

      // can we touch-scroll the list?
      const scroll = await tryTouchScroll(page, viewportName, "city");
      rec(viewportName, "city-touch-scroll", scroll);

      // try to select the LAST option (farthest down) via touch scroll + click
      const lastText = await page.evaluate(() => {
        const items = [...document.querySelectorAll("[role='option']")];
        return items[items.length - 1]?.textContent?.trim() ?? null;
      });
      // scroll the viewport to the bottom programmatically (simulates full scroll reach)
      const scrolledToBottom = await page.evaluate(() => {
        const vp = document.querySelector("[data-radix-select-viewport]");
        if (!vp) return false;
        vp.scrollTop = vp.scrollHeight;
        return true;
      });
      await page.waitForTimeout(300);
      const lastBox = await page.evaluate(() => {
        const items = [...document.querySelectorAll("[role='option']")];
        const el = items[items.length - 1];
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return { top: Math.round(r.top), bottom: Math.round(r.bottom), text: el.textContent.trim().slice(0, 20), visibleInViewport: r.top >= 0 && r.bottom <= window.innerHeight };
      });
      rec(viewportName, "city-last-option", { lastText, scrolledToBottom, ...lastBox });
      // click the last option if its center is within viewport
      if (lastBox && lastBox.top >= 0 && lastBox.bottom <= 780) {
        await page.locator("[role='option']").last().click({ timeout: 4000 }).catch((e) => {
          rec(viewportName, "city-last-option-click", { error: String(e).slice(0, 120) });
        });
        await page.waitForTimeout(300);
        const chosen = await page.evaluate(() => document.querySelector("button[aria-label='شهر']")?.textContent?.trim().slice(0, 24) ?? null);
        rec(viewportName, "city-chosen", { chosen });
      }
      // close
      await page.keyboard.press("Escape").catch(() => {});
    }

    /* ---------- keyboard check on native flow ---------- */
    rec(viewportName, "page-errors", { errors: errors.slice(0, 5) });
  } catch (e) {
    results.errors.push(`${viewportName}: ${String(e).slice(0, 300)}`);
    console.error(`FAIL ${viewportName}: ${e}`);
  }
  await browser.close();
}

/* ---------- devices ---------- */
const iphone360 = {
  viewport: { width: 360, height: 780 },
  isMobile: true,
  hasTouch: true,
  deviceScaleFactor: 2,
  userAgent:
    "Mozilla/5.0 (Linux; Android 11; moto g power (2022)) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36",
};
const iphone390 = {
  ...devices["iPhone 13"],
};
const tablet768 = { viewport: { width: 768, height: 1024 }, hasTouch: true, isMobile: true };
const desktop1440 = { viewport: { width: 1440, height: 900 } };

await auditPicker("360x780", iphone360);
await auditPicker("390x844", iphone390);

/* quick pass at 768 / 1440: popup geometry only */
for (const [name, device] of [["768x1024", tablet768], ["1440x900", desktop1440]]) {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ ...device, locale: "fa-IR" });
  const page = await ctx.newPage();
  try {
    await page.goto(`${BASE}/map`, { waitUntil: "domcontentloaded", timeout: 60000 });
    await page.waitForSelector("form", { timeout: 30000 });
    await page.waitForTimeout(1000);
    await overflowCheck(page, name);
    await page.locator("button[aria-label='استان']").click();
    await page.waitForSelector("[role='listbox']", { timeout: 8000 });
    await page.waitForTimeout(500);
    rec(name, "province-popup", await measureRadixPopup(page, name, "province"));
    await page.locator("[role='option']", { hasText: "فارس" }).first().click();
    await page.waitForTimeout(300);
    await page.locator("button[aria-label='شهر']").click();
    await page.waitForSelector("[role='listbox']", { timeout: 8000 });
    await page.waitForTimeout(500);
    rec(name, "city-popup", await measureRadixPopup(page, name, "city"));
  } catch (e) {
    results.errors.push(`${name}: ${String(e).slice(0, 200)}`);
  }
  await browser.close();
}

fs.writeFileSync(OUT, JSON.stringify(results, null, 2));
console.log(`\nSaved ${OUT}`);
