"use client";

/**
 * Client-side logout: posts to /api/auth/logout
 * and reloads the page.
 */
export async function logout() {
  try {
    await fetch("/api/auth/logout", { method: "POST" });
  } catch {
    // Ignore — we clear the local state anyway.
  }
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- full reload clears cached session
  window.location.href = "/";
}
