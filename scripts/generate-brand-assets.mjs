/* Generate the Jaview placeholder brand marks with the project's real
   fonts (Vazirmatn body / Estedad display), at exact target sizes, via
   headless Chromium so shaping matches what the site renders. Replace
   with the calligraphic artwork as soon as the file lands in the repo. */
import { chromium } from "@playwright/test";
import sharp from "sharp";
import { resolve } from "node:path";

const FONTS = resolve("node_modules/@fontsource");
const NAVY = "#12314F";
const WHITE = "#FFFFFF";

const CSS = `
  @font-face {
    font-family: "Estedad";
    font-weight: 900;
    src: url("file://${FONTS}/estedad/files/estedad-arabic-900-normal.woff2") format("woff2");
    font-display: swap;
  }
`;

function pageFor(width, height, color, text) {
  return `
  <html dir="rtl" lang="fa"><head><meta charset="utf-8"><style>${CSS}
    * { margin: 0; padding: 0; }
    body { width: ${width}px; height: ${height}px; display: grid; place-items: center; background: transparent; }
    .wordmark {
      font-family: "Estedad";
      font-weight: 900;
      font-size: ${Math.floor(height * 0.72)}px;
      line-height: 1;
      letter-spacing: 0.01em;
      color: ${color};
      padding-bottom: ${Math.floor(height * 0.06)}px;
    }
  </style></head><body><span class="wordmark">${text}</span></body></html>`;
}

const browser = await chromium.launch();

async function shot(width, height, color, text, outFile) {
  const page = await browser.newPage({
    viewport: { width, height },
    deviceScaleFactor: 2,
  });
  await page.setContent(pageFor(width, height, color, text), { waitUntil: "networkidle" });
  await page.waitForTimeout(600);
  await page.screenshot({ omitBackground: true, path: outFile });
  await page.close();
  // Normalize back to the logical size (dsf upsamples the PNG).
  const target = await sharp(outFile).resize(width, height).png().toBuffer();
  await sharp(target).toFile(outFile);
}

const out = resolve("public");
// Wordmark (dark on transparent) — header pill + light surfaces.
await shot(2103, 748, NAVY, "جاویو", `${out}/logo.png`);
// White wordmark for dark surfaces (kept in repo for latency-sensitive headers later if needed).
await shot(2103, 748, WHITE, "جاویو", `${out}/logo-white.png`);
// Emblem: navy rounded square with a single white «ج» glyph.
{
  const target = 566;
  await shot(566, 566, WHITE, "ج", "/tmp/opencode/glyph.png");
  await sharp({
    create: { width: target, height: target, channels: 4, background: { r: 18, g: 49, b: 79, alpha: 1 } },
  })
    .composite([{ input: "/tmp/opencode/glyph.png", gravity: "center" }])
    .png()
    .toFile(`${out}/emblem.png`);
}
await browser.close();

// Raster set for PWA/icons from the emblem.
const emblem = await sharp(`${out}/emblem.png`).png().toBuffer();
await sharp(emblem).resize(192, 192).png().toFile(`${out}/icon-192.png`);
await sharp(emblem).resize(512, 512).png().toFile(`${out}/icon-512.png`);
// Maskable: emblem at 80% on navy (safe zone).
const inner = Math.round(512 * 0.8);
await sharp({ create: { width: 512, height: 512, channels: 4, background: NAVY } })
  .composite([{ input: await sharp(emblem).resize(inner, inner).png().toBuffer(), gravity: "center" }])
  .png()
  .toFile(`${out}/icon-512-maskable.png`);
// Apple touch: opaque 180.
await sharp({ create: { width: 180, height: 180, channels: 4, background: NAVY } })
  .composite([{ input: await sharp(emblem).resize(132, 132).png().toBuffer(), gravity: "center" }])
  .png()
  .toFile(`${out}/apple-touch-icon.png`);
// App icon (Next.js convention): 64×64.
await sharp(emblem).resize(64, 64).png().toFile("src/app/icon.png");

console.log("brand assets generated");
