import { chromium, devices } from '@playwright/test';

const BASE = 'http://localhost:3000';
const out = [];
const log = (...a) => { console.log(...a); out.push(a.join(' ')); };

const MOBILE = { ...devices['iPhone 13 Mini'], viewport: { width: 360, height: 780 }, isMobile: true, hasTouch: true };

const browser = await chromium.launch();

// ---------- helpers ----------
async function analyzeListbox(page, label) {
  return await page.evaluate((lbl) => {
    const lb = document.querySelector('[role="listbox"]');
    if (!lb) return { found: false, lbl };
    const content = lb.closest('[data-radix-popper-content-wrapper]') || lb;
    const cr = content.getBoundingClientRect();
    const items = [...lb.querySelectorAll('[role="option"]')];
    const vh = window.innerHeight, vw = window.innerWidth;
    const inside = items.filter(it => {
      const r = it.getBoundingClientRect();
      return r.top >= 0 && r.bottom <= vh && r.height > 0;
    });
    const last = items[items.length - 1];
    const lr = last ? last.getBoundingClientRect() : null;
    let hitTest = null, hitEl = null;
    if (last) {
      const cx = lr.left + lr.width / 2, cy = lr.top + lr.height / 2;
      hitEl = document.elementFromPoint(cx, cy);
      hitTest = hitEl ? (last.contains(hitEl) || hitEl === last ? 'OK(last option)' : `COVERED by ${hitEl.tagName}.${(typeof hitEl.className === 'string' ? hitEl.className : '').slice(0, 40)}`) : 'OUTSIDE VIEWPORT';
    }
    const cs = getComputedStyle(lb);
    const contentCS = getComputedStyle(content);
    return {
      found: true, lbl,
      contentRect: { top: Math.round(cr.top), bottom: Math.round(cr.bottom), h: Math.round(cr.height), w: Math.round(cr.width), left: Math.round(cr.left), right: Math.round(cr.right) },
      contentOverflowsViewportBottom: cr.bottom > vh + 1,
      contentOverflowsViewportRight: cr.right > vw + 1,
      itemTotal: items.length,
      itemsFullyVisible: inside.length,
      listboxScroll: { sh: lb.scrollHeight, ch: lb.clientHeight, oy: cs.overflowY, oc: cs.overflow },
      contentOverflow: contentCS.overflow,
      lastRect: lr ? { top: Math.round(lr.top), bottom: Math.round(lr.bottom), h: Math.round(lr.height) } : null,
      lastHitTest: hitTest,
      firstItemText: items[0]?.textContent?.trim().slice(0, 24),
      lastItemText: last?.textContent?.trim().slice(0, 24),
      maxHeightUsed: contentCS.maxHeight,
    };
  }, label);
}

async function openRadixSelect(page, triggerLoc) {
  await triggerLoc.click();
  await page.waitForSelector('[role="listbox"]', { timeout: 4000 }).catch(() => null);
  await page.waitForTimeout(250);
}

// ---------- A) MOBILE filter sheet + selects ----------
{
  const ctx = await browser.newContext({ ...MOBILE });
  const page = await ctx.newPage();
  await page.goto(BASE + '/properties', { waitUntil: 'networkidle', timeout: 30000 }).catch(() => {});
  await page.waitForTimeout(800);

  // open filter sheet
  const filterBtn = page.getByRole('button', { name: /فیلترها/ });
  await filterBtn.click();
  await page.waitForTimeout(600);

  const sheetInfo = await page.evaluate(() => {
    const sheet = document.querySelector('[data-state="open"][role="dialog"], [role="dialog"][data-state="open"]');
    if (!sheet) return { found: false };
    const r = sheet.getBoundingClientRect();
    const scrollables = [...sheet.querySelectorAll('*')].filter(el => {
      const cs = getComputedStyle(el);
      return (cs.overflowY === 'auto' || cs.overflowY === 'scroll');
    }).map(el => ({ cls: (typeof el.className === 'string' ? el.className : '').slice(0, 50), sh: el.scrollHeight, ch: el.clientHeight, scrollable: el.scrollHeight > el.clientHeight }));
    return {
      found: true, w: Math.round(r.width), h: Math.round(r.height),
      top: Math.round(r.top), right: Math.round(r.right), bottom: Math.round(r.bottom),
      vh: window.innerHeight,
      scrollables,
      selectCount: sheet.querySelectorAll('[role="combobox"]').length,
      inputFs: [...sheet.querySelectorAll('input')].map(i => ({ ph: i.placeholder, fs: getComputedStyle(i).fontSize, h: Math.round(i.getBoundingClientRect().height) })),
      numberInputs: [...sheet.querySelectorAll('input[type=number]')].length,
    };
  });
  log('A1 [360] sheet open:', JSON.stringify(sheetInfo));

  // Enumerate combobox triggers inside the sheet
  const triggers = await page.evaluate(() => [...document.querySelectorAll('[role="dialog"] [role="combobox"]')].map(t => ({
    label: t.getAttribute('aria-label') || t.textContent.trim().slice(0, 30),
    top: Math.round(t.getBoundingClientRect().top),
    h: Math.round(t.getBoundingClientRect().height),
    w: Math.round(t.getBoundingClientRect().width),
  })));
  log('A2 [360] combobox triggers in sheet:', JSON.stringify(triggers));

  // Open each select: normal position AND scrolled-to-bottom position
  const names = triggers.map(t => t.label);
  for (const name of names) {
    // scroll sheet so trigger is near bottom of viewport to test clipping
    await page.evaluate((lbl) => {
      const trig = [...document.querySelectorAll('[role="dialog"] [role="combobox"]')].find(t => (t.getAttribute('aria-label') || t.textContent) === lbl);
      if (trig) {
        const sc = trig.closest('div[style], .overflow-y-auto') || document.querySelector('[role="dialog"] div');
        let p = trig.parentElement;
        while (p) { const cs = getComputedStyle(p); if (cs.overflowY === 'auto' || cs.overflowY === 'scroll') break; p = p.parentElement; }
        if (p) {
          const pr = p.getBoundingClientRect(), tr = trig.getBoundingClientRect();
          p.scrollTop += (tr.top - pr.top) - (p.clientHeight - tr.height - 12);
        }
      }
    }, name);
    await page.waitForTimeout(200);
    const trig = page.locator('[role="dialog"] [role="combobox"]').filter({ hasText: name }).first();
    const trigAlt = page.locator('[role="dialog"] [role="combobox"][aria-label="' + name + '"]').first();
    const use = (await trig.count()) ? trig : trigAlt;
    try { await use.click({ timeout: 3000 }); } catch (e) { log(`A3 [360] FAILED to open "${name}": ${e.message.split('\n')[0]}`); continue; }
    await page.waitForTimeout(300);
    const info = await analyzeListbox(page, name + ' (scrolled near bottom)');
    log(`A3 [360] select "${name}":`, JSON.stringify(info));
    // try clicking the last option
    let pickResult = 'no attempt';
    try {
      const last = page.locator('[role="listbox"] [role="option"]').last();
      await last.click({ timeout: 2500, force: false });
      await page.waitForTimeout(300);
      const lbGone = await page.locator('[role="listbox"]').count();
      const trigText = await use.textContent().catch(() => '?');
      pickResult = `picked OK (listbox now x${lbGone}, trigger text="${(trigText || '').trim().slice(0, 30)}")`;
    } catch (e) {
      pickResult = 'CLICK FAILED: ' + e.message.split('\n')[0];
      // try Escape to close
      await page.keyboard.press('Escape').catch(() => {});
      await page.waitForTimeout(200);
    }
    log(`A4 [360] select "${name}" pick last option:`, pickResult);
    // reset to close any open popup
    if (await page.locator('[role="listbox"]').count()) { await page.keyboard.press('Escape'); await page.waitForTimeout(200); }
  }

  // Close sheet, verify it closes
  const closeBtn = page.locator('[role="dialog"] [aria-label="بستن"]');
  if (await closeBtn.count()) { await closeBtn.click(); await page.waitForTimeout(400); }
  log('A5 [360] sheet closed, remaining dialogs:', await page.locator('[role="dialog"][data-state="open"]').count());

  // number inputs in sheet: labels/keyboard + tap size
  const numInputs = await page.evaluate(() => {
    // reopen sheet state check: after close, inputs still in DOM (hidden)
    return null;
  });

  await ctx.close();
}

// ---------- B) MOBILE 390: open sheet, open sort select at natural scroll position ----------
{
  const ctx390 = { ...devices['iPhone 14 Pro'], viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true };
  const ctx = await browser.newContext({ ...ctx390 });
  const page = await ctx.newPage();
  await page.goto(BASE + '/properties', { waitUntil: 'networkidle', timeout: 30000 }).catch(() => {});
  await page.waitForTimeout(800);
  await page.getByRole('button', { name: /فیلترها/ }).click();
  await page.waitForTimeout(600);
  // sort select = first combobox
  const sortTrig = page.locator('[role="dialog"] [role="combobox"]').first();
  await sortTrig.click();
  await page.waitForTimeout(300);
  const info = await analyzeListbox(page, 'sort (natural position)');
  log('B1 [390] sort select natural:', JSON.stringify(info));
  // pick "گران‌ترین"
  const opt = page.locator('[role="listbox"] [role="option"]', { hasText: 'گران‌ترین' });
  if (await opt.count()) {
    await opt.first().click();
    await page.waitForTimeout(900);
    const heading = await page.evaluate(() => document.querySelector('p.mt-1, [class*="mt-1"]')?.textContent?.trim().slice(0, 80));
    const url = page.url();
    log('B2 [390] picked گران‌ترین →', JSON.stringify({ heading, url }));
  } else {
    log('B2 [390] گران‌ترین option NOT FOUND in listbox');
  }

  // native text inputs inside sheet: city/district — check focus zoom risk
  const txtInputs = await page.evaluate(() => [...document.querySelectorAll('[role="dialog"] input[type="text"], [role="dialog"] input:not([type])')].map(i => ({
    ph: i.placeholder, fs: getComputedStyle(i).fontSize, h: Math.round(i.getBoundingClientRect().height), type: i.type,
  })));
  log('B3 [390] text inputs in sheet:', JSON.stringify(txtInputs));

  // map usability: leaflet container size + gestures
  const mapInfo = await page.evaluate(() => {
    const m = document.querySelector('.leaflet-container');
    if (!m) return { found: false };
    const r = m.getBoundingClientRect();
    const cs = getComputedStyle(m);
    return { found: true, w: Math.round(r.width), h: Math.round(r.height), touchAction: cs.touchAction, pinch: m.classList.contains('leaflet-touch-drag') ? 'has-touch' : 'no-touch-cls' };
  });
  log('B4 [390] leaflet map:', JSON.stringify(mapInfo));
  await ctx.close();
}

// ---------- C) DESKTOP 1440: sidebar selects + sort + pagination ----------
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  await page.goto(BASE + '/properties', { waitUntil: 'networkidle', timeout: 30000 }).catch(() => {});
  await page.waitForTimeout(800);

  // sidebar visible?
  const sidebar = await page.evaluate(() => {
    const as = document.querySelector('aside');
    if (!as) return { found: false };
    const cb = [...as.querySelectorAll('[role="combobox"]')].map(t => (t.getAttribute('aria-label') || t.textContent.trim().slice(0, 20)));
    return { found: true, comboboxes: cb };
  });
  log('C1 [1440] sidebar comboboxes:', JSON.stringify(sidebar));

  // open each sidebar select at natural position
  const cbCount = await page.locator('aside [role="combobox"]').count();
  for (let i = 0; i < cbCount; i++) {
    const t = page.locator('aside [role="combobox"]').nth(i);
    const nm = await t.getAttribute('aria-label') || await t.textContent().then(x => (x || '').trim().slice(0, 20));
    await t.click();
    await page.waitForTimeout(300);
    const info = await analyzeListbox(page, nm);
    log(`C2 [1440] select[${i}] "${nm}":`, JSON.stringify(info));
    await page.keyboard.press('Escape');
    await page.waitForTimeout(200);
  }

  // pick sort = most expensive via sidebar
  const sortT = page.locator('aside [role="combobox"]').first();
  await sortT.click(); await page.waitForTimeout(300);
  await page.locator('[role="listbox"] [role="option"]', { hasText: 'گران‌ترین' }).first().click();
  await page.waitForTimeout(1200);
  log('C3 [1440] after sort:', page.url(), '|', await page.evaluate(() => document.querySelector('p[class*="mt-1"]')?.textContent?.trim().slice(0, 90)));

  // pagination → page 2
  const pagInfo = await page.evaluate(() => {
    const nav = document.querySelector('nav[aria-label*="صفحه"], nav') || [...document.querySelectorAll('nav')].pop();
    if (!nav) return { found: false };
    const links = [...nav.querySelectorAll('a, button')].map(a => ({ t: a.textContent.trim(), h: a.href || '' }));
    return { found: true, links: links.slice(0, 12) };
  });
  log('C4 [1440] pagination:', JSON.stringify(pagInfo));
  const page2 = page.locator('nav a, nav button').filter({ hasText: /^۲$|^2$/ }).first();
  if (await page2.count()) {
    await page2.click();
    await page.waitForTimeout(1500);
    log('C5 [1440] page 2 URL:', page.url(), '| cards:', await page.locator('a[href*="/properties/"]').count());
  } else {
    log('C5 [1440] no page-2 control found');
  }

  // price quick-filter buttons tap size on desktop — skip; check sidebar width & sticky overlap
  await ctx.close();
}

await browser.close();
