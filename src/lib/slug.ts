/**
 * Slug helpers.
 *
 * Property slugs are transliterated to Latin (SEO-friendly URLs that work
 * everywhere) and always end with a short unique id:
 *   "ویلا مدرن در کردان" + a1b2c3  ->  "villa-moder-n-kordan-a1b2c3"
 */

const TRANSLITERATION: Record<string, string> = {
  "آ": "a", "ا": "a", "أ": "a", "إ": "a", "ب": "b", "پ": "p",
  "ت": "t", "ث": "s", "ج": "j", "چ": "ch", "ح": "h", "خ": "kh",
  "د": "d", "ذ": "z", "ر": "r", "ز": "z", "ژ": "zh", "س": "s",
  "ش": "sh", "ص": "s", "ض": "z", "ط": "t", "ظ": "z", "ع": "a",
  "غ": "gh", "ف": "f", "ق": "gh", "ک": "k", "گ": "g", "ل": "l",
  "م": "m", "ن": "n", "و": "v", "ه": "h", "ی": "y", "ي": "y",
  "ئ": "y", "ء": "", "ة": "h", "ّ": "",
};

/** Transliterate a Persian/English string into a URL-safe slug body. */
export function transliterate(input: string): string {
  const mapped = Array.from(input.trim())
    .map((ch) => {
      if (TRANSLITERATION[ch] !== undefined) return TRANSLITERATION[ch];
      if (/[a-zA-Z0-9]/.test(ch)) return ch.toLowerCase();
      if (ch === " " || ch === "-" || ch === "_") return "-";
      return "";
    })
    .join("");

  return mapped
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60)
    .replace(/-$/g, "");
}

/** Short unique suffix (safe for URLs). */
export function shortId(size = 6): string {
  const alphabet = "abcdefghijklmnopqrstuvwxyz0123456789";
  let out = "";
  for (let i = 0; i < size; i += 1) {
    out += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return out;
}

/** Build a unique-ish slug from a Persian title. */
export function buildSlug(title: string): string {
  const body = transliterate(title) || "listing";
  return `${body}-${shortId()}`;
}

/** Extract the trailing id part of a slug ("villa-kordan-a1b2c3" -> "a1b2c3"). */
export function slugSuffix(slug: string): string | null {
  const parts = slug.split("-");
  const last = parts[parts.length - 1];
  return /^[a-z0-9]{4,12}$/.test(last) ? last : null;
}
