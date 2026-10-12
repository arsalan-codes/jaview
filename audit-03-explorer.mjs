/**
 * AUDIT 03 — /map?city=tehran explorer: layout, controls, chips, overflow,
 * pointer-events bands at 4 viewports. Waits for [data-ready="true"]
 * (60s, one retry). UI measured regardless of tile rendering.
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

async function gotoExplorer(page, vp) {
  await page.goto(`${BASE}/map?city=tehran`, {
    waitUntil: "domcontentloaded",
    timeout: 60000,
  });
  const readySel = '[data-ready="true"]';
  try {
    await page.waitForSelector(readySel, { timeout: 60000 });
    return "ready";
  } catch {
    // one retry (flaky tiles / style fetch)
    await page.reload({ waitUntil: "domcontentloaded" });
    try {
      await page.waitForSelector(readySel, { timeout: 60000 });
      return "ready-after-retry";
    } catch {
      return "never-ready";
    }
  }
}

async function layoutProbe(page, vp, readyState) {
  const data = await page.evaluate(() => {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const pick = (sel) => {
      const el = document.querySelector(sel);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return {
        sel,
        rect: { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) },
        display: cs.display,
        pointerEvents: cs.pointerEvents,
        zIndex: cs.zIndex,
        scrollW: el.scrollWidth,
        clientW: el.clientWidth,
        scrollH: el.scrollHeight,
        clientH: el.clientHeight,
      };
    };
    const header = document.querySelector("header.fixed");
    const hr = header?.getBoundingClientRect();
    const buttons = Array.from(
      document.querySelectorAll('[role="toolbar"] button'),
    ).map((b) => {
      const r = b.getBoundingClientRect();
      return {
        label: b.getAttribute("aria-label"),
        w: Math.round(r.width),
        h: Math.round(r.height),
        x: Math.round(r.x),
        y: Math.round(r.y),
        visible: r.right > 0 && r.left < vw,
        disabled: b.disabled,
      };
    });
    const chips = Array.from(
      document.querySelectorAll('button[aria-label^="نمایش ساختمان"]'),
    ).map((b) => {
      const r = b.getBoundingClientRect();
      return { text: b.textContent.trim().slice(0, 24), w: Math.round(r.width), h: Math.round(r.height), y: Math.round(r.y) };
    });
    // what intercepts a touch in the "empty" part of each overlay band?
    const intercept = (x, y) => {
      const el = document.elementFromPoint(x, y);
      if (!el) return null;
      const path = [];
      let n = el;
      for (let i = 0; i < 4 && n; i++) {
        path.push(`${n.tagName}.${String(n.className).split(" ").slice(0, 2).join(".")}`);
        n = n.parentElement;
      }
      return { at: `${x},${y}`, tag: el.tagName, cls: String(el.className).slice(0, 80), isCanvas: el.tagName === "CANVAS", path };
    };
    return {
      vw,
      vh,
      docScrollW: document.documentElement.scrollWidth,
      horizontalOverflowPx: document.documentElement.scrollWidth - vw,
      offenders: Array.from(document.querySelectorAll("body *"))
        .filter((el) => {
          const r = el.getBoundingClientRect();
          return (r.right > vw + 1 || r.left < -1) && r.width > 0;
        })
        .slice(0, 10)
        .map((el) => ({
          tag: el.tagName,
          cls: String(el.className).slice(0, 70),
          left: Math.round(el.getBoundingClientRect().left),
          right: Math.round(el.getBoundingClientRect().right),
        })),
      fixedHeader: hr ? { h: Math.round(hr.height), bottom: Math.round(hr.bottom), zIndex: getComputedStyle(header).zIndex } : null,
      mapRoot: pick('[data-mode]'),
      titlePill: pick("div.glass-dark.h-11"),
      providerSelect: pick('select[aria-label="سبک نقشه"]'),
      providerPill: pick('label.glass-dark'),
      toolbarWrapper: pick("div.absolute.inset-x-0.bottom-24"),
      toolbar: pick('[role="toolbar"]'),
      toolbarButtons: buttons,
      quickPlaces: chips.length ? chips : null,
      quickPlacesWrap: pick("div.absolute.inset-x-0.bottom-8"),
      pinTray: pick("div.absolute.inset-x-0.bottom-16"),
      loadingOverlay: pick("div.absolute.inset-0.z-20"),
      errorBanner: pick('[role="alert"]'),
      intercepts: {
        mapCenter: intercept(vw / 2, vh / 2),
        toolbarBand: intercept(vw / 2, (function(){ const t = document.querySelector('[role="toolbar"]'); if (!t) return 0; const r = t.getBoundingClientRect(); return r.top + r.height / 2; })()),
        toolbarBandEmptyX: intercept(24, (function(){ const t = document.querySelector('[role="toolbar"]'); if (!t) return 0; const r = t.getBoundingClientRect(); return r.top + r.height / 2; })()),
        chipsBand: (function(){ const t = document.querySelector("div.absolute.inset-x-0.bottom-8"); if (!t) return null; const r = t.getBoundingClientRect(); return intercept(vw - 24, r.top + r.height / 2); })(),
        belowHeaderTopBar: (function(){ const t = document.querySelector("div.glass-dark.h-11"); if (!t) return null; const r = t.getBoundingClientRect(); return intercept(vw / 2, r.top + r.height / 2); })(),
      },
      markers: {
        count: document.querySelectorAll(".amlak3d-marker").length,
        firstBox: (() => {
          const m = document.querySelector(".amlak3d-marker");
          if (!m) return null;
          const r = m.getBoundingClientRect();
          return { w: Math.round(r.width), h: Math.round(r.height) };
        })(),
      },
    };
  });
  log({ tag: "explorer layout", vp, readyState, ...data });
  return data;
}

async function touchSwipe(page, fromX, fromY, toX, toY, steps = 12) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [{ x: fromX, y: fromY }],
  });
  for (let i = 1; i <= steps; i++) {
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [
        { x: fromX + ((toX - fromX) * i) / steps, y: fromY + ((toY - fromY) * i) / steps },
      ],
    });
    await page.waitForTimeout(14);
  }
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await cdp.detach();
  await page.waitForTimeout(300);
}

const browser = await chromium.launch();

for (const vp of [
  { w: 360, h: 780, touch: true },
  { w: 390, h: 844, touch: true },
  { w: 768, h: 1024, touch: false },
  { w: 1440, h: 900, touch: false },
]) {
  const tag = `${vp.w}x${vp.h}`;
  const ctx = await browser.newContext({
    viewport: { width: vp.w, height: vp.h },
    isMobile: vp.touch,
    hasTouch: vp.touch,
    locale: "fa-IR",
  });
  const page = await ctx.newPage();
  const readyState = await gotoExplorer(page, vp);
  await page.waitForTimeout(800);
  const data = await layoutProbe(page, vp, readyState);
  await page.screenshot({ path: `/tmp/opencode/shots/03-explorer-${tag}.png`, fullPage: false });

  if (vp.touch && data.toolbar) {
    // toolbar horizontal scrollability
    const tb = await page.locator('[role="toolbar"]').boundingBox();
    const before = await page
      .locator('[role="toolbar"]')
      .evaluate((el) => el.scrollLeft);
    await touchSwipe(page, tb.x + tb.width - 20, tb.y + tb.height / 2, tb.x + 20, tb.y + tb.height / 2);
    const after = await page
      .locator('[role="toolbar"]')
      .evaluate((el) => el.scrollLeft);
    log({ tag: "toolbar swipe scroll", vp, scrollBefore: before, scrollAfter: after, scrollable: before !== after });
  }

  if (vp.touch && data.markers?.count > 0) {
    // tap first visible marker → PropertyMiniCard
    const m = page.locator(".amlak3d-marker").first();
    const mb = await m.boundingBox();
    if (mb) {
      await page.touchscreen.tap(mb.x + mb.width / 2, mb.y + mb.height / 2);
      await page.waitForTimeout(900);
      const card = await page.evaluate(() => {
        const aside = document.querySelector('aside[aria-label^="ملک:"]');
        if (!aside) return null;
        const r = aside.getBoundingClientRect();
        const close = aside.querySelector('button[aria-label="بستن کارت ملک"]');
        const cr = close?.getBoundingClientRect();
        const tb = document.querySelector('[role="toolbar"]')?.getBoundingClientRect();
        const qp = document.querySelector("div.absolute.inset-x-0.bottom-8")?.getBoundingClientRect();
        return {
          rect: { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) },
          coversViewportBottomPct: Math.round(((r.bottom - r.top) / window.innerHeight) * 100),
          overlapsToolbar: tb ? !(r.top > tb.bottom || r.bottom < tb.top) : null,
          overlapsChips: qp ? !(r.top > qp.bottom || r.bottom < qp.top) : null,
          closeBox: cr ? { x: Math.round(cr.x), y: Math.round(cr.y), w: Math.round(cr.width), h: Math.round(cr.height) } : null,
          text: aside.textContent.trim().slice(0, 60),
        };
      });
      log({ tag: "property mini card after marker tap", vp, card });
      await page.screenshot({ path: `/tmp/opencode/shots/03-marker-card-${tag}.png` });
      if (card?.closeBox) {
        await page
          .locator('button[aria-label="بستن کارت ملک"]')
          .tap();
        await page.waitForTimeout(400);
        log({
          tag: "mini card closed?",
          stillOpen: !!(await page.locator('aside[aria-label^="ملك"], aside[aria-label^="ملک:"]').count()),
        });
      }
    }
  }

  if (vp.touch && data.quickPlaces?.length) {
    // tap a quick place chip → BuildingPanel
    await page.locator('button[aria-label^="نمایش ساختمان"]').first().tap();
    await page.waitForTimeout(1200);
    const panel = await page.evaluate(() => {
      const aside = document.querySelector('aside[aria-label^="اطلاعات ساختمان"]');
      if (!aside) return null;
      const r = aside.getBoundingClientRect();
      const inner = aside.querySelector(".overflow-y-auto");
      const close = aside.querySelector('button[aria-label="بستن اطلاعات ساختمان"]');
      const cr = close?.getBoundingClientRect();
      const tb = document.querySelector('[role="toolbar"]')?.getBoundingClientRect();
      const qp = document.querySelector("div.absolute.inset-x-0.bottom-8")?.getBoundingClientRect();
      return {
        rect: { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) },
        viewportPct: Math.round(((r.bottom - r.top) / window.innerHeight) * 100),
        scrollable: inner ? { scrollH: inner.scrollHeight, clientH: inner.clientHeight } : null,
        overlapsToolbar: tb ? !(r.top > tb.bottom || r.bottom < tb.top) : null,
        overlapsChips: qp ? !(r.top > qp.bottom || r.bottom < qp.top) : null,
        closeBox: cr ? { w: Math.round(cr.width), h: Math.round(cr.height), x: Math.round(cr.x), y: Math.round(cr.y) } : null,
        maxHeight: getComputedStyle(aside).maxHeight,
      };
    });
    log({ tag: "building panel after chip tap", vp, panel });
    await page.screenshot({ path: `/tmp/opencode/shots/03-building-panel-${tag}.png` });
    if (panel?.closeBox) {
      await page.locator('button[aria-label="بستن اطلاعات ساختمان"]').tap();
      await page.waitForTimeout(300);
      const closed = await page.evaluate(() => !document.querySelector('aside[aria-label^="اطلاعات ساختمان"]'));
      log({ tag: "building panel closed?", closed });
    }
    // swipe the panel body to prove scroll
    if (panel?.scrollable && panel.scrollable.scrollH > panel.scrollable.clientH) {
      const pb = await page.locator('aside[aria-label^="اطلاعات ساختمان"]').boundingBox();
      await touchSwipe(page, pb.x + pb.width / 2, pb.y + pb.height - 60, pb.x + pb.width / 2, pb.y + 60);
      const scrolled = await page.evaluate(() => {
        const inner = document.querySelector('aside[aria-label^="اطلاعات ساختمان"] .overflow-y-auto');
        return inner ? inner.scrollTop : null;
      });
      log({ tag: "building panel swipe scroll", vp, scrollTop: scrolled });
      await page.locator('button[aria-label="بستن اطلاعات ساختمان"]').tap().catch(() => {});
    }
  }

  if (vp.touch) {
    // 2D/3D toggle
    const btn3d = page.locator('button[aria-label*="سه‌بعدی"], button[aria-label*="دوبعدی"]').first();
    if (await btn3d.count()) {
      const modeBefore = await page.getAttribute('[data-mode]', "data-mode");
      await btn3d.tap();
      await page.waitForTimeout(900);
      const modeAfter = await page.getAttribute('[data-mode]', "data-mode");
      log({ tag: "2D/3D toggle", vp, modeBefore, modeAfter, works: modeBefore !== modeAfter });
    }
    // fullscreen toggle
    const fsBtn = page.locator('button[aria-label="تمام‌صفحه"]');
    if (await fsBtn.count()) {
      let fb = await fsBtn.boundingBox();
      if (!fb) {
        // scroll toolbar to reach it
        await page.locator('[role="toolbar"]').evaluate((el) => (el.scrollLeft = el.scrollWidth));
        await page.waitForTimeout(300);
        fb = await fsBtn.boundingBox();
      }
      if (fb) {
        await page.touchscreen.tap(fb.x + fb.width / 2, fb.y + fb.height / 2);
        await page.waitForTimeout(1200);
        const fsState = await page.evaluate(() => ({
          fullscreenElement: !!document.fullscreenElement,
          vh: window.innerHeight,
        }));
        log({ tag: "fullscreen entered", vp, ...fsState });
        await page.screenshot({ path: `/tmp/opencode/shots/03-fullscreen-${tag}.png` });
        const exitBtn = page.locator('button[aria-label="خروج از تمام‌صفحه"]');
        const eb = await exitBtn.boundingBox().catch(() => null);
        if (eb) {
          await page.touchscreen.tap(eb.x + eb.width / 2, eb.y + eb.height / 2);
          await page.waitForTimeout(1000);
          const fsAfter = await page.evaluate(() => document.fullscreenElement);
          log({ tag: "fullscreen exited", vp, stillFullscreen: !!fsAfter });
        } else {
          log({ tag: "fullscreen EXIT button not found after entering", vp });
          await page.evaluate(() => document.exitFullscreen?.()).catch(() => {});
        }
      } else {
        log({ tag: "fullscreen button unreachable in toolbar", vp });
      }
    }
  }
  await ctx.close();
}

await browser.close();
writeFileSync("audit-03-result.json", JSON.stringify(out, null, 2));
