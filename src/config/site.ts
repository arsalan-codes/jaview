/**
 * Site-wide branding + navigation config (client-safe).
 */

export const site = {
  name: "جاویو",
  nameEn: "Jaview",
  tagline: "سامانهٔ تخصصی خرید، فروش و اجارهٔ ملک",
  description:
    "جاویو، سامانهٔ خرید، فروش و اجارهٔ املاک؛ آگهی‌های بازبینی‌شده با جست‌وجوی دقیق، نقشهٔ تعاملی و پشتیبانی تا پایان معامله.",
  heroTitle: "ملک مناسب خود را با اطمینان پیدا کنید",
  /** Trailing fragment of `heroTitle` rendered in the accent color. */
  heroTitleAccent: "پیدا کنید",
  heroSubtitle:
    "با نقشهٔ تعاملی، فیلترهای پیشرفته و آگهی‌های بازبینی‌شدهٔ مشاوران معتبر، ملک مورد نظر خود را دقیق‌تر جست‌وجو کنید.",
  email: "info@jaview.ir",
  phone: "09355194710",
  /** E.164 form for tel:/WhatsApp links (Iran mobile: 09… → +989…). */
  phoneIntl: "+989355194710",
  address: "آذربایجان غربی، سلماس",
  social: {
    instagram: "https://instagram.com/jaview",
    telegram: "https://t.me/jaview",
    twitter: "https://x.com/jaview",
    whatsapp: "https://wa.me/989355194710",
  },
} as const;

export const mainNav = [
  { href: "/", label: "صفحه اصلی" },
  { href: "/properties", label: "آگهی‌ها" },
  { href: "/map", label: "نقشه" },
  { href: "/agents", label: "مشاوران" },
  { href: "/tools", label: "ابزارها" },
  { href: "/about", label: "درباره ما" },
  { href: "/contact", label: "تماس با ما" },
] as const;

export const dashboardNav = [
  { href: "/dashboard", label: "داشبورد", icon: "home" },
  { href: "/dashboard/properties", label: "آگهی‌های من", icon: "list" },
  { href: "/dashboard/properties/new", label: "افزودن آگهی", icon: "plus" },
  { href: "/dashboard/favorites", label: "علاقه‌مندی‌ها", icon: "heart" },
  { href: "/dashboard/messages", label: "پیام‌ها", icon: "mail" },
] as const;

/**
 * Account-level destinations. Rendered only in the hamburger
 * drawer (mobile) and the sidebar account section (desktop) —
 * never duplicated in the primary/bottom navigation.
 */
export const dashboardAccountNav = [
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
