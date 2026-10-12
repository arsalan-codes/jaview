/* REPORT-ONLY audit: /map?city=tehran — mobile controls, panels, chips, overflow. */
import { chromium } from "@playwright/test";
import fs from "node:fs";

const BASE = "http://localhost:3000";
const OUT = "tmp-audit-map-explorer-result.json";
const results = { explorer: [], errors: [] };

function rec(viewport, area, data) {
  results.explorer.push({ viewport, area, ...data });
  console.log(`[${viewport}] ${area}: ${JSON.stringify(data)}`);
}

async function openExplorer(page, viewportName, viewport) {
  await page.goto(`${BASE}/map?city=tehran`, { waitUntil: "domcontentloaded", timeout: 90000 });
  // wait for map ready, generous; retry once
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      await page.waitForSelector('[data-ready="true"]', { timeout: attempt === 1 ? 90000 : 60000 });
      rec(viewportName, "map-ready", { attempt });
      break;
    } catch (e) {
      if (attempt === 2) {
        rec(viewportName, "map-ready", { attempt, FAILED: true, readyAttr: await page.getAttribute("div[data-mode]", "data-ready").catch(() => null) });
      } else {
        rec(viewportName, "map-retry", { attempt });
        await page.reload({ waitUntil: "domcontentloaded" });
      }
    }
  }
  await page.waitForTimeout(1500);
}

async function overflowCheck(page, viewportName) {
  const o = await page.evaluate(() => {
    const doc = document.documentElement;
    const vw = doc.clientWidth;
    const bad = [];
    for (const el of document.querySelectorAll("body *")) {
      const r = el.getBoundingClientRect();
      if (r.width > 2 && (r.right > vw + 1 || r.left < -1)) {
        bad.push({ tag: el.tagName.toLowerCase(), cls: String(el.className).slice(0, 70), left: Math.round(r.left), right: Math.round(r.right) });
        if (bad.length >= 10) break;
      }
    }
    return { scrollW: doc.scrollWidth, clientW: vw, bodyScrollW: document.body.scrollWidth, offenders: bad };
  });
  rec(viewportName, "h-overflow", o);
}

async function geometry(page, viewportName) {
  const g = await page.evaluate(() => {
    const box = (el) => {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right) };
    };
    const explorer = document.querySelector("div[data-mode]");
    const topbar = explorer?.querySelector(":scope > div.pointer-events-none");
    const topbarPills = topbar ? [...topbar.querySelectorAll(":scope .pointer-events-auto")] : [];
    const toolbar = document.querySelector("[role='toolbar']");
    const btns = toolbar ? [...toolbar.querySelectorAll("button")] : [];
    const chipsRow = [...(explorer?.querySelectorAll(":scope > div[dir='ltr']") ?? [])];
    const header = document.querySelector("header");
    const select = topbar?.querySelector("select");
    const hitTest = (x, y) => {
      const el = document.elementFromPoint(x, y);
      if (!el) return null;
      const b = el.closest("button, select, a, [role='toolbar']");
      return b ? (b.getAttribute("aria-label") || b.textContent?.trim().slice(0, 18)) : el.tagName + "." + String(el.className).slice(0, 30);
    };
    return {
      win: { w: window.innerWidth, h: window.innerHeight },
      explorer: box(explorer),
      siteHeader: box(header),
      siteHeaderFixed: header ? getComputedStyle(header).position : null,
      topbar: box(topbar),
      topbarPills: topbarPills.map((p) => ({ box: box(p), text: p.textContent?.trim().slice(0, 26) })),
      providerSelect: select ? { box: box(select.closest("label")), selectBox: box(select) } : null,
      toolbar: box(toolbar),
      toolbarOverflow: toolbar ? { scrollW: toolbar.scrollWidth, clientW: toolbar.clientWidth, scrollableX: toolbar.scrollWidth > toolbar.clientWidth } : null,
      controlButtons: btns.map((b) => ({ label: b.getAttribute("aria-label"), box: box(b), disabled: b.disabled })),
      chipsRows: chipsRow.map((row) => ({
        cls: String(row.className).slice(0, 60),
        box: box(row),
        scrollableX: row.scrollWidth > row.clientWidth,
        scrollW: row.scrollWidth, clientW: row.clientWidth,
        chips: [...row.querySelectorAll("button, a")].slice(0, 4).map((c) => ({ box: box(c), label: (c.getAttribute("aria-label") || c.textContent)?.trim().slice(0, 18) })),
      })),
      markers: [...document.querySelectorAll(".amlak3d-marker")].length,
      markerSample: box(document.querySelector(".amlak3d-marker")),
      hitToolbarCenter: toolbar ? hitTest(toolbar.getBoundingClientRect().x + toolbar.getBoundingClientRect().width / 2, toolbar.getBoundingClientRect().y + toolbar.getBoundingClientRect().height / 2) : null,
      hitZoomIn: btns[0] ? hitTest(btns[0].getBoundingClientRect().x + btns[0].getBoundingClientRect().width / 2, btns[0].getBoundingClientRect().y + btns[0].getBoundingClientRect().height / 2) : null,
    };
  });
  rec(viewportName, "geometry", g);
  return g;
}

function overlap(a, b) {
  if (!a || !b) return null;
  const x = Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left));
  const y = Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
  return { px: x * y, overlapY: y > 0, overlapX: x > 0 };
}

async function touchSwipeH(page, fromX, fromY, dx, isTouch) {
  if (!isTouch) return;
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: fromX, y: fromY }] });
  for (let i = 1; i <= 10; i++) {
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ x: fromX + (dx * i) / 10, y: fromY }],
    });
    await page.waitForTimeout(16);
  }
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await page.waitForTimeout(350);
}

async function auditExplorer(viewportName, viewport, isTouch) {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({
    viewport, isMobile: viewport.width < 800, hasTouch: isTouch,
    locale: "fa-IR", timezoneId: "Asia/Tehran",
  });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => results.errors.push(`${viewportName}: ${String(e).slice(0, 150)}`));
  const shot = (n) => page.screenshot({ path: `tmp-shot-map-${viewportName}-${n}.png` }).catch(() => {});
  try {
    await openExplorer(page, viewportName, viewport);
    await overflowCheck(page, viewportName);
    const g = await geometry(page, viewportName);

    // overlaps: toolbar vs chips rows; topbar vs site header
    for (let i = 0; i < g.chipsRows.length; i++) {
      const ov = overlap(g.toolbar, g.chipsRows[i].box);
      if (ov?.overlapY) rec(viewportName, `overlap-toolbar-vs-chipsRow${i}`, ov);
    }
    const ovHeader = overlap(g.siteHeader, g.topbar);
    rec(viewportName, "overlap-siteHeader-vs-topbar", ovHeader ?? { none: true });

    // can the toolbar strip be touch-scrolled to reveal hidden buttons?
    if (g.toolbarOverflow?.scrollableX) {
      const tb = await page.locator("[role='toolbar']").boundingBox();
      const cx = Math.min(Math.max(tb.x + tb.width / 2, 10), viewport.width - 10);
      const cy = Math.min(Math.max(tb.y + tb.height / 2, 10), viewport.height - 10);
      const before = await page.evaluate(() => document.querySelector("[role='toolbar']").scrollLeft);
      await touchSwipeH(page, cx, cy, isTouch ? -220 : 0, isTouch);
      const after = await page.evaluate(() => document.querySelector("[role='toolbar']").scrollLeft);
      rec(viewportName, "toolbar-touch-scroll", { before, after, moved: before !== after });
    }

    // can the quick-chips row be touch-scrolled?
    const chipsRow = page.locator("div[data-mode] > div[dir='ltr']").first();
    if (await chipsRow.count()) {
      const cb = await chipsRow.boundingBox().catch(() => null);
      if (cb) {
        const before = await page.evaluate(() => {
          const rows = [...document.querySelectorAll("div[data-mode] > div[dir='ltr']")];
          const r = rows.find((x) => x.scrollWidth > x.clientWidth);
          return r ? r.scrollLeft : null;
        });
        if (before !== null) {
          const cx = Math.min(Math.max(cb.x + cb.width / 2, 10), viewport.width - 10);
          const cy = Math.min(Math.max(cb.y + cb.height / 2, 10), viewport.height - 10);
          await touchSwipeH(page, cx, cy, isTouch ? -220 : 0, isTouch);
          const after = await page.evaluate(() => {
            const rows = [...document.querySelectorAll("div[data-mode] > div[dir='ltr']")];
            const r = rows.find((x) => x.scrollWidth > x.clientWidth);
            return r ? r.scrollLeft : null;
          });
          rec(viewportName, "chips-touch-scroll", { before, after, moved: before !== after });
        } else {
          rec(viewportName, "chips-touch-scroll", { note: "no chips row overflows" });
        }
      }
    }

    // tap targets
    const small = g.controlButtons.filter((b) => b.box && (b.box.w < 44 || b.box.h < 44));
    rec(viewportName, "control-tap-targets", { total: g.controlButtons.length, below44: small.map((b) => b.label) });

    /* ---- 2D/3D toggle ---- */
    const toggle3d = page.locator("[role='toolbar'] button", { hasText: /^2D$/ }).first();
    if (await toggle3d.count()) {
      await toggle3d.click({ timeout: 5000 });
      await page.waitForTimeout(1200);
      const mode = await page.getAttribute("div[data-mode]", "data-mode");
      rec(viewportName, "toggle-2d3d", { afterClick: mode });
      const btnNow = await page.locator("[role='toolbar'] button", { hasText: /^3D$/ }).first().count();
      rec(viewportName, "toggle-label-swapped", { shows3D: btnNow === 1 });
      await page.locator("[role='toolbar'] button", { hasText: /^3D$/ }).first().click().catch(() => {});
      await page.waitForTimeout(800);
    }

    /* ---- provider select (native select) ---- */
    if (g.providerSelect) {
      const opts = await page.evaluate(() => {
        const s = document.querySelector("div[data-mode] select");
        return s ? { count: s.options.length, selected: s.selectedOptions[0]?.textContent, size: s.getBoundingClientRect().width } : null;
      });
      rec(viewportName, "provider-select", opts);
      // change provider -> satellite if exists
      const changed = await page.evaluate(() => {
        const s = document.querySelector("div[data-mode] select");
        if (!s || s.options.length < 2) return null;
        const sat = [...s.options].find((o) => /ماهواره|ساتل|satellite|Google/i.test(o.textContent));
        const idx = sat ? sat.index : 1;
        s.selectedIndex = idx;
        s.dispatchEvent(new Event("change", { bubbles: true }));
        return s.selectedOptions[0]?.textContent;
      });
      if (changed) {
        await page.waitForTimeout(6000);
        const state = await page.evaluate(() => ({
          ready: document.querySelector("div[data-mode]")?.getAttribute("data-ready"),
        }));
        rec(viewportName, "provider-changed", { changed, ...state });
        // switch back
        await page.evaluate(() => {
          const s = document.querySelector("div[data-mode] select");
          s.selectedIndex = 0;
          s.dispatchEvent(new Event("change", { bubbles: true }));
        });
        await page.waitForTimeout(5000);
      }
    }

    /* ---- quick place chip ---- */
    const chip = page.locator("div[dir='ltr'] button[aria-label^='نمایش ساختمان']").first();
    if (await chip.count()) {
      const chipBox = await chip.boundingBox();
      rec(viewportName, "quick-chip-box", { chipBox });
      await chip.click({ timeout: 5000 });
      await page.waitForTimeout(1500);
      const panel = await page.evaluate(() => {
        const aside = document.querySelector("aside[aria-label^='اطلاعات ساختمان']");
        if (!aside) return { open: false };
        const r = aside.getBoundingClientRect();
        const scrollEl = aside.querySelector(".overflow-y-auto") || aside.querySelector("div.flex-1");
        return {
          open: true,
          box: { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) },
          winH: window.innerHeight,
          maxH: getComputedStyle(aside).maxHeight,
          scrollable: scrollEl ? { clientH: scrollEl.clientHeight, scrollH: scrollEl.scrollHeight } : null,
          coversToolbar: (() => {
            const tb = document.querySelector("[role='toolbar']");
            if (!tb) return null;
            const a = aside.getBoundingClientRect(), b = tb.getBoundingClientRect();
            return Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)) > 0;
          })(),
          closeBtn: (() => {
            const btn = aside.querySelector("button[aria-label='بستن اطلاعات ساختمان']");
            if (!btn) return null;
            const r = btn.getBoundingClientRect();
            return { w: Math.round(r.width), h: Math.round(r.height), y: Math.round(r.y) };
          })(),
        };
      });
      rec(viewportName, "building-panel", panel);
      await shot("building-panel");
      // scroll panel
      if (panel.scrollable && panel.scrollable.scrollH > panel.scrollable.clientH) {
        const scrolled = await page.evaluate(() => {
          const aside = document.querySelector("aside[aria-label^='اطلاعات ساختمان']");
          const el = aside.querySelector(".overflow-y-auto") || aside.querySelector("div.flex-1");
          el.scrollTop = el.scrollHeight;
          return el.scrollTop > 0;
        });
        rec(viewportName, "panel-scroll", { scrolled });
      }
      // close
      const closed = await page.evaluate(() => {
        const btn = document.querySelector("aside[aria-label^='اطلاعات ساختمان'] button[aria-label='بستن اطلاعات ساختمان']");
        btn?.click();
        return true;
      });
      await page.waitForTimeout(600);
      const panelGone = await page.evaluate(() => !document.querySelector("aside[aria-label^='اطلاعات ساختمان']"));
      rec(viewportName, "panel-close", { closed, panelGone });
    } else {
      rec(viewportName, "quick-chip", { found: false });
    }

    /* ---- marker tap -> property mini card ---- */
    const markerCount = await page.locator(".amlak3d-marker").count();
    if (markerCount > 0) {
      const m = page.locator(".amlak3d-marker").first();
      const mb = await m.boundingBox().catch(() => null);
      rec(viewportName, "marker-box", { markerCount, mb });
      if (mb && mb.x > 0 && mb.y > 0) {
        await m.click({ timeout: 5000 }).catch(async (e) => {
          rec(viewportName, "marker-click-fallback", { err: String(e).split("\n")[0] });
          // force via JS click (still exercises the handler chain)
          await page.evaluate(() => document.querySelector(".amlak3d-marker")?.click());
        });
        await page.waitForTimeout(900);
        const card = await page.evaluate(() => {
          const aside = document.querySelector("aside[aria-label^='ملک:']");
          if (!aside) return { open: false };
          const r = aside.getBoundingClientRect();
          const btn = aside.querySelector("button[aria-label='بستن کارت ملک']");
          const br = btn?.getBoundingClientRect();
          return {
            open: true,
            box: { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) },
            winW: window.innerWidth,
            closeBtn: br ? { w: Math.round(br.width), h: Math.round(br.height) } : null,
            links: [...aside.querySelectorAll("a")].map((a) => ({ text: a.textContent.trim().slice(0, 20), box: (() => { const r2 = a.getBoundingClientRect(); return { w: Math.round(r2.width), h: Math.round(r2.height) }; })() })),
          };
        });
        rec(viewportName, "property-card", card);
        await shot("property-card");
        if (card.open) {
          await page.evaluate(() => document.querySelector("aside[aria-label^='ملک:'] button[aria-label='بستن کارت ملک']")?.click());
          await page.waitForTimeout(400);
        }
      }
    }

    /* ---- fullscreen ---- */
    const fsBtn = page.locator("[role='toolbar'] button[aria-label='تمام‌صفحه']");
    if (await fsBtn.count()) {
      await fsBtn.click({ timeout: 5000 }).catch((e) => rec(viewportName, "fullscreen-click-FAILED", { err: String(e).split("\n")[0] }));
      await page.waitForTimeout(1200);
      const fsState = await page.evaluate(() => ({
        fullscreenEl: !!document.fullscreenElement,
        explorerRect: (() => { const r = document.querySelector("div[data-mode]")?.getBoundingClientRect(); return r ? { w: Math.round(r.width), h: Math.round(r.height) } : null; })(),
      }));
      rec(viewportName, "fullscreen", fsState);
      await shot("fullscreen");
      if (fsState.fullscreenEl) {
        await page.evaluate(() => document.exitFullscreen?.());
        await page.waitForTimeout(600);
      }
    }

    /* ---- reset view ---- */
    const reset = page.locator("[role='toolbar'] button[aria-label='نمای اولیه']");
    if (await reset.count()) {
      await reset.click({ timeout: 5000 }).catch(() => {});
      await page.waitForTimeout(800);
      rec(viewportName, "reset-clicked", { ok: true });
    }
  } catch (e) {
    results.errors.push(`${viewportName} fatal: ${String(e).slice(0, 300)}`);
    await shot("FAIL");
    console.error(`FATAL ${viewportName}:`, String(e).split("\n")[0]);
  }
  await browser.close();
}

await auditExplorer("360x780", { width: 360, height: 780 }, true);
await auditExplorer("390x844", { width: 390, height: 844 }, true);

/* tablet + desktop: geometry + panel only (fast) */
for (const [name, vp, touch] of [["768x1024", { width: 768, height: 1024 }, true], ["1440x900", { width: 1440, height: 900 }, false]]) {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: vp, hasTouch: touch, isMobile: touch, locale: "fa-IR" });
  const page = await ctx.newPage();
  try {
    await openExplorer(page, name, vp);
    await overflowCheck(page, name);
    await geometry(page, name);
    const g = results.explorer.filter((r) => r.viewport === name);
    const geo = g.find((r) => r.area === "geometry");
    // open building panel via chip on desktop to check side panel
    const chip = page.locator("div[dir='ltr'] button[aria-label^='نمایش ساختمان']").first();
    if (await chip.count()) {
      await chip.click();
      await page.waitForTimeout(1500);
      const panel = await page.evaluate(() => {
        const aside = document.querySelector("aside[aria-label^='اطلاعات ساختمان']");
        if (!aside) return { open: false };
        const r = aside.getBoundingClientRect();
        return { open: true, box: { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }, winW: window.innerWidth };
      });
      rec(name, "building-panel-desktop", panel);
    }
    void geo;
  } catch (e) {
    results.errors.push(`${name}: ${String(e).slice(0, 200)}`);
  }
  await browser.close();
}

fs.writeFileSync(OUT, JSON.stringify(results, null, 2));
console.log(`\nSaved ${OUT}`);
