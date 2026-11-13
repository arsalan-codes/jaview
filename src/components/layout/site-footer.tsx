import Link from "next/link";
import Image from "next/image";
import type { ReactNode } from "react";
import { ArrowUp, Mail, MapPin, Phone } from "lucide-react";

import { site } from "@/config/site";
import { formatJalaliYear, toPersianDigits } from "@/lib/format";
import {
  InstagramIcon,
  TelegramIcon,
  WhatsAppIcon,
  XIcon,
} from "@/components/layout/social-icons";

const quickLinks = [
  { href: "/properties", label: "آگهی‌ها" },
  { href: "/map", label: "نقشه" },
  { href: "/agents", label: "مشاوران" },
  { href: "/tools", label: "ابزارهای محاسبه" },
  { href: "/about", label: "درباره ما" },
  { href: "/contact", label: "تماس با ما" },
  { href: "/dashboard/favorites", label: "علاقه‌مندی‌ها" },
  { href: "/dashboard/properties/new", label: "ثبت آگهی" },
];

const legalLinks = [
  { href: "/rules", label: "قوانین و مقررات" },
  { href: "/privacy", label: "حریم خصوصی" },
  { href: "/terms", label: "شرایط استفاده" },
  { href: "/credits", label: "منابع و ارجاعات" },
];

const SOCIALS = [
  { key: "instagram", label: "اینستاگرام", href: site.social.instagram, Icon: InstagramIcon },
  { key: "telegram", label: "تلگرام", href: site.social.telegram, Icon: TelegramIcon },
  { key: "twitter", label: "ایکس (توییتر)", href: site.social.twitter, Icon: XIcon },
  { key: "whatsapp", label: "واتس‌اپ", href: site.social.whatsapp, Icon: WhatsAppIcon },
] as const;

/** Shared pill treatment for every control on the navy band: the header's
    rounded language — hover surface, and the tertiary focus ring. */
const BAND_CONTROL =
  "transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-tertiary!";

/** A footer column heading with the short accent tick. */
function ColumnHeading({ children }: { children: ReactNode }) {
  return (
    <>
      <h3 className="text-sm font-bold text-white">{children}</h3>
      <span
        aria-hidden="true"
        className="my-3.5 block h-px w-8 rounded-full bg-accent-400/60"
      />
    </>
  );
}

/**
 * Site footer (spec §24) — deep navy band under a soft accent glow.
 * Layered on a 12-column grid at lg: brand, quick links (two-up),
 * legal links and the contact block, each with touch- and focus-ready
 * pill controls that match the header language.
 */
export function SiteFooter() {
  return (
    <footer className="band relative mt-auto overflow-hidden text-white">
      {/* Soft accent glow rising from the top edge — the same band
          language as the services and final-CTA sections. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-32 right-1/2 h-72 w-[42rem] translate-x-1/2 rounded-full bg-accent-600/25 blur-3xl"
      />

      <div className="relative mx-auto max-w-7xl px-4 pb-8 pt-12 sm:px-6 sm:pb-10 sm:pt-16 lg:px-8">
        <div className="grid gap-x-8 gap-y-10 md:grid-cols-2 lg:grid-cols-12">
          {/* Brand */}
          <div className="space-y-4 lg:col-span-4">
            <Link
              href="/"
              aria-label={`${site.name} — صفحه اصلی`}
              className={`-ms-1 inline-flex rounded-full p-1 ${BAND_CONTROL}`}
            >
              <Image
                src="/logo-white.png"
                alt={site.name}
                width={3513}
                height={1115}
                draggable={false}
                className="h-8 w-auto sm:h-9"
              />
            </Link>
            <p className="max-w-sm text-sm leading-6 text-white/75">
              {site.description}
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              {SOCIALS.map(({ key, label, href, Icon }) => (
                <a
                  key={key}
                  href={href}
                  target="_blank"
                  rel="noreferrer"
                  className="flex size-11 items-center justify-center rounded-full border border-white/15 bg-white/10 text-white/75 transition-colors hover:border-white/30 hover:bg-white/15 hover:text-white focus-visible:outline-tertiary!"
                  aria-label={label}
                  title={label}
                >
                  <Icon className="size-5" />
                </a>
              ))}
            </div>
          </div>

          {/* Quick links — two columns so the list stays compact */}
          <nav aria-label="لینک‌های سریع" className="lg:col-span-3">
            <ColumnHeading>لینک‌های سریع</ColumnHeading>
            <ul className="-mx-2 grid grid-cols-2 gap-x-6 gap-y-1 text-sm text-white/75">
              {quickLinks.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className={`inline-flex min-h-11 items-center rounded-full px-2 ${BAND_CONTROL}`}
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          {/* Legal links */}
          <nav aria-label="قوانین" className="lg:col-span-2">
            <ColumnHeading>قوانین</ColumnHeading>
            <ul className="-mx-2 space-y-1 text-sm text-white/75">
              {legalLinks.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className={`inline-flex min-h-11 items-center rounded-full px-2 ${BAND_CONTROL}`}
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          {/* Contact — icon chips echo the social pills above */}
          <div className="lg:col-span-3">
            <ColumnHeading>تماس با ما</ColumnHeading>
            <ul className="text-sm text-white/75">
              <li className="-mx-2 flex items-start gap-3 rounded-full px-2 py-2">
                <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-white/10 text-accent-300">
                  <MapPin className="size-4" aria-hidden="true" />
                </span>
                <span className="pt-1 leading-6">{site.address}</span>
              </li>
              <li>
                <a
                  href={`tel:${site.phoneIntl}`}
                  className={`-mx-2 flex min-h-11 items-center gap-3 rounded-full px-2 ${BAND_CONTROL}`}
                >
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-white/10 text-accent-300">
                    <Phone className="size-4" aria-hidden="true" />
                  </span>
                  <span dir="ltr">{toPersianDigits(site.phone)}</span>
                </a>
              </li>
              <li>
                <a
                  href={`mailto:${site.email}`}
                  className={`-mx-2 flex min-h-11 items-center gap-3 rounded-full px-2 ${BAND_CONTROL}`}
                >
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-white/10 text-accent-300">
                    <Mail className="size-4" aria-hidden="true" />
                  </span>
                  <span dir="ltr">{site.email}</span>
                </a>
              </li>
            </ul>
          </div>
        </div>

        {/* Legal row */}
        <div className="mt-10 flex flex-col items-center gap-3 border-t border-white/12 pt-5 text-xs text-white/60 sm:flex-row sm:justify-between">
          <p>
            © {formatJalaliYear()} {site.name}. تمامی حقوق محفوظ است.
          </p>
          <p>سامانهٔ آگهی‌های املاک ایران</p>
          <a
            href="#main"
            className={`inline-flex min-h-11 items-center gap-2 rounded-full px-3 text-white/75 ${BAND_CONTROL}`}
          >
            بازگشت به بالا
            <ArrowUp className="size-4" aria-hidden="true" />
          </a>
        </div>
      </div>
    </footer>
  );
}
