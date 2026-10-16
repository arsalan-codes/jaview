import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowLeft,
  BadgeCheck,
  CheckCircle2,
  Handshake,
  Phone,
  Ruler,
  type LucideIcon,
} from "lucide-react";

import { SectionHeading } from "@/components/layout/section-heading";
import { pageMetadata } from "@/lib/metadata";
import { site } from "@/config/site";
import { toPersianDigits } from "@/lib/format";
import type { ServiceContent } from "@/config/services";

/**
 * Shared landing-page template for the four professional services.
 * Every service page is one content object (src/config/services.ts)
 * rendered through this shell — hero, why, what's included, the
 * process steps, the FAQ and the closing CTA — so structure, rhythm
 * and copy quality stay identical across pages.
 */
export function serviceMetadata(service: ServiceContent): Metadata {
  return pageMetadata({
    path: `/services/${service.slug}`,
    title: service.title,
    description: service.metaDescription,
  });
}

export function ServiceLanding({ service }: { service: ServiceContent }) {
  const steps: ServiceContent["steps"] = service.steps;

  return (
    <div>
      {/* Hero — photograph under the deep navy wash; pulled up (-mt-16)
          so the wash fills the strip behind the floating header pill. */}
      <section className="band -mt-16 relative overflow-hidden">
        <Image
          src="/uploads/photos/hero.webp"
          alt=""
          fill
          sizes="100vw"
          priority
          className="object-cover opacity-40"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-b from-primary-950/85 via-primary-900/75 to-primary-950/90"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-32 right-1/2 h-72 w-[42rem] translate-x-1/2 rounded-full bg-accent-600/25 blur-3xl"
        />

        <div className="relative z-10 mx-auto max-w-4xl px-4 pb-16 pt-32 text-center sm:px-6 sm:pb-24 sm:pt-40 lg:px-8">
          <span className="eyebrow">خدمات تخصصی جاویو</span>
          <h1 className="mt-5 font-display text-2xl font-black leading-tight text-foreground sm:text-4xl">
            {service.title}
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-sm leading-7 text-muted sm:text-base">
            {service.heroDescription}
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

      {/* Why this service */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
        <div className="grid items-center gap-8 lg:grid-cols-2">
          <div>
            <SectionHeading eyebrow="چرا جاویو؟" title={service.whyTitle} />
            <p className="mt-5 text-sm leading-8 text-muted sm:text-base">
              {service.whyBody}
            </p>
            <ul className="mt-6 space-y-3">
              {service.whyPoints.map((item) => (
                <li
                  key={item}
                  className="flex items-start gap-2.5 text-sm text-muted"
                >
                  <BadgeCheck
                    className="mt-0.5 size-5 shrink-0 text-secondary"
                    aria-hidden="true"
                  />
                  {item}
                </li>
              ))}
            </ul>
          </div>
          <div className="relative h-64 overflow-hidden rounded-card shadow-card sm:h-80 lg:h-[26rem]">
            <Image
              src="/uploads/photos/listing-04.webp"
              alt={service.title}
              fill
              className="object-cover"
              sizes="(min-width: 1024px) 50vw, 100vw"
              loading="lazy"
            />
          </div>
        </div>
      </section>

      {/* What's included */}
      <section className="bg-surface py-14 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <SectionHeading
            align="center"
            eyebrow="دامنهٔ خدمات"
            title="این خدمت شامل چه مواردی است؟"
            subtitle="چهار بخش اصلی که پروژهٔ شما را از شروع تا تحویل همراهی می‌کنند."
          />
          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {service.included.map((item) => {
              const Icon: LucideIcon = item.icon;
              return (
                <div
                  key={item.title}
                  className="flex flex-col gap-3 rounded-card border border-border-soft bg-surface p-5 shadow-card"
                >
                  <span className="flex size-12 items-center justify-center rounded-2xl bg-secondary-container text-on-secondary-container">
                    <Icon className="size-6" aria-hidden="true" />
                  </span>
                  <h3 className="font-display text-sm font-black text-foreground">
                    {item.title}
                  </h3>
                  <p className="text-xs leading-6 text-muted">
                    {item.description}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Step by step */}
      <section className="border-y border-border-soft bg-surface-container-low py-14 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <SectionHeading
            align="center"
            eyebrow="مسیر پروژه"
            title={service.stepsTitle}
            subtitle={service.stepsSubtitle}
          />

          <ol className="mt-12 space-y-10">
            {steps.map((step, index) => (
              <li
                key={step.title}
                className="grid items-center gap-6 lg:grid-cols-2 lg:gap-10"
              >
                {/* photo — alternates sides on desktop */}
                <div
                  className={
                    index % 2 === 1
                      ? "relative h-56 overflow-hidden rounded-card shadow-card sm:h-72 lg:order-2 lg:h-80"
                      : "relative h-56 overflow-hidden rounded-card shadow-card sm:h-72 lg:order-1 lg:h-80"
                  }
                >
                  <Image
                    src={step.image}
                    alt={step.imageAlt}
                    fill
                    className="object-cover"
                    sizes="(min-width: 1024px) 50vw, 100vw"
                    loading={index === 0 ? "eager" : "lazy"}
                  />
                  <span className="absolute right-4 top-4 flex size-10 items-center justify-center rounded-full bg-primary-700/90 font-display text-base font-black text-white shadow-header">
                    {stepNumber(index)}
                  </span>
                </div>

                {/* copy */}
                <div className={index % 2 === 1 ? "lg:order-1" : "lg:order-2"}>
                  <p className="flex items-center gap-2 text-xs font-bold text-secondary">
                    <Ruler className="size-4" aria-hidden="true" />
                    گام {stepNumber(index)} از {toPersianDigits(steps.length)}
                  </p>
                  <h3 className="mt-2 font-display text-lg font-black text-foreground sm:text-xl">
                    {step.title}
                  </h3>
                  <p className="mt-1.5 text-xs font-medium text-muted sm:text-sm">
                    {step.lead}
                  </p>
                  <p className="mt-3 text-sm leading-7 text-muted">
                    {step.body}
                  </p>
                  <ul className="mt-4 space-y-2">
                    {step.details.map((detail) => (
                      <li
                        key={detail}
                        className="flex items-start gap-2 text-xs leading-6 text-muted sm:text-sm"
                      >
                        <CheckCircle2
                          className="mt-0.5 size-4 shrink-0 text-secondary"
                          aria-hidden="true"
                        />
                        {detail}
                      </li>
                    ))}
                  </ul>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* FAQ */}
      <section className="bg-surface py-14 sm:py-20">
        <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
          <SectionHeading
            align="center"
            eyebrow="پرسش‌های پرتکرار"
            title={service.faqTitle}
          />
          <div className="mt-8 space-y-3">
            {service.faq.map((item) => (
              <details
                key={item.q}
                className="group rounded-card border border-border-soft bg-surface shadow-card"
              >
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-4 text-sm font-bold text-foreground [&::-webkit-details-marker]:hidden">
                  {item.q}
                  <span
                    aria-hidden="true"
                    className="shrink-0 text-muted transition-transform duration-[var(--motion-duration-fast)] group-open:rotate-45"
                  >
                    +
                  </span>
                </summary>
                <p className="border-t border-border-soft px-4 py-3.5 text-sm leading-7 text-muted">
                  {item.a}
                </p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* Closing CTA */}
      <section className="band relative overflow-hidden">
        <Image
          src="/uploads/photos/cat-villa.webp"
          alt=""
          fill
          sizes="100vw"
          className="object-cover opacity-35"
          loading="lazy"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-b from-primary-950/88 via-primary-900/80 to-primary-950/92"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-40 -left-24 h-72 w-96 rounded-full bg-accent-500/10 blur-3xl"
        />
        <div className="relative z-10 mx-auto max-w-4xl px-4 py-16 text-center sm:px-6 sm:py-20 lg:px-8">
          <span className="eyebrow">شروع پروژه</span>
          <h2 className="mt-5 font-display text-2xl font-black leading-tight text-foreground sm:text-3xl">
            {service.closingTitle}
          </h2>
          <p className="mx-auto mt-4 max-w-2xl text-sm leading-7 text-muted sm:text-base">
            {service.closingDescription}
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <a
              href={`tel:${site.phoneIntl}`}
              className="bg-accent-600 text-white shadow-md hover:bg-accent-700 hover:shadow-lg inline-flex h-12 items-center gap-2 rounded-full px-7 text-sm font-bold"
            >
              <Phone className="size-4" aria-hidden="true" />
              {toPersianDigits(site.phone)}
            </a>
            <Link
              href="/contact"
              className="inline-flex h-12 items-center gap-2 rounded-lg border border-white/25 px-7 text-sm font-semibold text-white transition-colors hover:border-white/45 hover:bg-white/10"
            >
              <Handshake className="size-4" aria-hidden="true" />
              تماس با ما
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}

function stepNumber(index: number): string {
  return toPersianDigits(index + 1);
}
