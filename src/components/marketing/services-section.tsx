import { Check, DraftingCompass, HardHat, Phone } from "lucide-react";
import Link from "next/link";

import { SectionHeading } from "@/components/layout/section-heading";

/**
 * Services band — the two offline services behind the platform:
 * construction partnership and architecture & drafting. Marketing
 * content only; both route interested visitors to the contact page.
 */

const SERVICES = [
  {
    icon: HardHat,
    href: "/contact",
    cta: "درخواست مشاوره",
    title: "مشارکت در ساخت‌وساز",
    description:
      "با روش مشارکت در ساخت، زمین یا ملک قدیمی شما می‌تواند به ساختمانی نوساز و ارزشمندتر تبدیل شود. تیم ما از عقد قرارداد تا تحویل پروژه در کنار شماست.",
    points: [
      "ارزیابی فنی و حقوقی زمین و ملک",
      "قرارداد مشارکت شفاف و دارای جزئیات کامل",
      "هماهنگی با سازندهٔ معتبر و پایش روند ساخت",
      "مدیریت فروش واحدها پس از تحویل",
    ],
  },
  {
    icon: DraftingCompass,
    href: "/services/architecture",
    cta: "مشاهده جزئیات خدمت",
    title: "معماری و نقشه‌کشی",
    description:
      "از نقشهٔ اولیه تا صدور پروانه، طراحی معماری، نقشه‌کشی فنی و اخذ پروانه را تیم فنی ملکانو برای شما انجام می‌دهد؛ بدون نیاز به مراجعات متعدد و پیگیری‌های اداری.",
    points: [
      "طراحی معماری متناسب با کاربری ملک",
      "نقشه‌کشی فنی و اجرایی استاندارد",
      "پیگیری اخذ پروانهٔ ساختمان",
      "بازبینی نقشه‌ها با نرم‌افزارهای به‌روز",
    ],
  },
] as const;

export function ServicesSection() {
  return (
    <section className="border-y border-border-soft bg-surface-container-low py-14 sm:py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeading
          align="center"
          eyebrow="خدمات تخصصی"
          title="فراتر از آگهی، در کنار پروژهٔ شما"
          subtitle="دو خدمت اصلی ملکانو برای مالکان و سازندگان؛ از اولین مشاوره تا تحویل نهایی."
        />

        <div className="mt-10 grid gap-6 lg:grid-cols-2">
          {SERVICES.map((service) => (
            <article
              key={service.title}
              className="flex flex-col rounded-card border border-border-soft bg-surface p-6 shadow-card sm:p-7"
            >
              <div className="flex items-center gap-3.5">
                <span className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-accent-500 to-accent-700 text-white shadow-[0_10px_24px_-12px_rgb(37_99_235_/_0.9)]">
                  <service.icon className="size-7" aria-hidden="true" />
                </span>
                <h3 className="font-display text-base font-black text-foreground sm:text-lg">
                  {service.title}
                </h3>
              </div>

              <p className="mt-4 text-xs leading-7 text-muted sm:text-sm">
                {service.description}
              </p>

              <ul className="mt-4 flex-1 space-y-2.5 border-t border-border-soft pt-4">
                {service.points.map((point) => (
                  <li
                    key={point}
                    className="flex items-start gap-2.5 text-xs leading-6 text-muted sm:text-sm"
                  >
                    <Check
                      className="mt-1 size-4 shrink-0 text-secondary"
                      aria-hidden="true"
                    />
                    {point}
                  </li>
                ))}
              </ul>

              <Link
                href={service.href}
                className="mt-6 inline-flex h-11 items-center justify-center gap-2 rounded-input bg-accent-600 px-5 text-sm font-bold text-white transition-[color,background-color,transform] duration-[var(--motion-duration-fast)] hover:bg-accent-700 active:scale-[0.98]"
              >
                <Phone className="size-4" aria-hidden="true" />
                {service.cta}
              </Link>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
