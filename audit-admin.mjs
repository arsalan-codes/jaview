import { chromium } from "@playwright/test";
import fs from "node:fs";

const BASE = "http://localhost:3000";
const OUT = "/tmp/opencode/admin-audit-results.json";
const SHOTS = "/tmp/opencode/shots";
fs.mkdirSync(SHOTS, { recursive: true });

const ROUTES = [
  "/admin",
  "/admin/users",
  "/admin/agents",
  "/admin/properties",
  "/admin/reports",
  "/admin/categories",
  "/admin/regions",
  "/admin/messages",
  "/admin/settings",
  "/admin/activity",
];

const VIEWPORTS = [
  { name: "360x780", width: 360, height: 780, isMobile: true, hasTouch: true },
  { name: "390x844", width: 390, height: 844, isMobile: true, hasTouch: true },
  { name: "768x1024", width: 768, height: 1024, isMobile: false, hasTouch: false },
  { name: "1440x900", width: 1440, height: 900, isMobile: false, hasTouch: false },
];

const PROBE = `() => {
  const vw = window.innerWidth, vh = window.innerHeight;
  const de = document.documentElement;
  const res = {
    vw, vh,
    rootFontSize: getComputedStyle(de).fontSize,
    docScrollX: de.scrollWidth - de.clientWidth,
    bodyScrollX: document.body.scrollWidth - document.body.clientWidth,
    culprits: [], tables: [], fields: [], smallFont: [], noLabel: [],
    charts: [], covered: [], fixedLayers: [], contrast: [], rowHeights: [],
    smallTaps: [], overlapping: [], actionBtns: [],
  };

  const all = [...document.querySelectorAll("body *")];
  const flagged = all.filter((el) => {
    const r = el.getBoundingClientRect();
    if (r.width < 4 || r.height < 4) return false;
    const cs = getComputedStyle(el);
    if (cs.display === "none" || cs.visibility === "hidden") return false;
    return r.right > vw + 1 || r.left < -1;
  });
  const flaggedSet = new Set(flagged);
  const top = flagged.filter((el) => !flaggedSet.has(el.parentElement));
  for (const el of top.slice(0, 10)) {
    const r = el.getBoundingClientRect();
    let inScroller = false, p = el.parentElement;
    while (p) {
      const cs = getComputedStyle(p);
      if (/(auto|scroll)/.test(cs.overflowX)) { inScroller = true; break; }
      p = p.parentElement;
    }
    res.culprits.push({
      tag: el.tagName.toLowerCase(),
      cls: (typeof el.className === "string" ? el.className : "").slice(0, 110),
      left: Math.round(r.left), right: Math.round(r.right), w: Math.round(r.width),
      overhang: Math.round(Math.max(r.right - vw, -r.left)),
      inScroller,
    });
  }

  // tables
  document.querySelectorAll("table").forEach((t, i) => {
    let sc = null, p = t.parentElement;
    while (p) {
      const cs = getComputedStyle(p);
      if (/(auto|scroll)/.test(cs.overflowX)) { sc = p; break; }
      p = p.parentElement;
    }
    const cw = sc ? sc.clientWidth : t.clientWidth;
    const sw = sc ? sc.scrollWidth : t.scrollWidth;
    const scrollable = sw > cw + 1;
    let scrollWorks = null;
    if (sc && scrollable) {
      const before = sc.scrollLeft;
      sc.scrollLeft = 40;
      scrollWorks = sc.scrollLeft > 0;
      sc.scrollLeft = before;
    }
    const bar = sc ? sc.offsetHeight - sc.clientHeight : 0;
    const rows = [...t.querySelectorAll("tbody tr")];
    const rowH = rows.map((r) => Math.round(r.getBoundingClientRect().height));
    const container = sc || t;
    const btns = [...container.querySelectorAll("button, a[href]")].filter((b) => {
      const r = b.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) return false;
      const cs = getComputedStyle(b);
      return cs.display !== "none" && cs.visibility !== "hidden";
    });
    const sizes = btns.map((b) => {
      const r = b.getBoundingClientRect();
      return { text: (b.innerText || b.getAttribute("aria-label") || b.getAttribute("title") || "").trim().replace(/\\s+/g, " ").slice(0, 18), w: Math.round(r.width), h: Math.round(r.height) };
    });
    res.tables.push({
      i, hasScroller: !!sc, scrollable, cw, sw, overhang: sw - cw,
      barThickness: bar, scrollWorks,
      rows: rows.length, maxRowH: rowH.length ? Math.max(...rowH) : 0,
      btnCount: sizes.length,
      minH: sizes.length ? Math.min(...sizes.map((s) => s.h)) : null,
      smallBtns: sizes.filter((s) => s.h < 44 || s.w < 44).slice(0, 8),
    });
  });

  // form fields
  const fields = [...document.querySelectorAll('input:not([type=hidden]):not([type=checkbox]):not([type=radio]), textarea, select')].filter((el) => {
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return false;
    const cs = getComputedStyle(el);
    return cs.display !== "none" && cs.visibility !== "hidden";
  });
  for (const el of fields) {
    const cs = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    const item = { tag: el.tagName.toLowerCase(), id: el.id || null, name: el.name || null, fs: cs.fontSize, h: Math.round(r.height), w: Math.round(r.width) };
    if (parseFloat(cs.fontSize) < 16) res.smallFont.push(item);
    const labeled =
      (el.id && document.querySelector('label[for="' + el.id + '"]')) ||
      el.getAttribute("aria-label") ||
      el.getAttribute("aria-labelledby") ||
      el.closest("label");
    if (!labeled) res.noLabel.push({ tag: item.tag, id: el.id || null, ph: (el.placeholder || "").slice(0, 24) });
    res.fields.push(item);
  }

  // charts
  const seen = new Set();
  for (const el of document.querySelectorAll(".recharts-wrapper, [class*=recharts]")) {
    const wrap = el.closest(".recharts-wrapper") || el;
    if (seen.has(wrap)) continue;
    seen.add(wrap);
    const r = wrap.getBoundingClientRect();
    let clip = null, p = wrap.parentElement;
    while (p && p !== document.body) {
      const cs = getComputedStyle(p);
      if (/(hidden|clip)/.test(cs.overflowX)) { clip = p.className.toString().slice(0, 60); break; }
      p = p.parentElement;
    }
    res.charts.push({ cls: (wrap.className || "").toString().slice(0, 70), w: Math.round(r.width), right: Math.round(r.right), clippedBy: clip });
  }

  // fixed / sticky layers
  for (const el of all.slice(0, 3000)) {
    const cs = getComputedStyle(el);
    if ((cs.position === "fixed" || cs.position === "sticky") && parseInt(cs.zIndex) >= 30) {
      const r = el.getBoundingClientRect();
      if (r.width < 4 || r.height < 4) continue;
      res.fixedLayers.push({ tag: el.tagName.toLowerCase(), cls: (el.className || "").toString().slice(0, 70), pos: cs.position, z: cs.zIndex, h: Math.round(r.height), w: Math.round(r.width) });
    }
  }

  // overlay coverage check on interactive elements
  let checked = 0;
  for (const el of document.querySelectorAll("main button, main a[href], main input, main select, main textarea")) {
    if (checked >= 25) break;
    const r = el.getBoundingClientRect();
    if (r.width < 4 || r.height < 4) continue;
    const cy = Math.min(Math.max(r.top + r.height / 2, 0), vh - 1);
    const cx = Math.min(Math.max(r.left + r.width / 2, 0), vw - 1);
    const top = document.elementFromPoint(cx, cy);
    checked++;
    if (top && !el.contains(top) && !top.contains(el)) {
      res.covered.push({ sel: el.tagName.toLowerCase() + "." + (el.className || "").toString().split(" ").slice(0, 3).join("."), text: (el.innerText || el.getAttribute("aria-label") || "").trim().slice(0, 16), coveredBy: top.tagName.toLowerCase() + "." + (top.className || "").toString().split(" ").slice(0, 3).join(".") });
      if (res.covered.length >= 6) break;
    }
  }

  // small tap targets in main
  const taps = [...document.querySelectorAll("main button, main a[href], main [role=button]")]
    .filter((b) => {
      const r = b.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) return false;
      const cs = getComputedStyle(b);
      return cs.display !== "none" && cs.visibility !== "hidden";
    });
  for (const b of taps) {
    const r = b.getBoundingClientRect();
    if (r.height < 44 || r.width < 44) {
      res.smallTaps.push({ text: (b.innerText || b.getAttribute("aria-label") || b.title || "").trim().replace(/\s+/g, " ").slice(0, 16), w: Math.round(r.width), h: Math.round(r.height) });
    }
  }
  res.smallTaps = res.smallTaps.slice(0, 10);

  // pairwise overlapping visible buttons
  const vis = taps.slice(0, 40).map((b) => ({ b, r: b.getBoundingClientRect() }));
  for (let i = 0; i < vis.length; i++) {
    for (let j = i + 1; j < vis.length; j++) {
      const a = vis[i].r, c = vis[j].r;
      const ox = Math.min(a.right, c.right) - Math.max(a.left, c.left);
      const oy = Math.min(a.bottom, c.bottom) - Math.max(a.top, c.top);
      if (ox > 2 && oy > 2) {
        res.overlapping.push({
          a: (vis[i].b.innerText || "").trim().slice(0, 10) || "?",
          b: (vis[j].b.innerText || "").trim().slice(0, 10) || "?",
          ox: Math.round(ox), oy: Math.round(oy),
        });
        if (res.overlapping.length >= 5) break;
      }
    }
    if (res.overlapping.length >= 5) break;
  }

  // moderation action buttons + gaps in their group
  const byParent = new Map();
  for (const b of taps) {
    const t = (b.innerText || "").trim();
    if (/^(تأیید|رد|آرشیو|حذف)$/.test(t)) {
      const p = b.parentElement;
      if (!byParent.has(p)) byParent.set(p, []);
      const r = b.getBoundingClientRect();
      byParent.get(p).push({ t, r });
    }
  }
  res.actionGroups = [...byParent.values()].map((g) => {
    g.sort((x, y) => x.r.left - y.r.left);
    const gaps = [];
    for (let i = 1; i < g.length; i++) gaps.push(Math.round(g[i].r.left - g[i - 1].r.right));
    return { btns: g.map((x) => x.t + ":" + Math.round(x.r.width) + "x" + Math.round(x.r.height)), gaps };
  }).slice(0, 4);

  // contrast quick-pass on chip/badge-like elements
  function lum(c) {
    const m = c.match(/rgba?\\(([\\d.]+),\\s*([\\d.]+),\\s*([\\d.]+)(?:,\\s*([\\d.]+))?\\)/);
    if (!m) return null;
    if (m[4] !== undefined && parseFloat(m[4]) === 0) return null;
    const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(+m[1]) + 0.7152 * f(+m[2]) + 0.0722 * f(+m[3]);
  }
  function effBg(el) {
    let p = el;
    while (p && p !== document.documentElement) {
      const l = lum(getComputedStyle(p).backgroundColor);
      if (l !== null) return l;
      p = p.parentElement;
    }
    return lum("rgb(255,255,255)");
  }
  const chipSel = '[class*="rounded-full"], [class*="badge"], [class*="Badge"], [class*="chip"]';
  const chipSeen = new Set();
  for (const el of document.querySelectorAll(chipSel)) {
    const txt = (el.innerText || "").trim();
    if (!txt || txt.length > 14) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 4 || r.height < 4) continue;
    const cs = getComputedStyle(el);
    const fg = lum(cs.color);
    if (fg === null) continue;
    const bg = effBg(el);
    const ratio = (Math.max(fg, bg) + 0.05) / (Math.min(fg, bg) + 0.05);
    const px = parseFloat(cs.fontSize);
    const bold = parseInt(cs.fontWeight) >= 600;
    const large = px >= 24 || (px >= 18.66 && bold);
    const need = large ? 3 : 4.5;
    const key = txt + "|" + cs.color + "|" + Math.round(ratio * 100);
    if (ratio < need && !chipSeen.has(key)) {
      chipSeen.add(key);
      res.contrast.push({ text: txt.slice(0, 12), fs: px, color: cs.color, ratio: Math.round(ratio * 100) / 100, need });
      if (res.contrast.length >= 8) break;
    }
  }
  return res;
}`;

async function measureDialog(page) {
  return page.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    if (!dlg) return null;
    const r = dlg.getBoundingClientRect();
    const cs = getComputedStyle(dlg);
    const scrollable = dlg.scrollHeight > dlg.clientHeight + 1;
    const before = dlg.scrollTop;
    dlg.scrollTop = 30;
    const scrollWorks = dlg.scrollTop > 0;
    dlg.scrollTop = before;
    const fields = [...dlg.querySelectorAll("textarea, input, select")].map((el) => {
      const er = el.getBoundingClientRect();
      return { tag: el.tagName.toLowerCase(), fs: getComputedStyle(el).fontSize, h: Math.round(er.height), visible: er.height > 0 && er.bottom <= window.innerHeight && er.top >= 0 };
    });
    const btns = [...dlg.querySelectorAll("button")].map((b) => {
      const br = b.getBoundingClientRect();
      return { text: (b.innerText || b.getAttribute("aria-label") || "").trim().slice(0, 16), w: Math.round(br.width), h: Math.round(br.height), visible: br.height > 0 && br.bottom <= window.innerHeight + 1 && br.top >= -1 };
    });
    return {
      rect: { left: Math.round(r.left), right: Math.round(r.right), top: Math.round(r.top), bottom: Math.round(r.bottom), w: Math.round(r.width), h: Math.round(r.height) },
      vh: window.innerHeight,
      overflowsV: r.bottom > window.innerHeight + 1 || r.top < -1,
      maxH: cs.maxHeight,
      scrollable, scrollWorks,
      fields, btns,
      overlayZ: getComputedStyle(document.querySelector("[data-radix-dialog-overlay], .fixed.inset-0") || dlg).zIndex,
    };
  });
}

const results = [];
const browser = await chromium.launch();

for (const vp of VIEWPORTS) {
  const ctx = await browser.newContext({
    viewport: { width: vp.width, height: vp.height },
    isMobile: vp.isMobile,
    hasTouch: vp.hasTouch,
    deviceScaleFactor: 2,
    locale: "fa-IR",
  });
  const login = await ctx.request.post(`${BASE}/api/auth/login`, {
    data: { email: "admin@example.com", password: "123456789" },
  });
  if (!login.ok()) { console.error(`LOGIN FAILED ${vp.name}: ${login.status()}`); await ctx.close(); continue; }

  for (const route of ROUTES) {
    const page = await ctx.newPage();
    const entry = { viewport: vp.name, route };
    try {
      await page.goto(`${BASE}${route}`, { waitUntil: "load", timeout: 30000 });
      await page.waitForLoadState("networkidle").catch(() => {});
      await page.waitForTimeout(1500);
      entry.probe = await page.evaluate("(" + PROBE + ")()");

      const slug = route === "/admin" ? "dash" : route.replace("/admin/", "");
      await page.screenshot({ path: `${SHOTS}/${vp.name}-${slug}.png`, fullPage: true }).catch(() => {});

      // --- route-specific interactions at 360/390/768 ---
      if (vp.width < 1000) {
        // nav audit: is admin nav reachable?
        entry.nav = await page.evaluate(() => {
          const aside = document.querySelector("aside");
          const asideVisible = !!aside && aside.getBoundingClientRect().width > 0;
          const adminLinks = [...document.querySelectorAll('a[href^="/admin"]')].filter((a) => a.getBoundingClientRect().width > 0 && a.getBoundingClientRect().height > 0);
          const headerBtns = [...document.querySelectorAll("header button, header a")].map((b) => (b.innerText || b.getAttribute("aria-label") || "").trim().slice(0, 20));
          const menuish = [...document.querySelectorAll("button")].filter((b) => {
            const lab = ((b.getAttribute("aria-label") || "") + " " + (b.innerText || "")).toLowerCase();
            return /منو|menu|فهرست|تنظیمات مدیریت/.test(lab) && b.getBoundingClientRect().width > 0;
          }).map((b) => (b.getAttribute("aria-label") || b.innerText).trim());
          return { asideVisible, visibleAdminLinks: adminLinks.length, headerBtns, menuButtons: menuish };
        });

        // properties: reject dialog
        if (route === "/admin/properties") {
          try {
            const rejectBtn = page.locator("button", { hasText: "رد" }).first();
            if ((await rejectBtn.count()) > 0 && (await rejectBtn.isVisible())) {
              await rejectBtn.click({ timeout: 5000 });
              await page.waitForSelector('[role="dialog"]', { timeout: 5000 });
              await page.waitForTimeout(400);
              entry.rejectDialog = await measureDialog(page);
              await page.screenshot({ path: `${SHOTS}/${vp.name}-reject-dialog.png`, fullPage: false }).catch(() => {});
              await page.keyboard.press("Escape");
              await page.waitForTimeout(400);
            } else {
              entry.rejectDialog = "NO_REJECT_BUTTON";
            }
          } catch (e) { entry.rejectDialog = "ERR:" + e.message.slice(0, 120); }
        }

        // categories: inline form (no dialog) — probe + smallTaps cover it

        // messages: measure list item geometry
        if (route === "/admin/messages") {
          entry.messages = await page.evaluate(() => {
            const items = [...document.querySelectorAll("main li, main article, main [class*=rounded-card], main [class*=rounded-lg]")].filter((el) => {
              const r = el.getBoundingClientRect();
              return r.height > 30 && r.width > 100;
            }).slice(0, 6).map((el) => {
              const r = el.getBoundingClientRect();
              return { w: Math.round(r.width), h: Math.round(r.height), cls: (el.className || "").toString().slice(0, 60) };
            });
            return items;
          });
        }
      }
    } catch (e) {
      entry.error = e.message.slice(0, 200);
    }
    results.push(entry);
    console.log(`${vp.name} ${route} done`);
    await page.close();
  }
  await ctx.close();
}

await browser.close();
fs.writeFileSync(OUT, JSON.stringify(results, null, 1));
console.log("WROTE", OUT);
