/**
 * AUDIT 01 — /map city picker (province + city selects) at mobile viewports.
 * Report-only; prints JSON findings. No source files touched.
 */
import { chromium } from "@playwright/test";

const BASE = "http://localhost:3000";
const out = [];
const log = (o) => {
  out.push(o);
  console.log(JSON.stringify(o, null, 2));
};

async function openPickerPage(browser, vp) {
  const ctx = await browser.newContext({
    viewport: { width: vp.w, height: vp.h },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 2,
    locale: "fa-IR",
  });
  const page = await ctx.newPage();
  await page.goto(`${BASE}/map`, { waitUntil: "domcontentloaded", timeout: 60000 });
  await page.waitForLoadState("networkidle", { timeout: 30000 }).catch(() => {});
  return { ctx, page };
}

async function measureListbox(page, tag) {
  const content = page.locator('[role="listbox"]').first();
  const info = await content.evaluate((el) => {
    const cs = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    const viewport = el.querySelector("[data-radix-select-viewport]");
    const vcs = viewport ? getComputedStyle(viewport) : null;
    const vr = viewport ? viewport.getBoundingClientRect() : null;
    return {
      contentRect: { x: r.x, y: r.y, w: r.width, h: r.height },
      contentStyles: {
        maxHeight: cs.maxHeight,
        overflowY: cs.overflowY,
        overflowX: cs.overflowX,
        position: cs.position,
        bottom: cs.bottom,
      },
      contentScrollHeight: el.scrollHeight,
      contentClientHeight: el.clientHeight,
      viewportRect: vr
        ? { x: vr.x, y: vr.y, w: vr.width, h: vr.height }
        : null,
      viewportStyles: vcs
        ? {
            maxHeight: vcs.maxHeight,
            overflowY: vcs.overflowY,
            position: vcs.position,
            bottom: vcs.bottom,
          }
        : null,
      viewportScrollHeight: viewport ? viewport.scrollHeight : null,
      viewportClientHeight: viewport ? viewport.clientHeight : null,
      optionCount: el.querySelectorAll('[role="option"]').length,
      optionH: (() => {
        const o = el.querySelector('[role="option"]');
        return o ? o.getBoundingClientRect().height : null;
      })(),
      scrollUpBtn: !!el.parentElement.querySelector('[data-radix-popper-content-wrapper] [data-radix-select-scroll-up-button]') || el.ownerDocument.body.querySelectorAll('[data-radix-select-scroll-up-button]').length,
      scrollBtnsVisible: Array.from(
        el.ownerDocument.body.querySelectorAll('[data-radix-select-scroll-up-button], [data-radix-select-scroll-down-button]'),
      ).map((b) => {
        const s = getComputedStyle(b);
        return { display: s.display, pointerEvents: s.pointerEvents };
      }),
      popperWrapper: (() => {
        const wrap = el.closest("[data-radix-popper-content-wrapper]");
        if (!wrap) return null;
        const s = getComputedStyle(wrap);
        const wr = wrap.getBoundingClientRect();
        return {
          rect: { x: wr.x, y: wr.y, w: wr.width, h: wr.height },
          maxHeight: s.maxHeight,
          minWidth: s.minWidth,
        };
      })(),
    };
  });
  const vw = await page.evaluate(() => ({
    innerW: window.innerWidth,
    innerH: window.innerHeight,
    visualViewportH: window.visualViewport?.height ?? null,
    docClientW: document.documentElement.clientWidth,
    scrollbarW: window.innerWidth - document.documentElement.clientWidth,
  }));
  const fits = {
    bottomOverflowPx:
      info.contentRect.y + info.contentRect.h - vw.visualViewportH,
    visibleBottomEdge: Math.min(
      info.contentRect.y + info.contentRect.h,
      vw.visualViewportH,
    ),
  };
  log({ tag, listbox: info, window: vw, fits });
  return { info, vw, fits };
}

async function touchScrollPopup(page, dir = "up", steps = 12) {
  // swipe on the popup body (from lower area to upper = scroll down the list)
  const box = await page.locator('[role="listbox"]').first().boundingBox();
  if (!box) return false;
  const cx = box.x + box.width / 2;
  const startY = dir === "up" ? box.y + box.height - 40 : box.y + 40;
  const endY = dir === "up" ? box.y + 40 : box.y + box.height - 40;
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [{ x: cx, y: startY }],
  });
  for (let i = 1; i <= steps; i++) {
    const y = startY + ((endY - startY) * i) / steps;
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ x: cx, y }],
    });
    await page.waitForTimeout(16);
  }
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
  await cdp.detach().catch(() => {});
  await page.waitForTimeout(250);
  return true;
}

async function popupScrollState(page) {
  return page.evaluate(() => {
    const el = document.querySelector('[role="listbox"]');
    if (!el) return null;
    const viewport = el.querySelector("[data-radix-select-viewport]");
    return {
      contentH: el.getBoundingClientRect().height,
      viewportScrollTop: viewport?.scrollTop ?? null,
      viewportScrollHeight: viewport?.scrollHeight ?? null,
      viewportClientHeight: viewport?.clientHeight ?? null,
    };
  });
}

async function countOptions(page) {
  return page.locator('[role="listbox"] [role="option"]').count();
}

async function auditViewport(browser, vp) {
  log({ tag: "===== PICKER VIEWPORT =====", vp });
  const { ctx, page } = await openPickerPage(browser, vp);

  // horizontal overflow check on /map
  const overflow = await page.evaluate(() => ({
    docScrollW: document.documentElement.scrollWidth,
    innerW: window.innerWidth,
    offenders: Array.from(document.querySelectorAll("*"))
      .filter((el) => {
        const r = el.getBoundingClientRect();
        return r.right > window.innerWidth + 1 || r.left < -1;
      })
      .slice(0, 12)
      .map((el) => ({
        tag: el.tagName,
        cls: String(el.className).slice(0, 90),
        left: Math.round(el.getBoundingClientRect().left),
        right: Math.round(el.getBoundingClientRect().right),
        w: Math.round(el.getBoundingClientRect().width),
      })),
  }));
  log({ tag: "picker page horizontal overflow", vp, overflow });

  // --- province select ---
  const provTrigger = page
    .locator('button[role="combobox"][aria-label="استان"]')
    .first();
  const provBox = await provTrigger.boundingBox();
  log({ tag: "province trigger box", provBox });
  await provTrigger.tap();
  await page
    .locator('[role="listbox"]')
    .waitFor({ state: "visible", timeout: 8000 })
    .catch(() => {});
  await page.waitForTimeout(400);
  await measureListbox(page, `province listbox @${vp.w}x${vp.h}`);
  const provCount = await countOptions(page);
  log({ tag: "province option count", provCount });

  // wheel scroll check on province popup
  const before = await popupScrollState(page);
  await page
    .locator('[role="listbox"]')
    .first()
    .hover()
    .catch(() => {});
  await page.mouse.wheel(0, 400);
  await page.waitForTimeout(300);
  const afterWheel = await popupScrollState(page);
  log({
    tag: "province popup wheel-scroll delta",
    before,
    afterWheel,
    wheelScrolled:
      afterWheel && before && afterWheel.viewportScrollTop !== before.viewportScrollTop,
  });

  // touch swipe check
  await touchScrollPopup(page, "up");
  const afterSwipe = await popupScrollState(page);
  log({
    tag: "province popup touch-swipe delta",
    afterSwipe,
    swipeScrolled:
      afterSwipe && before && afterSwipe.viewportScrollTop !== before.viewportScrollTop,
  });

  // select the province with most cities (try فارس / خراسان رضوی by label)
  const provLabels = await page
    .locator('[role="listbox"] [role="option"]')
    .allInnerTexts();
  log({ tag: "province labels", provLabels });
  // tap a late option (last one) to prove reachability
  const lastOpt = page
    .locator('[role="listbox"] [role="option"]')
    .nth(provCount - 1);
  const lastVisible = await lastOpt.isVisible().catch(() => false);
  if (lastVisible) {
    await lastOpt.tap().catch((e) => log({ tag: "tap last province failed", err: String(e) }));
  } else {
    log({ tag: "last province option NOT visible/reachable directly" });
  }
  await page.waitForTimeout(400);

  // choose the province with the max cities by re-opening and reading labels
  const selected = await page
    .locator('button[role="combobox"][aria-label="استان"]')
    .innerText()
    .catch(() => null);
  log({ tag: "province selected", selected });
  await page.keyboard.press("Escape").catch(() => {});
  await page.waitForTimeout(200);
  // close any popup
  await page.mouse.click(10, 10).catch(() => {});
  await page.waitForTimeout(300);

  // --- city select (now enabled) ---
  const cityTrigger = page
    .locator('button[role="combobox"][aria-label="شهر"]')
    .first();
  const cityDisabled = await cityTrigger.isDisabled().catch(() => true);
  log({ tag: "city trigger disabled?", cityDisabled });
  if (!cityDisabled) {
    await cityTrigger.tap();
    await page
      .locator('[role="listbox"]')
      .waitFor({ state: "visible", timeout: 8000 })
      .catch(() => {});
    await page.waitForTimeout(400);
    await measureListbox(page, `city listbox @${vp.w}x${vp.h}`);
    const cityCount = await countOptions(page);
    log({ tag: "city option count", cityCount });

    // can we see/tap the LAST city (deep in the alphabet)?
    const lastCity = page
      .locator('[role="listbox"] [role="option"]')
      .nth(cityCount - 1);
    const lastText = await lastCity.innerText().catch(() => "?");
    const lb0 = await popupScrollState(page);
    // swipe attempt #1
    await touchScrollPopup(page, "up");
    const lb1 = await popupScrollState(page);
    await touchScrollPopup(page, "up");
    const lb2 = await popupScrollState(page);
    await touchScrollPopup(page, "up");
    const lb3 = await popupScrollState(page);
    log({
      tag: "city popup swipe ladder",
      lastOptionText: lastText,
      lb0,
      lb1,
      lb2,
      lb3,
      scrolledAtAll:
        lb1 && lb0 && lb1.viewportScrollTop !== lb0.viewportScrollTop,
    });
    // is last option within viewport now?
    const lastBox = await lastCity
      .boundingBox()
      .catch(() => null);
    log({ tag: "last city option box after swipes", lastBox });
    if (lastBox && lastBox.y > 0 && lastBox.y + lastBox.height < vp.h) {
      await lastCity.tap().catch(() => {});
      await page.waitForTimeout(400);
      const chosen = await page
        .locator('button[role="combobox"][aria-label="شهر"]')
        .innerText()
        .catch(() => null);
      log({ tag: "city selected after swipe+tap", chosen });
    } else {
      log({ tag: "last city option still NOT reachable by touch swipe" });
    }

    // wheel on city popup
    const cw0 = await popupScrollState(page);
    await page.mouse.wheel(0, 600).catch(() => {});
    await page.waitForTimeout(300);
    const cw1 = await popupScrollState(page);
    log({
      tag: "city popup wheel delta",
      cw0,
      cw1,
      wheelScrolled: cw1 && cw0 && cw1.viewportScrollTop !== cw0.viewportScrollTop,
    });

    // keyboard type-ahead workaround: open again, type to reach a late option
    await page.keyboard.press("Escape").catch(() => {});
    await page.waitForTimeout(300);
  }
  await ctx.close();
}

const browser = await chromium.launch();
try {
  await auditViewport(browser, { w: 360, h: 780 });
  await auditViewport(browser, { w: 390, h: 844 });
} finally {
  await browser.close();
}
await import("node:fs").then((fs) =>
  fs.writeFileSync("audit-01-picker-result.json", JSON.stringify(out, null, 2)),
);
