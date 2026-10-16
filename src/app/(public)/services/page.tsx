import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Check, Phone } from "lucide-react";

import { SERVICES } from "@/config/services";
import { pageMetadata } from "@/lib/metadata";
import { site } from "@/config/site";

export const metadata: Metadata = pageMetadata({
  path: "/services",
  title: "خدمات تخصصی جاویو",
  description:
    "چهار خدمت تخصصی جاویو — معماری و نقشه‌کشی، نقشه‌برداری UTM، عکاسی هوایی و طراحی سه‌بعدی — برای مالکان، سازندگان و مشاوران.",
});

/**
 * /services — index of the four professional services. Every card
 * links to its landing page; content lives in src/config/services.ts.
 */
export default function ServicesIndexPage() {
  return (
    <div>
      {/* Hero band — pulled up (-mt-16) so the navy runs behind the
          floating header pill from the viewport edge. */}
      <section className="band -mt-16 relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-32 right-1/2 h-72 w-[42rem] translate-x-1/2 rounded-full bg-accent-600/25 blur-3xl"
        />
        <div className="relative z-10 mx-auto max-w-4xl px-4 pb-14 pt-30 text-center sm:px-6 sm:pb-20 sm:pt-36 lg:px-8">
          <span className="eyebrow">خدمات تخصصی جاویو</span>
          <h1 className="mt-5 font-display text-2xl font-black leading-tight text-foreground sm:text-4xl">
            از برداشت زمین تا معرفی پروژه
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-sm leading-7 text-muted sm:text-base">
            چهار خدمت تخصصی جاویو برای مالکان، سازندگان و مشاوران؛ با یک
            تیم فنی، از نقشهٔ اولیه تا مدل سه‌بعدی و بازاریابی پروژه.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <a
              href={`tel:${site.phoneIntl}`}
              className="bg-accent-600 text-white shadow-md hover:bg-accent-700 hover:shadow-lg inline-flex h-12 items-center gap-2 rounded-full px-7 text-sm font-bold"
            >
              <Phone className="size-4" aria-hidden="true" />
              درخواست مشاوره
            </a>
            <Link
              href="/properties"
              className="inline-flex h-12 items-center gap-2 rounded-lg border border-white/25 px-7 text-sm font-semibold text-white transition-colors hover:border-white/45 hover:bg-white/10"
            >
              مشاهده آگهی‌ها
              <ArrowLeft className="size-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>

      {/* Service cards */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
        <div className="grid gap-5 sm:grid-cols-2">
          {SERVICES.map((service) => (
            <article
              key={service.slug}
              className="flex flex-col rounded-card border border-border-soft bg-surface p-5 shadow-card sm:p-6"
            >
              <h2 className="font-display text-lg font-black text-foreground">
                {service.title}
              </h2>
              <p className="mt-3 flex-1 text-sm leading-7 text-muted">
                {service.cardDescription}
              </p>
              <ul className="mt-4 space-y-2 border-t border-border-soft pt-4">
                {service.cardPoints.map((point) => (
                  <li
                    key={point}
                    className="flex items-start gap-2 text-xs leading-6 text-muted"
                  >
                    <Check
                      className="mt-1 size-3.5 shrink-0 text-secondary"
                      aria-hidden="true"
                    />
                    {point}
                  </li>
                ))}
              </ul>
              <Link
                href={`/services/${service.slug}`}
                className="mt-5 inline-flex h-11 items-center justify-center gap-2 rounded-input bg-accent-600 px-4 text-sm font-bold text-white transition-[color,background-color,transform] duration-[var(--motion-duration-fast)] hover:bg-accent-700 active:scale-[0.98]"
              >
                جزئیات خدمت
                <ArrowLeft className="size-4" aria-hidden="true" />
              </Link>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
