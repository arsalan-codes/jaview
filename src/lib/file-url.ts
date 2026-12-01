/**
 * File-serving URL helpers — dependency-free so both server DTO
 * mapping and client components can use them.
 *
 * The object-storage bucket (Backblaze B2) is PRIVATE: direct bucket
 * URLs return 401. Files are served through the same-origin proxy
 * route `/api/files/<key>` whose handler authorizes the read with the
 * server's own credentials. This module rewrites anything that points
 * at a raw bucket URL into that proxy form.
 */

/** The proxy route prefix. */
export const FILE_PROXY_PREFIX = "/api/files/";

/** GLB/glTF objects are private until linked to a published property. */
export function isPrivateModelKey(key: string): boolean {
  return /\.(?:glb|gltf)$/i.test(key);
}

/**
 * Public serving URL for a generated storage key. When a CDN/public bucket
 * base URL is configured, honor it for public media; model files always
 * remain behind the same-origin authorization proxy.
 */
export function publicStorageUrl(
  key: string,
  baseUrl?: string | null,
): string {
  if (!isStorableKey(key)) return "";
  if (isPrivateModelKey(key)) return `${FILE_PROXY_PREFIX}${key}`;
  if (!baseUrl) return `${FILE_PROXY_PREFIX}${key}`;

  try {
    const base = new URL(baseUrl);
    if (
      base.protocol !== "https:" &&
      !(base.protocol === "http:" && ["localhost", "127.0.0.1"].includes(base.hostname))
    ) return `${FILE_PROXY_PREFIX}${key}`;

    const prefix = base.pathname.replace(/\/+$/, "");
    const encodedKey = key.split("/").map(encodeURIComponent).join("/");
    base.pathname = `${prefix}/${encodedKey}`;
    base.search = "";
    base.hash = "";
    return base.toString();
  } catch {
    // An invalid deployment setting must not break uploads or leak paths.
    return `${FILE_PROXY_PREFIX}${key}`;
  }
}

/**
 * Keys the proxy is willing to serve. Uploads use a stamp directory
 * (`<4-digit year>` on S3, `<6-digit year-month>` on the local driver)
 * followed by a single `timestamp-random.ext` segment — so anything
 * else (traversal, nested paths, bucket listing probes) is rejected.
 */
export function isStorableKey(key: string): boolean {
  return /^[0-9]{4,6}\/[A-Za-z0-9][A-Za-z0-9._-]*$/.test(key);
}

/**
 * Normalize a stored URL for serving:
 * - already-relative paths (`/uploads/...`, `/api/files/...`) pass through;
 * - absolute bucket URLs (Backblaze B2 friendly URL, S3/R2 virtual-hosted
 *   or path-style) are rewritten to the same-origin proxy;
 * - anything else (an external CDN or unknown host) is returned as-is.
 */
export function toServingUrl(url: string | null | undefined): string {
  if (!url) return "";
  if (url.startsWith("/") && !url.startsWith("//")) return url;

  try {
    const parsed = new URL(url);
    const host = parsed.hostname.toLowerCase();
    const path = parsed.pathname.replace(/^\/+/, "");

    // B2 friendly URL: https://fNNN.backblazeb2.com/file/<bucket>/<key>
    const b2 = parsed.href.match(/backblazeb2\.com\/file\/[^/]+\/(.+)$/);
    if (b2) {
      const key = decodeURIComponent(b2[1]);
      if (isStorableKey(key)) return `${FILE_PROXY_PREFIX}${key}`;
      return url;
    }

    // S3-style hosts: virtual-hosted (<bucket>.s3.<region>.…/<key>) and
    // path-style (s3.<region>.…/<bucket>/<key> — drop the bucket segment).
    const isS3Host =
      host.endsWith(".amazonaws.com") ||
      host.endsWith(".backblazeb2.com") ||
      host.includes(".r2.") ||
      host.endsWith(".r2.dev");
    if (isS3Host && path) {
      const parts = path.split("/").filter(Boolean);
      if (parts.length >= 2) {
        const key = host.startsWith("s3.")
          ? decodeURIComponent(parts.slice(1).join("/"))
          : decodeURIComponent(parts.join("/"));
        if (isStorableKey(key)) return `${FILE_PROXY_PREFIX}${key}`;
      }
    }
  } catch {
    // Not a parsable URL — return as-is.
  }
  return url;
}
