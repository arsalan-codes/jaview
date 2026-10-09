/**
 * Runtime capability & safety guards — kept dependency-free so they are
 * unit-testable in Node (no document → no WebGL).
 */

export function detectWebGLSupport(): boolean {
  if (typeof document === "undefined") return false;
  try {
    const canvas = document.createElement("canvas");
    const context =
      canvas.getContext("webgl2") ?? canvas.getContext("webgl");
    return Boolean(context);
  } catch {
    return false;
  }
}

/**
 * Model URL policy: same-origin is always allowed — whether written as a
 * path (`/models/...`) or spelled out in full, which is exactly what
 * `NEXT_PUBLIC_APP_URL` makes `publicUrl()` produce (`http://host/...`).
 * Rejecting the latter would block our *own* uploads at the last step,
 * after the server already validated them. External URLs must be https
 * and explicitly allow-listed, so user-supplied arbitrary URLs never get
 * fetched by the renderer.
 *
 * `selfOrigin` defaults to the page's own origin in the browser and to
 * `null` under Node (no origin to compare against), and can be passed
 * explicitly by tests.
 */
export function isAllowedModelUrl(
  url: string,
  allowedHosts: string[] = [],
  selfOrigin: string | null = typeof globalThis.location?.origin === "string"
    ? globalThis.location.origin
    : null,
): boolean {
  if (typeof url !== "string" || url.trim() === "") return false;
  if (url.startsWith("/") && !url.startsWith("//")) return true;
  try {
    const parsed = new URL(url);
    if (selfOrigin && parsed.origin === selfOrigin) return true;
    return parsed.protocol === "https:" && allowedHosts.includes(parsed.host);
  } catch {
    return false;
  }
}

/**
 * Hosts the renderer may fetch models from, taken from the environment
 * (comma-separated). Object storage (S3 / Cloudflare R2) hosts are only
 * known at deploy time, so they arrive via NEXT_PUBLIC_ALLOWED_MODEL_HOSTS —
 * NEXT_PUBLIC_* values are inlined into the client bundle at build time.
 */
export function defaultAllowedModelHosts(): string[] {
  return (process.env.NEXT_PUBLIC_ALLOWED_MODEL_HOSTS ?? "")
    .split(",")
    .map((host) => host.trim())
    .filter(Boolean);
}
