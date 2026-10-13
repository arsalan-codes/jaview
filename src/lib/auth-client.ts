"use client";

/** Prefix of every cache this app creates — purge is namespace-scoped. */
const CACHE_PREFIX = "malekano-";
/** Runtime/page caches drop on logout; the static precache survives. */
const RUNTIME_PREFIX = "malekano-runtime-";

/**
 * Client-side logout: posts to /api/auth/logout, purges personalized
 * runtime caches so an offline device cannot resurface the previous
 * account's pages, then reloads.
 */
export async function logout() {
  try {
    await fetch("/api/auth/logout", { method: "POST" });
  } catch {
    // Ignore — we clear the local state anyway.
  }
  try {
    if ("caches" in window) {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((key) => key.startsWith(RUNTIME_PREFIX))
          .map((key) => caches.delete(key)),
      );
    }
  } catch {
    // Cache cleanup must never block logout.
  }
  void CACHE_PREFIX;
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- full reload clears cached session
  window.location.href = "/";
}
