/* Generate the full Jaview brand asset set from the original calligraphic
   artwork — the exact clean wordmark the client supplied, extracted once
   into scripts/brand/wordmark-clean.svg (repo source of truth):
   - logo.png            ink strokes on transparent (light surfaces)
   - logo-white.png      white strokes on transparent (dark surfaces)
   - emblem.png          the جا-house glyph, white on navy rounded square
   - icon-192/512        emblem raster set
   - icon-512-maskable   emblem at 80% of canvas (safe zone)
   - apple-touch-icon    180px opaque
   - ../src/app/icon.png 64px favicon
   Strokes keep their antialiased alpha; color is replaced per variant. */
import sharp from "sharp";
import { readFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const SRC = resolve(HERE, "brand/wordmark-clean.svg");
const OUT = resolve(process.cwd(), "public");

const NAVY = "#12314F";
const WHITE = "#FFFFFF";
// The artwork's own ink (light-surface currentColor in the motion piece).
const INK = "#222622";
// Raster at 2× the 1800×630 viewBox so downscaled sizes stay crisp.
const RASTER = { width: 3600, height: 1260 };

const ART = readFileSync(SRC, "utf8");

/** Rasterize the wordmark at RASTER size with a single flat fill. */
async function wordmarkPng(fill) {
  const svg = ART.replace(
    "<svg ",
    `<svg width="${RASTER.width}" height="${RASTER.height}" fill="${fill}" `,
  );
  return sharp(Buffer.from(svg)).png().toBuffer();
}

/** Recolor every opaque pixel to `hex` while keeping alpha edges. */
async function recolorSharp(input, hex) {
  const c = [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
  const { data, info } = await sharp(input).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const px = Buffer.alloc(data.length);
  for (let i = 0; i < data.length; i += info.channels) {
    const a = data[i + 3];
    if (a > 0) { px[i] = c[0]; px[i + 1] = c[1]; px[i + 2] = c[2]; }
    px[i + 3] = a;
  }
  return sharp(px, { raw: { width: info.width, height: info.height, channels: 4 } });
}

/** Bounding box of opaque pixels (for trimming the artwork). */
async function contentBox(input) {
  const { data, info } = await sharp(input).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  let minX = info.width, maxX = 0, minY = info.height, maxY = 0;
  for (let y = 0; y < info.height; y++) {
    for (let x = 0; x < info.width; x++) {
      if (data[(y * info.width + x) * info.channels + 3] > 16) {
        minX = Math.min(minX, x); maxX = Math.max(maxX, x);
        minY = Math.min(minY, y); maxY = Math.max(maxY, y);
      }
    }
  }
  const pad = 24;
  return {
    left: Math.max(0, minX - pad),
    top: Math.max(0, minY - pad),
    width: Math.min(info.width, maxX - minX + pad * 2),
    height: Math.min(info.height, maxY - minY + pad * 2),
  };
}

const wordDark = await wordmarkPng(INK);
const wordWhite = await wordmarkPng(WHITE);
const metaSrc = await sharp(wordDark).metadata();

// The جا-house glyph occupies the right side of the wordmark. It starts
// right after the widest empty column gap in the right half of the
// artwork — cut there, not at a blind ratio.
const box = await contentBox(wordDark);
function info_widthFor(_src, cutX) { return Math.min(metaSrc.width - cutX, box.width - (cutX - box.left)); }
const { data: profData, info: profInfo } = await sharp(wordDark).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
let bestStart = Math.floor(profInfo.width * 0.6), bestSize = 0;
{
  let runStart = null;
  const from = Math.floor(profInfo.width * 0.55), to = Math.floor(profInfo.width * 0.78);
  for (let x = from; x <= to; x++) {
    let n = 0;
    for (let y = 0; y < profInfo.height; y++) {
      if (profData[(y * profInfo.width + x) * profInfo.channels + 3] > 90) n++;
    }
    const empty = n < 30;
    if (empty && runStart === null) runStart = x;
    if (!empty && runStart !== null) {
      if (x - runStart > bestSize) { bestSize = x - runStart; bestStart = Math.floor((runStart + x) / 2); }
      runStart = null;
    }
  }
}
const markLeft = bestStart;
const markSrc = await sharp(wordDark)
  .extract({ left: markLeft, top: box.top, width: info_widthFor(wordDark, markLeft), height: box.height })
  .png()
  .toBuffer();
const markWhite = await (await recolorSharp(markSrc, WHITE)).png().toBuffer();

const logoMeta = await sharp(await sharp(wordDark).extract(box).png().toBuffer()).metadata();
console.log(`logo.png: ${logoMeta.width}x${logoMeta.height}`);

// 512px square navy tile with the mark at ~64% (maskable-safe at 80%).
async function emblemTile(size, innerRatio, bg) {
  const inner = Math.round(size * innerRatio);
  const mark = await sharp(markWhite).resize(inner, inner, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
  return sharp({
    create: { width: size, height: size, channels: 4, background: bg },
  })
    .composite([{ input: mark, gravity: "center" }])
    .png()
    .toBuffer();
}

await sharp(wordDark).extract(box).toFile(`${OUT}/logo.png`);
await sharp(wordWhite).extract(box).toFile(`${OUT}/logo-white.png`);
await sharp(await emblemTile(566, 0.72, NAVY)).toFile(`${OUT}/emblem.png`);
await sharp(await emblemTile(192, 0.72, NAVY)).toFile(`${OUT}/icon-192.png`);
await sharp(await emblemTile(512, 0.72, NAVY)).toFile(`${OUT}/icon-512.png`);
await sharp(await emblemTile(512, 0.80, NAVY)).toFile(`${OUT}/icon-512-maskable.png`);
await sharp(await emblemTile(180, 0.78, NAVY)).png().toFile(`${OUT}/apple-touch-icon.png`);
await sharp(await emblemTile(64, 0.80, NAVY)).png().toFile("src/app/icon.png");

console.log("brand assets generated from the original calligraphy (wordmark-clean.svg)");
