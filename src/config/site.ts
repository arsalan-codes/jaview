/**
 * Site-wide branding + navigation config (client-safe).
 */

export const site = {
  name: "ملکانو",
  nameEn: "Malekano",
  tagline: "سامانهٔ تخصصی خرید، فروش و اجارهٔ ملک",
  description:
    "ملکانو سامانهٔ تخصصی خرید، فروش و اجارهٔ املاک است؛ آگهی‌های بازبینی‌شده از مشاوران معتبر سراسر کشور را با جست‌وجوی دقیق، نقشهٔ تعاملی و پشتیبانی تا پایان معامله ارائه می‌کند.",
  heroTitle: "ملک مناسب خود را با اطمینان بیابید",
  /** Trailing fragment of `heroTitle` rendered in the accent color. */
  heroTitleAccent: "بیابید",
  heroSubtitle:
    "جست‌وجوی دقیق ملک با نقشهٔ تعاملی، فیلترهای پیشرفته و آگهی‌های بازبینی‌شده از مشاوران معتبر",
  email: "info@malekano.ir",
  phone: "09355194710",
  /** E.164 form for tel:/WhatsApp links (Iran mobile: 09… → +989…). */
  phoneIntl: "+989355194710",
  address: "آذربایجان غربی، سلماس",
  social: {
    instagram: "https://instagram.com/malekano",
    telegram: "https://t.me/malekano",
    twitter: "https://x.com/malekano",
    whatsapp: "https://wa.me/989355194710",
  },
} as const;

export const mainNav = [
  { href: "/", label: "صفحه اصلی" },
  { href: "/properties", label: "آگهی‌ها" },
  { href: "/map", label: "نقشه شهر" },
  { href: "/map3d", label: "نقشه سه‌بعدی" },
  { href: "/agents", label: "مشاوران" },
  { href: "/about", label: "درباره ما" },
  { href: "/contact", label: "تماس با ما" },
] as const;

export const dashboardNav = [
  { href: "/dashboard", label: "داشبورد", icon: "home" },
  { href: "/dashboard/properties", label: "آگهی‌های من", icon: "list" },
  { href: "/dashboard/properties/new", label: "افزودن آگهی", icon: "plus" },
  { href: "/dashboard/favorites", label: "علاقه‌مندی‌ها", icon: "heart" },
  { href: "/dashboard/messages", label: "پیام‌ها", icon: "mail" },
  { href: "/dashboard/profile", label: "پروفایل", icon: "user" },
  { href: "/dashboard/settings", label: "تنظیمات", icon: "settings" },
] as const;

export const adminNav = [
  { href: "/admin", label: "داشبورد", icon: "home" },
  { href: "/admin/users", label: "کاربران", icon: "users" },
  { href: "/admin/agents", label: "مشاوران", icon: "agent" },
  { href: "/admin/properties", label: "آگهی‌ها", icon: "list" },
  { href: "/admin/reports", label: "گزارش‌ها", icon: "chart" },
  { href: "/admin/categories", label: "دسته‌بندی‌ها", icon: "tag" },
  { href: "/admin/regions", label: "مناطق", icon: "map" },
  { href: "/admin/messages", label: "پیام‌ها", icon: "mail" },
  { href: "/admin/settings", label: "تنظیمات", icon: "settings" },
] as const;

export function getBaseUrl(): string {
  return process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
}
