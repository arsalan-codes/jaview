import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Calculator, Info } from "lucide-react";

import { Calculators } from "@/components/tools/calculators";
import { site } from "@/config/site";

export const metadata: Metadata = {
  title: "ابزارهای محاسبه",
  description:
    "محاسبه‌گر کمیسیون و مالیات بر ارزش افزوده، قیمت هر متر مربع و مبلغ اقساط وام خرید ملک — ابزارهای کاربردی مشاوران و خریداران املاک در جاویو.",
  alternates: { canonical: "/tools" },
  openGraph: {
    title: `ابزارهای محاسبه | ${site.name}`,
    description:
      "محاسبه‌گر کمیسیون، قیمت هر متر مربع و اقساط وام خرید ملک.",
  },
};

/**
 * /tools — the calculation tools section.
 *
 * A single dark band with the three calculators (commission, price per
 * metre, instalments). The arithmetic runs in the browser from the
 * visitor's own numbers, so nothing about a deal is guessed by the
 * server.
 */
export default function ToolsPage() {
  return (
    <div className="min-h-full">
      <Calculators className="pt-10 sm:pt-14" />

      <section className="mx-auto max-w-4xl px-4 pb-16 sm:px-6 lg:px-8">
        <div className="rounded-card border border-border-soft bg-surface p-5 shadow-card sm:p-7">
          <h2 className="flex items-center gap-2 text-sm font-extrabold text-foreground">
            <Info className="size-4 text-secondary" aria-hidden="true" />
            این ابزارها چطور کار می‌کنند؟
          </h2>
          <ul className="mt-3 space-y-2 text-xs leading-7 text-muted">
            <li>
              محاسبه‌گر کمیسیون، درصد کمیسیون را روی قیمت ملک اعمال می‌کند و
              مالیات بر ارزش افزوده را روی همان کمیسیون می‌افزاید؛ نرخ مالیات و
              درصد کمیسیون هر دو در همان صفحه قابل تغییرند.
            </li>
            <li>
              محاسبه‌گر متر مربع، قیمت هر متر را از قیمت کل و متراژ به دست
              می‌آورد — همان عددی که مشاوران برای مقایسهٔ فایل‌ها استفاده
              می‌کنند.
            </li>
            <li>
              محاسبه‌گر اقساط، پیش‌پرداخت را از مبلغ کل کم می‌کند و باقی‌مانده را
              با فرمول اقساط کاهشی-یکسان در مدت دلخواه سرشکن می‌کند.
            </li>
            <li>
              اعداد را بر حسب تومان وارد کنید؛ ارقام فارسی و انگلیسی هر دو
              پذیرفته می‌شوند.
            </li>
          </ul>
          <Link
            href="/properties"
            className="mt-5 inline-flex items-center gap-1.5 text-sm font-bold text-secondary hover:underline"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            دیدن آگهی‌های ملک
          </Link>
        </div>

        <p className="mt-6 flex items-center justify-center gap-1.5 text-xs text-muted">
          <Calculator className="size-3.5" aria-hidden="true" />
          محاسبات به‌صورت محلی در مرورگر شما انجام می‌شود.
        </p>
      </section>
    </div>
  );
}
