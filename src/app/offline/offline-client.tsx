"use client";

import Image from "next/image";
import * as React from "react";

/**
 * Offline fallback (precached by the service worker as `/offline`).
 * Auto-reloads when connectivity returns; manual retry button too.
 */
export function OfflineClient() {
  // Full (re)navigation is intentional: the page must re-fetch from the
  // network once connectivity returns, not hydrate from stale state.
  function hardReload() {
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign("/");
  }

  React.useEffect(() => {
    function onOnline() {
      hardReload();
    }
    window.addEventListener("online", onOnline);
    return () => window.removeEventListener("online", onOnline);
  }, []);

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-background px-4 text-center">
      <Image
        src="/emblem.png"
        alt=""
        width={72}
        height={72}
        className="rounded-2xl"
        priority
      />
      <h1 className="text-xl font-extrabold text-foreground">
        ارتباط شما با اینترنت قطع است
      </h1>
      <p className="max-w-md text-sm leading-7 text-muted">
        اتصال خود را بررسی کنید و دوباره تلاش کنید. صفحاتی که قبلاً دیده‌اید
        ممکن است از حافظه محتوا در دسترس باشند.
      </p>
      <button
        type="button"
        onClick={hardReload}
        className="inline-flex h-11 items-center rounded-full bg-accent-600 px-6 text-sm font-semibold text-white shadow-md transition-[color,background-color,box-shadow] duration-[var(--motion-duration-fast)] hover:bg-accent-700 hover:shadow-lg"
      >
        تلاش مجدد
      </button>
    </main>
  );
}
