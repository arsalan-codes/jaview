import Link from "next/link";

import { site } from "@/config/site";

const quickLinks = [
  { href: "/properties", label: "آگهی‌ها" },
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
];

/**
 * Site footer (spec §24).
 */
export function SiteFooter() {
  return (
    <footer className="mt-auto bg-primary-800 text-white">
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="grid gap-8 md:grid-cols-4">
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <span className="flex size-9 items-center justify-center rounded-lg bg-white/10">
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
                <span className="block text-base font-extrabold">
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
            <h3 className="mb-3 text-sm font-bold text-white">
              لینک‌های سریع
            </h3>
            <ul className="space-y-2 text-xs text-white/70">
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
            <h3 className="mb-3 text-sm font-bold text-white">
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
            <h3 className="mb-3 text-sm font-bold text-white">
              تماس با ما
            </h3>
            <ul className="space-y-2 text-xs text-white/70">
              <li>{site.address}</li>
              <li dir="ltr">{site.phone}</li>
              <li>{site.email}</li>
            </ul>
            <div className="mt-4 flex gap-2" aria-label="شبکه‌های اجتماعی">
              {Object.entries(site.social).map(([name, url]) => (
                <a
                  key={name}
                  href={url}
                  target="_blank"
                  rel="noreferrer"
                  className="flex size-8 items-center justify-center rounded-lg bg-white/10 text-xs capitalize transition-colors hover:bg-white/20"
                  aria-label={name}
                >
                  {name.slice(0, 2)}
                </a>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-8 flex flex-col items-center justify-between gap-3 border-t border-white/10 pt-6 text-[11px] text-white/50 sm:flex-row">
          <p>
            © {new Date().getFullYear()} {site.name}. تمامی حقوق محفوظ است.
          </p>
          <p>ساخته‌شده با Next.js و PostgreSQL</p>
        </div>
      </div>
    </footer>
  );
}
