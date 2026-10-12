import { chromium, devices } from '@playwright/test';

const BASE = 'http://localhost:3000';
const PAGES = [
  '/', '/properties', '/agents', '/about', '/contact', '/rules', '/privacy',
  '/terms', '/credits', '/forgot-password',
  '/services', '/services/3d-design', '/services/aerial-photography',
  '/services/architecture', '/services/utm-surveying',
];

const VIEWPORTS = [
  { name: '360', ...devices['iPhone 13 Mini'], viewport: { width: 360, height: 780 }, isMobile: true, hasTouch: true },
  { name: '390', ...devices['iPhone 14 Pro'], viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
  { name: '768', viewport: { width: 768, height: 1024 }, isMobile: false, hasTouch: false },
  { name: '1440', viewport: { width: 1440, height: 900 }, isMobile: false, hasTouch: false },
];

// Clean device descriptors (override viewport properly)
function mk(v) {
  return { ...v, viewport: { ...v.viewport } };
}

const out = [];

function selectorFor(el) {
  try {
    if (el.id) return `#${el.id}`;
    const cls = (typeof el.className === 'string' && el.className.trim())
      ? '.' + el.className.trim().split(/\s+/).slice(0, 3).join('.') : '';
    const tag = el.tagName.toLowerCase();
    return `${tag}${cls}`.slice(0, 120);
  } catch { return el.tagName?.toLowerCase() || 'unknown'; }
}

async function scanPage(page, url, vpName) {
  const res = [];
  try {
    await page.goto(BASE + url, { waitUntil: 'networkidle', timeout: 30000 });
  } catch (e) {
    try { await page.waitForLoadState('domcontentloaded'); } catch {}
  }
  await page.waitForTimeout(700);

  const data = await page.evaluate(() => {
    const selectorFor = (el) => {
      try {
        if (el.id) return `#${el.id}`;
        const cls = (typeof el.className === 'string' && el.className.trim())
          ? '.' + el.className.trim().split(/\s+/).slice(0, 3).join('.') : '';
        return `${el.tagName.toLowerCase()}${cls}`.slice(0, 120);
      } catch { return 'unknown'; }
    };
    const de = document.documentElement;
    const vw = de.clientWidth;
    const report = {
      vw, vh: de.clientHeight,
      docScrollW: de.scrollWidth, docClientW: de.clientWidth,
      bodyScrollW: document.body.scrollWidth,
      overflows: [], tapTargets: [], inputs: [], fixed: [],
      persianDigits: null, selectCount: document.querySelectorAll('select').length,
      hScrollContainers: [],
      title: document.title,
      inputZoom: [],
    };

    // Persian digit check
    const txt = (document.body.innerText || '').slice(0, 4000);
    report.persianDigits = { hasPersian: /[۰-۹]/.test(txt), hasLatin: /[0-9]/.test(txt.replace(/[۰-۹]/g, '')) };

    // Horizontal overflow: outermost offenders
    const all = document.querySelectorAll('*');
    const reported = new Set();
    for (const el of all) {
      const r = el.getBoundingClientRect();
      if (r.width === 0 && r.height === 0) continue;
      const st = getComputedStyle(el);
      if (st.display === 'none' || st.visibility === 'hidden') continue;
      const overRight = r.right - vw;
      const overLeft = -r.left;
      if (overRight > 2 || overLeft > 2) {
        // skip if ancestor already reported
        let anc = el.parentElement, skip = false;
        while (anc && anc !== document.body) {
          if (reported.has(anc)) { skip = true; break; }
          anc = anc.parentElement;
        }
        if (skip) continue;
        reported.add(el);
        report.overflows.push({
          sel: (el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (typeof el.className === 'string' && el.className ? '.' + el.className.trim().split(/\s+/).slice(0, 4).join('.') : '')).slice(0, 140),
          overRightPx: Math.round(overRight * 10) / 10,
          overLeftPx: Math.round(overLeft * 10) / 10,
          rect: { l: Math.round(r.left), r: Math.round(r.right), w: Math.round(r.width) },
          dir: st.direction,
        });
        if (report.overflows.length >= 8) break;
      }
    }

    // Horizontally scrollable containers (usable tables/grids)
    for (const el of all) {
      const st = getComputedStyle(el);
      const ox = st.overflowX;
      if ((ox === 'auto' || ox === 'scroll') && el.scrollWidth > el.clientWidth + 4) {
        report.hScrollContainers.push({
          sel: (el.tagName.toLowerCase() + (typeof el.className === 'string' && el.className ? '.' + el.className.trim().split(/\s+/).slice(0, 3).join('.') : '')).slice(0, 100),
          sw: el.scrollWidth, cw: el.clientWidth,
        });
      }
    }

    // Tap targets
    const interactive = document.querySelectorAll('a, button, [role="button"], input[type="submit"], input[type="button"], summary, [onclick], select');
    const seen = new Set();
    for (const el of interactive) {
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      const st = getComputedStyle(el);
      if (st.display === 'none' || st.visibility === 'hidden' || st.pointerEvents === 'none') continue;
      if (r.bottom < 0 || r.top > window.innerHeight) continue; // only in-viewport
      const key = selectorFor(el) + Math.round(r.top);
      if (seen.has(key)) continue;
      seen.add(key);
      if (r.width < 40 || r.height < 40) {
        const txt = (el.innerText || el.getAttribute('aria-label') || el.getAttribute('title') || '').trim().slice(0, 30);
        report.tapTargets.push({
          sel: selectorFor(el).slice(0, 100), w: Math.round(r.width), h: Math.round(r.height),
          txt, tag: el.tagName.toLowerCase(),
        });
        if (report.tapTargets.length >= 12) break;
      }
    }

    // Inputs / textareas font size (iOS zoom)
    for (const el of document.querySelectorAll('input, textarea, select')) {
      const st = getComputedStyle(el);
      if (st.display === 'none') continue;
      if (el.type === 'hidden' || el.type === 'checkbox' || el.type === 'radio') continue;
      report.inputZoom.push({
        sel: selectorFor(el).slice(0, 80),
        fs: st.fontSize, h: Math.round(el.getBoundingClientRect().height),
        type: el.tagName.toLowerCase() + (el.type ? ':' + el.type : ''),
        inputmode: el.getAttribute('inputmode'), dir: st.direction,
      });
    }

    // Fixed / sticky elements
    for (const el of all) {
      const st = getComputedStyle(el);
      if (st.position === 'fixed' || st.position === 'sticky') {
        const r = el.getBoundingClientRect();
        if (r.width === 0 || r.height === 0) continue;
        report.fixed.push({
          sel: selectorFor(el).slice(0, 100), pos: st.position,
          rect: { t: Math.round(r.top), b: Math.round(r.bottom), l: Math.round(r.left), r: Math.round(r.right) },
          z: st.zIndex, h: Math.round(r.height), w: Math.round(r.width),
        });
      }
    }
    return report;
  });
  data.url = url; data.vp = vpName;
  res.push(data);
  return data;
}

const browser = await chromium.launch();
for (const vp of VIEWPORTS) {
  const context = await browser.newContext(mk(vp));
  const page = await context.newPage();
  for (const url of PAGES) {
    const r = await scanPage(page, url, vp.name);
    const issues = [];
    if (r.docScrollW > r.docClientW + 1) issues.push(`HOVERFLOW doc ${r.docScrollW}>${r.docClientW} +${r.docScrollW - r.docClientW}px [${r.overflows.slice(0, 4).map(o => `${o.sel} R+${o.overRightPx} L+${o.overLeftPx}`).join(' | ')}]`);
    if (r.tapTargets.length) issues.push(`TAP<40px: ${r.tapTargets.slice(0, 6).map(t => `${t.sel}(${t.w}x${t.h})"${t.txt}"`).join(' | ')}`);
    if (r.inputZoom.length) issues.push(`INPUTS: ${r.inputZoom.slice(0, 8).map(i => `${i.type} fs=${i.fs} h=${i.h} im=${i.inputmode}`).join(' | ')}`);
    if (r.fixed.length) issues.push(`FIXED: ${r.fixed.slice(0, 6).map(f => `${f.sel} ${f.pos} ${f.w}x${f.h} t=${f.rect.t} z=${f.z}`).join(' | ')}`);
    if (r.hScrollContainers.length) issues.push(`HSCROLL: ${r.hScrollContainers.map(h => `${h.sel} sw=${h.sw} cw=${h.cw}`).join(' | ')}`);
    console.log(`\n=== [${vp.name}] ${url} ===`);
    console.log(issues.length ? issues.join('\n') : 'CLEAN');
  }
  await context.close();
}
await browser.close();
