/* Temp: inspect the area around/behind the fixed header. */
import { chromium } from "playwright";

const base = "http://localhost:3000";
const browser = await chromium.launch();

async function probe(name, url, viewport, dark = false, scrollY = 0) {
  const page = await browser.newPage({ viewport });
  await page.goto(base + url, { waitUntil: "load", timeout: 60000 });
  if (dark) await page.evaluate(() => document.documentElement.classList.add("dark"));
  if (scrollY) await page.evaluate((y) => window.scrollTo(0, y), scrollY);
  await page.waitForTimeout(1500);
  const info = await page.evaluate(() => {
    const header = document.querySelector("header");
    const main = document.querySelector("#main") || document.querySelector("main");
    const first = main ? main.firstElementChild : null;
    const cs = first ? getComputedStyle(first) : null;
    const bodyTop = first ? Math.round(first.getBoundingClientRect().top + window.scrollY) : null;
    return {
      headerFixed: header ? getComputedStyle(header).position : null,
      headerH: header ? Math.round(header.getBoundingClientRect().height) : null,
      firstChild: first ? `${first.tagName}.${(first.className || "").toString().slice(0, 60)}` : null,
      firstPaddingTop: cs ? cs.paddingTop : null,
      firstMarginTop: cs ? cs.marginTop : null,
      firstTop: bodyTop,
    };
  });
  await page.screenshot({ path: `/tmp/opencode/shots/hdr-${name}.png` });
  console.log(name, JSON.stringify(info));
  await page.close();
}

await probe("home-light-1440", "/", { width: 1440, height: 900 });
await probe("home-dark-1440", "/", { width: 1440, height: 900 }, true);
await probe("home-light-scrolled", "/", { width: 1440, height: 900 }, false, 400);
await probe("properties-1440", "/properties", { width: 1440, height: 900 });
await probe("about-1440", "/about", { width: 1440, height: 900 });
await probe("contact-390", "/contact", { width: 390, height: 800 });

await browser.close();
console.log("done");
