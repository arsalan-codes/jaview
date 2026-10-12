import { chromium, devices } from '@playwright/test';

const BASE = 'http://localhost:3000';
const log = (...a) => console.log(...a);
const browser = await chromium.launch();
const MOBILE = { ...devices['iPhone 13 Mini'], viewport: { width: 360, height: 780 }, isMobile: true, hasTouch: true };

// get a property slug
const ctx0 = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const p0 = await ctx0.newPage();
await p0.goto(BASE + '/properties?page=2', { waitUntil: 'networkidle', timeout: 30000 }).catch(() => {});
await p0.waitForTimeout(600);
const slug = await p0.evaluate(() => {
  const a = document.querySelector('a[href^="/properties/"]');
  return a ? a.getAttribute('href') : null;
});
log('P0 property URL:', slug);
await ctx0.close();
if (!slug) { console.error('NO PROPERTY FOUND'); process.exit(1); }

// ---------- MOBILE 360 ----------
{
  const ctx = await browser.newContext({ ...MOBILE });
  const page = await ctx.newPage();
  await page.goto(BASE + slug, { waitUntil: 'networkidle', timeout: 30000 }).catch(() => {});
  await page.waitForTimeout(1000);

  // general overflow + structure
  const gen = await page.evaluate(() => {
    const de = document.documentElement;
    const over = [];
    for (const el of document.querySelectorAll('*')) {
      const r = el.getBoundingClientRect();
      if (r.width && (r.right > de.clientWidth + 2 || r.left < -2)) {
        over.push(el.tagName.toLowerCase() + (typeof el.className === 'string' ? '.' + el.className.split(/\s+/).slice(0, 3).join('.') : '') + ` R+${Math.round(r.right - de.clientWidth)}`);
        if (over.length > 5) break;
      }
    }
    const tabs = [...document.querySelectorAll('[role=tablist]')].map(t => ({ label: t.getAttribute('aria-label'), tabs: [...t.querySelectorAll('[role=tab]')].map(x => ({ t: x.textContent.trim().slice(0, 15), h: Math.round(x.getBoundingClientRect().height), w: Math.round(x.getBoundingClientRect().width) })) }));
    return {
      hOverflow: de.scrollWidth > de.clientWidth, sw: de.scrollWidth, cw: de.clientWidth, over,
      title: document.querySelector('h1')?.textContent?.trim().slice(0, 60),
      price: document.body.innerText.match(/[۰-۹][۰-۹,،]*\s*تومان/)?.[0] || null,
      tabs, tablists: document.querySelectorAll('[role=tablist]').length,
      sections: [...document.querySelectorAll('h2')].map(h => h.textContent.trim().slice(0, 30)),
    };
  });
  log('P1 [360] general:', JSON.stringify(gen));

  // gallery main image + counter
  const gal = await page.evaluate(() => {
    const main = [...document.querySelectorAll('div')].find(d => typeof d.className === 'string' && d.className.includes('aspect-[4/3]'));
    if (!main) return { found: false };
    const r = main.getBoundingClientRect();
    const badge = main.querySelector('div.absolute.bottom-2');
    const img = main.querySelector('img');
    const thumbs = document.querySelector('[role=tablist][aria-label="تصاویر ملک"]');
    const tr = thumbs ? thumbs.getBoundingClientRect() : null;
    const zoomBtn = main.querySelector('button[aria-label*="باز کردن"]');
    const zr = zoomBtn ? zoomBtn.getBoundingClientRect() : null;
    return {
      found: true, mainRect: { w: Math.round(r.width), h: Math.round(r.height) },
      counter: badge?.textContent?.trim(),
      imgLoaded: img ? { nw: img.naturalWidth, complete: img.complete } : null,
      thumbsRect: tr ? { w: Math.round(tr.width), h: Math.round(tr.height) } : null,
      thumbCount: document.querySelectorAll('[role=tablist][aria-label="تصاویر ملک"] [role=tab]').length,
      thumbSize: (() => { const t = document.querySelector('[role=tablist][aria-label="تصاویر ملک"] [role=tab]'); return t ? Math.round(t.getBoundingClientRect().width) + 'x' + Math.round(t.getBoundingClientRect().height) : null; })(),
      zoomBtn: zr ? Math.round(zr.width) + 'x' + Math.round(zr.height) : null,
      scrollable: thumbs ? { sw: thumbs.scrollWidth, cw: thumbs.clientWidth } : null,
    };
  });
  log('P2 [360] gallery:', JSON.stringify(gal));

  // swipe test
  async function swipe(dir) {
    await page.evaluate((d) => {
      const main = [...document.querySelectorAll('div')].find(d2 => typeof d2.className === 'string' && d2.className.includes('aspect-[4/3]'));
      if (!main) return;
      const r = main.getBoundingClientRect();
      const y = r.top + r.height / 2;
      const x0 = d > 0 ? r.right - 30 : r.left + 30;
      const x1 = d > 0 ? r.left + 30 : r.right - 30;
      const t = (x) => new Touch({ identifier: 1, target: main, clientX: x, clientY: y });
      main.dispatchEvent(new TouchEvent('touchstart', { touches: [t(x0)], changedTouches: [t(x0)], bubbles: true, cancelable: true }));
      main.dispatchEvent(new TouchEvent('touchend', { touches: [], changedTouches: [t(x1)], bubbles: true, cancelable: true }));
    }, dir);
    await page.waitForTimeout(400);
  }
  const counter0 = gal.counter;
  await swipe(-1); // swipe left (delta<0 → next)
  const c1 = await page.evaluate(() => document.querySelector('div.absolute.bottom-2')?.textContent?.trim());
  await swipe(1);
  const c2 = await page.evaluate(() => document.querySelector('div.absolute.bottom-2')?.textContent?.trim());
  log(`P3 [360] swipe: start=${counter0} afterLeft=${c1} afterRight=${c2}`);

  // lightbox
  await page.evaluate(() => document.querySelector('button[aria-label*="باز کردن"]')?.click());
  await page.waitForTimeout(700);
  const lb = await page.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"][aria-modal="true"]');
    if (!dlg) return { found: false };
    const img = dlg.querySelector('img');
    const ir = img ? img.getBoundingClientRect() : null;
    const btns = [...dlg.querySelectorAll('button')].map(b => { const r = b.getBoundingClientRect(); return { label: b.getAttribute('aria-label'), w: Math.round(r.width), h: Math.round(r.height) }; });
    const cont = dlg.querySelector('div.relative');
    const cr = cont ? cont.getBoundingClientRect() : null;
    return {
      found: true, dlgRect: (() => { const r = dlg.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height) }; })(),
      imgRect: ir ? { w: Math.round(ir.width), h: Math.round(ir.height) } : null,
      imgVisible: ir ? (ir.width > 10 && ir.height > 10) : false,
      containerRect: cr ? { w: Math.round(cr.width), h: Math.round(cr.height) } : null,
      btns, vh: window.innerHeight,
    };
  });
  log('P4 [360] lightbox:', JSON.stringify(lb));
  // close lightbox
  await page.evaluate(() => document.querySelector('[role="dialog"][aria-modal="true"] button[aria-label="بستن"]')?.click());
  await page.waitForTimeout(300);

  // mobile contact bar overlap
  const bar = await page.evaluate(() => {
    const b = [...document.querySelectorAll('div')].find(d => typeof d.className === 'string' && d.className.includes('fixed') && d.className.includes('bottom-0'));
    if (!b) return { found: false };
    const r = b.getBoundingClientRect();
    return { found: true, h: Math.round(r.height), top: Math.round(r.top), z: getComputedStyle(b).zIndex };
  });
  log('P5 [360] mobile contact bar:', JSON.stringify(bar));
  // scroll to very bottom, check last content visibility vs bar
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.waitForTimeout(500);
  const overlap = await page.evaluate((barH) => {
    const vh = window.innerHeight;
    const els = [...document.querySelectorAll('footer *, section *, h2, p')].filter(el => {
      const r = el.getBoundingClientRect();
      return r.height > 0 && r.top < vh && r.bottom > vh - barH && r.bottom <= vh + 2;
    });
    const probe = document.elementFromPoint(window.innerWidth / 2, vh - barH / 2);
    return {
      barH,
      coveredAtPoint: probe ? probe.tagName + '.' + (typeof probe.className === 'string' ? probe.className.slice(0, 40) : '') : null,
      lastInteractiveBottom: (() => {
        const inter = [...document.querySelectorAll('a, button')].filter(el => { const r = el.getBoundingClientRect(); return r.bottom <= vh + 2 && r.bottom >= vh - barH - 60; });
        return inter.map(el => `${el.tagName}:${(el.textContent || '').trim().slice(0, 18)}@b${Math.round(el.getBoundingClientRect().bottom)}`).slice(0, 5);
      })(),
      pageBottomPad: getComputedStyle(document.body).paddingBottom + ' / ' + getComputedStyle(document.querySelector('main') || document.body).paddingBottom,
    };
  }, bar.found ? bar.h : 0);
  log('P6 [360] bottom overlap check:', JSON.stringify(overlap));

  // sticky card on mobile? check aside sticky
  const sticky = await page.evaluate(() => {
    const as = document.querySelector('aside');
    return as ? { cls: as.className.slice(0, 80), pos: getComputedStyle(as).position } : null;
  });
  log('P7 [360] aside pos:', JSON.stringify(sticky));

  await ctx.close();
}

// ---------- DESKTOP 1440 detail ----------
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  await page.goto(BASE + slug, { waitUntil: 'networkidle', timeout: 30000 }).catch(() => {});
  await page.waitForTimeout(900);
  // sticky aside behavior while scrolling
  const top0 = await page.evaluate(() => { const as = document.querySelector('aside'); const r = as.getBoundingClientRect(); return { top: Math.round(r.top), h: Math.round(r.height), pos: getComputedStyle(as).position }; });
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight / 2));
  await page.waitForTimeout(400);
  const mid = await page.evaluate(() => { const as = document.querySelector('aside'); const r = as.getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), pos: getComputedStyle(as).position, stickyChild: getComputedStyle(as.firstElementChild).position }; });
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.waitForTimeout(400);
  const bot = await page.evaluate(() => { const as = document.querySelector('aside'); const r = as.getBoundingClientRect(); const vh = window.innerHeight; const el = document.elementFromPoint(r.left + r.width / 2, Math.min(r.top + 40, vh - 10)); return { top: Math.round(r.top), bottom: Math.round(r.bottom), vh, hit: el ? el.tagName + '.' + (typeof el.className === 'string' ? el.className.slice(0, 30) : '') : null }; });
  log('P8 [1440] sticky aside:', JSON.stringify({ top0, mid, bot }));
  await ctx.close();
}

await browser.close();
