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
 * Model URL policy: same-origin paths (`/models/...`) are always allowed;
 * external URLs must be https and explicitly allow-listed. This prevents
 * user-supplied arbitrary URLs from being fetched by the renderer.
 */
export function isAllowedModelUrl(
  url: string,
  allowedHosts: string[] = [],
): boolean {
  if (typeof url !== "string" || url.trim() === "") return false;
  if (url.startsWith("/") && !url.startsWith("//")) return true;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" && allowedHosts.includes(parsed.host);
  } catch {
    return false;
  }
}
