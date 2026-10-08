import sharp from "sharp";
import { mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

/**
 * Property imagery for the seed database.
 *
 * Two sources:
 *
 * - `listSeedPhotos()` — the licensed photographs fetched offline by
 *   scripts/fetch-photos.mjs (attribution in public/uploads/photos/credits.json).
 * - `generateSeedImages()` — deterministic parametric SVG scenes rendered to
 *   WebP, which keep `db:seed` working with no network and no fetcher run.
 *
 * Seed time itself still has no external network dependency: the fetcher is a
 * separate, explicit step.
 */

const W = 1200;
const H = 800;

function scene(hue: number, accentHue: number): string {
  const skyTop = `hsl(${hue}, 72%, 70%)`;
  const skyBottom = `hsl(${(hue + 40) % 360}, 62%, 88%)`;
  const mountain = `hsl(${hue}, 28%, 52%)`;
  const ground = `hsl(${(hue + 20) % 360}, 32%, 42%)`;
  const houseBody = `hsl(${(accentHue + 30) % 360}, 45%, 88%)`;
  const roof = `hsl(${(accentHue + 200) % 360}, 45%, 32%)`;
  const sun = `hsl(${accentHue}, 88%, 66%)`;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${skyTop}"/>
      <stop offset="1" stop-color="${skyBottom}"/>
    </linearGradient>
    <linearGradient id="ground" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${ground}"/>
      <stop offset="1" stop-color="hsl(${(hue + 20) % 360}, 30%, 30%)"/>
    </linearGradient>
  </defs>
  <rect width="${W}" height="${H}" fill="url(#sky)"/>
  <circle cx="${W * 0.78}" cy="${H * 0.2}" r="86" fill="${sun}"/>
  <path d="M0 ${H * 0.6} L${W * 0.18} ${H * 0.36} L${W * 0.36} ${H * 0.6} L${W * 0.55} ${H * 0.42} L${W * 0.74} ${H * 0.6} L${W} ${H * 0.44} V${H} H0 Z" fill="${mountain}" opacity="0.55"/>
  <rect y="${H * 0.66}" width="${W}" height="${H * 0.34}" fill="url(#ground)"/>
  <ellipse cx="${W * 0.2}" cy="${H * 0.72}" rx="120" ry="70" fill="hsl(${hue}, 34%, 36%)"/>
  <ellipse cx="${W * 0.84}" cy="${H * 0.74}" rx="140" ry="80" fill="hsl(${(hue + 30) % 360}, 30%, 34%)"/>
  <g>
    <rect x="${W * 0.38}" y="${H * 0.5}" width="${W * 0.26}" height="${H * 0.2}" rx="6" fill="${houseBody}"/>
    <polygon points="${W * 0.35},${H * 0.5} ${W * 0.51},${H * 0.36} ${W * 0.67},${H * 0.5}" fill="${roof}"/>
    <rect x="${W * 0.585}" y="${H * 0.4}" width="26" height="48" rx="3" fill="${roof}"/>
    <rect x="${W * 0.475}" y="${H * 0.59}" width="52" height="66" rx="4" fill="${roof}"/>
    <rect x="${W * 0.41}" y="${H * 0.54}" width="42" height="40" rx="4" fill="hsl(${accentHue}, 70%, 82%)" stroke="${roof}" stroke-width="4"/>
    <rect x="${W * 0.56}" y="${H * 0.54}" width="42" height="40" rx="4" fill="hsl(${accentHue}, 70%, 82%)" stroke="${roof}" stroke-width="4"/>
  </g>
</svg>`;
}

/**
 * The fetched photographs used for listing galleries, as `/uploads/…` URLs.
 *
 * Returns `[]` if the directory is missing or holds no listing photos, which
 * is the normal state on a checkout that has never run the fetcher — callers
 * treat that as "fall back to the generated scenes".
 */
export function listSeedPhotos(dir: string): string[] {
  try {
    return readdirSync(dir)
      .filter((file) => /^listing-\d+\.webp$/.test(file))
      .sort()
      .map((file) => `/uploads/photos/${file}`);
  } catch {
    return [];
  }
}

export async function generateSeedImages(
  outputDir: string,
  count = 24,
): Promise<string[]> {
  mkdirSync(outputDir, { recursive: true });
  const files: string[] = [];

  for (let i = 0; i < count; i += 1) {
    const hue = Math.floor((i * 137.5) % 360);
    const accent = Math.floor((hue + 180) % 360);
    const svg = scene(hue, accent);
    const file = join(outputDir, `scene-${String(i + 1).padStart(2, "0")}.webp`);
    await sharp(Buffer.from(svg))
      .webp({ quality: 82, effort: 4 })
      .toFile(file);
    writeFileSync(
      file.replace(/\.webp$/, ".svg"),
      svg,
      "utf8",
    );
    files.push(`/uploads/seed/scene-${String(i + 1).padStart(2, "0")}.webp`);
  }

  return files;
}

// Run directly: npx tsx prisma/generate-images.ts
if (process.argv[1]?.endsWith("generate-images.ts")) {
  const out = join(process.cwd(), "public", "uploads", "seed");
  generateSeedImages(out)
    .then((files) => {
      console.log(`✅ Generated ${files.length} seed images in ${out}`);
    })
    .catch((error) => {
      console.error(error);
      process.exit(1);
    });
}
