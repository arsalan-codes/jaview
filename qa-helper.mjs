// TEMP QA helper — report-only audit. DELETE AFTER USE.
import { chromium } from "@playwright/test";

export const BASE = "http://localhost:3000";
export const EMAIL = "sara@malekano.ir";
export const PASSWORD = "123456789";

export const VIEWPORTS = [
  { name: "360x780", width: 360, height: 780, isMobile: true, hasTouch: true },
  { name: "390x844", width: 390, height: 844, isMobile: true, hasTouch: true },
  { name: "768x1024", width: 768, height: 1024, isMobile: false, hasTouch: false },
  { name: "1440x900", width: 1440, height: 900, isMobile: false, hasTouch: false },
];

export async function launch() {
  return await chromium.launch();
}

export function newContext(browser, vp) {
  return browser.newContext({
    viewport: { width: vp.width, height: vp.height },
    isMobile: vp.isMobile,
    hasTouch: vp.hasTouch,
    deviceScaleFactor: vp.isMobile ? 2 : 1,
    locale: "fa-IR",
  });
}

export async function login(context) {
  const res = await context.request.post(`${BASE}/api/auth/login`, {
    data: { email: EMAIL, password: PASSWORD },
  });
  if (!res.ok()) throw new Error(`login failed ${res.status()}`);
  return res;
}

// ---------------------------------------------------------------
// Horizontal overflow scan: find elements that stick out of the
// viewport horizontally (RTL — check both edges).
// ---------------------------------------------------------------
export const OVERFLOW_SCAN = () => {
  const W = window.innerWidth;
  const doc = document.documentElement;
  const out = {
    innerWidth: W,
    scrollWidth: doc.scrollWidth,
    bodyScrollWidth: document.body.scrollWidth,
    docScrollLeft: doc.scrollLeft,
    offenders: [],
  };
  const seen = new Set();
  for (const el of document.querySelectorAll("*")) {
    const cs = getComputedStyle(el);
    if (cs.position === "fixed") {
      // fixed elements can legitimately span viewport; still flag if wider
    }
    const r = el.getBoundingClientRect();
    if (r.width < 4 || r.height < 4) continue;
    const over = Math.max(r.right - W, -r.left);
    if (over > 1.5) {
      const key = el.tagName + "." + String(el.className).slice(0, 60) + "@" + Math.round(r.left) + "x" + Math.round(r.top) + "w" + Math.round(r.width);
      if (seen.has(key)) continue;
      seen.add(key);
      out.offenders.push({
        tag: el.tagName,
        cls: String(el.className).slice(0, 90),
        id: el.id || undefined,
        ariaLabel: el.getAttribute("aria-label") || undefined,
        text: (el.textContent || "").trim().slice(0, 40) || undefined,
        left: Math.round(r.left),
        right: Math.round(r.right),
        top: Math.round(r.top),
        width: Math.round(r.width),
        overhang: Math.round(over),
        position: cs.position,
      });
    }
  }
  out.offenders = out.offenders
    .sort((a, b) => b.overhang - a.overhang)
    .slice(0, 12);
  return out;
};

// ---------------------------------------------------------------
// Tap-target scan for interactive elements.
// ---------------------------------------------------------------
export const TAP_SCAN = () => {
  const H = window.innerHeight;
  const W = window.innerWidth;
  const results = [];
  const seen = new Set();
  for (const el of document.querySelectorAll('a,button,[role="button"],input,select,textarea,[role="switch"],[role="combobox"]')) {
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) continue;
    if (r.bottom < 0 || r.top > H) continue;
    if (r.left > W || r.right < 0) continue;
    const cs = getComputedStyle(el);
    if (cs.visibility === "hidden" || cs.display === "none" || cs.pointerEvents === "none") continue;
    const w = Math.round(r.width), h = Math.round(r.height);
    if (w >= 40 && h >= 40) continue; // ok
    const label =
      (el.getAttribute("aria-label") ||
        el.getAttribute("placeholder") ||
        (el.textContent || "").trim().slice(0, 30) ||
        el.tagName).slice(0, 40);
    const key = label + "@" + Math.round(r.top) + "/" + w + "x" + h;
    if (seen.has(key)) continue;
    seen.add(key);
    results.push({
      label,
      tag: el.tagName,
      type: el.getAttribute("type") || undefined,
      w, h,
      top: Math.round(r.top),
      fontSize: cs.fontSize,
      cls: String(el.className).slice(0, 70),
    });
  }
  return results.sort((a, b) => a.h * a.w - b.h * b.w).slice(0, 25);
};

// ---------------------------------------------------------------
// Inputs font-size / inputmode audit (iOS zoom + keyboards).
// ---------------------------------------------------------------
export const INPUT_SCAN = () => {
  const out = [];
  for (const el of document.querySelectorAll("input,textarea,select")) {
    const cs = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    if (r.width < 2) continue;
    out.push({
      tag: el.tagName,
      type: el.getAttribute("type") || undefined,
      id: el.id || undefined,
      name: el.getAttribute("name") || undefined,
      inputMode: el.getAttribute("inputmode") || undefined,
      fontSize: cs.fontSize,
      height: Math.round(r.height),
      dir: cs.direction,
    });
  }
  return out;
};

// ---------------------------------------------------------------
// Radix Select measurement.
// ---------------------------------------------------------------
export async function measureSelect(page, ariaLabel, opts = {}) {
  const trigger = page.locator(`button[aria-label="${ariaLabel}"]`).first();
  await trigger.scrollIntoViewIfNeeded();
  await page.waitForTimeout(120);
  const trigBox = await trigger.boundingBox();
  await trigger.click();
  const content = page.locator('[role="listbox"]').first();
  await content.waitFor({ state: "visible", timeout: 4000 });
  await page.waitForTimeout(200);

  const pre = await page.evaluate(() => {
    const c = document.querySelector('[role="listbox"]');
    if (!c) return null;
    const r = c.getBoundingClientRect();
    const vp = c.querySelector("[data-radix-select-viewport]");
    const vpr = vp ? vp.getBoundingClientRect() : null;
    const cs = getComputedStyle(c);
    const vpcs = vp ? getComputedStyle(vp) : null;
    const items = [...c.querySelectorAll('[role="option"]')];
    let fullyVisible = 0;
    for (const it of items) {
      const ir = it.getBoundingClientRect();
      if (ir.top >= 0 && ir.bottom <= window.innerHeight) fullyVisible++;
    }
    return {
      contentRect: {
        top: Math.round(r.top),
        bottom: Math.round(r.bottom),
        left: Math.round(r.left),
        right: Math.round(r.right),
        height: Math.round(r.height),
        width: Math.round(r.width),
      },
      innerH: window.innerHeight,
      innerW: window.innerWidth,
      overflowBelowViewport: Math.round(r.bottom - window.innerHeight),
      contentMaxHeight: cs.maxHeight,
      contentOverflow: cs.overflow,
      availableHeightVar: cs.getPropertyValue("--radix-select-content-available-height").trim(),
      viewport: vp
        ? {
            scrollHeight: vp.scrollHeight,
            clientHeight: vpr ? Math.round(vpr.height) : null,
            scrollable: vp.scrollHeight > (vpr ? vpr.height : 0) + 2,
            scrollTop: vp.scrollTop,
            maxHeight: vpcs.maxHeight,
            overflowY: vpcs.overflowY,
          }
        : null,
      optionCount: items.length,
      optionHeight: items[0] ? Math.round(items[0].getBoundingClientRect().height) : null,
      optionsFullyVisible: fullyVisible,
      firstOption: items[0]?.textContent?.trim(),
      lastOption: items[items.length - 1]?.textContent?.trim(),
      windowScrollY: window.scrollY,
    };
  });

  const result = { trigger: ariaLabel, triggerBox: trigBox, pre };

  // --- touch scroll attempt (only meaningful on touch contexts) ---
  if (opts.touch) {
    const cdp = await page.context().newCDPSession(page);
    const cx = Math.round((pre.contentRect.left + pre.contentRect.right) / 2);
    const cy = Math.round(Math.min(pre.contentRect.bottom, pre.innerH - 60) - 80);
    const before = await page.evaluate(() => {
      const vp = document.querySelector('[role="listbox"] [data-radix-select-viewport]');
      return {
        vpScroll: vp ? vp.scrollTop : null,
        winScroll: window.scrollY,
        anyScroller: (() => {
          // find the element that actually scrolls inside the popup
          const c = document.querySelector('[role="listbox"]');
          if (!c) return null;
          for (const el of [c, ...c.querySelectorAll("*")]) {
            if (el.scrollTop > 0 || el.scrollHeight > el.clientHeight + 2) {
              return { cls: String(el.className).slice(0, 50), scrollHeight: el.scrollHeight, clientHeight: el.clientHeight, scrollTop: el.scrollTop };
            }
          }
          return null;
        })(),
      };
    });
    // swipe up (to reveal items lower in the list) = finger moves up
    const steps = 8;
    for (let i = 1; i <= steps; i++) {
      await cdp.send("Input.dispatchTouchEvent", {
        type: i === 1 ? "touchStart" : "touchMove",
        touchPoints: [{ x: cx, y: cy - (i * 220) / steps, id: 1, radiusX: 4, radiusY: 4, force: 0.6 }],
      });
      await page.waitForTimeout(30);
    }
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await page.waitForTimeout(350);
    const after = await page.evaluate(() => {
      const vp = document.querySelector('[role="listbox"] [data-radix-select-viewport]');
      const c = document.querySelector('[role="listbox"]');
      let scroller = null;
      if (c) {
        for (const el of [c, ...c.querySelectorAll("*")]) {
          if (el.scrollTop > 0) {
            scroller = { cls: String(el.className).slice(0, 50), scrollTop: el.scrollTop };
            break;
          }
        }
      }
      return {
        vpScroll: vp ? vp.scrollTop : null,
        winScroll: window.scrollY,
        contentStillOpen: !!c,
        scroller,
      };
    });
    result.touch = { before, after, vpScrollDelta: (after.vpScroll ?? 0) - (before.vpScroll ?? 0), winScrollDelta: after.winScroll - before.winScroll };
    // wheel scroll fallback
    await page.mouse.move(cx, cy);
    await page.mouse.wheel(0, 400);
    await page.waitForTimeout(250);
    result.wheel = await page.evaluate(() => {
      const vp = document.querySelector('[role="listbox"] [data-radix-select-viewport]');
      return { vpScroll: vp ? vp.scrollTop : null, winScroll: window.scrollY };
    });
    // close the popup so subsequent steps start clean
    await page.keyboard.press("Escape");
    await page.waitForTimeout(250);
  }

  // --- try to select a far option ---
  if (opts.selectText) {
    const opt = page.locator(`[role="option"]`, { hasText: opts.selectText }).first();
    let clicked = false, err = null, vis = null;
    try {
      vis = await opt.isVisible().catch(() => false);
      if (vis) {
        await opt.click({ timeout: 2500, force: false });
        clicked = true;
      }
    } catch (e) {
      err = String(e).split("\n")[0].slice(0, 160);
    }
    await page.waitForTimeout(250);
    const sel = await page.evaluate(() => {
      const c = document.querySelector('[role="listbox"]');
      return { stillOpen: !!c };
    });
    let trigText = null;
    try {
      trigText = await page
        .locator(`button[aria-label="${ariaLabel}"]`)
        .first()
        .innerText();
    } catch {}
    result.selectAttempt = { selectText: opts.selectText, wasVisible: vis, clicked, err, popupStillOpenAfter: sel.stillOpen, triggerTextAfter: trigText };
  } else {
    await page.keyboard.press("Escape");
    await page.waitForTimeout(150);
  }
  // make sure no popup is left open regardless of path taken
  await page.keyboard.press("Escape");
  await page.waitForTimeout(150);
  return result;
}

export function log(label, data) {
  console.log(`\n===== ${label} =====`);
  console.log(JSON.stringify(data, null, 1));
}
