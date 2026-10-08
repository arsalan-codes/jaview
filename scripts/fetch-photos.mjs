import {
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import sharp from "sharp";

/**
 * Fetches license-free photography for the site from the Openverse API
 * (no API key required) and stores it as optimized WebP.
 *
 * Openverse indexes Wikimedia Commons and friends, so results carry full
 * provenance: title, creator, licence and a landing page. Everything we
 * accept is recorded in credits.json next to the images, and only
 * permissive licences are considered (CC0 / public domain / BY / BY-SA).
 *
 * The script is idempotent and network-tolerant: it skips files that
 * already exist (delete one to re-fetch it) and backs off on rate limits.
 *
 *   node scripts/fetch-photos.mjs [--force]
 */

const OUT_DIR = join(
  dirname(fileURLToPath(import.meta.url)),
  "..",
  "public",
  "uploads",
  "photos",
);

/** Licences we are willing to ship. BY/BY-SA require attribution. */
const ALLOWED_LICENSES = new Set(["cc0", "pdm", "by", "by-sa"]);
const OK_EXTENSIONS = /\.(?:jpe?g|png|webp)(?:\?|$)/i;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Wikimedia (the CDN behind nearly every Openverse result) rejects a
 * User-Agent with no way to contact the operator — it 429s such requests
 * unconditionally while advertising a 600k/minute budget. Including a URL
 * is the difference between 429 on every download and a clean 200.
 */
const UA = {
  "User-Agent":
    "AmlakPlusPlus/1.0 (photo fetcher for a demo real-estate site; https://github.com/; dev script)",
  Accept: "image/avif,image/webp,image/*,*/*;q=0.8",
};

/**
 * fetch with backoff for transport failures — the first run died on an
 * unhandled UND_ERR_CONNECT_TIMEOUT partway through.
 *
 * Used for *downloads*, which go to Wikimedia and friends and are not
 * subject to the Openverse quota.
 */
async function fetchWithRetry(url, attempt = 0, maxAttempts = 3) {
  try {
    const res = await fetch(url, { headers: UA, signal: AbortSignal.timeout(20_000) });
    if (res.status === 429 && attempt < maxAttempts) {
      const raw = res.headers.get("retry-after");
      const retryAfter = raw === null ? NaN : Number(raw);
      const wait =
        Number.isFinite(retryAfter) && retryAfter > 0
          ? retryAfter * 1000
          : 2 ** attempt * 3000;
      console.log(`  429 — backing off ${wait}ms`);
      await sleep(wait);
      return fetchWithRetry(url, attempt + 1, maxAttempts);
    }
    return res;
  } catch (error) {
    if (attempt >= maxAttempts) throw error;
    const wait = 2 ** attempt * 1500;
    console.log(`  network error — retrying in ${wait}ms`);
    await sleep(wait);
    return fetchWithRetry(url, attempt + 1, maxAttempts);
  }
}

/** Openverse's anonymous burst quota: 20 requests/min, advertised per call. */
const SEARCH_INTERVAL_MS = 3_500; // ~17/min, inside the 20/min burst
let nextSearchAt = 0;
let burstRemaining = Infinity;

/** Pace the next API call from the quota headers instead of guessing. */
async function paceSearch() {
  const wait = Math.max(nextSearchAt - Date.now(), burstRemaining <= 1 ? 6_000 : 0);
  if (wait > 0) await sleep(wait);
  nextSearchAt = Date.now() + SEARCH_INTERVAL_MS;
}

/**
 * Openverse API call: paced, and on 429 it honours `Retry-After` before
 * falling back to exponential backoff. The earlier version slept a flat
 * 800ms between targets (~75 calls/min) and spent the entire run backing
 * off instead of fetching.
 */
async function apiFetch(url, attempt = 0, maxAttempts = 6) {
  await paceSearch();

  let res;
  try {
    res = await fetch(url, { headers: UA, signal: AbortSignal.timeout(15_000) });
  } catch (error) {
    if (attempt >= maxAttempts) throw error;
    const wait = 2 ** attempt * 1500;
    console.log(`  network error — retrying in ${wait}ms`);
    await sleep(wait);
    return apiFetch(url, attempt + 1, maxAttempts);
  }

  // Only trust a header that is actually present: `Number(null)` is 0, which
  // would otherwise read as "quota exhausted" on any response missing it.
  const rawAvailable = res.headers.get("x-ratelimit-available-anon_burst");
  if (rawAvailable !== null) {
    const available = Number(rawAvailable);
    if (Number.isFinite(available)) burstRemaining = available;
  }

  if (res.status === 429 && attempt < maxAttempts) {
    const rawRetryAfter = res.headers.get("retry-after");
    const retryAfter = rawRetryAfter === null ? NaN : Number(rawRetryAfter);
    const wait =
      Number.isFinite(retryAfter) && retryAfter > 0
        ? retryAfter * 1000
        : 2 ** attempt * 5000;
    console.log(`  429 — backing off ${wait}ms`);
    await sleep(wait);
    return apiFetch(url, attempt + 1, maxAttempts);
  }

  return res;
}

/**
 * The brief. `width` is the rendered size we actually need, so we do not
 * commit 4000px originals for a 320px tile.
 *
 * City targets also carry `title` / `skip` patterns. Openverse ranks by
 * full-text relevance, not by "is this actually a photo of that city", so
 * a search for Karaj happily returns a photo captioned «عکس قم ایران» and
 * a search for Ahvaz returns a climate chart. `title` must match the
 * result's caption and `skip` must not, which is what keeps a city card
 * from showing a different city's landmark.
 */
const TARGETS = [
  // ── Marketing bands ────────────────────────────────────────────────
  { file: "hero.webp", q: "modern residential building facade", width: 1920, tall: false },
  { file: "final-cta.webp", q: "apartment building architecture", width: 1600, tall: false },

  // ── Category tiles ─────────────────────────────────────────────────
  { file: "cat-sale.webp", q: "house exterior real estate", width: 480, tall: false },
  // Two of these were militaria: ".house keys handover." returned a NATO
  // mission photo and "apartment block windows" returned "military
  // hardware" from an Easter parade. Captions are now required to mention
  // the thing the tile is actually about.
  // "house keys handover" resolves to a single Flickr hit that is portrait,
  // which leaves the target with nothing to fall back on. "house key" keeps
  // several landscape candidates in reserve, and the caption must name a key
  // so the first result cannot drift to Key West or to a gavel-and-block
  // stock law shot.
  { file: "cat-rent.webp", q: "house key", width: 480, tall: false, title: /house key/i, skip: /key west|gavel|law|block|nahal|silhouette|sticker|collage/i },
  { file: "cat-mortgage.webp", q: "bank building columns", width: 480, tall: false, title: /bank|handels|sparkasse|savings|credit/i, skip: /bankrupt|river|banked/i },
  { file: "cat-land.webp", q: "vacant lot construction site", width: 480, tall: false, title: /lot|vacant|land|field|plot|site/i, skip: /parking lot|car lot/i },
  { file: "cat-villa.webp", q: "house garden swimming pool", width: 480, tall: false },
  { file: "cat-apartment.webp", q: "Housing Hong Kong", width: 480, tall: false, title: /housing|apartment/i, skip: /military|parade|hardware|easter/i },
  { file: "cat-office.webp", q: "modern office interior desks", width: 480, tall: false },
  { file: "cat-shop.webp", q: "shop storefront street", width: 480, tall: false },

  // ── Popular cities ─────────────────────────────────────────────────
  // `title` must match a result's caption and `skip` must not: Openverse
  // ranks by full-text relevance with no notion of "a photo of this city",
  // so an unfiltered search for Karaj returned a photo captioned
  // «عکس قم ایران» and one for Tabriz returned a 16th-century painted map.
  // Both patterns are applied by matchesBrief().
  { file: "city-tehran.webp", q: "Tehran city skyline", width: 800, tall: false },
  { file: "city-isfahan.webp", q: "Isfahan square city", width: 800, tall: false, title: /isfahan/i, skip: /map|azerbaijani/i },
  { file: "city-mashhad.webp", q: "Mashhad city", width: 800, tall: false, title: /mashhad/i, skip: /arba|shepherd|barber|stylists|fashion/i },
  { file: "city-shiraz.webp", q: "Shiraz city Iran street", width: 800, tall: false, title: /shiraz/i, skip: /plastic|fabric|fancy|still more|enter/i },
  { file: "city-tabriz.webp", q: "Tabriz city Iran", width: 800, tall: false, title: /tabriz/i, skip: /map|earthquake|riss/i },
  { file: "city-ahvaz.webp", q: "Ahvaz White Bridge Karoon", width: 800, tall: false, title: /ahvaz|ahwaz/i, skip: /homeless|stripes|temperature|graphic|hormuz|altar|map/i },
  { file: "city-rasht.webp", q: "Rasht Iran street city", width: 800, tall: false, title: /rasht/i, skip: /paris|london|stripes|graphic|geej|lasht/i },
  { file: "city-karaj.webp", q: "Karaj", width: 800, tall: false, title: /karaj/i, skip: /dam|aderan/i },
  { file: "city-qom.webp", q: "Qom Iran city view", width: 800, tall: false, title: /qom/i, skip: /mulla sadra|kahak|house/i },
  { file: "city-yazd.webp", q: "Yazd Iran windcatcher", width: 800, tall: false },
  // No photo of Shahriar exists in English; this Persian query is the one
  // that returns landmarks *of* the city (prayer square, cultural centre)
  // instead of the poet or a Tehran street named after him.
  { file: "city-shahriar.webp", q: "شهریار شهر", width: 800, tall: false, title: /شهریار/, skip: /پرهیزکار|دیوان|شعر|نامه|تهران/i },
  // Single-result queries are a trap: if the one hit is portrait the whole
  // target fails and the card ships with no image. "فشم" returns seven,
  // so there are fallbacks when a candidate is the wrong shape.
  { file: "city-fasham.webp", q: "فشم", width: 800, tall: false, title: /فشم|fasham/i, skip: /ducklow|mckelvie|almost|new zealand|lar road/i },

  // ── Listing galleries ──────────────────────────────────────────────
  { file: "listing-01.webp", q: "living room interior sofa", width: 1200, tall: false },
  { file: "listing-02.webp", q: "modern kitchen interior", width: 1200, tall: false },
  { file: "listing-03.webp", q: "bedroom interior bed", width: 1200, tall: false },
  { file: "listing-04.webp", q: "apartment building exterior", width: 1200, tall: false },
  { file: "listing-05.webp", q: "house exterior daytime", width: 1200, tall: false },
  { file: "listing-06.webp", q: "balcony terrace view", width: 1200, tall: false },
  { file: "listing-07.webp", q: "bathroom interior tiles", width: 1200, tall: false },
  // "empty room interior parquet" resolved to a Windows-logo wallpaper and
  // "commercial shop interior" to ancient Roman ruins: both queries matched a
  // caption that had nothing to do with property, so the caption now has to
  // name the room itself. listing-09 also had to move off cat-office's photo,
  // which put the same Home Office shot twice on the homepage.
  { file: "listing-08.webp", q: "living room interior", width: 1200, tall: false, title: /living room/i, skip: /couple|family|mother|bookshelf|museum|visit|deng|strawbery/i },
  { file: "listing-09.webp", q: "kitchen interior modern", width: 1200, tall: false, title: /kitchen|interior/i, skip: /nintendo|gaming|wallpaper/i },
  { file: "listing-10.webp", q: "villa swimming pool garden", width: 1200, tall: false },
  { file: "listing-11.webp", q: "shop storefront street", width: 1200, tall: false, title: /storefront|shop/i, skip: /sari-sari|cavite|shoezone|pattaya|neon|graffiti|scooter|arcade|vend/i },
  { file: "listing-12.webp", q: "building facade architecture", width: 1200, tall: false },
];

/**
 * Search Openverse. `strict` applies the aspect/size filters that keep
 * results usable at a tile's aspect; if a strict pass finds nothing we
 * retry unfiltered rather than failing the target outright.
 */
async function search(query, strict = true) {
  const params = new URLSearchParams({
    q: query,
    // A generous page: the city targets filter on the caption, so a page of
    // eight can be entirely wrong for a place whose name barely appears.
    page_size: "20",
    license: [...ALLOWED_LICENSES].join(","),
    mature: "false",
  });
  if (strict) {
    params.set("aspect_ratio", "wide");
    params.set("size", "large");
  }

  const res = await apiFetch(`https://api.openverse.org/v1/images/?${params}`);
  if (!res.ok) throw new Error(`${res.status} searching "${query}"`);

  const data = await res.json();
  return data.results ?? [];
}

function usable(result) {
  if (!result?.url) return false;
  if (!ALLOWED_LICENSES.has(result.license)) return false;
  return OK_EXTENSIONS.test(result.url);
}

/**
 * Does this result actually belong to the target?
 *
 * City cards are labelled with a city name, so accepting "close enough"
 * shows users the wrong place: the Karaj slot held a photo whose own
 * caption reads «عکس قم ایران», and Tabriz held a 16th-century painted
 * map. Openverse has no "is this photo of X" signal — only the caption —
 * so when a target declares one we insist on it.
 */
function matchesBrief(target, result) {
  const title = String(result?.title ?? "");
  if (target.title && !target.title.test(title)) return false;
  if (target.skip && target.skip.test(title)) return false;
  return true;
}

/**
 * Commons hands back titles as wiki markup: some are still wrapped in
 * `<div class="fn">…</div>`, others carry the `File:` namespace. React
 * escapes the first, so /credits would print the tags verbatim and the
 * second reads like a filename — both are cleaned at the boundary where
 * the credit is written.
 */
function cleanTitle(title) {
  if (typeof title !== "string") return title;
  return (
    title
      .replace(/<[^>]*>/g, " ")
      .replace(/^File:\s*/i, "")
      .replace(/\s+/g, " ")
      .trim() || null
  );
}

/** Downloads a candidate, returning null for anything unusable. */
async function download(url) {
  try {
    const res = await fetchWithRetry(url);
    if (!res.ok) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    return buf.length > 15_000 ? buf : null; // skip thumbnails and error pages
  } catch {
    return null;
  }
}

async function main() {
  const force = process.argv.includes("--force");
  mkdirSync(OUT_DIR, { recursive: true });

  // Credits accumulate across runs: images that already exist are skipped by
  // the loop below, so rebuilding the list from scratch would silently drop
  // their attribution on every resume.
  const creditsPath = join(OUT_DIR, "credits.json");
  const creditsMarkdownPath = join(OUT_DIR, "CREDITS.md");
  let credits = [];
  if (existsSync(creditsPath)) {
    try {
      const parsed = JSON.parse(readFileSync(creditsPath, "utf8"));
      // Re-normalise on load: credits written before cleanTitle existed —
      // or by an interrupted run of an older script — must not keep leaking
      // wiki markup onto /credits.
      credits = Array.isArray(parsed)
        ? parsed.map((c) => ({ ...c, title: cleanTitle(c.title) }))
        : [];
    } catch {
      credits = [];
    }
  }

  let fetched = 0;
  let skipped = 0;
  let failed = 0;

  for (const target of TARGETS) {
    const outPath = join(OUT_DIR, target.file);

    if (!force && exists(outPath)) {
      skipped += 1;
      continue;
    }

    process.stdout.write(`→ ${target.file} … `);

    let placed = false;
    let results = [];
    // The caption rules apply on both passes. Relaxing the aspect/size
    // filter must never relax "is this photo actually of that city".
    const candidatesFor = (list) =>
      list.filter((result) => usable(result) && matchesBrief(target, result));

    try {
      results = await search(target.q);
      // A strict pass that finds nothing is usually the aspect/size filters
      // being too tight for an obscure query, not a genuinely absent photo.
      if (candidatesFor(results).length === 0) {
        results = await search(target.q, false);
      }
    } catch (error) {
      console.log(`search failed (${error.message})`);
      failed += 1;
      continue;
    }

    // Cap candidates: a host that times out three times must not cost us
    // another eight round-trips before we give up on the target.
    for (const result of candidatesFor(results).slice(0, 5)) {
      const buf = await download(result.url);
      if (!buf) continue;

      try {
        const image = sharp(buf).rotate(); // honour EXIF orientation
        const meta = await image.metadata();
        const ratio = (meta.width ?? 1) / (meta.height ?? 1);

        // Keep the composition usable at the tile's aspect — reject only
        // genuinely portrait shots.
        if (ratio < 1.0) continue;

        await image
          .resize({ width: target.width, withoutEnlargement: true })
          .webp({ quality: 80, effort: 5 })
          .toFile(outPath);

        const entry = {
          file: target.file,
          query: target.q,
          title: cleanTitle(result.title ?? null),
          creator: result.creator ?? null,
          license: result.license,
          licenseVersion: result.license_version ?? null,
          licenseUrl: result.license_url ?? null,
          source: result.foreign_landing_url ?? result.url,
          provider: result.provider ?? null,
        };
        const existing = credits.findIndex((c) => c.file === target.file);
        if (existing >= 0) credits[existing] = entry;
        else credits.push(entry);

        // Flush immediately: attribution must survive a crash or a kill
        // partway through the run — losing it would leave images on disk
        // with no licence record at all.
        writeFileSync(creditsPath, `${JSON.stringify(credits, null, 2)}\n`, "utf8");
        writeFileSync(creditsMarkdownPath, renderCreditsMarkdown(credits), "utf8");

        console.log(`ok (${result.license}, ${result.creator ?? "unknown"})`);
        placed = true;
        fetched += 1;
        break;
      } catch {
        // try the next candidate
      }
    }

    if (!placed) {
      console.log("no usable result");
      failed += 1;
    }

    await sleep(800); // stay well inside anonymous rate limits
  }

  const creditsJson = `${JSON.stringify(credits, null, 2)}\n`;
  writeFileSync(creditsPath, creditsJson, "utf8");
  writeFileSync(creditsMarkdownPath, renderCreditsMarkdown(credits), "utf8");

  // The optimizer keys its cache on the URL, so rewriting a photo's bytes
  // while keeping its filename leaves the site serving the old encoding —
  // swapping listing-11 kept the homepage showing the picture it replaced.
  // Anything written this run is therefore a different image under an old
  // key: drop the cache so the next render re-encodes it.
  if (fetched > 0) {
    rmSync(join(process.cwd(), ".next", "cache", "images"), {
      recursive: true,
      force: true,
    });
    console.log("Cleared .next/cache/images so replaced photos re-encode.");
  }

  console.log(
    `\nDone: ${fetched} fetched, ${skipped} already present, ${failed} failed.`,
  );
  if (failed > 0) process.exitCode = 1;
}

/**
 * CREDITS.md — the same attribution as credits.json, rendered for humans
 * so it is readable in a repo browsing session without opening the JSON.
 * Regenerated on every run (and after every image) from the in-memory
 * list, so the two files can never drift apart.
 */
function renderCreditsMarkdown(entries) {
  const lines = [
    "# منابع تصاویر",
    "",
    "تصاویر این سایت از Openverse دریافت شده و با مجوزهای آزاد",
    "(CC0 / علامت عمومی / CC BY / CC BY-SA) منتشر شده‌اند.",
    "همین فهرست در صفحه «منابع تصاویر» داخل سایت هم نمایش داده می‌شود.",
    "",
    "| فایل | عنوان | پدیدآورنده | مجوز | منبع |",
    "| --- | --- | --- | --- | --- |",
  ];

  const cell = (value) =>
    String(value ?? "—").replace(/\|/g, "\\|").replace(/\n+/g, " ");
  const licence = (entry) =>
    entry.licenseVersion
      ? `${entry.license} ${entry.licenseVersion}`
      : entry.license;

  // Longest first so every photo is listed, then the rest in TARGETS order.
  const byFile = new Map(entries.map((entry) => [entry.file, entry]));
  const ordered = [
    ...TARGETS.map((target) => byFile.get(target.file)),
    ...entries.filter(
      (entry) => !TARGETS.some((target) => target.file === entry.file),
    ),
  ].filter(Boolean);

  for (const entry of ordered) {
    const source = entry.source
      ? `[link](${entry.source})`
      : "—";
    lines.push(
      `| \`${entry.file}\` | ${cell(entry.title)} | ${cell(entry.creator)} | ${cell(licence(entry))} | ${source} |`,
    );
  }

  return `${lines.join("\n")}\n`;
}

function exists(path) {
  return existsSync(path);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
