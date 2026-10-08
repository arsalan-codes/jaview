import Link from "next/link";

import { site } from "@/config/site";

const quickLinks = [
  { href: "/properties", label: "آگهی‌ها" },
  { href: "/map", label: "نقشه شهر" },
  { href: "/map3d", label: "نقشه سه‌بعدی" },
  { href: "/agents", label: "مشاوران" },
  { href: "/about", label: "درباره ما" },
  { href: "/contact", label: "تماس با ما" },
  { href: "/favorites", label: "علاقه‌مندی‌ها" },
  { href: "/dashboard/properties/new", label: "ثبت آگهی" },
];

const legalLinks = [
  { href: "/rules", label: "قوانین و مقررات" },
  { href: "/privacy", label: "حریم خصوصی" },
  { href: "/terms", label: "شرایط استفاده" },
  { href: "/credits", label: "منابع تصاویر" },
];

const SOCIALS = [
  { key: "instagram", label: "اینستاگرام", short: "in" },
  { key: "telegram", label: "تلگرام", short: "tg" },
  { key: "twitter", label: "ایکس (توییتر)", short: "X" },
  { key: "whatsapp", label: "واتس‌اپ", short: "wa" },
] as const;

/**
 * Site footer (spec §24) — deep navy band with four columns.
 */
export function SiteFooter() {
  return (
    <footer className="band mt-auto text-white">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-14 lg:px-8">
        <div className="grid gap-9 md:grid-cols-4">
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <span className="flex size-9 items-center justify-center rounded-lg bg-white/15">
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="size-5"
                  aria-hidden="true"
                >
                  <path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
                  <polyline points="9 22 9 12 15 12 15 22" />
                </svg>
              </span>
              <span>
                <span className="block font-display text-base font-black">
                  {site.name}
                </span>
                <span className="block text-[11px] text-white/60">
                  {site.tagline}
                </span>
              </span>
            </div>
            <p className="text-xs leading-6 text-white/70">
              {site.description}
            </p>
          </div>

          <nav aria-label="لینک‌های سریع">
            <h3 className="mb-4 font-display text-sm font-black text-white">
              لینک‌های سریع
            </h3>
            <ul className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs text-white/70 md:grid-cols-1">
              {quickLinks.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="transition-colors hover:text-white"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <nav aria-label="قوانین">
            <h3 className="mb-4 font-display text-sm font-black text-white">
              قوانین
            </h3>
            <ul className="space-y-2 text-xs text-white/70">
              {legalLinks.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="transition-colors hover:text-white"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <div>
            <h3 className="mb-4 font-display text-sm font-black text-white">
              تماس با ما
            </h3>
            <ul className="space-y-2 text-xs text-white/70">
              <li>{site.address}</li>
              <li>
                <a
                  href={`tel:${site.phone.replace(/-/g, "")}`}
                  dir="ltr"
                  className="transition-colors hover:text-white"
                >
                  {site.phone}
                </a>
              </li>
              <li>
                <a
                  href={`mailto:${site.email}`}
                  className="transition-colors hover:text-white"
                >
                  {site.email}
                </a>
              </li>
            </ul>

            <div className="mt-5 flex gap-2">
              {SOCIALS.map(({ key, label, short }) => (
                <a
                  key={key}
                  href={site.social[key]}
                  target="_blank"
                  rel="noreferrer"
                  className="flex size-9 items-center justify-center rounded-lg border border-white/15 bg-white/10 text-xs font-bold text-white/75 transition-colors hover:border-white/30 hover:bg-white/15 hover:text-white"
                  aria-label={label}
                  title={label}
                >
                  <span aria-hidden="true">{short}</span>
                </a>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-3 border-t border-white/12 pt-6 text-[11px] text-white/50 sm:flex-row">
          <p>
            © {new Date().getFullYear()} {site.name}. تمامی حقوق محفوظ است.
          </p>
          <p>ساخته‌شده با Next.js و PostgreSQL</p>
        </div>
      </div>
    </footer>
  );
}
