/* REPORT-ONLY audit: /map picker — precise dropdown + selection attempts. */
import { chromium } from "@playwright/test";
import fs from "node:fs";

const BASE = "http://localhost:3000";
const OUT = "tmp-audit-map-picker2-result.json";
const results = { steps: [], errors: [] };

function rec(viewport, step, data) {
  results.steps.push({ viewport, step, ...data });
  console.log(`[${viewport}] ${step}: ${JSON.stringify(data)}`);
}

const POPUP = `[data-radix-popper-content-wrapper]`;

async function popupMetrics(page) {
  return await page.evaluate(() => {
    const wrapper = document.querySelector("[data-radix-popper-content-wrapper]");
    if (!wrapper) return { open: false };
    const content = wrapper.querySelector("[role='listbox']") || wrapper.firstElementChild;
    const vp = wrapper.querySelector("[data-radix-select-viewport]");
    const items = [...wrapper.querySelectorAll("[role='option']")];
    const wr = wrapper.getBoundingClientRect();
    const vw = window.innerWidth, vh = window.innerHeight;
    // which items are actually visible on screen?
    let firstVisible = null, lastVisible = null, visibleCount = 0;
    items.forEach((el, idx) => {
      const r = el.getBoundingClientRect();
      if (r.bottom > 0 && r.top < vh) {
        visibleCount++;
        if (firstVisible === null) firstVisible = { idx, text: el.textContent.trim().slice(0, 22) };
        lastVisible = { idx, text: el.textContent.trim().slice(0, 22) };
      }
    });
    return {
      open: true,
      options: items.length,
      itemH: items.length ? Math.round(items[0].getBoundingClientRect().height) : null,
      wrapperRect: { top: Math.round(wr.top), bottom: Math.round(wr.bottom), h: Math.round(wr.height), w: Math.round(wr.width) },
      contentMaxHeight: getComputedStyle(content).maxHeight,
      contentOverflow: getComputedStyle(content).overflow,
      wrapperOverflow: getComputedStyle(wrapper).overflow,
      vpClientH: vp?.clientHeight, vpScrollH: vp?.scrollHeight, vpOverflowY: vp?.overflowY,
      scrollableInternally: vp ? vp.scrollHeight > vp.clientHeight : null,
      visibleOnScreen: { count: visibleCount, first: firstVisible, last: lastVisible },
      scrollBtns: {
        up: !!wrapper.querySelector("[data-radix-select-scroll-up-button]"),
        down: !!wrapper.querySelector("[data-radix-select-scroll-down-button]"),
      },
      winH: vh, winW: vw,
      bodyPointerEvents: getComputedStyle(document.body).pointerEvents,
    };
  });
}

async function touchSwipe(page, fromX, fromY, dy, steps = 10) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: fromX, y: fromY }] });
  for (let i = 1; i <= steps; i++) {
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ x: fromX, y: fromY + (dy * i) / steps }],
    });
    await page.waitForTimeout(16);
  }
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await page.waitForTimeout(350);
}

async function run(viewportName, viewport, hasTouch) {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({
    viewport, isMobile: viewport.width < 800, hasTouch,
    locale: "fa-IR", timezoneId: "Asia/Tehran",
  });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => results.errors.push(`${viewportName} pageerror: ${String(e).slice(0, 200)}`));
  const shot = (n) => page.screenshot({ path: `tmp-shot-${viewportName}-${n}.png` }).catch(() => {});
  try {
    await page.goto(`${BASE}/map`, { waitUntil: "domcontentloaded", timeout: 60000 });
    await page.waitForSelector("form", { timeout: 30000 });
    await page.waitForTimeout(1200);

    // triggers: two radix combobox buttons inside the form
    const triggers = page.locator("form button[role='combobox']");
    const nTriggers = await triggers.count();
    rec(viewportName, "triggers", { nTriggers });

    /* ---- province ---- */
    await triggers.nth(0).click({ timeout: 10000 });
    await page.waitForSelector(`${POPUP} [role='listbox']`, { timeout: 8000 });
    await page.waitForTimeout(500);
    const prov1 = await popupMetrics(page);
    rec(viewportName, "province-popup", prov1);
    await shot("province-open");

    // try clicking «فارس» (22nd item, near bottom => should be visible on mobile)
    const fars = page.locator(`${POPUP} [role='option']`, { hasText: "فارس" }).first();
    let farsBox = null;
    try {
      farsBox = await fars.boundingBox();
      rec(viewportName, "fars-box", { farsBox });
      await fars.click({ timeout: 6000 });
      await page.waitForTimeout(500);
    } catch (e) {
      rec(viewportName, "fars-click-FAILED", { err: String(e).split("\n")[0] });
    }
    const provSel = await page.evaluate(() => {
      const t = document.querySelector("form button[role='combobox']");
      return t?.textContent?.trim().slice(0, 24) ?? null;
    });
    rec(viewportName, "province-after-click", { provSel });
    if (provSel === "استان") {
      // fallback: keyboard select via typeahead
      await triggers.nth(0).click().catch(() => {});
      await page.waitForTimeout(400);
      await page.keyboard.type("فارس");
      await page.waitForTimeout(300);
      await page.keyboard.press("Enter");
      await page.waitForTimeout(500);
      const provSel2 = await page.evaluate(() => document.querySelector("form button[role='combobox']")?.textContent?.trim().slice(0, 24) ?? null);
      rec(viewportName, "province-after-keyboard", { provSel2 });
    }

    /* ---- city ---- */
    const cityTrigger = page.locator("form button[aria-haspopup='listbox']").nth(1);
    const cityDisabled = await cityTrigger.getAttribute("data-disabled").catch(() => null);
    rec(viewportName, "city-trigger-state", { ariaDisabled: await cityTrigger.getAttribute("aria-disabled").catch(() => null), dataDisabled: cityDisabled, label: (await cityTrigger.textContent() || "").trim().slice(0, 30) });
    await cityTrigger.click({ timeout: 8000 });
    await page.waitForSelector(`${POPUP} [role='listbox']`, { timeout: 8000 });
    await page.waitForTimeout(500);
    const city1 = await popupMetrics(page);
    rec(viewportName, "city-popup", city1);
    await shot("city-open");

    // touch swipe INSIDE the popup area (visible part) — does the list move?
    const cx = Math.round(city1.wrapperRect.w ? viewport.width / 2 : viewport.width / 2);
    const swipeY = Math.max(120, Math.min(city1.wrapperRect.bottom - 40, 300));
    const beforeScroll = await page.evaluate(() => document.querySelector("[data-radix-select-viewport]")?.scrollTop ?? -1);
    await touchSwipe(page, cx, swipeY, -260);
    const afterSwipe = await page.evaluate(() => ({
      scrollTop: document.querySelector("[data-radix-select-viewport]")?.scrollTop ?? -1,
      scrollH: document.querySelector("[data-radix-select-viewport]")?.scrollHeight ?? 0,
      clientH: document.querySelector("[data-radix-select-viewport]")?.clientHeight ?? 0,
      popupOpen: !!document.querySelector("[data-radix-popper-content-wrapper]"),
    }));
    rec(viewportName, "city-touch-swipe", { beforeScroll, afterSwipe, moved: afterSwipe.scrollTop > beforeScroll });

    // try clicking the LAST option
    const lastOpt = page.locator(`${POPUP} [role='option']`).last();
    let lastBox = null;
    try {
      lastBox = await lastOpt.boundingBox();
    } catch { /* detached */ }
    rec(viewportName, "city-last-option-box", { lastBox });
    if (lastBox && lastBox.y + lastBox.height < viewport.height && lastBox.y > 0) {
      try {
        await lastOpt.click({ timeout: 5000 });
        await page.waitForTimeout(400);
        const chosen = await page.evaluate(() => document.querySelectorAll("form button[role='combobox']")[1]?.textContent?.trim().slice(0, 24) ?? null);
        rec(viewportName, "city-last-clicked", { chosen });
        await shot("city-last-selected");
      } catch (e) {
        rec(viewportName, "city-last-click-FAILED", { err: String(e).split("\n")[0] });
      }
    } else {
      rec(viewportName, "city-last-click-SKIPPED", { reason: "last option outside viewport", lastBox });
    }

    // escape closes?
    await page.keyboard.press("Escape").catch(() => {});
    await page.waitForTimeout(300);
    const stillOpen = await page.evaluate(() => !!document.querySelector("[data-radix-popper-content-wrapper]"));
    rec(viewportName, "escape-closes", { stillOpen });
  } catch (e) {
    results.errors.push(`${viewportName}: ${String(e).slice(0, 300)}`);
    await shot("FAIL");
    console.error(`FAIL ${viewportName}:`, String(e).split("\n")[0]);
  }
  await browser.close();
}

await run("360x780", { width: 360, height: 780 }, true);
await run("390x844", { width: 390, height: 844 }, true);
await run("768x1024", { width: 768, height: 1024 }, true);
await run("1440x900", { width: 1440, height: 900 }, false);

fs.writeFileSync(OUT, JSON.stringify(results, null, 2));
console.log(`\nSaved ${OUT}`);
