import Link from "next/link";
import Image from "next/image";
import { Mail, MapPin, Phone } from "lucide-react";

import { site } from "@/config/site";
import { toPersianDigits } from "@/lib/format";
import {
  InstagramIcon,
  TelegramIcon,
  WhatsAppIcon,
  XIcon,
} from "@/components/layout/social-icons";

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
  { href: "/credits", label: "منابع و ارجاعات" },
];

const SOCIALS = [
  { key: "instagram", label: "اینستاگرام", href: site.social.instagram, Icon: InstagramIcon },
  { key: "telegram", label: "تلگرام", href: site.social.telegram, Icon: TelegramIcon },
  { key: "twitter", label: "ایکس (توییتر)", href: site.social.twitter, Icon: XIcon },
  { key: "whatsapp", label: "واتس‌اپ", href: site.social.whatsapp, Icon: WhatsAppIcon },
] as const;

/**
 * Site footer (spec §24) — deep navy band: brand + description,
 * quick links, legal links and a contact block with icons.
 */
export function SiteFooter() {
  return (
    <footer className="band mt-auto text-white">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-14 lg:px-8">
        <div className="grid gap-9 md:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-3">
            <span className="inline-block rounded-lg bg-white px-2 py-1 shadow-sm">
              <Image
                src="/logo.png"
                alt={site.name}
                width={2103}
                height={748}
                className="h-7 w-auto"
                draggable={false}
              />
            </span>
            <p className="max-w-xs text-xs leading-6 text-white/70">
              {site.description}
            </p>
            <div className="flex gap-2 pt-1">
              {SOCIALS.map(({ key, label, href, Icon }) => (
                <a
                  key={key}
                  href={href}
                  target="_blank"
                  rel="noreferrer"
                  className="flex size-9 items-center justify-center rounded-lg border border-white/15 bg-white/10 text-white/75 transition-colors hover:border-white/30 hover:bg-white/15 hover:text-white"
                  aria-label={label}
                  title={label}
                >
                  <Icon className="size-4" />
                </a>
              ))}
            </div>
          </div>

          <nav aria-label="لینک‌های سریع">
            <h3 className="font-yekan mb-4 text-sm font-normal text-white">
              لینک‌های سریع
            </h3>
            <ul className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs text-white/70 md:grid-cols-1">
              {quickLinks.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="py-1 transition-colors hover:text-white"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <nav aria-label="قوانین">
            <h3 className="font-yekan mb-4 text-sm font-normal text-white">
              قوانین
            </h3>
            <ul className="space-y-2 text-xs text-white/70">
              {legalLinks.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="py-1 transition-colors hover:text-white"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <div>
            <h3 className="font-yekan mb-4 text-sm font-normal text-white">
              تماس با ما
            </h3>
            <ul className="space-y-3 text-xs text-white/70">
              <li className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 size-4 shrink-0 text-accent-300" aria-hidden="true" />
                <span className="leading-6">{site.address}</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Phone className="size-4 shrink-0 text-accent-300" aria-hidden="true" />
                <a
                  href={`tel:${site.phoneIntl}`}
                  dir="ltr"
                  className="py-1 transition-colors hover:text-white"
                >
                  {toPersianDigits(site.phone)}
                </a>
              </li>
              <li className="flex items-center gap-2.5">
                <Mail className="size-4 shrink-0 text-accent-300" aria-hidden="true" />
                <a
                  href={`mailto:${site.email}`}
                  dir="ltr"
                  className="py-1 transition-colors hover:text-white"
                >
                  {site.email}
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-3 border-t border-white/12 pt-6 text-[11px] text-white/50 sm:flex-row">
          <p>
            © {toPersianDigits(new Date().getFullYear())} {site.name}. تمامی
            حقوق محفوظ است.
          </p>
          <p>پلتفرم آگهی‌های املاک ایران</p>
        </div>
      </div>
    </footer>
  );
}
