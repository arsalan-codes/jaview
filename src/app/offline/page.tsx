import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "آفلاین هستید",
};

export default function OfflinePage() {
  return (
    <main className="flex min-h-[60vh] flex-col items-center justify-center gap-4 px-4 text-center">
      <p className="text-5xl" aria-hidden="true">
        📡
      </p>
      <h1 className="text-xl font-extrabold text-foreground">
        ارتباط شما با اینترنت قطع است
      </h1>
      <p className="max-w-md text-sm leading-7 text-muted">
        اتصال خود را بررسی کنید و دوباره تلاش کنید. صفحاتی که
        قبلاً بازدید کرده‌اید ممکن است از حافظه محتوا ارائه شوند.
      </p>
      <Link
        href="/"
        className="rounded-lg bg-accent-600 px-6 py-2.5 text-sm font-medium text-white"
      >
        تلاش مجدد
      </Link>
    </main>
  );
}
