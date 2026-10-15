import { ArrowLeft, Check } from "lucide-react";
import Link from "next/link";

import { SectionHeading } from "@/components/layout/section-heading";
import { SERVICES } from "@/config/services";

/**
 * Services band — the four professional services behind the platform:
 * architecture & drafting, UTM surveying, aerial photography and 3D
 * design. One card per service (content in src/config/services.ts);
 * each links to its landing page.
 */
export function ServicesSection() {
  return (
    <section className="border-y border-border-soft bg-surface-container-low py-14 sm:py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeading
          align="center"
          eyebrow="خدمات تخصصی"
          title="فراتر از آگهی، در کنار پروژهٔ شما"
          subtitle="چهار خدمت تخصصی جاویو برای مالکان، سازندگان و مشاوران؛ از برداشت زمین تا معرفی پروژه."
        />

        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {SERVICES.map((service) => (
            <article
              key={service.slug}
              className="flex flex-col rounded-card border border-border-soft bg-surface p-5 shadow-card sm:p-6"
            >
              <h3 className="font-display text-base font-black text-foreground">
                {service.title}
              </h3>

              <p className="mt-3 flex-1 text-xs leading-6 text-muted sm:text-sm">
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
                className="mt-5 inline-flex h-11 items-center justify-center rounded-full border border-border-soft bg-surface px-4 text-sm font-bold text-foreground transition-[color,background-color,transform] duration-[var(--motion-duration-fast)] hover:bg-surface-container-low active:scale-[0.98]"
              >
                <ArrowLeft className="me-2 size-3.5" aria-hidden="true" />
                مشاهده خدمت
              </Link>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
