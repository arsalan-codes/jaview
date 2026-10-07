import { BadgeCheck, Building2, Check, UserRound } from "lucide-react";
import Link from "next/link";

import { SectionHeading } from "@/components/layout/section-heading";
import { cn } from "@/lib/utils";

/**
 * Access tiers — describes the three real account types on the platform.
 *
 * Deliberately price-free: there is no payment gateway yet, so instead of
 * inventing prices every card links to a page that actually exists
 * (browse / register / contact).
 */
const CTA_BASE =
  "mt-6 inline-flex h-11 w-full items-center justify-center rounded-md text-sm font-semibold transition-[color,background-color,border-color,transform] duration-[var(--motion-duration-fast)] active:scale-[0.98]";

const CTA_OUTLINE =
  "border border-border-soft bg-surface text-foreground hover:bg-surface-container-low";

const CTA_SOLID = "cta-grad";

const PLANS = [
  {
    icon: UserRound,
    name: "کاربر",
    price: "رایگان",
    priceNote: "برای خریدار و مستأجر",
    features: [
      "جستجو، فیلتر و نقشه شهر",
      "نقشه سه‌بعدی ساختمان‌ها",
      "ذخیره علاقه‌مندی و پین نقشه",
      "گفتگوی مستقیم با مشاوران",
      "ثبت و پیگیری آگهی در داشبورد",
    ],
    cta: "مشاهده آگهی‌ها",
    href: "/properties",
    featured: false,
  },
  {
    icon: BadgeCheck,
    name: "مشاور املاک",
    price: "رایگان",
    priceNote: "با تأیید پرونده کاری",
    features: [
      "همه امکانات پلن کاربر",
      "پروفایل عمومی در پخش مشاوران",
      "نشان تأیید پس از بازبینی",
      "امتیاز و نظرات کاربران",
      "آمار بازدید و پیام‌های رسیده",
    ],
    cta: "ثبت‌نام رایگان",
    href: "/register",
    featured: true,
  },
  {
    icon: Building2,
    name: "دفتر و آژانس",
    price: "تماس بگیرید",
    priceNote: "برای دفاتر چندمشاوره",
    features: [
      "همه امکانات پلن مشاور",
      "پروفایل دفتر با نشانی و شماره پروانه",
      "نمایش وب‌سایت و واتس‌اپ دفتر",
      "نمایش سابقه فروش و آگهی‌های فعال",
      "پیگیری از طریق تماس و ایمیل پشتیبانی",
    ],
    cta: "تماس با ما",
    href: "/contact",
    featured: false,
  },
];

export function PlansSection() {
  return (
    <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
      <SectionHeading
        align="center"
        eyebrow="پلن‌ها و دسترسی‌ها"
        title="از جستجوی ساده تا مدیریت کامل دفتر"
        subtitle="هر سه سطح رایگان شروع می‌شوند و همین حالا روی سایت فعال‌اند؛ برای دفترها فعال‌سازی با هماهنگی تیم پشتیبانی انجام می‌شود."
      />

      <div className="mt-10 grid gap-5 lg:grid-cols-3">
        {PLANS.map((plan) => {
          const Icon = plan.icon;
          const featured = plan.featured;
          return (
            <article
              key={plan.name}
              className={cn(
                "flex flex-col rounded-card border bg-surface p-6 shadow-card transition-transform duration-[var(--motion-duration-normal)] ease-[var(--motion-easing-premium)] hover:-translate-y-1 sm:p-7",
                featured
                  ? "border-accent-600 ring-1 ring-accent-600/30"
                  : "border-border-soft",
              )}
            >
              <span
                className={cn(
                  "flex size-11 items-center justify-center rounded-2xl",
                  featured
                    ? "bg-gradient-to-br from-accent-500 to-accent-700 text-white"
                    : "bg-secondary-container text-on-secondary-container",
                )}
              >
                <Icon className="size-5" aria-hidden="true" />
              </span>

              <h3 className="mt-4 font-display text-lg font-black text-foreground">
                {plan.name}
              </h3>

              <p className="mt-3 flex items-baseline gap-2">
                <span className="font-display text-3xl font-black text-secondary">
                  {plan.price}
                </span>
                <span className="text-xs text-muted">{plan.priceNote}</span>
              </p>

              <ul className="mt-5 flex-1 space-y-2.5 border-t border-border-soft pt-5">
                {plan.features.map((feature) => (
                  <li
                    key={feature}
                    className="flex items-start gap-2.5 text-sm leading-6 text-muted"
                  >
                    <Check
                      className="mt-1 size-4 shrink-0 text-secondary"
                      aria-hidden="true"
                    />
                    {feature}
                  </li>
                ))}
              </ul>

              <Link
                href={plan.href}
                className={cn(
                  CTA_BASE,
                  featured ? CTA_SOLID : CTA_OUTLINE,
                )}
              >
                {plan.cta}
              </Link>
            </article>
          );
        })}
      </div>
    </section>
  );
}
