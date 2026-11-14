import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Info } from "lucide-react";

import { PageHero } from "@/components/layout/page-hero";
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
 * The page header uses the shared `PageHero` panel (standard
 * container, standard clearance below the fixed navbar, standard
 * radius), so it sits in the same rhythm as every other public page.
 * The arithmetic runs in the browser from the visitor's own numbers,
 * so nothing about a deal is guessed by the server.
 */
export default function ToolsPage() {
  return (
    <div className="pb-16">
      <PageHero
        tone="dark"
        eyebrow="ابزارها"
        title="ابزارهای محاسبه"
        subtitle="محاسبه‌گرهای کاربردی مشاوران املاک — کمیسیون و مالیات، قیمت هر متر مربع و اقساط وام خرید ملک."
      >
        <Calculators />
      </PageHero>

      <section className="mx-auto w-full max-w-7xl px-4 pt-10 sm:px-6 sm:pt-12 lg:px-8">
        <div className="grid gap-6 rounded-card border border-border-soft bg-surface p-6 shadow-card lg:grid-cols-[minmax(0,18rem)_minmax(0,1fr)] lg:p-8">
          <div>
            <h2 className="flex items-center gap-2 text-sm font-extrabold text-foreground">
              <Info className="size-4 text-secondary" aria-hidden="true" />
              این ابزارها چطور کار می‌کنند؟
            </h2>
            <Link
              href="/properties"
              className="mt-4 inline-flex items-center gap-1.5 text-sm font-bold text-secondary hover:underline"
            >
              <ArrowLeft className="size-4" aria-hidden="true" />
              دیدن آگهی‌های ملک
            </Link>
          </div>

          <ul className="space-y-2.5 text-xs leading-7 text-muted sm:text-sm">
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
              پذیرفته می‌شوند و محاسبات به‌صورت محلی در مرورگر شما انجام
              می‌شود.
            </li>
          </ul>
        </div>
      </section>
    </div>
  );
}
