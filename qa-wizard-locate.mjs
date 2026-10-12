// TEMP QA script — wizard steps 1-2 (location select deep-dive). DELETE AFTER USE.
import { launch, newContext, login, OVERFLOW_SCAN, TAP_SCAN, INPUT_SCAN, measureSelect, log, BASE } from "./qa-helper.mjs";
import fs from "node:fs";

const SHOTS = "/tmp/opencode/qa-shots";
fs.mkdirSync(SHOTS, { recursive: true });

const vpName = process.argv[2] || "360x780";
const vp = {
  "360x780": { width: 360, height: 780, isMobile: true, hasTouch: true },
  "390x844": { width: 390, height: 844, isMobile: true, hasTouch: true },
}[vpName];
if (!vp) throw new Error("vp must be 360x780 or 390x844");

const browser = await launch();
const context = await newContext(browser, vp);
await login(context);
const page = await context.newPage();
page.on("console", (m) => {
  if (m.type() === "error") console.log(`[console.error] ${m.text().slice(0, 150)}`);
});

await page.goto(BASE + "/dashboard/properties/new", { waitUntil: "networkidle", timeout: 45000 });
await page.waitForTimeout(800);

// ---------- Page shell / step indicator / bottom nav ----------
const shell = await page.evaluate(() => {
  const out = {};
  const ol = document.querySelector('ol[aria-label="مراحل ثبت آگهی"]');
  if (ol) {
    const or = ol.getBoundingClientRect();
    const cs = getComputedStyle(ol);
    const lis = [...ol.querySelectorAll(":scope > li")];
    out.stepIndicator = {
      left: Math.round(or.left), width: Math.round(or.width), height: Math.round(or.height),
      overflowX: cs.overflowX, childCount: lis.length,
      liWidths: lis.map((li) => Math.round(li.getBoundingClientRect().width)),
      firstLiBox: (() => { const r = lis[0].getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height) }; })(),
      labelSample: (() => { const s = ol.querySelector("span.hidden"); if (!s) return null; const c = getComputedStyle(s); return { display: c.display, fontSize: c.fontSize }; })(),
      anyLabelVisible: lis.some((li) => { const s = li.querySelector("span.hidden"); return s && getComputedStyle(s).display !== "none" && s.getBoundingClientRect().height > 0; }),
    };
  }
  const bottomNav = document.querySelector("nav.fixed, [class*='fixed']")?.closest("nav") || [...document.querySelectorAll("nav")].find((n) => getComputedStyle(n).position === "fixed");
  if (bottomNav) {
    const r = bottomNav.getBoundingClientRect();
    const cs = getComputedStyle(bottomNav);
    out.bottomNav = { top: Math.round(r.top), height: Math.round(r.height), z: cs.zIndex, position: cs.position, paddingBottom: cs.paddingBottom };
  }
  // wizard nav buttons
  const btns = [...document.querySelectorAll("button")].filter((b) => /مرحله بعد|مرحله قبل/.test(b.textContent || ""));
  out.wizardNav = btns.map((b) => {
    const r = b.getBoundingClientRect();
    return { label: (b.textContent || "").trim(), top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height), w: Math.round(r.width), bottomClearanceVsNav: bottomNav ? Math.round(bottomNav.getBoundingClientRect().top - r.bottom) : null, visibleInViewport: r.bottom <= window.innerHeight };
  });
  // page scroll height vs viewport, content clearance
  out.docHeight = document.documentElement.scrollHeight;
  out.innerH = window.innerHeight;
  out.contentBottomPadding = getComputedStyle(document.querySelector("main") || document.body).paddingBottom;
  return out;
});
log(`${vpName} /dashboard/properties/new SHELL (step1)`, { shell, overflow: await page.evaluate(OVERFLOW_SCAN), inputs: await page.evaluate(INPUT_SCAN) });

// ---------- Step 1 selects ----------
const s1a = await measureSelect(page, "نوع معامله را انتخاب کنید", { selectText: "فروش" });
log(`${vpName} step1 transaction select`, s1a);
const s1b = await measureSelect(page, "نوع ملک را انتخاب کنید", { selectText: "آپارتمان" });
log(`${vpName} step1 propertyType select`, s1b);

await page.locator("#title").fill("آپارتمان آزمایشی ممیزی رابط کاربری موبایل");
await page.waitForTimeout(200);
await page.locator('button[type="button"]', { hasText: "مرحله بعد" }).first().click();
await page.waitForTimeout(600);

// ---------- Step 2: province select ----------
const prov = await measureSelect(page, "استان را انتخاب کنید", { touch: true });
log(`${vpName} step2 PROVINCE select (open + touch)`, prov);
// screenshot of open popup
try {
  await page.locator('button[aria-label="استان را انتخاب کنید"]').click({ timeout: 3000 });
} catch {}
await page.waitForTimeout(300);
await page.screenshot({ path: `${SHOTS}/${vpName}-step2-province-open.png` });
await page.keyboard.press("Escape");
await page.waitForTimeout(250);
const provSel = await measureSelect(page, "استان را انتخاب کنید", { selectText: "تهران" });
log(`${vpName} step2 PROVINCE select (pick تهران)`, provSel);

await page.waitForTimeout(400);

// ---------- Step 2: city select (the 425-option list) ----------
const cityMeasure = await measureSelect(page, "شهر را انتخاب کنید", { touch: true });
log(`${vpName} step2 CITY select (open + touch)`, cityMeasure);

// open again, screenshot, then try clicking a far option without any scroll
await page.locator('button[aria-label="شهر را انتخاب کنید"]').click();
await page.waitForTimeout(300);
await page.screenshot({ path: `${SHOTS}/${vpName}-step2-city-open.png` });
const farCity = await page.evaluate(() => {
  const items = [...document.querySelectorAll('[role="option"]')];
  return { count: items.length, first: items[0]?.textContent?.trim(), mid: items[Math.floor(items.length / 2)]?.textContent?.trim(), last: items[items.length - 1]?.textContent?.trim() };
});
log(`${vpName} step2 CITY options census`, farCity);
// attempt normal click on the LAST option (Playwright will try to scroll it into view)
const lastOption = page.locator('[role="option"]').last();
let lastClickErr = null;
try {
  await lastOption.click({ timeout: 4000 });
} catch (e) {
  lastClickErr = String(e).split("\n").slice(0, 3).join(" | ").slice(0, 300);
}
log(`${vpName} step2 CITY last-option click attempt`, { lastClickErr });

// popup still open? measure whether manual scrollTop assignment can reveal it
const manualScroll = await page.evaluate(() => {
  const c = document.querySelector('[role="listbox"]');
  const vp = c && c.querySelector("[data-radix-select-viewport]");
  if (!vp) return { open: false };
  const before = { sh: vp.scrollHeight, ch: vp.clientHeight, st: vp.scrollTop };
  vp.scrollTop = 5000;
  const after = { st: vp.scrollTop };
  vp.scrollTop = 0;
  // what does the listbox content wrapper allow?
  const ccs = getComputedStyle(c);
  return { open: true, before, afterSetScrollTop: after.st, contentOverflow: ccs.overflow, contentHeight: Math.round(c.getBoundingClientRect().height), contentBottom: Math.round(c.getBoundingClientRect().bottom), innerH: window.innerHeight };
});
log(`${vpName} step2 CITY manual scrollTop test`, manualScroll);
await page.keyboard.press("Escape");
await page.waitForTimeout(200);

// ---------- Step 2: select a real city via keyboard-ish path: pick a mid option after forced scroll ----------
// Instead: pick the FIRST visible city to keep the flow alive (e.g. «اسلامشهر» or whatever), then measure district select.
const cityPick = await measureSelect(page, "شهر را انتخاب کنید", { selectText: (farCity.first || "").slice(0, 8) });
log(`${vpName} step2 CITY select (pick first option)`, cityPick);
await page.waitForTimeout(400);

// ---------- district select ----------
const distMeasure = await measureSelect(page, "منطقه را انتخاب کنید (اختیاری)", { touch: true });
log(`${vpName} step2 DISTRICT select (open + touch)`, distMeasure);
await page.keyboard.press("Escape");
await page.waitForTimeout(150);

// ---------- step 2 overflow + nav reachability ----------
log(`${vpName} step2 overflow`, await page.evaluate(OVERFLOW_SCAN));
const step2shot = await page.screenshot({ path: `${SHOTS}/${vpName}-step2-form.png` });

await browser.close();
console.log("\nWIZARD LOCATE AUDIT DONE");
