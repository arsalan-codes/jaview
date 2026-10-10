import type { Metadata } from "next";
import {
  ArrowLeft,
  BadgeCheck,
  CheckCircle2,
  ClipboardList,
  DraftingCompass,
  FileCheck2,
  Handshake,
  Phone,
  PencilRuler,
  Ruler,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";

import { SectionHeading } from "@/components/layout/section-heading";
import { site } from "@/config/site";
import { toPersianDigits } from "@/lib/format";

export const metadata: Metadata = {
  title: "معماری و نقشه کشی",
  description:
    "خدمت تخصصی معماری و نقشه‌کشی ملکانو — از مشاوره و برداشت زمین تا طراحی معماری، نقشه‌های اجرایی و اخذ پروانه، قدم به قدم در کنار شما.",
};

/**
 * /services/architecture — the architecture & drafting service landing
 * page. Marketing content only, fully server-rendered; photographs are
 * the licensed set already in the repo (attribution: /credits).
 */

const INCLUDED = [
  {
    icon: DraftingCompass,
    title: "طراحی معماری",
    description:
      "پلان، نما و مقطع متناسب با کاربری ملک و سلیقهٔ شما — با رعایت ضوابط شهرسازی.",
  },
  {
    icon: PencilRuler,
    title: "نقشه‌کشی فنی و اجرایی",
    description:
      "نقشه‌های دقیق و قابل اجرا برای سازنده؛ متره و برآورد دقیق مصالح و هزینه‌ها.",
  },
  {
    icon: FileCheck2,
    title: "اخذ پروانهٔ ساختمان",
    description:
      "پیگیری کامل پرونده در شهرداری، از ادارهٔ فنی تا صدور پروانه — بدون رفت‌وآمد شما.",
  },
  {
    icon: ClipboardList,
    title: "بازبینی و اصلاح نقشه",
    description:
      "بازخوانی نقشه‌های موجود، رفع نقص و به‌روزرسانی با ضوابط و آیین‌نامه‌های روز.",
  },
] as const;

type Step = {
  n: number;
  title: string;
  lead: string;
  body: string;
  details: string[];
  image: string;
  imageAlt: string;
};

const STEPS: Step[] = [
  {
    n: 1,
    title: "مشاوره و بازدید اولیه",
    lead: "هر پروژه با یک گفت‌وگو شروع می‌شود، نه با کاغذ.",
    body: "نیازها، بودجه و نقشهٔ راه شما را می‌شنویم؛ سپس از زمین یا ملک بازدید می‌کنیم تا کاربری، ضوابط منطقه و امکان‌سنجی اولیه روشن شود.",
    details: [
      "جلسهٔ مشاوره حضوری یا تلفنی رایگان",
      "بازدید از زمین و بررسی کاربری و سطح اشغال",
      "شناخت ضوابط منطقه و سقف‌های مجاز",
    ],
    image: "/uploads/photos/cat-land.webp",
    imageAlt: "زمین خالی پیش از شروع طراحی",
  },
  {
    n: 2,
    title: "برداشت و اندازه‌گیری",
    lead: "پایهٔ هر نقشهٔ دقیق، اندازه‌گیری دقیق است.",
    body: "ابعاد واقعی زمین و ملک برداشت می‌شود و مدارک ثبتی (سند، پلاک، نقشهٔ ثبتی) بررسی می‌شود تا طراحی روی واقعیت بنا شود، نه تخمین.",
    details: [
      "برداشت ابعاد و تراز زمین",
      "بررسی سند، پلاک ثبتی و نقشهٔ ثبتی",
      "تدوین گزارش برداشت برای طراحی",
    ],
    image: "/uploads/photos/listing-05.webp",
    imageAlt: "محله و زمین در برداشت و اندازه‌گیری",
  },
  {
    n: 3,
    title: "طراحی معماری و پلان",
    lead: "جایی که ایده‌ها شکل می‌گیرند.",
    body: "چند گزینهٔ طراحی با پلان، نما و مقطع تهیه می‌شود؛ با شما بازبینی می‌کنیم تا پلان نهایی، هم‌سلیقه و هم‌قانون باشد.",
    details: [
      "حداقل دو گزینهٔ طراحی با پلان و نما",
      "بازبینی مشترک و اصلاح سلیقه‌ای",
      "تأیید پلان نهایی برای نقشه‌کشی اجرایی",
    ],
    image: "/uploads/photos/cat-office.webp",
    imageAlt: "میز طراحی معماری",
  },
  {
    n: 4,
    title: "نقشه‌کشی فنی و اجرایی",
    lead: "نقشه‌ای که سازنده بدون ابهام اجرا کند.",
    body: "پلان تأییدشده به نقشه‌های اجرایی کامل تبدیل می‌شود: نقشه‌های فنی، متره و برآورد مصالح — دقیق تا حدی که هزینه‌ها قابل پیش‌بینی باشد.",
    details: [
      "نقشه‌های اجرایی معماری با جزئیات کامل",
      "متره و برآورد مصالح و هزینه‌ها",
      "هماهنگی نقشه‌ها با تیم سازنده",
    ],
    image: "/uploads/photos/listing-01.webp",
    imageAlt: "نمای ساختمان اجراشده بر اساس نقشه",
  },
  {
    n: 5,
    title: "اخذ پروانهٔ ساختمان",
    lead: "کاغذبازی با ما، نه با شما.",
    body: "پرونده به شهرداری ارائه می‌شود و تمام مراحل — از ادارهٔ فنی و کمیسیون ماده پنج تا رفع اصلاحات — پیگیری می‌شود تا پروانه صادر شود.",
    details: [
      "تکمیل و ارائهٔ مدارک به شهرداری",
      "پیگیری ادارهٔ فنی و کمیسیون مربوط",
      "رفع اصلاحات احتمالی تا صدور پروانه",
    ],
    image: "/uploads/photos/listing-04.webp",
    imageAlt: "نمای ساختمان نوساز با پروانه",
  },
  {
    n: 6,
    title: "تحویل و پشتیبانی اجرا",
    lead: "تحویل نقشه پایان کار نیست؛ پشتیبانی ادامه دارد.",
    body: "نقشه‌های نهایی تحویل می‌شود و در طول اجرا، پاسخگوی سؤالات سازنده و اصلاحات صحنه کارگاه هستیم — تا پایان پروژه.",
    details: [
      "تحویل کامل نقشه‌های اجرایی",
      "پاسخگویی به سؤالات فنی در طول اجرا",
      "اصلاحات صحنه در صورت نیاز کارگاه",
    ],
    image: "/uploads/photos/listing-02.webp",
    imageAlt: "فضای داخلی ساختمان تکمیل‌شده",
  },
] as const;

const FAQ = [
  {
    q: "هزینهٔ طراحی و نقشه‌کشی چقدر است؟",
    a: "هزینه بر اساس متراژ، نوع کاربری و سقف خدمات (فقط نقشه یا تا اخذ پروانه) متفاوت است. پس از بازدید اولیه و بررسی ملک، پیش‌فاکتور شفاف ارائه می‌شود — بدون هزینه پنهان.",
  },
  {
    q: "از طراحی تا اخذ پروانه چقدر طول می‌کشد؟",
    a: "برای یک ملک معمولی، طراحی و نقشه‌کشی اجرایی معمولاً بین دو تا چهار هفته زمان می‌برد. زمان اخذ پروانه به فرآیند شهرداری منطقه بستگی دارد و در جلسهٔ اول تخمین واقعی به شما اعلام می‌شود.",
  },
  {
    q: "نقشه‌ها با چه استانداردی ارائه می‌شود؟",
    a: "نقشه‌ها مطابق ضوابط شهرسازی و آیین‌نامه‌های جاری کشور و به‌صورت نقشه‌های اجرایی کامل (پلان، نما، مقطع و جزئیات) تحویل داده می‌شود تا سازنده بدون ابهام اجرا کند.",
  },
  {
    q: "نقشهٔ موجود من هم بازبینی می‌شود؟",
    a: "بله — نقشه‌های موجود از نظر رعایت ضوابط، نقص‌های اجرایی و به‌روز بودن بازبینی می‌شود و در صورت نیاز اصلاح می‌گردد.",
  },
] as const;

export default function ArchitectureServicePage() {
  return (
    <div>
      {/* Hero — photograph under the deep navy wash */}
      <section className="band relative overflow-hidden">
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

        <div className="relative z-10 mx-auto max-w-4xl px-4 py-16 text-center sm:px-6 sm:py-24 lg:px-8">
          <span className="eyebrow">خدمات تخصصی ملکانو</span>
          <h1 className="mt-5 font-display text-2xl font-black leading-tight text-foreground sm:text-4xl">
            معماری و نقشه کشی
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-sm leading-7 text-muted sm:text-base">
            از اولین مشاوره تا تحویل نقشه‌های اجرایی و اخذ پروانه — شش گام
            شفاف، تیم فنی کنار شما، بدون رفت‌وآمد و کاغذبازی.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <a
              href={`tel:${site.phoneIntl}`}
              className="cta-grad inline-flex h-12 items-center gap-2 rounded-lg px-7 text-sm font-bold"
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
            <SectionHeading
              eyebrow="چرا ملکانو؟"
              title="ساختن، بدون ریسک و سردرگمی"
            />
            <p className="mt-5 text-sm leading-8 text-muted sm:text-base">
              بیشتر پروژه‌های ساخت‌وساز نه از سر بی‌دقتی، بلکه از نقشه‌های
              ناقص و فرآیندهای مبهم به مشکل می‌خورند. تیم فنی ملکانو پروژهٔ
              شما را از روز اول با برداشت دقیق، طراحی قانونی و نقشه‌های
              اجرایی شفاف پیش می‌برد تا هزینه و زمان قابل پیش‌بینی باشد.
            </p>
            <ul className="mt-6 space-y-3">
              {[
                "قرارداد شفاف با شرح دقیق خدمات و زمان‌بندی",
                "نقشه‌های اجرایی مطابق ضوابط و آیین‌نامه‌های جاری",
                "پشتیبانی فنی تا پایان اجرای پروژه",
              ].map((item) => (
                <li key={item} className="flex items-start gap-2.5 text-sm text-muted">
                  <BadgeCheck className="mt-0.5 size-5 shrink-0 text-secondary" aria-hidden="true" />
                  {item}
                </li>
              ))}
            </ul>
          </div>
          <div className="relative h-64 overflow-hidden rounded-card shadow-card sm:h-80 lg:h-[26rem]">
            <Image
              src="/uploads/photos/listing-04.webp"
              alt="نمای ساختمان مدرن — نمونه‌ای از طراحی معماری"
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
            eyebrow="سقف خدمات"
            title="این خدمت شامل چیست؟"
            subtitle="چهار سرفصل اصلی که با هم، پروژهٔ شما را از ایده تا مجوز می‌برند."
          />
          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {INCLUDED.map((item) => (
              <div
                key={item.title}
                className="flex flex-col gap-3 rounded-card border border-border-soft bg-surface p-5 shadow-card"
              >
                <span className="flex size-12 items-center justify-center rounded-2xl bg-secondary-container text-secondary">
                  <item.icon className="size-6" aria-hidden="true" />
                </span>
                <h3 className="font-display text-sm font-black text-foreground">
                  {item.title}
                </h3>
                <p className="text-xs leading-6 text-muted">{item.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Step by step */}
      <section className="border-y border-border-soft bg-surface-container-low py-14 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <SectionHeading
            align="center"
            eyebrow="مسیر پروژه"
            title="قدم به قدم، از ایده تا پروانه"
            subtitle="شش گام مشخص؛ در هر گام می‌دانید کجا هستید و قدم بعدی چیست."
          />

          <ol className="mt-12 space-y-10">
            {STEPS.map((step, index) => (
              <li
                key={step.n}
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
                    {step.n.toLocaleString("fa-IR")}
                  </span>
                </div>

                {/* copy */}
                <div className={index % 2 === 1 ? "lg:order-1" : "lg:order-2"}>
                  <p className="flex items-center gap-2 text-xs font-bold text-secondary">
                    <Ruler className="size-4" aria-hidden="true" />
                    گام {step.n.toLocaleString("fa-IR")} از ۶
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
            title="سؤالی که احتمالاً دارید"
          />
          <div className="mt-8 space-y-3">
            {FAQ.map((item) => (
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
            پروژهٔ خود را با یک مشاورهٔ رایگان شروع کنید
          </h2>
          <p className="mx-auto mt-4 max-w-2xl text-sm leading-7 text-muted sm:text-base">
            تماس بگیرید یا فرم آگهی را کامل کنید — کارشناسان ملکانو بازدید
            اولیه و امکان‌سنجی پروژهٔ شما را هماهنگ می‌کنند.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <a
              href={`tel:${site.phoneIntl}`}
              className="cta-grad inline-flex h-12 items-center gap-2 rounded-lg px-7 text-sm font-bold"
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
